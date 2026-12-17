import React, { useEffect, useMemo, useState } from 'react';
import { SITE_CONFIG } from '../../config/siteConfig';
import { usePlatformTheme } from '../../context/ThemeContext';
import { fetchPublicInsights } from '../../services/insightsRepository';
import {
  DEFAULT_INSIGHT_SOURCE_NOTE,
  EditorialInsight,
  INSIGHT_CATEGORY_META,
  INSIGHT_FORMAT_LABELS,
  InsightCategory,
} from '../../types/insights';
import { exportInsightToPdf } from '../../utils/insightPdfExporter';
import {
  updateInsightDetailSeo,
  updateInsightsListingSeo,
} from '../../utils/seoManager';
import { AppIcon, MinimalisticIconName } from '../AppIcon';
import {
  EditorialCoverCard,
  InsightBlocksRenderer,
} from './InsightBlocksRenderer';

interface PublicInsightsViewProps {
  initialSlug?: string | null;
  isAdminAuthenticated: boolean;
  onBackToSearch: () => void;
  onGoToAdmin: () => void;
  onSelectSlug: (slug: string | null) => void;
}

function formatPublishedDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function estimateReadingMinutes(insight: EditorialInsight): number {
  const parts: string[] = [
    insight.title,
    insight.subtitle,
    insight.summary,
    ...insight.bodyParagraphs,
  ];
  for (const block of insight.blocks || []) {
    if (block.type === 'callout') {
      parts.push(block.title, block.text);
    } else if (block.type === 'flashcards') {
      for (const c of block.cards || []) {
        parts.push(c.front, c.back);
      }
    } else if (block.type === 'comparison_table') {
      parts.push(block.title, ...(block.columns || []));
      for (const row of block.rows || []) {
        parts.push(...row);
      }
    }
  }
  const words = parts
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 190));
}

const CATEGORY_ICON_MAP: Record<InsightCategory, MinimalisticIconName> = {
  evolucao_mensal: 'charts',
  orgaos: 'building',
  entenda_a_folha: 'shield-tax',
  flashcards: 'sparkles-sample',
  curiosidades: 'badge-star',
};

function handleSpaLinkClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  navigate: () => void
): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return;
  }
  e.preventDefault();
  navigate();
}

export const PublicInsightsView: React.FC<PublicInsightsViewProps> = ({
  initialSlug = null,
  isAdminAuthenticated,
  onBackToSearch,
  onGoToAdmin,
  onSelectSlug,
}) => {
  const { theme, isLight, toggleTheme } = usePlatformTheme();
  const [insights, setInsights] = useState<EditorialInsight[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | InsightCategory
  >('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSlug, setActiveSlug] = useState<string | null>(initialSlug);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  useEffect(() => {
    setActiveSlug(initialSlug ?? null);
  }, [initialSlug]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const list = await fetchPublicInsights();
        if (active) setInsights(list);
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os boletins no momento.'
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const activeInsight = useMemo(() => {
    if (!activeSlug) return null;
    return insights.find((i) => i.slug === activeSlug) || null;
  }, [insights, activeSlug]);

  // Atualiza SEO, Open Graph e JSON-LD dinâmico assim que os dados carregam ou o slug muda
  useEffect(() => {
    if (isLoading) return;
    if (activeInsight) {
      updateInsightDetailSeo(activeInsight);
    } else if (!activeSlug) {
      updateInsightsListingSeo(insights);
    }
  }, [isLoading, activeInsight, activeSlug, insights]);

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredInsights = useMemo(() => {
    return insights.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!normalizedSearch) return true;
      const haystack = [
        item.title,
        item.subtitle,
        item.summary,
        item.competenciaLabel,
        item.coverKicker,
        INSIGHT_CATEGORY_META[item.category]?.label || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [insights, selectedCategory, normalizedSearch]);

  const showFeatured =
    selectedCategory === 'all' &&
    !normalizedSearch &&
    filteredInsights.length > 0;

  const featuredInsight = showFeatured ? filteredInsights[0] : null;
  const gridInsights = featuredInsight
    ? filteredInsights.slice(1)
    : filteredInsights;

  const gridColsClass =
    gridInsights.length === 1
      ? 'grid-cols-1 max-w-2xl'
      : gridInsights.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  const relatedInsights = useMemo(() => {
    if (!activeInsight) return [];
    const others = insights.filter((i) => i.id !== activeInsight.id);
    const sameCategory = others.filter(
      (i) => i.category === activeInsight.category
    );
    const remaining = others.filter(
      (i) => i.category !== activeInsight.category
    );
    return [...sameCategory, ...remaining].slice(0, 3);
  }, [insights, activeInsight]);

  const relatedGridColsClass =
    relatedInsights.length === 1
      ? 'grid-cols-1 max-w-xl'
      : relatedInsights.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const openInsight = (slug: string) => {
    setActiveSlug(slug);
    onSelectSlug(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeInsight = () => {
    setActiveSlug(null);
    onSelectSlug(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // ignora em contextos sem permissão de clipboard
    }
  };

  const handleExportPdf = async () => {
    if (!activeInsight || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportInsightToPdf(activeInsight, theme);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const isSlugNotFound = !isLoading && !loadError && Boolean(activeSlug) && !activeInsight;

  return (
    <div className="relative min-h-screen bg-[#000000] text-[#F3F7F5] flex flex-col justify-between overflow-x-hidden">
      {/* Camada de fundo consistente com a página inicial */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#000000]"
      >
        <div className="ra-aurora-1 absolute -top-[18%] left-[10%] sm:left-[20%] w-[520px] sm:w-[820px] h-[440px] sm:h-[640px] rounded-full blur-[95px] sm:blur-[135px]" />
        <div className="ra-aurora-2 absolute top-[20%] -right-[14%] sm:right-[4%] w-[480px] sm:w-[740px] h-[460px] sm:h-[660px] rounded-full blur-[100px] sm:blur-[145px]" />
        <div className="ra-grain-overlay absolute inset-0" />
      </div>

      {/* Cabeçalho sticky mobile-first */}
      <header className="no-print glass-bar relative z-30 border-b border-white/[0.08] sticky top-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <a
            href="/"
            onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left group cursor-pointer"
          >
            <div className="shrink-0">
              <AppIcon
                name="brand"
                size={20}
                withContainer
                containerVariant="active"
                containerSize="md"
              />
            </div>
            <div className="min-w-0">
              <span className="font-heading block text-sm sm:text-base font-bold text-[#F3F7F5] truncate group-hover:text-[#7ec195] transition-colors">
                {SITE_CONFIG.platformName}
              </span>
              <span className="block text-[11px] text-[#94A8A0] truncate">
                Insights &amp; Boletins
              </span>
            </div>
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/"
              onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
              className="glass-card min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <AppIcon name="search" size={14} primaryColor="#7ec195" />
              <span>Consulta</span>
              <span className="hidden md:inline">Nominal</span>
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isLight}
              aria-label={
                isLight
                  ? 'Alternar para Modo Escuro'
                  : 'Alternar para Modo Branco'
              }
              className="glass-card min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: isLight ? '#153327' : '#EA580C',
                  boxShadow: isLight
                    ? '0 0 0 2px #7ec195'
                    : '0 0 0 2px #FFEDD5',
                }}
              />
              <span className="hidden sm:inline">
                {isLight ? 'Modo Escuro' : 'Modo Branco'}
              </span>
            </button>

            {isAdminAuthenticated && (
              <button
                type="button"
                onClick={onGoToAdmin}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AppIcon
                  name="dashboard"
                  size={14}
                  primaryColor="#06110D"
                  accentColor="#122620"
                />
                <span className="hidden sm:inline">Painel</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {isLoading ? (
          <div className="space-y-5 py-4">
            <div className="h-56 rounded-2xl ra-skeleton" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="h-72 rounded-2xl ra-skeleton" />
              <div className="h-72 rounded-2xl ra-skeleton" />
            </div>
          </div>
        ) : loadError ? (
          <div className="glass-card rounded-2xl p-8 text-center space-y-3 border border-white/[0.08]">
            <p className="text-sm text-[#94A8A0]">{loadError}</p>
            <a
              href="/"
              onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
              className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold cursor-pointer"
            >
              Voltar para Consulta Nominal
            </a>
          </div>
        ) : isSlugNotFound ? (
          <div className="max-w-xl mx-auto glass-card rounded-2xl p-8 sm:p-10 text-center border border-white/[0.08] space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl glass-card-accent flex items-center justify-center">
              <AppIcon
                name="sparkles-sample"
                size={22}
                primaryColor="#7ec195"
              />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-xl font-bold text-[#F3F7F5]">
                Boletim não encontrado
              </h1>
              <p className="text-xs sm:text-sm text-[#94A8A0] leading-relaxed">
                O endereço solicitado pode ter sido atualizado ou despublicado.
                Explore todos os boletins disponíveis na página de Insights.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href="/insights"
                onClick={(e) => handleSpaLinkClick(e, closeInsight)}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold cursor-pointer"
              >
                <AppIcon name="chevron-left" size={14} primaryColor="#06110D" />
                <span>Ver todos os Boletins</span>
              </a>
              <a
                href="/"
                onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold cursor-pointer"
              >
                <span>Consulta Nominal</span>
              </a>
            </div>
          </div>
        ) : activeInsight ? (
          /* VISUALIZAÇÃO COMPLETA DE UM BOLETIM (/insights/:slug) */
          <article className="max-w-4xl mx-auto space-y-6">
            {/* Breadcrumb semântico */}
            <nav
              aria-label="Navegação estrutural"
              className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A8A0]"
            >
              <a
                href="/"
                onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
                className="hover:text-[#7ec195] transition-colors"
              >
                Início
              </a>
              <span aria-hidden="true">/</span>
              <a
                href="/insights"
                onClick={(e) => handleSpaLinkClick(e, closeInsight)}
                className="hover:text-[#7ec195] transition-colors"
              >
                Insights &amp; Boletins
              </a>
              <span aria-hidden="true">/</span>
              <span className="text-[#F3F7F5] font-medium truncate max-w-[260px] sm:max-w-md">
                {INSIGHT_CATEGORY_META[activeInsight.category]?.label ||
                  'Boletim'}
              </span>
            </nav>

            {/* Barra de ações única (sem botão PDF duplicado) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <a
                href="/insights"
                onClick={(e) => handleSpaLinkClick(e, closeInsight)}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] self-start cursor-pointer"
              >
                <AppIcon name="chevron-left" size={14} />
                <span>Voltar aos Boletins</span>
              </a>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#94A8A0] mr-1">
                  {activeInsight.publishedAt
                    ? formatPublishedDate(activeInsight.publishedAt)
                    : activeInsight.competenciaLabel}
                  {' · '}
                  {estimateReadingMinutes(activeInsight)} min de leitura
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] cursor-pointer"
                >
                  {copiedLink ? 'Link copiado ✓' : 'Copiar link'}
                </button>
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => void handleExportPdf()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  <AppIcon
                    name="pdf"
                    size={14}
                    primaryColor="#06110D"
                    accentColor="#122620"
                  />
                  <span>
                    {isExportingPdf ? 'Gerando PDF...' : 'Salvar em PDF'}
                  </span>
                </button>
              </div>
            </div>

            <EditorialCoverCard insight={activeInsight} headingLevel="h1" />

            {activeInsight.summary && (
              <div className="glass-card-accent rounded-2xl p-4 sm:p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#7ec195] mb-1">
                  Resumo Executivo
                </p>
                <p className="text-sm sm:text-[15px] text-[#F3F7F5] leading-relaxed font-medium">
                  {activeInsight.summary}
                </p>
              </div>
            )}

            {activeInsight.bodyParagraphs.length > 0 && (
              <div className="glass-card rounded-2xl p-5 sm:p-8 border border-white/[0.08] space-y-4">
                {activeInsight.bodyParagraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="text-[15px] sm:text-base text-[#E2EFE9] leading-relaxed"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            )}

            <InsightBlocksRenderer blocks={activeInsight.blocks} />

            {/* Aviso legal permanente */}
            <aside className="glass-card rounded-2xl p-4 sm:p-5 border border-white/[0.08] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#7ec195]">
                <AppIcon name="shield-tax" size={15} primaryColor="#7ec195" />
                <span>Transparência, Metodologia &amp; Aviso Legal</span>
              </div>
              <p className="text-xs text-[#94A8A0] leading-relaxed">
                {activeInsight.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE}
              </p>
            </aside>

            {/* Leia também — Navegação contínua + Internal Linking SEO */}
            {relatedInsights.length > 0 && (
              <section
                aria-labelledby="related-insights-heading"
                className="pt-4 space-y-4 border-t border-white/[0.08]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id="related-insights-heading"
                    className="font-heading text-lg font-bold text-[#F3F7F5]"
                  >
                    Leia também
                  </h2>
                  <a
                    href="/insights"
                    onClick={(e) => handleSpaLinkClick(e, closeInsight)}
                    className="text-xs font-semibold text-[#7ec195] hover:underline"
                  >
                    Ver todos ({insights.length})
                  </a>
                </div>
                <div className={`grid ${relatedGridColsClass} gap-4`}>
                  {relatedInsights.map((rel) => (
                    <a
                      key={rel.id}
                      href={`/insights/${rel.slug}`}
                      onClick={(e) =>
                        handleSpaLinkClick(e, () => openInsight(rel.slug))
                      }
                      className="glass-card ra-card-interactive group rounded-2xl p-4 border border-white/[0.09] hover:border-[#7ec195]/50 transition-all flex flex-col justify-between gap-3 h-full"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A8A0]">
                          <span className="font-bold text-[#7ec195]">
                            {INSIGHT_CATEGORY_META[rel.category]?.shortLabel}
                          </span>
                          {rel.competenciaLabel && (
                            <>
                              <span>·</span>
                              <span className="font-mono-num">
                                {rel.competenciaLabel}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-heading text-sm sm:text-[15px] font-bold text-[#F3F7F5] leading-snug group-hover:text-[#7ec195] transition-colors line-clamp-2">
                          {rel.title}
                        </h3>
                        {rel.summary && (
                          <p className="text-xs text-[#94A8A0] leading-relaxed line-clamp-2">
                            {rel.summary}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.07] text-xs">
                        <span className="font-mono-num font-bold text-[#7ec195]">
                          {rel.coverStatValue ||
                            formatPublishedDate(rel.publishedAt)}
                        </span>
                        <span className="font-semibold text-[#7ec195] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                          <span>Ler</span>
                          <AppIcon
                            name="chevron-right"
                            size={12}
                            primaryColor="#7ec195"
                          />
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </article>
        ) : (
          /* LISTAGEM EDITORIAL (/insights) */
          <div className="space-y-6 sm:space-y-8">
            {/* Cabeçalho Editorial */}
            <section className="space-y-3 text-center sm:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card-accent text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
                <AppIcon
                  name="sparkles-sample"
                  size={13}
                  primaryColor="#7ec195"
                />
                <span>Dados Públicos Explicados · Rodrigues Alves (AC)</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-2">
                  <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#F3F7F5] leading-tight">
                    Insights &amp; Boletins
                  </h1>
                  <p className="text-sm sm:text-base text-[#94A8A0] max-w-2xl">
                    Análises educativas, flashcards interativos e gráficos sobre
                    dados públicos agregados da folha municipal, em conformidade
                    com a LAI nº 12.527/2011 e a LGPD.
                  </p>
                </div>
                {insights.length > 0 && (
                  <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-card text-xs text-[#94A8A0] shrink-0">
                    <span className="w-2 h-2 rounded-full bg-[#7ec195]" />
                    <span className="font-mono-num font-bold text-[#F3F7F5]">
                      {insights.length}
                    </span>
                    <span>
                      {insights.length === 1
                        ? 'boletim publicado'
                        : 'boletins publicados'}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Barra Editorial Unificada de Filtros & Busca (Desktop + Mobile) */}
            <section
              aria-label="Filtrar e pesquisar boletins"
              className="glass-panel rounded-2xl p-2.5 sm:p-3 border border-white/[0.09] space-y-2.5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                {/* Busca integrada (topo no mobile, direita no desktop) */}
                {insights.length > 0 && (
                  <div className="w-full lg:w-72 xl:w-80 shrink-0 lg:order-2 lg:pl-2.5 lg:border-l lg:border-white/[0.08]">
                    <label className="relative block">
                      <span className="sr-only">Buscar boletins e análises</span>
                      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
                        <AppIcon
                          name="search"
                          size={15}
                          primaryColor="#7ec195"
                        />
                      </span>
                      <input
                        type="search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Buscar tema, mês ou secretaria..."
                        className="glass-input w-full min-h-[40px] pl-9 pr-9 py-2 rounded-xl text-xs sm:text-[13px] text-[#F3F7F5] placeholder-[#94A8A0] focus:outline-none focus:border-[#7ec195] transition-colors"
                      />
                      {searchTerm && (
                        <button
                          type="button"
                          onClick={() => setSearchTerm('')}
                          aria-label="Limpar busca"
                          className="absolute inset-y-0 right-2 flex items-center justify-center w-7 text-[#94A8A0] hover:text-[#F3F7F5] cursor-pointer"
                        >
                          <AppIcon name="close" size={14} />
                        </button>
                      )}
                    </label>
                  </div>
                )}

                {/* Trilha segmentada de categorias (snap scroll limpo no mobile, wrap/linha elegante no desktop) */}
                <div className="flex-1 min-w-0 lg:order-1 overflow-x-auto ra-no-scrollbar -mx-1 px-1">
                  <div
                    role="tablist"
                    aria-label="Categorias de boletins"
                    className="inline-flex lg:flex lg:flex-wrap items-center gap-1.5 min-w-max lg:min-w-0"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedCategory === 'all'}
                      onClick={() => setSelectedCategory('all')}
                      className={`snap-start min-h-[38px] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                        selectedCategory === 'all'
                          ? 'bg-[#7ec195] text-[#06110D] font-bold shadow-sm'
                          : 'text-[#E2EFE9] hover:text-[#F3F7F5] hover:bg-white/[0.05] font-semibold'
                      }`}
                    >
                      <AppIcon
                        name="grid"
                        size={13}
                        primaryColor={
                          selectedCategory === 'all'
                            ? isLight
                              ? '#FFFFFF'
                              : '#06110D'
                            : '#7ec195'
                        }
                        accentColor={
                          selectedCategory === 'all'
                            ? isLight
                              ? '#FFEDD5'
                              : '#122620'
                            : '#7ec195'
                        }
                      />
                      <span>Todos</span>
                      <span
                        className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-md leading-none ${
                          selectedCategory === 'all'
                            ? 'ra-pill-count-active'
                            : 'ra-pill-count-idle'
                        }`}
                      >
                        {insights.length}
                      </span>
                    </button>

                    {(
                      Object.keys(INSIGHT_CATEGORY_META) as InsightCategory[]
                    ).map((cat) => {
                      const count = insights.filter(
                        (i) => i.category === cat
                      ).length;
                      const active = selectedCategory === cat;
                      const isEmptyCat = count === 0;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedCategory(cat)}
                          className={`snap-start min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#7ec195] text-[#06110D] font-bold shadow-sm'
                              : isEmptyCat
                                ? 'text-[#94A8A0] opacity-60 hover:opacity-100 hover:bg-white/[0.04] font-medium'
                                : 'text-[#E2EFE9] hover:text-[#F3F7F5] hover:bg-white/[0.05] font-semibold'
                          }`}
                        >
                          <AppIcon
                            name={CATEGORY_ICON_MAP[cat]}
                            size={13}
                            primaryColor={
                              active
                                ? isLight
                                  ? '#FFFFFF'
                                  : '#06110D'
                                : isEmptyCat
                                  ? '#94A8A0'
                                  : '#7ec195'
                            }
                            accentColor={
                              active
                                ? isLight
                                  ? '#FFEDD5'
                                  : '#122620'
                                : '#7ec195'
                            }
                          />
                          <span>{INSIGHT_CATEGORY_META[cat].label}</span>
                          {count > 0 && (
                            <span
                              className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-md leading-none ${
                                active
                                  ? 'ra-pill-count-active'
                                  : 'ra-pill-count-idle'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Faixa contextual discreta exibida somente quando há filtro ou busca ativa */}
              {(selectedCategory !== 'all' || normalizedSearch) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0]">
                  <span>
                    Exibindo{' '}
                    <strong className="font-mono-num text-[#F3F7F5]">
                      {filteredInsights.length}
                    </strong>{' '}
                    de{' '}
                    <strong className="font-mono-num text-[#F3F7F5]">
                      {insights.length}
                    </strong>{' '}
                    {insights.length === 1 ? 'boletim' : 'boletins'}
                    {selectedCategory !== 'all'
                      ? ` em ${INSIGHT_CATEGORY_META[selectedCategory].label}`
                      : ''}
                    {normalizedSearch ? ` para “${searchTerm.trim()}”` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setSearchTerm('');
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#7ec195] hover:underline cursor-pointer"
                  >
                    <AppIcon name="reset" size={12} primaryColor="#7ec195" />
                    <span>Limpar filtros</span>
                  </button>
                </div>
              )}
            </section>

            {filteredInsights.length === 0 ? (
              <div className="glass-card rounded-2xl p-8 sm:p-12 text-center border border-white/[0.08] space-y-4">
                <div className="mx-auto w-12 h-12 rounded-2xl glass-card-accent flex items-center justify-center">
                  <AppIcon
                    name="sparkles-sample"
                    size={22}
                    primaryColor="#7ec195"
                  />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="font-heading text-lg font-bold text-[#F3F7F5]">
                    {normalizedSearch || selectedCategory !== 'all'
                      ? 'Nenhum boletim encontrado para este filtro'
                      : 'Novos boletins em preparação'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#94A8A0]">
                    {normalizedSearch || selectedCategory !== 'all'
                      ? 'Tente outro termo de busca ou visualize todas as categorias publicadas.'
                      : 'Ainda não há boletins publicados nesta categoria. Enquanto preparamos as próximas análises e flashcards, você pode pesquisar os dados completos por servidor na Consulta Nominal.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {(normalizedSearch || selectedCategory !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSearchTerm('');
                      }}
                      className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold cursor-pointer"
                    >
                      <span>Limpar filtros</span>
                    </button>
                  )}
                  <a
                    href="/"
                    onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
                    className={`min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                      normalizedSearch || selectedCategory !== 'all'
                        ? 'glass-card text-[#F3F7F5] hover:border-[#7ec195]/50'
                        : 'bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D]'
                    }`}
                  >
                    <AppIcon
                      name="search"
                      size={14}
                      primaryColor={
                        normalizedSearch || selectedCategory !== 'all'
                          ? '#7ec195'
                          : '#06110D'
                      }
                    />
                    <span>Ir para Consulta de Servidores</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-6 sm:space-y-8">
                {/* Destaque Principal Unificado */}
                {featuredInsight && (
                  <a
                    href={`/insights/${featuredInsight.slug}`}
                    onClick={(e) =>
                      handleSpaLinkClick(e, () =>
                        openInsight(featuredInsight.slug)
                      )
                    }
                    className="glass-card ra-card-interactive group block rounded-2xl overflow-hidden border border-white/[0.1] hover:border-[#7ec195]/55 transition-all"
                  >
                    <EditorialCoverCard
                      insight={featuredInsight}
                      flush
                      headingLevel="h2"
                    />
                    <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/[0.08]">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A8A0]">
                          <span className="font-bold text-[#7ec195]">
                            {INSIGHT_FORMAT_LABELS[featuredInsight.format]}
                          </span>
                          <span>·</span>
                          <span>
                            {
                              INSIGHT_CATEGORY_META[featuredInsight.category]
                                ?.label
                            }
                          </span>
                          {featuredInsight.publishedAt && (
                            <>
                              <span>·</span>
                              <span>
                                {formatPublishedDate(
                                  featuredInsight.publishedAt
                                )}
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span>
                            {estimateReadingMinutes(featuredInsight)} min
                          </span>
                        </div>
                        {featuredInsight.summary && (
                          <p className="text-xs sm:text-sm text-[#E2EFE9] line-clamp-2 leading-relaxed">
                            {featuredInsight.summary}
                          </p>
                        )}
                      </div>
                      <span className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#7ec195] group-hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold shrink-0 transition-colors">
                        <span>Abrir Boletim</span>
                        <AppIcon
                          name="chevron-right"
                          size={14}
                          primaryColor="#06110D"
                        />
                      </span>
                    </div>
                  </a>
                )}

                {/* Grade Adaptativa dos Demais Boletins (Sem Colunas Vazias nem Quebra no Desktop) */}
                {gridInsights.length > 0 && (
                  <div className={`grid ${gridColsClass} gap-5`}>
                    {gridInsights.map((item) => (
                      <a
                        key={item.id}
                        href={`/insights/${item.slug}`}
                        onClick={(e) =>
                          handleSpaLinkClick(e, () => openInsight(item.slug))
                        }
                        className="glass-card ra-card-interactive group rounded-2xl overflow-hidden border border-white/[0.09] hover:border-[#7ec195]/55 transition-all flex flex-col h-full"
                      >
                        <EditorialCoverCard
                          insight={item}
                          compact
                          flush
                          headingLevel="h3"
                        />

                        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4 border-t border-white/[0.08]">
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A8A0]">
                              <span className="font-bold text-[#7ec195]">
                                {
                                  INSIGHT_CATEGORY_META[item.category]
                                    ?.shortLabel
                                }
                              </span>
                              <span>·</span>
                              <span>{INSIGHT_FORMAT_LABELS[item.format]}</span>
                            </div>
                            {item.summary && (
                              <p className="text-xs sm:text-sm text-[#E2EFE9] leading-relaxed line-clamp-3">
                                {item.summary}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-white/[0.07] text-xs">
                            <span className="text-[#94A8A0]">
                              {formatPublishedDate(item.publishedAt) ||
                                item.competenciaLabel}
                            </span>
                            <span className="font-bold text-[#7ec195] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                              <span>Ler boletim</span>
                              <AppIcon
                                name="chevron-right"
                                size={13}
                                primaryColor="#7ec195"
                              />
                            </span>
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Rodapé Discreto & Legal */}
      <footer className="relative z-10 border-t border-white/[0.07] py-6 mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <p className="text-[11px] sm:text-xs text-[#94A8A0] max-w-2xl">
            {DEFAULT_INSIGHT_SOURCE_NOTE}
          </p>
          <a
            href="/"
            onClick={(e) => handleSpaLinkClick(e, onBackToSearch)}
            className="text-xs font-semibold text-[#7ec195] hover:underline shrink-0 cursor-pointer"
          >
            Voltar à Consulta de Servidores
          </a>
        </div>
      </footer>
    </div>
  );
};
