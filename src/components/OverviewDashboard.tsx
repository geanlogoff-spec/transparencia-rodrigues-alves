import React, { useMemo, useState } from 'react';
import {
  GlobalFilters,
  KpiSummary,
  NavigationTab,
  PayrollDataset,
  ServidorConsolidado,
} from '../types/payroll';
import {
  aggregateByCargoOrNivel,
  aggregateByStructure,
  aggregateDistribution,
  aggregateRubricas,
  describeActiveFilters,
} from '../utils/analytics';
import {
  classifySituacao,
  formatBRL,
  formatCompactBRL,
  formatInteger,
  formatPercent,
  hasDetailedRubricas,
} from '../utils/formatters';
import { AppIcon } from './AppIcon';
import { KpiCardsGrid } from './KpiCardsGrid';

interface OverviewDashboardProps {
  dataset: PayrollDataset;
  servidores: ServidorConsolidado[];
  kpi: KpiSummary;
  totalDatasetKpi?: KpiSummary;
  filters: GlobalFilters;
  onChangeFilters: (next: GlobalFilters) => void;
  onNavigate: (tab: NavigationTab) => void;
  onSelectServidor: (srv: ServidorConsolidado) => void;
  onNotify?: (msg: string) => void;
}

type RankingDimension = 'orgao' | 'lotacao' | 'cargo';

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  dataset,
  servidores,
  kpi,
  totalDatasetKpi,
  filters,
  onChangeFilters,
  onNavigate,
  onSelectServidor,
  onNotify,
}) => {
  const [rankingDim, setRankingDim] = useState<RankingDimension>('orgao');
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const custoTotalMunicipio = kpi.totalBruto + kpi.totalEncargosPatronais;
  const retencoes = Math.max(0, kpi.totalBruto - kpi.totalLiquido);

  const isFilteredSlice =
    Boolean(totalDatasetKpi) &&
    totalDatasetKpi!.totalServidores > 0 &&
    kpi.totalServidores < totalDatasetKpi!.totalServidores;

  const pctBrutoDaFolhaTotal =
    totalDatasetKpi && totalDatasetKpi.totalBruto > 0
      ? (kpi.totalBruto / totalDatasetKpi.totalBruto) * 100
      : 100;

  const orgaosAgg = useMemo(
    () => aggregateByStructure(servidores, 'orgao'),
    [servidores]
  );

  const topOrgao = orgaosAgg[0] || null;
  const afastadosSituacoes = useMemo(() => {
    const set = new Set<string>();
    servidores.forEach((s) => {
      if (classifySituacao(s.situacao) === 'afastado') {
        set.add(s.situacao);
      }
    });
    return Array.from(set);
  }, [servidores]);

  const handleExportSlicePdf = async () => {
    if (exportingPdf || servidores.length === 0) return;
    setExportingPdf(true);
    try {
      const { exportCleanFilteredPDF } = await import('../utils/exporters');
      const filterDescs = describeActiveFilters(filters);
      const authorLabel =
        window.localStorage.getItem('ra_report_author_v1') || undefined;
      const footerDisclaimer =
        window.localStorage.getItem('ra_report_footer_v1') || undefined;
      exportCleanFilteredPDF({
        dataset,
        servidores,
        title: isFilteredSlice
          ? 'Relatório Analítico do Recorte Filtrado'
          : 'Síntese Analítica da Folha de Pagamento',
        filterDescription:
          filterDescs.length > 0
            ? filterDescs.join(' · ')
            : 'Base integral da competência selecionada',
        fileNameSuffix: isFilteredSlice ? 'recorte_painel' : 'visao_geral',
        authorLabel,
        footerDisclaimer,
      });
      onNotify?.('PDF do recorte gerado com sucesso.');
    } finally {
      setExportingPdf(false);
    }
  };

  const pctLiquidoCusto =
    custoTotalMunicipio > 0 ? (kpi.totalLiquido / custoTotalMunicipio) * 100 : 0;
  const pctRetencoesCusto =
    custoTotalMunicipio > 0 ? (retencoes / custoTotalMunicipio) * 100 : 0;
  const pctEncargosCusto =
    custoTotalMunicipio > 0
      ? (kpi.totalEncargosPatronais / custoTotalMunicipio) * 100
      : 0;

  const rankingItems = useMemo(() => {
    if (rankingDim === 'cargo') {
      const totalBruto = kpi.totalBruto || 1;
      return aggregateByCargoOrNivel(servidores, 'cargo')
        .slice(0, 6)
        .map((c) => ({
          name: c.name,
          servidores: c.servidores,
          bruto: c.massaSalarialBruta,
          pctBruto: (c.massaSalarialBruta / totalBruto) * 100,
        }));
    }
    return aggregateByStructure(servidores, rankingDim)
      .slice(0, 6)
      .map((s) => ({
        name: s.name,
        servidores: s.servidores,
        bruto: s.bruto,
        pctBruto: s.pctBruto,
      }));
  }, [servidores, rankingDim, kpi.totalBruto]);

  const maxRankingBruto = useMemo(
    () => Math.max(...rankingItems.map((i) => i.bruto), 1),
    [rankingItems]
  );

  const vinculos = useMemo(
    () => aggregateDistribution(servidores, 'vinculo'),
    [servidores]
  );

  const topServidores = useMemo(
    () =>
      [...servidores]
        .sort((a, b) => b.remuneracaoBruta - a.remuneracaoBruta)
        .slice(0, 5),
    [servidores]
  );

  const hasAnyDetailedRubricas = useMemo(
    () => servidores.some((srv) => hasDetailedRubricas(srv.rubricas)),
    [servidores]
  );

  const topRubricas = useMemo(
    () => (hasAnyDetailedRubricas ? aggregateRubricas(servidores).slice(0, 6) : []),
    [servidores, hasAnyDetailedRubricas]
  );

  const handleToggleFilter = (dim: RankingDimension, value: string) => {
    const current = filters[dim];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [value];
    onChangeFilters({ ...filters, [dim]: next });
  };

  const handleToggleRubrica = (descricao: string) => {
    const current = filters.rubrica;
    const next = current.includes(descricao)
      ? current.filter((r) => r !== descricao)
      : [descricao];
    onChangeFilters({ ...filters, rubrica: next });
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. FAIXA EXECUTIVA — CUSTO TOTAL & COMPOSIÇÃO DA FOLHA */}
      <section className="glass-panel ra-reveal rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-white/[0.07]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A8A0]">
              <span className="text-[#7ec195] font-semibold">
                Resumo Executivo
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{dataset.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {hasAnyDetailedRubricas
                  ? `${formatInteger(kpi.totalRubricasCount)} rubricas`
                  : `${formatInteger(orgaosAgg.length)} órgãos · base consolidada`}
              </span>
              {isFilteredSlice && totalDatasetKpi && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#153327]/90 border border-[#7ec195]/40 text-[11px] font-semibold text-[#7ec195] font-mono-num">
                  Recorte: {formatInteger(kpi.totalServidores)}/
                  {formatInteger(totalDatasetKpi.totalServidores)} ·{' '}
                  {formatPercent(pctBrutoDaFolhaTotal)} da folha
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-xs font-medium text-[#94A8A0]">
                Custo Total ao Município:
              </span>
              <strong className="font-mono-num text-[clamp(1.55rem,2.6vw,2.25rem)] font-extrabold text-[#F3F7F5] tracking-tight leading-none">
                {formatBRL(custoTotalMunicipio)}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('structure')}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all active:scale-[0.98]"
            >
              <AppIcon
                name="building"
                size={15}
                primaryColor="#06110D"
                accentColor="#122620"
              />
              <span>Explorar Lotações & Cargos</span>
            </button>

            <button
              type="button"
              onClick={handleExportSlicePdf}
              disabled={exportingPdf || servidores.length === 0}
              className="glass-card-accent min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:border-[#7ec195] disabled:opacity-50 text-xs font-semibold text-[#7ec195] transition-all active:scale-[0.98]"
            >
              <AppIcon name="pdf" size={15} primaryColor="#7ec195" />
              <span>{exportingPdf ? 'Gerando...' : 'PDF do recorte'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('charts')}
              className="glass-card min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:border-[#7ec195]/45 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98]"
            >
              <AppIcon name="charts" size={15} primaryColor="#7ec195" />
              <span>Gráficos</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('servers')}
              className="glass-card min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:border-[#7ec195]/45 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98]"
            >
              <AppIcon name="users" size={15} primaryColor="#7ec195" />
              <span>Tabela ({formatInteger(kpi.totalServidores)})</span>
            </button>
          </div>
        </div>

        {/* Barra de Composição Financeira do Custo Total */}
        <div className="mt-4 space-y-2.5">
          <div className="w-full h-3 rounded-full overflow-hidden bg-white/[0.06] flex">
            <div
              style={{ width: `${Math.max(0, pctLiquidoCusto)}%` }}
              className="h-full bg-[#7ec195] transition-all duration-300"
              title={`Líquido: ${formatBRL(kpi.totalLiquido)}`}
            />
            <div
              style={{ width: `${Math.max(0, pctRetencoesCusto)}%` }}
              className="h-full bg-[#34d399]/60 transition-all duration-300"
              title={`Retenções: ${formatBRL(retencoes)}`}
            />
            <div
              style={{ width: `${Math.max(0, pctEncargosCusto)}%` }}
              className="h-full bg-[#2F6F57] transition-all duration-300"
              title={`Encargos Patronais: ${formatBRL(kpi.totalEncargosPatronais)}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#94A8A0]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#7ec195] shrink-0" />
                Líquido pago
              </span>
              <strong className="font-mono-num text-[#F3F7F5]">
                {formatBRL(kpi.totalLiquido)}{' '}
                <span className="text-[#7ec195] font-normal">
                  ({formatPercent(pctLiquidoCusto)})
                </span>
              </strong>
            </div>
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#94A8A0]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#34d399]/60 shrink-0" />
                Retenções
              </span>
              <strong className="font-mono-num text-[#F3F7F5]">
                {formatBRL(retencoes)}{' '}
                <span className="text-[#94A8A0] font-normal">
                  ({formatPercent(pctRetencoesCusto)})
                </span>
              </strong>
            </div>
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#94A8A0]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2F6F57] shrink-0" />
                Encargos patronais
              </span>
              <strong className="font-mono-num text-[#F3F7F5]">
                {formatBRL(kpi.totalEncargosPatronais)}{' '}
                <span className="text-[#94A8A0] font-normal">
                  ({formatPercent(pctEncargosCusto)})
                </span>
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* 1B. INSIGHTS EXECUTIVOS AUTOMÁTICOS (Calculados 100% dos dados reais) */}
      {servidores.length > 0 && (
        <section
          aria-label="Insights automáticos da folha"
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          {topOrgao && (
            <button
              type="button"
              onClick={() => handleToggleFilter('orgao', topOrgao.name)}
              className="glass-card ra-reveal ra-card-interactive text-left p-3.5 rounded-2xl border-l-2 border-[#7ec195] hover:border-[#7ec195] transition-all active:scale-[0.99]"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7ec195] block">
                Maior Concentração
              </span>
              <p
                className="mt-1 text-xs font-bold text-[#F3F7F5] truncate"
                title={topOrgao.name}
              >
                {topOrgao.name}
              </p>
              <p className="mt-0.5 text-[11px] text-[#94A8A0]">
                Concentra{' '}
                <strong className="font-mono-num text-[#7ec195]">
                  {formatPercent(topOrgao.pctBruto)}
                </strong>{' '}
                da folha ({formatInteger(topOrgao.servidores)} serv.) · clique para filtrar
              </p>
            </button>
          )}

          <div
            style={{ animationDelay: '45ms' }}
            className="glass-card ra-reveal p-3.5 rounded-2xl border-l-2 border-[#7ec195]/60"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A8A0] block">
              Bruto × Contratual
            </span>
            <p className="mt-1 text-xs font-bold text-[#F3F7F5] font-mono-num">
              {formatPercent(kpi.variacaoBrutoSobreContratualPct, true)}{' '}
              <span className="font-sans font-normal text-[#94A8A0]">
                ({formatCompactBRL(Math.max(0, kpi.totalBruto - kpi.totalContratual))})
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#94A8A0]">
              Média bruta{' '}
              <strong className="font-mono-num text-[#E2EFE9]">
                {formatBRL(kpi.mediaBruta)}
              </strong>{' '}
              · Mediana{' '}
              <strong className="font-mono-num text-[#E2EFE9]">
                {formatBRL(kpi.medianaBruta)}
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (afastadosSituacoes.length > 0) {
                const alreadyFiltered =
                  filters.situacao.length === afastadosSituacoes.length &&
                  afastadosSituacoes.every((s) => filters.situacao.includes(s));
                onChangeFilters({
                  ...filters,
                  situacao: alreadyFiltered ? [] : afastadosSituacoes,
                });
              } else {
                onNavigate('servers');
              }
            }}
            style={{ animationDelay: '90ms' }}
            className="glass-card ra-reveal ra-card-interactive text-left p-3.5 rounded-2xl border-l-2 border-[#7ec195]/60 hover:border-[#7ec195] transition-all active:scale-[0.99]"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A8A0] block">
              Situação do Quadro
            </span>
            <p className="mt-1 text-xs font-bold text-[#F3F7F5]">
              <span className="font-mono-num text-[#4ADE80]">
                {formatInteger(kpi.ativosCount)} ativos
              </span>{' '}
              ·{' '}
              <span className="font-mono-num text-[#FBBF24]">
                {formatInteger(kpi.afastadosCount)} afast.
              </span>{' '}
              ·{' '}
              <span className="font-mono-num text-[#F87171]">
                {formatInteger(kpi.inativosCount)} deslig.
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#94A8A0]">
              {afastadosSituacoes.length > 0
                ? 'Clique para filtrar servidores licenciados / afastados'
                : 'Clique para inspecionar na tabela completa'}
            </p>
          </button>
        </section>
      )}

      {/* 2. GRADE DE 6 KPIS EXECUTIVOS */}
      <KpiCardsGrid kpi={kpi} />

      {/* 3. PAINEL ANALÍTICO EM 2 COLUNAS (LEITURA IMEDIATA) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6">
        {/* Coluna Esquerda: Ranking Interativo por Órgão / Lotação / Cargo */}
        <section className="xl:col-span-7 glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.07]">
              <div>
                <h2 className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5]">
                  Onde Está o Maior Gasto
                </h2>
                <p className="text-xs text-[#94A8A0] mt-0.5">
                  Clique em qualquer item para filtrar o painel inteiro
                </p>
              </div>

              <div className="inline-flex items-center gap-1 glass-input p-1 rounded-xl self-start sm:self-auto">
                {(
                  [
                    { id: 'orgao', label: 'Órgão' },
                    { id: 'lotacao', label: 'Lotação' },
                    { id: 'cargo', label: 'Cargo' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRankingDim(tab.id)}
                    className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      rankingDim === tab.id
                        ? 'bg-[#7ec195] text-[#06110D]'
                        : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {rankingItems.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#94A8A0]">
                Nenhum dado para os filtros selecionados.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {rankingItems.map((item) => {
                  const isActive = filters[rankingDim].includes(item.name);
                  const widthPct = Math.max(
                    4,
                    (item.bruto / maxRankingBruto) * 100
                  );
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleToggleFilter(rankingDim, item.name)}
                      className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${
                        isActive
                          ? 'glass-card-accent'
                          : 'glass-card hover:border-[#7ec195]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span
                          className="font-semibold text-[#F3F7F5] truncate"
                          title={item.name}
                        >
                          {item.name}
                        </span>
                        <span className="font-mono-num font-bold text-[#7ec195] shrink-0">
                          {formatBRL(item.bruto)}
                        </span>
                      </div>
                      <div className="mt-2 w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-full bg-[#7ec195]"
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#94A8A0]">
                        <span>
                          <strong className="font-mono-num text-[#E2EFE9]">
                            {formatInteger(item.servidores)}
                          </strong>{' '}
                          {item.servidores === 1 ? 'servidor' : 'servidores'}
                        </span>
                        <span className="font-mono-num">
                          {formatPercent(item.pctBruto)} da folha
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between text-xs">
            <span className="text-[#94A8A0]">
              Exibindo Top {rankingItems.length} por remuneração bruta
            </span>
            <button
              type="button"
              onClick={() => onNavigate('structure')}
              className="font-semibold text-[#7ec195] hover:text-[#97d1ae] transition-colors"
            >
              Explorar tudo em Estrutura →
            </button>
          </div>
        </section>

        {/* Coluna Direita: Vínculos + Top 5 Maiores Remunerações */}
        <div className="xl:col-span-5 space-y-5 sm:space-y-6">
          {/* Distribuição por Vínculo */}
          <section className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <h2 className="font-heading text-sm font-bold text-[#F3F7F5]">
                Quadro por Vínculo
              </h2>
              <span className="text-[11px] text-[#94A8A0] font-mono-num">
                {formatInteger(kpi.ativosCount)} ativos ·{' '}
                {formatInteger(kpi.afastadosCount)} afast. ·{' '}
                {formatInteger(kpi.inativosCount)} inat.
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              {vinculos.map((v) => {
                const isActive = filters.vinculo.includes(v.name);
                return (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => {
                      const next = isActive ? [] : [v.name];
                      onChangeFilters({ ...filters, vinculo: next });
                    }}
                    className={`w-full text-left p-2.5 rounded-xl transition-all ${
                      isActive
                        ? 'glass-card-accent'
                        : 'glass-card hover:border-[#7ec195]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F3F7F5] truncate">
                        {v.name}
                      </span>
                      <span className="font-mono-num text-[#7ec195] font-semibold shrink-0">
                        {formatInteger(v.count)} ({formatPercent(v.percentage)})
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          style={{ width: `${Math.max(4, v.percentage)}%` }}
                          className="h-full rounded-full bg-[#34d399]"
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-[#94A8A0] shrink-0">
                        {formatCompactBRL(v.bruto)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Top 5 Maiores Remunerações */}
          <section className="glass-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <h2 className="font-heading text-sm font-bold text-[#F3F7F5]">
                Maiores Remunerações
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('servers')}
                className="text-xs font-semibold text-[#7ec195] hover:text-[#97d1ae]"
              >
                Ver todos →
              </button>
            </div>

            {topServidores.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A8A0]">
                Nenhum servidor encontrado.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-white/[0.06]">
                {topServidores.map((srv, idx) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => onSelectServidor(srv)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num text-[11px] font-bold text-[#7ec195] w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F3F7F5] truncate">
                          {srv.nome}
                        </p>
                        <p className="text-[11px] text-[#94A8A0] truncate">
                          {srv.cargo} · {srv.lotacao}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <strong className="block font-mono-num text-xs font-bold text-[#7ec195]">
                        {formatBRL(srv.remuneracaoBruta)}
                      </strong>
                      <span className="block font-mono-num text-[10px] text-[#94A8A0]">
                        Líq. {formatBRL(srv.remuneracaoLiquida)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* 4. PRINCIPAIS RUBRICAS / VERBAS DA FOLHA */}
      {hasAnyDetailedRubricas && topRubricas.length > 0 ? (
        <section className="glass-panel ra-reveal rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-white/[0.07]">
            <div>
              <h2 className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5]">
                Principais Rubricas e Verbas
              </h2>
              <p className="text-xs text-[#94A8A0] mt-0.5">
                Clique em uma rubrica para filtrar todos os servidores que a recebem
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('structure')}
              className="text-xs font-semibold text-[#7ec195] hover:text-[#97d1ae] self-start sm:self-auto"
            >
              Auditar rubricas →
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {topRubricas.map((rub) => {
              const isActive = filters.rubrica.includes(rub.descricao);
              return (
                <button
                  key={rub.descricao}
                  type="button"
                  onClick={() => handleToggleRubrica(rub.descricao)}
                  className={`text-left p-3.5 rounded-xl ra-card-interactive transition-all active:scale-[0.99] ${
                    isActive
                      ? 'glass-card-accent'
                      : 'glass-card hover:border-[#7ec195]/45'
                  }`}
                >
                  <p
                    className="text-xs font-semibold text-[#F3F7F5] line-clamp-1"
                    title={rub.descricao}
                  >
                    {rub.descricao}
                  </p>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <strong className="font-mono-num text-sm font-bold text-[#7ec195]">
                      {formatBRL(rub.valorTotal)}
                    </strong>
                    <span className="font-mono-num text-[11px] text-[#94A8A0]">
                      {formatInteger(rub.ocorrencias)} lanç.
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="glass-card ra-reveal rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#94A8A0]">
          <div className="flex items-center gap-2.5">
            <AppIcon name="list" size={16} primaryColor="#7ec195" />
            <span>
              <strong className="text-[#F3F7F5]">Base em formato consolidado:</strong>{' '}
              o CSV desta competência não traz abertura individual de rubricas (verbas detalhadas serão exibidas automaticamente quando importadas).
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('structure')}
            className="text-[#7ec195] hover:text-[#97d1ae] font-semibold whitespace-nowrap self-start sm:self-auto"
          >
            Explorar estrutura →
          </button>
        </section>
      )}
    </div>
  );
};
