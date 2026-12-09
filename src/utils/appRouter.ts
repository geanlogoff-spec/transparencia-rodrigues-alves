export type AppRoute = 'public' | 'insights' | 'admin';

export const PUBLIC_ROUTE_PATH = '/';
export const INSIGHTS_ROUTE_PATH = '/insights';
export const ADMIN_ROUTE_PATH = '/gestor';

function normalizePathname(rawPath: string): string {
  const cleaned = (rawPath || '/').trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
}

/**
 * Extrai o slug de um artigo/boletim em `/insights/<slug>`.
 */
export function extractInsightSlugFromPathname(pathname: string): string | null {
  const norm = normalizePathname(pathname);
  if (!norm.startsWith(`${INSIGHTS_ROUTE_PATH}/`)) return null;
  const slug = norm.slice(INSIGHTS_ROUTE_PATH.length + 1).split('/')[0]?.trim();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return null;
  return slug;
}

/**
 * Resolve qual módulo da plataforma corresponde ao pathname atual da URL.
 * Aceita exclusivamente `/`, `/insights` (e `/insights/:slug`) e `/gestor`;
 * qualquer outro caminho desconhecido (incluindo `/admin`, `/login`, `/painel`)
 * é direcionado para a consulta pública (`/`).
 */
export function resolveRouteFromPathname(pathname: string): AppRoute {
  const norm = normalizePathname(pathname);
  if (norm === ADMIN_ROUTE_PATH) {
    return 'admin';
  }
  if (
    norm === INSIGHTS_ROUTE_PATH ||
    norm.startsWith(`${INSIGHTS_ROUTE_PATH}/`)
  ) {
    return 'insights';
  }
  return 'public';
}

/**
 * Normaliza qualquer caminho desconhecido para `/` sem recarregar a página,
 * mantendo apenas `/`, `/insights` (com slug opcional) e `/gestor` como rotas válidas.
 */
export function normalizeCurrentRouteUrl(): AppRoute {
  if (typeof window === 'undefined') return 'public';
  const route = resolveRouteFromPathname(window.location.pathname);
  const norm = normalizePathname(window.location.pathname);

  if (route === 'public' && norm !== PUBLIC_ROUTE_PATH) {
    window.history.replaceState(null, '', PUBLIC_ROUTE_PATH);
  } else if (route === 'admin' && window.location.pathname !== ADMIN_ROUTE_PATH) {
    window.history.replaceState(null, '', ADMIN_ROUTE_PATH);
  } else if (route === 'insights') {
    const slug = extractInsightSlugFromPathname(window.location.pathname);
    const canonical = slug ? `${INSIGHTS_ROUTE_PATH}/${slug}` : INSIGHTS_ROUTE_PATH;
    if (window.location.pathname !== canonical) {
      window.history.replaceState(null, '', canonical);
    }
  }
  return route;
}

/**
 * Navega entre `/`, `/insights` (com slug opcional) e `/gestor` usando History API.
 */
export function navigateToAppRoute(
  route: AppRoute,
  options?: { replace?: boolean; search?: string; insightSlug?: string | null }
): void {
  if (typeof window === 'undefined') return;
  let targetPath = PUBLIC_ROUTE_PATH;
  if (route === 'admin') {
    targetPath = ADMIN_ROUTE_PATH;
  } else if (route === 'insights') {
    const cleanSlug = options?.insightSlug?.trim();
    targetPath = cleanSlug
      ? `${INSIGHTS_ROUTE_PATH}/${cleanSlug}`
      : INSIGHTS_ROUTE_PATH;
  }
  const search =
    options?.search ?? (route === 'public' ? window.location.search : '');
  const nextUrl = `${targetPath}${search}`;
  const currentUrl = `${window.location.pathname}${window.location.search}`;

  if (currentUrl === nextUrl) return;

  if (options?.replace) {
    window.history.replaceState(null, '', nextUrl);
  } else {
    window.history.pushState(null, '', nextUrl);
  }
}
