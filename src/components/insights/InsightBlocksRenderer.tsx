import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePlatformTheme } from '../../context/ThemeContext';
import {
  CalloutBlock,
  ChartBlock,
  ComparisonTableBlock,
  EditorialInsight,
  FlashcardsBlock,
  InsightBlock,
  InsightCoverStyle,
  KpiGridBlock,
} from '../../types/insights';
import {
  formatBRL,
  formatCompactBRL,
  formatInteger,
  formatPercent,
} from '../../utils/formatters';
import { AppIcon } from '../AppIcon';

function formatChartValue(
  value: number,
  unit: ChartBlock['unit'],
  compact = false
): string {
  if (unit === 'brl') {
    return compact ? formatCompactBRL(value) : formatBRL(value);
  }
  if (unit === 'percent') {
    return formatPercent(value);
  }
  return formatInteger(value);
}

function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getCoverPalette(
  style: InsightCoverStyle,
  isLight: boolean
): {
  bg: string;
  accent: string;
  accentSoft: string;
  glow: string;
} {
  if (style === 'amber') {
    return {
      bg: 'linear-gradient(135deg, #2A1608 0%, #4A2109 52%, #1C0F06 100%)',
      accent: '#FDBA74',
      accentSoft: 'rgba(251, 146, 60, 0.22)',
      glow: 'rgba(249, 115, 22, 0.35)',
    };
  }
  if (style === 'slate') {
    return {
      bg: 'linear-gradient(135deg, #0D141C 0%, #172536 52%, #090E14 100%)',
      accent: '#93C5FD',
      accentSoft: 'rgba(147, 197, 253, 0.18)',
      glow: 'rgba(59, 130, 246, 0.28)',
    };
  }
  if (isLight && style === 'emerald') {
    return {
      bg: 'linear-gradient(135deg, #1E130B 0%, #3B1F0E 55%, #160D08 100%)',
      accent: '#FDBA74',
      accentSoft: 'rgba(234, 88, 12, 0.24)',
      glow: 'rgba(234, 88, 12, 0.32)',
    };
  }
  return {
    bg: 'linear-gradient(135deg, #071A13 0%, #0E3326 52%, #05110C 100%)',
    accent: '#7EC195',
    accentSoft: 'rgba(126, 193, 149, 0.2)',
    glow: 'rgba(126, 193, 149, 0.3)',
  };
}

export const EditorialCoverCard: React.FC<{
  insight: Pick<
    EditorialInsight,
    | 'title'
    | 'subtitle'
    | 'coverStyle'
    | 'coverKicker'
    | 'coverStatValue'
    | 'coverStatLabel'
    | 'coverImageUrl'
    | 'competenciaLabel'
    | 'slug'
  >;
  compact?: boolean;
  flush?: boolean;
  headingLevel?: 'h1' | 'h2' | 'h3';
  onExportPdf?: () => void;
  isExportingPdf?: boolean;
}> = ({
  insight,
  compact = false,
  flush = false,
  headingLevel,
  onExportPdf,
  isExportingPdf = false,
}) => {
  const { isLight } = usePlatformTheme();
  const palette = getCoverPalette(insight.coverStyle, isLight);
  const hasImage = isSafeImageUrl(insight.coverImageUrl);
  const HeadingTag = headingLevel || (compact ? 'h3' : 'h2');

  const baseContainerStyle: React.CSSProperties = {
    background: palette.bg,
    color: '#F8FAFC',
    border: flush ? 'none' : '1px solid rgba(255, 255, 255, 0.14)',
  };

  if (compact) {
    return (
      <div
        className={`relative overflow-hidden ${flush ? '' : 'rounded-2xl'} p-5 flex flex-col justify-between gap-4 min-h-[228px]`}
        style={baseContainerStyle}
      >
        {hasImage && insight.coverImageUrl && (
          <>
            <img
              src={insight.coverImageUrl}
              alt={insight.title}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover opacity-38"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(155deg, rgba(6,12,10,0.88) 0%, rgba(6,12,10,0.72) 55%, rgba(6,12,10,0.92) 100%)',
              }}
            />
          </>
        )}

        {!hasImage && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-14 w-52 h-52 rounded-full blur-3xl opacity-65"
            style={{ background: palette.glow }}
          />
        )}

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider leading-snug max-w-full"
              style={{
                backgroundColor: palette.accentSoft,
                color: palette.accent,
              }}
            >
              {insight.coverKicker || 'Boletim Estatístico'}
            </span>
            {insight.competenciaLabel && (
              <span
                className="font-mono-num text-[11px] px-2 py-0.5 rounded-md whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.11)',
                  color: 'rgba(248,250,252,0.92)',
                }}
              >
                {insight.competenciaLabel}
              </span>
            )}
          </div>

          <HeadingTag
            className="font-heading text-lg sm:text-[19px] font-extrabold leading-snug line-clamp-3"
            style={{ color: '#FFFFFF' }}
          >
            {insight.title}
          </HeadingTag>
        </div>

        {insight.coverStatValue && (
          <div
            className="relative z-10 w-full rounded-xl px-3.5 py-2.5 backdrop-blur-sm flex items-center justify-between gap-3"
            style={{
              backgroundColor: 'rgba(255,255,255,0.09)',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            <p
              className="font-mono-num text-lg sm:text-xl font-extrabold leading-none whitespace-nowrap shrink-0"
              style={{ color: palette.accent }}
            >
              {insight.coverStatValue}
            </p>
            {insight.coverStatLabel && (
              <p
                className="text-[11px] leading-snug text-right line-clamp-2 min-w-0"
                style={{ color: 'rgba(241,245,249,0.88)' }}
              >
                {insight.coverStatLabel}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${flush ? '' : 'rounded-2xl'} p-5 sm:p-8`}
      style={baseContainerStyle}
    >
      {hasImage && insight.coverImageUrl && (
        <>
          <img
            src={insight.coverImageUrl}
            alt={insight.title}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(6,12,10,0.88) 0%, rgba(6,12,10,0.68) 55%, rgba(6,12,10,0.88) 100%)',
            }}
          />
        </>
      )}

      {!hasImage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full blur-3xl opacity-70"
          style={{ background: palette.glow }}
        />
      )}

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 lg:gap-8">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider leading-snug"
              style={{
                backgroundColor: palette.accentSoft,
                color: palette.accent,
              }}
            >
              {insight.coverKicker || 'Boletim Estatístico'}
            </span>
            {insight.competenciaLabel && (
              <span
                className="font-mono-num text-[11px] px-2.5 py-1 rounded-md whitespace-nowrap"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.11)',
                  color: 'rgba(248,250,252,0.92)',
                }}
              >
                {insight.competenciaLabel}
              </span>
            )}
          </div>

          <HeadingTag
            className="font-heading text-2xl sm:text-3xl font-extrabold leading-tight"
            style={{ color: '#FFFFFF' }}
          >
            {insight.title}
          </HeadingTag>

          {insight.subtitle && (
            <p
              className="text-sm sm:text-base leading-relaxed max-w-2xl"
              style={{ color: 'rgba(241,245,249,0.88)' }}
            >
              {insight.subtitle}
            </p>
          )}
        </div>

        {(insight.coverStatValue || onExportPdf) && (
          <div className="flex flex-col items-stretch lg:items-end gap-2.5 shrink-0 lg:min-w-[205px] lg:max-w-[270px]">
            {insight.coverStatValue && (
              <div
                className="rounded-xl px-4 py-3.5 backdrop-blur-sm w-full"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.09)',
                  border: '1px solid rgba(255,255,255,0.18)',
                }}
              >
                <p
                  className="font-mono-num text-xl sm:text-2xl font-extrabold leading-none"
                  style={{ color: palette.accent }}
                >
                  {insight.coverStatValue}
                </p>
                {insight.coverStatLabel && (
                  <p
                    className="text-[11px] mt-1.5 leading-snug"
                    style={{ color: 'rgba(241,245,249,0.88)' }}
                  >
                    {insight.coverStatLabel}
                  </p>
                )}
              </div>
            )}

            {onExportPdf && (
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onExportPdf}
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundColor: palette.accent,
                  color: '#111111',
                }}
              >
                <AppIcon
                  name="pdf"
                  size={15}
                  primaryColor="#111111"
                  accentColor="#111111"
                />
                <span>
                  {isExportingPdf ? 'Gerando PDF...' : 'Salvar em PDF'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const KpiGridRenderer: React.FC<{ block: KpiGridBlock }> = ({ block }) => {
  if (!block.items || block.items.length === 0) return null;

  const gridColsClass =
    block.items.length === 1
      ? 'grid-cols-1 max-w-sm'
      : block.items.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : block.items.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section className="space-y-3">
      {block.title && (
        <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
          {block.title}
        </h3>
      )}
      <div className={`grid ${gridColsClass} gap-3`}>
        {block.items.map((item, idx) => (
          <div
            key={`${item.label}-${idx}`}
            className="glass-card rounded-2xl p-4 border border-white/[0.08] flex flex-col justify-between gap-1.5"
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A8A0]">
              {item.label}
            </span>
            <span className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#7ec195] break-words">
              {item.value}
            </span>
            {item.helper && (
              <span className="text-xs text-[#94A8A0] leading-snug">
                {item.helper}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

const FlashcardsDeckRenderer: React.FC<{ block: FlashcardsBlock }> = ({
  block,
}) => {
  const { isLight } = usePlatformTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showAllList, setShowAllList] = useState(false);

  const cards = block.cards || [];
  if (cards.length === 0) return null;

  const safeIndex = Math.min(activeIndex, cards.length - 1);
  const currentCard = cards[safeIndex];

  const goTo = (nextIdx: number) => {
    setActiveIndex(nextIdx);
    setIsFlipped(false);
  };

  const cardSurfaceStyle: React.CSSProperties = isLight
    ? {
        background: isFlipped ? '#FFF7ED' : '#FFFFFF',
        borderColor: isFlipped
          ? 'rgba(234, 88, 12, 0.55)'
          : 'rgba(24, 20, 17, 0.14)',
        boxShadow: isFlipped
          ? '0 10px 24px -14px rgba(234, 88, 12, 0.35)'
          : '0 4px 14px -8px rgba(24, 20, 17, 0.12)',
      }
    : {
        background: isFlipped
          ? 'rgba(126, 193, 149, 0.12)'
          : 'rgba(14, 22, 19, 0.85)',
        borderColor: isFlipped
          ? 'rgba(126, 193, 149, 0.48)'
          : 'rgba(255, 255, 255, 0.12)',
      };

  return (
    <section className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.09] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
            <AppIcon name="sparkles-sample" size={14} primaryColor="#7ec195" />
            <span>Flashcards Interativos</span>
          </div>
          <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5] mt-0.5">
            {block.title}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-num text-xs font-semibold text-[#94A8A0] px-2.5 py-1.5 rounded-xl glass-panel border border-white/[0.08]">
            {safeIndex + 1} / {cards.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAllList((v) => !v)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold glass-card hover:border-[#7ec195]/50 text-[#F3F7F5] transition-colors cursor-pointer"
          >
            {showAllList ? 'Modo Cartão' : 'Ver Todos'}
          </button>
        </div>
      </div>

      {!showAllList ? (
        <>
          <button
            type="button"
            onClick={() => setIsFlipped((v) => !v)}
            aria-pressed={isFlipped}
            className="w-full text-left rounded-2xl p-5 sm:p-7 min-h-[210px] sm:min-h-[230px] border transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer active:scale-[0.99] focus:outline-none"
            style={cardSurfaceStyle}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider glass-card-accent text-[#7ec195]">
                {currentCard.tag || (isFlipped ? 'Resposta' : 'Pergunta')}
              </span>
              <span className="text-[11px] font-semibold text-[#94A8A0]">
                {isFlipped ? 'Verso · Explicação' : 'Frente · Toque para virar'}
              </span>
            </div>

            <div className="my-auto py-2">
              {!isFlipped ? (
                <p className="font-heading text-lg sm:text-2xl font-bold text-[#F3F7F5] leading-snug">
                  {currentCard.front}
                </p>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#94A8A0]">
                    {currentCard.front}
                  </p>
                  <p className="text-sm sm:text-base text-[#F3F7F5] leading-relaxed font-medium">
                    {currentCard.back}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-[#7ec195] font-bold pt-3 border-t border-white/[0.08]">
              <span>
                {isFlipped
                  ? 'Toque para voltar à pergunta'
                  : 'Toque para revelar a resposta'}
              </span>
              <span aria-hidden="true">↻</span>
            </div>
          </button>

          {/* Navegação touch-friendly */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              {cards.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Ir para o cartão ${idx + 1}`}
                  className="h-2.5 rounded-full transition-all cursor-pointer"
                  style={{
                    width: idx === safeIndex ? 28 : 10,
                    backgroundColor:
                      idx === safeIndex
                        ? isLight
                          ? '#EA580C'
                          : '#7EC195'
                        : isLight
                          ? '#D6CDC3'
                          : 'rgba(255, 255, 255, 0.22)',
                  }}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() =>
                  goTo((safeIndex - 1 + cards.length) % cards.length)
                }
                className="min-h-[44px] px-3.5 py-2 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <AppIcon name="chevron-left" size={14} />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFlipped((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold inline-flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              >
                {isFlipped ? 'Pergunta' : 'Virar'}
              </button>
              <button
                type="button"
                onClick={() => goTo((safeIndex + 1) % cards.length)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <span>Próximo</span>
                <AppIcon name="chevron-right" size={14} />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {cards.map((card, idx) => (
            <div
              key={idx}
              className="rounded-xl p-4 glass-panel border border-white/[0.09] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
                  {card.tag || `Cartão ${idx + 1}`}
                </span>
                <span className="font-mono-num text-[11px] text-[#94A8A0]">
                  #{idx + 1}
                </span>
              </div>
              <p className="font-heading text-sm font-bold text-[#F3F7F5]">
                {card.front}
              </p>
              <p className="text-xs sm:text-sm text-[#E2EFE9] leading-relaxed">
                {card.back}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

const InsightChartRenderer: React.FC<{
  block: ChartBlock;
  blockIndex: number;
}> = ({ block, blockIndex }) => {
  const { isLight } = usePlatformTheme();
  const areaGradientId = `insightAreaGrad-${blockIndex}`;

  const colors = useMemo(
    () =>
      isLight
        ? ['#EA580C', '#F97316', '#C2410C', '#FB923C', '#9A3412', '#FDBA74']
        : ['#7EC195', '#5BA87A', '#97D1AE', '#3F8A61', '#B0E0C7', '#2D6B4A'],
    [isLight]
  );

  const axisColor = isLight ? '#574E47' : '#94A8A0';
  const gridColor = isLight ? 'rgba(24,20,17,0.09)' : 'rgba(255,255,255,0.08)';
  const tooltipBg = isLight ? '#FFFFFF' : '#0B120F';
  const tooltipBorder = isLight ? '#E7DDD3' : '#263830';
  const tooltipText = isLight ? '#181411' : '#F3F7F5';

  if (!block.data || block.data.length === 0) return null;

  const isHorizontal = block.chartType === 'horizontal_bar';
  const chartHeight = isHorizontal ? Math.max(250, block.data.length * 46) : 280;

  return (
    <section className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.08] space-y-4">
      <div>
        <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
          {block.title}
        </h3>
        {block.subtitle && (
          <p className="text-xs sm:text-sm text-[#94A8A0] mt-0.5">
            {block.subtitle}
          </p>
        )}
      </div>

      <div className="w-full min-w-0" style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          {block.chartType === 'area' ? (
            <AreaChart
              data={block.data}
              margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
            >
              <defs>
                <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors[0]} stopOpacity={0.38} />
                  <stop offset="95%" stopColor={colors[0]} stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridColor}
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(v) => formatChartValue(Number(v), block.unit, true)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 12,
                  color: tooltipText,
                  fontSize: 12,
                }}
                formatter={(value) => [
                  formatChartValue(Number(value ?? 0), block.unit, false),
                  'Valor',
                ]}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={colors[0]}
                strokeWidth={2.5}
                fill={`url(#${areaGradientId})`}
              />
            </AreaChart>
          ) : block.chartType === 'pie' ? (
            <PieChart>
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 12,
                  color: tooltipText,
                  fontSize: 12,
                }}
                formatter={(value) => [
                  formatChartValue(Number(value ?? 0), block.unit, false),
                  'Valor',
                ]}
              />
              <Pie
                data={block.data}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={95}
                paddingAngle={3}
              >
                {block.data.map((_, idx) => (
                  <Cell key={idx} fill={colors[idx % colors.length]} />
                ))}
              </Pie>
            </PieChart>
          ) : isHorizontal ? (
            <BarChart
              data={block.data}
              layout="vertical"
              margin={{ top: 6, right: 16, left: 6, bottom: 6 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridColor}
                horizontal={false}
              />
              <XAxis
                type="number"
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatChartValue(Number(v), block.unit, true)}
              />
              <YAxis
                type="category"
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={126}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 12,
                  color: tooltipText,
                  fontSize: 12,
                }}
                formatter={(value) => [
                  formatChartValue(Number(value ?? 0), block.unit, false),
                  'Valor',
                ]}
              />
              <Bar dataKey="value" radius={[0, 8, 8, 0]} maxBarSize={28}>
                {block.data.map((_, idx) => (
                  <Cell key={idx} fill={colors[idx % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          ) : (
            <BarChart
              data={block.data}
              margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridColor}
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(v) => formatChartValue(Number(v), block.unit, true)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipBg,
                  border: `1px solid ${tooltipBorder}`,
                  borderRadius: 12,
                  color: tooltipText,
                  fontSize: 12,
                }}
                formatter={(value) => [
                  formatChartValue(Number(value ?? 0), block.unit, false),
                  'Valor',
                ]}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={44}>
                {block.data.map((_, idx) => (
                  <Cell key={idx} fill={colors[idx % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {block.chartType === 'pie' && (
        <div className="flex flex-wrap gap-2 pt-1">
          {block.data.map((d, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 text-xs text-[#E2EFE9] px-2.5 py-1 rounded-lg glass-panel border border-white/[0.08]"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: colors[idx % colors.length] }}
              />
              <span className="truncate max-w-[180px]">{d.label}</span>
              <span className="font-mono-num text-[#F3F7F5] font-semibold">
                {formatChartValue(d.value, block.unit, true)}
              </span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
};

const ComparisonTableRenderer: React.FC<{ block: ComparisonTableBlock }> = ({
  block,
}) => {
  if (!block.columns?.length || !block.rows?.length) return null;

  return (
    <section className="glass-card rounded-2xl border border-white/[0.08] overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08]">
        <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
          {block.title}
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[460px]">
          <thead>
            <tr className="border-b border-white/[0.08] bg-white/[0.03]">
              {block.columns.map((col, idx) => (
                <th
                  key={idx}
                  className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-[#94A8A0] whitespace-nowrap"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {block.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={
                  rIdx % 2 === 0 ? 'ra-table-row-even' : 'ra-table-row-odd'
                }
              >
                {block.columns.map((_, cIdx) => (
                  <td
                    key={cIdx}
                    className={`px-4 py-3 text-xs sm:text-sm ${
                      cIdx === 0
                        ? 'font-semibold text-[#F3F7F5]'
                        : 'font-mono-num text-[#E2EFE9] whitespace-nowrap'
                    }`}
                  >
                    {row[cIdx] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const CalloutRenderer: React.FC<{ block: CalloutBlock }> = ({ block }) => (
  <aside className="glass-card-accent rounded-2xl p-4 sm:p-5 space-y-1.5">
    <div className="flex items-center gap-2">
      <AppIcon name="shield-tax" size={16} primaryColor="#7ec195" />
      <h4 className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5]">
        {block.title}
      </h4>
    </div>
    <p className="text-xs sm:text-sm text-[#E2EFE9] leading-relaxed">
      {block.text}
    </p>
  </aside>
);

export const InsightBlocksRenderer: React.FC<{ blocks: InsightBlock[] }> = ({
  blocks,
}) => {
  if (!blocks || blocks.length === 0) return null;

  return (
    <div className="space-y-5">
      {blocks.map((block, index) => {
        if (block.type === 'kpi_grid') {
          return <KpiGridRenderer key={`kpi-${index}`} block={block} />;
        }
        if (block.type === 'flashcards') {
          return <FlashcardsDeckRenderer key={`fc-${index}`} block={block} />;
        }
        if (block.type === 'chart') {
          return (
            <InsightChartRenderer
              key={`ch-${index}`}
              block={block}
              blockIndex={index}
            />
          );
        }
        if (block.type === 'comparison_table') {
          return (
            <ComparisonTableRenderer key={`tb-${index}`} block={block} />
          );
        }
        if (block.type === 'callout') {
          return <CalloutRenderer key={`co-${index}`} block={block} />;
        }
        return null;
      })}
    </div>
  );
};
