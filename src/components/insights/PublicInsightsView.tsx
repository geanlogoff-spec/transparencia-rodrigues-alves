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
import { AppIcon } from '../AppIcon';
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

  const filteredInsights = useMemo(() => {
    if (selectedCategory === 'all') return insights;
    return insights.filter((i) => i.category === selectedCategory);
  }, [insights, selectedCategory]);

  const featuredInsight =
    selectedCategory === 'all' && filteredInsights.length > 0
      ? filteredInsights[0]
      : null;

  const gridInsights =
    featuredInsight && selectedCategory === 'all'
      ? filteredInsights.slice(1)
      : filteredInsights;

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
          <button
            type="button"
            onClick={onBackToSearch}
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
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToSearch}
              className="glass-card min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <AppIcon name="search" size={14} primaryColor="#7ec195" />
              <span>Consulta</span>
              <span className="hidden md:inline">Nominal</span>
            </button>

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
          <div className="space-y-4 py-6">
            <div className="h-44 rounded-2xl ra-skeleton" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-48 rounded-2xl ra-skeleton" />
              <div className="h-48 rounded-2xl ra-skeleton" />
              <div className="h-48 rounded-2xl ra-skeleton" />
            </div>
          </div>
        ) : loadError ? (
          <div className="glass-card rounded-2xl p-8 text-center space-y-3 border border-white/[0.08]">
            <p className="text-sm text-[#94A8A0]">{loadError}</p>
            <button
              type="button"
              onClick={onBackToSearch}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold cursor-pointer"
            >
              Voltar para Consulta Nominal
            </button>
          </div>
        ) : activeInsight ? (
          /* VISUALIZAÇÃO COMPLETA DE UM BOLETIM (/insights/:slug) */
          <article className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={closeInsight}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] self-start cursor-pointer"
              >
                <AppIcon name="chevron-left" size={14} />
                <span>Voltar aos Boletins</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#94A8A0] mr-1">
                  {INSIGHT_CATEGORY_META[activeInsight.category]?.label}
                  {activeInsight.publishedAt
                    ? ` · ${formatPublishedDate(activeInsight.publishedAt)}`
                    : ''}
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

            <EditorialCoverCard
              insight={activeInsight}
              onExportPdf={() => void handleExportPdf()}
              isExportingPdf={isExportingPdf}
            />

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
          </article>
        ) : (
          /* LISTAGEM EDITORIAL (/insights) */
          <div className="space-y-6 sm:space-y-8">
            <section className="space-y-3 text-center sm:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card-accent text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
                <AppIcon
                  name="sparkles-sample"
                  size={13}
                  primaryColor="#7ec195"
                />
                <span>Dados Públicos Explicados · Rodrigues Alves (AC)</span>
              </div>
              <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#F3F7F5] leading-tight">
                Insights &amp; Boletins
              </h1>
              <p className="text-sm sm:text-base text-[#94A8A0] max-w-2xl">
                Análises educativas, flashcards interativos e gráficos sobre
                dados públicos agregados da folha municipal, em conformidade com
                a LAI nº 12.527/2011 e a LGPD.
              </p>
            </section>

            {/* Filtros de categoria com rolagem horizontal suave no mobile */}
            <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto pb-1">
              <div className="inline-flex items-center gap-2 min-w-max">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#7ec195] text-[#06110D]'
                      : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/45'
                  }`}
                >
                  Todos ({insights.length})
                </button>
                {(Object.keys(INSIGHT_CATEGORY_META) as InsightCategory[]).map(
                  (cat) => {
                    const count = insights.filter(
                      (i) => i.category === cat
                    ).length;
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#7ec195] text-[#06110D] font-bold'
                            : 'glass-card font-semibold text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/45'
                        }`}
                      >
                        {INSIGHT_CATEGORY_META[cat].label}
                        {count > 0 ? ` (${count})` : ''}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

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
                    Novos boletins em preparação
                  </h2>
                  <p className="text-xs sm:text-sm text-[#94A8A0]">
                    Ainda não há boletins publicados nesta categoria. Enquanto
                    preparamos as próximas análises e flashcards, você pode
                    pesquisar os dados completos por servidor na Consulta
                    Nominal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onBackToSearch}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold cursor-pointer"
                >
                  <AppIcon name="search" size={14} primaryColor="#06110D" />
                  <span>Ir para Consulta de Servidores</span>
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Destaque Principal */}
                {featuredInsight && (
                  <article
                    onClick={() => openInsight(featuredInsight.slug)}
                    className="group cursor-pointer space-y-3"
                  >
                    <EditorialCoverCard insight={featuredInsight} />
                    <div className="glass-card rounded-2xl p-4 sm:p-5 border border-white/[0.08] group-hover:border-[#7ec195]/45 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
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
                  </article>
                )}

                {/* Grade Responsiva dos Demais Boletins */}
                {gridInsights.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {gridInsights.map((item) => (
                      <article
                        key={item.id}
                        onClick={() => openInsight(item.slug)}
                        className="glass-card ra-card-interactive group cursor-pointer rounded-2xl p-4 border border-white/[0.08] hover:border-[#7ec195]/45 transition-all flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <EditorialCoverCard insight={item} compact />
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A8A0]">
                            <span className="font-bold text-[#7ec195]">
                              {INSIGHT_CATEGORY_META[item.category]?.shortLabel}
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
                            <span>Ler agora</span>
                            <AppIcon
                              name="chevron-right"
                              size={13}
                              primaryColor="#7ec195"
                            />
                          </span>
                        </div>
                      </article>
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
          <button
            type="button"
            onClick={onBackToSearch}
            className="text-xs font-semibold text-[#7ec195] hover:underline shrink-0 cursor-pointer"
          >
            Voltar à Consulta de Servidores
          </button>
        </div>
      </footer>
    </div>
  );
};
