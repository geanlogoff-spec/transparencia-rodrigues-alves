export interface RubricaItem {
  descricao: string;
  valor: number;
  linhaOriginal: number;
}

export interface ServidorConsolidado {
  id: string; // Chave única: Matrícula + Entidade (normalizada)
  entidade: string;
  nome: string;
  cargo: string;
  matricula: string;
  tipoMatricula: string;
  vinculo: string;
  orgao: string;
  lotacao: string;
  nivelSalarial: string;
  organograma: string;
  contribEmpregadoRGPS: number;
  contribEmpregadoRatFat: number;
  contribPatronalRGPS: number;
  situacao: string;
  remuneracaoContratual: number;
  remuneracaoBruta: number;
  remuneracaoLiquida: number;
  efetivoComissionado: boolean;
  efetivoComissionadoRaw: string;
  rubricas: RubricaItem[];
  totalRubricasValor: number;
  quantidadeLinhasCSV: number;
}

export type FolhaType = 'mensal' | 'decimo_terceiro' | 'complementar' | 'rescisao';

export interface PayrollDatasetSummary {
  totalServidores: number;
  totalOrgaos: number;
  totalBruto: number;
  totalLiquido: number;
  totalEncargosPatronais: number;
}

export interface PayrollDataset {
  id: string;
  fileName: string;
  originalFileName?: string;
  label: string;
  competenciaMonth?: number;
  competenciaYear?: number;
  folhaType?: FolhaType;
  competenciaKey?: string;
  publishedInPublic?: boolean;
  isDefaultPublic?: boolean;
  importedAt: string;
  encoding: string;
  totalRawRows: number;
  servidores: ServidorConsolidado[];
  servidoresLoaded?: boolean;
  summary?: PayrollDatasetSummary;
  warnings: string[];
  isSample?: boolean;
  source?: 'supabase' | 'local';
}

export type ComissionadoFilter = 'all' | 'sim' | 'nao';

export interface GlobalFilters {
  search: string;
  entidade: string[];
  orgao: string[];
  lotacao: string[];
  organograma: string[];
  cargo: string[];
  vinculo: string[];
  tipoMatricula: string[];
  situacao: string[];
  nivelSalarial: string[];
  rubrica: string[];
  salarioMin: number | null;
  salarioMax: number | null;
  comissionado: ComissionadoFilter;
}

export type FilterDimensionKey =
  | 'entidade'
  | 'orgao'
  | 'lotacao'
  | 'organograma'
  | 'cargo'
  | 'vinculo'
  | 'tipoMatricula'
  | 'situacao'
  | 'nivelSalarial';

export type NavigationTab =
  | 'import'
  | 'overview'
  | 'structure'
  | 'charts'
  | 'servers'
  | 'comparison'
  | 'reports'
  | 'insights';

export interface KpiSummary {
  totalServidores: number;
  ativosCount: number;
  afastadosCount: number;
  inativosCount: number;
  outrasSituacoesCount: number;
  totalContratual: number;
  totalBruto: number;
  variacaoBrutoSobreContratualPct: number;
  totalLiquido: number;
  totalPatronalRGPS: number;
  totalEmpregadoRGPS: number;
  totalRatFat: number;
  totalEncargosPatronais: number;
  mediaBruta: number;
  medianaBruta: number;
  mediaLiquida: number;
  comissionadosCount: number;
  comissionadosPct: number;
  totalRubricasCount: number;
}

export type ReportNominalColumnKey =
  | 'nome'
  | 'matricula'
  | 'tipoMatricula'
  | 'cargo'
  | 'nivelSalarial'
  | 'orgao'
  | 'lotacao'
  | 'organograma'
  | 'vinculo'
  | 'situacao'
  | 'efetivoComissionado'
  | 'rubricasCount'
  | 'remuneracaoContratual'
  | 'remuneracaoBruta'
  | 'contribEmpregadoRGPS'
  | 'contribEmpregadoRatFat'
  | 'contribPatronalRGPS'
  | 'remuneracaoLiquida';

export interface ReportQuadroFlags {
  kpis: boolean;
  estrutura: boolean;
  vinculos: boolean;
  cargos: boolean;
  rubricas: boolean;
  nominal: boolean;
}

export interface PrintableFilterItem {
  id: string;
  dimensionLabel: string;
  valuesText: string;
  fullText: string;
}

export const DEFAULT_REPORT_TITLE =
  'Relatório Analítico de Folha — Dados Públicos de Rodrigues Alves';

export const DEFAULT_REPORT_FOOTER_DISCLAIMER =
  'Análise independente sobre dados públicos (CSV) da Prefeitura de Rodrigues Alves · Plataforma privada de análise, sem vínculo oficial com o órgão público.';

export interface ReportExportConfig {
  customTitle: string;
  auditObservation: string;
  orientation: 'landscape' | 'portrait';
  breakByOrgao: boolean;
  showFilterSummaryBox: boolean;
  authorLabel?: string;
  footerDisclaimer?: string;
  nominalSort?: 'bruto_desc' | 'liquido_desc' | 'nome_asc' | 'orgao_asc';
  fileNameSuffix?: string;
  structureGroup: 'orgao' | 'lotacao' | 'organograma';
  quadros: ReportQuadroFlags;
  nominalColumns: ReportNominalColumnKey[];
  selectedFilterDescriptions: string[];
  csvIncludeFilterHeader: boolean;
}

export const INITIAL_FILTERS: GlobalFilters = {
  search: '',
  entidade: [],
  orgao: [],
  lotacao: [],
  organograma: [],
  cargo: [],
  vinculo: [],
  tipoMatricula: [],
  situacao: [],
  nivelSalarial: [],
  rubrica: [],
  salarioMin: null,
  salarioMax: null,
  comissionado: 'all',
};

export const CSV_EXPECTED_COLUMNS = [
  'Entidade',
  'Nome do servidor',
  'Cargo',
  'Matrícula',
  'Tipo de matricula',
  'Vínculo empregatício',
  'Órgão',
  'Lotação',
  'Descrição',
  'Valor R$',
  'Nível salarial',
  'Organograma',
  'Contribuição empregado(RGPS) R$',
  'Contribuição empregado(RAT x FAT)R$',
  'Contribuição patronal(RGPS) R$',
  'Situação',
  'Remuneração contratual R$',
  'Remuneração bruta R$',
  'Remuneração líquida R$',
  'Efetivo em cargo comissionado',
] as const;
