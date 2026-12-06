import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SITE_CONFIG } from '../config/siteConfig';
import { PayrollDataset } from '../types/payroll';
import { formatInteger } from '../utils/formatters';
import { AppIcon } from './AppIcon';

export type LegalModalTab = 'fonte' | 'lgpd' | 'responsabilidade' | 'base';

interface LegalTransparencyModalProps {
  isOpen: boolean;
  initialTab: LegalModalTab;
  dataset: PayrollDataset | null;
  onClose: () => void;
}

const TABS: Array<{ id: LegalModalTab; label: string }> = [
  { id: 'fonte', label: 'Fonte dos Dados' },
  { id: 'lgpd', label: 'LGPD & Base Legal' },
  { id: 'responsabilidade', label: 'Responsabilidade' },
  { id: 'base', label: 'Base Publicada' },
];

export const LegalTransparencyModal: React.FC<LegalTransparencyModalProps> = ({
  isOpen,
  initialTab,
  dataset,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LegalModalTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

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

  const modalMarkup = (
    <div
      className="no-print fixed inset-0 z-[9999] isolate flex items-center justify-center bg-black/85 md:backdrop-blur-sm p-3 sm:p-4 overscroll-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-transparency-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#080E0C] border border-white/15 shadow-2xl rounded-2xl overflow-hidden text-[#F3F7F5] flex flex-col max-h-[88dvh]"
      >
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AppIcon
              name="shield-tax"
              size={19}
              withContainer
              containerVariant="active"
              containerSize="md"
            />
            <div className="min-w-0">
              <h2
                id="legal-transparency-title"
                className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5] truncate"
              >
                Transparência, LGPD e Responsabilidade
              </h2>
              <p className="text-[11px] text-[#94A8A0] truncate">
                Plataforma independente baseada em dados públicos abertos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="glass-card min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#F3F7F5] hover:border-[#7ec195]/45 shrink-0"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>

        {/* Navegação de Abas */}
        <div className="px-5 pt-3 pb-2.5 border-b border-white/[0.07] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#7ec195] text-[#06110D]'
                    : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Conteúdo Rolável */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs sm:text-[13px] text-[#C8D8D1] leading-relaxed">
          {activeTab === 'fonte' && (
            <div className="space-y-3.5">
              <div className="glass-card-accent p-4 rounded-xl space-y-1.5">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#7ec195]">
                  Iniciativa Particular e Independente
                </h3>
                <p className="text-[#E2EFE9]">
                  Esta plataforma é um projeto{' '}
                  <strong className="text-white">particular e independente</strong>,
                  desenvolvido exclusivamente para facilitar a consulta cidadã, a
                  visualização e a análise estatística da folha de pagamento.{' '}
                  <strong className="text-white">
                    Não possui vínculo oficial, institucional, administrativo ou
                    financeiro
                  </strong>{' '}
                  com a Prefeitura Municipal de Rodrigues Alves (AC).
                </p>
              </div>

              <div className="glass-card p-4 rounded-xl space-y-2">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Extração Direta da Fonte Pública Oficial
                </h3>
                <p>
                  Todas as informações apresentadas neste site são{' '}
                  <strong className="text-[#F3F7F5]">
                    extraídas diretamente dos arquivos públicos (CSV)
                  </strong>{' '}
                  disponibilizados no{' '}
                  <strong className="text-[#7ec195]">
                    {SITE_CONFIG.officialSourceName}
                  </strong>
                  .
                </p>
                <p>
                  Os valores originais de remuneração contratual, bruta, líquida,
                  encargos e rubricas{' '}
                  <strong className="text-[#F3F7F5]">
                    não são alterados ou estimados
                  </strong>
                  : o sistema apenas consolida as múltiplas linhas de rubricas por{' '}
                  <code className="font-mono-num text-[#7ec195]">
                    Matrícula + Entidade
                  </code>{' '}
                  para evitar dupla contagem nas somas e tornar a leitura mais
                  acessível.
                </p>

                {SITE_CONFIG.officialPortalUrl && (
                  <div className="pt-2">
                    <a
                      href={SITE_CONFIG.officialPortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-colors"
                    >
                      <AppIcon
                        name="globe"
                        size={14}
                        primaryColor="#06110D"
                        accentColor="#122620"
                      />
                      <span>Acessar Portal da Transparência Oficial ↗</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'lgpd' && (
            <div className="space-y-3.5">
              <div className="glass-card p-4 rounded-xl space-y-2">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Conformidade com a LGPD e Lei de Acesso à Informação
                </h3>
                <p>
                  A exibição e a análise de remunerações de agentes públicos
                  encontram respaldo expresso na legislação brasileira:
                </p>
                <ul className="space-y-1.5 list-disc pl-4 text-[#C8D8D1]">
                  <li>
                    <strong className="text-[#F3F7F5]">
                      Lei de Acesso à Informação (Lei nº 12.527/2011, Art. 8º)
                    </strong>{' '}
                    e{' '}
                    <strong className="text-[#F3F7F5]">
                      Lei da Transparência (LC nº 131/2009)
                    </strong>
                    : determinam a transparência ativa dos gastos com pessoal no
                    setor público.
                  </li>
                  <li>
                    <strong className="text-[#F3F7F5]">
                      STF — Tema 483 (ARE 652.777)
                    </strong>
                    : tese de repercussão geral que reconhece a legitimidade da
                    divulgação nominal da remuneração de servidores públicos no
                    exercício do controle social.
                  </li>
                  <li>
                    <strong className="text-[#F3F7F5]">
                      LGPD (Lei nº 13.709/2018 — Art. 7º, § 4º e Art. 23)
                    </strong>
                    : autoriza o tratamento de dados tornados manifestamente
                    públicos pelo Poder Público, observando boa-fé, finalidade de
                    interesse público e transparência.
                  </li>
                </ul>
              </div>

              <div className="glass-card-accent p-4 rounded-xl space-y-2">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#7ec195]">
                  Princípio da Minimização de Dados (LGPD, Art. 6º, III)
                </h3>
                <p className="text-[#E2EFE9]">
                  Esta plataforma{' '}
                  <strong className="text-white">
                    NÃO coleta, NÃO exibe e NÃO armazena
                  </strong>{' '}
                  dados pessoais privados ou sensíveis, tais como:
                </p>
                <p className="font-mono-num text-[11px] text-[#B0E0C7]">
                  CPF · RG · Endereço residencial · Telefone · E-mail pessoal ·
                  Dados bancários · Filiação · Dados de saúde ou filiação
                  sindical/política
                </p>
                <p className="text-[#C8D8D1]">
                  São exibidos exclusivamente os campos funcionais de interesse
                  público já publicados pela própria Administração Municipal (nome
                  funcional, matrícula, cargo, órgão, lotação, vínculo, situação e
                  verbas remuneratórias).
                </p>
              </div>

              <div className="glass-card p-4 rounded-xl space-y-1.5">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Privacidade de Quem Pesquisa
                </h3>
                <p>
                  As consultas na página inicial são processadas diretamente no
                  navegador sem exigência de cadastro, sem venda de informações e
                  sem coleta de dados pessoais dos cidadãos visitantes.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'responsabilidade' && (
            <div className="space-y-3.5">
              <div className="glass-card p-4 rounded-xl space-y-2">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Responsabilidade sobre a Exatidão dos Dados
                </h3>
                <p>
                  Os registros exibidos espelham o conteúdo do arquivo público CSV
                  disponibilizado na competência indicada. Eventuais atrasos de
                  publicação, inconsistências cadastrais, retificações salariais
                  ou alterações funcionais posteriores são de{' '}
                  <strong className="text-[#F3F7F5]">
                    responsabilidade exclusiva do órgão público emissor
                  </strong>{' '}
                  (Prefeitura Municipal de Rodrigues Alves).
                </p>
                <p>
                  Este site possui caráter{' '}
                  <strong className="text-[#F3F7F5]">
                    informativo e analítico
                  </strong>
                  . Para fins oficiais, comprobatórios, administrativos ou
                  judiciais, o usuário deve consultar e obter certidões diretamente
                  no Portal da Transparência oficial do município.
                </p>
              </div>

              <div className="glass-card p-4 rounded-xl space-y-2">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Termo de Uso Adequado
                </h3>
                <p>
                  O usuário compromete-se a utilizar as informações disponíveis de
                  boa-fé, exclusivamente para fins lícitos de controle social,
                  transparência pública, estudo, pesquisa ou jornalismo de dados —
                  sendo vedado qualquer uso que viole a LGPD, promova assédio,
                  discriminação, exposição indevida ou desinformação.
                </p>
              </div>

              <div className="glass-card-accent p-4 rounded-xl space-y-1.5">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#7ec195]">
                  Solicitações de Retificação ou Contato (LGPD)
                </h3>
                <p className="text-[#E2EFE9]">
                  Correções nos dados originais da folha devem ser solicitadas
                  diretamente ao setor de Recursos Humanos ou à Ouvidoria da
                  Prefeitura Municipal de Rodrigues Alves.
                </p>
                {SITE_CONFIG.contactEmail ? (
                  <p className="text-[#E2EFE9]">
                    Para dúvidas sobre esta plataforma, atualização de base ou
                    solicitações relacionadas à LGPD, entre em contato pelo e-mail:{' '}
                    <a
                      href={`mailto:${SITE_CONFIG.contactEmail}`}
                      className="font-mono-num font-bold text-[#7ec195] underline underline-offset-4"
                    >
                      {SITE_CONFIG.contactEmail}
                    </a>
                  </p>
                ) : (
                  <p className="text-[#C8D8D1]">
                    Assim que uma retificação for publicada no Portal da
                    Transparência oficial, ela passará a ser refletida aqui na
                    atualização seguinte da competência.
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'base' && (
            <div className="space-y-3.5">
              <div className="glass-card p-4 rounded-xl space-y-3">
                <h3 className="font-heading text-xs sm:text-sm font-bold text-[#F3F7F5]">
                  Competência Publicada na Consulta Atual
                </h3>

                {dataset ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="glass-input p-3 rounded-xl">
                      <span className="text-[11px] text-[#94A8A0] block">
                        Competência
                      </span>
                      <strong className="text-[#F3F7F5] mt-0.5 block">
                        {dataset.label}
                      </strong>
                    </div>
                    <div className="glass-input p-3 rounded-xl">
                      <span className="text-[11px] text-[#94A8A0] block">
                        Arquivo CSV de Origem
                      </span>
                      <strong className="font-mono-num text-[#7ec195] mt-0.5 block truncate">
                        {dataset.fileName}
                      </strong>
                    </div>
                    <div className="glass-input p-3 rounded-xl">
                      <span className="text-[11px] text-[#94A8A0] block">
                        Servidores Únicos Consolidados
                      </span>
                      <strong className="font-mono-num text-[#F3F7F5] mt-0.5 block">
                        {formatInteger(dataset.servidores.length)} servidores
                      </strong>
                    </div>
                    <div className="glass-input p-3 rounded-xl">
                      <span className="text-[11px] text-[#94A8A0] block">
                        Lançamentos de Rubricas no CSV
                      </span>
                      <strong className="font-mono-num text-[#F3F7F5] mt-0.5 block">
                        {formatInteger(dataset.totalRawRows)} linhas ·{' '}
                        {dataset.encoding}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-[#94A8A0]">
                    Nenhuma competência publicada no momento.
                  </p>
                )}

                <p className="text-[11px] text-[#94A8A0] pt-1">
                  Metodologia de integridade: consolidação automática por{' '}
                  <code className="font-mono-num text-[#7ec195]">
                    Matrícula + Entidade
                  </code>
                  , preservando integralmente todas as rubricas individuais sem
                  duplicar remuneração bruta, líquida ou encargos.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé do Modal */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#94A8A0]">
            Lei nº 12.527/2011 (LAI) · Lei nº 13.709/2018 (LGPD)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-colors"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalMarkup;
  return createPortal(modalMarkup, document.body);
};
