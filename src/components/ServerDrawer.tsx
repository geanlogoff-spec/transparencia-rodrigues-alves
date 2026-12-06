import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ServidorConsolidado } from '../types/payroll';
import {
  classifySituacao,
  formatBRL,
  formatPercent,
  hasDetailedRubricas,
} from '../utils/formatters';
import {
  buildServerClipboardSummary,
  calculateServerCostBreakdown,
  detectServerAcronyms,
  FINANCIAL_TERM_HELP,
} from '../utils/payrollGlossary';
import { AppIcon } from './AppIcon';

interface ServerDrawerProps {
  servidor: ServidorConsolidado | null;
  onClose: () => void;
}

type MobileDrawerTab = 'financeiro' | 'ficha' | 'rubricas' | 'siglas';

export const ServerDrawer: React.FC<ServerDrawerProps> = ({
  servidor,
  onClose,
}) => {
  const [mobileTab, setMobileTab] = useState<MobileDrawerTab>('financeiro');
  const [activeHelpKey, setActiveHelpKey] = useState<string | null>(null);
  const [exportingType, setExportingType] = useState<'pdf' | 'csv' | null>(null);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const breakdown = useMemo(
    () => (servidor ? calculateServerCostBreakdown(servidor) : null),
    [servidor]
  );

  const serverAcronyms = useMemo(
    () => (servidor ? detectServerAcronyms(servidor) : []),
    [servidor]
  );

  const handleExportPDF = async () => {
    if (!servidor || exportingType) return;
    setExportingType('pdf');
    try {
      const { exportSingleServidorPDF } = await import('../utils/exporters');
      exportSingleServidorPDF(servidor);
    } finally {
      setExportingType(null);
    }
  };

  const handleExportCSV = async () => {
    if (!servidor || exportingType) return;
    setExportingType('csv');
    try {
      const { exportSingleServidorCSV } = await import('../utils/exporters');
      exportSingleServidorCSV(servidor);
    } finally {
      setExportingType(null);
    }
  };

  const handleCopySummary = async () => {
    if (!servidor || !breakdown) return;
    try {
      const text = buildServerClipboardSummary(servidor, breakdown);
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const toggleHelp = (key: string) => {
    setActiveHelpKey((curr) => (curr === key ? null : key));
  };

  useEffect(() => {
    if (servidor) {
      setMobileTab('financeiro');
      setActiveHelpKey(null);
      setCopiedSummary(false);
    }
  }, [servidor]);

  // Reseta rolagem interna ao trocar de servidor ou de aba no mobile
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [servidor, mobileTab]);

  // Isolamento total no mobile: dispensa teclado, trava rolagem de fundo e oculta #root
  // (preservando 100% do estado React e posição de scroll) + restauração de foco no desktop
  useEffect(() => {
    if (!servidor) return;

    if (document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
      if (typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    }

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    const rootEl = document.getElementById('root');
    const prevRootVisibility = rootEl?.style.visibility ?? '';
    const prevRootPointerEvents = rootEl?.style.pointerEvents ?? '';

    const mq = window.matchMedia('(max-width: 767px)');
    const syncRootIsolation = () => {
      if (!rootEl) return;
      if (mq.matches) {
        rootEl.style.visibility = 'hidden';
        rootEl.style.pointerEvents = 'none';
      } else {
        rootEl.style.visibility = prevRootVisibility;
        rootEl.style.pointerEvents = prevRootPointerEvents;
      }
    };

    syncRootIsolation();
    mq.addEventListener('change', syncRootIsolation);

    return () => {
      mq.removeEventListener('change', syncRootIsolation);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      if (rootEl) {
        rootEl.style.visibility = prevRootVisibility;
        rootEl.style.pointerEvents = prevRootPointerEvents;
      }
      if (
        !mq.matches &&
        previousFocusRef.current &&
        document.contains(previousFocusRef.current)
      ) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
      previousFocusRef.current = null;
    };
  }, [servidor]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (servidor) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [servidor, onClose]);

  if (!servidor || !breakdown) return null;

  const situacaoCategory = classifySituacao(servidor.situacao);
  const situacaoColor =
    situacaoCategory === 'ativo'
      ? 'text-[#4ADE80]'
      : situacaoCategory === 'afastado'
        ? 'text-[#FBBF24]'
        : situacaoCategory === 'inativo'
          ? 'text-[#F87171]'
          : 'text-[#94A8A0]';

  const detailedRubricas = hasDetailedRubricas(servidor.rubricas);

  const renderHelpTrigger = (helpKey: string, label: string) => {
    const isOpen = activeHelpKey === helpKey;
    return (
      <button
        type="button"
        onClick={() => toggleHelp(helpKey)}
        aria-expanded={isOpen}
        aria-label={`Explicação sobre ${label}`}
        title={`O que significa ${label}?`}
        className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold font-mono-num border transition-colors shrink-0 ${
          isOpen
            ? 'bg-[#7ec195] text-[#06110D] border-[#7ec195]'
            : 'bg-white/[0.05] text-[#94A8A0] border-white/[0.15] hover:border-[#7ec195]/60 hover:text-[#7ec195]'
        }`}
      >
        ?
      </button>
    );
  };

  const drawerMarkup = (
    <div
      className="no-print fixed inset-0 z-[9999] isolate h-[100dvh] w-full flex items-stretch md:items-center justify-end md:justify-center md:p-5 lg:p-7 bg-[#060B09] md:bg-black/75 md:backdrop-blur-sm overscroll-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-server-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ra-modal-enter w-full h-full md:h-auto md:max-h-[92dvh] md:max-w-3xl lg:max-w-5xl bg-[#060B09] md:rounded-2xl overflow-hidden shadow-2xl md:border border-white/15 flex flex-col text-[#F3F7F5]"
      >
        {/* Filete Editorial Superior (Desktop) */}
        <div
          aria-hidden="true"
          className="hidden md:block h-1 w-full bg-[#7ec195] shrink-0"
        />

        {/* Cabeçalho Fixo (100% opaco, shrink-0, com safe-area superior no mobile) */}
        <div className="shrink-0 bg-[#0A120F] border-b border-white/[0.1] px-4 md:px-6 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3 md:py-4">
          {/* Barra compacta de retorno no Mobile */}
          <div className="md:hidden flex items-center justify-between gap-2 mb-2.5 pb-2.5 border-b border-white/[0.07]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-1 rounded-xl bg-[#101C18] border border-white/[0.1] text-xs font-semibold text-[#7ec195] active:bg-[#153327]"
            >
              <AppIcon name="chevron-left" size={15} primaryColor="#7ec195" />
              <span>Voltar</span>
            </button>
            <span className="font-mono-num text-[11px] font-semibold text-[#94A8A0]">
              Raio-X · Mat. {servidor.matricula}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Raio-X do Servidor"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl bg-[#101C18] border border-white/[0.1] text-[#F3F7F5]"
            >
              <AppIcon name="close" size={15} />
            </button>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 md:gap-3.5 min-w-0">
              <div className="hidden sm:block shrink-0 mt-0.5">
                <AppIcon
                  name="xray"
                  size={22}
                  withContainer
                  containerVariant="active"
                  containerSize="lg"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 md:gap-2 text-[11px] md:text-xs text-[#94A8A0]">
                  <span className="hidden md:inline font-semibold text-[#7ec195]">
                    Dossiê Raio-X
                  </span>
                  <span aria-hidden="true" className="hidden md:inline">
                    ·
                  </span>
                  <span className="hidden md:inline font-mono-num font-semibold text-[#F3F7F5]">
                    Mat. {servidor.matricula}
                  </span>
                  <span aria-hidden="true" className="hidden md:inline">
                    ·
                  </span>
                  <span className={`font-semibold ${situacaoColor}`}>
                    {servidor.situacao}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{servidor.vinculo}</span>
                </div>
                <h2
                  id="drawer-server-title"
                  className="font-heading text-base md:text-xl font-extrabold text-[#F3F7F5] mt-0.5 leading-snug md:truncate"
                  title={servidor.nome}
                >
                  {servidor.nome}
                </h2>
                <p className="text-xs text-[#94A8A0] mt-0.5 leading-snug">
                  <strong className="text-[#E2EFE9] font-medium">
                    {servidor.cargo}
                  </strong>
                  {servidor.nivelSalarial &&
                    servidor.nivelSalarial !== '-' &&
                    servidor.nivelSalarial !== 'N/A' && (
                      <>
                        {' '}
                        (
                        <span className="font-mono-num text-[#7ec195]">
                          {servidor.nivelSalarial}
                        </span>
                        )
                      </>
                    )}{' '}
                  · {servidor.orgao}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Raio-X do Servidor"
              title="Fechar (Esc)"
              className="hidden md:flex min-h-[40px] min-w-[40px] items-center justify-center p-2 rounded-xl bg-[#0F1916] border border-white/[0.1] hover:border-[#7ec195]/50 text-[#F3F7F5] transition-all active:scale-95 shrink-0"
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>

          {/* Barra de 4 Abas Compactas (Exclusivo Mobile < 768px) */}
          <div className="md:hidden mt-3 grid grid-cols-4 gap-1 bg-[#060B09] border border-white/[0.1] p-1 rounded-xl">
            {(
              [
                { id: 'financeiro', label: 'Resumo' },
                { id: 'ficha', label: 'Ficha' },
                {
                  id: 'rubricas',
                  label: detailedRubricas
                    ? `Verbas (${servidor.rubricas.length})`
                    : 'Verbas',
                },
                { id: 'siglas', label: `Siglas (${serverAcronyms.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileTab(tab.id)}
                className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                  mobileTab === tab.id
                    ? 'bg-[#7ec195] text-[#06110D]'
                    : 'text-[#94A8A0] active:text-[#F3F7F5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Corpo Rolável Isolado (100% opaco, 2 colunas no desktop lg:+) */}
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] bg-[#060B09] p-4 md:p-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
            {/* COLUNA PRINCIPAL ESQUERDA (7 cols no desktop): Financeiro + Custo Total + Rubricas */}
            <div className="lg:col-span-7 space-y-5">
              {/* 01. RESUMO FINANCEIRO & CUSTO TOTAL AO MUNICÍPIO */}
              <section
                className={`${
                  mobileTab === 'financeiro' ? 'block' : 'hidden md:block'
                } space-y-3`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs md:text-sm font-bold text-[#F3F7F5]">
                    01. Resumo Financeiro & Custo ao Município
                  </h3>
                  <span className="text-[11px] text-[#94A8A0]">
                    Clique em <strong className="font-mono-num text-[#7ec195]">?</strong> para entender cada item
                  </span>
                </div>

                {/* Destaque Principal Contratual × Bruta × Líquida */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 md:gap-3">
                  <div className="ra-drawer-card col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-[#0D1613] border border-white/[0.09]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs text-[#94A8A0]">Contratual</span>
                      {renderHelpTrigger('contratual', 'Remuneração Contratual')}
                    </div>
                    <p className="mt-1 text-base md:text-lg font-bold font-mono-num text-[#F3F7F5]">
                      {formatBRL(breakdown.contratual)}
                    </p>
                    {activeHelpKey === 'contratual' && (
                      <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] leading-relaxed">
                        {FINANCIAL_TERM_HELP.contratual}
                      </p>
                    )}
                  </div>

                  <div className="ra-drawer-card-accent p-3.5 rounded-xl bg-[#10241C] border border-[#7ec195]/35">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] md:text-xs font-medium text-[#7ec195]">
                        Bruta
                      </span>
                      {renderHelpTrigger('bruta', 'Remuneração Bruta')}
                    </div>
                    <p className="mt-1 text-sm sm:text-base md:text-lg font-bold font-mono-num text-[#F3F7F5]">
                      {formatBRL(breakdown.bruto)}
                    </p>
                    {activeHelpKey === 'bruta' && (
                      <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] leading-relaxed">
                        {FINANCIAL_TERM_HELP.bruta}
                      </p>
                    )}
                  </div>

                  <div className="ra-drawer-card-accent p-3.5 rounded-xl bg-[#122B21] border border-[#7ec195]/55">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] md:text-xs font-semibold text-[#7ec195]">
                        Líquida
                      </span>
                      {renderHelpTrigger('liquida', 'Remuneração Líquida')}
                    </div>
                    <p className="mt-1 text-sm sm:text-base md:text-lg font-bold font-mono-num text-[#7ec195]">
                      {formatBRL(breakdown.liquido)}
                    </p>
                    {activeHelpKey === 'liquida' && (
                      <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] leading-relaxed">
                        {FINANCIAL_TERM_HELP.liquida}
                      </p>
                    )}
                  </div>
                </div>

                {/* BLOCO DIDÁTICO — CUSTO TOTAL AO MUNICÍPIO */}
                <div className="ra-drawer-card-accent p-4 rounded-2xl bg-[#10241C] border border-[#7ec195]/40 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-[#F3F7F5]">
                          Custo Total ao Município
                        </span>
                        {renderHelpTrigger('custoTotal', 'Custo Total ao Município')}
                      </div>
                      <p className="text-[11px] text-[#94A8A0] mt-0.5 font-mono-num">
                        Bruta ({formatBRL(breakdown.bruto)}) + Patronal (
                        {formatBRL(breakdown.patronal)}) + RAT×FAT (
                        {formatBRL(breakdown.ratFat)})
                      </p>
                    </div>
                    <strong className="font-mono-num text-lg sm:text-xl font-extrabold text-[#7ec195] shrink-0">
                      {formatBRL(breakdown.custoTotalMunicipio)}
                    </strong>
                  </div>

                  {/* Barra Segmentada de Composição do Custo Total (3 Faixas) */}
                  {breakdown.custoTotalMunicipio > 0 && (
                    <div className="space-y-2">
                      <div className="w-full h-2.5 rounded-full overflow-hidden bg-white/[0.08] flex">
                        {breakdown.pctLiquidoDoCusto > 0 && (
                          <div
                            style={{ width: `${breakdown.pctLiquidoDoCusto}%` }}
                            className="h-full ra-cost-seg-net transition-all duration-300"
                            title={`Líquido recebido: ${formatBRL(breakdown.liquidoPositivo)}`}
                          />
                        )}
                        {breakdown.pctRetencoesDoCusto > 0 && (
                          <div
                            style={{ width: `${breakdown.pctRetencoesDoCusto}%` }}
                            className="h-full ra-cost-seg-deductions transition-all duration-300"
                            title={`Retenções/descontos: ${formatBRL(breakdown.retencoes)}`}
                          />
                        )}
                        {breakdown.pctEncargosDoCusto > 0 && (
                          <div
                            style={{ width: `${breakdown.pctEncargosDoCusto}%` }}
                            className="h-full ra-cost-seg-employer transition-all duration-300"
                            title={`Encargos pagos pela Prefeitura: ${formatBRL(breakdown.encargosPatronais)}`}
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                        <div className="flex items-center justify-between sm:justify-start gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[#B8CBC3]">
                            <span className="w-2.5 h-2.5 rounded-xs ra-cost-seg-net shrink-0" />
                            Líquido (servidor)
                          </span>
                          <strong className="font-mono-num text-[#F3F7F5]">
                            {formatPercent(breakdown.pctLiquidoDoCusto)}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between sm:justify-start gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[#B8CBC3]">
                            <span className="w-2.5 h-2.5 rounded-xs ra-cost-seg-deductions shrink-0" />
                            Retenções
                          </span>
                          <strong className="font-mono-num text-[#F3F7F5]">
                            {formatPercent(breakdown.pctRetencoesDoCusto)}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between sm:justify-start gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[#B8CBC3]">
                            <span className="w-2.5 h-2.5 rounded-xs ra-cost-seg-employer shrink-0" />
                            Encargos (Prefeitura)
                          </span>
                          <strong className="font-mono-num text-[#F3F7F5]">
                            {formatPercent(breakdown.pctEncargosDoCusto)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Nota Cidadã Explicativa */}
                  <div className="p-2.5 rounded-xl bg-[#0D1613] border border-white/[0.08] text-[11px] text-[#94A8A0] leading-relaxed">
                    {breakdown.isAutonomoSemBruto ? (
                      <>
                        <strong className="text-[#F3F7F5]">
                          Registro de prestador autônomo:
                        </strong>{' '}
                        nesta competência constam apenas os recolhimentos
                        previdenciários (INSS / Patronal) vinculados ao serviço
                        prestado, sem remuneração bruta salarial lançada no CSV.
                      </>
                    ) : (
                      <>
                        <strong className="text-[#F3F7F5]">
                          Por que o Custo Total é maior que o salário?
                        </strong>{' '}
                        Além da Remuneração Bruta (que já inclui o líquido e os
                        descontos do servidor), a Prefeitura paga{' '}
                        <strong className="font-mono-num text-[#7ec195]">
                          {formatBRL(breakdown.encargosPatronais)}
                        </strong>{' '}
                        em encargos patronais ao INSS — valor recolhido pelo
                        município que{' '}
                        <strong className="text-[#F3F7F5]">
                          não entra na conta bancária do servidor
                        </strong>
                        .
                      </>
                    )}
                  </div>
                </div>

                {/* Encargos & Contribuições com Explicação Direta */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="ra-drawer-card p-3 rounded-xl bg-[#0D1613] border border-white/[0.09]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-[#F3F7F5]">
                        RGPS Empregado
                      </span>
                      {renderHelpTrigger('rgpsEmpregado', 'RGPS Empregado')}
                    </div>
                    <p className="mt-1 text-sm font-bold font-mono-num text-[#F3F7F5]">
                      {formatBRL(breakdown.rgpsEmpregado)}
                    </p>
                    <span className="text-[10px] text-[#94A8A0] block mt-0.5">
                      INSS descontado do servidor
                    </span>
                    {activeHelpKey === 'rgpsEmpregado' && (
                      <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] leading-relaxed">
                        {FINANCIAL_TERM_HELP.rgpsEmpregado}
                      </p>
                    )}
                  </div>

                  <div className="ra-drawer-card p-3 rounded-xl bg-[#0D1613] border border-white/[0.09]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-[#F3F7F5]">
                        RAT × FAT
                      </span>
                      {renderHelpTrigger('ratFat', 'RAT × FAT')}
                    </div>
                    <p className="mt-1 text-sm font-bold font-mono-num text-[#F3F7F5]">
                      {formatBRL(breakdown.ratFat)}
                    </p>
                    <span className="text-[10px] text-[#94A8A0] block mt-0.5">
                      Seguro acidente (Prefeitura)
                    </span>
                    {activeHelpKey === 'ratFat' && (
                      <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] leading-relaxed">
                        {FINANCIAL_TERM_HELP.ratFat}
                      </p>
                    )}
                  </div>

                  <div className="ra-drawer-card p-3 rounded-xl bg-[#0D1613] border border-white/[0.09]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-semibold text-[#F3F7F5]">
                        RGPS Patronal
                      </span>
                      {renderHelpTrigger('rgpsPatronal', 'RGPS Patronal')}
                    </div>
                    <p className="mt-1 text-sm font-bold font-mono-num text-[#7ec195]">
                      {formatBRL(breakdown.patronal)}
                    </p>
                    <span className="text-[10px] text-[#94A8A0] block mt-0.5">
                      Cota INSS da Prefeitura
                    </span>
                    {activeHelpKey === 'rgpsPatronal' && (
                      <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] leading-relaxed">
                        {FINANCIAL_TERM_HELP.rgpsPatronal}
                      </p>
                    )}
                  </div>
                </div>

                {/* Atalho Mobile para o Glossário de Siglas */}
                <div className="md:hidden pt-1">
                  <button
                    type="button"
                    onClick={() => setMobileTab('siglas')}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0D1613] border border-[#7ec195]/35 text-xs font-semibold text-[#7ec195] flex items-center justify-between"
                  >
                    <span>
                      Entender as {serverAcronyms.length} siglas deste servidor
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </section>

              {/* 03. RUBRICAS E VERBAS */}
              <section
                className={`${
                  mobileTab === 'rubricas' ? 'block' : 'hidden md:block'
                }`}
              >
                {detailedRubricas ? (
                  <>
                    <div className="flex items-center justify-between mb-2.5">
                      <div>
                        <h3 className="text-xs md:text-sm font-bold text-[#F3F7F5]">
                          03. Rubricas e Verbas ({servidor.rubricas.length}{' '}
                          {servidor.rubricas.length === 1 ? 'linha' : 'linhas'})
                        </h3>
                        <p className="text-[11px] text-[#94A8A0]">
                          Lançamentos individuais de Descrição e Valor R$ desta
                          matrícula.
                        </p>
                      </div>
                    </div>

                    {/* Mobile: Cartões Sólidos */}
                    <div className="md:hidden space-y-2">
                      {servidor.rubricas.map((rub, idx) => (
                        <div
                          key={`mob-${rub.linhaOriginal}-${idx}`}
                          className="p-3 rounded-xl bg-[#0D1613] border border-white/[0.09] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <span className="font-mono-num text-[10px] text-[#94A8A0] block">
                              Linha #{rub.linhaOriginal}
                            </span>
                            <p className="text-xs font-semibold text-[#F3F7F5] leading-snug mt-0.5 break-words">
                              {rub.descricao}
                            </p>
                          </div>
                          <strong className="font-mono-num text-xs font-bold text-[#7ec195] shrink-0">
                            {formatBRL(rub.valor)}
                          </strong>
                        </div>
                      ))}

                      <div className="p-3.5 rounded-xl bg-[#10241C] border border-[#7ec195]/40 flex items-center justify-between text-xs font-bold">
                        <span className="text-[#F3F7F5]">
                          Soma das Rubricas ({servidor.rubricas.length})
                        </span>
                        <span className="font-mono-num text-sm text-[#7ec195]">
                          {formatBRL(servidor.totalRubricasValor)}
                        </span>
                      </div>
                    </div>

                    {/* Desktop: Tabela */}
                    <div className="hidden md:block bg-[#0D1613] border border-white/[0.09] rounded-2xl overflow-hidden">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#0A120F] border-b border-white/[0.08] text-[#94A8A0]">
                            <th className="py-2.5 px-3.5 font-semibold w-20">
                              Linha
                            </th>
                            <th className="py-2.5 px-3.5 font-semibold">
                              Descrição da Rubrica
                            </th>
                            <th className="py-2.5 px-3.5 font-semibold text-right">
                              Valor (R$)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {servidor.rubricas.map((rub, idx) => (
                            <tr
                              key={`${rub.linhaOriginal}-${idx}`}
                              className={`ra-table-row ${
                                idx % 2 === 0
                                  ? 'ra-table-row-even'
                                  : 'ra-table-row-odd'
                              }`}
                            >
                              <td className="py-2.5 px-3.5 font-mono-num text-[#94A8A0]">
                                #{rub.linhaOriginal}
                              </td>
                              <td className="py-2.5 px-3.5 font-medium text-[#F3F7F5]">
                                {rub.descricao}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono-num font-semibold text-right text-[#7ec195]">
                                {formatBRL(rub.valor)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#122B21] border-t border-[#7ec195]/40 font-semibold text-[#F3F7F5]">
                            <td colSpan={2} className="py-2.5 px-3.5">
                              Soma das Rubricas ({servidor.rubricas.length})
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono-num text-[#7ec195]">
                              {formatBRL(servidor.totalRubricasValor)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="ra-drawer-card p-4 rounded-2xl bg-[#0D1613] border border-white/[0.09] space-y-2">
                    <div className="flex items-center gap-2">
                      <AppIcon name="list" size={16} primaryColor="#7ec195" />
                      <h3 className="text-xs md:text-sm font-bold text-[#F3F7F5]">
                        03. Rubricas e Verbas (Formato Consolidado)
                      </h3>
                    </div>
                    <p className="text-xs text-[#94A8A0] leading-relaxed">
                      Esta competência foi publicada no Portal da Transparência
                      em formato consolidado, sem abertura por verba individual
                      no CSV oficial. Todos os totais oficiais (Contratual,
                      Bruto, Líquido e Encargos) estão detalhados no bloco
                      acima.
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* COLUNA LATERAL DIREITA (5 cols no desktop): Ficha Funcional + Glossário de Siglas */}
            <div className="lg:col-span-5 space-y-5">
              {/* 02. FICHA FUNCIONAL COMPLETA */}
              <section
                className={`${
                  mobileTab === 'ficha' ? 'block' : 'hidden md:block'
                }`}
              >
                <h3 className="text-xs md:text-sm font-bold text-[#F3F7F5] mb-2.5">
                  02. Ficha Funcional
                </h3>
                <div className="bg-[#0D1613] border border-white/[0.09] rounded-2xl p-3.5 md:p-4 grid grid-cols-2 gap-y-3 gap-x-3 text-xs">
                  <div className="ra-drawer-field col-span-2 sm:col-span-1">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Entidade
                    </span>
                    <strong className="text-[#F3F7F5] font-semibold">
                      {servidor.entidade}
                    </strong>
                  </div>
                  <div className="ra-drawer-field col-span-2 sm:col-span-1">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Órgão
                    </span>
                    <strong className="text-[#F3F7F5] font-semibold">
                      {servidor.orgao}
                    </strong>
                  </div>
                  <div className="ra-drawer-field col-span-2">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Lotação
                    </span>
                    <strong className="text-[#F3F7F5] font-semibold">
                      {servidor.lotacao}
                    </strong>
                  </div>
                  <div className="ra-drawer-field col-span-2">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Organograma Orçamentário
                    </span>
                    <strong className="text-[#F3F7F5] font-semibold">
                      {servidor.organograma}
                    </strong>
                  </div>
                  <div className="ra-drawer-field col-span-2">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Cargo
                    </span>
                    <strong className="text-[#F3F7F5] font-semibold">
                      {servidor.cargo}
                    </strong>
                  </div>
                  <div className="ra-drawer-field">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Nível Salarial
                    </span>
                    <strong className="text-[#7ec195] font-mono-num font-semibold">
                      {servidor.nivelSalarial}
                    </strong>
                  </div>
                  <div className="ra-drawer-field">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Matrícula / Tipo
                    </span>
                    <strong className="text-[#F3F7F5] font-mono-num font-semibold">
                      {servidor.matricula} ({servidor.tipoMatricula})
                    </strong>
                  </div>
                  <div className="ra-drawer-field col-span-2 sm:col-span-1">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Vínculo
                    </span>
                    <strong className="text-[#F3F7F5] font-semibold">
                      {servidor.vinculo}
                    </strong>
                  </div>
                  <div className="ra-drawer-field">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Situação
                    </span>
                    <strong className={`font-semibold ${situacaoColor}`}>
                      {servidor.situacao}
                    </strong>
                  </div>
                  <div className="ra-drawer-field col-span-2">
                    <span className="text-[11px] text-[#94A8A0] block">
                      Efetivo em Cargo Comissionado
                    </span>
                    <strong className="text-[#7ec195] font-semibold">
                      {servidor.efetivoComissionadoRaw}
                    </strong>
                  </div>
                </div>
              </section>

              {/* 04. GLOSSÁRIO CONTEXTUAL DE SIGLAS DESTE SERVIDOR */}
              <section
                className={`${
                  mobileTab === 'siglas' ? 'block' : 'hidden md:block'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <h3 className="text-xs md:text-sm font-bold text-[#F3F7F5]">
                    04. Entenda as Siglas deste Registro
                  </h3>
                  <span className="font-mono-num text-[11px] text-[#7ec195] font-semibold">
                    {serverAcronyms.length} siglas
                  </span>
                </div>

                <div className="space-y-2">
                  {serverAcronyms.map((entry) => (
                    <div
                      key={entry.sigla}
                      className="ra-drawer-card p-3 rounded-xl bg-[#0D1613] border border-white/[0.09] space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="ra-glossary-badge px-2 py-0.5 rounded-md font-mono-num text-[10px] font-bold tracking-wide">
                          {entry.sigla}
                        </span>
                        <strong className="text-xs font-bold text-[#F3F7F5] leading-snug">
                          {entry.titulo}
                        </strong>
                      </div>
                      <p className="text-[11px] text-[#94A8A0] leading-relaxed">
                        {entry.descricao}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Rodapé Fixo de Ações (100% opaco, shrink-0 + safe-area-inset-bottom) */}
        <div className="shrink-0 bg-[#0A120F] border-t border-white/[0.1] px-4 md:px-6 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] md:py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={exportingType !== null}
              className="min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-60 rounded-xl transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <AppIcon
                name="pdf"
                size={16}
                primaryColor="#06110D"
                accentColor="#122620"
              />
              <span>
                {exportingType === 'pdf' ? 'Gerando...' : 'Baixar PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={exportingType !== null}
              className="min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F3F7F5] bg-[#10241C] border border-[#7ec195]/40 hover:border-[#7ec195] disabled:opacity-60 rounded-xl transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <AppIcon name="csv" size={16} />
              <span>{exportingType === 'csv' ? 'Gerando...' : 'CSV'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="hidden sm:inline-flex min-h-[42px] items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F3F7F5] bg-[#101C18] border border-white/[0.12] hover:border-[#7ec195]/45 rounded-xl transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <AppIcon
                name={copiedSummary ? 'check' : 'list'}
                size={15}
                primaryColor="#7ec195"
              />
              <span>{copiedSummary ? 'Resumo copiado!' : 'Copiar resumo'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold text-[#F3F7F5] bg-[#101C18] border border-white/[0.12] hover:border-[#7ec195]/45 rounded-xl transition-all active:scale-[0.98]"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return drawerMarkup;
  return createPortal(drawerMarkup, document.body);
};
