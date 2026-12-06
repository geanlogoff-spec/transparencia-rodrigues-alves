export type AppRoute = 'public' | 'admin';

export const PUBLIC_ROUTE_PATH = '/';
export const ADMIN_ROUTE_PATH = '/gestor';

const ADMIN_ALIASES = new Set(['/gestor', '/admin', '/login', '/painel']);

function normalizePathname(rawPath: string): string {
  const cleaned = (rawPath || '/').trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
}

/**
 * Resolve qual módulo da plataforma corresponde ao pathname atual da URL.
 * Aceita `/gestor` (rota oficial) e aliases `/admin`, `/login`, `/painel`.
 */
export function resolveRouteFromPathname(pathname: string): AppRoute {
  const norm = normalizePathname(pathname);
  if (
    ADMIN_ALIASES.has(norm) ||
    norm.startsWith('/gestor/') ||
    norm.startsWith('/admin/')
  ) {
    return 'admin';
  }
  return 'public';
}

/**
 * Normaliza aliases como `/admin` ou `/login` para `/gestor` sem recarregar a página.
 */
export function normalizeCurrentRouteUrl(): AppRoute {
  if (typeof window === 'undefined') return 'public';
  const route = resolveRouteFromPathname(window.location.pathname);
  const norm = normalizePathname(window.location.pathname);

  if (route === 'admin' && norm !== ADMIN_ROUTE_PATH) {
    window.history.replaceState(
      null,
      '',
      `${ADMIN_ROUTE_PATH}${window.location.search}${window.location.hash}`
    );
  }
  return route;
}

/**
 * Navega entre `/` (Consulta Pública) e `/gestor` (Login / Painel Gestor) usando History API.
 */
export function navigateToAppRoute(
  route: AppRoute,
  options?: { replace?: boolean; search?: string }
): void {
  if (typeof window === 'undefined') return;
  const targetPath = route === 'admin' ? ADMIN_ROUTE_PATH : PUBLIC_ROUTE_PATH;
  const search = options?.search ?? (route === 'public' ? window.location.search : '');
  const nextUrl = `${targetPath}${search}`;
  const currentUrl = `${window.location.pathname}${window.location.search}`;

  if (currentUrl === nextUrl) return;

  if (options?.replace) {
    window.history.replaceState(null, '', nextUrl);
  } else {
    window.history.pushState(null, '', nextUrl);
  }
}
