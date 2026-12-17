import React from 'react';
import { createPortal } from 'react-dom';
import { AppIcon, MinimalisticIconName } from './AppIcon';

export type ToastVariant = 'success' | 'warning' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
}

interface ToastNotificationStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const VARIANT_META: Record<
  ToastVariant,
  {
    icon: MinimalisticIconName;
    defaultTitle: string;
    cardClass: string;
    iconColor: string;
  }
> = {
  success: {
    icon: 'check',
    defaultTitle: 'Confirmado',
    cardClass: 'ra-toast-success',
    iconColor: '#7ec195',
  },
  warning: {
    icon: 'alert',
    defaultTitle: 'Atenção',
    cardClass: 'ra-toast-warning',
    iconColor: '#FBBF24',
  },
  error: {
    icon: 'alert',
    defaultTitle: 'Erro na operação',
    cardClass: 'ra-toast-error',
    iconColor: '#F87171',
  },
  info: {
    icon: 'sparkles-sample',
    defaultTitle: 'Notificação',
    cardClass: 'ra-toast-info',
    iconColor: '#7ec195',
  },
};

export const ToastNotificationStack: React.FC<ToastNotificationStackProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  const stackMarkup = (
    <div
      aria-live="polite"
      aria-relevant="additions text"
      className="no-print pointer-events-none fixed top-3 left-3 right-3 sm:left-auto sm:top-4 sm:right-4 sm:w-[380px] z-[10001] flex flex-col gap-2.5"
    >
      {toasts.map((toast) => {
        const meta = VARIANT_META[toast.variant] || VARIANT_META.info;
        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto ra-toast-card ${meta.cardClass} ra-reveal rounded-2xl px-4 py-3 shadow-2xl flex items-start justify-between gap-3`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="shrink-0 mt-0.5">
                <AppIcon
                  name={meta.icon}
                  size={17}
                  primaryColor={meta.iconColor}
                  accentColor={meta.iconColor}
                />
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold leading-snug ra-toast-title">
                  {toast.title || meta.defaultTitle}
                </p>
                <p className="text-xs leading-relaxed break-words ra-toast-body">
                  {toast.message}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Fechar notificação"
              className="shrink-0 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg opacity-75 hover:opacity-100 transition-opacity cursor-pointer ra-toast-close"
            >
              <AppIcon name="close" size={14} primaryColor="currentColor" />
            </button>
          </div>
        );
      })}
    </div>
  );

  if (typeof document === 'undefined') return stackMarkup;
  return createPortal(stackMarkup, document.body);
};
