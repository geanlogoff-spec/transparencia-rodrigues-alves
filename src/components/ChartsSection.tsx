import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePlatformTheme } from '../context/ThemeContext';
import { GlobalFilters, KpiSummary, ServidorConsolidado } from '../types/payroll';
import {
  aggregateByCargoOrNivel,
  aggregateByStructure,
  aggregateDistribution,
  aggregateRubricas,
} from '../utils/analytics';
import {
  formatBRL,
  formatCompactBRL,
  formatInteger,
  formatPercent,
} from '../utils/formatters';
import { AppIcon } from './AppIcon';

interface ChartsSectionProps {
  servidores: ServidorConsolidado[];
  kpi: KpiSummary;
  filters: GlobalFilters;
  onChangeFilters: (next: GlobalFilters) => void;
  compactMode?: boolean;
}

const DARK_CHART_PALETTE = [
  '#7ec195',
  '#34d399',
  '#97d1ae',
  '#10b981',
  '#b0e0c7',
  '#4A8E71',
  '#2F6F57',
];

const LIGHT_CHART_PALETTE = [
  '#ea580c',
  '#f97316',
  '#fb923c',
  '#c2410c',
  '#fdba74',
  '#9a3412',
  '#7c2d12',
];

export const ChartsSection: React.FC<ChartsSectionProps> = ({
  servidores,
  kpi,
  filters,
  onChangeFilters,
  compactMode = false,
}) => {
  const { isLight } = usePlatformTheme();
  const CHART_PALETTE = isLight ? LIGHT_CHART_PALETTE : DARK_CHART_PALETTE;
  const gridStroke = isLight ? 'rgba(24,20,17,0.08)' : 'rgba(255,255,255,0.06)';
  const axisTickPrimary = isLight ? '#181411' : '#F3F7F5';
  const axisTickMuted = isLight ? '#6B635C' : '#94A8A0';
  const primaryBarColor = isLight ? '#ea580c' : '#7ec195';
  const secondaryBarColor = isLight ? '#9a3412' : '#2F6F57';
  const accentLineColor = isLight ? '#c2410c' : '#b0e0c7';
  const pieStrokeColor = isLight ? '#FFFFFF' : '#0A0D0C';
  const [structureDimension, setStructureDimension] = useState<
    'orgao' | 'lotacao' | 'organograma'
  >('orgao');
  const [structureOrder, setStructureOrder] = useState<'desc' | 'asc'>('desc');
  const [structureLimit, setStructureLimit] = useState<number>(10);
  const [cargoOrNivel, setCargoOrNivel] = useState<'cargo' | 'nivelSalarial'>('cargo');
  const [rubricaFilterType, setRubricaFilterType] = useState<'all' | 'provento' | 'desconto'>(
    'all'
  );

  const structureData = useMemo(() => {
    const raw = aggregateByStructure(servidores, structureDimension);
    const sorted = [...raw].sort((a, b) =>
      structureOrder === 'desc' ? b.bruto - a.bruto : a.bruto - b.bruto
    );
    return sorted.slice(0, structureLimit);
  }, [servidores, structureDimension, structureOrder, structureLimit]);

  const maxStructureBruto = useMemo(() => {
    if (structureData.length === 0) return 1;
    return Math.max(...structureData.map((d) => d.bruto), 1);
  }, [structureData]);

  const vinculoData = useMemo(
    () => aggregateDistribution(servidores, 'vinculo'),
    [servidores]
  );
  const situacaoData = useMemo(
    () => aggregateDistribution(servidores, 'situacao'),
    [servidores]
  );

  const composicaoFolhaData = useMemo(
    () => [
      {
        name: 'Rem. Contratual',
        shortMobileName: 'Contratual',
        valor: kpi.totalContratual,
        fill: isLight ? '#fb923c' : '#97d1ae',
        descricao: 'Vencimentos contratuais base sem vantagens extras',
      },
      {
        name: 'Rem. Bruta',
        shortMobileName: 'Bruta',
        valor: kpi.totalBruto,
        fill: isLight ? '#ea580c' : '#7ec195',
        descricao: 'Total bruto incluindo gratificações e adicionais',
      },
      {
        name: 'Rem. Líquida',
        shortMobileName: 'Líquida',
        valor: kpi.totalLiquido,
        fill: isLight ? '#f97316' : '#34d399',
        descricao: 'Valor líquido creditado após retenções legais',
      },
      {
        name: 'Patronal (RGPS)',
        shortMobileName: 'Patronal',
        valor: kpi.totalPatronalRGPS,
        fill: isLight ? '#9a3412' : '#2F6F57',
        descricao: 'Contribuição previdenciária patronal do município',
      },
      {
        name: 'Empregado (RGPS)',
        shortMobileName: 'RGPS Serv.',
        valor: kpi.totalEmpregadoRGPS,
        fill: isLight ? '#c2410c' : '#4A8E71',
        descricao: 'Contribuição previdenciária retida dos servidores',
      },
      {
        name: 'RAT x FAT',
        shortMobileName: 'RAT×FAT',
        valor: kpi.totalRatFat,
        fill: isLight ? '#fdba74' : '#b0e0c7',
        descricao: 'Encargo de Riscos Ambientais do Trabalho',
      },
    ],
    [kpi, isLight]
  );

  const rubricasData = useMemo(() => {
    const all = aggregateRubricas(servidores);
    const filtered =
      rubricaFilterType === 'all'
        ? all
        : all.filter((r) => r.tipo === rubricaFilterType);
    return filtered.slice(0, 10);
  }, [servidores, rubricaFilterType]);

  const maxRubricaValor = useMemo(() => {
    if (rubricasData.length === 0) return 1;
    return Math.max(...rubricasData.map((r) => r.valorTotal), 1);
  }, [rubricasData]);

  const cargoNivelData = useMemo(() => {
    return aggregateByCargoOrNivel(servidores, cargoOrNivel).slice(0, 10);
  }, [servidores, cargoOrNivel]);

  const maxCargoMassa = useMemo(() => {
    if (cargoNivelData.length === 0) return 1;
    return Math.max(...cargoNivelData.map((c) => c.massaSalarialBruta), 1);
  }, [cargoNivelData]);

  const handleQuickFilterStructure = (value: string) => {
    const current = filters[structureDimension];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChangeFilters({ ...filters, [structureDimension]: next });
  };

  if (servidores.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-8 sm:p-10 text-center">
        <div className="flex justify-center mb-3">
          <AppIcon name="charts" size={22} withContainer containerSize="lg" />
        </div>
        <h3 className="text-base font-bold text-[#F3F7F5]">
          Nenhum servidor encontrado
        </h3>
        <p className="text-xs text-[#94A8A0] mt-1">
          Ajuste ou limpe os filtros acima para visualizar os gráficos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* GRÁFICO 1: Gasto Total por Órgão, Lotação e Organograma */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-3.5 sm:pb-4 mb-4 sm:mb-5 border-b border-white/[0.07]">
          <div className="flex items-start gap-3">
            <AppIcon
              name="building"
              size={18}
              withContainer
              containerVariant="subtle"
              containerSize="sm"
            />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
                01. Gasto por Estrutura
              </h2>
              <p className="text-xs text-[#94A8A0] mt-0.5">
                Bruto e líquido consolidados. Toque ou clique para filtrar.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
            <div className="flex items-center glass-input rounded-xl p-1">
              {(
                [
                  { id: 'orgao', label: 'Órgão' },
                  { id: 'lotacao', label: 'Lotação' },
                  { id: 'organograma', label: 'Organograma' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStructureDimension(tab.id)}
                  className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    structureDimension === tab.id
                      ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setStructureOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                }
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-medium glass-card hover:border-[#7ec195]/45 rounded-xl text-[#F3F7F5] transition-all whitespace-nowrap shrink-0"
              >
                {structureOrder === 'desc' ? '↓ Maior' : '↑ Menor'}
              </button>

              <select
                value={structureLimit}
                onChange={(e) => setStructureLimit(Number(e.target.value))}
                aria-label="Limite de itens exibidos"
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-medium glass-input rounded-xl text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
              >
                <option value={8} className="bg-[#0A0D0C]">Top 8</option>
                <option value={10} className="bg-[#0A0D0C]">Top 10</option>
                <option value={15} className="bg-[#0A0D0C]">Top 15</option>
                <option value={50} className="bg-[#0A0D0C]">Todos</option>
              </select>
            </div>
          </div>
        </div>

        {/* MODO MOBILE (< 768px): Rótulos completos acima das barras e altura adaptada */}
        <div className="md:hidden space-y-2.5">
          {structureData.map((item) => {
            const brutoPct = Math.min(
              100,
              Math.max(4, (item.bruto / maxStructureBruto) * 100)
            );
            const liqPct = Math.min(
              100,
              Math.max(3, (item.liquido / maxStructureBruto) * 100)
            );
            const isFiltered = filters[structureDimension].includes(item.name);

            return (
              <button
                key={item.name}
                type="button"
                onClick={() => handleQuickFilterStructure(item.name)}
                className={`w-full text-left p-3 rounded-xl transition-all ${
                  isFiltered
                    ? 'glass-card-accent'
                    : 'glass-card active:border-[#7ec195]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F3F7F5] leading-snug break-words">
                    {item.name}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#94A8A0] shrink-0">
                    {formatInteger(item.servidores)} serv. · {formatPercent(item.pctBruto)}
                  </span>
                </div>

                {/* Barras sobrepostas Bruto e Líquido */}
                <div className="mt-2 space-y-1.5">
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-0.5">
                      <span className="text-[#94A8A0]">Bruto</span>
                      <strong className="font-mono-num text-[#7ec195]">
                        {formatBRL(item.bruto)}
                      </strong>
                    </div>
                    <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#7ec195] rounded-full"
                        style={{ width: `${brutoPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-0.5">
                      <span className="text-[#94A8A0]">Líquido</span>
                      <strong className="font-mono-num text-[#34d399]">
                        {formatBRL(item.liquido)}
                      </strong>
                    </div>
                    <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#2F6F57] rounded-full"
                        style={{ width: `${liqPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* MODO DESKTOP (md:+): Recharts BarChart original intacto */}
        <div className="hidden md:block h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={structureData}
              layout="vertical"
              margin={{ top: 8, right: 28, left: 16, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(val) => formatCompactBRL(Number(val))}
                tick={{ fill: axisTickMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={215}
                tick={{ fill: axisTickPrimary, fontSize: 11, fontWeight: 500 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(126, 193, 149, 0.08)' }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const item = payload[0].payload;
                  return (
                    <div className="glass-panel border-[#7ec195]/50 text-[#F3F7F5] p-3.5 rounded-xl shadow-2xl text-xs space-y-1.5">
                      <p className="font-heading font-semibold text-[#7ec195]">{item.name}</p>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#94A8A0]">Servidores únicos:</span>
                        <span className="font-mono-num font-semibold">
                          {formatInteger(item.servidores)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#94A8A0]">Remuneração Bruta:</span>
                        <span className="font-mono-num font-semibold text-[#7ec195]">
                          {formatBRL(item.bruto)} ({formatPercent(item.pctBruto)})
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#94A8A0]">Remuneração Líquida:</span>
                        <span className="font-mono-num font-semibold text-[#34d399]">
                          {formatBRL(item.liquido)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-[#94A8A0]">Encargos Patronais:</span>
                        <span className="font-mono-num font-semibold">
                          {formatBRL(item.encargos)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 pt-1 border-t border-white/[0.08]">
                        <span className="text-[#94A8A0]">Média Bruta:</span>
                        <span className="font-mono-num font-semibold">
                          {formatBRL(item.mediaBruta)}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                formatter={(value) => (
                  <span className="text-[#F3F7F5] font-medium">{value}</span>
                )}
              />
              <Bar
                dataKey="bruto"
                name="Remuneração Bruta (R$)"
                fill={primaryBarColor}
                radius={[0, 6, 6, 0]}
                onClick={(data) => {
                  if (data && data.name) {
                    handleQuickFilterStructure(String(data.name));
                  }
                }}
                className="cursor-pointer"
              />
              <Bar
                dataKey="liquido"
                name="Remuneração Líquida (R$)"
                fill={secondaryBarColor}
                radius={[0, 6, 6, 0]}
                onClick={(data) => {
                  if (data && data.name) {
                    handleQuickFilterStructure(String(data.name));
                  }
                }}
                className="cursor-pointer"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* GRÁFICOS 2 & 3: Distribuição por Vínculo/Situação + Composição da Folha e Encargos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6">
        {/* 2. Distribuição por Vínculo Empregatício e Situação */}
        <section className="xl:col-span-7 glass-panel rounded-2xl p-4 sm:p-6">
          <div className="flex items-start gap-3 pb-3.5 sm:pb-4 mb-4 sm:mb-5 border-b border-white/[0.07]">
            <AppIcon
              name="users"
              size={18}
              withContainer
              containerVariant="subtle"
              containerSize="sm"
            />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
                02. Vínculo e Situação
              </h2>
              <p className="text-xs text-[#94A8A0] mt-0.5">
                Distribuição por regime jurídico e status funcional.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            <div>
              <h3 className="text-xs font-semibold text-[#94A8A0] mb-2">
                Por Vínculo
              </h3>
              <div className="h-44 sm:h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={vinculoData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                      stroke={pieStrokeColor}
                    >
                      {vinculoData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="glass-panel border-[#7ec195]/50 text-[#F3F7F5] p-3 rounded-xl shadow-2xl text-xs">
                            <p className="font-heading font-semibold text-[#7ec195]">{item.name}</p>
                            <p className="font-mono-num mt-1">
                              {formatInteger(item.count)} servidores (
                              {formatPercent(item.percentage)})
                            </p>
                            <p className="font-mono-num text-[#97d1ae]">
                              Bruto: {formatBRL(item.bruto)}
                            </p>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {vinculoData.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/[0.06] last:border-0 gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{
                          backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                        }}
                      />
                      <span className="truncate text-[#F3F7F5] font-medium">
                        {item.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-[#94A8A0] shrink-0">
                      {formatInteger(item.count)} · {formatPercent(item.percentage)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 md:pt-0 border-t md:border-t-0 border-white/[0.07]">
              <h3 className="text-xs font-semibold text-[#94A8A0] mb-2">
                Por Situação
              </h3>
              <div className="h-44 sm:h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={situacaoData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                      stroke={pieStrokeColor}
                    >
                      {situacaoData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_PALETTE[(idx + 1) % CHART_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="glass-panel border-[#7ec195]/50 text-[#F3F7F5] p-3 rounded-xl shadow-2xl text-xs">
                            <p className="font-heading font-semibold text-[#7ec195]">{item.name}</p>
                            <p className="font-mono-num mt-1">
                              {formatInteger(item.count)} servidores (
                              {formatPercent(item.percentage)})
                            </p>
                            <p className="font-mono-num text-[#97d1ae]">
                              Bruto: {formatBRL(item.bruto)}
                            </p>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {situacaoData.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/[0.06] last:border-0 gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{
                          backgroundColor:
                            CHART_PALETTE[(idx + 1) % CHART_PALETTE.length],
                        }}
                      />
                      <span className="truncate text-[#F3F7F5] font-medium">
                        {item.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-[#94A8A0] shrink-0">
                      {formatInteger(item.count)} · {formatPercent(item.percentage)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Composição da Folha e Encargos */}
        <section className="xl:col-span-5 glass-panel rounded-2xl p-4 sm:p-6">
          <div className="flex items-start gap-3 pb-3.5 sm:pb-4 mb-4 sm:mb-5 border-b border-white/[0.07]">
            <AppIcon
              name="shield-tax"
              size={18}
              withContainer
              containerVariant="subtle"
              containerSize="sm"
            />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
                03. Folha e Encargos
              </h2>
              <p className="text-xs text-[#94A8A0] mt-0.5">
                Contratual, bruto, líquido e encargos patronais.
              </p>
            </div>
          </div>

          {/* MODO MOBILE (< 768px): Barras com rótulo acima e valor exato sem cortes */}
          <div className="md:hidden space-y-2.5">
            {composicaoFolhaData.map((item) => {
              const maxComp = Math.max(kpi.totalBruto, 1);
              const widthPct = Math.min(100, Math.max(4, (item.valor / maxComp) * 100));
              return (
                <div
                  key={item.name}
                  className="p-2.5 rounded-xl glass-card"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[#F3F7F5]">{item.name}</span>
                    <strong className="font-mono-num text-[#7ec195]">
                      {formatBRL(item.valor)}
                    </strong>
                  </div>
                  <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${widthPct}%`, backgroundColor: item.fill }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* MODO DESKTOP (md:+): Recharts BarChart original intacto */}
          <div className="hidden md:block h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={composicaoFolhaData}
                margin={{ top: 8, right: 12, left: 8, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisTickPrimary, fontSize: 10, fontWeight: 500 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                />
                <YAxis
                  tickFormatter={(val) => formatCompactBRL(Number(val))}
                  tick={{ fill: axisTickMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(126, 193, 149, 0.08)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="glass-panel border-[#7ec195]/50 text-[#F3F7F5] p-3.5 rounded-xl shadow-2xl text-xs max-w-xs">
                        <p className="font-heading font-semibold text-[#7ec195]">{item.name}</p>
                        <p className="font-mono-num text-sm font-bold text-[#F3F7F5] mt-1">
                          {formatBRL(item.valor)}
                        </p>
                        <p className="text-[11px] text-[#94A8A0] mt-1">
                          {item.descricao}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                  {composicaoFolhaData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl glass-card-accent">
              <span className="text-[11px] text-[#94A8A0] block">
                Custo Total (Bruto + Patronal)
              </span>
              <p className="font-mono-num font-bold text-[#7ec195] text-sm mt-0.5">
                {formatBRL(kpi.totalBruto + kpi.totalEncargosPatronais)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl glass-card">
              <span className="text-[11px] text-[#94A8A0] block">
                Alíquota de Encargos
              </span>
              <p className="font-mono-num font-bold text-[#F3F7F5] text-sm mt-0.5">
                {formatPercent(
                  kpi.totalBruto > 0
                    ? (kpi.totalEncargosPatronais / kpi.totalBruto) * 100
                    : 0
                )}{' '}
                sobre o bruto
              </p>
            </div>
          </div>
        </section>
      </div>

      {!compactMode && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
          {/* GRÁFICO 4: Análise de Rubricas / Verbas */}
          <section className="glass-panel rounded-2xl p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 mb-4 sm:mb-5 border-b border-white/[0.07]">
              <div className="flex items-start gap-3">
                <AppIcon
                  name="list"
                  size={18}
                  withContainer
                  containerVariant="subtle"
                  containerSize="sm"
                />
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
                    04. Ranking de Rubricas
                  </h2>
                  <p className="text-xs text-[#94A8A0] mt-0.5">
                    Impacto financeiro das verbas consolidadas.
                  </p>
                </div>
              </div>

              <div className="flex items-center glass-input rounded-xl p-1 self-start sm:self-auto">
                {(
                  [
                    { id: 'all', label: 'Todas' },
                    { id: 'provento', label: 'Proventos' },
                    { id: 'desconto', label: 'Descontos' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRubricaFilterType(t.id)}
                    className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      rubricaFilterType === t.id
                        ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                        : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* MODO MOBILE (< 768px): Rótulos completos acima das barras */}
            <div className="md:hidden space-y-2.5">
              {rubricasData.map((item, idx) => {
                const widthPct = Math.min(
                  100,
                  Math.max(4, (item.valorTotal / maxRubricaValor) * 100)
                );
                return (
                  <div
                    key={item.descricao}
                    className="p-2.5 rounded-xl glass-card"
                  >
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F3F7F5] leading-snug break-words">
                        <span className="font-mono-num text-[#7ec195] mr-1">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        {item.descricao}
                      </span>
                      <strong className="font-mono-num text-[#7ec195] shrink-0">
                        {formatBRL(item.valorTotal)}
                      </strong>
                    </div>
                    <div className="mt-1.5 w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#7ec195] rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#94A8A0]">
                      <span>{formatInteger(item.ocorrencias)} ocorrências</span>
                      <span className="font-mono-num">
                        Média: {formatBRL(item.mediaValor)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* MODO DESKTOP (md:+): Recharts BarChart original intacto */}
            <div className="hidden md:block h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rubricasData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(val) => formatCompactBRL(Number(val))}
                    tick={{ fill: axisTickMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortDescricao"
                    width={195}
                    tick={{ fill: axisTickPrimary, fontSize: 11 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(126, 193, 149, 0.08)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="glass-panel border-[#7ec195]/50 text-[#F3F7F5] p-3.5 rounded-xl shadow-2xl text-xs space-y-1">
                          <p className="font-heading font-semibold text-[#7ec195]">{item.descricao}</p>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#94A8A0]">Valor Total:</span>
                            <span className="font-mono-num font-semibold text-[#7ec195]">
                              {formatBRL(item.valorTotal)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#94A8A0]">Ocorrências:</span>
                            <span className="font-mono-num font-semibold">
                              {formatInteger(item.ocorrencias)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#94A8A0]">Valor Médio:</span>
                            <span className="font-mono-num font-semibold">
                              {formatBRL(item.mediaValor)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="valorTotal"
                    name="Impacto Financeiro (R$)"
                    fill={primaryBarColor}
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* GRÁFICO 5: Top Cargos e Níveis Salariais */}
          <section className="glass-panel rounded-2xl p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 mb-4 sm:mb-5 border-b border-white/[0.07]">
              <div className="flex items-start gap-3">
                <AppIcon
                  name="scale-avg"
                  size={18}
                  withContainer
                  containerVariant="subtle"
                  containerSize="sm"
                />
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
                    05. Cargos e Níveis
                  </h2>
                  <p className="text-xs text-[#94A8A0] mt-0.5">
                    Massa salarial bruta e quantidade de servidores.
                  </p>
                </div>
              </div>

              <div className="flex items-center glass-input rounded-xl p-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setCargoOrNivel('cargo')}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    cargoOrNivel === 'cargo'
                      ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  Cargo
                </button>
                <button
                  type="button"
                  onClick={() => setCargoOrNivel('nivelSalarial')}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    cargoOrNivel === 'nivelSalarial'
                      ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  Nível Salarial
                </button>
              </div>
            </div>

            {/* MODO MOBILE (< 768px): Rótulos completos acima das barras com Qtd. Servidores e Média */}
            <div className="md:hidden space-y-2.5">
              {cargoNivelData.map((item) => {
                const widthPct = Math.min(
                  100,
                  Math.max(4, (item.massaSalarialBruta / maxCargoMassa) * 100)
                );
                return (
                  <div
                    key={item.name}
                    className="p-2.5 rounded-xl glass-card"
                  >
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F3F7F5] leading-snug break-words">
                        {item.name}
                      </span>
                      <strong className="font-mono-num text-[#7ec195] shrink-0">
                        {formatBRL(item.massaSalarialBruta)}
                      </strong>
                    </div>
                    <div className="mt-1.5 w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#7ec195] rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#94A8A0]">
                      <span>
                        <strong className="font-mono-num text-[#F3F7F5]">
                          {formatInteger(item.servidores)}
                        </strong>{' '}
                        {item.servidores === 1 ? 'servidor' : 'servidores'}
                      </span>
                      <span className="font-mono-num">
                        Média: {formatBRL(item.mediaSalarial)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* MODO DESKTOP (md:+): Recharts ComposedChart original intacto */}
            <div className="hidden md:block h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={cargoNivelData}
                  margin={{ top: 8, right: 16, left: 8, bottom: 32 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="shortName"
                    tick={{ fill: axisTickPrimary, fontSize: 10 }}
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={(val) => formatCompactBRL(Number(val))}
                    tick={{ fill: axisTickMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: accentLineColor, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="glass-panel border-[#7ec195]/50 text-[#F3F7F5] p-3.5 rounded-xl shadow-2xl text-xs space-y-1">
                          <p className="font-heading font-semibold text-[#7ec195]">{item.name}</p>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#94A8A0]">Massa Bruta:</span>
                            <span className="font-mono-num font-semibold text-[#7ec195]">
                              {formatBRL(item.massaSalarialBruta)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#94A8A0]">Servidores:</span>
                            <span className="font-mono-num font-semibold">
                              {formatInteger(item.servidores)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#94A8A0]">Média Bruta:</span>
                            <span className="font-mono-num font-semibold">
                              {formatBRL(item.mediaSalarial)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                    formatter={(value) => (
                      <span className="text-[#F3F7F5] font-medium">{value}</span>
                    )}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="massaSalarialBruta"
                    name="Massa Salarial Bruta (R$)"
                    fill={primaryBarColor}
                    radius={[6, 6, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="servidores"
                    name="Qtd. Servidores"
                    stroke={accentLineColor}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#b0e0c7' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
