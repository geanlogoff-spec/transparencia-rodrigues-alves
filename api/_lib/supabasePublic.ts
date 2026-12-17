export const SITE_URL = 'https://transparencia-rodriguesalves.vercel.app';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-cover.jpg`;
export const DEFAULT_SOURCE_NOTE =
  'Análise estatística independente sobre dados públicos agregados de Rodrigues Alves (AC) · LAI nº 12.527/2011 · LGPD nº 13.709/2018. Caráter estritamente informativo, sem vínculo oficial com a Prefeitura.';

export interface PublicInsightBlock {
  type: 'kpi_grid' | 'chart' | 'flashcards' | 'comparison_table' | 'callout';
  title?: string;
  subtitle?: string;
  text?: string;
  chartType?: string;
  unit?: 'brl' | 'count' | 'percent';
  items?: Array<{ label: string; value: string; helper?: string }>;
  data?: Array<{ label: string; value: number }>;
  cards?: Array<{ front: string; back: string; tag?: string }>;
  columns?: string[];
  rows?: string[][];
}

export interface PublicInsightRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  category: string;
  format: string;
  competencia_label: string;
  cover_style: string;
  cover_kicker: string;
  cover_stat_value: string;
  cover_stat_label: string;
  cover_image_url: string | null;
  body_paragraphs: string[];
  blocks: PublicInsightBlock[];
  source_note: string;
  featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export const CATEGORY_LABELS: Record<string, string> = {
  evolucao_mensal: 'Evolução Mensal',
  orgaos: 'Secretarias & Órgãos',
  entenda_a_folha: 'Entenda a Folha',
  flashcards: 'Flashcards',
  curiosidades: 'Curiosidades',
};

export const FORMAT_LABELS: Record<string, string> = {
  artigo: 'Boletim Analítico',
  flashcards: 'Flashcards Interativos',
  infografico: 'Infográfico & Gráficos',
  comparativo: 'Comparativo Histórico',
};

const PUBLIC_COLUMNS = [
  'id',
  'slug',
  'title',
  'subtitle',
  'summary',
  'category',
  'format',
  'competencia_label',
  'cover_style',
  'cover_kicker',
  'cover_stat_value',
  'cover_stat_label',
  'cover_image_url',
  'body_paragraphs',
  'blocks',
  'source_note',
  'featured',
  'published_at',
  'created_at',
  'updated_at',
].join(',');

function readEnv(key: string): string {
  const proc = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  return (proc?.env?.[key] || '').trim();
}

function getSupabasePublicConfig(): { url: string; anonKey: string } | null {
  const url = (
    readEnv('SUPABASE_URL') ||
    readEnv('VITE_SUPABASE_URL') ||
    'https://ylpwnxoesvomecjnznar.supabase.co'
  ).replace(/\/+$/, '');
  const anonKey =
    readEnv('SUPABASE_ANON_KEY') || readEnv('VITE_SUPABASE_ANON_KEY');
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

function normalizeRecord(raw: Record<string, unknown>): PublicInsightRecord {
  return {
    id: String(raw.id || ''),
    slug: String(raw.slug || ''),
    title: String(raw.title || ''),
    subtitle: String(raw.subtitle || ''),
    summary: String(raw.summary || ''),
    category: String(raw.category || 'curiosidades'),
    format: String(raw.format || 'artigo'),
    competencia_label: String(raw.competencia_label || ''),
    cover_style: String(raw.cover_style || 'emerald'),
    cover_kicker: String(raw.cover_kicker || 'Dados Públicos · Rodrigues Alves (AC)'),
    cover_stat_value: String(raw.cover_stat_value || ''),
    cover_stat_label: String(raw.cover_stat_label || ''),
    cover_image_url:
      typeof raw.cover_image_url === 'string' &&
      raw.cover_image_url.startsWith('https://')
        ? raw.cover_image_url
        : null,
    body_paragraphs: Array.isArray(raw.body_paragraphs)
      ? raw.body_paragraphs.map((p) => String(p))
      : [],
    blocks: Array.isArray(raw.blocks)
      ? (raw.blocks as PublicInsightBlock[])
      : [],
    source_note: String(raw.source_note || DEFAULT_SOURCE_NOTE),
    featured: Boolean(raw.featured),
    published_at:
      typeof raw.published_at === 'string' ? raw.published_at : null,
    created_at: String(raw.created_at || ''),
    updated_at: String(raw.updated_at || ''),
  };
}

export async function fetchPublishedInsightsServer(
  limit = 100
): Promise<PublicInsightRecord[]> {
  const cfg = getSupabasePublicConfig();
  if (!cfg) return [];

  const endpoint =
    `${cfg.url}/rest/v1/editorial_insights` +
    `?select=${encodeURIComponent(PUBLIC_COLUMNS)}` +
    `&status=eq.published` +
    `&order=featured.desc,published_at.desc.nullslast,created_at.desc` +
    `&limit=${Math.max(1, Math.min(200, limit))}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(endpoint, {
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Record<string, unknown>[];
    if (!Array.isArray(rows)) return [];
    return rows.map(normalizeRecord).filter((r) => r.slug && r.title);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export function isValidInsightSlug(slug: string): boolean {
  return /^[a-z0-9-]{1,140}$/.test(slug);
}

export async function fetchPublishedInsightBySlugServer(
  rawSlug: string
): Promise<PublicInsightRecord | null> {
  const slug = rawSlug.trim().toLowerCase();
  if (!isValidInsightSlug(slug)) return null;

  const cfg = getSupabasePublicConfig();
  if (!cfg) return null;

  const endpoint =
    `${cfg.url}/rest/v1/editorial_insights` +
    `?select=${encodeURIComponent(PUBLIC_COLUMNS)}` +
    `&status=eq.published` +
    `&slug=eq.${encodeURIComponent(slug)}` +
    `&limit=1`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(endpoint, {
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Record<string, unknown>[];
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return normalizeRecord(rows[0]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(input: string): string {
  return escapeHtml(input);
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function toIsoDateOnly(iso: string | null | undefined): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

export function formatPtBrDate(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function formatChartUnitValue(
  value: number,
  unit?: 'brl' | 'count' | 'percent'
): string {
  if (unit === 'brl') {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 2,
    }).format(value);
  }
  if (unit === 'percent') {
    return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  }
  return value.toLocaleString('pt-BR');
}
