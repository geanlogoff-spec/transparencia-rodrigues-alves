import React, { useMemo, useState } from 'react';
import { ServidorConsolidado } from '../types/payroll';
import {
  classifySituacao,
  formatBRL,
  formatCompactBRL,
  formatInteger,
  formatPercent,
} from '../utils/formatters';
import { AppIcon } from './AppIcon';

interface ServersTableProps {
  servidores: ServidorConsolidado[];
  onSelectServidor: (srv: ServidorConsolidado) => void;
}

type SortKey =
  | 'nome'
  | 'matricula'
  | 'cargo'
  | 'orgao'
  | 'lotacao'
  | 'organograma'
  | 'vinculo'
  | 'nivelSalarial'
  | 'situacao'
  | 'efetivoComissionado'
  | 'remuneracaoContratual'
  | 'remuneracaoBruta'
  | 'remuneracaoLiquida'
  | 'contribEmpregadoRGPS'
  | 'contribPatronalRGPS'
  | 'rubricasCount';

interface ColumnDef {
  key: SortKey;
  label: string;
  align: 'left' | 'right' | 'center';
  minWidth: string;
  defaultVisible: boolean;
  locked?: boolean;
}

const COLUMNS: ColumnDef[] = [
  {
    key: 'nome',
    label: 'Nome do Servidor',
    align: 'left',
    minWidth: '240px',
    defaultVisible: true,
    locked: true,
  },
  {
    key: 'matricula',
    label: 'Matrícula',
    align: 'left',
    minWidth: '105px',
    defaultVisible: true,
  },
  {
    key: 'cargo',
    label: 'Cargo & Nível',
    align: 'left',
    minWidth: '205px',
    defaultVisible: true,
  },
  {
    key: 'orgao',
    label: 'Órgão Municipal',
    align: 'left',
    minWidth: '205px',
    defaultVisible: true,
  },
  {
    key: 'lotacao',
    label: 'Lotação',
    align: 'left',
    minWidth: '190px',
    defaultVisible: false,
  },
  {
    key: 'organograma',
    label: 'Organograma',
    align: 'left',
    minWidth: '185px',
    defaultVisible: false,
  },
  {
    key: 'vinculo',
    label: 'Vínculo',
    align: 'left',
    minWidth: '150px',
    defaultVisible: true,
  },
  {
    key: 'nivelSalarial',
    label: 'Nível Salarial',
    align: 'left',
    minWidth: '115px',
    defaultVisible: false,
  },
  {
    key: 'situacao',
    label: 'Situação',
    align: 'left',
    minWidth: '140px',
    defaultVisible: true,
  },
  {
    key: 'efetivoComissionado',
    label: 'Efet. Comiss.',
    align: 'center',
    minWidth: '105px',
    defaultVisible: true,
  },
  {
    key: 'rubricasCount',
    label: 'Rubricas',
    align: 'right',
    minWidth: '85px',
    defaultVisible: true,
  },
  {
    key: 'remuneracaoContratual',
    label: 'Contratual (R$)',
    align: 'right',
    minWidth: '135px',
    defaultVisible: true,
  },
  {
    key: 'remuneracaoBruta',
    label: 'Rem. Bruta (R$)',
    align: 'right',
    minWidth: '150px',
    defaultVisible: true,
  },
  {
    key: 'remuneracaoLiquida',
    label: 'Rem. Líquida (R$)',
    align: 'right',
    minWidth: '145px',
    defaultVisible: true,
  },
  {
    key: 'contribEmpregadoRGPS',
    label: 'RGPS Serv. (R$)',
    align: 'right',
    minWidth: '135px',
    defaultVisible: false,
  },
  {
    key: 'contribPatronalRGPS',
    label: 'Patronal (R$)',
    align: 'right',
    minWidth: '135px',
    defaultVisible: false,
  },
];

export const ServersTable: React.FC<ServersTableProps> = ({
  servidores,
  onSelectServidor,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('remuneracaoBruta');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [viewMode, setViewMode] = useState<'auto' | 'table' | 'cards'>('auto');
  const [localQuickSearch, setLocalQuickSearch] = useState<string>('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const columnMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!showColumnMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        columnMenuRef.current &&
        !columnMenuRef.current.contains(e.target as Node)
      ) {
        setShowColumnMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowColumnMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showColumnMenu]);
  const [visibleCols, setVisibleCols] = useState<Record<SortKey, boolean>>(() => {
    const initial = {} as Record<SortKey, boolean>;
    COLUMNS.forEach((col) => {
      initial[col.key] = col.defaultVisible;
    });
    return initial;
  });

  const locallyFiltered = useMemo(() => {
    const q = localQuickSearch.trim().toLowerCase();
    if (!q) return servidores;
    return servidores.filter(
      (s) =>
        s.nome.toLowerCase().includes(q) ||
        s.matricula.toLowerCase().includes(q) ||
        s.cargo.toLowerCase().includes(q) ||
        s.orgao.toLowerCase().includes(q) ||
        s.lotacao.toLowerCase().includes(q)
    );
  }, [servidores, localQuickSearch]);

  const maxBruto = useMemo(() => {
    if (locallyFiltered.length === 0) return 1;
    return Math.max(...locallyFiltered.map((s) => s.remuneracaoBruta), 1);
  }, [locallyFiltered]);

  const tableTotals = useMemo(() => {
    let contratual = 0;
    let bruto = 0;
    let liquido = 0;
    let empregadoRGPS = 0;
    let patronalRGPS = 0;
    let rubricas = 0;

    locallyFiltered.forEach((s) => {
      contratual += s.remuneracaoContratual;
      bruto += s.remuneracaoBruta;
      liquido += s.remuneracaoLiquida;
      empregadoRGPS += s.contribEmpregadoRGPS;
      patronalRGPS += s.contribPatronalRGPS;
      rubricas += s.rubricas.length;
    });

    return {
      contratual,
      bruto,
      liquido,
      empregadoRGPS,
      patronalRGPS,
      rubricas,
    };
  }, [locallyFiltered]);

  const sortedServidores = useMemo(() => {
    const list = [...locallyFiltered];
    list.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      switch (sortKey) {
        case 'rubricasCount':
          valA = a.rubricas.length;
          valB = b.rubricas.length;
          break;
        case 'efetivoComissionado':
          valA = a.efetivoComissionado ? 1 : 0;
          valB = b.efetivoComissionado ? 1 : 0;
          break;
        default:
          valA = a[sortKey];
          valB = b[sortKey];
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }

      const cmp = String(valA).localeCompare(String(valB), 'pt-BR', {
        numeric: true,
      });
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [locallyFiltered, sortKey, sortDir]);

  const totalPages =
    pageSize === 0 ? 1 : Math.max(1, Math.ceil(sortedServidores.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const pageRows = useMemo(() => {
    if (pageSize === 0) return sortedServidores;
    const start = (safePage - 1) * pageSize;
    return sortedServidores.slice(start, start + pageSize);
  }, [sortedServidores, pageSize, safePage]);

  const activeColumns = COLUMNS.filter((c) => c.locked || visibleCols[c.key]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(
        key === 'remuneracaoBruta' ||
          key === 'remuneracaoLiquida' ||
          key === 'remuneracaoContratual' ||
          key === 'contribPatronalRGPS' ||
          key === 'contribEmpregadoRGPS' ||
          key === 'rubricasCount'
          ? 'desc'
          : 'asc'
      );
    }
    setCurrentPage(1);
  };

  const toggleColumn = (key: SortKey) => {
    if (key === 'nome') return;
    setVisibleCols((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (Object.values(next).filter(Boolean).length === 0) {
        return prev;
      }
      return next;
    });
  };

  const applyPresetColumns = (preset: 'padrao' | 'financeiro' | 'completo') => {
    const next = {} as Record<SortKey, boolean>;
    COLUMNS.forEach((col) => {
      if (col.locked) {
        next[col.key] = true;
      } else if (preset === 'completo') {
        next[col.key] = true;
      } else if (preset === 'financeiro') {
        next[col.key] = [
          'nome',
          'matricula',
          'cargo',
          'rubricasCount',
          'remuneracaoContratual',
          'remuneracaoBruta',
          'remuneracaoLiquida',
          'contribEmpregadoRGPS',
          'contribPatronalRGPS',
        ].includes(col.key);
      } else {
        next[col.key] = col.defaultVisible;
      }
    });
    setVisibleCols(next);
  };

  const renderSituacaoText = (situacao: string) => {
    const category = classifySituacao(situacao);
    if (category === 'ativo') {
      return (
        <span className="text-[11px] md:text-xs font-semibold text-[#4ADE80]" title={situacao}>
          {situacao}
        </span>
      );
    }
    if (category === 'afastado') {
      return (
        <span className="text-[11px] md:text-xs font-semibold text-[#FBBF24]" title={situacao}>
          {situacao}
        </span>
      );
    }
    if (category === 'inativo') {
      return (
        <span className="text-[11px] md:text-xs font-semibold text-[#F87171]" title={situacao}>
          {situacao}
        </span>
      );
    }
    return (
      <span className="text-[11px] md:text-xs font-medium text-[#94A8A0]" title={situacao}>
        {situacao}
      </span>
    );
  };

  const showCardsClass =
    viewMode === 'cards'
      ? 'block'
      : viewMode === 'table'
        ? 'hidden'
        : 'block md:hidden';

  const showTableClass =
    viewMode === 'table'
      ? 'block'
      : viewMode === 'cards'
        ? 'hidden'
        : 'hidden md:block';

  const cellPadClass =
    density === 'comfortable'
      ? 'py-2.5 px-2.5 md:py-3 md:px-3'
      : 'py-2 px-2 md:py-2 md:px-2.5';

  return (
    <>
      {showColumnMenu && (
        <div
          aria-hidden="true"
          onClick={() => setShowColumnMenu(false)}
          className="no-print fixed inset-0 z-[25] bg-black/65 backdrop-blur-[4px] backdrop-saturate-50 transition-opacity"
        />
      )}
      <section
        className={`glass-panel rounded-2xl relative ${
          showColumnMenu ? 'z-30' : ''
        }`}
      >
      {/* Cabeçalho e Controles Avançados da Tabela */}
      <div className="p-3.5 sm:p-5 border-b border-white/[0.07] space-y-3.5 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AppIcon
              name="users"
              size={18}
              withContainer
              containerVariant="subtle"
              containerSize="sm"
            />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F3F7F5]">
                Servidores Consolidados
              </h2>
              <p className="text-xs text-[#94A8A0] mt-0.5">
                Toque ou clique em um registro para abrir o{' '}
                <strong className="text-[#7ec195]">Raio-X do Servidor</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
            {/* Filtro rápido local da tabela */}
            <div className="relative w-full sm:w-56">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <AppIcon name="search" size={15} />
              </span>
              <input
                type="text"
                value={localQuickSearch}
                onChange={(e) => {
                  setLocalQuickSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Filtrar nome ou matrícula..."
                className="w-full min-h-[40px] pl-8 pr-7 py-1.5 text-xs glass-input rounded-xl text-[#F3F7F5] placeholder-[#94A8A0]/70 focus:outline-none focus:border-[#7ec195]"
              />
              {localQuickSearch && (
                <button
                  type="button"
                  onClick={() => setLocalQuickSearch('')}
                  aria-label="Limpar filtro da tabela"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A8A0] hover:text-[#F3F7F5] p-1"
                >
                  <AppIcon name="close" size={13} />
                </button>
              )}
            </div>

            {/* Linha de Controles Compactos no Mobile / Inline no Desktop */}
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
              {/* Alternador de Visualização (Auto / Tabela / Cartões) */}
              <div className="flex items-center glass-input rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('auto')}
                  className={`min-h-[36px] px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    viewMode === 'auto'
                      ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                  title="Automático (Cartões no celular, Tabela completa no computador)"
                >
                  Auto
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    viewMode === 'cards'
                      ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  <AppIcon
                    name="grid"
                    size={14}
                    primaryColor={viewMode === 'cards' ? '#06110D' : '#E2EFE9'}
                  />
                  <span>Cartões</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    viewMode === 'table'
                      ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  <AppIcon
                    name="list"
                    size={14}
                    primaryColor={viewMode === 'table' ? '#06110D' : '#E2EFE9'}
                  />
                  <span>Tabela</span>
                </button>
              </div>

              {/* Densidade das Linhas (Desktop) */}
              <div className="hidden md:flex items-center glass-input rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setDensity('comfortable')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    density === 'comfortable'
                      ? 'bg-[#153327]/90 text-[#7ec195] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  Detalhada
                </button>
                <button
                  type="button"
                  onClick={() => setDensity('compact')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    density === 'compact'
                      ? 'bg-[#153327]/90 text-[#7ec195] font-semibold'
                      : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                  }`}
                >
                  Compacta
                </button>
              </div>

              {/* Seletor de Colunas Visíveis */}
              <div className="relative z-30" ref={columnMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowColumnMenu((p) => !p)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#F3F7F5] glass-card hover:border-[#7ec195]/45 rounded-xl transition-all whitespace-nowrap shrink-0"
                >
                  <AppIcon name="columns" size={15} />
                  <span>Colunas ({activeColumns.length})</span>
                </button>

                {showColumnMenu && (
                  <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 mt-1.5 sm:w-64 glass-popover ra-popover-enter rounded-2xl z-50 p-3">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.08]">
                      <span className="text-xs font-semibold text-[#F3F7F5]">
                        Colunas da Tabela
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowColumnMenu(false)}
                        className="text-xs font-semibold text-[#7ec195] hover:underline"
                      >
                        Fechar
                      </button>
                    </div>

                    <div className="flex items-center gap-1 mb-2.5 pb-2 border-b border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => applyPresetColumns('padrao')}
                        className="flex-1 py-1.5 px-2 text-[11px] font-medium glass-card hover:border-[#7ec195]/40 rounded-lg text-[#F3F7F5]"
                      >
                        Padrão
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPresetColumns('financeiro')}
                        className="flex-1 py-1.5 px-2 text-[11px] font-medium glass-card hover:border-[#7ec195]/40 rounded-lg text-[#F3F7F5]"
                      >
                        Financeiro
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPresetColumns('completo')}
                        className="flex-1 py-1.5 px-2 text-[11px] font-medium glass-card hover:border-[#7ec195]/40 rounded-lg text-[#F3F7F5]"
                      >
                        Todas
                      </button>
                    </div>

                    <div className="space-y-1 max-h-60 overflow-y-auto">
                      {COLUMNS.map((col) => (
                        <label
                          key={col.key}
                          className={`flex items-center gap-2 px-2 py-2 sm:py-1.5 rounded-lg text-xs ${
                            col.locked
                              ? 'bg-[#153327]/70 text-[#7ec195] font-semibold cursor-default'
                              : 'hover:bg-white/[0.05] text-[#F3F7F5] cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={col.locked || visibleCols[col.key]}
                            disabled={col.locked}
                            onChange={() => toggleColumn(col.key)}
                            className="rounded border-white/20 bg-[#0A0F0D] text-[#7ec195] focus:ring-[#7ec195]"
                          />
                          <span>
                            {col.label}
                            {col.locked ? ' (Fixo)' : ''}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Tamanho da Página */}
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Linhas por página"
                className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium glass-input rounded-xl text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
              >
                <option value={25} className="bg-[#0A0D0C]">25 / pág.</option>
                <option value={50} className="bg-[#0A0D0C]">50 / pág.</option>
                <option value={100} className="bg-[#0A0D0C]">100 / pág.</option>
                <option value={250} className="bg-[#0A0D0C]">250 / pág.</option>
                <option value={0} className="bg-[#0A0D0C]">Todos ({sortedServidores.length})</option>
              </select>
            </div>
          </div>
        </div>

        {/* Faixa de Resumo Financeiro da Tabela Filtrada */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 pt-1 text-xs">
          <div className="px-2.5 py-2 sm:px-3 rounded-xl glass-card ra-metric-tile">
            <span className="text-[10px] sm:text-[11px] text-[#94A8A0] block">
              Servidores
            </span>
            <strong className="font-mono-num text-xs sm:text-sm font-bold text-[#F3F7F5]">
              {formatInteger(sortedServidores.length)}
            </strong>
          </div>
          <div className="px-2.5 py-2 sm:px-3 rounded-xl glass-card ra-metric-tile">
            <span className="text-[10px] sm:text-[11px] text-[#94A8A0] block">
              Contratual
            </span>
            <strong className="font-mono-num text-xs sm:text-sm font-bold text-[#F3F7F5]">
              {formatBRL(tableTotals.contratual)}
            </strong>
          </div>
          <div className="px-2.5 py-2 sm:px-3 rounded-xl glass-card-accent ra-metric-tile">
            <span className="text-[10px] sm:text-[11px] text-[#7ec195] font-medium block">
              Soma Bruta
            </span>
            <strong className="font-mono-num text-xs sm:text-sm font-bold text-[#F3F7F5]">
              {formatBRL(tableTotals.bruto)}
            </strong>
          </div>
          <div className="px-2.5 py-2 sm:px-3 rounded-xl glass-card-accent ra-metric-tile border-[#7ec195]/55">
            <span className="text-[10px] sm:text-[11px] text-[#7ec195] font-medium block">
              Soma Líquida
            </span>
            <strong className="font-mono-num text-xs sm:text-sm font-bold text-[#7ec195]">
              {formatBRL(tableTotals.liquido)}
            </strong>
          </div>
          <div className="px-2.5 py-2 sm:px-3 rounded-xl glass-card ra-metric-tile">
            <span className="text-[10px] sm:text-[11px] text-[#94A8A0] block">
              RGPS Empregado
            </span>
            <strong className="font-mono-num text-xs sm:text-sm font-bold text-[#F3F7F5]">
              {formatBRL(tableTotals.empregadoRGPS)}
            </strong>
          </div>
          <div className="px-2.5 py-2 sm:px-3 rounded-xl glass-card ra-metric-tile">
            <span className="text-[10px] sm:text-[11px] text-[#94A8A0] block">
              RGPS Patronal
            </span>
            <strong className="font-mono-num text-xs sm:text-sm font-bold text-[#F3F7F5]">
              {formatBRL(tableTotals.patronalRGPS)}
            </strong>
          </div>
        </div>
      </div>

      {/* Estado Vazio */}
      {sortedServidores.length === 0 ? (
        <div className="p-10 sm:p-12 text-center">
          <h3 className="text-sm font-semibold text-[#F3F7F5]">
            Nenhum servidor encontrado para os critérios informados.
          </h3>
          <p className="text-xs text-[#94A8A0] mt-1">
            Verifique o termo digitado ou limpe os filtros ativos.
          </p>
        </div>
      ) : (
        <>
          {/* MODO CARTÕES INTERATIVOS (Padrão no Mobile em Auto, ou quando "Cartões" está ativo) */}
          <div className={showCardsClass}>
            <div className="px-3.5 sm:px-4 py-2.5 bg-white/[0.02] border-b border-white/[0.07] flex items-center justify-between gap-2 text-xs">
              <span className="text-[#94A8A0] font-medium shrink-0">Ordenar:</span>
              <div className="flex items-center gap-1.5 flex-1 sm:flex-initial justify-end">
                <select
                  value={sortKey}
                  onChange={(e) => handleSort(e.target.value as SortKey)}
                  className="min-h-[38px] px-2.5 py-1.5 glass-input rounded-lg text-xs font-semibold text-[#F3F7F5] max-w-[180px] sm:max-w-none truncate"
                >
                  <option value="remuneracaoBruta" className="bg-[#0A0D0C]">Remuneração Bruta</option>
                  <option value="remuneracaoLiquida" className="bg-[#0A0D0C]">Remuneração Líquida</option>
                  <option value="nome" className="bg-[#0A0D0C]">Nome do Servidor</option>
                  <option value="matricula" className="bg-[#0A0D0C]">Matrícula</option>
                  <option value="cargo" className="bg-[#0A0D0C]">Cargo</option>
                  <option value="orgao" className="bg-[#0A0D0C]">Órgão</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  className="min-h-[38px] px-2.5 py-1.5 glass-card rounded-lg font-bold text-[#7ec195] shrink-0"
                >
                  {sortDir === 'asc' ? '↑ Cresc.' : '↓ Decr.'}
                </button>
              </div>
            </div>

            <div className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 max-h-[700px] overflow-y-auto">
              {pageRows.map((srv) => {
                const retencaoPct =
                  srv.remuneracaoBruta > 0
                    ? (srv.remuneracaoLiquida / srv.remuneracaoBruta) * 100
                    : 0;
                const barWidthPct = Math.min(
                  100,
                  Math.max(6, (srv.remuneracaoBruta / maxBruto) * 100)
                );

                return (
                  <article
                    key={srv.id}
                    onClick={() => onSelectServidor(srv)}
                    className="group p-3.5 sm:p-4 rounded-2xl glass-card ra-card-interactive hover:border-[#7ec195]/50 cursor-pointer flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A8A0]">
                            <span className="font-mono-num font-bold text-[#7ec195]">
                              Mat. {srv.matricula}
                            </span>
                            <span>·</span>
                            <span>{srv.tipoMatricula}</span>
                            <span>·</span>
                            {renderSituacaoText(srv.situacao)}
                          </div>
                          <h3 className="text-sm font-bold text-[#F3F7F5] mt-1 leading-snug break-words ra-table-name-text">
                            {srv.nome}
                          </h3>
                          <p className="text-xs text-[#94A8A0] mt-0.5 leading-snug">
                            {srv.cargo} (<span className="font-mono-num text-[#7ec195]">{srv.nivelSalarial}</span>)
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectServidor(srv);
                          }}
                          className="ra-card-raiox-btn min-h-[40px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-xl active:scale-[0.97] shrink-0"
                        >
                          <AppIcon
                            name="xray"
                            size={14}
                            disableHoverAnimation
                            primaryColor="currentColor"
                            accentColor="currentColor"
                          />
                          <span>Raio-X</span>
                        </button>
                      </div>

                      <div className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A8A0] space-y-0.5">
                        <p className="truncate">
                          <strong className="text-[#F3F7F5]">Órgão:</strong> {srv.orgao}
                        </p>
                        <p className="truncate">
                          <strong className="text-[#F3F7F5]">Lotação:</strong> {srv.lotacao}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-1.5">
                          <span>
                            <strong className="text-[#F3F7F5]">Vínculo:</strong> {srv.vinculo}
                          </span>
                          <span>·</span>
                          <span>
                            <strong className="text-[#F3F7F5]">Comiss.:</strong>{' '}
                            {srv.efetivoComissionadoRaw}
                          </span>
                          <span>·</span>
                          <span>
                            <strong className="font-mono-num text-[#7ec195]">
                              {srv.rubricas.length}
                            </strong>{' '}
                            {srv.rubricas.length === 1 ? 'rubrica' : 'rubricas'}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Faixa Financeira Compacta com Barra Proporcional */}
                    <div className="pt-2 border-t border-white/[0.07] space-y-2">
                      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-xs">
                        <div className="p-2 rounded-xl glass-card min-w-0">
                          <span className="text-[10px] text-[#94A8A0] block truncate">
                            Contratual
                          </span>
                          <strong className="font-mono-num text-[11px] sm:text-xs font-semibold text-[#F3F7F5] block truncate">
                            {formatBRL(srv.remuneracaoContratual)}
                          </strong>
                        </div>
                        <div className="p-2 rounded-xl glass-card-accent min-w-0">
                          <span className="text-[10px] text-[#7ec195] block truncate">
                            Bruto
                          </span>
                          <strong className="font-mono-num text-[11px] sm:text-xs font-bold text-[#F3F7F5] block truncate">
                            {formatBRL(srv.remuneracaoBruta)}
                          </strong>
                        </div>
                        <div className="p-2 rounded-xl glass-card-accent border-[#7ec195]/55 min-w-0">
                          <span className="text-[10px] text-[#7ec195] block truncate">
                            Líquido ({formatPercent(retencaoPct)})
                          </span>
                          <strong className="font-mono-num text-[11px] sm:text-xs font-bold text-[#7ec195] block truncate">
                            {formatBRL(srv.remuneracaoLiquida)}
                          </strong>
                        </div>
                      </div>

                      <div className="w-full bg-white/[0.06] h-1 rounded-full overflow-hidden">
                        <div
                          className="bg-[#7ec195] h-full rounded-full"
                          style={{ width: `${barWidthPct}%` }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* MODO TABELA HTML NATIVA (Com Coluna "Nome do Servidor" Fixa à Esquerda no Mobile) */}
          <div className={showTableClass}>
            {/* Dica de rolagem horizontal com coluna fixa exclusiva para mobile */}
            <div className="md:hidden px-3.5 py-2 glass-card-accent border-x-0 border-t-0 flex items-center justify-between text-[11px] text-[#7ec195]">
              <span>Nome fixo · Deslize para o lado →</span>
              <span className="font-mono-num font-semibold">
                {activeColumns.length} colunas
              </span>
            </div>

            <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
              <table className="w-full min-w-[920px] md:min-w-[1120px] text-left border-collapse text-xs">
                <thead className="sticky top-0 z-20 bg-[#0D1411] border-b border-white/[0.09] text-[#94A8A0] shadow-xs">
                  <tr>
                    {activeColumns.map((col) => {
                      const isSorted = sortKey === col.key;
                      const isStickyName = col.key === 'nome';
                      return (
                        <th
                          key={col.key}
                          style={{
                            minWidth: isStickyName ? undefined : col.minWidth,
                          }}
                          className={`py-3 px-2.5 md:px-3 font-semibold select-none ${
                            isStickyName
                              ? 'sticky left-0 z-30 bg-[#0D1411] min-w-[175px] max-w-[200px] md:min-w-[250px] md:max-w-none border-r border-white/[0.08] md:border-r-0'
                              : ''
                          } ${
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className={`inline-flex items-center gap-1.5 hover:text-[#F3F7F5] transition-colors whitespace-nowrap ${
                              isSorted ? 'text-[#7ec195] font-bold' : ''
                            }`}
                          >
                            <span>{col.label}</span>
                            {isSorted && (
                              <span className="text-[#7ec195] font-bold">
                                {sortDir === 'asc' ? '↑' : '↓'}
                              </span>
                            )}
                          </button>
                        </th>
                      );
                    })}
                    <th className="py-3 px-2.5 md:px-3 font-semibold text-right w-20 md:w-24 sticky right-0 z-20 bg-[#0D1411]">
                      Inspeção
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.06]">
                  {pageRows.map((srv, idx) => {
                    const barWidthPct = Math.min(
                      100,
                      Math.max(5, (srv.remuneracaoBruta / maxBruto) * 100)
                    );
                    const pctLiq =
                      srv.remuneracaoBruta > 0
                        ? (srv.remuneracaoLiquida / srv.remuneracaoBruta) * 100
                        : 0;
                    const isEven = idx % 2 === 0;
                    const rowToneClass = isEven
                      ? 'ra-table-row-even'
                      : 'ra-table-row-odd';

                    return (
                      <tr
                        key={srv.id}
                        onClick={() => onSelectServidor(srv)}
                        className={`group ra-table-row cursor-pointer ${rowToneClass}`}
                      >
                        {activeColumns.map((col) => {
                          switch (col.key) {
                            case 'nome':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} sticky left-0 z-10 ra-table-sticky-cell ra-table-sticky-name min-w-[175px] max-w-[200px] md:min-w-[250px] md:max-w-none border-r border-white/[0.07] md:border-r-0`}
                                >
                                  <div className="ra-table-name-text font-bold text-[#F3F7F5] text-xs sm:text-[13px] leading-snug break-words">
                                    {srv.nome}
                                  </div>
                                  <div className="md:hidden text-[10px] font-mono-num text-[#7ec195] mt-0.5">
                                    Mat. {srv.matricula} · {srv.cargo}
                                  </div>
                                  {density === 'comfortable' && (
                                    <div className="hidden md:block text-[11px] text-[#94A8A0] mt-0.5">
                                      Lotação: {srv.lotacao}
                                    </div>
                                  )}
                                </td>
                              );

                            case 'matricula':
                              return (
                                <td key={col.key} className={`${cellPadClass} whitespace-nowrap`}>
                                  <span className="font-mono-num font-bold text-[#7ec195] block">
                                    {srv.matricula}
                                  </span>
                                  {density === 'comfortable' && (
                                    <span className="text-[11px] text-[#94A8A0] block">
                                      {srv.tipoMatricula}
                                    </span>
                                  )}
                                </td>
                              );

                            case 'cargo':
                              return (
                                <td key={col.key} className={cellPadClass}>
                                  <div className="font-medium text-[#F3F7F5]">
                                    {srv.cargo}
                                  </div>
                                  {density === 'comfortable' && (
                                    <div className="font-mono-num text-[11px] text-[#94A8A0] mt-0.5">
                                      Nível: {srv.nivelSalarial}
                                    </div>
                                  )}
                                </td>
                              );

                            case 'orgao':
                              return (
                                <td key={col.key} className={`${cellPadClass} text-[#F3F7F5]`}>
                                  <div className="font-medium">{srv.orgao}</div>
                                  {density === 'comfortable' && (
                                    <div className="text-[11px] text-[#94A8A0] mt-0.5">
                                      {srv.entidade}
                                    </div>
                                  )}
                                </td>
                              );

                            case 'lotacao':
                              return (
                                <td key={col.key} className={`${cellPadClass} text-[#94A8A0]`}>
                                  {srv.lotacao}
                                </td>
                              );

                            case 'organograma':
                              return (
                                <td key={col.key} className={`${cellPadClass} text-[#94A8A0]`}>
                                  {srv.organograma}
                                </td>
                              );

                            case 'vinculo':
                              return (
                                <td key={col.key} className={`${cellPadClass} text-[#94A8A0]`}>
                                  {srv.vinculo}
                                </td>
                              );

                            case 'nivelSalarial':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} font-mono-num text-[#94A8A0]`}
                                >
                                  {srv.nivelSalarial}
                                </td>
                              );

                            case 'situacao':
                              return (
                                <td key={col.key} className={cellPadClass}>
                                  {renderSituacaoText(srv.situacao)}
                                </td>
                              );

                            case 'efetivoComissionado':
                              return (
                                <td key={col.key} className={`${cellPadClass} text-center`}>
                                  {srv.efetivoComissionado ? (
                                    <span className="font-semibold text-[#7ec195] underline decoration-[#7ec195] decoration-2 underline-offset-4">
                                      Sim
                                    </span>
                                  ) : (
                                    <span className="text-[#94A8A0]">Não</span>
                                  )}
                                </td>
                              );

                            case 'rubricasCount':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} text-right font-mono-num font-semibold text-[#F3F7F5]`}
                                >
                                  {srv.rubricas.length}
                                </td>
                              );

                            case 'remuneracaoContratual':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} text-right font-mono-num text-[#94A8A0] whitespace-nowrap`}
                                >
                                  {formatBRL(srv.remuneracaoContratual)}
                                </td>
                              );

                            case 'remuneracaoBruta':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} text-right whitespace-nowrap`}
                                >
                                  <span className="font-mono-num font-bold text-[#F3F7F5] block">
                                    {formatBRL(srv.remuneracaoBruta)}
                                  </span>
                                  {density === 'comfortable' && (
                                    <div className="w-24 ml-auto bg-white/[0.06] h-1.5 rounded-full mt-1 overflow-hidden">
                                      <div
                                        className="bg-[#7ec195] h-full rounded-full"
                                        style={{ width: `${barWidthPct}%` }}
                                      />
                                    </div>
                                  )}
                                </td>
                              );

                            case 'remuneracaoLiquida':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} text-right whitespace-nowrap`}
                                >
                                  <span className="font-mono-num font-bold text-[#7ec195] block">
                                    {formatBRL(srv.remuneracaoLiquida)}
                                  </span>
                                  {density === 'comfortable' && (
                                    <span className="font-mono-num text-[10px] text-[#94A8A0] block">
                                      {formatPercent(pctLiq)} do bruto
                                    </span>
                                  )}
                                </td>
                              );

                            case 'contribEmpregadoRGPS':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} text-right font-mono-num text-[#94A8A0] whitespace-nowrap`}
                                >
                                  {formatBRL(srv.contribEmpregadoRGPS)}
                                </td>
                              );

                            case 'contribPatronalRGPS':
                              return (
                                <td
                                  key={col.key}
                                  className={`${cellPadClass} text-right font-mono-num text-[#94A8A0] whitespace-nowrap`}
                                >
                                  {formatBRL(srv.contribPatronalRGPS)}
                                </td>
                              );
                          }
                        })}

                        <td
                          className={`${cellPadClass} text-right whitespace-nowrap sticky right-0 z-10 ra-table-sticky-cell`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectServidor(srv);
                            }}
                            className="ra-table-raiox-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg active:scale-[0.96]"
                          >
                            <AppIcon
                              name="xray"
                              size={14}
                              disableHoverAnimation
                              primaryColor="currentColor"
                              accentColor="currentColor"
                            />
                            <span>Raio-X</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot className="sticky bottom-0 z-20 bg-[#0F241C] border-t border-[#7ec195]/50 text-xs font-bold text-[#F3F7F5]">
                  <tr>
                    {activeColumns.map((col, idx) => {
                      if (col.key === 'nome') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 sticky left-0 z-30 bg-[#0F241C] text-[#7ec195] border-r border-white/[0.08] md:border-r-0"
                          >
                            TOTAL ({formatInteger(sortedServidores.length)} serv.)
                          </td>
                        );
                      }
                      if (idx === 1 && col.key === 'matricula') {
                        return (
                          <td key={col.key} className="py-3 px-2.5 md:px-3 text-[#94A8A0] font-normal">
                            Consolidado
                          </td>
                        );
                      }
                      if (col.key === 'rubricasCount') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 text-right font-mono-num"
                          >
                            {formatInteger(tableTotals.rubricas)}
                          </td>
                        );
                      }
                      if (col.key === 'remuneracaoContratual') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 text-right font-mono-num whitespace-nowrap"
                          >
                            {formatBRL(tableTotals.contratual)}
                          </td>
                        );
                      }
                      if (col.key === 'remuneracaoBruta') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 text-right font-mono-num text-[#F3F7F5] whitespace-nowrap"
                          >
                            {formatBRL(tableTotals.bruto)}
                          </td>
                        );
                      }
                      if (col.key === 'remuneracaoLiquida') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 text-right font-mono-num text-[#7ec195] whitespace-nowrap"
                          >
                            {formatBRL(tableTotals.liquido)}
                          </td>
                        );
                      }
                      if (col.key === 'contribEmpregadoRGPS') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 text-right font-mono-num whitespace-nowrap"
                          >
                            {formatBRL(tableTotals.empregadoRGPS)}
                          </td>
                        );
                      }
                      if (col.key === 'contribPatronalRGPS') {
                        return (
                          <td
                            key={col.key}
                            className="py-3 px-2.5 md:px-3 text-right font-mono-num whitespace-nowrap"
                          >
                            {formatBRL(tableTotals.patronalRGPS)}
                          </td>
                        );
                      }
                      return <td key={col.key} className="py-3 px-2.5 md:px-3" />;
                    })}
                    <td className="py-3 px-2.5 md:px-3 sticky right-0 bg-[#0F241C]" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Rodapé de Paginação Responsivo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 sm:px-5 py-3.5 glass-bar border-t border-white/[0.07] rounded-b-2xl text-xs text-[#94A8A0]">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <span>
            Exibindo{' '}
            <strong className="font-mono-num text-[#7ec195]">
              {formatInteger(pageRows.length)}
            </strong>{' '}
            de{' '}
            <strong className="font-mono-num text-[#F3F7F5]">
              {formatInteger(sortedServidores.length)}
            </strong>{' '}
            servidores
          </span>
          <span className="sm:hidden font-mono-num text-[11px] text-[#7ec195]">
            Bruto: {formatCompactBRL(tableTotals.bruto)}
          </span>
        </div>

        {pageSize > 0 && totalPages > 1 && (
          <div className="flex items-center justify-between sm:justify-end gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(1)}
              className="hidden sm:inline-block px-2.5 py-1.5 rounded-lg glass-card text-[#F3F7F5] disabled:opacity-40 hover:border-[#7ec195]/45 transition-all active:scale-95"
            >
              Primeira
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="min-h-[40px] px-3 py-1.5 rounded-lg glass-card text-[#F3F7F5] font-medium disabled:opacity-40 hover:border-[#7ec195]/45 transition-all active:scale-95"
            >
              ← Anterior
            </button>
            <span className="px-2.5 py-1.5 font-mono-num font-semibold text-[#F3F7F5]">
              Pág. {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[40px] px-3 py-1.5 rounded-lg glass-card text-[#F3F7F5] font-medium disabled:opacity-40 hover:border-[#7ec195]/45 transition-all active:scale-95"
            >
              Próxima →
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
              className="hidden sm:inline-block px-2.5 py-1.5 rounded-lg glass-card text-[#F3F7F5] disabled:opacity-40 hover:border-[#7ec195]/45 transition-all active:scale-95"
            >
              Última
            </button>
          </div>
        )}
      </div>
      </section>
    </>
  );
};
