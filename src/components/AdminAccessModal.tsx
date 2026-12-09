import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePlatformTheme } from '../context/ThemeContext';
import { PayrollDataset } from '../types/payroll';
import { formatInteger } from '../utils/formatters';
import { AppIcon } from './AppIcon';

type ModalTab = 'password' | 'preferences';

interface AdminAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  authenticatedEmail?: string | null;
  onUpdateSupabasePassword: (newPassword: string) => Promise<void>;
  datasets: PayrollDataset[];
  publicDatasetId: string;
  onSelectPublicDatasetId: (id: string) => void;
  onOpenPublicView: () => void;
  onLogout: () => void;
}

export const AdminAccessModal: React.FC<AdminAccessModalProps> = ({
  isOpen,
  onClose,
  authenticatedEmail = null,
  onUpdateSupabasePassword,
  datasets,
  publicDatasetId,
  onSelectPublicDatasetId,
  onOpenPublicView,
  onLogout,
}) => {
  const { theme, setTheme } = usePlatformTheme();
  const [activeTab, setActiveTab] = useState<ModalTab>('password');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPass, setShowPass] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab('password');
      setNewPassword('');
      setConfirmPassword('');
      setShowPass(false);
      setFeedback(null);
      setIsSaving(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmedPass = newPassword.trim();
  const hasMinLength = trimmedPass.length >= 10;
  const hasLetter = /[a-zA-Z]/.test(trimmedPass);
  const hasDigit = /\d/.test(trimmedPass);
  const passwordsMatch =
    trimmedPass.length > 0 && trimmedPass === confirmPassword.trim();
  const isPasswordValid =
    hasMinLength && hasLetter && hasDigit && passwordsMatch;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hasMinLength || !hasLetter || !hasDigit) {
      setFeedback({
        type: 'error',
        message:
          'A nova senha precisa ter no mínimo 10 caracteres, combinando letras e números.',
      });
      return;
    }
    if (!passwordsMatch) {
      setFeedback({
        type: 'error',
        message: 'A confirmação da senha não confere.',
      });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      await onUpdateSupabasePassword(trimmedPass);
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({
        type: 'success',
        message: 'Senha administrativa atualizada com sucesso!',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Falha ao atualizar a senha.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const requirements = [
    { label: '10+ caracteres', met: hasMinLength },
    { label: 'Letras', met: hasLetter },
    { label: 'Números', met: hasDigit },
    { label: 'Coincidem', met: passwordsMatch },
  ];

  const modalMarkup = (
    <div
      className="no-print fixed inset-0 z-[9999] isolate flex items-end sm:items-center justify-center bg-black/80 md:backdrop-blur-sm p-0 sm:p-4 overscroll-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-security-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[520px] max-h-[90dvh] sm:max-h-[85dvh] flex flex-col bg-[#080E0C] border-t sm:border border-white/15 shadow-2xl rounded-t-2xl sm:rounded-2xl overflow-hidden text-[#F3F7F5] ra-modal-enter"
      >
        {/* Indicador discreto de bottom-sheet no mobile */}
        <div
          aria-hidden="true"
          className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0"
        >
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Cabeçalho Fixo */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-white/[0.02]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0">
              <AppIcon
                name="key"
                size={18}
                withContainer
                containerVariant="active"
                containerSize="sm"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-security-modal-title"
                className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5] truncate"
              >
                Segurança &amp; Consulta Pública
              </h2>
              <p className="text-[11px] text-[#94A8A0] truncate">
                Conta do gestor, competência padrão e aparência
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="glass-card shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#F3F7F5] hover:border-[#7ec195]/45 transition-colors cursor-pointer"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>

        {/* Barra Segmentada de 2 Abas (mantém o modal compacto no desktop e mobile) */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-2.5 border-b border-white/[0.06]">
          <div
            role="tablist"
            aria-label="Seções de configuração"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl glass-input"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'password'}
              onClick={() => setActiveTab('password')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'password'
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'text-[#94A8A0] hover:text-[#F3F7F5]'
              }`}
            >
              <AppIcon
                name="lock"
                size={14}
                primaryColor={activeTab === 'password' ? '#7ec195' : 'currentColor'}
              />
              <span>Senha &amp; Conta</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'preferences'}
              onClick={() => setActiveTab('preferences')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'preferences'
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'text-[#94A8A0] hover:text-[#F3F7F5]'
              }`}
            >
              <AppIcon
                name="globe"
                size={14}
                primaryColor={
                  activeTab === 'preferences' ? '#7ec195' : 'currentColor'
                }
              />
              <span>Consulta &amp; Tema</span>
            </button>
          </div>
        </div>

        {/* Corpo com Rolagem Independente */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {activeTab === 'password' ? (
            <form onSubmit={handleSave} className="space-y-4" noValidate>
              {/* Cartão da Conta Autenticada */}
              <div className="glass-card p-3.5 rounded-xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#94A8A0]">
                    Conta autenticada
                  </span>
                  <p
                    title={authenticatedEmail || ''}
                    className="mt-0.5 text-xs sm:text-sm font-semibold text-[#F3F7F5] truncate"
                  >
                    {authenticatedEmail || 'Gestor autenticado'}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg glass-card-accent text-[10px] font-bold text-[#7ec195]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7ec195]" />
                  Sessão ativa
                </span>
              </div>

              {feedback && (
                <div
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={
                    feedback.type === 'error'
                      ? 'p-3 rounded-xl bg-[#281111]/85 border border-[#F87171]/40 text-xs text-[#F87171] font-medium'
                      : 'glass-card-accent p-3 rounded-xl text-xs text-[#7ec195] font-medium'
                  }
                >
                  {feedback.message}
                </div>
              )}

              {/* Campos de Senha Simétricos (rótulos curtos de 1 linha) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label
                    htmlFor="admin-new-password"
                    className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                  >
                    Nova senha
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="admin-new-password"
                      type={showPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (feedback) setFeedback(null);
                      }}
                      placeholder="Mín. 10 caracteres"
                      className="glass-input w-full min-h-[42px] pl-3 pr-10 py-2 rounded-xl focus:border-[#7ec195] text-xs sm:text-sm font-mono-num text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-2 min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#94A8A0] hover:text-[#F3F7F5] transition-colors cursor-pointer"
                      aria-label={showPass ? 'Ocultar senhas' : 'Mostrar senhas'}
                      aria-pressed={showPass}
                    >
                      <AppIcon name="eye" size={16} />
                    </button>
                  </div>
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                  >
                    Confirmar senha
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (feedback) setFeedback(null);
                    }}
                    placeholder="Repita a nova senha"
                    className="glass-input w-full min-h-[42px] px-3 py-2 rounded-xl focus:border-[#7ec195] text-xs sm:text-sm font-mono-num text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Checklist Compacto em Tempo Real */}
              <div className="flex flex-wrap items-center gap-1.5">
                {requirements.map((req) => (
                  <span
                    key={req.label}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      req.met
                        ? 'glass-card-accent text-[#7ec195] border-[#7ec195]/45'
                        : 'glass-input text-[#94A8A0] border-white/[0.08]'
                    }`}
                  >
                    <span aria-hidden="true">{req.met ? '✓' : '·'}</span>
                    <span>{req.label}</span>
                  </span>
                ))}
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving || (trimmedPass.length > 0 && !isPasswordValid)}
                  className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-55 disabled:cursor-not-allowed text-[#06110D] text-xs font-bold transition-all active:scale-[0.985] cursor-pointer"
                >
                  <AppIcon
                    name="check"
                    size={15}
                    primaryColor="#06110D"
                    accentColor="#122620"
                  />
                  <span>{isSaving ? 'Salvando...' : 'Atualizar Senha'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Bloco 1: Competência Padrão na Busca Pública */}
              <section className="glass-card p-3.5 sm:p-4 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon name="globe" size={16} primaryColor="#7ec195" />
                    <h3 className="text-xs sm:text-sm font-bold text-[#F3F7F5]">
                      Competência Inicial Pública
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPublicView();
                    }}
                    className="glass-card-accent shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-[#7ec195] hover:border-[#7ec195] transition-colors cursor-pointer"
                  >
                    Abrir Consulta →
                  </button>
                </div>

                <p className="text-xs text-[#94A8A0] leading-relaxed">
                  Escolha qual mês abre selecionado por padrão na página inicial
                  (todos os meses públicos continuam disponíveis no seletor):
                </p>

                {datasets.length > 0 ? (
                  <select
                    value={publicDatasetId || datasets[0].id}
                    onChange={(e) => onSelectPublicDatasetId(e.target.value)}
                    aria-label="Competência ativa na Consulta Pública"
                    className="glass-input w-full min-h-[42px] px-3 py-2 rounded-xl border-[#7ec195]/40 text-xs font-semibold text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                  >
                    {datasets.map((ds) => (
                      <option key={ds.id} value={ds.id} className="bg-[#0A0D0C]">
                        {ds.label} (
                        {formatInteger(
                          ds.summary?.totalServidores ?? ds.servidores.length
                        )}{' '}
                        servidores)
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-[#FBBF24]">
                    Nenhuma competência carregada.
                  </p>
                )}
              </section>

              {/* Bloco 2: Aparência da Plataforma */}
              <section className="glass-card p-3.5 sm:p-4 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon
                      name="sparkles-sample"
                      size={16}
                      primaryColor="#7ec195"
                    />
                    <h3 className="text-xs sm:text-sm font-bold text-[#F3F7F5]">
                      Aparência da Plataforma
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-[#7ec195]">
                    {theme === 'light-orange'
                      ? 'Branco & Laranja'
                      : 'Escuro Esmeralda'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTheme('dark-emerald')}
                    aria-pressed={theme === 'dark-emerald'}
                    className={`p-3 rounded-xl text-left transition-all border cursor-pointer ${
                      theme === 'dark-emerald'
                        ? 'glass-card-accent border-[#7ec195]'
                        : 'glass-input hover:border-[#7ec195]/45'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: '#070D0B' }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: '#7ec195' }}
                      />
                    </div>
                    <strong className="block text-xs font-bold text-[#F3F7F5]">
                      Escuro Esmeralda
                    </strong>
                    <span className="block text-[10px] text-[#94A8A0] mt-0.5">
                      Noturno glassmorphism
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('light-orange')}
                    aria-pressed={theme === 'light-orange'}
                    className={`p-3 rounded-xl text-left transition-all border cursor-pointer ${
                      theme === 'light-orange'
                        ? 'glass-card-accent border-[#7ec195]'
                        : 'glass-input hover:border-[#7ec195]/45'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: '#FAF8F5' }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: '#EA580C' }}
                      />
                    </div>
                    <strong className="block text-xs font-bold text-[#F3F7F5]">
                      Branco &amp; Laranja
                    </strong>
                    <span className="block text-[10px] text-[#94A8A0] mt-0.5">
                      Claro editorial
                    </span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Rodapé Fixo com Safe Area no Mobile */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 border-t border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#281111]/80 hover:bg-[#3B1717] border border-[#F87171]/40 text-[#F87171] text-xs font-semibold transition-colors cursor-pointer"
          >
            <AppIcon
              name="logout"
              size={15}
              primaryColor="#F87171"
              accentColor="#F87171"
            />
            <span>Sair da conta</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="glass-card min-h-[38px] px-4 py-2 rounded-xl hover:border-white/[0.2] text-xs font-semibold text-[#F3F7F5] transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalMarkup;
  return createPortal(modalMarkup, document.body);
};
