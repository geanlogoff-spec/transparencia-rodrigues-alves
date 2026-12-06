import { FolhaType, PayrollDataset } from '../types/payroll';

export interface MonthOption {
  value: number; // 1..12
  padded: string; // '01'..'12'
  name: string; // 'Janeiro'..'Dezembro'
  short: string; // 'Jan'..'Dez'
}

export const MONTH_OPTIONS: MonthOption[] = [
  { value: 1, padded: '01', name: 'Janeiro', short: 'Jan' },
  { value: 2, padded: '02', name: 'Fevereiro', short: 'Fev' },
  { value: 3, padded: '03', name: 'Março', short: 'Mar' },
  { value: 4, padded: '04', name: 'Abril', short: 'Abr' },
  { value: 5, padded: '05', name: 'Maio', short: 'Mai' },
  { value: 6, padded: '06', name: 'Junho', short: 'Jun' },
  { value: 7, padded: '07', name: 'Julho', short: 'Jul' },
  { value: 8, padded: '08', name: 'Agosto', short: 'Ago' },
  { value: 9, padded: '09', name: 'Setembro', short: 'Set' },
  { value: 10, padded: '10', name: 'Outubro', short: 'Out' },
  { value: 11, padded: '11', name: 'Novembro', short: 'Nov' },
  { value: 12, padded: '12', name: 'Dezembro', short: 'Dez' },
];

export const FOLHA_TYPE_OPTIONS: Array<{
  value: FolhaType;
  label: string;
  suffixLabel: string;
  fileSuffix: string;
  orderBonus: number;
}> = [
  {
    value: 'mensal',
    label: 'Folha Mensal',
    suffixLabel: '',
    fileSuffix: '',
    orderBonus: 0,
  },
  {
    value: 'decimo_terceiro',
    label: '13º Salário',
    suffixLabel: ' · 13º Salário',
    fileSuffix: '_13salario',
    orderBonus: 1,
  },
  {
    value: 'complementar',
    label: 'Complementar',
    suffixLabel: ' · Complementar',
    fileSuffix: '_complementar',
    orderBonus: 2,
  },
  {
    value: 'rescisao',
    label: 'Rescisão / Extra',
    suffixLabel: ' · Extra',
    fileSuffix: '_extra',
    orderBonus: 3,
  },
];

export interface CompetenciaInput {
  month: number;
  year: number;
  folhaType: FolhaType;
}

export interface StandardizedCompetenciaMeta {
  competenciaMonth: number;
  competenciaYear: number;
  folhaType: FolhaType;
  competenciaKey: string;
  label: string;
  standardFileName: string;
}

const MONTH_NAME_TOKENS: Array<{ month: number; patterns: string[] }> = [
  { month: 1, patterns: ['janeiro', 'jan'] },
  { month: 2, patterns: ['fevereiro', 'fev'] },
  { month: 3, patterns: ['marco', 'mar'] },
  { month: 4, patterns: ['abril', 'abr'] },
  { month: 5, patterns: ['maio', 'mai'] },
  { month: 6, patterns: ['junho', 'jun'] },
  { month: 7, patterns: ['julho', 'jul'] },
  { month: 8, patterns: ['agosto', 'ago'] },
  { month: 9, patterns: ['setembro', 'set'] },
  { month: 10, patterns: ['outubro', 'out'] },
  { month: 11, patterns: ['novembro', 'nov'] },
  { month: 12, patterns: ['dezembro', 'dez'] },
];

/**
 * Detecta automaticamente Mês, Ano e Tipo de Folha a partir do nome original do arquivo CSV.
 * Ex.: "Servidores e Remunerações - 11- 2026.CSV" -> { month: 11, year: 2026, folhaType: 'mensal' }
 */
export function detectCompetenciaFromFileName(fileName: string): CompetenciaInput {
  const now = new Date();
  const fallbackYear = now.getFullYear();
  const fallbackMonth = now.getMonth() + 1;

  const base = fileName
    .replace(/\.csv$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  // Tipo de folha
  let folhaType: FolhaType = 'mensal';
  if (/13[oº°]?|decimo/.test(base)) {
    folhaType = 'decimo_terceiro';
  } else if (/complementar|suplementar/.test(base)) {
    folhaType = 'complementar';
  } else if (/rescis|extra/.test(base)) {
    folhaType = 'rescisao';
  }

  let detectedYear: number | null = null;
  let detectedMonth: number | null = null;

  // Padrão 1: YYYY-MM / YYYY_MM / YYYY.MM / YYYY MM
  const ymdMatch = base.match(/(20[1-3]\d)[\s._-]+(0?[1-9]|1[0-2])(?:\b|[\s._-])/);
  if (ymdMatch) {
    detectedYear = Number.parseInt(ymdMatch[1], 10);
    detectedMonth = Number.parseInt(ymdMatch[2], 10);
  }

  // Padrão 2: MM-YYYY / MM_YYYY / MM.YYYY / MM - YYYY (ex: "- 11- 2026")
  if (!detectedMonth || !detectedYear) {
    const mdyMatch = base.match(/(?:^|[\s._-])(0?[1-9]|1[0-2])[\s._-]+(20[1-3]\d)\b/);
    if (mdyMatch) {
      detectedMonth = Number.parseInt(mdyMatch[1], 10);
      detectedYear = Number.parseInt(mdyMatch[2], 10);
    }
  }

  // Padrão 3: Nome do mês por extenso/abreviação + ano
  if (!detectedYear) {
    const yearOnly = base.match(/\b(20[1-3]\d)\b/);
    if (yearOnly) {
      detectedYear = Number.parseInt(yearOnly[1], 10);
    }
  }
  if (!detectedMonth) {
    for (const item of MONTH_NAME_TOKENS) {
      if (
        item.patterns.some((pat) => new RegExp(`\\b${pat}\\b`, 'i').test(base))
      ) {
        detectedMonth = item.month;
        break;
      }
    }
  }

  return {
    month:
      detectedMonth && detectedMonth >= 1 && detectedMonth <= 12
        ? detectedMonth
        : fallbackMonth,
    year:
      detectedYear && detectedYear >= 2015 && detectedYear <= 2035
        ? detectedYear
        : fallbackYear,
    folhaType,
  };
}

/**
 * Gera os metadados padronizados (rótulo de exibição, chave cronológica e nome de arquivo).
 */
export function buildStandardCompetenciaMeta(
  input: CompetenciaInput
): StandardizedCompetenciaMeta {
  const safeMonth = Math.min(12, Math.max(1, Math.round(input.month)));
  const safeYear = Math.min(2035, Math.max(2015, Math.round(input.year)));
  const monthOpt =
    MONTH_OPTIONS.find((m) => m.value === safeMonth) || MONTH_OPTIONS[0];
  const typeOpt =
    FOLHA_TYPE_OPTIONS.find((t) => t.value === input.folhaType) ||
    FOLHA_TYPE_OPTIONS[0];

  const baseKey = `${safeYear}-${monthOpt.padded}`;
  const competenciaKey =
    input.folhaType === 'mensal' ? baseKey : `${baseKey}-${input.folhaType}`;

  const label = `${monthOpt.name} / ${safeYear}${typeOpt.suffixLabel}`;
  const standardFileName = `folha_rodrigues_alves_${safeYear}_${monthOpt.padded}${typeOpt.fileSuffix}.csv`;

  return {
    competenciaMonth: safeMonth,
    competenciaYear: safeYear,
    folhaType: input.folhaType,
    competenciaKey,
    label,
    standardFileName,
  };
}

function getDatasetSortScore(ds: PayrollDataset): number {
  const year = ds.competenciaYear ?? 0;
  const month = ds.competenciaMonth ?? 0;
  const typeOpt = FOLHA_TYPE_OPTIONS.find((t) => t.value === ds.folhaType);
  const bonus = typeOpt ? typeOpt.orderBonus : 0;
  return year * 1000 + month * 10 + bonus;
}

/**
 * Ordena competências da mais recente para a mais antiga (ex.: Dez/2026 -> Jan/2026).
 */
export function sortDatasetsChronologically(
  datasets: PayrollDataset[]
): PayrollDataset[] {
  return [...datasets].sort((a, b) => {
    const diff = getDatasetSortScore(b) - getDatasetSortScore(a);
    if (diff !== 0) return diff;
    return b.importedAt.localeCompare(a.importedAt);
  });
}

/**
 * Resume o intervalo coberto pelos datasets carregados (ex.: "Nov/2026" ou "Jan–Nov/2026").
 */
export function buildPeriodRangeLabel(datasets: PayrollDataset[]): string {
  if (datasets.length === 0) return 'Sem base';
  const sorted = sortDatasetsChronologically(datasets);
  const formatShort = (ds: PayrollDataset) => {
    if (ds.competenciaMonth && ds.competenciaYear) {
      const m = MONTH_OPTIONS.find((opt) => opt.value === ds.competenciaMonth);
      return `${m?.short || ds.competenciaMonth}/${ds.competenciaYear}`;
    }
    return ds.label;
  };
  if (sorted.length === 1) return formatShort(sorted[0]);
  const newest = sorted[0];
  const oldest = sorted[sorted.length - 1];
  if (
    newest.competenciaYear &&
    oldest.competenciaYear &&
    newest.competenciaYear === oldest.competenciaYear
  ) {
    const oldM = MONTH_OPTIONS.find((m) => m.value === oldest.competenciaMonth);
    const newM = MONTH_OPTIONS.find((m) => m.value === newest.competenciaMonth);
    if (oldM && newM && oldM.value !== newM.value) {
      return `${oldM.short}–${newM.short}/${newest.competenciaYear}`;
    }
  }
  return `${formatShort(oldest)} → ${formatShort(newest)}`;
}
