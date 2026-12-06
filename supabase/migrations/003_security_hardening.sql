-- =============================================================================
-- Transparência Folha — Rodrigues Alves (AC)
-- Migration 003: Security Hardening (OWASP Top 10:2025 / Defense in Depth)
-- 1. Schema interno `private` (fora da API PostgREST) para is_platform_admin()
-- 2. Conversão de set_default_public_competencia para SECURITY INVOKER
-- 3. Least-Privilege Grants (remove INSERT/UPDATE/DELETE/TRUNCATE de `anon`)
-- 4. Trilha de auditoria imutável (`public.audit_logs` append-only)
-- =============================================================================

-- 1. Schema interno privado (não incluído em db_schema do PostgREST)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION private.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_platform_admin() TO anon, authenticated;

-- 2. Atualizar políticas RLS para apontar para private.is_platform_admin()
DROP POLICY IF EXISTS "Público lê competências publicadas" ON public.competencias;
CREATE POLICY "Público lê competências publicadas"
  ON public.competencias
  FOR SELECT
  TO anon, authenticated
  USING (published_in_public = true OR private.is_platform_admin());

DROP POLICY IF EXISTS "Admin insere competências" ON public.competencias;
CREATE POLICY "Admin insere competências"
  ON public.competencias
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin atualiza competências" ON public.competencias;
CREATE POLICY "Admin atualiza competências"
  ON public.competencias
  FOR UPDATE
  TO authenticated
  USING (private.is_platform_admin())
  WITH CHECK (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin exclui competências" ON public.competencias;
CREATE POLICY "Admin exclui competências"
  ON public.competencias
  FOR DELETE
  TO authenticated
  USING (private.is_platform_admin());

DROP POLICY IF EXISTS "Público lê servidores de competências publicadas" ON public.servidores_folha;
CREATE POLICY "Público lê servidores de competências publicadas"
  ON public.servidores_folha
  FOR SELECT
  TO anon, authenticated
  USING (
    private.is_platform_admin()
    OR EXISTS (
      SELECT 1
      FROM public.competencias c
      WHERE c.id = servidores_folha.competencia_id
        AND c.published_in_public = true
    )
  );

DROP POLICY IF EXISTS "Admin insere servidores" ON public.servidores_folha;
CREATE POLICY "Admin insere servidores"
  ON public.servidores_folha
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin atualiza servidores" ON public.servidores_folha;
CREATE POLICY "Admin atualiza servidores"
  ON public.servidores_folha
  FOR UPDATE
  TO authenticated
  USING (private.is_platform_admin())
  WITH CHECK (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin exclui servidores" ON public.servidores_folha;
CREATE POLICY "Admin exclui servidores"
  ON public.servidores_folha
  FOR DELETE
  TO authenticated
  USING (private.is_platform_admin());

-- Remover função antiga exposta no schema public
DROP FUNCTION IF EXISTS public.is_platform_admin();

-- 3. Converter RPC de competência padrão para SECURITY INVOKER (respeita RLS nativamente)
CREATE OR REPLACE FUNCTION public.set_default_public_competencia(target_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Acesso negado.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.competencias
  SET is_default_public = false
  WHERE is_default_public = true AND id <> target_id;

  UPDATE public.competencias
  SET is_default_public = true,
      published_in_public = true
  WHERE id = target_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_default_public_competencia(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_default_public_competencia(UUID) TO authenticated;

-- Revogar execução via PostgREST da função de event trigger padrão do Supabase, se existir
DO $$
BEGIN
  EXECUTE 'REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
EXCEPTION
  WHEN undefined_function THEN
    NULL;
  WHEN insufficient_privilege THEN
    NULL;
END;
$$;

-- 4. Least-Privilege Grants em nível de tabela (impede TRUNCATE/write mesmo sem RLS)
REVOKE ALL ON TABLE public.admin_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;

REVOKE ALL ON TABLE public.competencias, public.servidores_folha FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.competencias, public.servidores_folha TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.competencias, public.servidores_folha TO authenticated;

-- 5. Trilha de Auditoria Imutável (append-only) para ações administrativas
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  actor_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL CHECK (
    action IN (
      'competencia_import',
      'competencia_update',
      'competencia_toggle_public',
      'competencia_set_default',
      'competencia_delete',
      'password_update'
    )
  ),
  target_id UUID,
  competencia_key TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.audit_logs TO authenticated;

DROP POLICY IF EXISTS "Admin lê logs de auditoria" ON public.audit_logs;
CREATE POLICY "Admin lê logs de auditoria"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin registra logs de auditoria" ON public.audit_logs;
CREATE POLICY "Admin registra logs de auditoria"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_platform_admin() AND actor_id = auth.uid());
