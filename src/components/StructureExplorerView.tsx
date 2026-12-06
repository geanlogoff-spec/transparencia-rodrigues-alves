import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_REPORT_FOOTER_DISCLAIMER,
  GlobalFilters,
  INITIAL_FILTERS,
  PayrollDataset,
  ServidorConsolidado,
} from '../types/payroll';
import {
  ExplorerDimensionMode,
  groupServidoresByDimension,
} from '../utils/analytics';
import {
  classifySituacao,
  formatBRL,
  formatInteger,
  formatPercent,
  normalizeText,
} from '../utils/formatters';
import { AppIcon } from './AppIcon';

interface StructureExplorerViewProps {
  dataset: PayrollDataset;
  servidores: ServidorConsolidado[];
  filters: GlobalFilters;
  onChangeFilters: (next: GlobalFilters) => void;
  onSelectServidor: (srv: ServidorConsolidado) => void;
  onOpenReportsForFilter: (nextFilters: GlobalFilters) => void;
  onNotify: (msg: string) => void;
}

const MODE_TABS: Array<{
  id: ExplorerDimensionMode;
  label: string;
  singular: string;
  description: string;
}> = [
  {
    id: 'lotacao',
    label: 'Lotações',
    singular: 'Lotação',
    description: 'Unidades, escolas, UBS e departamentos',
  },
  {
    id: 'orgao',
    label: 'Órgãos',
    singular: 'Órgão',
    description: 'Secretarias e gabinetes municipais',
  },
  {
    id: 'cargo',
    label: 'Cargos',
    singular: 'Cargo',
    description: 'Funções e carreiras do quadro',
  },
  {
    id: 'nivelSalarial',
    label: 'Níveis Salariais',
    singular: 'Nível Salarial',
    description: 'Classes e referências salariais',
  },
  {
    id: 'rubrica',
    label: 'Rubricas / Verbas',
    singular: 'Rubrica',
    description: 'Vencimentos, gratificações e adicionais',
  },
];

type GroupSortMode = 'valor' | 'servidores' | 'nome';

export const StructureExplorerView: React.FC<StructureExplorerViewProps> = ({
  dataset,
  servidores,
  filters,
  onChangeFilters,
  onSelectServidor,
  onOpenReportsForFilter,
  onNotify,
}) => {
  const [mode, setMode] = useState<ExplorerDimensionMode>('lotacao');
  const [groupSearch, setGroupSearch] = useState('');
  const [sortBy, setSortBy] = useState<GroupSortMode>('valor');
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [isExportingGroupPdf, setIsExportingGroupPdf] = useState(false);

  const allGroups = useMemo(
    () => groupServidoresByDimension(servidores, mode),
    [servidores, mode]
  );

  const visibleGroups = useMemo(() => {
    const q = normalizeText(groupSearch.trim());
    const filtered = q
      ? allGroups.filter((g) => normalizeText(g.key).includes(q))
      : allGroups;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'servidores') {
        return b.servidoresCount - a.servidoresCount || b.totalBruto - a.totalBruto;
      }
      if (sortBy === 'nome') {
        return a.key.localeCompare(b.key, 'pt-BR');
      }
      const valA = mode === 'rubrica' ? Math.abs(a.rubricaTotalValor || 0) : a.totalBruto;
      const valB = mode === 'rubrica' ? Math.abs(b.rubricaTotalValor || 0) : b.totalBruto;
      return valB - valA;
    });
  }, [allGroups, groupSearch, sortBy, mode]);

  useEffect(() => {
    if (visibleGroups.length === 0) {
      setSelectedKey('');
      return;
    }
    const stillExists = visibleGroups.some((g) => g.key === selectedKey);
    if (!stillExists) {
      setSelectedKey(visibleGroups[0].key);
    }
  }, [visibleGroups, selectedKey]);

  const selectedGroup = useMemo(
    () => visibleGroups.find((g) => g.key === selectedKey) || visibleGroups[0] || null,
    [visibleGroups, selectedKey]
  );

  const maxGroupValue = useMemo(() => {
    if (visibleGroups.length === 0) return 1;
    return Math.max(
      ...visibleGroups.map((g) =>
        mode === 'rubrica' ? Math.abs(g.rubricaTotalValor || 0) : g.totalBruto
      ),
      1
    );
  }, [visibleGroups, mode]);

  const currentModeInfo =
    MODE_TABS.find((t) => t.id === mode) || MODE_TABS[0];

  const isSelectedGroupFiltered = useMemo(() => {
    if (!selectedGroup) return false;
    return filters[mode].includes(selectedGroup.key);
  }, [filters, mode, selectedGroup]);

  const handleToggleGlobalFilter = () => {
    if (!selectedGroup) return;
    const current = filters[mode];
    const next = current.includes(selectedGroup.key)
      ? current.filter((v) => v !== selectedGroup.key)
      : [...current, selectedGroup.key];
    onChangeFilters({ ...filters, [mode]: next });
  };

  const handleExportGroupPDF = async () => {
    if (!selectedGroup || isExportingGroupPdf) return;
    setIsExportingGroupPdf(true);
    try {
      const { exportCleanFilteredPDF } = await import('../utils/exporters');
      let savedAuthor = '';
      let savedFooter = DEFAULT_REPORT_FOOTER_DISCLAIMER;
      try {
        savedAuthor = window.localStorage.getItem('ra_report_author_v1') || '';
        savedFooter =
          window.localStorage.getItem('ra_report_footer_v1') ||
          DEFAULT_REPORT_FOOTER_DISCLAIMER;
      } catch {
        // ignore storage errors
      }
      exportCleanFilteredPDF({
        dataset,
        servidores: selectedGroup.servidores,
        title: `Relatório por ${currentModeInfo.singular} — ${selectedGroup.key}`,
        filterDescription: `${currentModeInfo.singular}: ${selectedGroup.key}`,
        fileNameSuffix: `${currentModeInfo.singular}_${selectedGroup.key}`,
        authorLabel: savedAuthor,
        footerDisclaimer: savedFooter,
      });
      onNotify(
        `PDF limpo gerado para ${currentModeInfo.singular}: ${selectedGroup.key} (${selectedGroup.servidoresCount} servidores).`
      );
    } finally {
      setIsExportingGroupPdf(false);
    }
  };

  const handleOpenInReports = () => {
    if (!selectedGroup) return;
    onOpenReportsForFilter({
      ...INITIAL_FILTERS,
      [mode]: [selectedGroup.key],
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Cabeçalho + Seletor de Dimensão de Exploração */}
      <section className="glass-panel rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#7ec195] font-semibold">
              <span>Explorador Analítico</span>
              <span aria-hidden="true" className="text-[#94A8A0]">
                ·
              </span>
              <span className="text-[#94A8A0] font-normal">
                {currentModeInfo.description}
              </span>
            </div>
            <h2 className="font-heading text-base sm:text-xl font-bold text-[#F3F7F5] mt-1">
              Servidores por {currentModeInfo.label}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 glass-input p-1 rounded-xl">
            {MODE_TABS.map((tab) => {
              const isActive = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setGroupSearch('');
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#7ec195] text-[#06110D]'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5] hover:bg-white/[0.04]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Corpo Master-Detail (Lista de Grupos + Servidores do Grupo) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* PAINEL ESQUERDO: LISTA DE GRUPOS */}
        <aside className="lg:col-span-5 glass-panel rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <AppIcon name="search" size={15} />
              </span>
              <input
                type="text"
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                placeholder={`Filtrar ${currentModeInfo.label.toLowerCase()}...`}
                className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs glass-input rounded-xl text-[#F3F7F5] placeholder-[#94A8A0]/80 focus:outline-none focus:border-[#7ec195]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as GroupSortMode)}
              aria-label="Ordenar grupos"
              className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium glass-input rounded-xl text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
            >
              <option value="valor" className="bg-[#0A0D0C]">
                Maior valor
              </option>
              <option value="servidores" className="bg-[#0A0D0C]">
                Mais servidores
              </option>
              <option value="nome" className="bg-[#0A0D0C]">
                Ordem A–Z
              </option>
            </select>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#94A8A0] px-1">
            <span>
              <strong className="font-mono-num text-[#7ec195]">
                {formatInteger(visibleGroups.length)}
              </strong>{' '}
              {visibleGroups.length === 1 ? 'grupo' : 'grupos'}
            </span>
            <span>Clique para inspecionar</span>
          </div>

          {visibleGroups.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#94A8A0]">
              Nenhum agrupamento encontrado.
            </p>
          ) : (
            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {visibleGroups.map((group) => {
                const isSelected = selectedGroup?.key === group.key;
                const primaryValue =
                  mode === 'rubrica'
                    ? Math.abs(group.rubricaTotalValor || 0)
                    : group.totalBruto;
                const barWidth = Math.max(4, (primaryValue / maxGroupValue) * 100);

                return (
                  <button
                    key={group.key}
                    type="button"
                    onClick={() => setSelectedKey(group.key)}
                    className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${
                      isSelected
                        ? 'glass-card-accent'
                        : 'glass-card hover:border-[#7ec195]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold leading-snug line-clamp-2 ${
                          isSelected ? 'text-[#F3F7F5]' : 'text-[#E2EFE9]'
                        }`}
                        title={group.key}
                      >
                        {group.key}
                      </span>
                      <span className="font-mono-num font-bold text-[#7ec195] shrink-0">
                        {formatBRL(primaryValue)}
                      </span>
                    </div>

                    <div className="mt-2 w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        style={{ width: `${barWidth}%` }}
                        className="h-full rounded-full bg-[#7ec195]"
                      />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#94A8A0]">
                      <span>
                        <strong className="font-mono-num text-[#F3F7F5]">
                          {formatInteger(group.servidoresCount)}
                        </strong>{' '}
                        {group.servidoresCount === 1 ? 'servidor' : 'servidores'}
                      </span>
                      <span className="font-mono-num">
                        {formatPercent(group.pctFolha)} da folha
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* PAINEL DIREITO: DETALHE DO GRUPO E LISTA DE SERVIDORES */}
        <section className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-5">
          {!selectedGroup ? (
            <div className="py-16 text-center text-xs text-[#94A8A0]">
              Selecione um item à esquerda para visualizar os servidores.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Cabeçalho do Grupo Selecionado */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold text-[#7ec195]">
                    {currentModeInfo.singular}
                  </span>
                  <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5] mt-0.5 leading-snug">
                    {selectedGroup.key}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isExportingGroupPdf}
                    onClick={handleExportGroupPDF}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-60 text-[#06110D] text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    <AppIcon
                      name="pdf"
                      size={14}
                      primaryColor="#06110D"
                      accentColor="#122620"
                    />
                    <span>
                      {isExportingGroupPdf ? 'Gerando...' : 'PDF deste recorte'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenInReports}
                    className="glass-card min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl hover:border-[#7ec195]/50 text-[#F3F7F5] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <AppIcon name="report" size={14} primaryColor="#7ec195" />
                    <span>Imprimir / Personalizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleGlobalFilter}
                    className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelectedGroupFiltered
                        ? 'glass-card-accent border-[#7ec195] text-[#7ec195]'
                        : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5]'
                    }`}
                  >
                    <AppIcon name="filter" size={14} primaryColor="#7ec195" />
                    <span>
                      {isSelectedGroupFiltered ? 'Filtrado ×' : 'Filtrar Painel'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Mini KPIs do Grupo */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="glass-card p-3 rounded-xl">
                  <span className="text-[11px] text-[#94A8A0] block">
                    Servidores
                  </span>
                  <strong className="mt-1 block font-mono-num text-base font-bold text-[#F3F7F5]">
                    {formatInteger(selectedGroup.servidoresCount)}
                  </strong>
                </div>

                <div className="glass-card-accent p-3 rounded-xl">
                  <span className="text-[11px] text-[#7ec195] block">
                    {mode === 'rubrica' ? 'Total da Rubrica' : 'Folha Bruta'}
                  </span>
                  <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#F3F7F5]">
                    {formatBRL(
                      mode === 'rubrica'
                        ? Math.abs(selectedGroup.rubricaTotalValor || 0)
                        : selectedGroup.totalBruto
                    )}
                  </strong>
                </div>

                <div className="glass-card p-3 rounded-xl">
                  <span className="text-[11px] text-[#94A8A0] block">
                    {mode === 'rubrica' ? 'Média / Servidor' : 'Folha Líquida'}
                  </span>
                  <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#7ec195]">
                    {formatBRL(
                      mode === 'rubrica'
                        ? selectedGroup.mediaBruta
                        : selectedGroup.totalLiquido
                    )}
                  </strong>
                </div>

                <div className="glass-card p-3 rounded-xl">
                  <span className="text-[11px] text-[#94A8A0] block">
                    {mode === 'rubrica' ? '% da Folha' : 'Média Bruta'}
                  </span>
                  <strong className="mt-1 block font-mono-num text-sm sm:text-base font-bold text-[#F3F7F5]">
                    {mode === 'rubrica'
                      ? formatPercent(selectedGroup.pctFolha)
                      : formatBRL(selectedGroup.mediaBruta)}
                  </strong>
                </div>
              </div>

              {/* Lista de Servidores do Grupo */}
              <div>
                <div className="flex items-center justify-between text-xs text-[#94A8A0] mb-2">
                  <span>
                    Servidores neste recorte (
                    <strong className="font-mono-num text-[#F3F7F5]">
                      {formatInteger(selectedGroup.servidoresCount)}
                    </strong>
                    )
                  </span>
                  <span>Clique no servidor para abrir o Raio-X</span>
                </div>

                <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                  {selectedGroup.servidores.map((srv) => {
                    const sitCat = classifySituacao(srv.situacao);
                    const sitColor =
                      sitCat === 'ativo'
                        ? 'text-[#4ADE80]'
                        : sitCat === 'afastado'
                          ? 'text-[#FBBF24]'
                          : 'text-[#F87171]';
                    const rubricaVal =
                      mode === 'rubrica'
                        ? selectedGroup.rubricaValorByServidor?.[srv.id]
                        : undefined;

                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => onSelectServidor(srv)}
                        className="w-full text-left glass-card hover:border-[#7ec195]/50 p-3 sm:p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94A8A0]">
                            <span className="font-mono-num font-semibold text-[#7ec195]">
                              Mat. {srv.matricula}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${sitColor}`}>
                              {srv.situacao}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{srv.vinculo}</span>
                          </div>
                          <p className="font-heading text-sm font-bold text-[#F3F7F5] truncate mt-0.5">
                            {srv.nome}
                          </p>
                          <p className="text-xs text-[#94A8A0] truncate">
                            {srv.cargo}
                            {mode !== 'lotacao' && ` · ${srv.lotacao}`}
                          </p>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
                          {rubricaVal !== undefined ? (
                            <>
                              <strong className="font-mono-num text-sm font-bold text-[#7ec195]">
                                {formatBRL(rubricaVal)}
                              </strong>
                              <span className="font-mono-num text-[11px] text-[#94A8A0]">
                                Bruto: {formatBRL(srv.remuneracaoBruta)}
                              </span>
                            </>
                          ) : (
                            <>
                              <strong className="font-mono-num text-sm font-bold text-[#F3F7F5]">
                                {formatBRL(srv.remuneracaoBruta)}
                              </strong>
                              <span className="font-mono-num text-[11px] text-[#7ec195]">
                                Líq. {formatBRL(srv.remuneracaoLiquida)}
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
