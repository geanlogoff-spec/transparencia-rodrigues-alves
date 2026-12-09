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

function formatChartValue(value: number, unit: ChartBlock['unit'], compact = false): string {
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

function getCoverPalette(style: InsightCoverStyle, isLight: boolean): {
  bg: string;
  accent: string;
  accentSoft: string;
  glow: string;
} {
  if (style === 'amber') {
    return {
      bg: 'linear-gradient(135deg, #2A1608 0%, #4A2109 52%, #1C0F06 100%)',
      accent: '#FDBA74',
      accentSoft: 'rgba(251, 146, 60, 0.2)',
      glow: 'rgba(249, 115, 22, 0.35)',
    };
  }
  if (style === 'slate') {
    return {
      bg: 'linear-gradient(135deg, #0D141C 0%, #172536 52%, #090E14 100%)',
      accent: '#93C5FD',
      accentSoft: 'rgba(147, 197, 253, 0.16)',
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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function downloadEditorialCardPng(
  insight: Pick<
    EditorialInsight,
    | 'title'
    | 'subtitle'
    | 'coverKicker'
    | 'coverStatValue'
    | 'coverStatLabel'
    | 'coverStyle'
    | 'competenciaLabel'
    | 'slug'
  >
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isAmber = insight.coverStyle === 'amber';
  const isSlate = insight.coverStyle === 'slate';

  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  if (isAmber) {
    grad.addColorStop(0, '#261206');
    grad.addColorStop(0.55, '#4A2009');
    grad.addColorStop(1, '#140A04');
  } else if (isSlate) {
    grad.addColorStop(0, '#0C131C');
    grad.addColorStop(0.55, '#19293D');
    grad.addColorStop(1, '#080D14');
  } else {
    grad.addColorStop(0, '#05150F');
    grad.addColorStop(0.55, '#0F3325');
    grad.addColorStop(1, '#040C09');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  const accent = isAmber ? '#FB923C' : isSlate ? '#60A5FA' : '#7EC195';

  // Halo decorativo
  const rad = ctx.createRadialGradient(980, 120, 20, 980, 120, 380);
  rad.addColorStop(0, isAmber ? 'rgba(251,146,60,0.32)' : isSlate ? 'rgba(96,165,250,0.28)' : 'rgba(126,193,149,0.32)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1200, 630);

  // Moldura interna sutil
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 1128, 558);

  // Kicker pill
  ctx.fillStyle = accent;
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    (insight.coverKicker || 'INSIGHTS & BOLETINS · RODRIGUES ALVES (AC)').toUpperCase(),
    76,
    108
  );

  // Título
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 46px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapCanvasText(ctx, insight.title, 700, 3);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 76, 185 + idx * 58);
  });

  // Subtítulo
  if (insight.subtitle) {
    ctx.fillStyle = 'rgba(241,245,249,0.78)';
    ctx.font = '400 23px "DM Sans", system-ui, sans-serif';
    const subLines = wrapCanvasText(ctx, insight.subtitle, 680, 3);
    const subStart = 185 + titleLines.length * 58 + 24;
    subLines.forEach((line, idx) => {
      ctx.fillText(line, 76, subStart + idx * 34);
    });
  }

  // Card de métrica à direita
  if (insight.coverStatValue) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(830, 165, 294, 240);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeRect(830, 165, 294, 240);

    ctx.fillStyle = accent;
    ctx.font = '800 44px "JetBrains Mono", monospace';
    ctx.fillText(insight.coverStatValue.slice(0, 14), 856, 268);

    ctx.fillStyle = 'rgba(241,245,249,0.85)';
    ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
    const statLines = wrapCanvasText(
      ctx,
      insight.coverStatLabel || 'Indicador Agregado',
      242,
      3
    );
    statLines.forEach((line, idx) => {
      ctx.fillText(line, 856, 314 + idx * 24);
    });
  }

  // Rodapé legal
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    'Transparência Rodrigues Alves · Dados Públicos Agregados (LAI 12.527/2011 · LGPD)',
    76,
    552
  );
  if (insight.competenciaLabel) {
    ctx.fillStyle = accent;
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText(insight.competenciaLabel, 910, 552);
  }

  const link = document.createElement('a');
  link.download = `insight-${insight.slug || 'rodrigues-alves'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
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
  allowDownload?: boolean;
}> = ({ insight, compact = false, allowDownload = false }) => {
  const { isLight } = usePlatformTheme();
  const palette = getCoverPalette(insight.coverStyle, isLight);
  const hasImage = isSafeImageUrl(insight.coverImageUrl);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/15 ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-8'
      }`}
      style={{
        background: palette.bg,
        color: '#F8FAFC',
      }}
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

      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: palette.accentSoft,
                color: palette.accent,
              }}
            >
              {insight.coverKicker || 'Boletim Estatístico'}
            </span>
            {insight.competenciaLabel && (
              <span
                className="font-mono-num text-[11px] px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  color: 'rgba(248,250,252,0.85)',
                }}
              >
                {insight.competenciaLabel}
              </span>
            )}
          </div>

          <h2
            className={`font-heading font-extrabold leading-tight ${
              compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-3xl'
            }`}
            style={{ color: '#FFFFFF' }}
          >
            {insight.title}
          </h2>

          {!compact && insight.subtitle && (
            <p
              className="text-sm sm:text-base leading-relaxed max-w-2xl"
              style={{ color: 'rgba(241,245,249,0.82)' }}
            >
              {insight.subtitle}
            </p>
          )}
        </div>

        {(insight.coverStatValue || allowDownload) && (
          <div className="flex flex-col items-stretch sm:items-end gap-2.5 shrink-0">
            {insight.coverStatValue && (
              <div
                className="rounded-xl px-4 py-3 border backdrop-blur-sm min-w-[165px]"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  borderColor: 'rgba(255,255,255,0.16)',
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
                    style={{ color: 'rgba(241,245,249,0.82)' }}
                  >
                    {insight.coverStatLabel}
                  </p>
                )}
              </div>
            )}

            {allowDownload && (
              <button
                type="button"
                onClick={() => downloadEditorialCardPng(insight)}
                className="min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all active:scale-[0.98]"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255,255,255,0.2)',
                }}
              >
                <AppIcon name="pdf" size={14} primaryColor="#FFFFFF" accentColor={palette.accent} />
                <span>Baixar Card PNG</span>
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

  return (
    <section className="space-y-3">
      {block.title && (
        <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
          {block.title}
        </h3>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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

const FlashcardsDeckRenderer: React.FC<{ block: FlashcardsBlock }> = ({ block }) => {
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
          <span className="font-mono-num text-xs text-[#94A8A0] px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08]">
            {safeIndex + 1} / {cards.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAllList((v) => !v)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[#F3F7F5] transition-colors"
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
            className="w-full text-left rounded-2xl p-5 sm:p-7 min-h-[210px] sm:min-h-[230px] border transition-all duration-300 flex flex-col justify-between gap-4 cursor-pointer active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-[#7ec195]/50"
            style={{
              background: isFlipped
                ? 'rgba(126, 193, 149, 0.12)'
                : 'rgba(255, 255, 255, 0.03)',
              borderColor: isFlipped
                ? 'rgba(126, 193, 149, 0.45)'
                : 'rgba(255, 255, 255, 0.1)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#7ec195]/15 text-[#7ec195]">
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
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#94A8A0]">
                    {currentCard.front}
                  </p>
                  <p className="text-sm sm:text-base text-[#F3F7F5] leading-relaxed font-medium">
                    {currentCard.back}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-[#7ec195] font-semibold pt-2 border-t border-white/[0.08]">
              <span>
                {isFlipped ? 'Toque para voltar à pergunta' : 'Toque para revelar a resposta'}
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
                  className={`h-2.5 rounded-full transition-all ${
                    idx === safeIndex
                      ? 'w-7 bg-[#7ec195]'
                      : 'w-2.5 bg-white/20 hover:bg-white/35'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => goTo((safeIndex - 1 + cards.length) % cards.length)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <AppIcon name="chevron-left" size={14} />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFlipped((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold inline-flex items-center justify-center transition-all active:scale-95"
              >
                {isFlipped ? 'Pergunta' : 'Virar'}
              </button>
              <button
                type="button"
                onClick={() => goTo((safeIndex + 1) % cards.length)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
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
              className="rounded-xl p-4 bg-white/[0.03] border border-white/[0.08] space-y-2"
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
              <p className="text-xs sm:text-sm text-[#94A8A0] leading-relaxed">
                {card.back}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

const InsightChartRenderer: React.FC<{ block: ChartBlock }> = ({ block }) => {
  const { isLight } = usePlatformTheme();

  const colors = useMemo(
    () =>
      isLight
        ? ['#EA580C', '#F97316', '#C2410C', '#FB923C', '#9A3412', '#FDBA74']
        : ['#7EC195', '#5BA87A', '#97D1AE', '#3F8A61', '#B0E0C7', '#2D6B4A'],
    [isLight]
  );

  const axisColor = isLight ? '#6B635C' : '#94A8A0';
  const gridColor = isLight ? 'rgba(24,20,17,0.08)' : 'rgba(255,255,255,0.08)';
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
          <p className="text-xs sm:text-sm text-[#94A8A0] mt-0.5">{block.subtitle}</p>
        )}
      </div>

      <div className="w-full" style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          {block.chartType === 'area' ? (
            <AreaChart data={block.data} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
              <defs>
                <linearGradient id="insightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors[0]} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={colors[0]} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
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
                fill="url(#insightAreaGrad)"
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
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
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
            <BarChart data={block.data} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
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
              className="inline-flex items-center gap-1.5 text-xs text-[#94A8A0] px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.07]"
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
            <tr className="border-b border-white/[0.08] bg-white/[0.02]">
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
              <tr key={rIdx} className="hover:bg-white/[0.02] transition-colors">
                {block.columns.map((_, cIdx) => (
                  <td
                    key={cIdx}
                    className={`px-4 py-3 text-xs sm:text-sm ${
                      cIdx === 0
                        ? 'font-semibold text-[#F3F7F5]'
                        : 'font-mono-num text-[#94A8A0] whitespace-nowrap'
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
  <aside className="rounded-2xl p-4 sm:p-5 bg-[#7ec195]/[0.08] border border-[#7ec195]/30 space-y-1.5">
    <div className="flex items-center gap-2">
      <AppIcon name="shield-tax" size={16} primaryColor="#7ec195" />
      <h4 className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5]">
        {block.title}
      </h4>
    </div>
    <p className="text-xs sm:text-sm text-[#94A8A0] leading-relaxed">{block.text}</p>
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
          return <InsightChartRenderer key={`ch-${index}`} block={block} />;
        }
        if (block.type === 'comparison_table') {
          return <ComparisonTableRenderer key={`tb-${index}`} block={block} />;
        }
        if (block.type === 'callout') {
          return <CalloutRenderer key={`co-${index}`} block={block} />;
        }
        return null;
      })}
    </div>
  );
};
