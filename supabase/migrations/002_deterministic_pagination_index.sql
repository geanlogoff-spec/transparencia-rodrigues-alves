-- =============================================================================
-- Transparência Folha — Rodrigues Alves (AC)
-- Migration 002: Índice composto determinístico para paginação estável
-- Evita duplicação ou perda de registros quando múltiplos servidores possuem
-- a mesma remuneração bruta na fronteira entre páginas.
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_servidores_folha_comp_bruto_id
  ON public.servidores_folha (competencia_id, remuneracao_bruta DESC, id ASC);

DROP INDEX IF EXISTS public.idx_servidores_folha_comp_bruto;
