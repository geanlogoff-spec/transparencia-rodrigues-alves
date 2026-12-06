import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SITE_CONFIG } from '../config/siteConfig';
import { AppIcon } from './AppIcon';

export type ContactCategory = 'dica' | 'sugestao' | 'critica' | 'denuncia';

interface ContactChannelModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CONTACT_CATEGORIES: Array<{
  id: ContactCategory;
  label: string;
  subjectTag: string;
  placeholder: string;
}> = [
  {
    id: 'dica',
    label: 'Dica',
    subjectTag: 'Dica',
    placeholder:
      'Compartilhe uma dica de dado público, melhoria na visualização ou informação útil...',
  },
  {
    id: 'sugestao',
    label: 'Sugestão',
    subjectTag: 'Sugestão',
    placeholder:
      'Descreva qual recurso, filtro, gráfico ou relatório gostaria de ver na plataforma...',
  },
  {
    id: 'critica',
    label: 'Crítica',
    subjectTag: 'Crítica',
    placeholder:
      'Conte o que não funcionou bem ou pode ser melhorado na consulta dos dados...',
  },
  {
    id: 'denuncia',
    label: 'Denúncia',
    subjectTag: 'Denúncia',
    placeholder:
      'Descreva os fatos, período/competência ou inconsistência encontrada nos dados públicos...',
  },
];

export const ContactChannelModal: React.FC<ContactChannelModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [category, setCategory] = useState<ContactCategory>('sugestao');
  const [subject, setSubject] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);
  const [copiedText, setCopiedText] = useState<boolean>(false);

  const email =
    SITE_CONFIG.contactEmail || 'rodriguesalvestransparente@tutamail.com';

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeCategory =
    CONTACT_CATEGORIES.find((c) => c.id === category) || CONTACT_CATEGORIES[1];

  const finalSubject = subject.trim()
    ? `[${activeCategory.subjectTag}] ${subject.trim()}`
    : `[${activeCategory.subjectTag}] Rodrigues Alves Transparente`;

  const finalBody = [
    `Categoria: ${activeCategory.subjectTag}`,
    `Origem: Plataforma Rodrigues Alves — Análise de Dados Públicos`,
    ``,
    message.trim() || '(Escreva aqui sua mensagem)',
  ].join('\n');

  const mailtoHref = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
    finalSubject
  )}&body=${encodeURIComponent(finalBody)}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyFormattedMessage = async () => {
    try {
      const fullText = `Para: ${email}\nAssunto: ${finalSubject}\n\n${finalBody}`;
      await navigator.clipboard.writeText(fullText);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const modalMarkup = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-channel-title"
      onClick={onClose}
      className="no-print fixed inset-0 z-[9999] isolate h-[100dvh] w-full flex items-stretch md:items-center justify-center md:p-5 bg-[#060B09] md:bg-black/75 md:backdrop-blur-sm overscroll-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ra-modal-enter w-full h-full md:h-auto md:max-h-[90dvh] md:max-w-xl bg-[#060B09] md:rounded-2xl overflow-hidden shadow-2xl md:border border-white/15 flex flex-col text-[#F3F7F5]"
      >
        <div
          aria-hidden="true"
          className="hidden md:block h-1 w-full bg-[#7ec195] shrink-0"
        />

        {/* Cabeçalho Fixo */}
        <div className="shrink-0 bg-[#0A120F] border-b border-white/[0.1] px-4 md:px-6 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 md:py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="shrink-0 mt-0.5">
              <AppIcon
                name="mail"
                size={21}
                withContainer
                containerVariant="active"
                containerSize="md"
              />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-[#7ec195] block">
                Canal Aberto ao Cidadão
              </span>
              <h2
                id="contact-channel-title"
                className="font-heading text-base md:text-lg font-bold text-[#F3F7F5] leading-snug"
              >
                Dicas, Sugestões, Críticas e Denúncias
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar canal de contato"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#0F1916] border border-white/[0.1] hover:border-[#7ec195]/50 text-[#F3F7F5] transition-all active:scale-95 shrink-0"
          >
            <AppIcon name="close" size={17} />
          </button>
        </div>

        {/* Corpo Rolável */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#060B09] p-4 md:p-6 space-y-4">
          {/* Endereço Direto + Cópia em 1 Clique */}
          <div className="ra-drawer-card-accent p-3.5 rounded-xl bg-[#10241C] border border-[#7ec195]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <span className="text-[11px] text-[#94A8A0] block">
                E-mail oficial do canal (Tuta Mail):
              </span>
              <a
                href={`mailto:${email}`}
                className="font-mono-num text-xs sm:text-sm font-bold text-[#7ec195] hover:underline break-all"
              >
                {email}
              </a>
            </div>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0D1613] border border-[#7ec195]/45 hover:border-[#7ec195] text-xs font-semibold text-[#F3F7F5] transition-all active:scale-95 whitespace-nowrap shrink-0"
            >
              {copiedEmail ? 'E-mail copiado ✓' : 'Copiar e-mail'}
            </button>
          </div>

          {/* Seletor de Categoria */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#E2EFE9] block">
              Tipo de mensagem
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CONTACT_CATEGORIES.map((item) => {
                const isSelected = category === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCategory(item.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all active:scale-95 ${
                      isSelected
                        ? 'bg-[#7ec195] border-[#7ec195] text-[#06110D]'
                        : 'bg-[#0D1613] border-white/[0.1] text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/45'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assunto Opcional */}
          <div className="space-y-1.5">
            <label
              htmlFor="contact-subject"
              className="text-xs font-semibold text-[#E2EFE9] block"
            >
              Assunto <span className="text-[#94A8A0] font-normal">(opcional)</span>
            </label>
            <input
              id="contact-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={`Ex.: ${activeCategory.subjectTag} sobre a folha de Novembro/2026`}
              className="glass-input w-full min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm text-[#F3F7F5] placeholder-[#94A8A0]/65 focus:outline-none focus:border-[#7ec195]"
            />
          </div>

          {/* Mensagem */}
          <div className="space-y-1.5">
            <label
              htmlFor="contact-message"
              className="text-xs font-semibold text-[#E2EFE9] block"
            >
              Mensagem <span className="text-[#94A8A0] font-normal">(opcional — será preenchida no seu e-mail)</span>
            </label>
            <textarea
              id="contact-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={activeCategory.placeholder}
              className="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[#F3F7F5] placeholder-[#94A8A0]/65 focus:outline-none focus:border-[#7ec195] resize-y"
            />
          </div>

          {/* Orientação de Transparência e Privacidade */}
          <div className="p-3 rounded-xl bg-[#0D1613] border border-white/[0.08] text-[11px] text-[#94A8A0] leading-relaxed">
            <strong className="text-[#F3F7F5]">Privacidade e independência:</strong>{' '}
            este canal é gerido de forma independente para receber colaborações da
            comunidade. Para denúncias formais com poder de investigação oficial,
            recomenda-se acionar também o{' '}
            <strong className="text-[#E2EFE9]">Ministério Público (MPAC)</strong> ou
            o <strong className="text-[#E2EFE9]">Tribunal de Contas (TCE-AC)</strong>.
          </div>
        </div>

        {/* Rodapé de Ações */}
        <div className="shrink-0 bg-[#0A120F] border-t border-white/[0.1] px-4 md:px-6 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] md:py-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial">
            <a
              href={mailtoHref}
              className="min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <AppIcon
                name="mail"
                size={15}
                primaryColor="#06110D"
                accentColor="#122620"
              />
              <span>Abrir no E-mail</span>
            </a>

            <button
              type="button"
              onClick={handleCopyFormattedMessage}
              className="min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10241C] border border-[#7ec195]/40 hover:border-[#7ec195] text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <span>{copiedText ? 'Texto copiado ✓' : 'Copiar texto pronto'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#101C18] border border-white/[0.12] hover:border-[#7ec195]/45 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98]"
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
