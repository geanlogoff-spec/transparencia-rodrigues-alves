export type AppRoute = 'public' | 'admin';

export const PUBLIC_ROUTE_PATH = '/';
export const ADMIN_ROUTE_PATH = '/gestor';

function normalizePathname(rawPath: string): string {
  const cleaned = (rawPath || '/').trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
}

/**
 * Resolve qual módulo da plataforma corresponde ao pathname atual da URL.
 * Aceita exclusivamente `/gestor` para o painel administrativo; qualquer outro
 * caminho desconhecido (incluindo `/admin`, `/login`, `/painel`) é direcionado
 * para a consulta pública (`/`).
 */
export function resolveRouteFromPathname(pathname: string): AppRoute {
  const norm = normalizePathname(pathname);
  if (norm === ADMIN_ROUTE_PATH) {
    return 'admin';
  }
  return 'public';
}

/**
 * Normaliza qualquer caminho desconhecido para `/` sem recarregar a página,
 * mantendo apenas `/` e `/gestor` como rotas válidas.
 */
export function normalizeCurrentRouteUrl(): AppRoute {
  if (typeof window === 'undefined') return 'public';
  const route = resolveRouteFromPathname(window.location.pathname);
  const norm = normalizePathname(window.location.pathname);

  if (route === 'public' && norm !== PUBLIC_ROUTE_PATH) {
    window.history.replaceState(null, '', PUBLIC_ROUTE_PATH);
  } else if (route === 'admin' && window.location.pathname !== ADMIN_ROUTE_PATH) {
    window.history.replaceState(null, '', ADMIN_ROUTE_PATH);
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
