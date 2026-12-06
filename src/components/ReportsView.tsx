import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_REPORT_FOOTER_DISCLAIMER,
  DEFAULT_REPORT_TITLE,
  FilterDimensionKey,
  GlobalFilters,
  INITIAL_FILTERS,
  KpiSummary,
  PayrollDataset,
  PrintableFilterItem,
  ReportExportConfig,
  ReportNominalColumnKey,
  ReportQuadroFlags,
  ServidorConsolidado,
} from '../types/payroll';
import {
  aggregateByCargoOrNivel,
  aggregateByStructure,
  aggregateDistribution,
  aggregateRubricas,
  calculateKpiSummary,
  countActiveFilters,
  extractFilterOptions,
  extractRubricaFilterOptions,
} from '../utils/analytics';
import {
  exportExecutiveReportToPDF,
  exportFilteredToCSV,
  exportFilteredToExcel,
  printExecutiveReportPDF,
  REPORT_NOMINAL_COLUMNS,
} from '../utils/exporters';
import {
  formatBRL,
  formatInteger,
  formatPercent,
} from '../utils/formatters';
import { AppIcon } from './AppIcon';

interface ReportsViewProps {
  dataset: PayrollDataset;
  filteredServidores: ServidorConsolidado[];
  kpi: KpiSummary;
  filters: GlobalFilters;
  onChangeFilters?: (next: GlobalFilters) => void;
  onNotify: (msg: string) => void;
  onSelectServidor?: (srv: ServidorConsolidado) => void;
}

type BuilderTab = 'filtros' | 'quadros' | 'colunas' | 'layout';
type QuickBuilderDimension = FilterDimensionKey | 'rubrica';

const REPORT_AUTHOR_STORAGE_KEY = 'ra_report_author_v1';
const REPORT_FOOTER_STORAGE_KEY = 'ra_report_footer_v1';

const BUILDER_FILTER_DIMENSIONS: Array<{
  key: FilterDimensionKey;
  label: string;
}> = [
  { key: 'lotacao', label: 'Lotação' },
  { key: 'orgao', label: 'Órgão' },
  { key: 'cargo', label: 'Cargo' },
  { key: 'vinculo', label: 'Vínculo' },
  { key: 'situacao', label: 'Situação' },
  { key: 'nivelSalarial', label: 'Nível Salarial' },
  { key: 'organograma', label: 'Organograma' },
  { key: 'tipoMatricula', label: 'Tipo Matrícula' },
  { key: 'entidade', label: 'Entidade' },
];

const QUICK_SALARY_PRESETS: Array<{
  label: string;
  min: number | null;
  max: number | null;
}> = [
  { label: 'Todas faixas', min: null, max: null },
  { label: 'Até R$ 3k', min: null, max: 3000 },
  { label: 'R$ 3k–6k', min: 3000, max: 6000 },
  { label: 'R$ 6k–10k', min: 6000, max: 10000 },
  { label: 'R$ 10k+', min: 10000, max: null },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  dataset,
  filteredServidores,
  kpi,
  filters,
  onChangeFilters,
  onNotify,
  onSelectServidor,
}) => {
  const [csvMode, setCsvMode] = useState<
    'detalhado' | 'consolidado' | 'personalizado'
  >('personalizado');
  const [csvIncludeFilterHeader, setCsvIncludeFilterHeader] =
    useState<boolean>(true);
  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);
  const [builderOpen, setBuilderOpen] = useState<boolean>(true);
  const [builderTab, setBuilderTab] = useState<BuilderTab>('filtros');
  const [activeQuickDimension, setActiveQuickDimension] =
    useState<QuickBuilderDimension>('lotacao');
  const [dimensionSearch, setDimensionSearch] = useState<string>('');

  // Configurações do Construtor de Relatório e Impressão (Padrão: Modo Limpo = KPIs + Relação Nominal)
  const [quadros, setQuadros] = useState<ReportQuadroFlags>({
    kpis: true,
    estrutura: false,
    vinculos: false,
    cargos: false,
    rubricas: false,
    nominal: true,
  });

  const [selectedNominalCols, setSelectedNominalCols] = useState<
    ReportNominalColumnKey[]
  >(() =>
    REPORT_NOMINAL_COLUMNS.filter((c) => c.defaultSelected).map((c) => c.key)
  );

  const [excludedPrintedFilterIds, setExcludedPrintedFilterIds] = useState<
    string[]
  >([]);
  const [showFilterSummaryBox, setShowFilterSummaryBox] =
    useState<boolean>(true);
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>(
    'landscape'
  );
  const [breakByOrgao, setBreakByOrgao] = useState<boolean>(false);
  const [authorLabel, setAuthorLabel] = useState<string>(() => {
    try {
      return window.localStorage.getItem(REPORT_AUTHOR_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [footerDisclaimer, setFooterDisclaimer] = useState<string>(() => {
    try {
      return (
        window.localStorage.getItem(REPORT_FOOTER_STORAGE_KEY) ||
        DEFAULT_REPORT_FOOTER_DISCLAIMER
      );
    } catch {
      return DEFAULT_REPORT_FOOTER_DISCLAIMER;
    }
  });
  const [customTitle, setCustomTitle] = useState<string>(DEFAULT_REPORT_TITLE);
  const [auditObservation, setAuditObservation] = useState<string>('');

  useEffect(() => {
    try {
      window.localStorage.setItem(REPORT_AUTHOR_STORAGE_KEY, authorLabel);
    } catch {
      // ignore storage errors
    }
  }, [authorLabel]);

  useEffect(() => {
    try {
      window.localStorage.setItem(REPORT_FOOTER_STORAGE_KEY, footerDisclaimer);
    } catch {
      // ignore storage errors
    }
  }, [footerDisclaimer]);

  const [mobileReportView, setMobileReportView] = useState<'cards' | 'table'>(
    'cards'
  );
  const [structureGroup, setStructureGroup] = useState<
    'orgao' | 'lotacao' | 'organograma'
  >('orgao');
  const [nominalLimit, setNominalLimit] = useState<number>(100);
  const [nominalSort, setNominalSort] = useState<
    'bruto_desc' | 'liquido_desc' | 'nome_asc' | 'orgao_asc'
  >('bruto_desc');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [isPrintingPdf, setIsPrintingPdf] = useState<boolean>(false);

  const structureSummary = useMemo(
    () => aggregateByStructure(filteredServidores, structureGroup),
    [filteredServidores, structureGroup]
  );

  const vinculoSummary = useMemo(
    () => aggregateDistribution(filteredServidores, 'vinculo'),
    [filteredServidores]
  );

  const cargoSummary = useMemo(
    () => aggregateByCargoOrNivel(filteredServidores, 'cargo').slice(0, 15),
    [filteredServidores]
  );

  const rubricasSummary = useMemo(
    () => aggregateRubricas(filteredServidores).slice(0, 20),
    [filteredServidores]
  );

  const sortedNominalServidores = useMemo(() => {
    const list = [...filteredServidores];
    list.sort((a, b) => {
      if (nominalSort === 'bruto_desc') {
        return b.remuneracaoBruta - a.remuneracaoBruta;
      }
      if (nominalSort === 'liquido_desc') {
        return b.remuneracaoLiquida - a.remuneracaoLiquida;
      }
      if (nominalSort === 'orgao_asc') {
        return (
          a.orgao.localeCompare(b.orgao, 'pt-BR') ||
          b.remuneracaoBruta - a.remuneracaoBruta
        );
      }
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
    return nominalLimit === 0 ? list : list.slice(0, nominalLimit);
  }, [filteredServidores, nominalSort, nominalLimit]);

  // Agrupamento por Órgão quando breakByOrgao está ativo
  const orgaoGroups = useMemo(() => {
    if (!breakByOrgao) return [];
    const map = new Map<string, ServidorConsolidado[]>();
    sortedNominalServidores.forEach((srv) => {
      const list = map.get(srv.orgao) || [];
      list.push(srv);
      map.set(srv.orgao, list);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
      .map(([orgaoName, list]) => ({
        orgaoName,
        servidores: list,
        kpi: calculateKpiSummary(list),
      }));
  }, [breakByOrgao, sortedNominalServidores]);

  const activeFiltersCount = countActiveFilters(filters);

  // Lista estruturada de todos os filtros ativos para seleção individual de impressão
  const allActiveFilterItems = useMemo<PrintableFilterItem[]>(() => {
    const items: PrintableFilterItem[] = [];
    if (filters.search.trim()) {
      items.push({
        id: 'search',
        dimensionLabel: 'Busca Textual',
        valuesText: `"${filters.search.trim()}"`,
        fullText: `Busca: "${filters.search.trim()}"`,
      });
    }
    BUILDER_FILTER_DIMENSIONS.forEach((dim) => {
      const vals = filters[dim.key];
      if (vals.length > 0) {
        items.push({
          id: dim.key,
          dimensionLabel: dim.label,
          valuesText: vals.join(', '),
          fullText: `${dim.label}: ${vals.join(', ')}`,
        });
      }
    });
    if (filters.rubrica.length > 0) {
      items.push({
        id: 'rubrica',
        dimensionLabel: 'Rubrica / Verba',
        valuesText: filters.rubrica.join(', '),
        fullText: `Rubrica / Verba: ${filters.rubrica.join(', ')}`,
      });
    }
    if (filters.salarioMin !== null || filters.salarioMax !== null) {
      const rangeStr =
        filters.salarioMin !== null && filters.salarioMax !== null
          ? `${formatBRL(filters.salarioMin)} a ${formatBRL(filters.salarioMax)}`
          : filters.salarioMin !== null
            ? `A partir de ${formatBRL(filters.salarioMin)}`
            : `Até ${formatBRL(filters.salarioMax)}`;
      items.push({
        id: 'salario',
        dimensionLabel: 'Faixa Salarial Bruta',
        valuesText: rangeStr,
        fullText: `Faixa Salarial Bruta: ${rangeStr}`,
      });
    }
    if (filters.comissionado !== 'all') {
      const valStr = filters.comissionado === 'sim' ? 'Sim' : 'Não';
      items.push({
        id: 'comissionado',
        dimensionLabel: 'Efetivo em Cargo Comissionado',
        valuesText: valStr,
        fullText: `Efetivo em Cargo Comissionado: ${valStr}`,
      });
    }
    return items;
  }, [filters]);

  const selectedPrintableFilterItems = useMemo(
    () =>
      allActiveFilterItems.filter(
        (item) => !excludedPrintedFilterIds.includes(item.id)
      ),
    [allActiveFilterItems, excludedPrintedFilterIds]
  );

  const selectedFilterDescriptions = useMemo(
    () => selectedPrintableFilterItems.map((i) => i.fullText),
    [selectedPrintableFilterItems]
  );

  const activeNominalColumnDefs = useMemo(
    () =>
      REPORT_NOMINAL_COLUMNS.filter(
        (c) => c.locked || selectedNominalCols.includes(c.key)
      ),
    [selectedNominalCols]
  );

  const exportConfig = useMemo<ReportExportConfig>(
    () => ({
      customTitle,
      auditObservation,
      orientation,
      breakByOrgao,
      showFilterSummaryBox,
      authorLabel,
      footerDisclaimer,
      nominalSort,
      structureGroup,
      quadros,
      nominalColumns: selectedNominalCols,
      selectedFilterDescriptions,
      csvIncludeFilterHeader,
    }),
    [
      customTitle,
      auditObservation,
      orientation,
      breakByOrgao,
      showFilterSummaryBox,
      authorLabel,
      footerDisclaimer,
      nominalSort,
      structureGroup,
      quadros,
      selectedNominalCols,
      selectedFilterDescriptions,
      csvIncludeFilterHeader,
    ]
  );

  // Opções da dimensão selecionada no Seletor Rápido de Filtros do Relatório
  const quickDimensionOptions = useMemo(() => {
    const allOpts =
      activeQuickDimension === 'rubrica'
        ? extractRubricaFilterOptions(dataset.servidores)
        : extractFilterOptions(dataset.servidores, activeQuickDimension);
    if (!dimensionSearch.trim()) return allOpts;
    const q = dimensionSearch.trim().toLowerCase();
    return allOpts.filter((o) => o.value.toLowerCase().includes(q));
  }, [dataset.servidores, activeQuickDimension, dimensionSearch]);

  const toggleQuickFilterValue = (
    key: QuickBuilderDimension,
    value: string
  ) => {
    if (!onChangeFilters) return;
    const current = filters[key];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChangeFilters({ ...filters, [key]: next });
  };

  const togglePrintedFilterItem = (id: string) => {
    setExcludedPrintedFilterIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleQuadro = (key: keyof ReportQuadroFlags) => {
    setQuadros((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!Object.values(next).some(Boolean)) {
        return prev;
      }
      return next;
    });
  };

  const applyQuadroPreset = (
    preset: 'todos' | 'resumo_contabil' | 'apenas_nominal'
  ) => {
    if (preset === 'todos') {
      setQuadros({
        kpis: true,
        estrutura: true,
        vinculos: true,
        cargos: true,
        rubricas: true,
        nominal: true,
      });
    } else if (preset === 'resumo_contabil') {
      setQuadros({
        kpis: true,
        estrutura: true,
        vinculos: true,
        cargos: true,
        rubricas: true,
        nominal: false,
      });
    } else {
      setQuadros({
        kpis: true,
        estrutura: false,
        vinculos: false,
        cargos: false,
        rubricas: false,
        nominal: true,
      });
    }
  };

  const toggleNominalCol = (key: ReportNominalColumnKey) => {
    if (key === 'nome') return;
    setSelectedNominalCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const applyNominalColPreset = (
    preset: 'padrao' | 'financeiro' | 'funcional' | 'todas'
  ) => {
    if (preset === 'todas') {
      setSelectedNominalCols(REPORT_NOMINAL_COLUMNS.map((c) => c.key));
    } else if (preset === 'financeiro') {
      setSelectedNominalCols([
        'nome',
        'matricula',
        'cargo',
        'orgao',
        'rubricasCount',
        'remuneracaoContratual',
        'remuneracaoBruta',
        'contribEmpregadoRGPS',
        'contribEmpregadoRatFat',
        'contribPatronalRGPS',
        'remuneracaoLiquida',
      ]);
    } else if (preset === 'funcional') {
      setSelectedNominalCols([
        'nome',
        'matricula',
        'tipoMatricula',
        'cargo',
        'nivelSalarial',
        'orgao',
        'lotacao',
        'vinculo',
        'situacao',
        'efetivoComissionado',
        'remuneracaoBruta',
        'remuneracaoLiquida',
      ]);
    } else {
      setSelectedNominalCols(
        REPORT_NOMINAL_COLUMNS.filter((c) => c.defaultSelected).map((c) => c.key)
      );
    }
  };

  const handleDownloadCSV = () => {
    exportFilteredToCSV(
      filteredServidores,
      dataset.label,
      csvMode,
      exportConfig
    );
    const desc =
      csvMode === 'personalizado'
        ? `${activeNominalColumnDefs.length} colunas selecionadas`
        : csvMode === 'detalhado'
          ? '20 colunas com rubricas'
          : '1 linha consolidada por servidor';
    onNotify(`Arquivo CSV (${desc}) exportado com sucesso.`);
  };

  const handleDownloadExcel = () => {
    exportFilteredToExcel(
      filteredServidores,
      dataset.label,
      exportConfig,
      kpi
    );
    onNotify(
      `Planilha Excel (.xlsx) gerada com os quadros, filtros e ${activeNominalColumnDefs.length} colunas nominais selecionadas.`
    );
  };

  const handleDownloadPDF = () => {
    setIsGeneratingPdf(true);
    try {
      exportExecutiveReportToPDF({
        dataset,
        servidores: filteredServidores,
        kpi,
        filterDescriptions: selectedFilterDescriptions,
        structureGroup,
        config: exportConfig,
      });
      onNotify(
        `Relatório Executivo em PDF (${
          orientation === 'landscape' ? 'A4 Paisagem' : 'A4 Retrato'
        }${breakByOrgao ? ' · Quebrado por Órgão' : ''}) gerado e baixado com sucesso.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao gerar o arquivo PDF.';
      onNotify(`Erro ao gerar PDF: ${msg}`);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleBrowserPrint = () => {
    setIsPrintingPdf(true);
    try {
      printExecutiveReportPDF({
        dataset,
        servidores: filteredServidores,
        kpi,
        filterDescriptions: selectedFilterDescriptions,
        structureGroup,
        config: exportConfig,
      });
      onNotify(
        `Documento A4 (${
          orientation === 'landscape' ? 'Paisagem' : 'Retrato'
        }) preparado para impressão com o mesmo layout do PDF.`
      );
    } catch {
      window.setTimeout(() => {
        window.focus();
        window.print();
      }, 120);
    } finally {
      window.setTimeout(() => setIsPrintingPdf(false), 450);
    }
  };

  const activeQuadrosCount = Object.values(quadros).filter(Boolean).length;

  const mobileCardsVisibilityClass =
    mobileReportView === 'cards' ? 'block md:hidden print:hidden' : 'hidden';
  const tableVisibilityClass =
    mobileReportView === 'table' ? 'block' : 'hidden md:block print:block';

  // Função auxiliar para renderizar a tabela nominal (geral ou por órgão)
  const renderNominalTableMarkup = (
    list: ServidorConsolidado[],
    groupKpi: KpiSummary,
    totalLabel: string
  ) => (
    <div
      className={`${tableVisibilityClass} glass-card print:border-[#E2EFE9] rounded-2xl overflow-x-auto`}
    >
      <table className="w-full min-w-[760px] text-left border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#0D1411] print:bg-[#F8FBFA] border-b border-white/[0.08] print:border-[#E2EFE9] text-[#94A8A0] print:text-[#4A635B]">
            {activeNominalColumnDefs.map((col) => {
              const isStickyName = col.key === 'nome';
              return (
                <th
                  key={col.key}
                  className={`py-2.5 px-2.5 font-semibold whitespace-nowrap ${
                    isStickyName
                      ? 'sticky left-0 z-10 bg-[#0D1411] print:bg-[#F8FBFA] min-w-[170px] max-w-[215px] md:max-w-none border-r border-white/[0.08] md:border-r-0'
                      : ''
                  } ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {col.shortLabel}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] print:divide-[#E2EFE9]">
          {list.map((srv, idx) => {
            const rowBg =
              idx % 2 === 0
                ? 'bg-[#090D0B] print:bg-white'
                : 'bg-[#0C1210] print:bg-[#F8FBFA]';
            return (
              <tr
                key={srv.id}
                onClick={() => onSelectServidor && onSelectServidor(srv)}
                className={`hover:bg-[#15241E] transition-colors ${
                  onSelectServidor ? 'cursor-pointer' : ''
                } ${rowBg}`}
              >
                {activeNominalColumnDefs.map((col) => {
                  const isStickyName = col.key === 'nome';
                  const isHighlightMoney =
                    col.key === 'remuneracaoBruta' ||
                    col.key === 'remuneracaoLiquida';
                  const isMono =
                    col.align === 'right' ||
                    col.key === 'matricula' ||
                    col.key === 'nivelSalarial' ||
                    col.key === 'rubricasCount';

                  return (
                    <td
                      key={col.key}
                      className={`py-2 px-2.5 ${
                        isStickyName
                          ? `font-semibold text-[#F3F7F5] print:text-[#122620] sticky left-0 z-10 min-w-[170px] max-w-[215px] md:max-w-none border-r border-white/[0.08] md:border-r-0 ${rowBg}`
                          : ''
                      } ${
                        col.align === 'right'
                          ? 'text-right whitespace-nowrap'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      } ${isMono ? 'font-mono-num' : ''} ${
                        col.key === 'remuneracaoLiquida' ||
                        col.key === 'matricula'
                          ? 'font-bold text-[#7ec195] print:text-[#1E4D3B]'
                          : isHighlightMoney
                            ? 'font-bold text-[#F3F7F5] print:text-[#122620]'
                            : !isStickyName
                              ? 'text-[#94A8A0] print:text-[#4A635B]'
                              : ''
                      }`}
                    >
                      {col.getValue(srv)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-[#0F241C] print:bg-[#e2fff9] border-t-2 border-[#7ec195] font-bold text-[#F3F7F5] print:text-[#122620]">
            {activeNominalColumnDefs.map((col, idx) => {
              const isStickyName = col.key === 'nome';
              const totalText =
                idx === 0
                  ? totalLabel
                  : col.getTotalValue
                    ? col.getTotalValue(groupKpi, list.length)
                    : '';
              return (
                <td
                  key={col.key}
                  className={`py-2.5 px-2.5 ${
                    isStickyName
                      ? 'sticky left-0 z-10 bg-[#0F241C] print:bg-[#e2fff9] border-r border-white/[0.08] md:border-r-0'
                      : ''
                  } ${
                    col.align === 'right'
                      ? 'text-right font-mono-num whitespace-nowrap'
                      : col.align === 'center'
                        ? 'text-center font-mono-num'
                        : 'text-left'
                  } ${
                    col.key === 'remuneracaoLiquida'
                      ? 'text-[#7ec195] print:text-[#1E4D3B]'
                      : ''
                  }`}
                >
                  {totalText}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Regra dinâmica de orientação de página para window.print() */}
      <style>
        {`@media print { @page { size: A4 ${orientation}; margin: 10mm; } }`}
      </style>

      {/* PAINEL SUPERIOR DE EXPORTAÇÃO E CONSTRUTOR PERSONALIZÁVEL (Oculto na impressão) */}
      <section className="no-print glass-panel rounded-2xl p-3.5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-white/[0.08]">
          <div className="flex items-start sm:items-center gap-3">
            <AppIcon
              name="report"
              size={18}
              withContainer
              containerVariant="subtle"
              containerSize="sm"
            />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5] tracking-tight">
                Central de Relatórios & Impressão
              </h2>
              <p className="text-xs text-[#94A8A0] mt-0.5">
                Configure filtros, quadros, colunas e orientação A4 (
                <strong className="font-mono-num text-[#7ec195]">
                  {formatInteger(filteredServidores.length)}
                </strong>{' '}
                servidores ·{' '}
                <strong className="font-mono-num text-[#F3F7F5]">
                  {activeQuadrosCount}
                </strong>{' '}
                quadros ·{' '}
                <strong className="font-mono-num text-[#7ec195]">
                  {activeNominalColumnDefs.length}
                </strong>{' '}
                colunas).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isGeneratingPdf}
              onClick={handleDownloadPDF}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-50 text-[#06110D] transition-colors"
            >
              <AppIcon
                name="pdf"
                size={15}
                primaryColor="#06110D"
                accentColor="#122620"
              />
              <span>{isGeneratingPdf ? 'Gerando PDF...' : 'Salvar PDF'}</span>
            </button>

            <button
              type="button"
              disabled={isPrintingPdf}
              onClick={handleBrowserPrint}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl glass-card hover:border-[#7ec195] disabled:opacity-50 text-[#F3F7F5] transition-colors"
            >
              <span>{isPrintingPdf ? 'Preparando...' : 'Imprimir A4'}</span>
            </button>

            <button
              type="button"
              onClick={() => setBuilderOpen((prev) => !prev)}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl glass-card-accent hover:border-[#7ec195] text-[#7ec195] transition-all"
            >
              <AppIcon name="filter" size={15} />
              <span>
                {builderOpen
                  ? 'Ocultar Configurador'
                  : 'Configurar'}
              </span>
            </button>
          </div>
        </div>

        {/* Barra de Presets Rápidos de Limpeza do Relatório */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl glass-card text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#94A8A0] font-medium">Modelo rápido:</span>
            <button
              type="button"
              onClick={() => applyQuadroPreset('apenas_nominal')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                quadros.kpis &&
                quadros.nominal &&
                !quadros.estrutura &&
                !quadros.vinculos &&
                !quadros.cargos &&
                !quadros.rubricas
                  ? 'bg-[#7ec195] text-[#06110D]'
                  : 'glass-input text-[#F3F7F5] hover:border-[#7ec195]/50'
              }`}
            >
              Limpo (KPIs + Lista)
            </button>
            <button
              type="button"
              onClick={() => applyQuadroPreset('resumo_contabil')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                !quadros.nominal && quadros.estrutura
                  ? 'bg-[#7ec195] text-[#06110D]'
                  : 'glass-input text-[#F3F7F5] hover:border-[#7ec195]/50'
              }`}
            >
              Resumo Gerencial
            </button>
            <button
              type="button"
              onClick={() => applyQuadroPreset('todos')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                activeQuadrosCount === 6
                  ? 'bg-[#7ec195] text-[#06110D]'
                  : 'glass-input text-[#F3F7F5] hover:border-[#7ec195]/50'
              }`}
            >
              Completo (6 Quadros)
            </button>
          </div>

          <div className="text-[11px] text-[#94A8A0]">
            Recorte atual:{' '}
            <strong className="font-mono-num text-[#7ec195]">
              {formatInteger(filteredServidores.length)} serv.
            </strong>{' '}
            ·{' '}
            <strong className="font-mono-num text-[#F3F7F5]">
              {formatBRL(kpi.totalBruto)}
            </strong>
          </div>
        </div>

        {/* CONSTRUTOR INTERATIVO EM 4 ABAS */}
        {builderOpen && (
          <div className="glass-card rounded-2xl p-3.5 sm:p-5 space-y-4">
            {/* Abas do Construtor */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-white/[0.08]">
              {(
                [
                  {
                    id: 'filtros',
                    label: `1. Filtros (${selectedPrintableFilterItems.length}/${allActiveFilterItems.length})`,
                  },
                  {
                    id: 'quadros',
                    label: `2. Quadros (${activeQuadrosCount}/6)`,
                  },
                  {
                    id: 'colunas',
                    label: `3. Colunas (${activeNominalColumnDefs.length}/18)`,
                  },
                  {
                    id: 'layout',
                    label: `4. Página A4 (${orientation === 'landscape' ? 'Paisagem' : 'Retrato'})${breakByOrgao ? ' · Órgão' : ''}`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBuilderTab(tab.id)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 ${
                    builderTab === tab.id
                      ? 'bg-[#7ec195] text-[#06110D] shadow-[0_0_16px_rgba(126,193,149,0.28)]'
                      : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-white/[0.15]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* CONTEÚDO DA ABA 1: FILTROS SELECIONÁVEIS PARA IMPRESSÃO E ESCOPO */}
            {builderTab === 'filtros' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Coluna Esquerda: Escolher / Filtrar Recortes Diretamente para o Relatório */}
                <div className="lg:col-span-7 glass-card rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-[#F3F7F5]">
                        A. Escopo de Dados para Exportação
                      </h3>
                      <p className="text-[11px] text-[#94A8A0]">
                        Marque órgãos, lotações, vínculos, situações ou cargos para direcionar o relatório.
                      </p>
                    </div>
                    {activeFiltersCount > 0 && onChangeFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeFilters(INITIAL_FILTERS);
                          setExcludedPrintedFilterIds([]);
                        }}
                        className="self-start sm:self-auto px-2.5 py-1.5 text-[11px] font-semibold text-[#7ec195] glass-card-accent rounded-lg hover:border-[#7ec195]"
                      >
                        Limpar ({activeFiltersCount})
                      </button>
                    )}
                  </div>

                  {/* Abas de Dimensão Rápida (incluindo Rubrica / Verba) */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {[
                      ...BUILDER_FILTER_DIMENSIONS,
                      { key: 'rubrica' as const, label: 'Rubrica / Verba' },
                    ].map((dim) => {
                      const count = filters[dim.key].length;
                      const isCurrent = activeQuickDimension === dim.key;
                      return (
                        <button
                          key={dim.key}
                          type="button"
                          onClick={() => {
                            setActiveQuickDimension(dim.key);
                            setDimensionSearch('');
                          }}
                          className={`min-h-[32px] px-2.5 py-1 text-[11px] font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                            isCurrent
                              ? 'glass-card-accent text-[#7ec195] font-semibold'
                              : count > 0
                                ? 'glass-card-accent text-[#7ec195] opacity-90'
                                : 'glass-input text-[#94A8A0] hover:text-[#F3F7F5]'
                          }`}
                        >
                          {dim.label}
                          {count > 0 ? ` (${count})` : ''}
                        </button>
                      );
                    })}
                  </div>

                  {/* Busca rápida dentro da dimensão */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={dimensionSearch}
                      onChange={(e) => setDimensionSearch(e.target.value)}
                      placeholder={`Buscar em ${
                        activeQuickDimension === 'rubrica'
                          ? 'Rubrica / Verba'
                          : BUILDER_FILTER_DIMENSIONS.find(
                              (d) => d.key === activeQuickDimension
                            )?.label
                      }...`}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 text-xs glass-input rounded-lg text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none focus:border-[#7ec195]"
                    />
                    {filters[activeQuickDimension].length > 0 &&
                      onChangeFilters && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeFilters({
                              ...filters,
                              [activeQuickDimension]: [],
                            })
                          }
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-[#7ec195] hover:underline"
                        >
                          Desmarcar ({filters[activeQuickDimension].length})
                        </button>
                      )}
                  </div>

                  {/* Lista de checkboxes de valores da dimensão */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {quickDimensionOptions.map((opt) => {
                      const isChecked = filters[activeQuickDimension].includes(
                        opt.value
                      );
                      return (
                        <label
                          key={opt.value}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'glass-card-accent text-[#7ec195] font-semibold'
                              : 'glass-input text-[#F3F7F5] hover:border-white/[0.15]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                toggleQuickFilterValue(
                                  activeQuickDimension,
                                  opt.value
                                )
                              }
                              className="rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                            />
                            <span className="truncate" title={opt.value}>
                              {opt.value}
                            </span>
                          </div>
                          <span className="font-mono-num text-[11px] text-[#94A8A0] shrink-0">
                            {opt.count}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {/* Faixa Salarial Rápida */}
                  {onChangeFilters && (
                    <div className="pt-2.5 border-t border-white/[0.07] space-y-1.5">
                      <span className="text-[11px] font-medium text-[#94A8A0] block">
                        Faixa Salarial Bruta:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {QUICK_SALARY_PRESETS.map((preset) => {
                          const isSelected =
                            filters.salarioMin === preset.min &&
                            filters.salarioMax === preset.max;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                onChangeFilters({
                                  ...filters,
                                  salarioMin: preset.min,
                                  salarioMax: preset.max,
                                })
                              }
                              className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                isSelected
                                  ? 'bg-[#7ec195] text-[#06110D]'
                                  : 'glass-input text-[#94A8A0] hover:text-[#F3F7F5]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Coluna Direita: Quais Filtros Ativos Devem Ser Impressos no Cabeçalho do Relatório */}
                <div className="lg:col-span-5 glass-card rounded-xl p-3.5 flex flex-col justify-between space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-[#F3F7F5]">
                          B. Filtros no Cabeçalho do Documento
                        </h3>
                        <p className="text-[11px] text-[#94A8A0]">
                          Selecione quais critérios ativos serão exibidos no quadro de escopo.
                        </p>
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl glass-input text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showFilterSummaryBox}
                        onChange={(e) =>
                          setShowFilterSummaryBox(e.target.checked)
                        }
                        className="rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                      />
                      <span className="font-semibold text-[#F3F7F5]">
                        Exibir Quadro de Escopo e Filtros
                      </span>
                    </label>

                    {allActiveFilterItems.length === 0 ? (
                      <div className="p-3 rounded-xl glass-input text-xs text-[#94A8A0]">
                        Base integral selecionada. Marque itens ao lado para filtrar e controlar a exibição no cabeçalho.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {allActiveFilterItems.map((item) => {
                          const isPrinted =
                            !excludedPrintedFilterIds.includes(item.id);
                          return (
                            <label
                              key={item.id}
                              className={`flex items-start gap-2.5 p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                                isPrinted
                                  ? 'glass-card-accent text-[#F3F7F5]'
                                  : 'glass-input text-[#94A8A0] opacity-60'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isPrinted}
                                onChange={() => togglePrintedFilterItem(item.id)}
                                className="mt-0.5 rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                              />
                              <div className="min-w-0">
                                <span className="font-semibold text-[#7ec195] block">
                                  {item.dimensionLabel}
                                </span>
                                <span className="text-[11px] break-words block">
                                  {item.valuesText}
                                </span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <label className="flex items-center gap-2 pt-2.5 border-t border-white/[0.08] text-xs text-[#94A8A0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={csvIncludeFilterHeader}
                      onChange={(e) =>
                        setCsvIncludeFilterHeader(e.target.checked)
                      }
                      className="rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                    />
                    <span>
                      Incluir cabeçalho de filtros no topo do arquivo CSV
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* CONTEÚDO DA ABA 2: SELEÇÃO DE QUADROS CONTÁBEIS (01 A 06) */}
            {builderTab === 'quadros' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#94A8A0]">
                    Escolha os quadros exibidos na impressão, PDF e planilhas Excel:
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyQuadroPreset('todos')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-lg glass-card-accent text-[#7ec195]"
                    >
                      Todos (6)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuadroPreset('resumo_contabil')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg glass-input text-[#F3F7F5] hover:border-[#7ec195]/60"
                    >
                      Resumo Contábil
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuadroPreset('apenas_nominal')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg glass-input text-[#F3F7F5] hover:border-[#7ec195]/60"
                    >
                      KPIs + Nominal
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        key: 'kpis',
                        title: 'Quadro 01. Síntese Executiva',
                        desc: 'Total de servidores, contratual, bruto, líquido, encargos e custo.',
                      },
                      {
                        key: 'estrutura',
                        title: 'Quadro 02. Por Estrutura',
                        desc: 'Folha consolidada por Órgão, Lotação ou Organograma.',
                      },
                      {
                        key: 'vinculos',
                        title: 'Quadro 03. Vínculos',
                        desc: 'Servidores e massa salarial por regime jurídico.',
                      },
                      {
                        key: 'cargos',
                        title: 'Quadro 04. Principais Cargos',
                        desc: 'Ranking dos 15 cargos com maior impacto financeiro.',
                      },
                      {
                        key: 'rubricas',
                        title: 'Quadro 05. Rubricas e Verbas',
                        desc: 'Auditoria de verbas, natureza e médias individuais.',
                      },
                      {
                        key: 'nominal',
                        title: 'Quadro 06. Relação Nominal',
                        desc: 'Listagem individualizada com colunas personalizáveis.',
                      },
                    ] as const
                  ).map((q) => {
                    const checked = quadros[q.key];
                    return (
                      <label
                        key={q.key}
                        className={`flex items-start gap-2.5 p-3 rounded-xl cursor-pointer transition-all ${
                          checked
                            ? 'glass-card-accent text-[#F3F7F5]'
                            : 'glass-input text-[#94A8A0]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuadro(q.key)}
                          className="mt-0.5 rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                        />
                        <div>
                          <span className="text-xs font-bold text-[#F3F7F5] block">
                            {q.title}
                          </span>
                          <span className="text-[11px] text-[#94A8A0] leading-snug block mt-0.5">
                            {q.desc}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CONTEÚDO DA ABA 3: COLUNAS DA RELAÇÃO NOMINAL, EXCEL E CSV */}
            {builderTab === 'colunas' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#94A8A0]">
                    Colunas incluídas no Quadro 06, PDF, Excel e CSV Personalizado:
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyNominalColPreset('padrao')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-lg glass-card-accent text-[#7ec195]"
                    >
                      Padrão (10)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNominalColPreset('financeiro')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg glass-input text-[#F3F7F5] hover:border-[#7ec195]/60"
                    >
                      Financeiro (11)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNominalColPreset('funcional')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg glass-input text-[#F3F7F5] hover:border-[#7ec195]/60"
                    >
                      Funcional (12)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyNominalColPreset('todas')}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg glass-input text-[#F3F7F5] hover:border-[#7ec195]/60"
                    >
                      Todas (18)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {REPORT_NOMINAL_COLUMNS.map((col) => {
                    const checked =
                      Boolean(col.locked) ||
                      selectedNominalCols.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs transition-all ${
                          col.locked
                            ? 'glass-card-accent text-[#7ec195] font-semibold cursor-default'
                            : checked
                              ? 'glass-card-accent text-[#F3F7F5] font-medium cursor-pointer'
                              : 'glass-input text-[#94A8A0] cursor-pointer hover:text-[#F3F7F5]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={col.locked}
                          onChange={() => toggleNominalCol(col.key)}
                          className="rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                        />
                        <span className="truncate" title={col.label}>
                          {col.shortLabel}
                          {col.locked ? ' (Fixo)' : ''}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CONTEÚDO DA ABA 4: ORIENTAÇÃO A4, QUEBRA POR ÓRGÃO, TÍTULO E ASSINATURAS */}
            {builderTab === 'layout' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="glass-card rounded-xl p-3.5 space-y-3">
                  <h3 className="text-xs font-bold text-[#F3F7F5]">
                    Página A4 & Agrupamento
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <span className="text-[11px] text-[#94A8A0] block mb-1">
                        Orientação do Papel
                      </span>
                      <div className="flex items-center glass-input rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => setOrientation('landscape')}
                          className={`flex-1 min-h-[34px] py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors ${
                            orientation === 'landscape'
                              ? 'bg-[#7ec195] text-[#06110D]'
                              : 'text-[#94A8A0]'
                          }`}
                        >
                          A4 Paisagem
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrientation('portrait')}
                          className={`flex-1 min-h-[34px] py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors ${
                            orientation === 'portrait'
                              ? 'bg-[#7ec195] text-[#06110D]'
                              : 'text-[#94A8A0]'
                          }`}
                        >
                          A4 Retrato
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] text-[#94A8A0] block mb-1">
                        Agrupamento do Quadro 02
                      </span>
                      <select
                        value={structureGroup}
                        onChange={(e) =>
                          setStructureGroup(
                            e.target.value as
                              | 'orgao'
                              | 'lotacao'
                              | 'organograma'
                          )
                        }
                        className="w-full min-h-[42px] px-3 py-1.5 glass-input rounded-xl text-xs font-semibold text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                      >
                        <option value="orgao" className="bg-[#0A0D0C]">
                          Por Órgão Municipal
                        </option>
                        <option value="lotacao" className="bg-[#0A0D0C]">
                          Por Unidade de Lotação
                        </option>
                        <option value="organograma" className="bg-[#0A0D0C]">
                          Por Organograma
                        </option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl glass-input text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={breakByOrgao}
                      onChange={(e) => setBreakByOrgao(e.target.checked)}
                      className="mt-0.5 rounded border-white/20 bg-[#0A0D0C] text-[#7ec195] focus:ring-[#7ec195]"
                    />
                    <div>
                      <span className="font-semibold text-[#F3F7F5] block">
                        Quebrar página por Órgão Municipal
                      </span>
                      <span className="text-[11px] text-[#94A8A0] block">
                        Separa os blocos nominais com subtotais por secretaria na impressão e PDF.
                      </span>
                    </div>
                  </label>

                  <div className="p-3 rounded-xl glass-input space-y-2">
                    <label className="text-[11px] font-semibold text-[#F3F7F5] block">
                      Identificação / Responsável pela Análise (Opcional)
                    </label>
                    <input
                      type="text"
                      value={authorLabel}
                      onChange={(e) => setAuthorLabel(e.target.value)}
                      placeholder="Ex.: Consultoria Independente, Nome do Analista..."
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs bg-[#080D0B] border border-white/10 rounded-lg text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none focus:border-[#7ec195]"
                    />
                    <p className="text-[11px] text-[#94A8A0]">
                      Se preenchido, aparece discretamente no cabeçalho e rodapé do PDF e da impressão.
                    </p>
                  </div>
                </div>

                <div className="glass-card rounded-xl p-3.5 space-y-3">
                  <h3 className="text-xs font-bold text-[#F3F7F5]">
                    Título, Notas e Rodapé da Plataforma
                  </h3>

                  <div>
                    <label className="text-[11px] text-[#94A8A0] block mb-1">
                      Título Principal do Relatório
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full min-h-[38px] px-3 py-2 text-xs glass-input rounded-xl text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-[#94A8A0] block mb-1">
                      Observações da Análise (Opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={auditObservation}
                      onChange={(e) => setAuditObservation(e.target.value)}
                      placeholder="Ex.: Recorte filtrado por lotação para conferência analítica..."
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none focus:border-[#7ec195]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-[#94A8A0]">
                        Texto do Rodapé (PDF e Impressão)
                      </label>
                      {footerDisclaimer !== DEFAULT_REPORT_FOOTER_DISCLAIMER && (
                        <button
                          type="button"
                          onClick={() =>
                            setFooterDisclaimer(DEFAULT_REPORT_FOOTER_DISCLAIMER)
                          }
                          className="text-[11px] text-[#7ec195] hover:underline"
                        >
                          Restaurar padrão
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={footerDisclaimer}
                      onChange={(e) => setFooterDisclaimer(e.target.value)}
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CARTÕES DE AÇÃO DE EXPORTAÇÃO (CSV, EXCEL, PDF & IMPRESSÃO) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Card 1: Exportar CSV Padrão Brasileiro */}
          <div
            onMouseEnter={() => setHoveredBtn('csv')}
            onMouseLeave={() => setHoveredBtn(null)}
            className="glass-panel flex flex-col justify-between p-3.5 sm:p-5 rounded-2xl hover:border-[#7ec195]/45 transition-all"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-[#F3F7F5]">
                  Exportar CSV (;)
                </h3>
                <AppIcon
                  name="csv"
                  size={20}
                  isHovered={hoveredBtn === 'csv'}
                  withContainer
                  containerVariant="subtle"
                />
              </div>
              <p className="text-xs text-[#94A8A0] mt-1.5 leading-relaxed">
                UTF-8 com BOM e separador `;`. Escolha entre colunas selecionadas ou layout oficial de 20 colunas.
              </p>

              <div className="mt-2.5 grid grid-cols-3 gap-1 glass-input rounded-xl p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCsvMode('personalizado')}
                  className={`min-h-[32px] py-1.5 px-1.5 rounded-lg font-medium transition-colors truncate ${
                    csvMode === 'personalizado'
                      ? 'bg-[#153327] text-[#7ec195] font-semibold'
                      : 'text-[#94A8A0]'
                  }`}
                >
                  Selec. ({activeNominalColumnDefs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCsvMode('consolidado')}
                  className={`min-h-[32px] py-1.5 px-1.5 rounded-lg font-medium transition-colors truncate ${
                    csvMode === 'consolidado'
                      ? 'bg-[#153327] text-[#7ec195] font-semibold'
                      : 'text-[#94A8A0]'
                  }`}
                >
                  1 Linha
                </button>
                <button
                  type="button"
                  onClick={() => setCsvMode('detalhado')}
                  className={`min-h-[32px] py-1.5 px-1.5 rounded-lg font-medium transition-colors truncate ${
                    csvMode === 'detalhado'
                      ? 'bg-[#153327] text-[#7ec195] font-semibold'
                      : 'text-[#94A8A0]'
                  }`}
                >
                  20 Col.
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadCSV}
              className="mt-3.5 min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-colors"
            >
              <AppIcon
                name="csv"
                size={16}
                primaryColor="#06110D"
                accentColor="#122620"
                isHovered={hoveredBtn === 'csv'}
              />
              <span>Baixar CSV</span>
            </button>
          </div>

          {/* Card 2: Exportar Excel (.xlsx) */}
          <div
            onMouseEnter={() => setHoveredBtn('excel')}
            onMouseLeave={() => setHoveredBtn(null)}
            className="glass-panel flex flex-col justify-between p-3.5 sm:p-5 rounded-2xl hover:border-[#7ec195]/45 transition-all"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-[#F3F7F5]">
                  Planilha Excel (.xlsx)
                </h3>
                <AppIcon
                  name="excel"
                  size={20}
                  isHovered={hoveredBtn === 'excel'}
                  withContainer
                  containerVariant="subtle"
                />
              </div>
              <p className="text-xs text-[#94A8A0] mt-1.5 leading-relaxed">
                Pasta multipágina com{' '}
                <strong className="text-[#7ec195]">
                  {activeQuadrosCount} quadros
                </strong>
                , filtros aplicados e{' '}
                <strong className="text-[#F3F7F5]">
                  {activeNominalColumnDefs.length} colunas
                </strong>{' '}
                nominais.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadExcel}
              className="mt-3.5 min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-colors"
            >
              <AppIcon
                name="excel"
                size={16}
                primaryColor="#06110D"
                accentColor="#122620"
                isHovered={hoveredBtn === 'excel'}
              />
              <span>Baixar Excel (.xlsx)</span>
            </button>
          </div>

          {/* Card 3: Relatório Executivo PDF / Impressão */}
          <div
            onMouseEnter={() => setHoveredBtn('pdf')}
            onMouseLeave={() => setHoveredBtn(null)}
            className="glass-card-accent flex flex-col justify-between p-3.5 sm:p-5 rounded-2xl hover:border-[#7ec195] transition-all"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-[#F3F7F5]">
                  PDF Executivo & Impressão
                </h3>
                <AppIcon
                  name="pdf"
                  size={20}
                  isHovered={hoveredBtn === 'pdf'}
                  withContainer
                  containerVariant="active"
                />
              </div>
              <p className="text-xs text-[#94A8A0] mt-1.5 leading-relaxed">
                Layout{' '}
                <strong className="text-[#7ec195]">
                  A4 {orientation === 'landscape' ? 'Paisagem' : 'Retrato'}
                </strong>{' '}
                em papel branco com{' '}
                <strong className="text-[#F3F7F5]">
                  {selectedPrintableFilterItems.length} filtro(s)
                </strong>
                {breakByOrgao ? ' · quebra por Órgão' : ''}.
              </p>
            </div>

            <div className="mt-3.5 flex flex-row gap-2">
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={handleDownloadPDF}
                className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-50 rounded-xl transition-colors"
              >
                <AppIcon
                  name="pdf"
                  size={16}
                  primaryColor="#06110D"
                  accentColor="#122620"
                  isHovered={hoveredBtn === 'pdf'}
                />
                <span>{isGeneratingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
              </button>

              <button
                type="button"
                disabled={isPrintingPdf}
                onClick={handleBrowserPrint}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#F3F7F5] glass-card hover:border-[#7ec195] disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
              >
                <span>{isPrintingPdf ? 'Preparando...' : 'Imprimir'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Barra Rápida de Alternância Mobile (Cartões vs Tabela Fixa) */}
        <div className="md:hidden pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
          <span className="text-[#94A8A0]">Visualização mobile:</span>
          <div className="flex items-center glass-input rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setMobileReportView('cards')}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                mobileReportView === 'cards'
                  ? 'bg-[#7ec195] text-[#06110D]'
                  : 'text-[#94A8A0]'
              }`}
            >
              Cartões
            </button>
            <button
              type="button"
              onClick={() => setMobileReportView('table')}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                mobileReportView === 'table'
                  ? 'bg-[#7ec195] text-[#06110D]'
                  : 'text-[#94A8A0]'
              }`}
            >
              Tabela Fixa
            </button>
          </div>
        </div>
      </section>

      {/* FOLHA OFICIAL DO RELATÓRIO ANALÍTICO DE TRANSPARÊNCIA (Escura na tela / Branca em @media print) */}
      <section className="glass-panel print:bg-white print:border-0 rounded-2xl p-3.5 sm:p-8 print:p-0 space-y-5 sm:space-y-7">
        {/* Cabeçalho Institucional */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pb-4 sm:pb-5 border-b-2 border-[#7ec195]/70 print:border-[#122620]">
          <div className="flex items-start sm:items-center gap-3">
            <div className="shrink-0">
              <AppIcon
                name="building"
                size={26}
                withContainer
                containerVariant="active"
                containerSize="lg"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-[11px] font-semibold text-[#7ec195] print:text-[#4A635B] tracking-wide">
                {authorLabel.trim()
                  ? `${authorLabel.trim().toUpperCase()} · ANÁLISE DE DADOS PÚBLICOS (RODRIGUES ALVES - AC)`
                  : 'ANÁLISE INDEPENDENTE DE DADOS PÚBLICOS · RODRIGUES ALVES (AC)'}
              </p>
              <h1 className="text-base sm:text-xl font-bold text-[#F3F7F5] print:text-[#122620] leading-snug">
                {customTitle || DEFAULT_REPORT_TITLE}
              </h1>
              <p className="text-xs text-[#94A8A0] print:text-[#4A635B] mt-0.5 break-words">
                Base analisada:{' '}
                <strong className="text-[#F3F7F5] print:text-[#122620]">
                  {dataset.label}
                </strong>{' '}
                · {dataset.fileName}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right text-xs text-[#94A8A0] print:text-[#4A635B] space-y-0.5 glass-card sm:bg-transparent sm:border-0 sm:shadow-none sm:backdrop-blur-none p-3 sm:p-0 rounded-xl">
            <p>
              Emitido em:{' '}
              <strong className="font-mono-num text-[#F3F7F5] print:text-[#122620]">
                {new Date().toLocaleString('pt-BR')}
              </strong>
            </p>
            <p>
              Servidores únicos:{' '}
              <strong className="font-mono-num text-[#7ec195] print:text-[#122620]">
                {formatInteger(kpi.totalServidores)}
              </strong>
            </p>
            <p>
              Rubricas lançadas:{' '}
              <strong className="font-mono-num text-[#F3F7F5] print:text-[#122620]">
                {formatInteger(kpi.totalRubricasCount)}
              </strong>
            </p>
          </div>
        </header>

        {/* Quadro de Escopo e Filtros Selecionados Impressos */}
        {showFilterSummaryBox && (
          <div className="p-3 sm:p-3.5 rounded-xl glass-card print:border-[#E2EFE9] text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#7ec195] print:text-[#122620]">
                Escopo e Filtros ({selectedPrintableFilterItems.length}):
              </span>
              {allActiveFilterItems.length >
                selectedPrintableFilterItems.length && (
                <span className="no-print text-[11px] text-[#94A8A0]">
                  ({allActiveFilterItems.length - selectedPrintableFilterItems.length}{' '}
                  ocultado(s))
                </span>
              )}
            </div>

            {selectedPrintableFilterItems.length === 0 ? (
              <p className="text-[#94A8A0] print:text-[#4A635B]">
                Base integral da competência selecionada (sem filtros restritivos).
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {selectedPrintableFilterItems.map((item) => (
                  <div
                    key={item.id}
                    className="px-2.5 py-1.5 rounded-lg glass-input print:bg-white print:border-[#E2EFE9]"
                  >
                    <span className="font-semibold text-[#7ec195] print:text-[#122620]">
                      {item.dimensionLabel}:{' '}
                    </span>
                    <span className="text-[#F3F7F5] print:text-[#4A635B]">
                      {item.valuesText}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Observações da Análise */}
        {auditObservation.trim() && (
          <div className="p-3 sm:p-3.5 rounded-xl glass-card-accent print:border-[#122620] text-xs">
            <strong className="text-[#7ec195] print:text-[#122620] block mb-0.5">
              Observações da Análise:
            </strong>
            <p className="text-[#F3F7F5] print:text-[#122620] leading-relaxed whitespace-pre-line">
              {auditObservation.trim()}
            </p>
          </div>
        )}

        {/* QUADRO 01: Síntese Executiva dos KPIs */}
        {quadros.kpis && (
          <div className="print-avoid-break">
            <h2 className="text-xs sm:text-sm font-bold text-[#F3F7F5] print:text-[#122620] mb-2.5 sm:mb-3">
              Quadro 01. Síntese Executiva da Folha Consolidada
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
              <div className="p-2.5 sm:p-3 rounded-xl glass-card print:border-[#E2EFE9]">
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block">
                  Servidores Únicos
                </span>
                <strong className="text-sm sm:text-base font-bold font-mono-num text-[#F3F7F5] print:text-[#122620]">
                  {formatInteger(kpi.totalServidores)}
                </strong>
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block mt-0.5">
                  {formatInteger(kpi.ativosCount)} ativos · {formatInteger(kpi.comissionadosCount)} comiss.
                </span>
              </div>
              <div className="p-2.5 sm:p-3 rounded-xl glass-card print:border-[#E2EFE9]">
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block">
                  Rem. Contratual
                </span>
                <strong className="text-xs sm:text-base font-bold font-mono-num text-[#F3F7F5] print:text-[#122620]">
                  {formatBRL(kpi.totalContratual)}
                </strong>
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block mt-0.5">
                  Vencimento base
                </span>
              </div>
              <div className="p-2.5 sm:p-3 rounded-xl glass-card-accent print:border-[#7ec195]">
                <span className="text-[10px] sm:text-[11px] text-[#7ec195] print:text-[#122620] font-medium block">
                  Rem. Bruta Total
                </span>
                <strong className="text-xs sm:text-base font-bold font-mono-num text-[#F3F7F5] print:text-[#122620]">
                  {formatBRL(kpi.totalBruto)}
                </strong>
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block mt-0.5">
                  {formatPercent(kpi.variacaoBrutoSobreContratualPct, true)} s/ contratual
                </span>
              </div>
              <div className="p-2.5 sm:p-3 rounded-xl glass-card-accent border-[#7ec195]/60 print:border-[#122620]">
                <span className="text-[10px] sm:text-[11px] text-[#7ec195] print:text-[#122620] font-medium block">
                  Rem. Líquida Total
                </span>
                <strong className="text-xs sm:text-base font-bold font-mono-num text-[#7ec195] print:text-[#122620]">
                  {formatBRL(kpi.totalLiquido)}
                </strong>
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block mt-0.5">
                  RGPS Serv.: {formatBRL(kpi.totalEmpregadoRGPS)}
                </span>
              </div>
              <div className="p-2.5 sm:p-3 rounded-xl glass-card print:border-[#E2EFE9]">
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block">
                  Encargos Patronais
                </span>
                <strong className="text-xs sm:text-base font-bold font-mono-num text-[#F3F7F5] print:text-[#122620]">
                  {formatBRL(kpi.totalEncargosPatronais)}
                </strong>
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block mt-0.5">
                  RGPS + RAT×FAT
                </span>
              </div>
              <div className="p-2.5 sm:p-3 rounded-xl glass-card print:border-[#E2EFE9]">
                <span className="text-[10px] sm:text-[11px] text-[#94A8A0] print:text-[#4A635B] block">
                  Custo Total Folha
                </span>
                <strong className="text-xs sm:text-base font-bold font-mono-num text-[#7ec195] print:text-[#122620]">
                  {formatBRL(kpi.totalBruto + kpi.totalEncargosPatronais)}
                </strong>
                <span className="text-[10px] sm:text-[11px] font-mono-num text-[#94A8A0] print:text-[#4A635B] block mt-0.5">
                  Média: {formatBRL(kpi.mediaBruta)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* QUADRO 02: Consolidado por Estrutura Organizacional */}
        {quadros.estrutura && (
          <div className="print-avoid-break">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5 sm:mb-3">
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#F3F7F5] print:text-[#122620]">
                  Quadro 02. Demonstrativo por{' '}
                  {structureGroup === 'orgao'
                    ? 'Órgão Municipal'
                    : structureGroup === 'lotacao'
                      ? 'Unidade de Lotação'
                      : 'Organograma'}
                </h2>
                <p className="text-xs text-[#94A8A0] print:text-[#4A635B]">
                  Servidores, contratual, folha bruta, líquida, encargos patronais e custo total.
                </p>
              </div>
            </div>

            {/* MODO CARTÕES MOBILE (< 768px) */}
            <div className={`${mobileCardsVisibilityClass} space-y-2.5`}>
              {structureSummary.map((item) => (
                <div
                  key={item.name}
                  className="p-3 rounded-xl glass-card space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#F3F7F5] leading-snug">
                      {item.name}
                    </h3>
                    <span className="font-mono-num text-[11px] font-semibold text-[#7ec195] shrink-0">
                      {formatInteger(item.servidores)} serv. · {formatPercent(item.pctBruto)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="p-2 rounded-lg glass-input">
                      <span className="text-[10px] text-[#94A8A0] block">Contratual</span>
                      <strong className="font-mono-num text-[#F3F7F5] block truncate">
                        {formatBRL(item.contratual)}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg glass-card-accent">
                      <span className="text-[10px] text-[#7ec195] block">Bruto</span>
                      <strong className="font-mono-num text-[#F3F7F5] block truncate">
                        {formatBRL(item.bruto)}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg glass-card-accent border-[#7ec195]/50">
                      <span className="text-[10px] text-[#7ec195] block">Líquido</span>
                      <strong className="font-mono-num text-[#7ec195] block truncate">
                        {formatBRL(item.liquido)}
                      </strong>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#94A8A0]">
                    <span>
                      Encargos:{' '}
                      <strong className="font-mono-num text-[#F3F7F5]">
                        {formatBRL(item.encargos)}
                      </strong>
                    </span>
                    <span>
                      Custo Total:{' '}
                      <strong className="font-mono-num text-[#7ec195]">
                        {formatBRL(item.bruto + item.encargos)}
                      </strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* MODO TABELA */}
            <div className={`${tableVisibilityClass} glass-card print:border-[#E2EFE9] rounded-2xl overflow-x-auto`}>
              <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0D1411] print:bg-[#F8FBFA] border-b border-white/[0.08] print:border-[#E2EFE9] text-[#94A8A0] print:text-[#4A635B]">
                    <th className="py-2.5 px-3 font-semibold sticky left-0 z-10 bg-[#0D1411] print:bg-[#F8FBFA] min-w-[165px] max-w-[200px] md:max-w-none border-r border-white/[0.08] md:border-r-0">
                      {structureGroup === 'orgao'
                        ? 'Órgão Municipal'
                        : structureGroup === 'lotacao'
                          ? 'Lotação'
                          : 'Organograma'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">Servidores</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Contratual (R$)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Rem. Bruta (R$)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Rem. Líquida (R$)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Encargos Patr. (R$)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Custo Total (R$)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Média Bruta
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">% Folha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] print:divide-[#E2EFE9]">
                  {structureSummary.map((item, idx) => {
                    const rowBg =
                      idx % 2 === 0
                        ? 'bg-[#090D0B] print:bg-white'
                        : 'bg-[#0C1210] print:bg-[#F8FBFA]';
                    return (
                      <tr
                        key={item.name}
                        className={`hover:bg-[#15241E] transition-colors ${rowBg}`}
                      >
                        <td
                          className={`py-2.5 px-3 font-semibold text-[#F3F7F5] print:text-[#122620] sticky left-0 z-10 min-w-[165px] max-w-[200px] md:max-w-none border-r border-white/[0.08] md:border-r-0 ${rowBg}`}
                        >
                          {item.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#F3F7F5] print:text-[#122620]">
                          {formatInteger(item.servidores)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B] whitespace-nowrap">
                          {formatBRL(item.contratual)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#F3F7F5] print:text-[#122620] whitespace-nowrap">
                          {formatBRL(item.bruto)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#7ec195] print:text-[#1E4D3B] whitespace-nowrap">
                          {formatBRL(item.liquido)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B] whitespace-nowrap">
                          {formatBRL(item.encargos)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#F3F7F5] print:text-[#122620] whitespace-nowrap">
                          {formatBRL(item.bruto + item.encargos)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B] whitespace-nowrap">
                          {formatBRL(item.mediaBruta)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#7ec195] print:text-[#122620]">
                          {formatPercent(item.pctBruto)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0F241C] print:bg-[#e2fff9] border-t-2 border-[#7ec195] font-bold text-[#F3F7F5] print:text-[#122620]">
                    <td className="py-3 px-3 sticky left-0 z-10 bg-[#0F241C] print:bg-[#e2fff9] border-r border-white/[0.08] md:border-r-0">
                      TOTAL ({structureSummary.length}{' '}
                      {structureGroup === 'orgao' ? 'órgãos' : 'unid.'})
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num">
                      {formatInteger(kpi.totalServidores)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatBRL(kpi.totalContratual)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatBRL(kpi.totalBruto)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#7ec195] print:text-[#1E4D3B] whitespace-nowrap">
                      {formatBRL(kpi.totalLiquido)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatBRL(kpi.totalEncargosPatronais)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatBRL(kpi.totalBruto + kpi.totalEncargosPatronais)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {formatBRL(kpi.mediaBruta)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num">100,0%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* QUADROS 03 & 04: Vínculos Empregatícios + Top Cargos */}
        {(quadros.vinculos || quadros.cargos) && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 sm:gap-6 print-avoid-break">
            {quadros.vinculos && (
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#F3F7F5] print:text-[#122620] mb-1">
                  Quadro 03. Distribuição por Vínculo
                </h2>
                <p className="text-xs text-[#94A8A0] print:text-[#4A635B] mb-2.5 sm:mb-3">
                  Servidores e massa bruta por regime jurídico.
                </p>

                {/* MODO CARTÕES MOBILE */}
                <div className={`${mobileCardsVisibilityClass} space-y-2`}>
                  {vinculoSummary.map((v) => (
                    <div
                      key={v.name}
                      className="p-3 rounded-xl glass-card flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-[#F3F7F5]">{v.name}</h3>
                        <p className="text-[11px] text-[#94A8A0] font-mono-num mt-0.5">
                          {formatInteger(v.count)} serv. · {formatPercent(v.percentage)} · Média{' '}
                          {formatBRL(v.count > 0 ? v.bruto / v.count : 0)}
                        </p>
                      </div>
                      <strong className="font-mono-num text-xs font-bold text-[#7ec195] shrink-0">
                        {formatBRL(v.bruto)}
                      </strong>
                    </div>
                  ))}
                </div>

                {/* MODO TABELA */}
                <div className={`${tableVisibilityClass} glass-card print:border-[#E2EFE9] rounded-2xl overflow-x-auto`}>
                  <table className="w-full min-w-[440px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#0D1411] print:bg-[#F8FBFA] border-b border-white/[0.08] print:border-[#E2EFE9] text-[#94A8A0] print:text-[#4A635B]">
                        <th className="py-2.5 px-3 font-semibold sticky left-0 z-10 bg-[#0D1411] print:bg-[#F8FBFA] border-r border-white/[0.08] md:border-r-0">
                          Vínculo Empregatício
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">Servidores</th>
                        <th className="py-2.5 px-3 font-semibold text-right">% Quadro</th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          Massa Bruta (R$)
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          Média Bruta
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] print:divide-[#E2EFE9]">
                      {vinculoSummary.map((v) => (
                        <tr key={v.name} className="hover:bg-[#15241E] bg-[#090D0B] print:bg-white">
                          <td className="py-2.5 px-3 font-semibold text-[#F3F7F5] print:text-[#122620] sticky left-0 z-10 bg-[#090D0B] print:bg-white border-r border-white/[0.08] md:border-r-0">
                            {v.name}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-[#F3F7F5] print:text-[#122620]">
                            {formatInteger(v.count)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B]">
                            {formatPercent(v.percentage)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#7ec195] print:text-[#122620] whitespace-nowrap">
                            {formatBRL(v.bruto)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B] whitespace-nowrap">
                            {formatBRL(v.count > 0 ? v.bruto / v.count : 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#0F241C] print:bg-[#e2fff9] border-t-2 border-[#7ec195] font-bold text-[#F3F7F5] print:text-[#122620]">
                        <td className="py-2.5 px-3 sticky left-0 z-10 bg-[#0F241C] print:bg-[#e2fff9] border-r border-white/[0.08] md:border-r-0">
                          TOTAL
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num">
                          {formatInteger(kpi.totalServidores)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num">100,0%</td>
                        <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                          {formatBRL(kpi.totalBruto)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num whitespace-nowrap">
                          {formatBRL(kpi.mediaBruta)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {quadros.cargos && (
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#F3F7F5] print:text-[#122620] mb-1">
                  Quadro 04. Principais Cargos
                </h2>
                <p className="text-xs text-[#94A8A0] print:text-[#4A635B] mb-2.5 sm:mb-3">
                  Efetivo, massa salarial bruta, líquida e média individual.
                </p>

                {/* MODO CARTÕES MOBILE */}
                <div className={`${mobileCardsVisibilityClass} space-y-2 max-h-[380px] overflow-y-auto`}>
                  {cargoSummary.map((c) => (
                    <div
                      key={c.name}
                      className="p-3 rounded-xl glass-card space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#F3F7F5] leading-snug">
                          {c.name}
                        </h3>
                        <span className="font-mono-num text-[11px] font-semibold text-[#7ec195] shrink-0">
                          {formatInteger(c.servidores)} serv.
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <div>
                          <span className="text-[10px] text-[#94A8A0] block">Massa Bruta</span>
                          <strong className="font-mono-num text-[#F3F7F5] block truncate">
                            {formatBRL(c.massaSalarialBruta)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#7ec195] block">Massa Líquida</span>
                          <strong className="font-mono-num text-[#7ec195] block truncate">
                            {formatBRL(c.massaSalarialLiquida)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#94A8A0] block">Média Bruta</span>
                          <strong className="font-mono-num text-[#F3F7F5] block truncate">
                            {formatBRL(c.mediaSalarial)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* MODO TABELA */}
                <div className={`${tableVisibilityClass} glass-card print:border-[#E2EFE9] rounded-2xl overflow-x-auto max-h-[340px] print:max-h-none overflow-y-auto`}>
                  <table className="w-full min-w-[460px] text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-20 bg-[#0D1411] print:bg-[#F8FBFA] border-b border-white/[0.08] print:border-[#E2EFE9] text-[#94A8A0] print:text-[#4A635B]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold sticky left-0 z-20 bg-[#0D1411] print:bg-[#F8FBFA] border-r border-white/[0.08] md:border-r-0">
                          Cargo
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">Qtd.</th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          Massa Bruta (R$)
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          Massa Líquida (R$)
                        </th>
                        <th className="py-2.5 px-3 font-semibold text-right">
                          Média Bruta
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] print:divide-[#E2EFE9]">
                      {cargoSummary.map((c) => (
                        <tr key={c.name} className="hover:bg-[#15241E] bg-[#090D0B] print:bg-white">
                          <td className="py-2 px-3 font-semibold text-[#F3F7F5] print:text-[#122620] sticky left-0 z-10 bg-[#090D0B] print:bg-white border-r border-white/[0.08] md:border-r-0">
                            {c.name}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#F3F7F5] print:text-[#122620]">
                            {formatInteger(c.servidores)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num font-bold text-[#F3F7F5] print:text-[#122620] whitespace-nowrap">
                            {formatBRL(c.massaSalarialBruta)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#7ec195] print:text-[#1E4D3B] whitespace-nowrap">
                            {formatBRL(c.massaSalarialLiquida)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B] whitespace-nowrap">
                            {formatBRL(c.mediaSalarial)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* QUADRO 05: Quadro Analítico de Rubricas e Verbas */}
        {quadros.rubricas && (
          <div className="print-avoid-break">
            <h2 className="text-xs sm:text-sm font-bold text-[#F3F7F5] print:text-[#122620] mb-1">
              Quadro 05. Demonstrativo de Rubricas e Verbas
            </h2>
            <p className="text-xs text-[#94A8A0] print:text-[#4A635B] mb-2.5 sm:mb-3">
              Ranking das principais verbas, ocorrências e valor médio por servidor.
            </p>

            {/* MODO CARTÕES MOBILE */}
            <div className={`${mobileCardsVisibilityClass} space-y-2`}>
              {rubricasSummary.map((rub, idx) => (
                <div
                  key={rub.descricao}
                  className="p-3 rounded-xl glass-card flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="font-mono-num font-bold text-[#7ec195]">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          rub.tipo === 'desconto' ? 'text-[#F87171]' : 'text-[#4ADE80]'
                        }`}
                      >
                        {rub.tipo === 'desconto' ? 'Desconto' : 'Provento'}
                      </span>
                      <span>·</span>
                      <span className="font-mono-num text-[#94A8A0]">
                        {formatInteger(rub.ocorrencias)} ocorr.
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-[#F3F7F5] mt-0.5 leading-snug break-words">
                      {rub.descricao}
                    </h3>
                    <p className="text-[10px] text-[#94A8A0] font-mono-num mt-0.5">
                      Média: {formatBRL(rub.mediaValor)}
                    </p>
                  </div>
                  <strong className="font-mono-num text-xs font-bold text-[#7ec195] shrink-0">
                    {formatBRL(rub.valorTotal)}
                  </strong>
                </div>
              ))}
            </div>

            {/* MODO TABELA */}
            <div className={`${tableVisibilityClass} glass-card print:border-[#E2EFE9] rounded-2xl overflow-x-auto`}>
              <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0D1411] print:bg-[#F8FBFA] border-b border-white/[0.08] print:border-[#E2EFE9] text-[#94A8A0] print:text-[#4A635B]">
                    <th className="py-2.5 px-3 font-semibold sticky left-0 z-10 bg-[#0D1411] print:bg-[#F8FBFA] min-w-[180px] max-w-[220px] md:max-w-none border-r border-white/[0.08] md:border-r-0">
                      Descrição da Rubrica / Verba
                    </th>
                    <th className="py-2.5 px-3 font-semibold">Natureza</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Ocorrências
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Média por Servidor (R$)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Valor Total Acumulado (R$)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] print:divide-[#E2EFE9]">
                  {rubricasSummary.map((rub, idx) => {
                    const rowBg =
                      idx % 2 === 0
                        ? 'bg-[#090D0B] print:bg-white'
                        : 'bg-[#0C1210] print:bg-[#F8FBFA]';
                    return (
                      <tr
                        key={rub.descricao}
                        className={`hover:bg-[#15241E] ${rowBg}`}
                      >
                        <td
                          className={`py-2 px-3 font-semibold text-[#F3F7F5] print:text-[#122620] sticky left-0 z-10 min-w-[180px] max-w-[220px] md:max-w-none border-r border-white/[0.08] md:border-r-0 ${rowBg}`}
                        >
                          <span className="font-mono-num text-[#7ec195] print:text-[#4A635B] mr-1.5">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          {rub.descricao}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              rub.tipo === 'desconto'
                                ? 'text-[#F87171] print:text-[#B91C1C]'
                                : 'text-[#4ADE80] print:text-[#15803D]'
                            }`}
                          >
                            {rub.tipo === 'desconto' ? 'Desconto' : 'Provento / Vantagem'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num text-[#F3F7F5] print:text-[#122620]">
                          {formatInteger(rub.ocorrencias)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num text-[#94A8A0] print:text-[#4A635B] whitespace-nowrap">
                          {formatBRL(rub.mediaValor)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num font-bold text-[#7ec195] print:text-[#122620] whitespace-nowrap">
                          {formatBRL(rub.valorTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* QUADRO 06: Relação Nominal Auditável de Servidores (Consolidada ou Quebrada por Órgão) */}
        {quadros.nominal && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#F3F7F5] print:text-[#122620]">
                  Quadro 06. Relação Nominal ({formatInteger(sortedNominalServidores.length)} exibidos · {activeNominalColumnDefs.length} colunas)
                </h2>
                <p className="text-xs text-[#94A8A0] print:text-[#4A635B]">
                  {breakByOrgao
                    ? `Agrupado com quebra de página por Órgão (${orgaoGroups.length} órgãos).`
                    : 'Listagem individualizada com as colunas selecionadas.'}
                </p>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={nominalSort}
                  onChange={(e) =>
                    setNominalSort(
                      e.target.value as
                        | 'bruto_desc'
                        | 'liquido_desc'
                        | 'nome_asc'
                        | 'orgao_asc'
                    )
                  }
                  className="min-h-[38px] px-2.5 py-1.5 glass-input rounded-xl font-medium text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                >
                  <option value="bruto_desc" className="bg-[#0A0D0C]">
                    Ordenar: Maior Bruto
                  </option>
                  <option value="liquido_desc" className="bg-[#0A0D0C]">
                    Ordenar: Maior Líquido
                  </option>
                  <option value="nome_asc" className="bg-[#0A0D0C]">
                    Ordenar: Nome (A-Z)
                  </option>
                  <option value="orgao_asc" className="bg-[#0A0D0C]">
                    Ordenar: Por Órgão
                  </option>
                </select>

                <select
                  value={nominalLimit}
                  onChange={(e) => setNominalLimit(Number(e.target.value))}
                  className="min-h-[38px] px-2.5 py-1.5 glass-input rounded-xl font-medium text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                >
                  <option value={50} className="bg-[#0A0D0C]">
                    Exibir Top 50
                  </option>
                  <option value={100} className="bg-[#0A0D0C]">
                    Exibir Top 100
                  </option>
                  <option value={250} className="bg-[#0A0D0C]">
                    Exibir Top 250
                  </option>
                  <option value={0} className="bg-[#0A0D0C]">
                    Exibir Todos ({filteredServidores.length})
                  </option>
                </select>
              </div>
            </div>

            {/* MODO CARTÕES MOBILE */}
            <div className={`${mobileCardsVisibilityClass} space-y-2 max-h-[540px] overflow-y-auto`}>
              {sortedNominalServidores.map((srv) => (
                <div
                  key={srv.id}
                  onClick={() => onSelectServidor && onSelectServidor(srv)}
                  className="p-3 rounded-xl glass-card active:border-[#7ec195] space-y-2 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono-num text-[10px] font-bold text-[#7ec195] block">
                        Mat. {srv.matricula} · {srv.situacao}
                      </span>
                      <h3 className="text-xs font-bold text-[#F3F7F5] leading-snug break-words">
                        {srv.nome}
                      </h3>
                      <p className="text-[11px] text-[#94A8A0] truncate">
                        {srv.cargo} · {srv.orgao}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold text-[#06110D] bg-[#7ec195] px-2 py-1 rounded-lg shrink-0">
                      Raio-X
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px] pt-1.5 border-t border-white/[0.08]">
                    <div>
                      <span className="text-[10px] text-[#94A8A0] block">Contratual</span>
                      <strong className="font-mono-num text-[#F3F7F5] block truncate">
                        {formatBRL(srv.remuneracaoContratual)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#7ec195] block">Bruto</span>
                      <strong className="font-mono-num text-[#F3F7F5] block truncate">
                        {formatBRL(srv.remuneracaoBruta)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#7ec195] block">Líquido</span>
                      <strong className="font-mono-num text-[#7ec195] block truncate">
                        {formatBRL(srv.remuneracaoLiquida)}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* MODO TABELA (Consolidada ou Quebrada por Órgão com break-before-page na impressão) */}
            {breakByOrgao ? (
              <div className="space-y-6">
                {orgaoGroups.map((grp, grpIdx) => (
                  <div
                    key={grp.orgaoName}
                    className={`space-y-2.5 ${
                      grpIdx > 0 ? 'print:break-before-page pt-4 border-t border-white/[0.08] print:border-0' : ''
                    }`}
                  >
                    <div className="p-3 rounded-xl glass-card-accent print:border-[#122620] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="text-[10px] font-semibold text-[#7ec195] print:text-[#4A635B] block">
                          ÓRGÃO MUNICIPAL ({grpIdx + 1} de {orgaoGroups.length})
                        </span>
                        <h3 className="text-sm font-bold text-[#F3F7F5] print:text-[#122620]">
                          {grp.orgaoName}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 font-mono-num text-xs">
                        <span>
                          Servidores:{' '}
                          <strong className="text-[#7ec195] print:text-[#122620]">
                            {formatInteger(grp.servidores.length)}
                          </strong>
                        </span>
                        <span>
                          Bruto:{' '}
                          <strong className="text-[#F3F7F5] print:text-[#122620]">
                            {formatBRL(grp.kpi.totalBruto)}
                          </strong>
                        </span>
                        <span>
                          Líquido:{' '}
                          <strong className="text-[#7ec195] print:text-[#1E4D3B]">
                            {formatBRL(grp.kpi.totalLiquido)}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {renderNominalTableMarkup(
                      grp.servidores,
                      grp.kpi,
                      `SUBTOTAL (${formatInteger(grp.servidores.length)} serv.)`
                    )}
                  </div>
                ))}
              </div>
            ) : (
              renderNominalTableMarkup(
                sortedNominalServidores,
                kpi,
                `TOTAL (${formatInteger(filteredServidores.length)} serv.)`
              )
            )}
          </div>
        )}

        {/* Rodapé Informativo de Plataforma Privada de Análise */}
        <footer className="print-avoid-break pt-4 mt-4 border-t border-white/[0.08] print:border-[#CBDAD3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#94A8A0] print:text-[#4A635B]">
          <div className="leading-relaxed">
            {footerDisclaimer.trim() || DEFAULT_REPORT_FOOTER_DISCLAIMER}
            {authorLabel.trim() && (
              <span className="font-semibold text-[#F3F7F5] print:text-[#122620]">
                {' '}
                · Elaborado por: {authorLabel.trim()}
              </span>
            )}
          </div>
          <div className="font-mono-num font-semibold text-[#7ec195] print:text-[#122620] shrink-0">
            Consolidação única por Matrícula + Entidade
          </div>
        </footer>
      </section>
    </div>
  );
};
