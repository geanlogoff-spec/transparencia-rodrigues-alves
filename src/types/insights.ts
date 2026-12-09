export type InsightCategory =
  | 'evolucao_mensal'
  | 'orgaos'
  | 'entenda_a_folha'
  | 'flashcards'
  | 'curiosidades';

export type InsightFormat =
  | 'artigo'
  | 'flashcards'
  | 'infografico'
  | 'comparativo';

export type InsightCoverStyle = 'emerald' | 'amber' | 'slate' | 'custom';

export type InsightStatus = 'draft' | 'published';

export type InsightPreset =
  | 'resumo_competencia'
  | 'evolucao_mensal'
  | 'flashcards_educativos'
  | 'secretarias_vinculos'
  | 'tema_livre';

export interface KpiGridItem {
  label: string;
  value: string;
  helper?: string;
}

export interface KpiGridBlock {
  type: 'kpi_grid';
  title?: string;
  items: KpiGridItem[];
}

export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface ChartBlock {
  type: 'chart';
  title: string;
  subtitle?: string;
  chartType: 'bar' | 'horizontal_bar' | 'area' | 'pie';
  unit: 'brl' | 'count' | 'percent';
  data: ChartDataPoint[];
}

export interface FlashcardItem {
  front: string;
  back: string;
  tag?: string;
}

export interface FlashcardsBlock {
  type: 'flashcards';
  title: string;
  cards: FlashcardItem[];
}

export interface ComparisonTableBlock {
  type: 'comparison_table';
  title: string;
  columns: string[];
  rows: string[][];
}

export interface CalloutBlock {
  type: 'callout';
  title: string;
  text: string;
}

export type InsightBlock =
  | KpiGridBlock
  | ChartBlock
  | FlashcardsBlock
  | ComparisonTableBlock
  | CalloutBlock;

export interface EditorialInsight {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  category: InsightCategory;
  format: InsightFormat;
  competenciaLabel: string;
  coverStyle: InsightCoverStyle;
  coverKicker: string;
  coverStatValue: string;
  coverStatLabel: string;
  coverImageUrl: string | null;
  bodyParagraphs: string[];
  blocks: InsightBlock[];
  sourceNote: string;
  status: InsightStatus;
  featured: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EditorialInsightDraftInput = Omit<
  EditorialInsight,
  'id' | 'createdAt' | 'updatedAt' | 'publishedAt'
> & {
  id?: string;
  publishedAt?: string | null;
};

/**
 * Pacote estatístico estritamente agregado e anônimo enviado à Edge Function.
 * NUNCA contém nomes de servidores, matrículas, CPFs ou dados individuais.
 */
export interface AggregatedPayrollBrief {
  municipio: string;
  competenciaAtiva: {
    label: string;
    totalServidores: number;
    ativos: number;
    afastados: number;
    inativos: number;
    comissionados: number;
    comissionadosPct: number;
    totalContratual: number;
    totalBruto: number;
    totalLiquido: number;
    totalPatronalRGPS: number;
    totalRatFat: number;
    totalEncargosPatronais: number;
    custoTotalMunicipio: number;
    mediaBruta: number;
    medianaBruta: number;
    mediaLiquida: number;
  };
  principaisOrgaos: Array<{
    orgao: string;
    servidores: number;
    bruto: number;
    encargos: number;
    pctBruto: number;
  }>;
  distribuicaoVinculos: Array<{
    vinculo: string;
    servidores: number;
    pct: number;
    bruto: number;
  }>;
  principaisCargosAgregados: Array<{
    cargo: string;
    servidores: number;
    mediaBruta: number;
  }>;
  historicoMensal: Array<{
    competencia: string;
    servidores: number;
    bruto: number;
    liquido: number;
    encargosPatronais: number;
    custoTotal: number;
  }>;
}

export const INSIGHT_CATEGORY_META: Record<
  InsightCategory,
  { label: string; shortLabel: string }
> = {
  evolucao_mensal: { label: 'Evolução Mensal', shortLabel: 'Evolução' },
  orgaos: { label: 'Secretarias & Órgãos', shortLabel: 'Órgãos' },
  entenda_a_folha: { label: 'Entenda a Folha', shortLabel: 'Conceitos' },
  flashcards: { label: 'Flashcards', shortLabel: 'Flashcards' },
  curiosidades: { label: 'Curiosidades', shortLabel: 'Curiosidades' },
};

export const INSIGHT_FORMAT_LABELS: Record<InsightFormat, string> = {
  artigo: 'Boletim Analítico',
  flashcards: 'Flashcards Interativos',
  infografico: 'Infográfico & Gráficos',
  comparativo: 'Comparativo Histórico',
};

export const DEFAULT_INSIGHT_SOURCE_NOTE =
  'Análise estatística independente sobre dados públicos agregados de Rodrigues Alves (AC) · LAI nº 12.527/2011 · LGPD nº 13.709/2018. Caráter estritamente informativo, sem vínculo oficial com a Prefeitura.';
