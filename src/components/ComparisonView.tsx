import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePlatformTheme } from '../context/ThemeContext';
import { PayrollDataset, ServidorConsolidado } from '../types/payroll';
import { aggregateByStructure, calculateKpiSummary } from '../utils/analytics';
import {
  formatBRL,
  formatCompactBRL,
  formatInteger,
  formatPercent,
} from '../utils/formatters';
import { AppIcon } from './AppIcon';

interface ComparisonViewProps {
  datasets: PayrollDataset[];
  onEnsureDatasetLoaded?: (id: string) => void;
  onGoToImport: () => void;
  onSelectServidor: (srv: ServidorConsolidado) => void;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  datasets,
  onEnsureDatasetLoaded,
  onGoToImport,
  onSelectServidor,
}) => {
  const { isLight } = usePlatformTheme();
  const [datasetAId, setDatasetAId] = useState<string>(
    datasets[1]?.id || datasets[0]?.id || ''
  );
  const [datasetBId, setDatasetBId] = useState<string>(datasets[0]?.id || '');

  const datasetA =
    datasets.find((d) => d.id === datasetAId) || datasets[1] || datasets[0];
  const datasetB = datasets.find((d) => d.id === datasetBId) || datasets[0];

  useEffect(() => {
    if (!onEnsureDatasetLoaded) return;
    if (datasetA && datasetA.servidoresLoaded === false) {
      onEnsureDatasetLoaded(datasetA.id);
    }
    if (datasetB && datasetB.servidoresLoaded === false) {
      onEnsureDatasetLoaded(datasetB.id);
    }
  }, [datasetA, datasetB, onEnsureDatasetLoaded]);

  const kpiA = useMemo(
    () => calculateKpiSummary(datasetA ? datasetA.servidores : []),
    [datasetA]
  );
  const kpiB = useMemo(
    () => calculateKpiSummary(datasetB ? datasetB.servidores : []),
    [datasetB]
  );

  const orgaoComparisonData = useMemo(() => {
    if (!datasetA || !datasetB) return [];
    const orgA = aggregateByStructure(datasetA.servidores, 'orgao');
    const orgB = aggregateByStructure(datasetB.servidores, 'orgao');
    const allNames = new Set<string>([
      ...orgA.map((o) => o.name),
      ...orgB.map((o) => o.name),
    ]);

    return Array.from(allNames)
      .map((name) => {
        const itemA = orgA.find((o) => o.name === name);
        const itemB = orgB.find((o) => o.name === name);
        const brutoA = itemA ? itemA.bruto : 0;
        const brutoB = itemB ? itemB.bruto : 0;
        return {
          name,
          shortName: name.length > 28 ? `${name.slice(0, 26)}…` : name,
          brutoA,
          brutoB,
          diff: brutoB - brutoA,
        };
      })
      .sort((a, b) => Math.max(b.brutoA, b.brutoB) - Math.max(a.brutoA, a.brutoB));
  }, [datasetA, datasetB]);

  const maxOrgaoValue = useMemo(() => {
    if (orgaoComparisonData.length === 0) return 1;
    return Math.max(
      ...orgaoComparisonData.map((o) => Math.max(o.brutoA, o.brutoB)),
      1
    );
  }, [orgaoComparisonData]);

  const personnelChanges = useMemo(() => {
    if (!datasetA || !datasetB) {
      return { admitidos: [], desligados: [], variacoes: [] };
    }
    const mapA = new Map<string, ServidorConsolidado>();
    datasetA.servidores.forEach((s) => mapA.set(s.id, s));

    const mapB = new Map<string, ServidorConsolidado>();
    datasetB.servidores.forEach((s) => mapB.set(s.id, s));

    const admitidos: ServidorConsolidado[] = [];
    const desligados: ServidorConsolidado[] = [];
    const variacoes: Array<{
      servidor: ServidorConsolidado;
      brutoAnterior: number;
      brutoAtual: number;
      delta: number;
      deltaPct: number;
    }> = [];

    mapB.forEach((srvB, id) => {
      const srvA = mapA.get(id);
      if (!srvA) {
        admitidos.push(srvB);
      } else {
        const delta = srvB.remuneracaoBruta - srvA.remuneracaoBruta;
        if (Math.abs(delta) >= 1) {
          variacoes.push({
            servidor: srvB,
            brutoAnterior: srvA.remuneracaoBruta,
            brutoAtual: srvB.remuneracaoBruta,
            delta,
            deltaPct:
              srvA.remuneracaoBruta > 0
                ? (delta / srvA.remuneracaoBruta) * 100
                : 0,
          });
        }
      }
    });

    mapA.forEach((srvA, id) => {
      if (!mapB.has(id)) {
        desligados.push(srvA);
      }
    });

    variacoes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

    return { admitidos, desligados, variacoes };
  }, [datasetA, datasetB]);

  if (datasets.length < 2) {
    return (
      <section className="glass-panel rounded-2xl p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <AppIcon
          name="compare"
          size={26}
          withContainer
          containerVariant="active"
          containerSize="lg"
        />
        <h2 className="text-lg sm:text-xl font-bold text-[#F3F7F5] mt-4">
          Importe um segundo CSV para comparar
        </h2>
        <p className="text-xs text-[#94A8A0] mt-2 leading-relaxed">
          Você possui <strong className="font-mono-num text-[#7ec195]">{datasets.length}</strong> arquivo carregado. Adicione outra competência mensal para analisar variações salariais e gastos por Órgão.
        </p>
        <button
          type="button"
          onClick={onGoToImport}
          className="mt-5 min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-colors"
        >
          <AppIcon
            name="upload"
            size={16}
            primaryColor="#06110D"
            accentColor="#122620"
          />
          <span>Importar CSV</span>
        </button>
      </section>
    );
  }

  const comparisonMetrics = [
    {
      label: 'Servidores Únicos',
      valA: formatInteger(kpiA.totalServidores),
      valB: formatInteger(kpiB.totalServidores),
      deltaStr: `${
        kpiB.totalServidores - kpiA.totalServidores >= 0 ? '+' : ''
      }${formatInteger(kpiB.totalServidores - kpiA.totalServidores)}`,
      pct:
        kpiA.totalServidores > 0
          ? ((kpiB.totalServidores - kpiA.totalServidores) /
              kpiA.totalServidores) *
            100
          : 0,
    },
    {
      label: 'Remuneração Bruta',
      valA: formatBRL(kpiA.totalBruto),
      valB: formatBRL(kpiB.totalBruto),
      deltaStr: formatBRL(kpiB.totalBruto - kpiA.totalBruto),
      pct:
        kpiA.totalBruto > 0
          ? ((kpiB.totalBruto - kpiA.totalBruto) / kpiA.totalBruto) * 100
          : 0,
    },
    {
      label: 'Remuneração Líquida',
      valA: formatBRL(kpiA.totalLiquido),
      valB: formatBRL(kpiB.totalLiquido),
      deltaStr: formatBRL(kpiB.totalLiquido - kpiA.totalLiquido),
      pct:
        kpiA.totalLiquido > 0
          ? ((kpiB.totalLiquido - kpiA.totalLiquido) / kpiA.totalLiquido) * 100
          : 0,
    },
    {
      label: 'Encargos Patronais',
      valA: formatBRL(kpiA.totalEncargosPatronais),
      valB: formatBRL(kpiB.totalEncargosPatronais),
      deltaStr: formatBRL(
        kpiB.totalEncargosPatronais - kpiA.totalEncargosPatronais
      ),
      pct:
        kpiA.totalEncargosPatronais > 0
          ? ((kpiB.totalEncargosPatronais - kpiA.totalEncargosPatronais) /
              kpiA.totalEncargosPatronais) *
            100
          : 0,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Seletor Competência Base (A) vs Competência Comparada (B) */}
      <section className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div className="flex items-start gap-3">
          <AppIcon
            name="compare"
            size={18}
            withContainer
            containerVariant="subtle"
            containerSize="sm"
          />
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
              Comparativo de Competências
            </h2>
            <p className="text-xs text-[#94A8A0] mt-0.5">
              Cruzamento por Matrícula + Entidade entre dois arquivos CSV.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#94A8A0] mb-1">
              Competência Base (A)
            </label>
            <select
              value={datasetA.id}
              onChange={(e) => setDatasetAId(e.target.value)}
              className="w-full sm:w-auto min-h-[40px] px-3 py-2 text-xs font-semibold glass-input rounded-xl text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                  {ds.label} ({ds.servidores.length} serv.)
                </option>
              ))}
            </select>
          </div>

          <span className="hidden sm:inline text-sm font-bold text-[#94A8A0] pt-4">
            vs.
          </span>

          <div>
            <label className="block text-[11px] font-medium text-[#7ec195] mb-1">
              Competência Atual (B)
            </label>
            <select
              value={datasetB.id}
              onChange={(e) => setDatasetBId(e.target.value)}
              className="w-full sm:w-auto min-h-[40px] px-3 py-2 text-xs font-semibold glass-card-accent rounded-xl text-[#F3F7F5] focus:outline-none"
            >
              {datasets.map((ds) => (
                <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                  {ds.label} ({ds.servidores.length} serv.)
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Cards de Variação Lado a Lado (2x2 no Mobile, 4 colunas no Desktop) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
        {comparisonMetrics.map((m) => (
          <article
            key={m.label}
            className="glass-panel rounded-2xl p-3.5 sm:p-5"
          >
            <h3 className="text-[11px] sm:text-xs font-semibold text-[#94A8A0] leading-tight">
              {m.label}
            </h3>
            <div className="mt-1.5 sm:mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
              <span className="text-sm sm:text-lg font-bold font-mono-num text-[#F3F7F5]">
                {m.valB}
              </span>
              <span className="text-[11px] sm:text-xs font-mono-num font-semibold text-[#7ec195]">
                {formatPercent(m.pct, true)}
              </span>
            </div>
            <div className="mt-2 sm:mt-3 pt-2 sm:pt-2.5 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 text-[10px] sm:text-xs text-[#94A8A0]">
              <span>
                Base: <span className="font-mono-num">{m.valA}</span>
              </span>
              <span className="font-mono-num font-medium text-[#F3F7F5]">
                Δ {m.deltaStr}
              </span>
            </div>
          </article>
        ))}
      </div>

      {/* Gráfico Comparativo por Órgão */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <div className="flex items-start gap-3 pb-3.5 sm:pb-4 mb-4 sm:mb-5 border-b border-white/[0.07]">
          <AppIcon
            name="charts"
            size={18}
            withContainer
            containerVariant="subtle"
            containerSize="sm"
          />
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#F3F7F5]">
              Gasto Bruto por Órgão ({datasetA.label} × {datasetB.label})
            </h3>
            <p className="text-xs text-[#94A8A0] mt-0.5">
              Comparativo direto da massa salarial bruta por secretaria.
            </p>
          </div>
        </div>

        {/* MODO MOBILE (< 768px): Rótulos completos acima das barras comparativas */}
        <div className="md:hidden space-y-2.5">
          {orgaoComparisonData.map((org) => {
            const pctA = Math.min(100, Math.max(4, (org.brutoA / maxOrgaoValue) * 100));
            const pctB = Math.min(100, Math.max(4, (org.brutoB / maxOrgaoValue) * 100));
            return (
              <div
                key={org.name}
                className="p-3 rounded-xl glass-card space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F3F7F5] leading-snug">
                    {org.name}
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold text-[#7ec195] shrink-0">
                    Δ {formatBRL(org.diff)}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#94A8A0] mb-0.5">
                    <span>Base ({datasetA.label})</span>
                    <span className="font-mono-num">{formatBRL(org.brutoA)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2F6F57] rounded-full"
                      style={{ width: `${pctA}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#7ec195] mb-0.5">
                    <span>Atual ({datasetB.label})</span>
                    <strong className="font-mono-num">{formatBRL(org.brutoB)}</strong>
                  </div>
                  <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#7ec195] rounded-full"
                      style={{ width: `${pctB}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* MODO DESKTOP (md:+): Recharts BarChart original intacto */}
        <div className="hidden md:block h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={orgaoComparisonData}
              layout="vertical"
              margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isLight ? 'rgba(24,20,17,0.08)' : 'rgba(255,255,255,0.06)'}
                horizontal={false}
              />
              <XAxis
                type="number"
                tickFormatter={(v) => formatCompactBRL(Number(v))}
                tick={{
                  fill: isLight ? '#6B635C' : '#94A8A0',
                  fontSize: 11,
                  fontFamily: 'JetBrains Mono',
                }}
                axisLine={{
                  stroke: isLight ? 'rgba(24,20,17,0.12)' : 'rgba(255,255,255,0.08)',
                }}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={210}
                tick={{ fill: isLight ? '#181411' : '#F3F7F5', fontSize: 11 }}
                axisLine={{
                  stroke: isLight ? 'rgba(24,20,17,0.12)' : 'rgba(255,255,255,0.08)',
                }}
              />
              <Tooltip
                cursor={{
                  fill: isLight
                    ? 'rgba(234, 88, 12, 0.08)'
                    : 'rgba(126, 193, 149, 0.08)',
                }}
                contentStyle={{
                  backgroundColor: isLight
                    ? '#FFFFFF'
                    : 'rgba(11, 17, 15, 0.92)',
                  backdropFilter: 'blur(14px)',
                  borderColor: isLight
                    ? 'rgba(234, 88, 12, 0.35)'
                    : 'rgba(126, 193, 149, 0.45)',
                  borderRadius: '12px',
                  color: isLight ? '#181411' : '#F3F7F5',
                }}
                formatter={(value: unknown) => formatBRL(Number(value))}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px' }}
                formatter={(value) => (
                  <span className="text-[#F3F7F5] font-medium">{value}</span>
                )}
              />
              <Bar
                dataKey="brutoA"
                name={`Base: ${datasetA.label}`}
                fill={isLight ? '#fdba74' : '#2F6F57'}
                radius={[0, 4, 4, 0]}
              />
              <Bar
                dataKey="brutoB"
                name={`Atual: ${datasetB.label}`}
                fill={isLight ? '#ea580c' : '#7ec195'}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Movimentação e Variações Individuais */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 sm:pb-4 mb-3.5 sm:mb-4 border-b border-white/[0.07]">
          <div className="flex items-start gap-3">
            <AppIcon
              name="scale-avg"
              size={18}
              withContainer
              containerVariant="subtle"
              containerSize="sm"
            />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#F3F7F5]">
                Variações Salariais e Movimentação
              </h3>
              <p className="text-xs text-[#94A8A0]">
                Novos em B:{' '}
                <strong className="font-mono-num text-[#7ec195]">
                  {personnelChanges.admitidos.length}
                </strong>{' '}
                · Ausentes em B:{' '}
                <strong className="font-mono-num text-[#F3F7F5]">
                  {personnelChanges.desligados.length}
                </strong>{' '}
                · Alterações:{' '}
                <strong className="font-mono-num text-[#7ec195]">
                  {personnelChanges.variacoes.length}
                </strong>
              </p>
            </div>
          </div>
        </div>

        {/* MODO MOBILE (< 768px): Cartões de Variação Individual */}
        <div className="md:hidden space-y-2.5">
          {personnelChanges.variacoes.slice(0, 15).map((item) => (
            <div
              key={item.servidor.id}
              onClick={() => onSelectServidor(item.servidor)}
              className="p-3 rounded-xl glass-card active:border-[#7ec195] cursor-pointer space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono-num text-[10px] font-bold text-[#7ec195] block">
                    Mat. {item.servidor.matricula}
                  </span>
                  <h4 className="text-xs font-bold text-[#F3F7F5] leading-snug">
                    {item.servidor.nome}
                  </h4>
                  <p className="text-[11px] text-[#94A8A0] truncate">
                    {item.servidor.cargo} · {item.servidor.orgao}
                  </p>
                </div>
                <span className="font-mono-num text-xs font-bold text-[#7ec195] shrink-0">
                  {formatPercent(item.deltaPct, true)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-white/[0.07] text-[11px]">
                <div>
                  <span className="text-[10px] text-[#94A8A0] block">Base (A)</span>
                  <strong className="font-mono-num text-[#F3F7F5] block truncate">
                    {formatBRL(item.brutoAnterior)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#7ec195] block">Atual (B)</span>
                  <strong className="font-mono-num text-[#F3F7F5] block truncate">
                    {formatBRL(item.brutoAtual)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#7ec195] block">Diferença</span>
                  <strong className="font-mono-num text-[#7ec195] block truncate">
                    {formatBRL(item.delta)}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* MODO DESKTOP (md:+): Tabela completa */}
        <div className="hidden md:block overflow-x-auto glass-card rounded-2xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-white/[0.03] border-b border-white/[0.08] text-[#94A8A0]">
                <th className="py-2.5 px-3 font-semibold">Matrícula</th>
                <th className="py-2.5 px-3 font-semibold">Servidor</th>
                <th className="py-2.5 px-3 font-semibold">Órgão / Cargo</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Bruto Base (A)
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Bruto Atual (B)
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Diferença (R$ / %)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {personnelChanges.variacoes.slice(0, 15).map((item) => (
                <tr
                  key={item.servidor.id}
                  onClick={() => onSelectServidor(item.servidor)}
                  className="hover:bg-[#7ec195]/[0.07] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-3 font-mono-num font-semibold text-[#7ec195]">
                    {item.servidor.matricula}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#F3F7F5]">
                    {item.servidor.nome}
                  </td>
                  <td className="py-2.5 px-3 text-[#94A8A0]">
                    {item.servidor.cargo} · {item.servidor.orgao}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#94A8A0]">
                    {formatBRL(item.brutoAnterior)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#F3F7F5]">
                    {formatBRL(item.brutoAtual)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#7ec195]">
                    {formatBRL(item.delta)} ({formatPercent(item.deltaPct, true)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
