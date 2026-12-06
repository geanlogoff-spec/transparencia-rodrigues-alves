const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactBrlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const integerFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'R$ 0,00';
  }
  return brlFormatter.format(value);
}

export function formatCompactBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'R$ 0';
  }
  if (Math.abs(value) < 1000) {
    return brlFormatter.format(value);
  }
  return compactBrlFormatter.format(value);
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '0';
  }
  return integerFormatter.format(Math.round(value));
}

export function formatPercent(value: number | null | undefined, includeSign = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '0,0%';
  }
  const formatted = `${percentFormatter.format(value)}%`;
  if (includeSign && value > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

/**
 * Converte strings monetárias no padrão brasileiro ("R$ 3.450,80", "3.450,80", "-125,40")
 * ou numérico internacional ("3450.80") para float com segurança.
 */
export function parseBrazilianCurrency(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (raw === null || raw === undefined) {
    return 0;
  }

  let str = String(raw).trim();
  if (!str || str === '-' || str === '--') {
    return 0;
  }

  // Detectar sinal negativo ou parênteses contábeis "(1.234,56)"
  const isNegative = str.includes('-') || (str.startsWith('(') && str.endsWith(')'));

  // Remover símbolo R$, espaços, letras e parênteses
  str = str.replace(/[R$\s()a-zA-Z]/g, '').replace(/-/g, '').trim();
  if (!str) {
    return 0;
  }

  const lastComma = str.lastIndexOf(',');
  const lastDot = str.lastIndexOf('.');

  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // Formato brasileiro: 1.234.567,89
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato internacional: 1,234,567.89
      str = str.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    // Apenas vírgula: 3450,80
    str = str.replace(',', '.');
  } else if (lastDot > -1) {
    // Apenas ponto: verificar se é separador de milhar (ex: 3.450, 1.234.567) ou decimal (3450.80)
    const parts = str.split('.');
    const isThousandsPattern =
      parts.length > 2 ||
      (parts.length === 2 && parts[0].length <= 3 && parts[1].length === 3);
    if (isThousandsPattern) {
      str = str.replace(/\./g, '');
    }
  }

  const parsed = Number.parseFloat(str);
  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return isNegative ? -parsed : parsed;
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function parseSimNao(raw: unknown): { isSim: boolean; display: string } {
  const cleaned = String(raw ?? '').trim();
  const norm = normalizeText(cleaned);
  if (
    norm === 'sim' ||
    norm === 's' ||
    norm === 'true' ||
    norm === '1' ||
    norm === 'ativo' ||
    norm.startsWith('sim')
  ) {
    return { isSim: true, display: 'Sim' };
  }
  return { isSim: false, display: 'Não' };
}

export function classifySituacao(situacao: string): 'ativo' | 'afastado' | 'inativo' | 'outro' {
  const norm = normalizeText(situacao);
  if (
    norm.includes('demit') ||
    norm.includes('exoner') ||
    norm.includes('inativ') ||
    norm.includes('aposent') ||
    norm.includes('rescind') ||
    norm.includes('deslig') ||
    norm.includes('encerrad') ||
    norm.includes('falec')
  ) {
    return 'inativo';
  }
  if (
    norm.includes('afast') ||
    norm.includes('licenc') ||
    norm.includes('ferias') ||
    norm.includes('cedid') ||
    norm.includes('maternidade') ||
    norm.includes('auxilio') ||
    norm.includes('suspens')
  ) {
    return 'afastado';
  }
  if (
    norm.includes('ativ') ||
    norm.includes('normal') ||
    norm.includes('exerc') ||
    norm.includes('trabalh') ||
    norm.includes('emservic') ||
    norm.includes('servico')
  ) {
    return 'ativo';
  }
  return 'outro';
}

const CONSOLIDATED_RUBRICA_MARKER = 'semdetalhamentoderubricaconsolidado';

/**
 * Indica se a lista de rubricas possui detalhamento real de verbas
 * ou se a competência veio apenas em formato consolidado (sem abertura por verba).
 */
export function hasDetailedRubricas(
  rubricas: ReadonlyArray<{ descricao: string; valor: number }>
): boolean {
  if (rubricas.length === 0) return false;
  if (rubricas.length > 1) return true;
  const first = rubricas[0];
  const norm = normalizeText(first.descricao);
  if (
    first.valor === 0 &&
    (!norm || norm === CONSOLIDATED_RUBRICA_MARKER || first.descricao.trim() === '-')
  ) {
    return false;
  }
  return true;
}
