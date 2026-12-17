import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePlatformTheme } from '../context/ThemeContext';
import {
  AdminMfaEnrollData,
  AdminMfaStatus,
  confirmAdminMfaEnroll,
  enrollAdminMfaTotp,
  getAdminMfaStatus,
  signOutOtherSessions,
  unenrollAdminMfaFactor,
} from '../services/payrollRepository';
import { PayrollDataset } from '../types/payroll';
import { formatInteger } from '../utils/formatters';
import { AppIcon } from './AppIcon';
import { ConfirmActionRequest } from './ConfirmActionModal';
import { ToastVariant } from './ToastNotificationStack';

type ModalTab = 'password' | 'mfa' | 'preferences';

interface AdminAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  authenticatedEmail?: string | null;
  onUpdateSupabasePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
  datasets: PayrollDataset[];
  publicDatasetId: string;
  onSelectPublicDatasetId: (id: string) => Promise<void> | void;
  onOpenPublicView: () => void;
  onLogout: () => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
  onNotify?: (message: string, variant?: ToastVariant, title?: string) => void;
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
  onRequestConfirm,
  onNotify,
}) => {
  const { theme, setTheme } = usePlatformTheme();
  const [activeTab, setActiveTab] = useState<ModalTab>('password');

  // Estado de troca de senha (com senha atual obrigatória)
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPass, setShowPass] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [revokingSessions, setRevokingSessions] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Estado de 2FA (TOTP)
  const [mfaStatus, setMfaStatus] = useState<AdminMfaStatus>({
    enabled: false,
    factorId: null,
    friendlyName: null,
  });
  const [mfaLoading, setMfaLoading] = useState<boolean>(false);
  const [enrollData, setEnrollData] = useState<AdminMfaEnrollData | null>(null);
  const [totpCode, setTotpCode] = useState<string>('');
  const [disablePassword, setDisablePassword] = useState<string>('');
  const [showDisableForm, setShowDisableForm] = useState<boolean>(false);
  const [copiedSecret, setCopiedSecret] = useState<boolean>(false);
  const [mfaFeedback, setMfaFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('password');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowPass(false);
    setFeedback(null);
    setIsSaving(false);
    setEnrollData(null);
    setTotpCode('');
    setDisablePassword('');
    setShowDisableForm(false);
    setMfaFeedback(null);

    let active = true;
    getAdminMfaStatus()
      .then((status) => {
        if (active) setMfaStatus(status);
      })
      .catch(() => {
        // mantém status padrão
      });

    return () => {
      active = false;
    };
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
  const hasCurrent = currentPassword.trim().length > 0;
  const hasMinLength = trimmedPass.length >= 10;
  const hasLetter = /[a-zA-Z]/.test(trimmedPass);
  const hasDigit = /\d/.test(trimmedPass);
  const passwordsMatch =
    trimmedPass.length > 0 && trimmedPass === confirmPassword.trim();
  const isPasswordValid =
    hasCurrent && hasMinLength && hasLetter && hasDigit && passwordsMatch;

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hasCurrent) {
      setFeedback({
        type: 'error',
        message: 'Informe sua senha atual para confirmar a alteração.',
      });
      return;
    }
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
      await onUpdateSupabasePassword(currentPassword, trimmedPass);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({
        type: 'success',
        message:
          'Senha atualizada com sucesso! Outras sessões abertas foram encerradas.',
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

  const executeRevokeOtherSessions = async () => {
    setRevokingSessions(true);
    setFeedback(null);
    try {
      await signOutOtherSessions();
      const msg =
        'Todas as outras sessões em outros dispositivos foram encerradas.';
      setFeedback({
        type: 'success',
        message: msg,
      });
      onNotify?.(msg, 'success', 'Sessões externas encerradas');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível encerrar outras sessões.';
      setFeedback({
        type: 'error',
        message: msg,
      });
      onNotify?.(msg, 'error', 'Falha ao encerrar sessões');
    } finally {
      setRevokingSessions(false);
    }
  };

  const handleRevokeOtherSessions = () => {
    onRequestConfirm({
      title: 'Encerrar sessões em outros dispositivos?',
      description:
        'Qualquer outro navegador ou aparelho conectado nesta conta será desconectado imediatamente. Sua sessão atual continuará ativa.',
      tone: 'warning',
      icon: 'lock',
      confirmLabel: 'Desconectar Outros',
      busyLabel: 'Encerrando...',
      details: authenticatedEmail
        ? [{ label: 'Conta', value: authenticatedEmail }]
        : undefined,
      onConfirm: executeRevokeOtherSessions,
    });
  };

  const handleRequestSelectPublicDataset = (nextId: string) => {
    const currentId = publicDatasetId || datasets[0]?.id || '';
    if (!nextId || nextId === currentId) return;
    const currentDs = datasets.find((d) => d.id === currentId);
    const nextDs = datasets.find((d) => d.id === nextId);
    if (!nextDs) return;

    onRequestConfirm({
      title: 'Alterar competência inicial pública?',
      description:
        'O mês escolhido passará a abrir automaticamente para todos os cidadãos na página inicial da Consulta Pública.',
      tone: 'warning',
      icon: 'globe',
      confirmLabel: 'Confirmar Alteração',
      busyLabel: 'Atualizando...',
      details: [
        ...(currentDs
          ? [{ label: 'Padrão atual', value: currentDs.label }]
          : []),
        { label: 'Novo padrão público', value: nextDs.label },
      ],
      onConfirm: () => onSelectPublicDatasetId(nextId),
    });
  };

  const handleStartMfaEnroll = async () => {
    setMfaLoading(true);
    setMfaFeedback(null);
    try {
      const data = await enrollAdminMfaTotp();
      setEnrollData(data);
      setTotpCode('');
    } catch (err) {
      setMfaFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Falha ao iniciar configuração do 2FA.',
      });
    } finally {
      setMfaLoading(false);
    }
  };

  const handleConfirmMfaEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollData) return;
    setMfaLoading(true);
    setMfaFeedback(null);
    try {
      await confirmAdminMfaEnroll(enrollData.factorId, totpCode);
      const updated = await getAdminMfaStatus();
      setMfaStatus(updated);
      setEnrollData(null);
      setTotpCode('');
      setMfaFeedback({
        type: 'success',
        message:
          'Verificação em 2 etapas (2FA) ativada! A partir de agora o login e o banco exigirão seu código autenticador.',
      });
      onNotify?.(
        'Verificação em 2 etapas (2FA) ativada com sucesso!',
        'success',
        '2FA Ativado'
      );
    } catch (err) {
      setMfaFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Código 2FA inválido.',
      });
    } finally {
      setMfaLoading(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaStatus.factorId) return;
    if (!disablePassword.trim()) {
      setMfaFeedback({
        type: 'error',
        message: 'Informe sua senha atual para desativar o 2FA.',
      });
      return;
    }
    setMfaLoading(true);
    setMfaFeedback(null);
    try {
      await unenrollAdminMfaFactor(mfaStatus.factorId, disablePassword);
      setMfaStatus({ enabled: false, factorId: null, friendlyName: null });
      setDisablePassword('');
      setShowDisableForm(false);
      setMfaFeedback({
        type: 'success',
        message: 'Verificação em 2 etapas desativada.',
      });
      onNotify?.(
        'Verificação em 2 etapas (2FA) foi desativada nesta conta.',
        'warning',
        '2FA Desativado'
      );
    } catch (err) {
      setMfaFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Não foi possível desativar o 2FA.',
      });
    } finally {
      setMfaLoading(false);
    }
  };

  const handleCopySecret = async () => {
    if (!enrollData?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollData.secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      // ignore clipboard errors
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
        className="w-full sm:max-w-[540px] max-h-[90dvh] sm:max-h-[86dvh] flex flex-col bg-[#080E0C] border-t sm:border border-white/15 shadow-2xl rounded-t-2xl sm:rounded-2xl overflow-hidden text-[#F3F7F5] ra-modal-enter"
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
                Senha, verificação 2FA, competência padrão e aparência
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

        {/* Barra Segmentada de 3 Abas Compactas */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-2.5 border-b border-white/[0.06]">
          <div
            role="tablist"
            aria-label="Seções de configuração"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl glass-input"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'password'}
              onClick={() => setActiveTab('password')}
              className={`min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'password'
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'text-[#94A8A0] hover:text-[#F3F7F5]'
              }`}
            >
              <AppIcon
                name="lock"
                size={13}
                primaryColor={activeTab === 'password' ? '#7ec195' : 'currentColor'}
              />
              <span>Senha</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'mfa'}
              onClick={() => setActiveTab('mfa')}
              className={`min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'mfa'
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'text-[#94A8A0] hover:text-[#F3F7F5]'
              }`}
            >
              <AppIcon
                name="shield-tax"
                size={13}
                primaryColor={activeTab === 'mfa' ? '#7ec195' : 'currentColor'}
              />
              <span>2FA</span>
              {mfaStatus.enabled && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#7ec195]" />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'preferences'}
              onClick={() => setActiveTab('preferences')}
              className={`min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'preferences'
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'text-[#94A8A0] hover:text-[#F3F7F5]'
              }`}
            >
              <AppIcon
                name="globe"
                size={13}
                primaryColor={
                  activeTab === 'preferences' ? '#7ec195' : 'currentColor'
                }
              />
              <span>Consulta</span>
            </button>
          </div>
        </div>

        {/* Corpo com Rolagem Independente */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {activeTab === 'password' ? (
            <form onSubmit={handleSavePassword} className="space-y-3.5" noValidate>
              {/* Cartão da Conta Autenticada + Revogar Outras Sessões */}
              <div className="glass-card p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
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
                <button
                  type="button"
                  disabled={revokingSessions}
                  onClick={handleRevokeOtherSessions}
                  className="shrink-0 glass-input hover:border-[#7ec195]/45 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#94A8A0] hover:text-[#F3F7F5] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {revokingSessions ? 'Encerrando...' : 'Desconectar outros'}
                </button>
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

              {/* Senha Atual (Reautenticação Obrigatória) */}
              <div>
                <label
                  htmlFor="admin-current-password"
                  className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                >
                  Senha atual
                </label>
                <div className="relative flex items-center">
                  <input
                    id="admin-current-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (feedback) setFeedback(null);
                    }}
                    placeholder="Digite sua senha atual para confirmar"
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

              {/* Campos de Nova Senha Simétricos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label
                    htmlFor="admin-new-password"
                    className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                  >
                    Nova senha
                  </label>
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
                    className="glass-input w-full min-h-[42px] px-3 py-2 rounded-xl focus:border-[#7ec195] text-xs sm:text-sm font-mono-num text-[#F3F7F5] placeholder-[#94A8A0]/60 focus:outline-none transition-colors"
                  />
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
                  disabled={
                    isSaving ||
                    ((trimmedPass.length > 0 || hasCurrent) && !isPasswordValid)
                  }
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
          ) : activeTab === 'mfa' ? (
            <div className="space-y-4">
              {mfaFeedback && (
                <div
                  role={mfaFeedback.type === 'error' ? 'alert' : 'status'}
                  className={
                    mfaFeedback.type === 'error'
                      ? 'p-3 rounded-xl bg-[#281111]/85 border border-[#F87171]/40 text-xs text-[#F87171] font-medium'
                      : 'glass-card-accent p-3 rounded-xl text-xs text-[#7ec195] font-medium'
                  }
                >
                  {mfaFeedback.message}
                </div>
              )}

              <section className="glass-card p-4 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon name="shield-tax" size={17} primaryColor="#7ec195" />
                    <h3 className="text-xs sm:text-sm font-bold text-[#F3F7F5]">
                      Verificação em 2 Etapas (TOTP)
                    </h3>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${
                      mfaStatus.enabled
                        ? 'glass-card-accent text-[#7ec195] border-[#7ec195]/45'
                        : 'glass-input text-[#94A8A0] border-white/[0.1]'
                    }`}
                  >
                    {mfaStatus.enabled ? 'Ativo (AAL2)' : 'Desativado'}
                  </span>
                </div>

                <p className="text-xs text-[#94A8A0] leading-relaxed">
                  Protege o painel e o banco de dados exigindo um código de 6
                  dígitos gerado no <strong className="text-[#F3F7F5]">Google Authenticator</strong>,{' '}
                  <strong className="text-[#F3F7F5]">Authy</strong> ou{' '}
                  <strong className="text-[#F3F7F5]">Bitwarden/1Password</strong>.
                </p>

                {mfaStatus.enabled ? (
                  <div className="space-y-3 pt-1">
                    {!showDisableForm ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDisableForm(true);
                          setMfaFeedback(null);
                        }}
                        className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#281111]/80 hover:bg-[#3B1717] border border-[#F87171]/40 text-[#F87171] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Desativar 2FA
                      </button>
                    ) : (
                      <form
                        onSubmit={handleDisableMfa}
                        className="space-y-2.5 p-3 rounded-xl bg-[#281111]/40 border border-[#F87171]/30"
                      >
                        <label
                          htmlFor="disable-mfa-pass"
                          className="block text-[11px] font-semibold text-[#F87171]"
                        >
                          Confirme sua senha atual para remover o 2FA:
                        </label>
                        <input
                          id="disable-mfa-pass"
                          type="password"
                          autoComplete="current-password"
                          value={disablePassword}
                          onChange={(e) => setDisablePassword(e.target.value)}
                          placeholder="Digite sua senha atual"
                          className="glass-input w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-mono-num text-[#F3F7F5] focus:outline-none focus:border-[#F87171]"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setShowDisableForm(false);
                              setDisablePassword('');
                            }}
                            className="glass-card min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#94A8A0] cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            disabled={mfaLoading}
                            className="ra-danger-solid-btn min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer"
                          >
                            {mfaLoading ? 'Removendo...' : 'Confirmar desativação'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : enrollData ? (
                  <form
                    onSubmit={handleConfirmMfaEnroll}
                    className="space-y-3 pt-1"
                  >
                    <div className="flex flex-col sm:flex-row items-center gap-4 p-3 rounded-xl glass-input">
                      <div className="bg-white p-2 rounded-xl shrink-0">
                        <img
                          src={enrollData.qrCode}
                          alt="QR Code para aplicativo autenticador 2FA"
                          className="w-36 h-36 block"
                        />
                      </div>
                      <div className="space-y-2 text-xs text-[#94A8A0] min-w-0 w-full">
                        <p className="text-[#F3F7F5] font-semibold">
                          1. Escaneie o QR Code no seu aplicativo autenticador
                        </p>
                        <p className="text-[11px]">
                          Ou digite a chave manual:
                        </p>
                        <div className="flex items-center gap-1.5">
                          <code className="flex-1 min-w-0 truncate px-2.5 py-1.5 rounded-lg bg-black/30 font-mono-num text-[11px] text-[#7ec195]">
                            {enrollData.secret}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopySecret}
                            className="shrink-0 glass-card px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#F3F7F5] cursor-pointer"
                          >
                            {copiedSecret ? 'Copiado ✓' : 'Copiar'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="enroll-totp-code"
                        className="block text-xs font-semibold text-[#E2EFE9] mb-1.5"
                      >
                        2. Digite o código de 6 dígitos gerado no app:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="enroll-totp-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={totpCode}
                          onChange={(e) =>
                            setTotpCode(
                              e.target.value.replace(/\D/g, '').slice(0, 6)
                            )
                          }
                          placeholder="000000"
                          className="glass-input flex-1 min-h-[42px] px-3 py-2 rounded-xl text-center font-mono-num text-sm tracking-[0.35em] font-bold text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                        />
                        <button
                          type="submit"
                          disabled={mfaLoading || totpCode.length !== 6}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-50 text-[#06110D] text-xs font-bold cursor-pointer"
                        >
                          {mfaLoading ? 'Ativando...' : 'Ativar'}
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    disabled={mfaLoading}
                    onClick={handleStartMfaEnroll}
                    className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-55 text-[#06110D] text-xs font-bold transition-all cursor-pointer"
                  >
                    <AppIcon
                      name="shield-tax"
                      size={15}
                      primaryColor="#06110D"
                      accentColor="#122620"
                    />
                    <span>
                      {mfaLoading
                        ? 'Preparando QR Code...'
                        : 'Configurar 2FA (Recomendado)'}
                    </span>
                  </button>
                )}
              </section>
            </div>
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
                    onChange={(e) =>
                      handleRequestSelectPublicDataset(e.target.value)
                    }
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
            onClick={onLogout}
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
