-- =============================================================================
-- Transparência Folha — Rodrigues Alves (AC)
-- Migration 005: Tabela public.editorial_insights + Storage bucket insight-media
-- Segurança: RLS estrito, Column-Level Grants para anon (oculta created_by),
-- trilha de auditoria e bucket com MIME/tamanho restritos.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.editorial_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'curiosidades'
    CHECK (category IN ('evolucao_mensal', 'orgaos', 'entenda_a_folha', 'flashcards', 'curiosidades')),
  format TEXT NOT NULL DEFAULT 'artigo'
    CHECK (format IN ('artigo', 'flashcards', 'infografico', 'comparativo')),
  competencia_label TEXT NOT NULL DEFAULT '',
  cover_style TEXT NOT NULL DEFAULT 'emerald'
    CHECK (cover_style IN ('emerald', 'amber', 'slate', 'custom')),
  cover_kicker TEXT NOT NULL DEFAULT 'Dados Públicos · Rodrigues Alves (AC)',
  cover_stat_value TEXT NOT NULL DEFAULT '',
  cover_stat_label TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  body_paragraphs JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_note TEXT NOT NULL DEFAULT 'Análise estatística independente sobre dados públicos agregados (LAI nº 12.527/2011 · LGPD nº 13.709/2018). Caráter estritamente informativo.',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  featured BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_editorial_insights_public_feed
  ON public.editorial_insights (status, featured DESC, published_at DESC NULLS LAST, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_editorial_insights_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_editorial_insights_updated_at ON public.editorial_insights;
CREATE TRIGGER trg_editorial_insights_updated_at
  BEFORE UPDATE ON public.editorial_insights
  FOR EACH ROW
  EXECUTE FUNCTION public.set_editorial_insights_updated_at();

ALTER TABLE public.editorial_insights ENABLE ROW LEVEL SECURITY;

-- Column-level least privilege para anon (ZERO acesso a created_by e ZERO escrita)
REVOKE ALL ON TABLE public.editorial_insights FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  slug,
  title,
  subtitle,
  summary,
  category,
  format,
  competencia_label,
  cover_style,
  cover_kicker,
  cover_stat_value,
  cover_stat_label,
  cover_image_url,
  body_paragraphs,
  blocks,
  source_note,
  status,
  featured,
  published_at,
  created_at,
  updated_at
) ON TABLE public.editorial_insights TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.editorial_insights TO authenticated;

-- Políticas RLS
DROP POLICY IF EXISTS "Público lê insights publicados" ON public.editorial_insights;
CREATE POLICY "Público lê insights publicados"
  ON public.editorial_insights
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published' OR private.is_platform_admin());

DROP POLICY IF EXISTS "Admin insere insights" ON public.editorial_insights;
CREATE POLICY "Admin insere insights"
  ON public.editorial_insights
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin atualiza insights" ON public.editorial_insights;
CREATE POLICY "Admin atualiza insights"
  ON public.editorial_insights
  FOR UPDATE
  TO authenticated
  USING (private.is_platform_admin())
  WITH CHECK (private.is_platform_admin());

DROP POLICY IF EXISTS "Admin exclui insights" ON public.editorial_insights;
CREATE POLICY "Admin exclui insights"
  ON public.editorial_insights
  FOR DELETE
  TO authenticated
  USING (private.is_platform_admin());

-- Expandir ações válidas em public.audit_logs
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_action_check;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_action_check CHECK (
  action IN (
    'competencia_import',
    'competencia_update',
    'competencia_toggle_public',
    'competencia_set_default',
    'competencia_delete',
    'password_update',
    'mfa_enrolled',
    'mfa_unenrolled',
    'sessions_revoked',
    'insight_created',
    'insight_updated',
    'insight_published',
    'insight_unpublished',
    'insight_deleted'
  )
);

-- Storage bucket público somente-leitura para capas editoriais (upload restrito ao admin, máx 3 MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'insight-media',
  'insight-media',
  true,
  3145728,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 3145728,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "Leitura pública de capas de insights" ON storage.objects;
CREATE POLICY "Leitura pública de capas de insights"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'insight-media');

DROP POLICY IF EXISTS "Admin faz upload de capas de insights" ON storage.objects;
CREATE POLICY "Admin faz upload de capas de insights"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'insight-media' AND private.is_platform_admin());

DROP POLICY IF EXISTS "Admin atualiza capas de insights" ON storage.objects;
CREATE POLICY "Admin atualiza capas de insights"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'insight-media' AND private.is_platform_admin())
  WITH CHECK (bucket_id = 'insight-media' AND private.is_platform_admin());

DROP POLICY IF EXISTS "Admin exclui capas de insights" ON storage.objects;
CREATE POLICY "Admin exclui capas de insights"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'insight-media' AND private.is_platform_admin());
