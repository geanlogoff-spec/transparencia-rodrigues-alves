import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon, MinimalisticIconName } from './AppIcon';

export type ConfirmTone = 'danger' | 'warning' | 'primary';

export interface ConfirmActionRequest {
  title: string;
  description: string;
  tone?: ConfirmTone;
  confirmLabel: string;
  cancelLabel?: string;
  busyLabel?: string;
  icon?: MinimalisticIconName;
  details?: Array<{ label: string; value: string }>;
  warningNote?: string;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmActionModalProps {
  request: ConfirmActionRequest | null;
  onClose: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  request,
  onClose,
}) => {
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    setIsBusy(false);
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [request, isBusy, onClose]);

  if (!request) return null;

  const tone: ConfirmTone = request.tone || 'primary';

  const iconName: MinimalisticIconName =
    request.icon ||
    (tone === 'danger' ? 'trash' : tone === 'warning' ? 'alert' : 'check');

  const iconColor =
    tone === 'danger'
      ? '#F87171'
      : tone === 'warning'
        ? '#FBBF24'
        : '#7ec195';

  const iconBadgeClass =
    tone === 'danger'
      ? 'bg-[#281111]/85 border border-[#F87171]/40'
      : tone === 'warning'
        ? 'bg-[#FBBF24]/15 border border-[#FBBF24]/45'
        : 'glass-card-accent';

  const confirmBtnClass =
    tone === 'danger'
      ? 'ra-danger-solid-btn'
      : tone === 'warning'
        ? 'ra-warning-solid-btn'
        : 'bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D]';

  const handleConfirmClick = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await request.onConfirm();
      onClose();
    } catch {
      // A própria ação já notifica o erro via toast; libera o modal para nova tentativa ou cancelamento
      setIsBusy(false);
    }
  };

  const modalMarkup = (
    <div
      className="no-print fixed inset-0 z-[10000] isolate flex items-end sm:items-center justify-center bg-black/80 md:backdrop-blur-sm p-0 sm:p-4 overscroll-none"
      onClick={() => {
        if (!isBusy) onClose();
      }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-action-modal-title"
      aria-describedby="confirm-action-modal-desc"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[460px] max-h-[90dvh] flex flex-col bg-[#080E0C] border-t sm:border border-white/15 shadow-2xl rounded-t-2xl sm:rounded-2xl overflow-hidden text-[#F3F7F5] ra-modal-enter"
      >
        {/* Indicador de bottom-sheet no mobile */}
        <div
          aria-hidden="true"
          className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0"
        >
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Cabeçalho */}
        <div className="px-5 pt-4 pb-3 border-b border-white/[0.08] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${iconBadgeClass}`}
            >
              <AppIcon
                name={iconName}
                size={18}
                primaryColor={iconColor}
                accentColor={iconColor}
              />
            </div>
            <div className="min-w-0 pt-0.5">
              <h2
                id="confirm-action-modal-title"
                className="font-heading text-base font-bold text-[#F3F7F5] leading-snug"
              >
                {request.title}
              </h2>
              <p
                id="confirm-action-modal-desc"
                className="text-xs sm:text-[13px] text-[#94A8A0] mt-1 leading-relaxed"
              >
                {request.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Cancelar e fechar"
            className="glass-card shrink-0 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-[#94A8A0] hover:text-[#F3F7F5] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <AppIcon name="close" size={15} />
          </button>
        </div>

        {/* Corpo com resumo detalhado e nota de aviso */}
        {(request.details?.length || request.warningNote) && (
          <div className="px-5 py-3.5 space-y-3 overflow-y-auto">
            {request.details && request.details.length > 0 && (
              <dl className="glass-card rounded-xl p-3.5 border border-white/[0.08] space-y-2 text-xs">
                {request.details.map((item, idx) => (
                  <div
                    key={`${item.label}-${idx}`}
                    className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3"
                  >
                    <dt className="text-[11px] font-semibold text-[#94A8A0] shrink-0">
                      {item.label}
                    </dt>
                    <dd className="text-[#F3F7F5] font-semibold sm:text-right break-words min-w-0">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {request.warningNote && (
              <div
                className={`rounded-xl p-3 text-xs leading-relaxed border flex items-start gap-2 ${
                  tone === 'danger'
                    ? 'bg-[#281111]/70 border-[#F87171]/35 text-[#F87171]'
                    : 'bg-[#FBBF24]/10 border-[#FBBF24]/35 text-[#FBBF24]'
                }`}
              >
                <span className="shrink-0 mt-0.5">
                  <AppIcon
                    name="alert"
                    size={14}
                    primaryColor={tone === 'danger' ? '#F87171' : '#FBBF24'}
                    accentColor={tone === 'danger' ? '#F87171' : '#FBBF24'}
                  />
                </span>
                <span className="font-medium">{request.warningNote}</span>
              </div>
            )}
          </div>
        )}

        {/* Rodapé de Ações */}
        <div className="px-5 pt-3 pb-[max(0.95rem,env(safe-area-inset-bottom))] sm:py-3.5 border-t border-white/[0.08] bg-white/[0.02] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl glass-card hover:border-white/25 text-xs font-semibold text-[#F3F7F5] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {request.cancelLabel || 'Cancelar'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleConfirmClick()}
            className={`w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer ${confirmBtnClass}`}
          >
            <span>
              {isBusy
                ? request.busyLabel || 'Processando...'
                : request.confirmLabel}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalMarkup;
  return createPortal(modalMarkup, document.body);
};
