import {
  AggregatedPayrollBrief,
  DEFAULT_INSIGHT_SOURCE_NOTE,
  EditorialInsight,
  EditorialInsightDraftInput,
  InsightBlock,
  InsightCategory,
  InsightCoverStyle,
  InsightFormat,
  InsightPreset,
  InsightStatus,
} from '../types/insights';
import { buildInsightSlug } from '../utils/insightAggregator';
import { isSupabaseConfigured, requireSupabase } from './supabaseClient';

interface EditorialInsightRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  category: InsightCategory;
  format: InsightFormat;
  competencia_label: string;
  cover_style: InsightCoverStyle;
  cover_kicker: string;
  cover_stat_value: string;
  cover_stat_label: string;
  cover_image_url: string | null;
  body_paragraphs: unknown;
  blocks: unknown;
  source_note: string;
  status: InsightStatus;
  featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const PUBLIC_INSIGHT_COLUMNS = [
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
  'status',
  'featured',
  'published_at',
  'created_at',
  'updated_at',
].join(',');

function mapRowToInsight(row: EditorialInsightRow): EditorialInsight {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle || '',
    summary: row.summary || '',
    category: row.category || 'curiosidades',
    format: row.format || 'artigo',
    competenciaLabel: row.competencia_label || '',
    coverStyle: row.cover_style || 'emerald',
    coverKicker: row.cover_kicker || 'Dados Públicos · Rodrigues Alves (AC)',
    coverStatValue: row.cover_stat_value || '',
    coverStatLabel: row.cover_stat_label || '',
    coverImageUrl: row.cover_image_url || null,
    bodyParagraphs: Array.isArray(row.body_paragraphs)
      ? row.body_paragraphs.map((p) => String(p))
      : [],
    blocks: Array.isArray(row.blocks) ? (row.blocks as InsightBlock[]) : [],
    sourceNote: row.source_note || DEFAULT_INSIGHT_SOURCE_NOTE,
    status: row.status || 'draft',
    featured: Boolean(row.featured),
    publishedAt: row.published_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function logInsightAudit(
  action:
    | 'insight_created'
    | 'insight_updated'
    | 'insight_published'
    | 'insight_unpublished'
    | 'insight_deleted',
  targetId: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    const client = requireSupabase();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return;
    await client.from('audit_logs').insert({
      actor_id: user.id,
      actor_email: user.email || '',
      action,
      target_id: targetId,
      competencia_key: null,
      details,
    });
  } catch {
    // non-blocking
  }
}

export async function fetchPublicInsights(): Promise<EditorialInsight[]> {
  if (!isSupabaseConfigured) return [];
  const client = requireSupabase();
  const { data, error } = await client
    .from('editorial_insights')
    .select(PUBLIC_INSIGHT_COLUMNS)
    .eq('status', 'published')
    .order('featured', { ascending: false })
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    throw new Error('Não foi possível carregar os boletins publicados.');
  }
  return ((data || []) as unknown as EditorialInsightRow[]).map(mapRowToInsight);
}

export async function fetchAdminInsights(): Promise<EditorialInsight[]> {
  if (!isSupabaseConfigured) return [];
  const client = requireSupabase();
  const { data, error } = await client
    .from('editorial_insights')
    .select(PUBLIC_INSIGHT_COLUMNS)
    .order('updated_at', { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(`Falha ao carregar publicações: ${error.message}`);
  }
  return ((data || []) as unknown as EditorialInsightRow[]).map(mapRowToInsight);
}

export async function generateInsightDraftWithAI(params: {
  preset: InsightPreset;
  customInstruction?: string;
  aggregatedBrief: AggregatedPayrollBrief;
}): Promise<EditorialInsightDraftInput> {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke(
    'generate-payroll-insight',
    {
      body: {
        preset: params.preset,
        customInstruction: params.customInstruction?.trim() || '',
        aggregatedBrief: params.aggregatedBrief,
      },
    }
  );

  if (error) {
    // Tenta extrair mensagem detalhada do JSON de erro da Edge Function
    let serverMsg = error.message;
    try {
      const ctx = (error as unknown as { context?: Response }).context;
      if (ctx) {
        const errJson = (await ctx.json()) as { error?: string };
        if (errJson?.error) serverMsg = errJson.error;
      }
    } catch {
      // mantém mensagem padrão
    }
    throw new Error(serverMsg || 'Falha ao gerar insight com o Gemini.');
  }

  const draft = (data as { draft?: Record<string, unknown> })?.draft;
  if (!draft || typeof draft.title !== 'string') {
    throw new Error('A IA retornou um formato inesperado. Tente novamente.');
  }

  return {
    slug: buildInsightSlug(String(draft.title)),
    title: String(draft.title),
    subtitle: String(draft.subtitle || ''),
    summary: String(draft.summary || ''),
    category: (draft.category as InsightCategory) || 'curiosidades',
    format: (draft.format as InsightFormat) || 'artigo',
    competenciaLabel: params.aggregatedBrief.competenciaAtiva.label,
    coverStyle: (draft.coverStyle as InsightCoverStyle) || 'emerald',
    coverKicker:
      String(draft.coverKicker || '') ||
      `Dados Públicos · ${params.aggregatedBrief.competenciaAtiva.label}`,
    coverStatValue: String(draft.coverStatValue || ''),
    coverStatLabel: String(draft.coverStatLabel || ''),
    coverImageUrl: null,
    bodyParagraphs: Array.isArray(draft.bodyParagraphs)
      ? draft.bodyParagraphs.map((p) => String(p))
      : [],
    blocks: Array.isArray(draft.blocks) ? (draft.blocks as InsightBlock[]) : [],
    sourceNote: DEFAULT_INSIGHT_SOURCE_NOTE,
    status: 'draft',
    featured: false,
  };
}

export async function saveEditorialInsight(
  input: EditorialInsightDraftInput
): Promise<EditorialInsight> {
  const client = requireSupabase();
  const {
    data: { user },
  } = await client.auth.getUser();

  const slug = (input.slug || buildInsightSlug(input.title)).trim();
  const isPublishing = input.status === 'published';
  const publishedAt = isPublishing
    ? input.publishedAt || new Date().toISOString()
    : null;

  const payload = {
    slug,
    title: input.title.trim(),
    subtitle: input.subtitle.trim(),
    summary: input.summary.trim(),
    category: input.category,
    format: input.format,
    competencia_label: input.competenciaLabel.trim(),
    cover_style: input.coverImageUrl ? 'custom' : input.coverStyle,
    cover_kicker: input.coverKicker.trim(),
    cover_stat_value: input.coverStatValue.trim(),
    cover_stat_label: input.coverStatLabel.trim(),
    cover_image_url: input.coverImageUrl || null,
    body_paragraphs: input.bodyParagraphs.filter((p) => p.trim().length > 0),
    blocks: input.blocks,
    source_note: input.sourceNote.trim() || DEFAULT_INSIGHT_SOURCE_NOTE,
    status: input.status,
    featured: Boolean(input.featured),
    published_at: publishedAt,
  };

  if (input.id) {
    const { data, error } = await client
      .from('editorial_insights')
      .update(payload)
      .eq('id', input.id)
      .select(PUBLIC_INSIGHT_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(`Falha ao atualizar publicação: ${error?.message}`);
    }
    const saved = mapRowToInsight(data as unknown as EditorialInsightRow);
    await logInsightAudit('insight_updated', saved.id, {
      slug: saved.slug,
      status: saved.status,
    });
    return saved;
  }

  const { data, error } = await client
    .from('editorial_insights')
    .insert({
      ...payload,
      created_by: user?.id ?? null,
    })
    .select(PUBLIC_INSIGHT_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(`Falha ao salvar rascunho: ${error?.message}`);
  }
  const saved = mapRowToInsight(data as unknown as EditorialInsightRow);
  await logInsightAudit(
    isPublishing ? 'insight_published' : 'insight_created',
    saved.id,
    { slug: saved.slug }
  );
  return saved;
}

export async function toggleInsightPublishedStatus(
  id: string,
  publish: boolean
): Promise<EditorialInsight> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('editorial_insights')
    .update({
      status: publish ? 'published' : 'draft',
      published_at: publish ? new Date().toISOString() : null,
    })
    .eq('id', id)
    .select(PUBLIC_INSIGHT_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(`Falha ao alterar status: ${error?.message}`);
  }
  const saved = mapRowToInsight(data as unknown as EditorialInsightRow);
  await logInsightAudit(
    publish ? 'insight_published' : 'insight_unpublished',
    saved.id,
    { slug: saved.slug }
  );
  return saved;
}

export async function deleteEditorialInsight(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('editorial_insights')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(`Falha ao excluir publicação: ${error.message}`);
  }
  await logInsightAudit('insight_deleted', id, {});
}

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_COVER_BYTES = 3 * 1024 * 1024; // 3 MB

export async function uploadInsightCoverImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    throw new Error('Envie apenas imagens PNG, JPG ou WebP.');
  }
  if (file.size <= 0 || file.size > MAX_COVER_BYTES) {
    throw new Error('A imagem de capa deve ter no máximo 3 MB.');
  }

  const client = requireSupabase();
  const ext =
    file.type === 'image/png'
      ? 'png'
      : file.type === 'image/webp'
        ? 'webp'
        : 'jpg';
  const filePath = `covers/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await client.storage
    .from('insight-media')
    .upload(filePath, file, {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw new Error(`Falha ao enviar imagem de capa: ${error.message}`);
  }

  const { data } = client.storage.from('insight-media').getPublicUrl(filePath);
  return data.publicUrl;
}
