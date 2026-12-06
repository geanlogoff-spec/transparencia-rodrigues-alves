import { ServidorConsolidado } from '../types/payroll';
import { formatBRL, formatPercent, normalizeText } from './formatters';

export interface GlossaryEntry {
  sigla: string;
  titulo: string;
  descricao: string;
  categoria: 'financeiro' | 'institucional' | 'carreira';
}

export interface ServerCostBreakdown {
  contratual: number;
  bruto: number;
  liquido: number;
  liquidoPositivo: number;
  retencoes: number;
  rgpsEmpregado: number;
  ratFat: number;
  patronal: number;
  encargosPatronais: number;
  custoTotalMunicipio: number;
  pctLiquidoDoBruto: number;
  pctLiquidoDoCusto: number;
  pctRetencoesDoCusto: number;
  pctEncargosDoCusto: number;
  isAutonomoSemBruto: boolean;
}

export const FINANCIAL_TERM_HELP: Record<string, string> = {
  contratual:
    'Vencimento-base fixado em lei ou contrato para o cargo e nível salarial, antes de gratificações, adicionais ou plantões.',
  bruta:
    'Total de proventos na competência (vencimento-base + gratificações, adicionais e eventuais vantagens), antes dos descontos legais.',
  liquida:
    'Valor efetivamente creditado ao servidor após os descontos obrigatórios (como INSS/RGPS, IRRF) e eventuais consignações.',
  rgpsEmpregado:
    'Contribuição previdenciária (INSS) descontada diretamente do salário bruto do servidor. Já está embutida na Remuneração Bruta.',
  ratFat:
    'Riscos Ambientais do Trabalho (RAT) multiplicado pelo Fator Acidentário de Prevenção (FAP/FAT): encargo pago pela Prefeitura para custear benefícios por acidente de trabalho.',
  rgpsPatronal:
    'Cota previdenciária patronal recolhida pela Prefeitura ao INSS sobre a folha. Não sai do bolso do servidor, mas compõe o Custo Total ao Município.',
  custoTotal:
    'Desembolso total do município na competência: soma da Remuneração Bruta + RGPS Patronal + RAT × FAT. Encargos patronais vão à Previdência, não para a conta do servidor.',
};

interface ContextualAcronymRule {
  sigla: string;
  titulo: string;
  descricao: string;
  categoria: GlossaryEntry['categoria'];
  match: (combinedNorm: string, combinedUpper: string) => boolean;
}

const CONTEXTUAL_ACRONYM_RULES: ContextualAcronymRule[] = [
  {
    sigla: 'PMRA',
    titulo: 'Prefeitura Municipal de Rodrigues Alves',
    descricao:
      'Sigla da entidade pagadora principal do Poder Executivo municipal de Rodrigues Alves (AC).',
    categoria: 'institucional',
    match: (norm) => norm.includes('pmra'),
  },
  {
    sigla: 'RGPS',
    titulo: 'Regime Geral de Previdência Social (INSS)',
    descricao:
      'Sistema previdenciário público gerido pelo INSS. Possui a parcela descontada do servidor (RGPS Empregado) e a cota paga pela Prefeitura (RGPS Patronal).',
    categoria: 'financeiro',
    match: () => true,
  },
  {
    sigla: 'RAT × FAT',
    titulo: 'Riscos Ambientais do Trabalho × Fator Acidentário',
    descricao:
      'Contribuição previdenciária adicional paga pelo município (alíquota ajustada pelo índice acidentário FAP/FAT) para financiar benefícios decorrentes de acidentes de trabalho.',
    categoria: 'financeiro',
    match: () => true,
  },
  {
    sigla: 'RJU',
    titulo: 'Regime Jurídico Único',
    descricao:
      'Estatuto legal que estabelece direitos, deveres e regras de contratação dos servidores públicos municipais (incluindo contratos temporários sob o regime do estatuto).',
    categoria: 'institucional',
    match: (_norm, upper) => /\bRJU\b/.test(upper),
  },
  {
    sigla: 'FUNDEB',
    titulo: 'Fundo de Manutenção e Desenvolvimento da Educação Básica',
    descricao:
      'Fundo constitucional que financia a educação básica pública. A indicação "70%" refere-se à parcela mínima obrigatória destinada à remuneração dos profissionais da educação.',
    categoria: 'institucional',
    match: (norm) => norm.includes('fundeb'),
  },
  {
    sigla: 'CEC',
    titulo: 'Cargo em Comissão (CEC-1 a CEC-8)',
    descricao:
      'Enquadramento salarial de cargos de direção, chefia ou assessoramento de livre nomeação e exoneração na administração municipal.',
    categoria: 'carreira',
    match: (_norm, upper) => /\bCEC[\s-]?\d*/.test(upper),
  },
  {
    sigla: 'PE 1 / PE 3 / PE 4',
    titulo: 'Professor de Educação Básica (Níveis de Carreira)',
    descricao:
      'Referência do plano de carreira do magistério municipal conforme a titulação e progressão funcional do docente (nível médio, graduação, especialização/pós).',
    categoria: 'carreira',
    match: (_norm, upper) => /\bPE\s?[1-4]\b/.test(upper),
  },
  {
    sigla: 'UBS',
    titulo: 'Unidade Básica de Saúde',
    descricao:
      'Posto de atendimento primário à saúde do SUS onde atuam equipes de atenção básica, enfermagem, médicos e agentes comunitários.',
    categoria: 'institucional',
    match: (_norm, upper) => /\bUBS\b/.test(upper),
  },
  {
    sigla: 'PACS',
    titulo: 'Programa de Agentes Comunitários de Saúde',
    descricao:
      'Estratégia de saúde pública voltada ao acompanhamento preventivo das famílias nas comunidades urbanas e rurais.',
    categoria: 'institucional',
    match: (_norm, upper) => /\bPACS\b/.test(upper),
  },
  {
    sigla: 'ESF',
    titulo: 'Estratégia Saúde da Família',
    descricao:
      'Modelo de atenção primária do SUS com equipes multiprofissionais (médico, enfermeiro, técnico e agentes) vinculadas a um território.',
    categoria: 'institucional',
    match: (_norm, upper) => /\bESF\b/.test(upper),
  },
  {
    sigla: 'PSB',
    titulo: 'Proteção Social Básica',
    descricao:
      'Conjunto de serviços de assistência social voltados à prevenção de vulnerabilidades (como o CRAS e programas de apoio às famílias).',
    categoria: 'institucional',
    match: (_norm, upper) => /\bPSB\b/.test(upper),
  },
  {
    sigla: 'EJA',
    titulo: 'Educação de Jovens e Adultos',
    descricao:
      'Modalidade de ensino destinada a pessoas que não concluíram o ensino fundamental ou médio na idade escolar regular.',
    categoria: 'institucional',
    match: (_norm, upper) => /\bEJA\b/.test(upper),
  },
  {
    sigla: 'Autônomo',
    titulo: 'Prestador de Serviço Autônomo',
    descricao:
      'Vínculo eventual de prestação de serviços sem relação estatutária permanente, podendo constar apenas o recolhimento previdenciário (INSS) na competência.',
    categoria: 'carreira',
    match: (norm) => norm.includes('autonom'),
  },
];

/**
 * Detecta automaticamente quais siglas da folha municipal aparecem no registro do servidor,
 * retornando um glossário enxuto, relevante e em linguagem simples para o cidadão.
 */
export function detectServerAcronyms(servidor: ServidorConsolidado): GlossaryEntry[] {
  const combinedRaw = [
    servidor.entidade,
    servidor.tipoMatricula,
    servidor.vinculo,
    servidor.orgao,
    servidor.lotacao,
    servidor.cargo,
    servidor.nivelSalarial,
    servidor.organograma,
  ]
    .filter(Boolean)
    .join(' ');

  const combinedNorm = normalizeText(combinedRaw);
  const combinedUpper = combinedRaw.toUpperCase();

  return CONTEXTUAL_ACRONYM_RULES.filter((rule) =>
    rule.match(combinedNorm, combinedUpper)
  ).map(({ sigla, titulo, descricao, categoria }) => ({
    sigla,
    titulo,
    descricao,
    categoria,
  }));
}

/**
 * Calcula a composição financeira segura do servidor e do Custo Total ao Município,
 * lidando corretamente inclusive com prestadores autônomos sem remuneração bruta informada.
 */
export function calculateServerCostBreakdown(
  servidor: ServidorConsolidado
): ServerCostBreakdown {
  const bruto = Math.max(0, servidor.remuneracaoBruta);
  const liquido = servidor.remuneracaoLiquida;
  const liquidoPositivo = Math.max(0, liquido);
  const retencoes = bruto > 0 ? Math.max(0, bruto - liquidoPositivo) : 0;
  const rgpsEmpregado = Math.max(0, servidor.contribEmpregadoRGPS);
  const ratFat = Math.max(0, servidor.contribEmpregadoRatFat);
  const patronal = Math.max(0, servidor.contribPatronalRGPS);
  const encargosPatronais = patronal + ratFat;
  const custoTotalMunicipio = bruto + encargosPatronais;

  const pctLiquidoDoBruto =
    bruto > 0 ? Math.min(100, Math.max(0, (liquidoPositivo / bruto) * 100)) : 0;

  const pctLiquidoDoCusto =
    custoTotalMunicipio > 0
      ? Math.min(100, Math.max(0, (liquidoPositivo / custoTotalMunicipio) * 100))
      : 0;
  const pctRetencoesDoCusto =
    custoTotalMunicipio > 0
      ? Math.min(100, Math.max(0, (retencoes / custoTotalMunicipio) * 100))
      : 0;
  const pctEncargosDoCusto =
    custoTotalMunicipio > 0
      ? Math.min(100, Math.max(0, (encargosPatronais / custoTotalMunicipio) * 100))
      : 0;

  return {
    contratual: Math.max(0, servidor.remuneracaoContratual),
    bruto,
    liquido,
    liquidoPositivo,
    retencoes,
    rgpsEmpregado,
    ratFat,
    patronal,
    encargosPatronais,
    custoTotalMunicipio,
    pctLiquidoDoBruto,
    pctLiquidoDoCusto,
    pctRetencoesDoCusto,
    pctEncargosDoCusto,
    isAutonomoSemBruto: bruto === 0 && encargosPatronais > 0,
  };
}

/**
 * Monta um resumo limpo em texto para cópia rápida na área de transferência.
 */
export function buildServerClipboardSummary(
  servidor: ServidorConsolidado,
  breakdown: ServerCostBreakdown
): string {
  return [
    `RAIO-X DO SERVIDOR — DADOS PÚBLICOS (RODRIGUES ALVES - AC)`,
    `Servidor: ${servidor.nome} (Matrícula: ${servidor.matricula})`,
    `Cargo / Nível: ${servidor.cargo}${servidor.nivelSalarial && servidor.nivelSalarial !== 'N/A' ? ` (${servidor.nivelSalarial})` : ''}`,
    `Órgão / Lotação: ${servidor.orgao} · ${servidor.lotacao}`,
    `Vínculo / Situação: ${servidor.vinculo} · ${servidor.situacao}`,
    ``,
    `RESUMO FINANCEIRO:`,
    `• Remuneração Contratual: ${formatBRL(breakdown.contratual)}`,
    `• Remuneração Bruta: ${formatBRL(breakdown.bruto)}`,
    `• Retenções / Descontos: ${formatBRL(breakdown.retencoes)} (RGPS Empregado: ${formatBRL(breakdown.rgpsEmpregado)})`,
    `• Remuneração Líquida: ${formatBRL(breakdown.liquido)} (${formatPercent(breakdown.pctLiquidoDoBruto)} do bruto)`,
    `• Encargos Patronais (Prefeitura): ${formatBRL(breakdown.encargosPatronais)} (RGPS Patronal: ${formatBRL(breakdown.patronal)} + RAT×FAT: ${formatBRL(breakdown.ratFat)})`,
    `• Custo Total ao Município: ${formatBRL(breakdown.custoTotalMunicipio)}`,
  ].join('\n');
}
