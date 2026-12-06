-- =============================================================================
-- Transparência Folha — Rodrigues Alves (AC)
-- Migration 001: Schema inicial de competências, servidores e administradores
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Allowlist de administradores (ligada ao auth.users do Supabase Auth)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Função auxiliar segura (evita recursão de RLS e fixa search_path)
CREATE OR REPLACE FUNCTION public.is_platform_admin()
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

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO anon, authenticated;

-- 3. Tabela de competências (metadados + totais pré-agregados por folha)
CREATE TABLE IF NOT EXISTS public.competencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competencia_key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  file_name TEXT NOT NULL,
  original_file_name TEXT,
  competencia_month SMALLINT NOT NULL CHECK (competencia_month BETWEEN 1 AND 12),
  competencia_year SMALLINT NOT NULL CHECK (competencia_year BETWEEN 2000 AND 2100),
  folha_type TEXT NOT NULL DEFAULT 'mensal'
    CHECK (folha_type IN ('mensal', 'decimo_terceiro', 'complementar', 'rescisao')),
  encoding TEXT NOT NULL DEFAULT 'UTF-8',
  total_raw_rows INTEGER NOT NULL DEFAULT 0,
  total_servidores INTEGER NOT NULL DEFAULT 0,
  total_orgaos INTEGER NOT NULL DEFAULT 0,
  total_bruto NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_liquido NUMERIC(14, 2) NOT NULL DEFAULT 0,
  total_encargos_patronais NUMERIC(14, 2) NOT NULL DEFAULT 0,
  warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
  published_in_public BOOLEAN NOT NULL DEFAULT true,
  is_default_public BOOLEAN NOT NULL DEFAULT false,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_competencias_chronological
  ON public.competencias (competencia_year DESC, competencia_month DESC, folha_type ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_competencias_single_default_public
  ON public.competencias (is_default_public)
  WHERE is_default_public = true;

-- Trigger para manter updated_at atualizado automaticamente
CREATE OR REPLACE FUNCTION public.set_competencias_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_competencias_updated_at ON public.competencias;
CREATE TRIGGER trg_competencias_updated_at
  BEFORE UPDATE ON public.competencias
  FOR EACH ROW
  EXECUTE FUNCTION public.set_competencias_updated_at();

-- 4. Tabela de servidores consolidados por competência
CREATE TABLE IF NOT EXISTS public.servidores_folha (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competencia_id UUID NOT NULL REFERENCES public.competencias(id) ON DELETE CASCADE,
  unique_key TEXT NOT NULL,
  entidade TEXT NOT NULL DEFAULT '',
  nome TEXT NOT NULL DEFAULT '',
  cargo TEXT NOT NULL DEFAULT '',
  matricula TEXT NOT NULL DEFAULT '',
  tipo_matricula TEXT NOT NULL DEFAULT '',
  vinculo TEXT NOT NULL DEFAULT '',
  orgao TEXT NOT NULL DEFAULT '',
  lotacao TEXT NOT NULL DEFAULT '',
  nivel_salarial TEXT NOT NULL DEFAULT '',
  organograma TEXT NOT NULL DEFAULT '',
  contrib_empregado_rgps NUMERIC(12, 2) NOT NULL DEFAULT 0,
  contrib_empregado_rat_fat NUMERIC(12, 2) NOT NULL DEFAULT 0,
  contrib_patronal_rgps NUMERIC(12, 2) NOT NULL DEFAULT 0,
  situacao TEXT NOT NULL DEFAULT '',
  remuneracao_contratual NUMERIC(12, 2) NOT NULL DEFAULT 0,
  remuneracao_bruta NUMERIC(12, 2) NOT NULL DEFAULT 0,
  remuneracao_liquida NUMERIC(12, 2) NOT NULL DEFAULT 0,
  efetivo_comissionado BOOLEAN NOT NULL DEFAULT false,
  efetivo_comissionado_raw TEXT NOT NULL DEFAULT '',
  rubricas JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_rubricas_valor NUMERIC(12, 2) NOT NULL DEFAULT 0,
  quantidade_linhas_csv INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT uq_servidores_folha_comp_key UNIQUE (competencia_id, unique_key)
);

CREATE INDEX IF NOT EXISTS idx_servidores_folha_comp_bruto
  ON public.servidores_folha (competencia_id, remuneracao_bruta DESC);

CREATE INDEX IF NOT EXISTS idx_servidores_folha_comp_orgao
  ON public.servidores_folha (competencia_id, orgao);

-- 5. Função RPC atômica para definir a competência padrão pública
CREATE OR REPLACE FUNCTION public.set_default_public_competencia(target_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem alterar a competência padrão.'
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

REVOKE ALL ON FUNCTION public.set_default_public_competencia(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_default_public_competencia(UUID) TO authenticated;

-- 6. Row Level Security (RLS)
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servidores_folha ENABLE ROW LEVEL SECURITY;

-- Políticas de admin_profiles
DROP POLICY IF EXISTS "Admin lê próprio perfil" ON public.admin_profiles;
CREATE POLICY "Admin lê próprio perfil"
  ON public.admin_profiles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Políticas de competencias
DROP POLICY IF EXISTS "Público lê competências publicadas" ON public.competencias;
CREATE POLICY "Público lê competências publicadas"
  ON public.competencias
  FOR SELECT
  TO anon, authenticated
  USING (published_in_public = true OR public.is_platform_admin());

DROP POLICY IF EXISTS "Admin insere competências" ON public.competencias;
CREATE POLICY "Admin insere competências"
  ON public.competencias
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Admin atualiza competências" ON public.competencias;
CREATE POLICY "Admin atualiza competências"
  ON public.competencias
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Admin exclui competências" ON public.competencias;
CREATE POLICY "Admin exclui competências"
  ON public.competencias
  FOR DELETE
  TO authenticated
  USING (public.is_platform_admin());

-- Políticas de servidores_folha
DROP POLICY IF EXISTS "Público lê servidores de competências publicadas" ON public.servidores_folha;
CREATE POLICY "Público lê servidores de competências publicadas"
  ON public.servidores_folha
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_platform_admin()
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
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Admin atualiza servidores" ON public.servidores_folha;
CREATE POLICY "Admin atualiza servidores"
  ON public.servidores_folha
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Admin exclui servidores" ON public.servidores_folha;
CREATE POLICY "Admin exclui servidores"
  ON public.servidores_folha
  FOR DELETE
  TO authenticated
  USING (public.is_platform_admin());
