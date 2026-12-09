import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const EPHEMERAL_FLAG_KEY = 'ra_auth_ephemeral_session_v1';

let useEphemeralStorage = false;
if (typeof window !== 'undefined') {
  try {
    useEphemeralStorage = window.sessionStorage.getItem(EPHEMERAL_FLAG_KEY) === '1';
  } catch {
    useEphemeralStorage = false;
  }
}

/**
 * Controla se a sessão do Supabase Auth fica persistida no localStorage
 * ("Manter sessão ativa" marcado) ou restrita à aba atual no sessionStorage (desmarcado).
 */
export function setAuthPersistence(rememberSession: boolean): void {
  useEphemeralStorage = !rememberSession;
  if (typeof window === 'undefined') return;
  try {
    if (useEphemeralStorage) {
      window.sessionStorage.setItem(EPHEMERAL_FLAG_KEY, '1');
    } else {
      window.sessionStorage.removeItem(EPHEMERAL_FLAG_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const adaptiveAuthStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const fromSession = window.sessionStorage.getItem(key);
      if (fromSession !== null) return fromSession;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    try {
      if (useEphemeralStorage) {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(key);
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  },
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'ra_transparencia_supabase_auth_v1',
        storage: adaptiveAuthStorage,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Serviço de dados indisponível no momento.');
  }
  return supabase;
}

/**
 * Cliente isolado sem persistência usado apenas para revalidar a senha atual
 * antes de ações sensíveis (sem sobrescrever nem rebaixar a sessão aal2 ativa).
 */
export function createEphemeralAuthClient(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error('Serviço de dados indisponível no momento.');
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
