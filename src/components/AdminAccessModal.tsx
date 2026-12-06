import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePlatformTheme } from '../context/ThemeContext';
import { PayrollDataset } from '../types/payroll';
import { AppIcon } from './AppIcon';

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
      setNewPassword('');
      setConfirmPassword('');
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPass = newPassword.trim();
    const hasLetter = /[a-zA-Z]/.test(cleanPass);
    const hasDigit = /\d/.test(cleanPass);

    if (cleanPass.length < 10 || !hasLetter || !hasDigit) {
      setFeedback({
        type: 'error',
        message:
          'A nova senha deve ter pelo menos 10 caracteres, combinando letras e números.',
      });
      return;
    }
    if (cleanPass !== confirmPassword.trim()) {
      setFeedback({
        type: 'error',
        message: 'A confirmação da senha não confere.',
      });
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      await onUpdateSupabasePassword(cleanPass);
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
          err instanceof Error
            ? err.message
            : 'Falha ao atualizar a senha.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const modalMarkup = (
    <div
      className="no-print fixed inset-0 z-[9999] isolate flex items-center justify-center bg-black/85 md:backdrop-blur-sm p-4 overscroll-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-security-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#080E0C] border border-white/15 shadow-2xl rounded-2xl overflow-hidden text-[#F3F7F5]"
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <AppIcon
              name="key"
              size={18}
              withContainer
              containerVariant="active"
              containerSize="sm"
            />
            <div>
              <h2
                id="admin-security-modal-title"
                className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5]"
              >
                Segurança & Consulta Pública
              </h2>
              <p className="text-[11px] text-[#94A8A0]">
                Credenciais do painel e folha ativa para pesquisa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="glass-card p-2 rounded-xl text-[#F3F7F5] hover:border-[#7ec195]/40"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* 0. Aparência / Paleta de Cores da Plataforma */}
          <section className="glass-card p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AppIcon name="sparkles-sample" size={17} primaryColor="#7ec195" />
                <h3 className="text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Aparência da Plataforma
                </h3>
              </div>
              <span className="text-[11px] font-medium text-[#7ec195]">
                {theme === 'light-orange' ? 'Branco & Laranja' : 'Escuro Esmeralda'}
              </span>
            </div>

            <p className="text-xs text-[#94A8A0]">
              Altera a paleta de cores da Consulta Pública, Pórtico 3D e Painel Gestor:
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTheme('dark-emerald')}
                className={`p-3 rounded-xl text-left transition-all border ${
                  theme === 'dark-emerald'
                    ? 'border-[#7ec195] bg-[#10241C]'
                    : 'glass-input hover:border-[#7ec195]/45'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <span
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: '#070D0B' }}
                  />
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: '#7ec195' }}
                  />
                </div>
                <strong className="block text-xs font-bold text-[#F3F7F5]">
                  Escuro Esmeralda
                </strong>
                <span className="block text-[10px] text-[#94A8A0] mt-0.5">
                  Glassmorphism noturno
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTheme('light-orange')}
                className={`p-3 rounded-xl text-left transition-all border ${
                  theme === 'light-orange'
                    ? 'border-[#7ec195] glass-card-accent'
                    : 'glass-input hover:border-[#7ec195]/45'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <span
                    className="w-4 h-4 rounded-full border border-black/15"
                    style={{ backgroundColor: '#FAF8F5' }}
                  />
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: '#EA580C' }}
                  />
                </div>
                <strong className="block text-xs font-bold text-[#F3F7F5]">
                  Branco & Laranja
                </strong>
                <span className="block text-[10px] text-[#94A8A0] mt-0.5">
                  Claro editorial elegante
                </span>
              </button>
            </div>
          </section>

          {/* 1. Competência Publicada na Página Pública */}
          <section className="glass-card p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AppIcon name="globe" size={17} primaryColor="#7ec195" />
                <h3 className="text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Competência Inicial na Busca Pública
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPublicView();
                }}
                className="glass-card-accent px-3 py-1.5 rounded-lg text-xs font-semibold text-[#7ec195] hover:border-[#7ec195] transition-colors"
              >
                Abrir Consulta →
              </button>
            </div>

            <p className="text-xs text-[#94A8A0]">
              Todos os meses marcados como públicos em{' '}
              <strong className="text-[#F3F7F5]">Importar CSV</strong> aparecem no
              seletor da página inicial. Escolha abaixo qual mês abre selecionado
              por padrão:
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
                    {ds.label} ({ds.summary?.totalServidores ?? ds.servidores.length} servidores)
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-[#FBBF24]">
                Nenhuma competência carregada.
              </p>
            )}
          </section>

          {/* 2. Alteração de Usuário e Senha da Dashboard Privada */}
          <form
            onSubmit={handleSave}
            className="glass-card p-4 rounded-xl space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AppIcon name="lock" size={17} primaryColor="#7ec195" />
                <h3 className="text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Alterar Senha da Conta
                </h3>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#153327]/80 border border-[#7ec195]/40 text-[#7ec195]">
                Sessão segura
              </span>
            </div>

            {feedback && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={
                  feedback.type === 'error'
                    ? 'p-3 rounded-xl bg-[#281111]/80 border border-[#F87171]/40 text-xs text-[#F87171] font-medium'
                    : 'glass-card-accent p-3 rounded-xl text-xs text-[#7ec195] font-medium'
                }
              >
                {feedback.message}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#94A8A0] mb-1">
                  E-mail autenticado
                </label>
                <input
                  type="email"
                  readOnly
                  value={authenticatedEmail || ''}
                  className="glass-input w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-[#94A8A0] cursor-not-allowed focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#94A8A0] mb-1">
                    Nova Senha (mín. 10 chars, letras e números)
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Digite a nova senha..."
                      className="glass-input w-full min-h-[40px] pl-3 pr-9 py-2 rounded-xl focus:border-[#7ec195] text-xs font-mono-num font-semibold text-[#F3F7F5] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-2 p-1 text-[#94A8A0] hover:text-[#F3F7F5]"
                      aria-label="Mostrar ou ocultar senha"
                    >
                      <AppIcon name="eye" size={15} />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#94A8A0] mb-1">
                    Confirmar Nova Senha
                  </label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a nova senha..."
                    className="glass-input w-full min-h-[40px] px-3 py-2 rounded-xl focus:border-[#7ec195] text-xs font-mono-num font-semibold text-[#F3F7F5] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-55 text-[#06110D] text-xs font-bold transition-colors"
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
        </div>

        {/* Rodapé com Logout e Fechar */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="min-h-[38px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#281111]/80 hover:bg-[#3B1717] border border-[#F87171]/40 text-[#F87171] text-xs font-semibold transition-colors"
          >
            <AppIcon
              name="logout"
              size={15}
              primaryColor="#F87171"
              accentColor="#F87171"
            />
            <span>Sair</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="glass-card min-h-[38px] px-4 py-2 rounded-xl hover:border-white/[0.15] text-xs font-semibold text-[#F3F7F5] transition-colors"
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
