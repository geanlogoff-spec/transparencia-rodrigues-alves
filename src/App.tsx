/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  Suspense,
  lazy,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { AppIcon, MinimalisticIconName } from './components/AppIcon';
import {
  ConfirmActionModal,
  ConfirmActionRequest,
} from './components/ConfirmActionModal';
import { GlobalFilterBar } from './components/GlobalFilterBar';
import type { StandardizedUploadItem } from './components/ImportView';
import { KpiCardsGrid } from './components/KpiCardsGrid';
import { ModuleSkeleton } from './components/ModuleSkeleton';
import { preloadPortalStage, PublicSearchView } from './components/PublicSearchView';
import { ServerDrawer } from './components/ServerDrawer';
import {
  ToastItem,
  ToastNotificationStack,
  ToastVariant,
} from './components/ToastNotificationStack';
import { usePlatformTheme } from './context/ThemeContext';

const AdminAccessModal = lazy(() =>
  import('./components/AdminAccessModal').then((m) => ({ default: m.AdminAccessModal }))
);
const ChartsSection = lazy(() =>
  import('./components/ChartsSection').then((m) => ({ default: m.ChartsSection }))
);
const ComparisonView = lazy(() =>
  import('./components/ComparisonView').then((m) => ({ default: m.ComparisonView }))
);
const ImportView = lazy(() =>
  import('./components/ImportView').then((m) => ({ default: m.ImportView }))
);
const LoginView = lazy(() =>
  import('./components/LoginView').then((m) => ({ default: m.LoginView }))
);
const OverviewDashboard = lazy(() =>
  import('./components/OverviewDashboard').then((m) => ({ default: m.OverviewDashboard }))
);
const StructureExplorerView = lazy(() =>
  import('./components/StructureExplorerView').then((m) => ({ default: m.StructureExplorerView }))
);
const QuickCommandModal = lazy(() =>
  import('./components/QuickCommandModal').then((m) => ({ default: m.QuickCommandModal }))
);
const ReportsView = lazy(() =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const ServersTable = lazy(() =>
  import('./components/ServersTable').then((m) => ({ default: m.ServersTable }))
);
const AdminInsightsStudioView = lazy(() =>
  import('./components/insights/AdminInsightsStudioView').then((m) => ({
    default: m.AdminInsightsStudioView,
  }))
);
const PublicInsightsView = lazy(() =>
  import('./components/insights/PublicInsightsView').then((m) => ({
    default: m.PublicInsightsView,
  }))
);
import {
  checkCurrentSessionMfaRequirement,
  checkUserIsPlatformAdmin,
  deleteCompetencia,
  fetchCompetenciasList,
  fetchServidoresByCompetencia,
  invalidateCompetenciaCache,
  saveCompetenciaWithServidores,
  setDefaultPublicCompetencia,
  signInAdminWithEmail,
  signOutAdmin,
  toggleCompetenciaPublished,
  updateAdminPassword,
  updateCompetenciaMetadata,
  verifyAdminMfaCode,
} from './services/payrollRepository';
import { isSupabaseConfigured, supabase } from './services/supabaseClient';
import {
  GlobalFilters,
  INITIAL_FILTERS,
  NavigationTab,
  PayrollDataset,
  ServidorConsolidado,
} from './types/payroll';
import { calculateKpiSummary, filterServidores } from './utils/analytics';
import {
  extractInsightSlugFromPathname,
  navigateToAppRoute,
  normalizeCurrentRouteUrl,
  resolveRouteFromPathname,
} from './utils/appRouter';
import {
  buildStandardCompetenciaMeta,
  CompetenciaInput,
  sortDatasetsChronologically,
} from './utils/competencia';
import { parsePayrollCSVFile } from './utils/csvParser';
import { formatBRL, formatInteger } from './utils/formatters';
import { updateRouteSeo } from './utils/seoManager';

type PortalViewMode = 'public' | 'insights' | 'login' | 'admin';

interface NavSectionItem {
  id: NavigationTab;
  label: string;
  shortLabel: string;
  description: string;
  group: 'analise' | 'gestao';
  icon: MinimalisticIconName;
  requiresDataset?: boolean;
}

const NAV_ITEMS: NavSectionItem[] = [
  {
    id: 'overview',
    label: 'Visão Geral',
    shortLabel: 'Painel',
    description: 'Resumo executivo e KPIs',
    group: 'analise',
    icon: 'dashboard',
    requiresDataset: true,
  },
  {
    id: 'structure',
    label: 'Estrutura & Cargos',
    shortLabel: 'Estrutura',
    description: 'Lotações, órgãos e rubricas',
    group: 'analise',
    icon: 'building',
    requiresDataset: true,
  },
  {
    id: 'charts',
    label: 'Análises Gráficas',
    shortLabel: 'Gráficos',
    description: '5 painéis interativos',
    group: 'analise',
    icon: 'charts',
    requiresDataset: true,
  },
  {
    id: 'servers',
    label: 'Servidores & Raio-X',
    shortLabel: 'Servidores',
    description: 'Tabela e ficha individual',
    group: 'analise',
    icon: 'users',
    requiresDataset: true,
  },
  {
    id: 'insights',
    label: 'Insights IA',
    shortLabel: 'Insights',
    description: 'Boletins, IA e flashcards',
    group: 'analise',
    icon: 'sparkles-sample',
    requiresDataset: false,
  },
  {
    id: 'comparison',
    label: 'Comparativo',
    shortLabel: 'Comparar',
    description: 'Evolução entre folhas',
    group: 'gestao',
    icon: 'compare',
    requiresDataset: true,
  },
  {
    id: 'reports',
    label: 'Relatórios & PDF',
    shortLabel: 'Relatórios',
    description: 'Impressão, PDF e Excel',
    group: 'gestao',
    icon: 'report',
    requiresDataset: true,
  },
  {
    id: 'import',
    label: 'Importar CSV',
    shortLabel: 'Arquivos',
    description: 'Upload e competências',
    group: 'gestao',
    icon: 'upload',
    requiresDataset: false,
  },
];

export default function App() {
  const { isLight, toggleTheme } = usePlatformTheme();

  // Base padrão carregada de forma assíncrona (public/data/...) para pintura inicial instantânea
  const [datasets, setDatasets] = useState<PayrollDataset[]>([]);
  const [isLoadingInitialData, setIsLoadingInitialData] = useState<boolean>(true);
  const [activeDatasetId, setActiveDatasetId] = useState<string>('');
  const [publicDatasetId, setPublicDatasetId] = useState<string>('');

  // Controle de Acesso Fail-Closed (somente via Supabase Auth + allowlist admin_profiles + MFA opcional)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(
    isSupabaseConfigured
  );
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [pendingMfaFactorId, setPendingMfaFactorId] = useState<string | null>(null);
  const [portalMode, setPortalMode] = useState<PortalViewMode>(() => {
    const route = normalizeCurrentRouteUrl();
    if (route === 'admin') return 'login';
    if (route === 'insights') return 'insights';
    return 'public';
  });
  const [insightSlug, setInsightSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return extractInsightSlugFromPathname(window.location.pathname);
  });
  const [securityModalOpen, setSecurityModalOpen] = useState<boolean>(false);
  const [quickCommandOpen, setQuickCommandOpen] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<NavigationTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [filters, setFilters] = useState<GlobalFilters>(INITIAL_FILTERS);
  const [selectedServidor, setSelectedServidor] =
    useState<ServidorConsolidado | null>(null);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmRequest, setConfirmRequest] =
    useState<ConfirmActionRequest | null>(null);
  const contentScrollRef = useRef<HTMLDivElement>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showNotification = useCallback(
    (message: string, variant?: ToastVariant, title?: string) => {
      const resolvedVariant: ToastVariant =
        variant ||
        (/^(erro|falha|não foi possível)/i.test(message.trim())
          ? 'error'
          : 'success');
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, variant: resolvedVariant, title },
      ]);
      const durationMs =
        resolvedVariant === 'error' || resolvedVariant === 'warning'
          ? 6500
          : 4500;
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
    },
    []
  );

  const requestConfirm = useCallback((req: ConfirmActionRequest) => {
    setConfirmRequest(req);
  }, []);

  const goToPublicView = useCallback(() => {
    setMobileDrawerOpen(false);
    setSecurityModalOpen(false);
    setQuickCommandOpen(false);
    setInsightSlug(null);
    navigateToAppRoute('public', { search: window.location.pathname === '/' ? window.location.search : '' });
    startTransition(() => {
      setPortalMode('public');
    });
  }, []);

  const goToInsightsView = useCallback((slug?: string) => {
    setMobileDrawerOpen(false);
    setSecurityModalOpen(false);
    setQuickCommandOpen(false);
    const cleanSlug = slug?.trim() || null;
    setInsightSlug(cleanSlug);
    navigateToAppRoute('insights', { insightSlug: cleanSlug });
    startTransition(() => {
      setPortalMode('insights');
    });
  }, []);

  const handleSelectInsightSlug = useCallback((slug: string | null) => {
    setInsightSlug(slug);
    navigateToAppRoute('insights', { insightSlug: slug });
  }, []);

  const goToGestorView = useCallback(() => {
    navigateToAppRoute('admin');
    startTransition(() => {
      setPortalMode(isAdminAuthenticated ? 'admin' : 'login');
    });
  }, [isAdminAuthenticated]);

  // Sincroniza botões Voltar / Avançar do navegador entre `/`, `/insights` e `/gestor`
  useEffect(() => {
    const handlePopState = () => {
      const route = resolveRouteFromPathname(window.location.pathname);
      const nextSlug =
        route === 'insights'
          ? extractInsightSlugFromPathname(window.location.pathname)
          : null;
      setInsightSlug(nextSlug);
      startTransition(() => {
        if (route === 'admin') {
          setPortalMode(isAdminAuthenticated ? 'admin' : 'login');
        } else if (route === 'insights') {
          setPortalMode('insights');
        } else {
          setPortalMode('public');
        }
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAdminAuthenticated]);

  const datasetsRef = useRef<PayrollDataset[]>(datasets);
  useEffect(() => {
    datasetsRef.current = datasets;
  }, [datasets]);

  const ensureDatasetLoaded = useCallback(async (datasetId: string) => {
    if (!isSupabaseConfigured || !datasetId) return;
    const current = datasetsRef.current.find((d) => d.id === datasetId);
    if (!current || current.source !== 'supabase' || current.servidoresLoaded) {
      return;
    }

    try {
      const servidores = await fetchServidoresByCompetencia(datasetId);
      setDatasets((prev) =>
        prev.map((ds) =>
          ds.id === datasetId
            ? {
                ...ds,
                servidores,
                servidoresLoaded: true,
              }
            : ds
        )
      );
    } catch {
      showNotification(
        'Não foi possível carregar os registros desta competência.',
        'error'
      );
    }
  }, [showNotification]);

  const syncDatasetsFromSupabase = useCallback(
    async (opts?: { forceRefreshCache?: boolean; includeAdminFields?: boolean }) => {
      if (!isSupabaseConfigured) return;
      if (opts?.forceRefreshCache) {
        invalidateCompetenciaCache();
      }
      const remoteList = sortDatasetsChronologically(
        await fetchCompetenciasList(Boolean(opts?.includeAdminFields))
      );
      setDatasets(remoteList);

      if (remoteList.length === 0) {
        setActiveDatasetId('');
        setPublicDatasetId('');
        return;
      }

      const published = remoteList.filter((d) => d.publishedInPublic !== false);
      const mesParam = new URLSearchParams(window.location.search).get('mes');
      const matchedPublic =
        (mesParam && published.find((d) => d.competenciaKey === mesParam)) ||
        published.find((d) => d.isDefaultPublic) ||
        published[0] ||
        remoteList[0];

      setActiveDatasetId((prev) =>
        prev && remoteList.some((d) => d.id === prev) ? prev : remoteList[0].id
      );
      setPublicDatasetId((prev) =>
        prev && published.some((d) => d.id === prev) ? prev : matchedPublic.id
      );

      // Carrega imediatamente os servidores da folha pública inicial
      const targetIds = new Set<string>([matchedPublic.id, remoteList[0].id]);
      await Promise.all(
        Array.from(targetIds).map(async (id) => {
          const servidores = await fetchServidoresByCompetencia(
            id,
            Boolean(opts?.forceRefreshCache)
          );
          setDatasets((prev) =>
            prev.map((ds) =>
              ds.id === id
                ? { ...ds, servidores, servidoresLoaded: true }
                : ds
            )
          );
        })
      );
    },
    []
  );

  // Sessão real do Supabase Auth + verificação em public.admin_profiles
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsAuthChecking(false);
      return;
    }

    let active = true;

    const verifySession = async (userId: string | undefined, emailFallback?: string) => {
      if (!userId) {
        if (!active) return;
        setIsAdminAuthenticated(false);
        setAdminEmail(null);
        setPendingMfaFactorId(null);
        setPortalMode((curr) => (curr === 'admin' ? 'login' : curr));
        setIsAuthChecking(false);
        return;
      }

      const check = await checkUserIsPlatformAdmin(userId);
      if (!active) return;

      if (!check.isAdmin) {
        setIsAdminAuthenticated(false);
        setAdminEmail(null);
        setPendingMfaFactorId(null);
        try {
          await signOutAdmin();
        } catch {
          // ignore
        }
        setIsAuthChecking(false);
        return;
      }

      const mfaCheck = await checkCurrentSessionMfaRequirement();
      if (!active) return;

      if (mfaCheck.requiresMfa && mfaCheck.factorId) {
        setIsAdminAuthenticated(false);
        setAdminEmail(check.email || emailFallback || null);
        setPendingMfaFactorId(mfaCheck.factorId);
        if (resolveRouteFromPathname(window.location.pathname) === 'admin') {
          setPortalMode('login');
        }
        setIsAuthChecking(false);
        return;
      }

      setPendingMfaFactorId(null);
      setIsAdminAuthenticated(true);
      setAdminEmail(check.email || emailFallback || null);
      if (resolveRouteFromPathname(window.location.pathname) === 'admin') {
        setPortalMode('admin');
      }
      setIsAuthChecking(false);
    };

    supabase.auth
      .getSession()
      .then(({ data }) => {
        void verifySession(data.session?.user?.id, data.session?.user?.email);
      })
      .catch(() => {
        if (active) setIsAuthChecking(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void verifySession(session?.user?.id, session?.user?.email);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Carregamento inicial: exclusivamente via Supabase PostgreSQL (sem base estática duplicada)
  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      try {
        if (isSupabaseConfigured) {
          await syncDatasetsFromSupabase();
        }
      } catch {
        if (!cancelled) {
          showNotification(
            'Não foi possível carregar os dados no momento. Tente novamente em instantes.',
            'error'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingInitialData(false);
        }
      }
    };

    void loadInitial();

    return () => {
      cancelled = true;
    };
  }, [syncDatasetsFromSupabase, showNotification]);

  // Ao autenticar no painel /gestor, recarrega lista com campos administrativos e folhas ocultas
  useEffect(() => {
    if (!isSupabaseConfigured || !isAdminAuthenticated) return;
    void syncDatasetsFromSupabase({ includeAdminFields: true }).catch(() => {
      // mantém estado atual em caso de oscilação de rede
    });
  }, [isAdminAuthenticated, syncDatasetsFromSupabase]);

  // Timeout automático por inatividade (30 min) no painel /gestor
  useEffect(() => {
    if (!isAdminAuthenticated) return;
    const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
    let lastActivity = Date.now();
    let timerId = 0;

    const resetTimer = () => {
      const now = Date.now();
      if (now - lastActivity < 15_000 && timerId) return;
      lastActivity = now;
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void signOutAdmin().catch(() => {});
        setIsAdminAuthenticated(false);
        setAdminEmail(null);
        setPendingMfaFactorId(null);
        setSecurityModalOpen(false);
        setQuickCommandOpen(false);
        setPortalMode('login');
        showNotification(
          'Sessão encerrada automaticamente por inatividade (30 min).',
          'warning',
          'Sessão expirada'
        );
      }, IDLE_TIMEOUT_MS);
    };

    resetTimer();
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isAdminAuthenticated]);

  // Carregamento sob demanda sempre que o usuário troca o mês ativo ou público
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    if (publicDatasetId) {
      void ensureDatasetLoaded(publicDatasetId);
    }
  }, [publicDatasetId, ensureDatasetLoaded]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    if (activeDatasetId) {
      void ensureDatasetLoaded(activeDatasetId);
    }
  }, [activeDatasetId, ensureDatasetLoaded]);

  useEffect(() => {
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab, portalMode]);

  useEffect(() => {
    if (portalMode !== 'admin' || !isAdminAuthenticated) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [portalMode, isAdminAuthenticated]);

  const activeDataset = useMemo(() => {
    return (
      datasets.find((ds) => ds.id === activeDatasetId) || datasets[0] || null
    );
  }, [datasets, activeDatasetId]);

  const publishedDatasets = useMemo(() => {
    return datasets.filter((ds) => ds.publishedInPublic !== false);
  }, [datasets]);

  const publicDataset = useMemo(() => {
    if (publicDatasetId) {
      const found = publishedDatasets.find((ds) => ds.id === publicDatasetId);
      if (found) return found;
    }
    return publishedDatasets[0] || null;
  }, [publishedDatasets, publicDatasetId]);

  // Atualiza dinamicamente título, canonical e diretiva robots (index em / e /insights, noindex em /gestor)
  useEffect(() => {
    updateRouteSeo({
      mode: portalMode,
      activeMonthLabel: publicDataset?.label ?? null,
      insightSlug,
    });
  }, [portalMode, publicDataset?.label, insightSlug]);

  const handleSelectPublicDatasetId = useCallback(
    (id: string) => {
      setPublicDatasetId(id);
      if (typeof window !== 'undefined' && portalMode === 'public') {
        const chosen = datasets.find((d) => d.id === id);
        if (chosen?.competenciaKey) {
          const url = new URL(window.location.href);
          url.searchParams.set('mes', chosen.competenciaKey);
          window.history.replaceState(null, '', url.toString());
        }
      }
    },
    [datasets, portalMode]
  );

  const filteredServidores = useMemo(() => {
    if (!activeDataset) return [];
    return filterServidores(activeDataset.servidores, filters);
  }, [activeDataset, filters]);

  const kpiSummary = useMemo(() => {
    return calculateKpiSummary(filteredServidores);
  }, [filteredServidores]);

  const totalDatasetKpi = useMemo(() => {
    return calculateKpiSummary(activeDataset ? activeDataset.servidores : []);
  }, [activeDataset]);

  const handleSupabaseLogin = async (
    email: string,
    password: string,
    rememberSession: boolean
  ): Promise<{ requiresMfa: boolean; factorId: string | null }> => {
    const result = await signInAdminWithEmail(email, password, rememberSession);
    setAdminEmail(result.email);

    if (result.requiresMfa && result.factorId) {
      setPendingMfaFactorId(result.factorId);
      setIsAdminAuthenticated(false);
      return { requiresMfa: true, factorId: result.factorId };
    }

    setPendingMfaFactorId(null);
    setIsAdminAuthenticated(true);
    navigateToAppRoute('admin', { replace: true });
    startTransition(() => {
      setPortalMode('admin');
    });
    if (datasets.length > 0 && activeTab === 'import') {
      setActiveTab('overview');
    }
    showNotification('Acesso liberado ao Painel Gestor.');
    return { requiresMfa: false, factorId: null };
  };

  const handleVerifyMfa = async (factorId: string, code: string) => {
    await verifyAdminMfaCode(factorId, code);
    setPendingMfaFactorId(null);
    setIsAdminAuthenticated(true);
    navigateToAppRoute('admin', { replace: true });
    startTransition(() => {
      setPortalMode('admin');
    });
    if (datasets.length > 0 && activeTab === 'import') {
      setActiveTab('overview');
    }
    showNotification('Verificação em 2 etapas confirmada.');
  };

  const handleCancelMfa = () => {
    setPendingMfaFactorId(null);
    setAdminEmail(null);
    void signOutAdmin().catch(() => {});
  };

  const handleUpdateSupabasePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    await updateAdminPassword(currentPassword, newPassword);
    showNotification('Senha atualizada e outras sessões encerradas.');
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      try {
        await signOutAdmin();
      } catch {
        // segue limpeza local
      }
      setAdminEmail(null);
    }
    setPendingMfaFactorId(null);
    setIsAdminAuthenticated(false);
    setSecurityModalOpen(false);
    goToPublicView();
    if (isSupabaseConfigured) {
      void syncDatasetsFromSupabase({ includeAdminFields: false }).catch(() => {
        // ignore
      });
    }
  };

  const requestLogoutConfirmation = () => {
    requestConfirm({
      title: 'Sair do Painel Gestor?',
      description:
        'Sua sessão administrativa neste navegador será encerrada e você voltará para a Consulta Pública.',
      tone: 'warning',
      icon: 'logout',
      confirmLabel: 'Sair da Conta',
      busyLabel: 'Encerrando sessão...',
      details: adminEmail
        ? [{ label: 'Conta ativa', value: adminEmail }]
        : undefined,
      warningNote:
        'Certifique-se de ter salvo rascunhos em edição na aba Insights IA antes de sair.',
      onConfirm: handleLogout,
    });
  };

  const handleUploadStandardizedFiles = async (
    items: StandardizedUploadItem[]
  ) => {
    if (items.length === 0) {
      showNotification('Selecione pelo menos um arquivo .CSV válido.');
      return;
    }

    setIsParsing(true);
    try {
      const persistedDatasets: PayrollDataset[] = [];
      const idsToReplace = new Set<string>();

      for (const item of items) {
        const parsedDs = await parsePayrollCSVFile(item.file, {
          competencia: item.competencia,
          publishedInPublic: item.publishedInPublic,
        });

        if (isSupabaseConfigured) {
          const saved = await saveCompetenciaWithServidores(
            parsedDs,
            item.replaceExistingId
          );
          persistedDatasets.push(saved);
        } else {
          persistedDatasets.push(parsedDs);
        }

        if (item.replaceExistingId) {
          idsToReplace.add(item.replaceExistingId);
        }
      }

      setDatasets((prev) => {
        const kept = prev.filter((d) => !idsToReplace.has(d.id));
        return sortDatasetsChronologically([...persistedDatasets, ...kept]);
      });

      const newestImported = sortDatasetsChronologically(persistedDatasets)[0];
      setActiveDatasetId(newestImported.id);
      if (newestImported.publishedInPublic !== false) {
        setPublicDatasetId(newestImported.id);
      }
      setFilters(INITIAL_FILTERS);
      setMobileDrawerOpen(false);

      const totalUnique = persistedDatasets.reduce(
        (acc, d) => acc + d.servidores.length,
        0
      );
      showNotification(
        isSupabaseConfigured
          ? `${persistedDatasets.length} competência(s) gravada(s) no Supabase: ${formatInteger(
              totalUnique
            )} servidores consolidados.`
          : `${persistedDatasets.length} competência(s) padronizada(s) e importada(s): ${formatInteger(
              totalUnique
            )} servidores consolidados.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao ler arquivo CSV.';
      showNotification(`Erro na importação: ${msg}`);
    } finally {
      setIsParsing(false);
    }
  };

  const handleUpdateDatasetCompetencia = async (
    id: string,
    competencia: CompetenciaInput
  ) => {
    const stdMeta = buildStandardCompetenciaMeta(competencia);
    try {
      if (isSupabaseConfigured) {
        await updateCompetenciaMetadata(id, competencia);
      }
      setDatasets((prev) =>
        sortDatasetsChronologically(
          prev.map((ds) =>
            ds.id === id
              ? {
                  ...ds,
                  label: stdMeta.label,
                  fileName: stdMeta.standardFileName,
                  competenciaMonth: stdMeta.competenciaMonth,
                  competenciaYear: stdMeta.competenciaYear,
                  folhaType: stdMeta.folhaType,
                  competenciaKey: stdMeta.competenciaKey,
                }
              : ds
          )
        )
      );
      showNotification(
        `Competência padronizada para ${stdMeta.label} (${stdMeta.standardFileName}).`,
        'success',
        'Competência atualizada'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Falha ao atualizar competência.';
      showNotification(`Erro ao padronizar: ${msg}`, 'error', 'Falha ao atualizar');
    }
  };

  const handleToggleDatasetPublic = async (id: string) => {
    const target = datasets.find((ds) => ds.id === id);
    if (!target) return;
    const nextPublished = target.publishedInPublic === false;

    try {
      if (isSupabaseConfigured) {
        await toggleCompetenciaPublished(id, nextPublished);
      }
      setDatasets((prev) => {
        const next = prev.map((ds) =>
          ds.id === id
            ? {
                ...ds,
                publishedInPublic: nextPublished,
                isDefaultPublic: nextPublished ? ds.isDefaultPublic : false,
              }
            : ds
        );
        if (!nextPublished && publicDatasetId === id) {
          const nextPub = next.find((ds) => ds.publishedInPublic !== false);
          setPublicDatasetId(nextPub?.id || '');
        }
        return next;
      });
      showNotification(
        nextPublished
          ? `${target.label} agora está visível na Consulta Pública.`
          : `${target.label} foi ocultada da Consulta Pública (somente painel).`,
        nextPublished ? 'success' : 'warning',
        nextPublished ? 'Competência publicada' : 'Competência ocultada'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao alterar visibilidade.';
      showNotification(`Erro: ${msg}`, 'error', 'Falha ao alterar visibilidade');
    }
  };

  const handleSetDefaultPublicDataset = async (id: string) => {
    try {
      if (isSupabaseConfigured) {
        await setDefaultPublicCompetencia(id);
      }
      setPublicDatasetId(id);
      setDatasets((prev) =>
        prev.map((ds) => ({
          ...ds,
          isDefaultPublic: ds.id === id,
          publishedInPublic: ds.id === id ? true : ds.publishedInPublic,
        }))
      );
      showNotification(
        'Competência padrão da Página de Consulta Pública atualizada.',
        'success',
        'Padrão público atualizado'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Falha ao definir folha padrão.';
      showNotification(`Erro: ${msg}`, 'error', 'Falha ao atualizar padrão');
    }
  };

  const handleLoadSampleData = async () => {
    setIsParsing(true);
    try {
      if (!isSupabaseConfigured) {
        showNotification('Banco de dados indisponível no momento.');
        return;
      }
      await syncDatasetsFromSupabase({ forceRefreshCache: true });
      setFilters(INITIAL_FILTERS);
      setActiveTab('overview');
      setMobileDrawerOpen(false);
      showNotification('Bases sincronizadas novamente com o banco de dados.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao sincronizar bases.';
      showNotification(`Erro ao sincronizar base: ${msg}`);
    } finally {
      setIsParsing(false);
    }
  };

  const handleRemoveDataset = async (id: string) => {
    try {
      if (isSupabaseConfigured) {
        await deleteCompetencia(id);
      }
      setDatasets((prev) => {
        const next = prev.filter((d) => d.id !== id);
        if (activeDatasetId === id) {
          setActiveDatasetId(next[0]?.id || '');
        }
        if (publicDatasetId === id) {
          const nextPub = next.find((d) => d.publishedInPublic !== false);
          setPublicDatasetId(nextPub?.id || '');
        }
        if (next.length === 0) {
          setActiveTab('import');
        }
        return next;
      });
      showNotification(
        isSupabaseConfigured
          ? 'Competência removida permanentemente do Supabase.'
          : 'Arquivo CSV removido.',
        'success',
        'Competência excluída'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao remover competência.';
      showNotification(`Erro ao remover: ${msg}`, 'error', 'Falha na exclusão');
    }
  };

  const handleNavigate = (tab: NavigationTab) => {
    setActiveTab(tab);
    setMobileDrawerOpen(false);
  };

  // 1. RENDERIZAÇÃO DA PÁGINA DE CONSULTA PÚBLICA INDIVIDUAL (Padrão ao abrir)
  if (portalMode === 'public') {
    const isPublicMonthLoading =
      isLoadingInitialData || publicDataset?.servidoresLoaded === false;
    return (
      <>
        <PublicSearchView
          dataset={publicDataset}
          publishedDatasets={publishedDatasets}
          selectedDatasetId={publicDataset?.id || ''}
          onSelectDatasetId={handleSelectPublicDatasetId}
          isLoadingDataset={isPublicMonthLoading}
          isAdminAuthenticated={isAdminAuthenticated}
          onGoToLogin={goToGestorView}
          onGoToAdminDashboard={goToGestorView}
          onOpenInsights={() => goToInsightsView()}
          onSelectServidorDrawer={setSelectedServidor}
        />
        <ServerDrawer
          servidor={selectedServidor}
          onClose={() => setSelectedServidor(null)}
        />
      </>
    );
  }

  // 1B. RENDERIZAÇÃO DA PÁGINA EDITORIAL PÚBLICA (/insights e /insights/:slug)
  if (portalMode === 'insights') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#000000] flex items-center justify-center text-xs text-[#94A8A0]">
            Carregando Insights &amp; Boletins...
          </div>
        }
      >
        <PublicInsightsView
          initialSlug={insightSlug}
          isAdminAuthenticated={isAdminAuthenticated}
          onBackToSearch={goToPublicView}
          onGoToAdmin={goToGestorView}
          onSelectSlug={handleSelectInsightSlug}
        />
      </Suspense>
    );
  }

  // 2. RENDERIZAÇÃO DA PÁGINA DE LOGIN RESTRITO (Se não autenticado ou em modo login)
  if (portalMode === 'login' || !isAdminAuthenticated) {
    if (isAuthChecking) {
      return (
        <div className="min-h-screen bg-[#000000] flex items-center justify-center text-xs text-[#94A8A0]">
          Verificando sessão segura...
        </div>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#000000] flex items-center justify-center text-xs text-[#94A8A0]">
            Carregando acesso administrativo...
          </div>
        }
      >
        <LoginView
          authAvailable={isSupabaseConfigured}
          pendingMfaFactorId={pendingMfaFactorId}
          onAuthenticate={handleSupabaseLogin}
          onVerifyMfa={handleVerifyMfa}
          onCancelMfa={handleCancelMfa}
          onBackToPublicSearch={goToPublicView}
        />
      </Suspense>
    );
  }

  // 3. RENDERIZAÇÃO DA DASHBOARD ADMINISTRATIVA PRIVADA
  const currentTabInfo =
    NAV_ITEMS.find((i) => i.id === activeTab) || NAV_ITEMS[NAV_ITEMS.length - 1];

  const showGlobalFilters =
    activeDataset !== null &&
    (activeTab === 'overview' ||
      activeTab === 'structure' ||
      activeTab === 'charts' ||
      activeTab === 'servers' ||
      activeTab === 'reports');

  const getNavCounter = (itemId: NavigationTab): string | null => {
    if (!activeDataset) return itemId === 'import' ? '0' : null;
    switch (itemId) {
      case 'servers':
        return formatInteger(filteredServidores.length);
      case 'charts':
        return '5';
      case 'comparison':
        return `${datasets.length}`;
      case 'import':
        return `${datasets.length}`;
      default:
        return null;
    }
  };

  const renderSidebarNavContent = (isCollapsed: boolean) => {
    const analiseGroup = NAV_ITEMS.filter((i) => i.group === 'analise');
    const gestaoGroup = NAV_ITEMS.filter((i) => i.group === 'gestao');

    const renderGroup = (title: string, items: NavSectionItem[]) => (
      <div className="space-y-1">
        {!isCollapsed && (
          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold text-[#94A8A0] tracking-tight">
            {title}
          </p>
        )}
        {items.map((item) => {
          const isDisabled =
            Boolean(item.requiresDataset) && datasets.length === 0;
          const isActive = activeTab === item.id;
          const isHovered = hoveredNav === item.id;
          const counter = getNavCounter(item.id);

          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              aria-current={isActive ? 'page' : undefined}
              onMouseEnter={() => setHoveredNav(item.id)}
              onMouseLeave={() => setHoveredNav(null)}
              onClick={() => handleNavigate(item.id)}
              title={isCollapsed ? `${item.label} — ${item.description}` : undefined}
              className={`group w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors duration-150 ${
                isActive
                  ? 'glass-dock-pill text-[#F3F7F5] font-semibold'
                  : isDisabled
                    ? 'opacity-35 cursor-not-allowed text-[#94A8A0] border border-transparent'
                    : 'text-[#94A8A0] hover:text-[#F3F7F5] hover:bg-white/[0.04] border border-transparent'
              } ${isCollapsed ? 'justify-center' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <AppIcon
                  name={item.icon}
                  size={17}
                  isHovered={isHovered || isActive}
                  withContainer
                  containerVariant={isActive ? 'active' : 'subtle'}
                  containerSize="sm"
                  primaryColor={isActive ? '#7ec195' : '#E2EFE9'}
                  accentColor="#7ec195"
                />
                {!isCollapsed && (
                  <div className="min-w-0">
                    <span
                      className={`block text-xs font-semibold truncate ${
                        isActive ? 'text-[#7ec195]' : 'text-[#F3F7F5]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="block text-[11px] text-[#94A8A0] truncate">
                      {item.description}
                    </span>
                  </div>
                )}
              </div>

              {!isCollapsed && counter !== null && (
                <span
                  className={`font-mono-num text-[11px] font-semibold shrink-0 ${
                    isActive ? 'text-[#7ec195]' : 'text-[#94A8A0]'
                  }`}
                >
                  {counter}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );

    return (
      <div className="space-y-3">
        {renderGroup('Análise', analiseGroup)}
        <div className="border-t border-white/[0.06] my-2" />
        {renderGroup('Gestão & Saídas', gestaoGroup)}
      </div>
    );
  };

  return (
    <div className="print-flow-reset relative min-h-screen md:h-screen md:overflow-hidden flex bg-[#000000] text-[#F3F7F5] overflow-x-hidden">
      <a
        href="#conteudo-painel"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#7ec195] focus:text-[#06110D] focus:text-xs focus:font-bold"
      >
        Pular para o conteúdo do painel
      </a>

      {/* Brilho Ambiental + Textura Editorial Discreta na Dashboard */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-44 left-[20%] w-[640px] h-[360px] rounded-full bg-[#7ec195]/[0.06] blur-[140px]" />
        <div className="absolute bottom-[-160px] right-[8%] w-[520px] h-[320px] rounded-full bg-[#153327]/30 blur-[130px]" />
        <div className="ra-grain-overlay absolute inset-0" />
      </div>

      {/* BARRA LATERAL DESKTOP FIXA EM VIDRO FOSCO */}
      <aside
        aria-label="Navegação Principal Desktop"
        className={`no-print hidden md:flex h-screen glass-bar border-r flex-col justify-between shrink-0 z-40 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[84px]' : 'w-72'
        }`}
      >
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {/* Identidade Institucional + Botão Maximizar/Minimizar */}
          {sidebarCollapsed ? (
            <div className="py-3 px-2 border-b border-white/[0.07] flex flex-col items-center gap-2">
              <AppIcon
                name="brand"
                size={20}
                withContainer
                containerVariant="active"
                containerSize="md"
              />
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expandir barra lateral"
                title="Expandir menu lateral"
                className="glass-card w-10 h-8 flex items-center justify-center rounded-xl text-[#94A8A0] hover:text-[#7ec195] hover:border-[#7ec195]/50 transition-colors cursor-pointer"
              >
                <AppIcon name="chevron-right" size={16} primaryColor="currentColor" />
              </button>
            </div>
          ) : (
            <div className="h-16 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <AppIcon
                  name="brand"
                  size={20}
                  withContainer
                  containerVariant="active"
                  containerSize="md"
                />
                <div className="min-w-0">
                  <span className="font-heading block text-sm font-bold text-[#F3F7F5] truncate">
                    Rodrigues Alves
                  </span>
                  <span className="block text-[11px] text-[#7ec195] truncate">
                    Painel Gestor
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Recolher barra lateral"
                title="Recolher menu lateral"
                className="glass-card w-8 h-8 flex items-center justify-center rounded-xl text-[#94A8A0] hover:text-[#7ec195] hover:border-[#7ec195]/50 transition-colors shrink-0 cursor-pointer"
              >
                <AppIcon name="chevron-left" size={16} primaryColor="currentColor" />
              </button>
            </div>
          )}

          {/* Seletor Rápido da Competência Ativa */}
          {!sidebarCollapsed && (
            <div className="px-3 pt-3">
              {activeDataset ? (
                <div className="glass-card-accent p-3 rounded-xl">
                  <div className="flex items-center justify-between text-[11px] text-[#94A8A0]">
                    <span className="font-medium">Competência Ativa</span>
                    <span className="font-mono-num font-semibold text-[#7ec195]">
                      {datasets.length} {datasets.length === 1 ? 'CSV' : 'CSVs'}
                    </span>
                  </div>
                  {datasets.length > 1 ? (
                    <select
                      value={activeDataset.id}
                      onChange={(e) => setActiveDatasetId(e.target.value)}
                      className="glass-input mt-1.5 w-full px-2.5 py-2 text-xs leading-normal font-bold rounded-lg text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                    >
                      {datasets.map((ds) => (
                        <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                          {ds.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p
                      className="mt-1 text-xs font-bold text-[#F3F7F5] truncate"
                      title={activeDataset.label}
                    >
                      {activeDataset.label}
                    </p>
                  )}
                  <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
                    <span className="text-[#94A8A0]">Folha Bruta</span>
                    <strong className="font-mono-num text-[#7ec195]">
                      {formatBRL(kpiSummary.totalBruto)}
                    </strong>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleLoadSampleData}
                  className="glass-card-accent w-full p-3 rounded-xl text-left transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#7ec195]">
                    <AppIcon name="sparkles-sample" size={16} />
                    <span>Carregar Exemplo</span>
                  </div>
                  <p className="text-[11px] text-[#94A8A0] mt-0.5">
                    2 competências de Rodrigues Alves
                  </p>
                </button>
              )}
            </div>
          )}

          <nav className={sidebarCollapsed ? 'px-2 py-3' : 'p-3'}>
            {renderSidebarNavContent(sidebarCollapsed)}
          </nav>
        </div>

        {/* Rodapé da Barra Lateral */}
        <div className="p-3 border-t border-white/[0.07] space-y-2">
          {!sidebarCollapsed ? (
            <>
              <button
                type="button"
                onMouseEnter={preloadPortalStage}
                onFocus={preloadPortalStage}
                onClick={goToPublicView}
                className="glass-card w-full px-3 py-2 rounded-xl hover:border-[#7ec195]/45 text-xs font-semibold text-[#F3F7F5] flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2">
                  <AppIcon name="globe" size={15} primaryColor="#7ec195" />
                  <span>Consulta Pública</span>
                </span>
                <AppIcon name="chevron-right" size={14} />
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(true)}
                  className="glass-card flex-1 px-2.5 py-2 rounded-xl hover:border-white/[0.15] text-[11px] font-semibold text-[#94A8A0] hover:text-[#F3F7F5] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <AppIcon name="key" size={14} />
                  <span>Senha</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Encerrar sessão"
                  className="px-2.5 py-2 rounded-xl bg-[#281111]/75 hover:bg-[#3B1717] border border-[#F87171]/30 text-[11px] font-semibold text-[#F87171] flex items-center justify-center gap-1 transition-colors"
                >
                  <AppIcon
                    name="logout"
                    size={14}
                    primaryColor="#F87171"
                    accentColor="#F87171"
                  />
                  <span>Sair</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={goToPublicView}
                title="Consulta Pública"
                className="glass-card w-10 h-10 flex items-center justify-center text-[#7ec195] hover:border-[#7ec195]/45 rounded-xl transition-colors"
              >
                <AppIcon name="globe" size={17} primaryColor="#7ec195" />
              </button>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                title="Segurança e Senha"
                className="glass-card w-10 h-10 flex items-center justify-center text-[#94A8A0] hover:text-[#F3F7F5] rounded-xl transition-colors"
              >
                <AppIcon name="key" size={16} />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Sair"
                className="w-10 h-10 flex items-center justify-center text-[#F87171] bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 rounded-xl transition-colors"
              >
                <AppIcon
                  name="logout"
                  size={17}
                  primaryColor="#F87171"
                  accentColor="#F87171"
                />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* DRAWER LATERAL MOBILE EM VIDRO FOSCO */}
      {mobileDrawerOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex"
          onClick={() => setMobileDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Menu Mobile"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel w-80 max-w-[86vw] h-full border-r border-white/[0.1] flex flex-col justify-between overflow-y-auto"
          >
            <div>
              <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <AppIcon
                    name="brand"
                    size={18}
                    withContainer
                    containerVariant="active"
                    containerSize="sm"
                  />
                  <div>
                    <span className="font-heading block text-sm font-bold text-[#F3F7F5]">
                      Rodrigues Alves
                    </span>
                    <span className="block text-[10px] text-[#7ec195]">
                      Painel Gestor
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Fechar menu"
                  className="glass-card min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#F3F7F5]"
                >
                  <AppIcon name="close" size={16} />
                </button>
              </div>

              <div className="p-3 border-b border-white/[0.08]">
                {activeDataset ? (
                  <div className="glass-card-accent p-3 rounded-xl">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Competência ({datasets.length} CSVs)
                    </span>
                    {datasets.length > 1 ? (
                      <select
                        value={activeDataset.id}
                        onChange={(e) => setActiveDatasetId(e.target.value)}
                        className="glass-input mt-1.5 w-full px-2.5 py-2 text-xs font-bold rounded-lg text-[#F3F7F5]"
                      >
                        {datasets.map((ds) => (
                          <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                            {ds.label} ({ds.servidores.length} serv.)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <strong className="text-xs font-bold text-[#F3F7F5] block mt-1">
                        {activeDataset.label}
                      </strong>
                    )}
                    <div className="mt-2 pt-2 border-t border-white/[0.08] flex justify-between text-xs">
                      <span className="text-[#94A8A0]">Folha Bruta</span>
                      <strong className="font-mono-num text-[#7ec195]">
                        {formatBRL(kpiSummary.totalBruto)}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleLoadSampleData}
                    className="w-full p-3 rounded-xl bg-[#7ec195] text-xs font-bold text-[#06110D] flex items-center justify-center gap-2"
                  >
                    <AppIcon
                      name="sparkles-sample"
                      size={16}
                      primaryColor="#06110D"
                      accentColor="#122620"
                    />
                    <span>Carregar Exemplo</span>
                  </button>
                )}
              </div>

              <nav className="p-3">{renderSidebarNavContent(false)}</nav>
            </div>

            <div className="p-3 border-t border-white/[0.08] space-y-2">
              <button
                type="button"
                onClick={goToPublicView}
                className="glass-card-accent w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold text-[#7ec195] flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <AppIcon name="globe" size={16} />
                  <span>Consulta Pública</span>
                </span>
                <AppIcon name="chevron-right" size={14} />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setSecurityModalOpen(true);
                  }}
                  className="glass-card min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[#F3F7F5] flex items-center justify-center gap-1.5"
                >
                  <AppIcon name="key" size={14} />
                  <span>Senha</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#281111]/80 border border-[#F87171]/40 text-xs font-semibold text-[#F87171] flex items-center justify-center gap-1.5"
                >
                  <AppIcon
                    name="logout"
                    size={14}
                    primaryColor="#F87171"
                    accentColor="#F87171"
                  />
                  <span>Sair</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ÁREA PRINCIPAL DE CONTEÚDO */}
      <div className="print-flow-reset relative z-10 flex-1 min-w-0 flex flex-col md:h-screen md:overflow-hidden pb-24 md:pb-0">
        {/* Top Bar Fixa em Vidro Fosco */}
        <header className="no-print glass-bar h-14 md:h-16 shrink-0 border-b px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 md:static z-40">
          <div className="flex items-center gap-2 sm:gap-2.5 text-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Abrir menu"
              className="glass-card md:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#F3F7F5] shrink-0"
            >
              <AppIcon name="menu" size={18} disableHoverAnimation />
            </button>

            <span className="text-[#94A8A0] hidden lg:inline whitespace-nowrap">
              Painel Privado
            </span>
            <span className="text-[#94A8A0] hidden lg:inline" aria-hidden="true">
              /
            </span>
            <span className="font-heading font-bold text-[#F3F7F5] truncate sm:hidden">
              {currentTabInfo.shortLabel}
            </span>
            <span className="font-heading font-bold text-[#F3F7F5] truncate hidden sm:inline">
              {currentTabInfo.label}
            </span>

            {activeDataset && (
              <>
                <span className="text-[#94A8A0] hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                {datasets.length > 1 ? (
                  <select
                    value={activeDataset.id}
                    onChange={(e) => setActiveDatasetId(e.target.value)}
                    aria-label="Selecionar competência"
                    className="bg-[#122920]/90 border border-[#7ec195]/40 hidden sm:inline-block px-2.5 py-1.5 text-xs leading-normal font-semibold rounded-lg text-[#7ec195] focus:outline-none focus:border-[#7ec195] max-w-[230px] truncate"
                  >
                    {datasets.map((ds) => (
                      <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                        {ds.label} ({ds.servidores.length} serv.)
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="hidden sm:inline text-xs font-medium text-[#7ec195] truncate">
                    {activeDataset.label}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickCommandOpen(true)}
              title="Busca rápida de servidores, órgãos e abas (Ctrl+K)"
              aria-label="Abrir busca rápida do painel (Ctrl+K)"
              className="glass-card min-h-[38px] inline-flex items-center gap-2 px-2.5 sm:px-3 py-2 text-xs font-medium text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/45 rounded-xl transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <AppIcon name="search" size={14} primaryColor="#7ec195" />
              <span className="hidden xl:inline">Busca rápida</span>
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.09] font-mono-num text-[10px] text-[#94A8A0]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              aria-pressed={isLight}
              onClick={() => {
                toggleTheme();
                showNotification(
                  isLight
                    ? 'Tema alterado para Escuro Esmeralda.'
                    : 'Tema alterado para Claro (Branco & Laranja).'
                );
              }}
              title={
                isLight
                  ? 'Alternar para Modo Escuro (Esmeralda)'
                  : 'Alternar para Modo Claro (Branco & Laranja)'
              }
              className="glass-card min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F3F7F5] hover:border-[#7ec195]/45 rounded-xl transition-colors whitespace-nowrap"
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
              <span className="hidden md:inline">
                {isLight ? 'Modo Escuro' : 'Modo Branco'}
              </span>
            </button>

            <button
              type="button"
              onClick={goToPublicView}
              title="Abrir Consulta Pública"
              className="glass-card min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F3F7F5] hover:border-[#7ec195]/45 rounded-xl transition-colors whitespace-nowrap"
            >
              <AppIcon name="globe" size={15} primaryColor="#7ec195" />
              <span className="hidden sm:inline">Consulta Pública</span>
            </button>

            <button
              type="button"
              onClick={() => setSecurityModalOpen(true)}
              title="Segurança & Acesso"
              className="glass-card min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F3F7F5] hover:border-[#7ec195]/45 rounded-xl transition-colors whitespace-nowrap"
            >
              <AppIcon name="key" size={15} />
              <span className="hidden lg:inline">Segurança</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('import')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <AppIcon
                name="upload"
                size={15}
                primaryColor="#06110D"
                accentColor="#122620"
              />
              <span className="hidden sm:inline">Importar CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>

            <button
              type="button"
              onClick={requestLogoutConfirmation}
              title="Sair"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-2 text-xs font-semibold text-[#F87171] bg-[#281111]/75 hover:bg-[#3B1717] border border-[#F87171]/30 rounded-xl transition-colors shrink-0 cursor-pointer"
              aria-label="Sair do Painel Privado"
            >
              <AppIcon
                name="logout"
                size={15}
                primaryColor="#F87171"
                accentColor="#F87171"
              />
            </button>
          </div>
        </header>

        {/* Área Exclusivamente Rolável das Abas no Desktop */}
        <div
          ref={contentScrollRef}
          className="print-flow-reset flex-1 md:overflow-y-auto overflow-x-hidden flex flex-col"
        >
          {/* Viewport Principal */}
          <main id="conteudo-painel" className="flex-1 p-3.5 sm:p-6 max-w-[1440px] w-full mx-auto">
          {showGlobalFilters && activeDataset && (
            <GlobalFilterBar
              servidores={activeDataset.servidores}
              filteredCount={filteredServidores.length}
              filters={filters}
              onChangeFilters={setFilters}
            />
          )}

          <AppErrorBoundary
            moduleName={currentTabInfo.label}
            resetKey={activeTab}
          >
            <Suspense
              fallback={
                <ModuleSkeleton
                  variant={activeTab === 'servers' ? 'table' : 'dashboard'}
                />
              }
            >
              {(isLoadingInitialData && datasets.length === 0) ||
              (activeTab !== 'import' &&
                activeTab !== 'comparison' &&
                activeTab !== 'insights' &&
                activeDataset?.servidoresLoaded === false) ? (
                <ModuleSkeleton
                  variant={activeTab === 'servers' ? 'table' : 'dashboard'}
                />
              ) : activeTab === 'insights' ? (
                <AdminInsightsStudioView
                  activeDataset={activeDataset}
                  datasets={datasets}
                  onNotify={showNotification}
                  onRequestConfirm={requestConfirm}
                  onOpenPublicInsights={(slug) => goToInsightsView(slug)}
                />
              ) : activeTab === 'import' || !activeDataset ? (
                <ImportView
                  datasets={datasets}
                  activeDatasetId={activeDataset?.id || ''}
                  isParsing={isParsing}
                  onUploadStandardizedFiles={handleUploadStandardizedFiles}
                  onUpdateDatasetCompetencia={handleUpdateDatasetCompetencia}
                  onToggleDatasetPublic={handleToggleDatasetPublic}
                  onLoadSampleData={handleLoadSampleData}
                  onSelectDataset={(id) => setActiveDatasetId(id)}
                  onRemoveDataset={handleRemoveDataset}
                  onGoToDashboard={() => handleNavigate('overview')}
                  onRequestConfirm={requestConfirm}
                />
              ) : activeTab === 'overview' ? (
                <OverviewDashboard
                  dataset={activeDataset}
                  servidores={filteredServidores}
                  kpi={kpiSummary}
                  totalDatasetKpi={totalDatasetKpi}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onNavigate={handleNavigate}
                  onSelectServidor={setSelectedServidor}
                  onNotify={showNotification}
                />
              ) : activeTab === 'structure' ? (
                <StructureExplorerView
                  dataset={activeDataset}
                  servidores={filteredServidores}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onSelectServidor={setSelectedServidor}
                  onOpenReportsForFilter={(nextFilters) => {
                    setFilters(nextFilters);
                    handleNavigate('reports');
                  }}
                  onNotify={showNotification}
                />
              ) : activeTab === 'charts' ? (
                <div className="space-y-6 ra-reveal">
                  <ChartsSection
                    servidores={filteredServidores}
                    kpi={kpiSummary}
                    filters={filters}
                    onChangeFilters={setFilters}
                    compactMode={false}
                  />
                </div>
              ) : activeTab === 'servers' ? (
                <div className="space-y-6 ra-reveal">
                  <KpiCardsGrid kpi={kpiSummary} />
                  <ServersTable
                    servidores={filteredServidores}
                    onSelectServidor={setSelectedServidor}
                  />
                </div>
              ) : activeTab === 'comparison' ? (
                <ComparisonView
                  datasets={datasets}
                  onEnsureDatasetLoaded={(id) => {
                    void ensureDatasetLoaded(id);
                  }}
                  onGoToImport={() => handleNavigate('import')}
                  onSelectServidor={setSelectedServidor}
                />
              ) : (
                <ReportsView
                  dataset={activeDataset}
                  filteredServidores={filteredServidores}
                  kpi={kpiSummary}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onNotify={showNotification}
                  onSelectServidor={setSelectedServidor}
                />
              )}
            </Suspense>
          </AppErrorBoundary>
          </main>

          {/* Rodapé em Vidro Fosco */}
          <footer className="no-print glass-bar border-t px-4 sm:px-6 py-3.5 text-xs text-[#94A8A0] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mt-auto">
            <span>
              Plataforma Independente · Análise sobre Dados Públicos de Rodrigues Alves (AC)
            </span>
            <span className="text-[11px] text-[#7ec195]">
              Consolidação por Matrícula + Entidade · LAI & LGPD
            </span>
          </footer>
        </div>
      </div>

      {/* BARRA INFERIOR MOBILE FLUTUANTE EM GLASSMORPHISM ELEGANTE (Sem piscada ao trocar de aba) */}
      {(() => {
        const mobileTabIds: NavigationTab[] = [
          'overview',
          'servers',
          'charts',
          'insights',
          'reports',
        ];
        const mobileItems = mobileTabIds
          .map((id) => NAV_ITEMS.find((n) => n.id === id))
          .filter((n): n is NavSectionItem => Boolean(n));
        const activeIdx = Math.max(
          0,
          mobileItems.findIndex((item) => item.id === activeTab)
        );
        const showPill = mobileItems.some((item) => item.id === activeTab);

        return (
          <nav
            aria-label="Navegação Rápida Mobile"
            className="no-print glass-dock md:hidden fixed bottom-2.5 left-3 right-3 z-30 rounded-2xl p-1.5"
          >
            <div className="relative grid grid-cols-5 items-center">
              {showPill && (
                <div
                  aria-hidden="true"
                  style={{
                    width: '20%',
                    transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
                  }}
                  className="pointer-events-none absolute inset-y-0 left-0 px-0.5 transition-transform duration-200 ease-out will-change-transform"
                >
                  <div className="glass-dock-pill w-full h-full rounded-xl" />
                </div>
              )}

              {mobileItems.map((item) => {
                const isDisabled =
                  Boolean(item.requiresDataset) && datasets.length === 0;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isDisabled}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavigate(item.id)}
                    className={`relative z-10 h-12 flex flex-col items-center justify-center rounded-xl transition-colors duration-150 touch-manipulation select-none [-webkit-tap-highlight-color:transparent] focus:outline-none ${
                      isActive
                        ? 'text-[#E8FFF3] font-semibold'
                        : isDisabled
                          ? 'opacity-35 text-[#94A8A0]'
                          : 'text-[#94A8A0] active:text-[#F3F7F5]'
                    }`}
                  >
                    <AppIcon
                      name={item.icon}
                      size={18}
                      disableHoverAnimation
                      primaryColor={isActive ? '#b0e0c7' : '#D2E2DA'}
                      accentColor="#7ec195"
                    />
                    <span
                      className={`text-[10px] leading-tight mt-0.5 truncate max-w-[64px] transition-colors duration-150 ${
                        isActive ? 'text-[#97d1ae] font-bold' : ''
                      }`}
                    >
                      {item.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        );
      })()}

      {/* Modal de Segurança, Senha e Competência Pública */}
      {securityModalOpen && (
        <Suspense fallback={null}>
          <AdminAccessModal
            isOpen={securityModalOpen}
            onClose={() => setSecurityModalOpen(false)}
            authenticatedEmail={adminEmail}
            onUpdateSupabasePassword={handleUpdateSupabasePassword}
            datasets={publishedDatasets.length > 0 ? publishedDatasets : datasets}
            publicDatasetId={publicDataset?.id || ''}
            onSelectPublicDatasetId={handleSetDefaultPublicDataset}
            onOpenPublicView={goToPublicView}
            onLogout={requestLogoutConfirmation}
            onRequestConfirm={requestConfirm}
            onNotify={showNotification}
          />
        </Suspense>
      )}

      {/* Paleta de Busca Rápida Global (Ctrl+K / ⌘K) */}
      {quickCommandOpen && (
        <Suspense fallback={null}>
          <QuickCommandModal
            isOpen={quickCommandOpen}
            onClose={() => setQuickCommandOpen(false)}
            servidores={activeDataset ? activeDataset.servidores : []}
            isLight={isLight}
            onSelectServidor={setSelectedServidor}
            onFilterByOrgao={(orgao) => {
              setFilters({ ...INITIAL_FILTERS, orgao: [orgao] });
              setActiveTab('overview');
              showNotification(`Filtro aplicado ao órgão: ${orgao}`);
            }}
            onNavigateTab={handleNavigate}
            onToggleTheme={() => {
              toggleTheme();
              showNotification(
                isLight
                  ? 'Tema alterado para Escuro Esmeralda.'
                  : 'Tema alterado para Claro (Branco & Laranja).'
              );
            }}
            onOpenPublicSearch={goToPublicView}
          />
        </Suspense>
      )}

      {/* Drawer Raio-X do Servidor */}
      <ServerDrawer
        servidor={selectedServidor}
        onClose={() => setSelectedServidor(null)}
      />

      {/* Modal Global de Confirmação de Ações Críticas */}
      <ConfirmActionModal
        request={confirmRequest}
        onClose={() => setConfirmRequest(null)}
      />

      {/* Pilha Global de Notificações Flutuantes (Sempre Visível) */}
      <ToastNotificationStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
