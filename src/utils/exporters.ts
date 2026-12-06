import writeXlsxFile, { type Row, type SheetData } from 'write-excel-file/browser';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { PlatformTheme } from '../context/ThemeContext';
import {
  DEFAULT_REPORT_FOOTER_DISCLAIMER,
  DEFAULT_REPORT_TITLE,
  KpiSummary,
  PayrollDataset,
  ReportExportConfig,
  ReportNominalColumnKey,
  ServidorConsolidado,
} from '../types/payroll';
import {
  aggregateByCargoOrNivel,
  aggregateByStructure,
  aggregateDistribution,
  aggregateRubricas,
  calculateKpiSummary,
} from './analytics';
import { formatBRL, formatInteger, formatPercent } from './formatters';

export interface NominalColumnDefinition {
  key: ReportNominalColumnKey;
  label: string;
  shortLabel: string;
  align: 'left' | 'right' | 'center';
  locked?: boolean;
  defaultSelected: boolean;
  getValue: (srv: ServidorConsolidado) => string;
  getRawValue: (srv: ServidorConsolidado) => string | number;
  getTotalValue?: (kpi: KpiSummary, count: number) => string;
}

export const REPORT_NOMINAL_COLUMNS: NominalColumnDefinition[] = [
  {
    key: 'nome',
    label: 'Nome do Servidor',
    shortLabel: 'Nome do Servidor',
    align: 'left',
    locked: true,
    defaultSelected: true,
    getValue: (s) => s.nome,
    getRawValue: (s) => s.nome,
    getTotalValue: (_kpi, count) => `TOTAL (${formatInteger(count)} serv.)`,
  },
  {
    key: 'matricula',
    label: 'Matrícula',
    shortLabel: 'Matrícula',
    align: 'left',
    defaultSelected: true,
    getValue: (s) => s.matricula,
    getRawValue: (s) => s.matricula,
  },
  {
    key: 'tipoMatricula',
    label: 'Tipo Matrícula',
    shortLabel: 'Tipo Mat.',
    align: 'left',
    defaultSelected: false,
    getValue: (s) => s.tipoMatricula,
    getRawValue: (s) => s.tipoMatricula,
  },
  {
    key: 'cargo',
    label: 'Cargo',
    shortLabel: 'Cargo',
    align: 'left',
    defaultSelected: true,
    getValue: (s) => s.cargo,
    getRawValue: (s) => s.cargo,
  },
  {
    key: 'nivelSalarial',
    label: 'Nível Salarial',
    shortLabel: 'Nível',
    align: 'left',
    defaultSelected: false,
    getValue: (s) => s.nivelSalarial,
    getRawValue: (s) => s.nivelSalarial,
  },
  {
    key: 'orgao',
    label: 'Órgão Municipal',
    shortLabel: 'Órgão',
    align: 'left',
    defaultSelected: true,
    getValue: (s) => s.orgao,
    getRawValue: (s) => s.orgao,
  },
  {
    key: 'lotacao',
    label: 'Lotação',
    shortLabel: 'Lotação',
    align: 'left',
    defaultSelected: false,
    getValue: (s) => s.lotacao,
    getRawValue: (s) => s.lotacao,
  },
  {
    key: 'organograma',
    label: 'Organograma',
    shortLabel: 'Organograma',
    align: 'left',
    defaultSelected: false,
    getValue: (s) => s.organograma,
    getRawValue: (s) => s.organograma,
  },
  {
    key: 'vinculo',
    label: 'Vínculo Empregatício',
    shortLabel: 'Vínculo',
    align: 'left',
    defaultSelected: true,
    getValue: (s) => s.vinculo,
    getRawValue: (s) => s.vinculo,
  },
  {
    key: 'situacao',
    label: 'Situação Funcional',
    shortLabel: 'Situação',
    align: 'left',
    defaultSelected: true,
    getValue: (s) => s.situacao,
    getRawValue: (s) => s.situacao,
  },
  {
    key: 'efetivoComissionado',
    label: 'Efetivo Comissionado',
    shortLabel: 'Comiss.',
    align: 'center',
    defaultSelected: false,
    getValue: (s) => s.efetivoComissionadoRaw,
    getRawValue: (s) => s.efetivoComissionadoRaw,
  },
  {
    key: 'rubricasCount',
    label: 'Qtd. Rubricas',
    shortLabel: 'Rubr.',
    align: 'center',
    defaultSelected: true,
    getValue: (s) => String(s.rubricas.length),
    getRawValue: (s) => s.rubricas.length,
    getTotalValue: (kpi) => formatInteger(kpi.totalRubricasCount),
  },
  {
    key: 'remuneracaoContratual',
    label: 'Contratual (R$)',
    shortLabel: 'Contratual (R$)',
    align: 'right',
    defaultSelected: true,
    getValue: (s) => formatBRL(s.remuneracaoContratual),
    getRawValue: (s) => s.remuneracaoContratual,
    getTotalValue: (kpi) => formatBRL(kpi.totalContratual),
  },
  {
    key: 'remuneracaoBruta',
    label: 'Rem. Bruta (R$)',
    shortLabel: 'Bruto (R$)',
    align: 'right',
    defaultSelected: true,
    getValue: (s) => formatBRL(s.remuneracaoBruta),
    getRawValue: (s) => s.remuneracaoBruta,
    getTotalValue: (kpi) => formatBRL(kpi.totalBruto),
  },
  {
    key: 'contribEmpregadoRGPS',
    label: 'RGPS Serv. (R$)',
    shortLabel: 'RGPS Serv.',
    align: 'right',
    defaultSelected: true,
    getValue: (s) => formatBRL(s.contribEmpregadoRGPS),
    getRawValue: (s) => s.contribEmpregadoRGPS,
    getTotalValue: (kpi) => formatBRL(kpi.totalEmpregadoRGPS),
  },
  {
    key: 'contribEmpregadoRatFat',
    label: 'RAT × FAT (R$)',
    shortLabel: 'RAT×FAT',
    align: 'right',
    defaultSelected: false,
    getValue: (s) => formatBRL(s.contribEmpregadoRatFat),
    getRawValue: (s) => s.contribEmpregadoRatFat,
    getTotalValue: (kpi) => formatBRL(kpi.totalRatFat),
  },
  {
    key: 'contribPatronalRGPS',
    label: 'Patronal RGPS (R$)',
    shortLabel: 'Patronal',
    align: 'right',
    defaultSelected: false,
    getValue: (s) => formatBRL(s.contribPatronalRGPS),
    getRawValue: (s) => s.contribPatronalRGPS,
    getTotalValue: (kpi) => formatBRL(kpi.totalPatronalRGPS),
  },
  {
    key: 'remuneracaoLiquida',
    label: 'Rem. Líquida (R$)',
    shortLabel: 'Líquido (R$)',
    align: 'right',
    defaultSelected: true,
    getValue: (s) => formatBRL(s.remuneracaoLiquida),
    getRawValue: (s) => s.remuneracaoLiquida,
    getTotalValue: (kpi) => formatBRL(kpi.totalLiquido),
  },
];

function sanitizeFileName(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

function formatNumberForCSV(num: number): string {
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Neutraliza ataques de CSV / Spreadsheet Formula Injection (CWE-1236):
 * impede que strings iniciadas por =, +, -, @, TAB ou CR sejam interpretadas
 * como fórmulas executáveis pelo Excel / LibreOffice.
 */
const FORMULA_TRIGGER_RE = /^[\s]*[=+\-@\t\r]/;
const PURE_SIGNED_NUMBER_RE = /^[+-]?\d+([.,]\d+)?$/;

function neutralizeFormulaCell(value: string): string {
  if (!value) return value;
  if (PURE_SIGNED_NUMBER_RE.test(value.trim())) return value;
  if (FORMULA_TRIGGER_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeCSVField(value: string): string {
  const safe = neutralizeFormulaCell(value);
  if (
    safe.includes(';') ||
    safe.includes('"') ||
    safe.includes('\n') ||
    safe.includes('\r')
  ) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function buildExcelSheetData(
  rows: Array<Record<string, string | number>>
): SheetData {
  if (rows.length === 0) {
    return [[{ value: 'Sem registros para o recorte selecionado.' }]];
  }
  const headers = Object.keys(rows[0]);
  const headerRow: Row = headers.map((h) => ({
    value: neutralizeFormulaCell(h),
    fontWeight: 'bold' as const,
  }));
  const dataRows: Row[] = rows.map((row) =>
    headers.map((h) => {
      const val = row[h];
      if (typeof val === 'number') {
        return { value: Number.isFinite(val) ? val : 0, type: Number };
      }
      return {
        value: neutralizeFormulaCell(String(val ?? '')),
        type: String,
      };
    })
  );
  return [headerRow, ...dataRows];
}

/**
 * Exporta os servidores filtrados para CSV no padrão brasileiro (separador ';' e BOM UTF-8).
 * Suporta:
 * - 'detalhado': 20 colunas oficiais com todas as linhas de rubricas
 * - 'consolidado': 20 colunas oficiais com 1 linha consolidada por servidor
 * - 'personalizado': Apenas as colunas nominais selecionadas pelo usuário no Construtor
 */
export function exportFilteredToCSV(
  servidores: ServidorConsolidado[],
  datasetLabel: string,
  mode: 'consolidado' | 'detalhado' | 'personalizado' = 'detalhado',
  config?: Partial<ReportExportConfig>
): void {
  const lines: string[] = [];

  if (config?.csvIncludeFilterHeader) {
    lines.push(
      escapeCSVField(config.customTitle || DEFAULT_REPORT_TITLE)
    );
    lines.push(
      `Competência;${escapeCSVField(datasetLabel)};Emissão;${new Date().toLocaleString('pt-BR')}`
    );
    lines.push(
      `Origem;${escapeCSVField(config.footerDisclaimer || DEFAULT_REPORT_FOOTER_DISCLAIMER)}`
    );
    if (
      config.selectedFilterDescriptions &&
      config.selectedFilterDescriptions.length > 0
    ) {
      lines.push(
        `Filtros Selecionados;${escapeCSVField(config.selectedFilterDescriptions.join(' | '))}`
      );
    } else {
      lines.push('Filtros Selecionados;Base integral da competência (sem filtros)');
    }
    if (config.auditObservation?.trim()) {
      lines.push(`Observações;${escapeCSVField(config.auditObservation.trim())}`);
    }
    lines.push('');
  }

  if (mode === 'personalizado' && config?.nominalColumns?.length) {
    const activeColDefs = REPORT_NOMINAL_COLUMNS.filter(
      (c) => c.locked || config.nominalColumns?.includes(c.key)
    );
    lines.push(activeColDefs.map((c) => escapeCSVField(c.label)).join(';'));

    servidores.forEach((srv) => {
      const row = activeColDefs.map((c) => {
        const raw = c.getRawValue(srv);
        if (typeof raw === 'number' && c.key !== 'rubricasCount') {
          return formatNumberForCSV(raw);
        }
        return escapeCSVField(String(raw));
      });
      lines.push(row.join(';'));
    });
  } else {
    const header = [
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
    ];

    lines.push(header.join(';'));

    servidores.forEach((srv) => {
      if (mode === 'consolidado') {
        const descricaoResumo =
          srv.rubricas.length === 1
            ? srv.rubricas[0].descricao
            : `Consolidado (${srv.rubricas.length} rubricas)`;
        const row = [
          srv.entidade,
          srv.nome,
          srv.cargo,
          srv.matricula,
          srv.tipoMatricula,
          srv.vinculo,
          srv.orgao,
          srv.lotacao,
          descricaoResumo,
          formatNumberForCSV(srv.totalRubricasValor),
          srv.nivelSalarial,
          srv.organograma,
          formatNumberForCSV(srv.contribEmpregadoRGPS),
          formatNumberForCSV(srv.contribEmpregadoRatFat),
          formatNumberForCSV(srv.contribPatronalRGPS),
          srv.situacao,
          formatNumberForCSV(srv.remuneracaoContratual),
          formatNumberForCSV(srv.remuneracaoBruta),
          formatNumberForCSV(srv.remuneracaoLiquida),
          srv.efetivoComissionadoRaw,
        ].map(escapeCSVField);
        lines.push(row.join(';'));
      } else {
        srv.rubricas.forEach((rub) => {
          const row = [
            srv.entidade,
            srv.nome,
            srv.cargo,
            srv.matricula,
            srv.tipoMatricula,
            srv.vinculo,
            srv.orgao,
            srv.lotacao,
            rub.descricao,
            formatNumberForCSV(rub.valor),
            srv.nivelSalarial,
            srv.organograma,
            formatNumberForCSV(srv.contribEmpregadoRGPS),
            formatNumberForCSV(srv.contribEmpregadoRatFat),
            formatNumberForCSV(srv.contribPatronalRGPS),
            srv.situacao,
            formatNumberForCSV(srv.remuneracaoContratual),
            formatNumberForCSV(srv.remuneracaoBruta),
            formatNumberForCSV(srv.remuneracaoLiquida),
            srv.efetivoComissionadoRaw,
          ].map(escapeCSVField);
          lines.push(row.join(';'));
        });
      }
    });
  }

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const suffix =
    mode === 'personalizado'
      ? 'personalizado'
      : mode === 'consolidado'
        ? 'consolidado'
        : '20colunas';
  link.href = url;
  link.setAttribute(
    'download',
    `folha_rodrigues_alves_${sanitizeFileName(datasetLabel)}_${suffix}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exporta planilha Excel (.xlsx) sincronizada com as opções selecionadas no Construtor:
 * - Aba "Resumo & Filtros" (com filtros selecionados e KPIs)
 * - Aba "Por Estrutura" (se Quadro 02 selecionado)
 * - Aba "Vínculos & Cargos" (se Quadro 03 ou 04 selecionado)
 * - Aba "Quadro de Rubricas" (se Quadro 05 selecionado)
 * - Aba "Relação Nominal" (com as colunas selecionadas pelo usuário)
 * - Aba "Rubricas 20 Colunas" (auditoria completa)
 */
export async function exportFilteredToExcel(
  servidores: ServidorConsolidado[],
  datasetLabel: string,
  config?: ReportExportConfig,
  kpiOverride?: KpiSummary
): Promise<void> {
  const kpi = kpiOverride || calculateKpiSummary(servidores);
  const sheets: Array<{
    sheet: string;
    data: SheetData;
    columns?: Array<{ width: number }>;
  }> = [];

  // 1. Aba Resumo & Filtros Selecionados
  const resumoRows: Array<Record<string, string | number>> = [
    {
      Campo: 'Título do Relatório',
      Valor: config?.customTitle || DEFAULT_REPORT_TITLE,
    },
    { Campo: 'Competência / Base', Valor: datasetLabel },
    { Campo: 'Data de Emissão', Valor: new Date().toLocaleString('pt-BR') },
    {
      Campo: 'Natureza do Relatório',
      Valor: config?.footerDisclaimer || DEFAULT_REPORT_FOOTER_DISCLAIMER,
    },
    ...(config?.authorLabel?.trim()
      ? [{ Campo: 'Responsável pela Análise', Valor: config.authorLabel.trim() }]
      : []),
    {
      Campo: 'Filtros Selecionados Impressos',
      Valor:
        config?.selectedFilterDescriptions &&
        config.selectedFilterDescriptions.length > 0
          ? config.selectedFilterDescriptions.join(' | ')
          : 'Base integral da competência selecionada (sem filtros restritivos)',
    },
  ];

  if (config?.auditObservation?.trim()) {
    resumoRows.push({
      Campo: 'Observações da Análise',
      Valor: config.auditObservation.trim(),
    });
  }

  resumoRows.push(
    { Campo: '---', Valor: '---' },
    { Campo: 'Total de Servidores Únicos Consolidados', Valor: kpi.totalServidores },
    { Campo: 'Servidores Ativos', Valor: kpi.ativosCount },
    { Campo: 'Efetivos em Cargo Comissionado', Valor: kpi.comissionadosCount },
    { Campo: 'Remuneração Contratual Total (R$)', Valor: kpi.totalContratual },
    { Campo: 'Remuneração Bruta Total (R$)', Valor: kpi.totalBruto },
    { Campo: 'Remuneração Líquida Total (R$)', Valor: kpi.totalLiquido },
    { Campo: 'Contribuição Empregado RGPS (R$)', Valor: kpi.totalEmpregadoRGPS },
    { Campo: 'Contribuição RAT x FAT (R$)', Valor: kpi.totalRatFat },
    { Campo: 'Contribuição Patronal RGPS (R$)', Valor: kpi.totalPatronalRGPS },
    { Campo: 'Encargos Patronais Totais (R$)', Valor: kpi.totalEncargosPatronais },
    {
      Campo: 'Custo Total da Folha para o Município (R$)',
      Valor: kpi.totalBruto + kpi.totalEncargosPatronais,
    },
    { Campo: 'Média Salarial Bruta (R$)', Valor: kpi.mediaBruta },
    { Campo: 'Mediana Salarial Bruta (R$)', Valor: kpi.medianaBruta }
  );

  sheets.push({
    sheet: 'Resumo e Filtros',
    data: buildExcelSheetData(resumoRows),
    columns: [{ width: 42 }, { width: 68 }],
  });

  // 2. Aba Demonstrativo por Estrutura (se ativo)
  if (!config || config.quadros.estrutura) {
    const structGroup = config?.structureGroup || 'orgao';
    const structureData = aggregateByStructure(servidores, structGroup);
    const structRows = structureData.map((item) => ({
      Estrutura: item.name,
      'Servidores Únicos': item.servidores,
      'Contratual (R$)': item.contratual,
      'Remuneração Bruta (R$)': item.bruto,
      'Remuneração Líquida (R$)': item.liquido,
      'Encargos Patronais (R$)': item.encargos,
      'Custo Total (R$)': item.bruto + item.encargos,
      'Média Bruta (R$)': item.mediaBruta,
      '% da Folha Bruta': Number(item.pctBruto.toFixed(2)),
    }));
    sheets.push({
      sheet: 'Por Estrutura',
      data: buildExcelSheetData(structRows),
      columns: [
        { width: 36 },
        { width: 16 },
        { width: 18 },
        { width: 20 },
        { width: 20 },
        { width: 20 },
        { width: 20 },
        { width: 18 },
        { width: 15 },
      ],
    });
  }

  // 3. Aba Vínculos e Cargos (se ativo)
  if (!config || config.quadros.vinculos || config.quadros.cargos) {
    const vinculos = aggregateDistribution(servidores, 'vinculo');
    const cargos = aggregateByCargoOrNivel(servidores, 'cargo');
    const vincCargoRows: Array<Record<string, string | number>> = [];

    if (!config || config.quadros.vinculos) {
      vinculos.forEach((v) => {
        vincCargoRows.push({
          Categoria: 'Vínculo Empregatício',
          Descrição: v.name,
          'Qtd. Servidores': v.count,
          '% Quadro': Number(v.percentage.toFixed(2)),
          'Massa Bruta (R$)': v.bruto,
          'Média Bruta (R$)': v.count > 0 ? v.bruto / v.count : 0,
        });
      });
    }

    if (!config || config.quadros.cargos) {
      cargos.forEach((c) => {
        vincCargoRows.push({
          Categoria: 'Cargo Municipal',
          Descrição: c.name,
          'Qtd. Servidores': c.servidores,
          '% Quadro':
            kpi.totalServidores > 0
              ? Number(((c.servidores / kpi.totalServidores) * 100).toFixed(2))
              : 0,
          'Massa Bruta (R$)': c.massaSalarialBruta,
          'Média Bruta (R$)': c.mediaSalarial,
        });
      });
    }

    sheets.push({
      sheet: 'Vinculos e Cargos',
      data: buildExcelSheetData(vincCargoRows),
      columns: [
        { width: 22 },
        { width: 34 },
        { width: 16 },
        { width: 12 },
        { width: 20 },
        { width: 18 },
      ],
    });
  }

  // 4. Aba Quadro de Rubricas (se ativo)
  if (!config || config.quadros.rubricas) {
    const rubricas = aggregateRubricas(servidores);
    const rubRows = rubricas.map((r, i) => ({
      Ranking: i + 1,
      'Descrição da Rubrica / Verba': r.descricao,
      Natureza: r.tipo === 'desconto' ? 'Desconto' : 'Provento / Vantagem',
      Ocorrências: r.ocorrencias,
      'Média por Lançamento (R$)': r.mediaValor,
      'Valor Total Acumulado (R$)': r.valorTotal,
    }));
    sheets.push({
      sheet: 'Quadro de Rubricas',
      data: buildExcelSheetData(rubRows),
      columns: [
        { width: 10 },
        { width: 38 },
        { width: 22 },
        { width: 14 },
        { width: 22 },
        { width: 24 },
      ],
    });
  }

  // 5. Aba Relação Nominal com as Colunas Selecionadas
  if (!config || config.quadros.nominal) {
    const activeColDefs = config?.nominalColumns?.length
      ? REPORT_NOMINAL_COLUMNS.filter(
          (c) => c.locked || config.nominalColumns.includes(c.key)
        )
      : REPORT_NOMINAL_COLUMNS;

    const consolidadoRows = servidores.map((srv) => {
      const rowObj: Record<string, string | number> = {};
      activeColDefs.forEach((col) => {
        rowObj[col.label] = col.getRawValue(srv);
      });
      return rowObj;
    });

    sheets.push({
      sheet: 'Relacao Nominal',
      data: buildExcelSheetData(consolidadoRows),
      columns: activeColDefs.map((c) => ({
        width: c.key === 'nome' || c.key === 'orgao' ? 34 : 18,
      })),
    });
  }

  // 6. Aba Rubricas Detalhadas (20 Colunas Oficiais)
  const detalhadoRows: Array<Record<string, string | number>> = [];
  servidores.forEach((srv) => {
    srv.rubricas.forEach((rub) => {
      detalhadoRows.push({
        Entidade: srv.entidade,
        'Nome do servidor': srv.nome,
        Cargo: srv.cargo,
        Matrícula: srv.matricula,
        'Tipo de matricula': srv.tipoMatricula,
        'Vínculo empregatício': srv.vinculo,
        Órgão: srv.orgao,
        Lotação: srv.lotacao,
        Descrição: rub.descricao,
        'Valor R$': rub.valor,
        'Nível salarial': srv.nivelSalarial,
        Organograma: srv.organograma,
        'Contribuição empregado(RGPS) R$': srv.contribEmpregadoRGPS,
        'Contribuição empregado(RAT x FAT)R$': srv.contribEmpregadoRatFat,
        'Contribuição patronal(RGPS) R$': srv.contribPatronalRGPS,
        Situação: srv.situacao,
        'Remuneração contratual R$': srv.remuneracaoContratual,
        'Remuneração bruta R$': srv.remuneracaoBruta,
        'Remuneração líquida R$': srv.remuneracaoLiquida,
        'Efetivo em cargo comissionado': srv.efetivoComissionadoRaw,
      });
    });
  });

  sheets.push({
    sheet: 'Rubricas 20 Colunas',
    data: buildExcelSheetData(detalhadoRows),
  });

  await writeXlsxFile(sheets).toFile(
    `relatorio_folha_rodrigues_alves_${sanitizeFileName(datasetLabel)}.xlsx`
  );
}

type PdfRgb = [number, number, number];

interface PdfThemePalette {
  isLight: boolean;
  headerBg: PdfRgb;
  headerBorder?: PdfRgb;
  accentStripe: PdfRgb;
  headerEyebrow: PdfRgb;
  headerTitle: PdfRgb;
  headerMeta: PdfRgb;
  inkDark: PdfRgb;
  inkMuted: PdfRgb;
  boxFill: PdfRgb;
  boxBorder: PdfRgb;
  headPrimaryBg: PdfRgb;
  headPrimaryText: PdfRgb;
  headSecondaryBg: PdfRgb;
  headSecondaryText: PdfRgb;
  headAccentBg: PdfRgb;
  headAccentText: PdfRgb;
  softFill: PdfRgb;
  alternateRowFill: PdfRgb;
  tableLineColor: PdfRgb;
  footFill: PdfRgb;
  footText: PdfRgb;
  dividerLine: PdfRgb;
}

const DARK_EMERALD_PDF_PALETTE: PdfThemePalette = {
  isLight: false,
  headerBg: [18, 38, 32],
  accentStripe: [126, 193, 149],
  headerEyebrow: [201, 240, 224],
  headerTitle: [255, 255, 255],
  headerMeta: [201, 240, 224],
  inkDark: [18, 38, 32],
  inkMuted: [74, 99, 91],
  boxFill: [244, 249, 246],
  boxBorder: [176, 224, 199],
  headPrimaryBg: [18, 38, 32],
  headPrimaryText: [255, 255, 255],
  headSecondaryBg: [47, 111, 87],
  headSecondaryText: [255, 255, 255],
  headAccentBg: [126, 193, 149],
  headAccentText: [18, 38, 32],
  softFill: [248, 251, 250],
  alternateRowFill: [245, 249, 247],
  tableLineColor: [214, 232, 224],
  footFill: [201, 240, 224],
  footText: [18, 38, 32],
  dividerLine: [210, 228, 220],
};

const LIGHT_ORANGE_PDF_PALETTE: PdfThemePalette = {
  isLight: true,
  headerBg: [255, 247, 237],
  headerBorder: [253, 186, 116],
  accentStripe: [234, 88, 12],
  headerEyebrow: [194, 65, 12],
  headerTitle: [24, 20, 17],
  headerMeta: [107, 99, 92],
  inkDark: [24, 20, 17],
  inkMuted: [107, 99, 92],
  boxFill: [255, 247, 237],
  boxBorder: [253, 186, 116],
  headPrimaryBg: [234, 88, 12],
  headPrimaryText: [255, 255, 255],
  headSecondaryBg: [194, 65, 12],
  headSecondaryText: [255, 255, 255],
  headAccentBg: [255, 237, 213],
  headAccentText: [154, 52, 18],
  softFill: [255, 249, 242],
  alternateRowFill: [255, 250, 245],
  tableLineColor: [245, 222, 199],
  footFill: [255, 237, 213],
  footText: [154, 52, 18],
  dividerLine: [253, 186, 116],
};

function resolveActivePdfTheme(explicitTheme?: PlatformTheme): PlatformTheme {
  if (explicitTheme === 'light-orange' || explicitTheme === 'dark-emerald') {
    return explicitTheme;
  }
  if (typeof document !== 'undefined') {
    if (document.documentElement.dataset.theme === 'light-orange') {
      return 'light-orange';
    }
  }
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage.getItem('ra_platform_theme_v1') === 'light-orange') {
        return 'light-orange';
      }
    } catch {
      // ignore storage errors
    }
  }
  return 'dark-emerald';
}

function getPdfPalette(explicitTheme?: PlatformTheme): PdfThemePalette {
  return resolveActivePdfTheme(explicitTheme) === 'light-orange'
    ? LIGHT_ORANGE_PDF_PALETTE
    : DARK_EMERALD_PDF_PALETTE;
}

interface ExecutiveReportPDFParams {
  dataset: PayrollDataset;
  servidores: ServidorConsolidado[];
  kpi: KpiSummary;
  filterDescriptions: string[];
  structureGroup: 'orgao' | 'lotacao' | 'organograma';
  config?: ReportExportConfig;
  theme?: PlatformTheme;
}

/**
 * Monta o documento jsPDF (A4) completo do Relatório Analítico respeitando todos os filtros,
 * quadros marcados, colunas nominais, orientação A4, paleta do tema ativo e rodapé de plataforma privada.
 * Reutilizado tanto por "Salvar PDF" quanto por "Imprimir A4" para saída 100% idêntica.
 */
function buildExecutiveReportPDFDoc(params: ExecutiveReportPDFParams): {
  doc: jsPDF;
  fileName: string;
} {
  const {
    dataset,
    servidores: rawServidores,
    kpi,
    filterDescriptions,
    structureGroup,
    config,
    theme,
  } = params;

  const palette = getPdfPalette(theme);

  const nominalSort = config?.nominalSort || 'bruto_desc';
  const servidores = [...rawServidores].sort((a, b) => {
    if (nominalSort === 'liquido_desc') {
      return b.remuneracaoLiquida - a.remuneracaoLiquida;
    }
    if (nominalSort === 'orgao_asc') {
      return (
        a.orgao.localeCompare(b.orgao, 'pt-BR') ||
        b.remuneracaoBruta - a.remuneracaoBruta
      );
    }
    if (nominalSort === 'nome_asc') {
      return a.nome.localeCompare(b.nome, 'pt-BR');
    }
    return b.remuneracaoBruta - a.remuneracaoBruta;
  });

  const orientation = config?.orientation || 'landscape';
  const showFilterBox = config ? config.showFilterSummaryBox : true;
  const quadros = config?.quadros || {
    kpis: true,
    estrutura: false,
    vinculos: false,
    cargos: false,
    rubricas: false,
    nominal: true,
  };
  const reportTitle = config?.customTitle?.trim() || DEFAULT_REPORT_TITLE;
  const authorLabel = config?.authorLabel?.trim() || '';
  const footerDisclaimer =
    config?.footerDisclaimer?.trim() || DEFAULT_REPORT_FOOTER_DISCLAIMER;
  const selectedFilters =
    config?.selectedFilterDescriptions ?? filterDescriptions;

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const nowStr = new Date().toLocaleString('pt-BR');

  const drawHeader = (subtitleSuffix?: string) => {
    doc.setFillColor(...palette.headerBg);
    if (palette.headerBorder) {
      doc.setDrawColor(...palette.headerBorder);
      doc.setLineWidth(0.3);
      doc.rect(14, 12, pageWidth - 28, 22, 'FD');
      doc.setFillColor(...palette.accentStripe);
      doc.rect(14, 12, 2.4, 22, 'F');
    } else {
      doc.rect(14, 12, pageWidth - 28, 22, 'F');
    }
    doc.setFillColor(...palette.accentStripe);
    doc.rect(14, 34, pageWidth - 28, 1.5, 'F');

    const textStartX = palette.headerBorder ? 19.5 : 18;
    const textMaxWidth = pageWidth - (palette.headerBorder ? 38 : 36);

    doc.setTextColor(...palette.headerEyebrow);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    const eyebrow = authorLabel
      ? `${authorLabel.toUpperCase()} · ANÁLISE DE DADOS PÚBLICOS (RODRIGUES ALVES - AC)`
      : 'ANÁLISE INDEPENDENTE DE DADOS PÚBLICOS · RODRIGUES ALVES (AC)';
    doc.text(eyebrow, textStartX, 18.5, { maxWidth: textMaxWidth });

    doc.setTextColor(...palette.headerTitle);
    doc.setFontSize(orientation === 'portrait' ? 11.5 : 13.5);
    doc.text(reportTitle, textStartX, 25.5, { maxWidth: textMaxWidth });

    doc.setTextColor(...palette.headerMeta);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const compLine = `Base analisada: ${dataset.label} (${dataset.fileName}) · Emissão: ${nowStr}${
      subtitleSuffix ? ` · ${subtitleSuffix}` : ''
    }`;
    doc.text(compLine, textStartX, 31, { maxWidth: textMaxWidth });
  };

  drawHeader();
  let cursorY = 40;

  // Bloco de Filtros Selecionados Impressos
  if (showFilterBox) {
    const filterText =
      selectedFilters.length > 0
        ? `Filtros Aplicados (${selectedFilters.length}): ${selectedFilters.join('  |  ')}`
        : 'Escopo: Base integral da competência selecionada (sem filtros restritivos aplicados).';

    doc.setFillColor(...palette.boxFill);
    doc.setDrawColor(...palette.boxBorder);
    const lines = doc.splitTextToSize(filterText, pageWidth - 34);
    const boxH = Math.max(8, lines.length * 4.2 + 4);
    doc.rect(14, cursorY - 3.5, pageWidth - 28, boxH, 'FD');
    doc.setTextColor(...palette.inkDark);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(lines, 17, cursorY + 0.5);
    cursorY += boxH + 2;
  }

  // Observações da Análise (se preenchidas)
  if (config?.auditObservation?.trim()) {
    const obsLines = doc.splitTextToSize(
      `Observações da Análise: ${config.auditObservation.trim()}`,
      pageWidth - 34
    );
    doc.setTextColor(...palette.inkMuted);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.text(obsLines, 14, cursorY + 1);
    cursorY += obsLines.length * 4 + 3;
  }

  const getLastTableY = (fallback: number) =>
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? fallback;

  // 1. Quadro 01: Síntese Executiva (KPIs)
  if (quadros.kpis) {
    autoTable(doc, {
      startY: cursorY,
      head: [
        [
          'Servidores Únicos',
          'Rem. Contratual',
          'Rem. Bruta Total',
          'Rem. Líquida Total',
          'Encargos Patronais',
          'Custo Total Folha',
        ],
      ],
      body: [
        [
          `${formatInteger(kpi.totalServidores)} (${formatInteger(kpi.ativosCount)} ativos)`,
          formatBRL(kpi.totalContratual),
          `${formatBRL(kpi.totalBruto)} (${formatPercent(kpi.variacaoBrutoSobreContratualPct, true)})`,
          formatBRL(kpi.totalLiquido),
          formatBRL(kpi.totalEncargosPatronais),
          formatBRL(kpi.totalBruto + kpi.totalEncargosPatronais),
        ],
      ],
      theme: 'grid',
      styles: {
        lineColor: palette.tableLineColor,
      },
      headStyles: {
        fillColor: palette.headPrimaryBg,
        textColor: palette.headPrimaryText,
        fontSize: 8,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fillColor: palette.softFill,
        textColor: palette.inkDark,
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      margin: { left: 14, right: 14 },
    });
    cursorY = getLastTableY(cursorY + 18) + 7;
  }

  // 2. Quadro 02: Demonstrativo Contábil por Estrutura
  if (quadros.estrutura) {
    const structureLabel =
      structureGroup === 'orgao'
        ? 'Órgão Municipal'
        : structureGroup === 'lotacao'
          ? 'Unidade de Lotação'
          : 'Organograma Orçamentário';

    const structureData = aggregateByStructure(servidores, structureGroup);

    if (cursorY > pageHeight - 40) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(...palette.inkDark);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(
      `Quadro Contábil Consolidado por ${structureLabel}`,
      14,
      cursorY
    );

    autoTable(doc, {
      startY: cursorY + 2.5,
      head: [
        [
          structureLabel,
          'Servidores',
          'Contratual (R$)',
          'Rem. Bruta (R$)',
          'Rem. Líquida (R$)',
          'Encargos Patr. (R$)',
          'Custo Total (R$)',
          '% Folha',
        ],
      ],
      body: structureData.map((item) => [
        item.name,
        formatInteger(item.servidores),
        formatBRL(item.contratual),
        formatBRL(item.bruto),
        formatBRL(item.liquido),
        formatBRL(item.encargos),
        formatBRL(item.bruto + item.encargos),
        formatPercent(item.pctBruto),
      ]),
      foot: [
        [
          `TOTAL CONSOLIDADO (${structureData.length})`,
          formatInteger(kpi.totalServidores),
          formatBRL(kpi.totalContratual),
          formatBRL(kpi.totalBruto),
          formatBRL(kpi.totalLiquido),
          formatBRL(kpi.totalEncargosPatronais),
          formatBRL(kpi.totalBruto + kpi.totalEncargosPatronais),
          '100,0%',
        ],
      ],
      theme: 'striped',
      styles: {
        lineColor: palette.tableLineColor,
      },
      headStyles: {
        fillColor: palette.headAccentBg,
        textColor: palette.headAccentText,
        fontSize: 7.8,
        fontStyle: 'bold',
      },
      bodyStyles: {
        textColor: palette.inkDark,
        fontSize: 7.5,
      },
      alternateRowStyles: {
        fillColor: palette.alternateRowFill,
      },
      footStyles: {
        fillColor: palette.footFill,
        textColor: palette.footText,
        fontSize: 7.8,
        fontStyle: 'bold',
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
      margin: { left: 14, right: 14 },
    });
    cursorY = getLastTableY(cursorY + 35) + 7;
  }

  // 3. Quadro 03: Distribuição por Vínculo Empregatício
  if (quadros.vinculos) {
    const vinculoData = aggregateDistribution(servidores, 'vinculo');
    if (cursorY > pageHeight - 40) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(...palette.inkDark);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Distribuição por Vínculo Empregatício', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 2.5,
      head: [
        [
          'Vínculo Empregatício',
          'Qtd. Servidores',
          '% do Quadro',
          'Massa Salarial Bruta (R$)',
          'Média Bruta (R$)',
        ],
      ],
      body: vinculoData.map((v) => [
        v.name,
        formatInteger(v.count),
        formatPercent(v.percentage),
        formatBRL(v.bruto),
        formatBRL(v.count > 0 ? v.bruto / v.count : 0),
      ]),
      theme: 'grid',
      styles: {
        lineColor: palette.tableLineColor,
      },
      headStyles: {
        fillColor: palette.headSecondaryBg,
        textColor: palette.headSecondaryText,
        fontSize: 7.8,
      },
      bodyStyles: {
        textColor: palette.inkDark,
        fontSize: 7.5,
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
      margin: { left: 14, right: 14 },
    });
    cursorY = getLastTableY(cursorY + 25) + 7;
  }

  // 4. Quadro 04: Principais Cargos
  if (quadros.cargos) {
    const cargoData = aggregateByCargoOrNivel(servidores, 'cargo').slice(0, 15);
    if (cursorY > pageHeight - 40) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(...palette.inkDark);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Principais Cargos por Impacto Financeiro (Top 15)', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 2.5,
      head: [
        [
          'Cargo Municipal',
          'Servidores',
          'Massa Salarial Bruta (R$)',
          'Massa Salarial Líquida (R$)',
          'Média Bruta Individual (R$)',
        ],
      ],
      body: cargoData.map((c) => [
        c.name,
        formatInteger(c.servidores),
        formatBRL(c.massaSalarialBruta),
        formatBRL(c.massaSalarialLiquida),
        formatBRL(c.mediaSalarial),
      ]),
      theme: 'striped',
      styles: {
        lineColor: palette.tableLineColor,
      },
      headStyles: {
        fillColor: palette.headSecondaryBg,
        textColor: palette.headSecondaryText,
        fontSize: 7.8,
      },
      bodyStyles: {
        textColor: palette.inkDark,
        fontSize: 7.5,
      },
      alternateRowStyles: {
        fillColor: palette.alternateRowFill,
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
      margin: { left: 14, right: 14 },
    });
    cursorY = getLastTableY(cursorY + 28) + 7;
  }

  // 5. Quadro 05: Ranking de Rubricas e Verbas
  if (quadros.rubricas) {
    const rubricasData = aggregateRubricas(servidores).slice(0, 15);
    if (cursorY > pageHeight - 40) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(...palette.inkDark);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Demonstrativo de Rubricas e Verbas da Folha (Top 15)', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 2.5,
      head: [
        [
          '#',
          'Descrição da Rubrica / Verba',
          'Natureza',
          'Ocorrências',
          'Média / Servidor (R$)',
          'Valor Acumulado (R$)',
        ],
      ],
      body: rubricasData.map((r, i) => [
        String(i + 1).padStart(2, '0'),
        r.descricao,
        r.tipo === 'desconto' ? 'Desconto' : 'Provento / Vantagem',
        formatInteger(r.ocorrencias),
        formatBRL(r.mediaValor),
        formatBRL(r.valorTotal),
      ]),
      theme: 'striped',
      styles: {
        lineColor: palette.tableLineColor,
      },
      headStyles: {
        fillColor: palette.headPrimaryBg,
        textColor: palette.headPrimaryText,
        fontSize: 7.8,
      },
      bodyStyles: {
        textColor: palette.inkDark,
        fontSize: 7.5,
      },
      alternateRowStyles: {
        fillColor: palette.alternateRowFill,
      },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
      margin: { left: 14, right: 14 },
    });
    cursorY = getLastTableY(cursorY + 30) + 7;
  }

  // 6. Quadro 06: Relação Nominal Auditável (Geral ou Quebrada por Órgão)
  if (quadros.nominal) {
    const activeColDefs = config?.nominalColumns?.length
      ? REPORT_NOMINAL_COLUMNS.filter(
          (c) => c.locked || config.nominalColumns.includes(c.key)
        )
      : REPORT_NOMINAL_COLUMNS.filter((c) => c.defaultSelected);

    const renderNominalTable = (
      groupServidores: ServidorConsolidado[],
      groupKpi: KpiSummary,
      headingText: string,
      forceNewPage: boolean
    ) => {
      if (forceNewPage || cursorY > pageHeight - 45) {
        doc.addPage();
        cursorY = 16;
      }

      doc.setTextColor(...palette.inkDark);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(headingText, 14, cursorY);

      const headRow = activeColDefs.map((c) => c.shortLabel);
      const bodyRows = groupServidores.map((srv) =>
        activeColDefs.map((c) => c.getValue(srv))
      );
      const footRow = activeColDefs.map((c) =>
        c.getTotalValue ? c.getTotalValue(groupKpi, groupServidores.length) : ''
      );

      const colStyles: Record<
        number,
        { halign?: 'left' | 'right' | 'center'; fontStyle?: 'bold' | 'normal' }
      > = {};
      activeColDefs.forEach((c, idx) => {
        colStyles[idx] = {
          halign: c.align,
          fontStyle:
            c.key === 'nome' ||
            c.key === 'remuneracaoBruta' ||
            c.key === 'remuneracaoLiquida'
              ? 'bold'
              : 'normal',
        };
      });

      autoTable(doc, {
        startY: cursorY + 3,
        head: [headRow],
        body: bodyRows,
        foot: [footRow],
        theme: 'striped',
        styles: {
          lineColor: palette.tableLineColor,
        },
        headStyles: {
          fillColor: palette.headPrimaryBg,
          textColor: palette.headPrimaryText,
          fontSize: 7.2,
          fontStyle: 'bold',
        },
        bodyStyles: {
          textColor: palette.inkDark,
          fontSize: 6.9,
        },
        alternateRowStyles: {
          fillColor: palette.alternateRowFill,
        },
        footStyles: {
          fillColor: palette.footFill,
          textColor: palette.footText,
          fontSize: 7.2,
          fontStyle: 'bold',
        },
        columnStyles: colStyles,
        margin: { left: 12, right: 12 },
      });

      cursorY = getLastTableY(cursorY + 30) + 8;
    };

    if (config?.breakByOrgao) {
      const orgaosMap = new Map<string, ServidorConsolidado[]>();
      servidores.forEach((s) => {
        const list = orgaosMap.get(s.orgao) || [];
        list.push(s);
        orgaosMap.set(s.orgao, list);
      });

      const sortedOrgaos = Array.from(orgaosMap.entries()).sort((a, b) =>
        a[0].localeCompare(b[0], 'pt-BR')
      );

      sortedOrgaos.forEach(([orgaoName, orgaoServs]) => {
        const orgaoKpi = calculateKpiSummary(orgaoServs);
        renderNominalTable(
          orgaoServs,
          orgaoKpi,
          `Órgão: ${orgaoName} — ${formatInteger(orgaoServs.length)} servidores (Bruto: ${formatBRL(orgaoKpi.totalBruto)} | Líquido: ${formatBRL(orgaoKpi.totalLiquido)})`,
          true
        );
      });
    } else {
      const hadPriorTables =
        quadros.kpis ||
        quadros.estrutura ||
        quadros.vinculos ||
        quadros.cargos ||
        quadros.rubricas;
      renderNominalTable(
        servidores,
        kpi,
        `Relação Nominal de Servidores Consolidados (${formatInteger(servidores.length)} servidores)`,
        hadPriorTables
      );
    }
  }

  // Rodapé informativo de plataforma privada + numeração de páginas em todas as páginas
  const pageCount = doc.getNumberOfPages();
  const leftFooterText = authorLabel
    ? `${footerDisclaimer} · Elaborado por: ${authorLabel}`
    : footerDisclaimer;

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...palette.dividerLine);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 10.5, pageWidth - 14, pageHeight - 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.inkMuted);
    doc.text(leftFooterText, 14, pageHeight - 6.2, {
      maxWidth: pageWidth - 52,
    });
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 6.2, {
      align: 'right',
    });
  }

  const suffix = config?.fileNameSuffix
    ? `_${sanitizeFileName(config.fileNameSuffix)}`
    : '';
  const fileName = `relatorio_analitico_${sanitizeFileName(dataset.label)}${suffix}.pdf`;
  return { doc, fileName };
}

/**
 * Gera e baixa o Relatório Analítico em PDF (A4).
 */
export function exportExecutiveReportToPDF(
  params: ExecutiveReportPDFParams
): void {
  const { doc, fileName } = buildExecutiveReportPDFDoc(params);
  doc.save(fileName);
}

let activePrintBlobUrl: string | null = null;

/**
 * Gera exatamente o mesmo documento PDF A4 em memória e abre o diálogo nativo
 * de impressão do navegador via iframe oculto (mesma diagramação, margens,
 * quebras de página e rodapé do PDF salvo — zero corte ou desconfiguração).
 */
export function printExecutiveReportPDF(
  params: ExecutiveReportPDFParams
): void {
  const { doc } = buildExecutiveReportPDFDoc(params);
  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);

  // Limpa iframe e blob de impressões anteriores
  const prevFrame = document.getElementById('ra-pdf-print-iframe');
  if (prevFrame) {
    prevFrame.remove();
  }
  if (activePrintBlobUrl) {
    URL.revokeObjectURL(activePrintBlobUrl);
  }
  activePrintBlobUrl = blobUrl;

  const iframe = document.createElement('iframe');
  iframe.id = 'ra-pdf-print-iframe';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';

  let printTriggered = false;
  const triggerPrint = () => {
    if (printTriggered) return;
    printTriggered = true;
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Fallback seguro caso o navegador bloqueie impressão em iframe
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
      }
    }, 220);
  };

  iframe.onload = triggerPrint;
  iframe.src = blobUrl;
  document.body.appendChild(iframe);
}

/**
 * Atalho para gerar um PDF limpo e direto de um recorte específico (Lotação, Órgão, Cargo, Rubrica, etc.)
 * contendo apenas KPIs resumidos + relação nominal enxuta e rodapé de análise independente.
 */
export function exportCleanFilteredPDF(params: {
  dataset: PayrollDataset;
  servidores: ServidorConsolidado[];
  title: string;
  filterDescription: string;
  fileNameSuffix?: string;
  authorLabel?: string;
  footerDisclaimer?: string;
}): void {
  const kpi = calculateKpiSummary(params.servidores);
  exportExecutiveReportToPDF({
    dataset: params.dataset,
    servidores: params.servidores,
    kpi,
    filterDescriptions: [params.filterDescription],
    structureGroup: 'lotacao',
    config: {
      customTitle: params.title,
      auditObservation: '',
      orientation: 'landscape',
      breakByOrgao: false,
      showFilterSummaryBox: true,
      authorLabel: params.authorLabel,
      footerDisclaimer: params.footerDisclaimer,
      nominalSort: 'bruto_desc',
      fileNameSuffix: params.fileNameSuffix,
      structureGroup: 'lotacao',
      quadros: {
        kpis: true,
        estrutura: false,
        vinculos: false,
        cargos: false,
        rubricas: false,
        nominal: true,
      },
      nominalColumns: [
        'nome',
        'matricula',
        'cargo',
        'lotacao',
        'vinculo',
        'situacao',
        'remuneracaoBruta',
        'remuneracaoLiquida',
      ],
      selectedFilterDescriptions: [params.filterDescription],
      csvIncludeFilterHeader: true,
    },
  });
}

/**
 * Exporta a Ficha Individual (Raio-X do Servidor) em PDF pronto para download,
 * acompanhando automaticamente a paleta do tema ativo do site.
 */
export function exportSingleServidorPDF(
  srv: ServidorConsolidado,
  explicitTheme?: PlatformTheme
): void {
  const palette = getPdfPalette(explicitTheme);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setFillColor(...palette.headerBg);
  if (palette.headerBorder) {
    doc.setDrawColor(...palette.headerBorder);
    doc.setLineWidth(0.3);
    doc.rect(14, 14, pageWidth - 28, 22, 'FD');
    doc.setFillColor(...palette.accentStripe);
    doc.rect(14, 14, 2.4, 22, 'F');
  } else {
    doc.rect(14, 14, pageWidth - 28, 22, 'F');
  }
  doc.setFillColor(...palette.accentStripe);
  doc.rect(14, 36, pageWidth - 28, 1.5, 'F');

  const textStartX = palette.headerBorder ? 19.5 : 18;
  const textMaxWidth = pageWidth - (palette.headerBorder ? 38 : 36);

  doc.setTextColor(...palette.headerEyebrow);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text(
    'ANÁLISE INDIVIDUAL DE SERVIDOR · DADOS PÚBLICOS DE RODRIGUES ALVES (AC)',
    textStartX,
    21,
    { maxWidth: textMaxWidth }
  );

  doc.setTextColor(...palette.headerTitle);
  doc.setFontSize(13);
  doc.text(`${srv.nome} (Matrícula: ${srv.matricula})`, textStartX, 28, {
    maxWidth: textMaxWidth,
  });

  doc.setTextColor(...palette.headerMeta);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`${srv.cargo} · ${srv.orgao}`, textStartX, 33.5, {
    maxWidth: textMaxWidth,
  });

  autoTable(doc, {
    startY: 42,
    head: [['Campo Funcional', 'Informação Cadastral', 'Campo Funcional', 'Informação Cadastral']],
    body: [
      ['Entidade', srv.entidade, 'Matrícula / Tipo', `${srv.matricula} (${srv.tipoMatricula})`],
      ['Órgão', srv.orgao, 'Vínculo Empregatício', srv.vinculo],
      ['Lotação', srv.lotacao, 'Nível Salarial', srv.nivelSalarial],
      ['Organograma', srv.organograma, 'Situação Funcional', srv.situacao],
      ['Cargo', srv.cargo, 'Efetivo Comissionado', srv.efetivoComissionadoRaw],
    ],
    theme: 'grid',
    styles: {
      lineColor: palette.tableLineColor,
    },
    headStyles: {
      fillColor: palette.headAccentBg,
      textColor: palette.headAccentText,
      fontSize: 8.5,
      fontStyle: 'bold',
    },
    bodyStyles: {
      textColor: palette.inkDark,
      fontSize: 8.2,
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: palette.softFill },
      2: { fontStyle: 'bold', fillColor: palette.softFill },
    },
    margin: { left: 14, right: 14 },
  });

  const afterFichaY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 90;

  autoTable(doc, {
    startY: afterFichaY + 6,
    head: [
      [
        'Rem. Contratual',
        'Rem. Bruta',
        'Rem. Líquida',
        'RGPS Empregado',
        'RAT x FAT',
        'RGPS Patronal',
      ],
    ],
    body: [
      [
        formatBRL(srv.remuneracaoContratual),
        formatBRL(srv.remuneracaoBruta),
        formatBRL(srv.remuneracaoLiquida),
        formatBRL(srv.contribEmpregadoRGPS),
        formatBRL(srv.contribEmpregadoRatFat),
        formatBRL(srv.contribPatronalRGPS),
      ],
    ],
    theme: 'grid',
    styles: {
      lineColor: palette.tableLineColor,
    },
    headStyles: {
      fillColor: palette.headPrimaryBg,
      textColor: palette.headPrimaryText,
      fontSize: 8,
    },
    bodyStyles: {
      fillColor: palette.softFill,
      textColor: palette.inkDark,
      fontSize: 8.5,
      fontStyle: 'bold',
    },
    margin: { left: 14, right: 14 },
  });

  const afterResumoY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 120;

  doc.setTextColor(...palette.inkDark);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `Detalhamento de Rubricas e Verbas (${srv.rubricas.length} lançamentos no CSV)`,
    14,
    afterResumoY + 8
  );

  autoTable(doc, {
    startY: afterResumoY + 10.5,
    head: [['Linha CSV', 'Descrição da Rubrica / Verba', 'Valor (R$)']],
    body: srv.rubricas.map((r) => [
      `#${r.linhaOriginal}`,
      r.descricao,
      formatBRL(r.valor),
    ]),
    foot: [
      [
        '',
        `Soma das Rubricas Listadas (${srv.rubricas.length})`,
        formatBRL(srv.totalRubricasValor),
      ],
    ],
    theme: 'striped',
    styles: {
      lineColor: palette.tableLineColor,
    },
    headStyles: {
      fillColor: palette.headSecondaryBg,
      textColor: palette.headSecondaryText,
      fontSize: 8.5,
    },
    bodyStyles: {
      textColor: palette.inkDark,
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: palette.alternateRowFill,
    },
    footStyles: {
      fillColor: palette.footFill,
      textColor: palette.footText,
      fontSize: 8.5,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 25 },
      2: { halign: 'right', cellWidth: 40, fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  const singlePageCount = doc.getNumberOfPages();
  for (let i = 1; i <= singlePageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...palette.dividerLine);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 11, pageWidth - 14, pageHeight - 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.inkMuted);
    doc.text(DEFAULT_REPORT_FOOTER_DISCLAIMER, 14, pageHeight - 6.8, {
      maxWidth: pageWidth - 48,
    });
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Página ${i} de ${singlePageCount}`,
      pageWidth - 14,
      pageHeight - 6.8,
      { align: 'right' }
    );
  }

  doc.save(
    `raio_x_servidor_${srv.matricula}_${sanitizeFileName(srv.nome)}.pdf`
  );
}

/**
 * Exporta o extrato individual (Raio-X) de um único servidor em CSV.
 */
export function exportSingleServidorCSV(srv: ServidorConsolidado): void {
  const lines: string[] = [
    'ANÁLISE INDIVIDUAL DE SERVIDOR - DADOS PÚBLICOS DE RODRIGUES ALVES (PLATAFORMA PRIVADA DE ANÁLISE)',
    `Servidor;${srv.nome}`,
    `Matrícula;${srv.matricula};Tipo;${srv.tipoMatricula}`,
    `Cargo;${srv.cargo};Nível Salarial;${srv.nivelSalarial}`,
    `Órgão;${srv.orgao};Lotação;${srv.lotacao}`,
    `Organograma;${srv.organograma};Vínculo;${srv.vinculo}`,
    `Situação;${srv.situacao};Efetivo em Cargo Comissionado;${srv.efetivoComissionadoRaw}`,
    '',
    'RESUMO FINANCEIRO CONSOLIDADO',
    `Remuneração Contratual;${formatBRL(srv.remuneracaoContratual)}`,
    `Remuneração Bruta;${formatBRL(srv.remuneracaoBruta)}`,
    `Remuneração Líquida;${formatBRL(srv.remuneracaoLiquida)}`,
    `Contribuição Empregado (RGPS);${formatBRL(srv.contribEmpregadoRGPS)}`,
    `Contribuição Empregado (RAT x FAT);${formatBRL(srv.contribEmpregadoRatFat)}`,
    `Contribuição Patronal (RGPS);${formatBRL(srv.contribPatronalRGPS)}`,
    '',
    'DETALHAMENTO DE RUBRICAS / VERBAS',
    'Linha CSV;Descrição da Rubrica;Valor (R$)',
  ];

  srv.rubricas.forEach((r) => {
    lines.push(
      `${r.linhaOriginal};${escapeCSVField(r.descricao)};${formatNumberForCSV(r.valor)}`
    );
  });

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `raio_x_servidor_${srv.matricula}_${sanitizeFileName(srv.nome)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
