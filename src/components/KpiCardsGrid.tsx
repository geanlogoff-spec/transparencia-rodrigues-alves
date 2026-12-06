import React, { useState } from 'react';
import { KpiSummary } from '../types/payroll';
import { formatBRL, formatCompactBRL, formatInteger, formatPercent } from '../utils/formatters';
import { AppIcon, MinimalisticIconName } from './AppIcon';

interface KpiCardsGridProps {
  kpi: KpiSummary;
}

interface KpiCardItem {
  id: string;
  title: string;
  shortTitle: string;
  primaryValue: string;
  mobileValue: string;
  subtitle: string;
  mobileSubtitle: string;
  icon: MinimalisticIconName;
  tooltipTitle?: string;
  tooltipLines?: Array<{ label: string; value: string }>;
}

export const KpiCardsGrid: React.FC<KpiCardsGridProps> = ({ kpi }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [expandedMobileId, setExpandedMobileId] = useState<string | null>(null);

  const cards: KpiCardItem[] = [
    {
      id: 'servidores',
      title: 'Servidores Únicos',
      shortTitle: 'Servidores',
      primaryValue: formatInteger(kpi.totalServidores),
      mobileValue: formatInteger(kpi.totalServidores),
      subtitle: `${formatInteger(kpi.ativosCount)} ativos · ${formatInteger(
        kpi.afastadosCount
      )} afastados · ${formatInteger(kpi.inativosCount)} desligados`,
      mobileSubtitle: `${formatInteger(kpi.ativosCount)} ativos · ${formatInteger(
        kpi.afastadosCount
      )} afast.`,
      icon: 'users',
      tooltipTitle: 'Consolidação por Matrícula + Entidade',
      tooltipLines: [
        { label: 'Ativos em exercício', value: formatInteger(kpi.ativosCount) },
        { label: 'Afastados / Licenciados', value: formatInteger(kpi.afastadosCount) },
        { label: 'Demitidos / Inativos', value: formatInteger(kpi.inativosCount) },
        { label: 'Rubricas analisadas', value: formatInteger(kpi.totalRubricasCount) },
      ],
    },
    {
      id: 'bruta',
      title: 'Remuneração Bruta',
      shortTitle: 'Rem. Bruta',
      primaryValue: formatBRL(kpi.totalBruto),
      mobileValue: formatBRL(kpi.totalBruto),
      subtitle: `${formatPercent(
        kpi.variacaoBrutoSobreContratualPct,
        true
      )} sobre contratual (${formatBRL(kpi.totalContratual)})`,
      mobileSubtitle: `${formatPercent(kpi.variacaoBrutoSobreContratualPct, true)} s/ base (${formatCompactBRL(kpi.totalContratual)})`,
      icon: 'money-gross',
      tooltipTitle: 'Bruta × Contratual',
      tooltipLines: [
        { label: 'Contratual base', value: formatBRL(kpi.totalContratual) },
        {
          label: 'Vantagens e adicionais',
          value: formatBRL(Math.max(0, kpi.totalBruto - kpi.totalContratual)),
        },
        { label: 'Total Bruto', value: formatBRL(kpi.totalBruto) },
      ],
    },
    {
      id: 'liquida',
      title: 'Remuneração Líquida',
      shortTitle: 'Rem. Líquida',
      primaryValue: formatBRL(kpi.totalLiquido),
      mobileValue: formatBRL(kpi.totalLiquido),
      subtitle: `${formatPercent(
        kpi.totalBruto > 0 ? (kpi.totalLiquido / kpi.totalBruto) * 100 : 0
      )} do bruto após retenções`,
      mobileSubtitle: `${formatPercent(
        kpi.totalBruto > 0 ? (kpi.totalLiquido / kpi.totalBruto) * 100 : 0
      )} líquido do bruto`,
      icon: 'money-net',
      tooltipTitle: 'Bruto × Líquido',
      tooltipLines: [
        { label: 'Remuneração Bruta', value: formatBRL(kpi.totalBruto) },
        { label: 'RGPS Empregado', value: formatBRL(kpi.totalEmpregadoRGPS) },
        { label: 'Total Líquido', value: formatBRL(kpi.totalLiquido) },
      ],
    },
    {
      id: 'encargos',
      title: 'Encargos Patronais',
      shortTitle: 'Encargos',
      primaryValue: formatBRL(kpi.totalEncargosPatronais),
      mobileValue: formatBRL(kpi.totalEncargosPatronais),
      subtitle: `RGPS: ${formatBRL(kpi.totalPatronalRGPS)} · RAT×FAT: ${formatBRL(
        kpi.totalRatFat
      )}`,
      mobileSubtitle: `RGPS: ${formatCompactBRL(kpi.totalPatronalRGPS)} · RAT: ${formatCompactBRL(
        kpi.totalRatFat
      )}`,
      icon: 'shield-tax',
      tooltipTitle: 'Encargos e Contribuições',
      tooltipLines: [
        { label: 'Patronal (RGPS)', value: formatBRL(kpi.totalPatronalRGPS) },
        { label: 'RAT × FAT', value: formatBRL(kpi.totalRatFat) },
        { label: 'Total Encargos', value: formatBRL(kpi.totalEncargosPatronais) },
        { label: 'Retenção RGPS', value: formatBRL(kpi.totalEmpregadoRGPS) },
      ],
    },
    {
      id: 'media',
      title: 'Média Salarial Bruta',
      shortTitle: 'Média Bruta',
      primaryValue: formatBRL(kpi.mediaBruta),
      mobileValue: formatBRL(kpi.mediaBruta),
      subtitle: `Mediana: ${formatBRL(kpi.medianaBruta)} · Líquida: ${formatBRL(
        kpi.mediaLiquida
      )}`,
      mobileSubtitle: `Mediana: ${formatBRL(kpi.medianaBruta)}`,
      icon: 'scale-avg',
      tooltipTitle: 'Estatística Salarial',
      tooltipLines: [
        { label: 'Média Bruta', value: formatBRL(kpi.mediaBruta) },
        { label: 'Mediana Bruta (50%)', value: formatBRL(kpi.medianaBruta) },
        { label: 'Média Líquida', value: formatBRL(kpi.mediaLiquida) },
      ],
    },
    {
      id: 'comissionados',
      title: 'Efetivos Comissionados',
      shortTitle: 'Comissionados',
      primaryValue: formatInteger(kpi.comissionadosCount),
      mobileValue: formatInteger(kpi.comissionadosCount),
      subtitle: `${formatPercent(
        kpi.comissionadosPct
      )} do quadro filtrado`,
      mobileSubtitle: `${formatPercent(kpi.comissionadosPct)} do quadro`,
      icon: 'badge-star',
      tooltipTitle: 'Efetivos Designados',
      tooltipLines: [
        { label: 'Comissionados (Sim)', value: formatInteger(kpi.comissionadosCount) },
        {
          label: 'Demais (Não)',
          value: formatInteger(Math.max(0, kpi.totalServidores - kpi.comissionadosCount)),
        },
        { label: 'Participação', value: formatPercent(kpi.comissionadosPct) },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-4 mb-5 md:mb-6">
      {cards.map((card, cardIdx) => {
        const isHovered = hoveredId === card.id;
        const isMobileExpanded = expandedMobileId === card.id;
        const isAnchorCard = card.id === 'bruta' || card.id === 'liquida';

        return (
          <article
            key={card.id}
            style={{ animationDelay: `${cardIdx * 40}ms` }}
            onMouseEnter={() => setHoveredId(card.id)}
            onMouseLeave={() => setHoveredId(null)}
            onClick={() =>
              setExpandedMobileId((prev) => (prev === card.id ? null : card.id))
            }
            className={`group relative rounded-2xl p-3 sm:p-3.5 md:p-5 ra-reveal ra-card-interactive cursor-pointer md:cursor-default ${
              isHovered ? 'z-30 ' : ''
            }${
              isMobileExpanded
                ? 'glass-card-accent col-span-2 md:col-span-1'
                : isAnchorCard
                  ? 'glass-panel border-[#7ec195]/30 hover:border-[#7ec195]/55'
                  : 'glass-panel hover:border-[#7ec195]/45'
            }`}
          >
            <div className="flex items-start justify-between gap-1.5 md:gap-4">
              <div className="min-w-0">
                <h3 className="hidden md:block text-xs font-semibold text-[#94A8A0]">
                  {card.title}
                </h3>
                <h3 className="md:hidden text-[11px] font-semibold text-[#94A8A0] leading-tight truncate">
                  {card.shortTitle}
                </h3>
                <p className="hidden md:block mt-2 text-2xl font-bold text-[#F3F7F5] font-mono-num tracking-tight">
                  {card.primaryValue}
                </p>
                <p className="md:hidden mt-1.5 text-[13px] sm:text-base font-bold text-[#F3F7F5] font-mono-num tracking-tight whitespace-nowrap">
                  {card.mobileValue}
                </p>
              </div>
              <div className="shrink-0">
                <div className="hidden md:block">
                  <AppIcon
                    name={card.icon}
                    size={21}
                    isHovered={isHovered}
                    withContainer
                    containerVariant={isHovered ? 'active' : 'subtle'}
                    containerSize="md"
                  />
                </div>
                <div className="md:hidden">
                  <AppIcon
                    name={card.icon}
                    size={16}
                    isHovered={isMobileExpanded}
                    withContainer
                    containerVariant={isMobileExpanded ? 'active' : 'subtle'}
                    containerSize="sm"
                  />
                </div>
              </div>
            </div>

            <p className="hidden md:block mt-3 pt-3 border-t border-white/[0.07] text-xs text-[#94A8A0] leading-relaxed">
              {card.subtitle}
            </p>
            <p className="md:hidden mt-2 pt-2 border-t border-white/[0.07] text-[10px] text-[#94A8A0] leading-snug">
              {card.mobileSubtitle}
            </p>

            {/* Detalhamento expansível ao tocar no card (Exclusivo Mobile) */}
            {isMobileExpanded && card.tooltipLines && (
              <div className="md:hidden mt-2.5 pt-2.5 border-t border-white/[0.08] glass-card rounded-xl p-2.5 space-y-1">
                <p className="font-heading text-[11px] font-bold text-[#7ec195] mb-1">
                  {card.tooltipTitle}
                </p>
                {card.tooltipLines.map((line) => (
                  <div
                    key={line.label}
                    className="flex items-center justify-between text-[11px] gap-2"
                  >
                    <span className="text-[#94A8A0]">{line.label}</span>
                    <span className="font-mono-num font-semibold text-[#F3F7F5]">
                      {line.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Tooltip executivo no hover (Desktop) */}
            {isHovered && card.tooltipLines && (
              <div
                role="tooltip"
                className="hidden md:block absolute left-4 right-4 top-full mt-1.5 glass-popover ra-popover-enter text-[#F3F7F5] rounded-xl p-3.5 z-40 pointer-events-none"
              >
                <p className="font-heading text-[11px] font-bold text-[#7ec195] mb-2">
                  {card.tooltipTitle}
                </p>
                <div className="space-y-1">
                  {card.tooltipLines.map((line) => (
                    <div
                      key={line.label}
                      className="flex items-center justify-between text-xs gap-2"
                    >
                      <span className="text-[#94A8A0]">{line.label}</span>
                      <span className="font-mono-num font-semibold text-[#F3F7F5]">
                        {line.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};
