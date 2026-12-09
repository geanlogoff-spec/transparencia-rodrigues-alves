import React, { useEffect, useRef, useState } from 'react';
import { SITE_CONFIG } from '../config/siteConfig';
import { usePlatformTheme } from '../context/ThemeContext';
import { AppIcon } from './AppIcon';

interface LoginViewProps {
  authAvailable: boolean;
  pendingMfaFactorId?: string | null;
  onAuthenticate: (
    identifier: string,
    password: string,
    rememberSession: boolean
  ) => Promise<{ requiresMfa: boolean; factorId: string | null }>;
  onVerifyMfa: (factorId: string, code: string) => Promise<void>;
  onCancelMfa?: () => void;
  onBackToPublicSearch: () => void;
}

const LOCKOUT_STORAGE_KEY = 'ra_login_lockout_until_v2';
const ATTEMPTS_STORAGE_KEY = 'ra_login_failed_attempts_v2';

function computeLockoutSecondsForAttempts(attempts: number): number {
  if (attempts >= 10) return 300; // 5 min
  if (attempts >= 8) return 120; // 2 min
  if (attempts >= 5) return 30; // 30s
  return 0;
}

function readDualStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return (
      window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key)
    );
  } catch {
    return null;
  }
}

function writeDualStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
    window.sessionStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function clearDualStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function getRemainingLockoutSeconds(): number {
  const raw = readDualStorage(LOCKOUT_STORAGE_KEY);
  if (!raw) return 0;
  const until = Number.parseInt(raw, 10);
  if (!Number.isFinite(until)) return 0;
  const diff = Math.ceil((until - Date.now()) / 1000);
  return diff > 0 ? diff : 0;
}

function loadFailedAttempts(): number {
  const raw = readDualStorage(ATTEMPTS_STORAGE_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export const LoginView: React.FC<LoginViewProps> = ({
  authAvailable,
  pendingMfaFactorId = null,
  onAuthenticate,
  onVerifyMfa,
  onCancelMfa,
  onBackToPublicSearch,
}) => {
  const { isLight, toggleTheme } = usePlatformTheme();
  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(
    pendingMfaFactorId
  );
  const [mfaCode, setMfaCode] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberSession, setRememberSession] = useState<boolean>(true);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [failedAttempts, setFailedAttempts] = useState<number>(() =>
    loadFailedAttempts()
  );
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(() =>
    getRemainingLockoutSeconds()
  );

  const identifierInputRef = useRef<HTMLInputElement>(null);
  const mfaInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pendingMfaFactorId) {
      setMfaFactorId(pendingMfaFactorId);
    }
  }, [pendingMfaFactorId]);

  useEffect(() => {
    if (mfaFactorId) {
      mfaInputRef.current?.focus();
    } else {
      identifierInputRef.current?.focus();
    }
  }, [mfaFactorId]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      const next = getRemainingLockoutSeconds();
      setLockoutSeconds(next);
      if (next <= 0) {
        clearDualStorage(LOCKOUT_STORAGE_KEY);
        setErrorMessage(null);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handlePasswordKeyCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const triggerError = (msg: string) => {
    setErrorMessage(msg);
    setShakeKey((k) => k + 1);
  };

  const resetLockout = () => {
    setFailedAttempts(0);
    setLockoutSeconds(0);
    clearDualStorage(LOCKOUT_STORAGE_KEY);
    clearDualStorage(ATTEMPTS_STORAGE_KEY);
  };

  const recordFailedAttempt = (customMessage?: string) => {
    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    writeDualStorage(ATTEMPTS_STORAGE_KEY, String(nextAttempts));

    const duration = computeLockoutSecondsForAttempts(nextAttempts);
    if (duration > 0) {
      const until = Date.now() + duration * 1000;
      writeDualStorage(LOCKOUT_STORAGE_KEY, String(until));
      setLockoutSeconds(duration);
      triggerError(
        `Muitas tentativas incorretas. Aguarde ${duration}s para tentar novamente.`
      );
    } else {
      triggerError(customMessage || 'E-mail ou senha inválidos.');
    }
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (lockoutSeconds > 0) {
      triggerError(`Aguarde ${lockoutSeconds}s antes de tentar novamente.`);
      return;
    }

    if (!authAvailable) {
      triggerError('Serviço de autenticação indisponível no momento.');
      return;
    }

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier || !password) {
      triggerError('Informe e-mail e senha para continuar.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const result = await onAuthenticate(
        cleanIdentifier,
        password,
        rememberSession
      );
      if (result.requiresMfa && result.factorId) {
        setMfaFactorId(result.factorId);
        setMfaCode('');
        setPassword('');
      } else {
        resetLockout();
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'E-mail ou senha inválidos.';
      recordFailedAttempt(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !mfaFactorId) return;

    if (lockoutSeconds > 0) {
      triggerError(`Aguarde ${lockoutSeconds}s antes de tentar novamente.`);
      return;
    }

    const cleanCode = mfaCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      triggerError('Digite os 6 dígitos do aplicativo autenticador.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onVerifyMfa(mfaFactorId, cleanCode);
      resetLockout();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Código 2FA inválido ou expirado.';
      recordFailedAttempt(msg);
      setMfaCode('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelMfaStep = () => {
    setMfaFactorId(null);
    setMfaCode('');
    setErrorMessage(null);
    onCancelMfa?.();
  };

  const isLocked = lockoutSeconds > 0;

  return (
    <div className="relative min-h-screen bg-[#000000] text-[#F3F7F5] flex flex-col justify-between overflow-x-hidden">
      {/* Fundo animado suave (Modo Escuro & Modo Claro) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#000000]"
      >
        <div className="ra-login-grid absolute -inset-12" />
        <div className="ra-login-orb-1 absolute -top-[16%] left-[10%] w-[460px] sm:w-[680px] h-[380px] sm:h-[540px] rounded-full blur-[88px] sm:blur-[125px]" />
        <div className="ra-login-orb-2 absolute -bottom-[14%] right-[8%] w-[440px] sm:w-[640px] h-[360px] sm:h-[520px] rounded-full blur-[92px] sm:blur-[130px]" />
        <div className="ra-login-orb-3 absolute top-[32%] left-[52%] -translate-x-1/2 w-[340px] sm:w-[500px] h-[300px] sm:h-[420px] rounded-full blur-[95px] sm:blur-[135px]" />
        <div className="ra-login-ring-1" />
        <div className="ra-login-ring-2" />
        <div className="ra-grain-overlay absolute inset-0" />
      </div>

      {/* Cabeçalho minimalista */}
      <header className="glass-bar relative z-20 border-b border-white/[0.08]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AppIcon
              name="brand"
              size={18}
              withContainer
              containerVariant="active"
              containerSize="sm"
            />
            <span className="font-heading text-sm font-bold text-[#F3F7F5] truncate">
              {SITE_CONFIG.platformName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isLight}
              aria-label={
                isLight
                  ? 'Alternar para Modo Escuro'
                  : 'Alternar para Modo Claro'
              }
              title={
                isLight
                  ? 'Alternar para Modo Escuro'
                  : 'Alternar para Modo Claro'
              }
              className="glass-card min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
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

            <button
              type="button"
              onClick={onBackToPublicSearch}
              className="glass-card min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <AppIcon name="chevron-left" size={14} />
              <span>Voltar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Card único centralizado */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <section
          aria-label="Autenticação"
          className="w-full max-w-[400px] ra-reveal"
        >
          <div
            key={shakeKey}
            className={`glass-panel rounded-2xl overflow-hidden border border-white/[0.10] ${
              shakeKey > 0 ? 'ra-shake' : ''
            }`}
          >
            <div aria-hidden="true" className="h-1 w-full bg-[#7ec195]" />

            <div className="p-6 sm:p-8">
              <div className="flex flex-col items-center text-center mb-6">
                <AppIcon
                  name={mfaFactorId ? 'shield-tax' : 'lock'}
                  size={20}
                  withContainer
                  containerVariant="active"
                  containerSize="lg"
                />
                <h1 className="mt-3.5 font-heading text-xl font-bold text-[#F3F7F5] tracking-tight">
                  {mfaFactorId ? 'Verificação em 2 Etapas' : 'Acesso Restrito'}
                </h1>
                <p className="mt-1 text-xs text-[#94A8A0]">
                  {mfaFactorId
                    ? 'Digite o código de 6 dígitos do seu autenticador.'
                    : 'Informe suas credenciais para continuar.'}
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="mb-4 p-3 rounded-xl bg-[#281111]/80 border border-[#F87171]/40 text-[#F87171] text-xs flex items-center gap-2.5"
                >
                  <AppIcon
                    name="alert"
                    size={15}
                    primaryColor="#F87171"
                    accentColor="#F87171"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              {mfaFactorId ? (
                <form
                  onSubmit={handleSubmitMfa}
                  className="space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="login-mfa-code"
                      className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                    >
                      Código de verificação
                    </label>
                    <input
                      ref={mfaInputRef}
                      id="login-mfa-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      disabled={isLocked || isSubmitting}
                      value={mfaCode}
                      onChange={(e) => {
                        setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="000000"
                      className="glass-input w-full min-h-[48px] px-4 py-2.5 rounded-xl focus:border-[#7ec195] disabled:opacity-50 text-center text-lg tracking-[0.45em] font-mono-num font-bold text-[#F3F7F5] placeholder-[#94A8A0]/45 focus:outline-none transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLocked || isSubmitting || mfaCode.length !== 6}
                    className="w-full min-h-[46px] mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-55 disabled:cursor-not-allowed text-[#06110D] text-sm font-bold transition-all active:scale-[0.985] cursor-pointer"
                  >
                    <span>
                      {isLocked
                        ? `Aguarde (${lockoutSeconds}s)`
                        : isSubmitting
                          ? 'Validando...'
                          : 'Confirmar Acesso'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCancelMfaStep}
                    className="w-full py-2 text-xs font-semibold text-[#94A8A0] hover:text-[#F3F7F5] transition-colors cursor-pointer"
                  >
                    ← Voltar para e-mail e senha
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleSubmitCredentials}
                  className="space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                    >
                      E-mail
                    </label>
                    <input
                      ref={identifierInputRef}
                      id="login-identifier"
                      type="email"
                      autoComplete="email"
                      disabled={isLocked || isSubmitting || !authAvailable}
                      aria-invalid={Boolean(errorMessage)}
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Digite seu e-mail"
                      className="glass-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl focus:border-[#7ec195] disabled:opacity-50 text-sm text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-[#E2EFE9]"
                      >
                        Senha
                      </label>
                      {capsLockOn && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FBBF24]">
                          <AppIcon
                            name="alert"
                            size={12}
                            primaryColor="#FBBF24"
                          />
                          Caps Lock ativado
                        </span>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        disabled={isLocked || isSubmitting || !authAvailable}
                        aria-invalid={Boolean(errorMessage)}
                        value={password}
                        onKeyUp={handlePasswordKeyCheck}
                        onKeyDown={handlePasswordKeyCheck}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Digite sua senha"
                        className="glass-input w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl focus:border-[#7ec195] disabled:opacity-50 text-sm text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-pressed={showPassword}
                        aria-label={
                          showPassword ? 'Ocultar senha' : 'Mostrar senha'
                        }
                        className="absolute right-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#94A8A0] hover:text-[#F3F7F5] transition-colors cursor-pointer"
                      >
                        <AppIcon name="eye" size={18} />
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-[#94A8A0] cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={rememberSession}
                      onChange={(e) => setRememberSession(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#7ec195] cursor-pointer"
                    />
                    <span>Manter sessão ativa</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isLocked || isSubmitting || !authAvailable}
                    className="w-full min-h-[46px] mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-55 disabled:cursor-not-allowed text-[#06110D] text-sm font-bold transition-all active:scale-[0.985] cursor-pointer"
                  >
                    <span>
                      {isLocked
                        ? `Aguarde (${lockoutSeconds}s)`
                        : isSubmitting
                          ? 'Entrando...'
                          : 'Entrar'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-20 px-4 py-4 text-[11px] text-[#94A8A0]/80 text-center">
        Área de acesso controlado
      </footer>
    </div>
  );
};
