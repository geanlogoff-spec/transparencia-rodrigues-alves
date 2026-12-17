import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { SITE_CONFIG } from '../config/siteConfig';
import { usePlatformTheme } from '../context/ThemeContext';
import {
  normalizeSearchString,
  PublicSearchSort,
  usePublicSearch,
} from '../hooks/usePublicSearch';
import { PayrollDataset, ServidorConsolidado } from '../types/payroll';
import {
  classifySituacao,
  formatBRL,
  formatInteger,
  formatPercent,
  hasDetailedRubricas,
} from '../utils/formatters';
import { PUBLIC_FAQ_ITEMS } from '../utils/seoManager';
import { AppErrorBoundary } from './AppErrorBoundary';
import { AppIcon } from './AppIcon';
import { FlameWrap } from './canvasui/FlameWrap';
import type { LegalModalTab } from './LegalTransparencyModal';

const LegalTransparencyModal = lazy(() =>
  import('./LegalTransparencyModal').then((m) => ({
    default: m.LegalTransparencyModal,
  }))
);

const ContactChannelModal = lazy(() =>
  import('./ContactChannelModal').then((m) => ({
    default: m.ContactChannelModal,
  }))
);

const loadPortalStage = () =>
  import('./portal/RodriguesAlvesPortalStage').then((m) => ({
    default: m.RodriguesAlvesPortalStage,
  }));

let portalStagePreloaded = false;
export function preloadPortalStage(): void {
  if (portalStagePreloaded) return;
  portalStagePreloaded = true;
  void loadPortalStage();
}

// Pré-carrega o chunk 3D imediatamente ao abrir a página inicial (elimina atraso no F5)
if (
  typeof window !== 'undefined' &&
  (window.location.pathname === '/' || window.location.pathname === '')
) {
  preloadPortalStage();
}

const RodriguesAlvesPortalStage = lazy(loadPortalStage);

function HighlightedText({
  text,
  tokens,
}: {
  text: string;
  tokens: string[];
}) {
  if (!text || tokens.length === 0) return <>{text}</>;
  const chars = Array.from(text);
  const foldedStr = chars
    .map((ch) =>
      ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    )
    .join('');

  if (foldedStr.length !== chars.length) {
    return <>{text}</>;
  }

  const mask = new Uint8Array(chars.length);
  for (const rawToken of tokens) {
    const token = normalizeSearchString(rawToken);
    if (token.length < 2) continue;
    let startIdx = 0;
    while (startIdx < foldedStr.length) {
      const matchIdx = foldedStr.indexOf(token, startIdx);
      if (matchIdx === -1) break;
      for (
        let k = matchIdx;
        k < matchIdx + token.length && k < mask.length;
        k += 1
      ) {
        mask[k] = 1;
      }
      startIdx = matchIdx + token.length;
    }
  }

  const segments: Array<{ value: string; hit: boolean }> = [];
  let i = 0;
  while (i < chars.length) {
    const hit = mask[i] === 1;
    let j = i + 1;
    while (j < chars.length && (mask[j] === 1) === hit) j += 1;
    segments.push({ value: chars.slice(i, j).join(''), hit });
    i = j;
  }

  return (
    <>
      {segments.map((seg, idx) =>
        seg.hit ? (
          <mark key={idx} className="ra-highlight-mark">
            {seg.value}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.value}</React.Fragment>
        )
      )}
    </>
  );
}

interface PublicSearchViewProps {
  dataset: PayrollDataset | null;
  publishedDatasets: PayrollDataset[];
  selectedDatasetId: string;
  onSelectDatasetId: (id: string) => void;
  isLoadingDataset?: boolean;
  isAdminAuthenticated: boolean;
  onGoToLogin: () => void;
  onGoToAdminDashboard: () => void;
  onOpenInsights: () => void;
  onSelectServidorDrawer: (servidor: ServidorConsolidado) => void;
}

export const PublicSearchView: React.FC<PublicSearchViewProps> = ({
  dataset,
  publishedDatasets,
  selectedDatasetId,
  onSelectDatasetId,
  isLoadingDataset = false,
  isAdminAuthenticated,
  onGoToLogin,
  onGoToAdminDashboard,
  onOpenInsights,
  onSelectServidorDrawer,
}) => {
  const { isLight, toggleTheme } = usePlatformTheme();
  const {
    searchQuery,
    setSearchQuery,
    trimmedQuery,
    hasActiveSearch,
    isStale,
    selectedOrgao,
    setSelectedOrgao,
    sortBy,
    setSortBy,
    orgaoFacets,
    totalBaseMatches,
    totalMatches,
    matchingServidores,
    hasMore,
    remainingCount,
    loadMore,
    highlightTokens,
    quickExamples,
  } = usePublicSearch(dataset);

  const [expandedRubricasIds, setExpandedRubricasIds] = useState<
    Record<string, boolean>
  >({});
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [legalModalTab, setLegalModalTab] = useState<LegalModalTab | null>(null);
  const [contactModalOpen, setContactModalOpen] = useState<boolean>(false);
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    preloadPortalStage();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Atalho discreto para o gestor abrir a página de acesso: Alt + Shift + G
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (isAdminAuthenticated) {
          onGoToAdminDashboard();
        } else {
          onGoToLogin();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === 'Escape' &&
        searchQuery.length > 0 &&
        !legalModalTab &&
        !contactModalOpen
      ) {
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    searchQuery,
    legalModalTab,
    contactModalOpen,
    setSearchQuery,
    isAdminAuthenticated,
    onGoToAdminDashboard,
    onGoToLogin,
  ]);

  const handleExportPDF = async (srv: ServidorConsolidado) => {
    const key = `${srv.id}:pdf`;
    if (exportingKey) return;
    setExportingKey(key);
    try {
      const { exportSingleServidorPDF } = await import('../utils/exporters');
      exportSingleServidorPDF(srv);
    } finally {
      setExportingKey(null);
    }
  };

  const handleExportCSV = async (srv: ServidorConsolidado) => {
    const key = `${srv.id}:csv`;
    if (exportingKey) return;
    setExportingKey(key);
    try {
      const { exportSingleServidorCSV } = await import('../utils/exporters');
      exportSingleServidorCSV(srv);
    } finally {
      setExportingKey(null);
    }
  };

  const handleCopySearchLink = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const toggleRubricas = (id: string) => {
    setExpandedRubricasIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const searchInputPanel = (
    <div className="glass-panel rounded-2xl border border-[#7ec195]/45 focus-within:border-[#7ec195] focus-within:shadow-[0_0_42px_rgba(126,193,149,0.22)] transition-all">
      <div className="flex items-center px-3 sm:px-4 py-2 sm:py-2.5 gap-3">
        <AppIcon
          name="search"
          size={20}
          withContainer
          containerVariant="active"
          containerSize="md"
          primaryColor="#F3F7F5"
          accentColor="#7ec195"
        />
        <input
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onFocus={() => setIsSearchFocused(true)}
          onBlur={() => setIsSearchFocused(false)}
          placeholder="Nome do servidor, matrícula, cargo ou secretaria..."
          aria-label="Pesquisar pelo nome do servidor, matrícula, cargo ou secretaria"
          autoComplete="off"
          autoFocus
          className="w-full min-h-[40px] bg-transparent border-0 outline-none ring-0 shadow-none appearance-none text-sm sm:text-base font-medium text-[#F3F7F5] placeholder-[#94A8A0]/70 focus:outline-none focus:ring-0"
        />
        {searchQuery.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              searchInputRef.current?.focus();
            }}
            aria-label="Limpar pesquisa"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#94A8A0] hover:text-[#F3F7F5] transition-all active:scale-95 shrink-0"
          >
            <AppIcon name="close" size={16} />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center justify-center min-w-[26px] h-[26px] px-1.5 rounded-lg bg-white/[0.04] border border-white/[0.09] font-mono-num text-[11px] text-[#94A8A0] shrink-0">
            /
          </kbd>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-[#000000] text-[#F3F7F5] flex flex-col justify-between overflow-x-hidden">
      <a
        href="#conteudo-busca"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#7ec195] focus:text-[#06110D] focus:text-xs focus:font-bold"
      >
        Pular para a pesquisa de servidores
      </a>

      {/* CAMADA DE FUNDO: Luzes de Aurora + Textura Editorial Ultraleve */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#000000]"
      >
        <div className="ra-aurora-1 absolute -top-[18%] left-[10%] sm:left-[20%] w-[520px] sm:w-[820px] h-[440px] sm:h-[640px] rounded-full blur-[95px] sm:blur-[135px]" />
        <div className="ra-aurora-2 absolute top-[20%] -right-[14%] sm:right-[4%] w-[480px] sm:w-[740px] h-[460px] sm:h-[660px] rounded-full blur-[100px] sm:blur-[145px]" />
        <div className="ra-aurora-3 absolute -bottom-[20%] -left-[10%] sm:left-[8%] w-[500px] sm:w-[780px] h-[440px] sm:h-[620px] rounded-full blur-[95px] sm:blur-[140px]" />
        <div className="ra-grain-overlay absolute inset-0" />
      </div>

      {/* CABEÇALHO EM VIDRO FOSCO */}
      <header className="no-print glass-bar relative z-30 border-b border-white/[0.08] sticky top-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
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
              <span className="font-heading block text-sm sm:text-base font-bold text-[#F3F7F5] truncate">
                {SITE_CONFIG.platformName}
              </span>
              <span className="block text-[11px] text-[#94A8A0] truncate">
                {SITE_CONFIG.platformSubtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {publishedDatasets.length > 0 && (
              <label className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-[#7ec195]/40 text-xs text-[#94A8A0] transition-colors">
                <AppIcon name="globe" size={14} primaryColor="#7ec195" />
                <span>Mês:</span>
                <select
                  value={selectedDatasetId || dataset?.id || ''}
                  onChange={(e) => onSelectDatasetId(e.target.value)}
                  aria-label="Selecionar mês de referência dos dados públicos"
                  className="bg-transparent border-0 outline-none text-xs font-semibold text-[#F3F7F5] cursor-pointer pr-1"
                >
                  {publishedDatasets.map((ds) => (
                    <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                      {ds.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <a
              href="/insights"
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                e.preventDefault();
                onOpenInsights();
              }}
              className="glass-card min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl border-[#7ec195]/30 hover:border-[#7ec195]/60 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <AppIcon name="sparkles-sample" size={14} primaryColor="#7ec195" />
              <span className="sm:hidden">Insights</span>
              <span className="hidden sm:inline">Insights &amp; Boletins</span>
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isLight}
              aria-label={
                isLight
                  ? 'Alternar para Modo Escuro (Esmeralda)'
                  : 'Alternar para Modo Claro (Branco & Laranja)'
              }
              title={
                isLight
                  ? 'Alternar para Modo Escuro (Esmeralda)'
                  : 'Alternar para Modo Claro (Branco & Laranja)'
              }
              className="glass-card min-h-[40px] inline-flex items-center justify-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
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
                onClick={onGoToAdminDashboard}
                className="min-h-[40px] inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <AppIcon
                  name="dashboard"
                  size={15}
                  primaryColor="#06110D"
                  accentColor="#122620"
                />
                <span>Painel</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CORPO CENTRAL — PESQUISA NOMINAL + PÓRTICO 3D NA BASE */}
      <main id="conteudo-busca" className="relative z-10 flex-1 w-full flex flex-col">
        <div
          className={`relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 transition-all duration-300 ease-out ${
            hasActiveSearch
              ? 'pt-5 sm:pt-7 mb-5 sm:mb-7'
              : 'pt-5 sm:pt-8 pb-1 sm:pb-2'
          }`}
        >
          <div className="text-center max-w-xl mx-auto mb-4 sm:mb-6 ra-reveal">
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-xs font-medium text-[#7ec195] mb-2.5">
              <span>Dados Públicos</span>
              <span aria-hidden="true" className="text-[#94A8A0]">
                ·
              </span>
              {isLoadingDataset ? (
                <span className="text-[#94A8A0]">Carregando base...</span>
              ) : publishedDatasets.length > 0 ? (
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl glass-card border-[#7ec195]/35 hover:border-[#7ec195] text-xs transition-colors cursor-pointer">
                  <span className="text-[11px] text-[#94A8A0] font-normal">
                    Competência:
                  </span>
                  <select
                    value={selectedDatasetId || dataset?.id || ''}
                    onChange={(e) => onSelectDatasetId(e.target.value)}
                    aria-label="Escolher mês dos dados públicos para pesquisa"
                    className="bg-transparent border-0 outline-none text-xs font-bold text-[#7ec195] cursor-pointer"
                  >
                    {publishedDatasets.map((ds) => (
                      <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                        {ds.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="text-[#94A8A0]">Consulta Nominal</span>
              )}
              {dataset && (
                <>
                  <span aria-hidden="true" className="text-[#94A8A0]">
                    ·
                  </span>
                  <span className="font-mono-num text-[#E2EFE9]">
                    {formatInteger(dataset.servidores.length)} servidores
                  </span>
                </>
              )}
            </div>

            <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#F3F7F5] tracking-tight leading-tight">
              Consulta de Servidores
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#94A8A0] leading-relaxed">
              Pesquise por <strong className="text-[#F3F7F5]">nome</strong>,{' '}
              <strong className="text-[#F3F7F5]">matrícula</strong>,{' '}
              <strong className="text-[#F3F7F5]">cargo</strong> ou{' '}
              <strong className="text-[#F3F7F5]">órgão</strong> para consultar
              remuneração, ficha funcional e emitir o extrato em PDF.
            </p>
          </div>

          {/* Barra de Pesquisa com FlameWrap montado imediatamente para resposta instantânea */}
          <div className="max-w-2xl mx-auto relative z-20 ra-reveal">
            <AppErrorBoundary fallback={searchInputPanel} moduleName="FlameWrap">
              <FlameWrap
                color={isLight ? [0.95, 0.38, 0.08] : [0.42, 0.86, 0.62]}
                radius={16}
                height={isSearchFocused || hasActiveSearch ? 64 : 42}
                spread={12}
                intensity={
                  isLight
                    ? isSearchFocused || hasActiveSearch
                      ? 0.58
                      : 0.38
                    : isSearchFocused || hasActiveSearch
                      ? 0.68
                      : 0.44
                }
                speed={0.28}
                scale={0.78}
                sparks={isSearchFocused || hasActiveSearch ? 1.35 : 0.75}
                sparkSize={0.35}
                rim={isLight ? 1.8 : 2.1}
                melt={2.8}
                distortion={6}
                smoke={isLight ? 0.2 : 0.75}
                ember={1.6}
                className="w-full"
              >
                {searchInputPanel}
              </FlameWrap>
            </AppErrorBoundary>

            {trimmedQuery.length === 1 && (
              <p className="mt-2.5 text-center text-xs text-[#94A8A0]">
                Digite pelo menos{' '}
                <strong className="text-[#7ec195]">2 caracteres</strong> para
                buscar.
              </p>
            )}

            {!hasActiveSearch && trimmedQuery.length === 0 && quickExamples.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-[#94A8A0]">
                <span>Exemplos:</span>
                {quickExamples.map((term, idx) => (
                  <React.Fragment key={term}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(term);
                        searchInputRef.current?.focus();
                      }}
                      className="text-[#97d1ae] hover:text-[#F3F7F5] underline-offset-4 hover:underline transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CAMADA 3D INFERIOR: Pórtico Holográfico ASCII de Rodrigues Alves (pré-carregado no boot) */}
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className={
                hasActiveSearch
                  ? 'hidden'
                  : 'relative w-full flex-1 min-h-[250px] sm:min-h-[320px] md:min-h-[360px] lg:min-h-[390px] flex items-end justify-center pb-4'
              }
            >
              <div
                className={`w-[72%] max-w-[680px] h-20 rounded-full blur-xl ${
                  isLight
                    ? 'bg-[radial-gradient(ellipse_at_center,rgba(234,88,12,0.16)_0%,rgba(253,186,116,0.08)_52%,rgba(250,248,245,0)_78%)]'
                    : 'bg-[radial-gradient(ellipse_at_center,rgba(126,193,149,0.22)_0%,rgba(21,51,39,0.10)_52%,rgba(0,0,0,0)_78%)]'
                }`}
              />
            </div>
          }
        >
          <RodriguesAlvesPortalStage isSearching={hasActiveSearch} />
        </Suspense>

        {/* RESULTADOS DA PESQUISA (Exibidos apenas após busca — sempre acima do Pórtico 3D) */}
        {hasActiveSearch && (
          <section
            aria-label="Resultados da Pesquisa"
            className={`relative z-20 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-10 space-y-4 mt-1 transition-opacity duration-200 ${
              isStale ? 'opacity-70' : 'opacity-100'
            }`}
          >
            {/* Cabeçalho de Resultados + Ordenação + Copiar Link */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/[0.08]">
              <div
                role="status"
                aria-live="polite"
                className="text-xs text-[#94A8A0]"
              >
                {isLoadingDataset ? (
                  <span>Carregando base de servidores...</span>
                ) : totalMatches > matchingServidores.length ? (
                  <>
                    Exibindo{' '}
                    <span className="font-mono-num font-bold text-[#7ec195]">
                      {formatInteger(matchingServidores.length)}
                    </span>{' '}
                    de{' '}
                    <span className="font-mono-num font-bold text-[#F3F7F5]">
                      {formatInteger(totalMatches)}
                    </span>{' '}
                    registros para{' '}
                    <strong className="text-[#F3F7F5]">"{trimmedQuery}"</strong>
                  </>
                ) : (
                  <>
                    <span className="font-mono-num font-bold text-[#7ec195]">
                      {formatInteger(matchingServidores.length)}
                    </span>{' '}
                    {matchingServidores.length === 1
                      ? 'registro encontrado'
                      : 'registros encontrados'}{' '}
                    para{' '}
                    <strong className="text-[#F3F7F5]">"{trimmedQuery}"</strong>
                  </>
                )}
              </div>

              {totalBaseMatches > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {totalMatches > 1 && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#94A8A0]">
                      <span className="hidden sm:inline">Ordenar:</span>
                      <select
                        value={sortBy}
                        onChange={(e) =>
                          setSortBy(e.target.value as PublicSearchSort)
                        }
                        aria-label="Ordenar resultados da busca"
                        className="glass-input min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                      >
                        <option value="bruto_desc">Maior Remuneração</option>
                        <option value="bruto_asc">Menor Remuneração</option>
                        <option value="nome_asc">Nome (A–Z)</option>
                      </select>
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={handleCopySearchLink}
                    className="glass-card min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:border-[#7ec195]/50 text-[11px] font-semibold text-[#E2EFE9] transition-all active:scale-95"
                  >
                    <AppIcon
                      name={copiedLink ? 'check' : 'globe'}
                      size={13}
                      primaryColor="#7ec195"
                    />
                    <span>{copiedLink ? 'Link copiado' : 'Copiar link'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Chips Rápidos de Órgão (exibidos quando há resultados em mais de 1 órgão) */}
            {orgaoFacets.length > 1 && (
              <div
                role="group"
                aria-label="Filtrar resultados por órgão"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setSelectedOrgao('ALL')}
                  aria-pressed={selectedOrgao === 'ALL'}
                  className={`min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-semibold transition-all active:scale-95 ${
                    selectedOrgao === 'ALL'
                      ? 'bg-[#7ec195] text-[#06110D]'
                      : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/40'
                  }`}
                >
                  Todos ({formatInteger(totalBaseMatches)})
                </button>
                {orgaoFacets.map((facet) => {
                  const active = selectedOrgao === facet.orgao;
                  return (
                    <button
                      key={facet.orgao}
                      type="button"
                      onClick={() => setSelectedOrgao(facet.orgao)}
                      aria-pressed={active}
                      className={`min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-semibold transition-all active:scale-95 ${
                        active
                          ? 'bg-[#7ec195] text-[#06110D]'
                          : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/40'
                      }`}
                    >
                      {facet.orgao}{' '}
                      <span className="font-mono-num opacity-80">
                        ({formatInteger(facet.count)})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {isLoadingDataset ? (
              <div className="space-y-3" aria-busy="true">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="glass-panel rounded-2xl p-5 space-y-3"
                  >
                    <div className="ra-skeleton h-4 w-48 rounded-lg" />
                    <div className="ra-skeleton h-3 w-72 rounded-lg" />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {Array.from({ length: 4 }).map((__, k) => (
                        <div key={k} className="ra-skeleton h-14 rounded-xl" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : !dataset ? (
              <div className="glass-panel p-8 sm:p-10 rounded-2xl text-center space-y-2.5">
                <div className="flex justify-center">
                  <AppIcon
                    name="alert"
                    size={22}
                    withContainer
                    containerVariant="subtle"
                    containerSize="lg"
                  />
                </div>
                <h2 className="font-heading text-base font-bold text-[#F3F7F5]">
                  Nenhuma competência publicada
                </h2>
                <p className="text-xs text-[#94A8A0] max-w-md mx-auto">
                  A folha de pagamento ainda não foi disponibilizada para consulta
                  pública. Tente novamente mais tarde.
                </p>
              </div>
            ) : matchingServidores.length === 0 ? (
              <div className="glass-panel p-8 sm:p-10 rounded-2xl text-center space-y-2.5">
                <div className="flex justify-center">
                  <AppIcon
                    name="users"
                    size={22}
                    withContainer
                    containerVariant="subtle"
                    containerSize="lg"
                  />
                </div>
                <h2 className="font-heading text-base font-bold text-[#F3F7F5]">
                  Nenhum servidor encontrado
                </h2>
                <p className="text-xs text-[#94A8A0] max-w-md mx-auto">
                  Não localizamos registros para "{trimmedQuery}". Confira a grafia ou
                  busque pelo primeiro nome ou matrícula.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {matchingServidores.map((srv, idx) => {
                  const situacaoCat = classifySituacao(srv.situacao);
                  const situacaoTextColor =
                    situacaoCat === 'ativo'
                      ? 'text-[#4ADE80]'
                      : situacaoCat === 'afastado'
                        ? 'text-[#FBBF24]'
                        : 'text-[#F87171]';

                  const descontosRetidos = Math.max(
                    0,
                    srv.remuneracaoBruta - srv.remuneracaoLiquida
                  );
                  const pctLiquido =
                    srv.remuneracaoBruta > 0
                      ? (srv.remuneracaoLiquida / srv.remuneracaoBruta) * 100
                      : 0;

                  const detailedRubricas = hasDetailedRubricas(srv.rubricas);
                  const isRubricasOpen =
                    detailedRubricas &&
                    (matchingServidores.length === 1 ||
                      Boolean(expandedRubricasIds[srv.id]));

                  return (
                    <article
                      key={srv.id}
                      style={{
                        animationDelay: `${Math.min(idx, 6) * 35}ms`,
                      }}
                      className="glass-panel ra-reveal ra-card-interactive rounded-2xl hover:border-[#7ec195]/45 transition-all overflow-hidden"
                    >
                      {/* Cabeçalho Limpo do Servidor */}
                      <div className="p-4 sm:p-6 border-b border-white/[0.07] flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
                          <div className="hidden sm:block shrink-0 mt-0.5">
                            <AppIcon
                              name="xray"
                              size={20}
                              withContainer
                              containerVariant="active"
                              containerSize="md"
                            />
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#94A8A0]">
                              <span className="font-mono-num font-bold text-[#7ec195]">
                                Mat.{' '}
                                <HighlightedText
                                  text={srv.matricula}
                                  tokens={highlightTokens}
                                />
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${situacaoTextColor}`}>
                                {srv.situacao}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{srv.vinculo}</span>
                            </div>

                            <h2 className="font-heading text-base sm:text-xl font-bold text-[#F3F7F5] leading-snug">
                              <HighlightedText
                                text={srv.nome}
                                tokens={highlightTokens}
                              />
                            </h2>

                            <p className="text-xs sm:text-sm text-[#94A8A0]">
                              <strong className="text-[#E2EFE9] font-medium">
                                <HighlightedText
                                  text={srv.cargo}
                                  tokens={highlightTokens}
                                />
                              </strong>
                              {srv.nivelSalarial &&
                                srv.nivelSalarial !== '-' &&
                                srv.nivelSalarial !== 'N/A' && (
                                  <span className="font-mono-num text-[#7ec195]">
                                    {' '}
                                    · Nível {srv.nivelSalarial}
                                  </span>
                                )}
                            </p>
                          </div>
                        </div>

                        {/* Botões de Exportação e Raio-X */}
                        <div className="grid grid-cols-3 sm:flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleExportPDF(srv)}
                            disabled={exportingKey !== null}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-60 text-[#06110D] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
                          >
                            <AppIcon
                              name="pdf"
                              size={15}
                              primaryColor="#06110D"
                              accentColor="#122620"
                            />
                            <span>
                              {exportingKey === `${srv.id}:pdf`
                                ? 'Gerando...'
                                : 'PDF'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExportCSV(srv)}
                            disabled={exportingKey !== null}
                            className="glass-card min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl hover:border-[#7ec195]/45 disabled:opacity-60 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
                          >
                            <AppIcon name="csv" size={15} />
                            <span>
                              {exportingKey === `${srv.id}:csv`
                                ? 'Gerando...'
                                : 'CSV'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectServidorDrawer(srv)}
                            className="glass-card-accent min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl hover:border-[#7ec195] text-[#7ec195] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
                          >
                            <AppIcon name="xray" size={15} primaryColor="#7ec195" />
                            <span>Raio-X</span>
                          </button>
                        </div>
                      </div>

                      {/* Quadro Financeiro e Lotação */}
                      <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          <div className="glass-card p-3 sm:p-3.5 rounded-xl">
                            <span className="text-[11px] text-[#94A8A0] block">
                              Base Contratual
                            </span>
                            <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#F3F7F5]">
                              {formatBRL(srv.remuneracaoContratual)}
                            </strong>
                          </div>

                          <div className="glass-card p-3 sm:p-3.5 rounded-xl border-[#7ec195]/25">
                            <span className="text-[11px] text-[#7ec195] font-medium block">
                              Remuneração Bruta
                            </span>
                            <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#F3F7F5]">
                              {formatBRL(srv.remuneracaoBruta)}
                            </strong>
                          </div>

                          <div className="glass-card p-3 sm:p-3.5 rounded-xl">
                            <span className="text-[11px] text-[#94A8A0] block">
                              Descontos
                            </span>
                            <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#E2EFE9]">
                              {formatBRL(descontosRetidos)}
                            </strong>
                          </div>

                          <div className="glass-card-accent p-3 sm:p-3.5 rounded-xl">
                            <span className="text-[11px] text-[#7ec195] font-semibold block">
                              Remuneração Líquida
                            </span>
                            <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#7ec195]">
                              {formatBRL(srv.remuneracaoLiquida)}
                            </strong>
                          </div>
                        </div>

                        {/* Dados Funcionais em Linha Limpa */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 py-2.5 px-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] text-xs">
                          <div className="min-w-0">
                            <span className="text-[11px] text-[#94A8A0] block">
                              Órgão
                            </span>
                            <strong className="text-[#F3F7F5] font-medium truncate block">
                              <HighlightedText
                                text={srv.orgao}
                                tokens={highlightTokens}
                              />
                            </strong>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] text-[#94A8A0] block">
                              Lotação
                            </span>
                            <strong className="text-[#F3F7F5] font-medium truncate block">
                              <HighlightedText
                                text={srv.lotacao}
                                tokens={highlightTokens}
                              />
                            </strong>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] text-[#94A8A0] block">
                              Retenção Líquida / RGPS
                            </span>
                            <strong className="font-mono-num text-[#7ec195] font-medium block">
                              {formatPercent(pctLiquido)} ·{' '}
                              {formatBRL(srv.contribEmpregadoRGPS)}
                            </strong>
                          </div>
                        </div>

                        {/* Rubricas Expansíveis (ou aviso limpo quando a base é consolidada) */}
                        {detailedRubricas ? (
                          <div className="glass-card rounded-xl overflow-hidden">
                            <button
                              type="button"
                              onClick={() => toggleRubricas(srv.id)}
                              aria-expanded={isRubricasOpen}
                              className="w-full min-h-[44px] px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.03] text-left transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <AppIcon
                                  name="list"
                                  size={15}
                                  primaryColor="#7ec195"
                                />
                                <span className="text-xs font-semibold text-[#F3F7F5]">
                                  Rubricas ({srv.rubricas.length})
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-[#7ec195] font-semibold">
                                <span className="font-mono-num">
                                  {formatBRL(srv.totalRubricasValor)}
                                </span>
                                <span className="text-[11px]">
                                  {isRubricasOpen ? 'Ocultar ▲' : 'Detalhar ▼'}
                                </span>
                              </div>
                            </button>

                            {isRubricasOpen && (
                              <div className="px-3.5 sm:px-4 pb-3 border-t border-white/[0.06] divide-y divide-white/[0.05]">
                                {srv.rubricas.map((rub, rIdx) => (
                                  <div
                                    key={`${rub.linhaOriginal}-${rIdx}`}
                                    className="py-2 flex items-center justify-between gap-3 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-mono-num text-[11px] text-[#94A8A0] mr-2">
                                        #{rub.linhaOriginal}
                                      </span>
                                      <span className="font-medium text-[#F3F7F5]">
                                        {rub.descricao}
                                      </span>
                                    </div>
                                    <strong className="font-mono-num font-semibold text-[#7ec195] shrink-0">
                                      {formatBRL(rub.valor)}
                                    </strong>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="px-3.5 py-2 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-between gap-2 text-[11px] text-[#94A8A0]">
                            <span>
                              Competência publicada em formato consolidado (sem abertura
                              individual de rubricas no CSV oficial).
                            </span>
                            <button
                              type="button"
                              onClick={() => onSelectServidorDrawer(srv)}
                              className="text-[#7ec195] hover:underline font-semibold whitespace-nowrap shrink-0"
                            >
                              Ver ficha completa →
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}

                {/* Paginação Progressiva (+25) */}
                {hasMore && (
                  <div className="pt-2 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={loadMore}
                      className="glass-card-accent min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl hover:border-[#7ec195] text-xs font-bold text-[#7ec195] transition-all active:scale-[0.98]"
                    >
                      <span>
                        Carregar mais {Math.min(25, remainingCount)} registros
                      </span>
                      <span className="font-mono-num opacity-80">
                        ({formatInteger(remainingCount)} restantes)
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {/* RODAPÉ EM VIDRO FOSCO — FAQ COLAPSÁVEL (GEO/E-E-A-T), CANAL DE CONTATO E LINKS LGPD */}
      <footer className="no-print glass-bar relative z-20 border-t border-white/[0.08] px-4 sm:px-6 py-3.5 text-xs text-[#94A8A0]">
        <div className="max-w-6xl mx-auto flex flex-col gap-2.5">
          {/* Faixa 0: Perguntas Frequentes & Metodologia (recolhida por padrão — zero poluição visual, alta indexação SEO/GEO) */}
          <details className="group pb-2 border-b border-white/[0.06]">
            <summary className="list-none cursor-pointer flex items-center justify-between gap-2 text-[11px] font-semibold text-[#E2EFE9] hover:text-[#7ec195] transition-colors select-none">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon
                  name="globe"
                  size={13}
                  primaryColor="#7ec195"
                  accentColor="#7ec195"
                />
                <span>
                  Perguntas Frequentes &amp; Metodologia (LAI, LGPD e Custo Total)
                </span>
              </span>
              <span className="text-[10px] font-mono-num text-[#94A8A0] group-open:text-[#7ec195]">
                <span className="group-open:hidden">Expandir ▾</span>
                <span className="hidden group-open:inline">Recolher ▴</span>
              </span>
            </summary>

            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 pb-1">
              {PUBLIC_FAQ_ITEMS.map((item) => (
                <article
                  key={item.question}
                  className="glass-card rounded-xl p-3 space-y-1 text-left"
                >
                  <h2 className="text-xs font-bold text-[#F3F7F5] leading-snug">
                    {item.question}
                  </h2>
                  <p className="text-[11px] text-[#94A8A0] leading-relaxed">
                    {item.answer}
                  </p>
                </article>
              ))}
            </div>

            {dataset?.importedAt && (
              <p className="mt-1.5 text-[10px] text-[#94A8A0] text-right">
                Última atualização da base ativa ({dataset.label}):{' '}
                <time dateTime={dataset.importedAt} className="font-mono-num text-[#E2EFE9]">
                  {new Date(dataset.importedAt).toLocaleDateString('pt-BR')}
                </time>
              </p>
            )}
          </details>

          {/* Faixa 1: Canal Aberto (Dicas, Sugestões, Críticas e Denúncias) */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06] text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-0.5 text-[11px]">
              <AppIcon
                name="mail"
                size={14}
                primaryColor="#7ec195"
                accentColor="#7ec195"
              />
              <span className="text-[#E2EFE9] font-semibold">
                Canal Aberto:
              </span>
              <span className="text-[#94A8A0]">
                Envie dicas, sugestões, críticas ou denúncias diretamente pela nossa central de contato.
              </span>
            </div>

            <button
              type="button"
              onClick={() => setContactModalOpen(true)}
              className="glass-card-accent min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl hover:border-[#7ec195] text-[11px] font-bold text-[#7ec195] transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AppIcon
                name="mail"
                size={13}
                primaryColor="#7ec195"
                accentColor="#7ec195"
              />
              <span>Canal Aberto · Enviar e-mail</span>
            </button>
          </div>

          {/* Faixa 2: Aviso Independente + Links LGPD */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-2 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-0.5 text-[11px]">
              <AppIcon
                name="shield-tax"
                size={14}
                primaryColor="#7ec195"
                accentColor="#7ec195"
              />
              <span className="text-[#E2EFE9] font-medium">
                Plataforma independente
              </span>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <span className="text-[#94A8A0]">
                Dados públicos extraídos do Portal da Transparência de Rodrigues Alves (AC)
              </span>
            </div>

            <nav
              aria-label="Navegação editorial e informações legais"
              className="flex flex-wrap items-center justify-center md:justify-end gap-x-2.5 gap-y-1 text-[11px]"
            >
              <a
                href="/insights"
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  ) {
                    return;
                  }
                  e.preventDefault();
                  onOpenInsights();
                }}
                className="text-[#97d1ae] hover:text-[#F3F7F5] underline-offset-4 hover:underline transition-colors cursor-pointer font-semibold"
              >
                Insights &amp; Boletins
              </a>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <button
                type="button"
                onClick={() => setLegalModalTab('fonte')}
                className="text-[#97d1ae] hover:text-[#F3F7F5] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Fonte dos Dados
              </button>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <button
                type="button"
                onClick={() => setLegalModalTab('lgpd')}
                className="text-[#97d1ae] hover:text-[#F3F7F5] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                LGPD & Privacidade
              </button>
              <span aria-hidden="true" className="text-white/20">
                ·
              </span>
              <button
                type="button"
                onClick={() => setLegalModalTab('responsabilidade')}
                className="text-[#97d1ae] hover:text-[#F3F7F5] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Responsabilidade
              </button>
              {!isAdminAuthenticated && (
                <button
                  type="button"
                  onClick={onGoToLogin}
                  aria-label="Acesso restrito"
                  className="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-md text-[#94A8A0] opacity-20 hover:opacity-75 transition-opacity cursor-pointer"
                >
                  <AppIcon name="lock" size={11} primaryColor="currentColor" />
                </button>
              )}
            </nav>
          </div>
        </div>
      </footer>

      {/* Modal Completo de Fonte Oficial, LGPD e Termo de Responsabilidade (Sob Demanda) */}
      {legalModalTab !== null && (
        <Suspense fallback={null}>
          <LegalTransparencyModal
            isOpen={legalModalTab !== null}
            initialTab={legalModalTab}
            dataset={dataset}
            onClose={() => setLegalModalTab(null)}
          />
        </Suspense>
      )}

      {/* Modal do Canal Aberto de Contato (Sob Demanda) */}
      {contactModalOpen && (
        <Suspense fallback={null}>
          <ContactChannelModal
            isOpen={contactModalOpen}
            onClose={() => setContactModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
