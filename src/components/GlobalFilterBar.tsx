import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ComissionadoFilter,
  FilterDimensionKey,
  GlobalFilters,
  INITIAL_FILTERS,
  ServidorConsolidado,
} from '../types/payroll';
import {
  countActiveFilters,
  extractFilterOptions,
  extractRubricaFilterOptions,
} from '../utils/analytics';
import { formatBRL, formatInteger, hasDetailedRubricas } from '../utils/formatters';
import { AppIcon } from './AppIcon';

interface GlobalFilterBarProps {
  servidores: ServidorConsolidado[];
  filteredCount: number;
  filters: GlobalFilters;
  onChangeFilters: (next: GlobalFilters) => void;
}

interface DimensionConfig {
  key: FilterDimensionKey;
  label: string;
  group: 'primary' | 'advanced';
}

const FILTER_DIMENSIONS: DimensionConfig[] = [
  { key: 'orgao', label: 'Órgão', group: 'primary' },
  { key: 'lotacao', label: 'Lotação', group: 'primary' },
  { key: 'cargo', label: 'Cargo', group: 'primary' },
  { key: 'vinculo', label: 'Vínculo', group: 'primary' },
  { key: 'situacao', label: 'Situação', group: 'primary' },
  { key: 'nivelSalarial', label: 'Nível salarial', group: 'advanced' },
  { key: 'organograma', label: 'Organograma', group: 'advanced' },
  { key: 'tipoMatricula', label: 'Tipo matrícula', group: 'advanced' },
  { key: 'entidade', label: 'Entidade', group: 'advanced' },
];

const SALARY_PRESETS: Array<{
  label: string;
  min: number | null;
  max: number | null;
}> = [
  { label: 'Até R$ 3.000', min: null, max: 3000 },
  { label: 'R$ 3.000 – 6.000', min: 3000, max: 6000 },
  { label: 'R$ 6.000 – 10.000', min: 6000, max: 10000 },
  { label: 'Acima de R$ 10.000', min: 10000, max: null },
];

type DropdownKey = FilterDimensionKey | 'rubrica' | 'salario';

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  servidores,
  filteredCount,
  filters,
  onChangeFilters,
}) => {
  const [searchInput, setSearchInput] = useState(filters.search);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [mobileFiltersExpanded, setMobileFiltersExpanded] = useState(false);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchInput(filters.search);
  }, [filters.search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== filters.search) {
        onChangeFilters({ ...filters, search: searchInput });
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters, onChangeFilters]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
        setDropdownSearch('');
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setDropdownSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const activeFilterCount = countActiveFilters(filters);

  const hasAnyDetailedRubricas = useMemo(
    () => servidores.some((srv) => hasDetailedRubricas(srv.rubricas)),
    [servidores]
  );

  const rubricaOptions = useMemo(
    () => (hasAnyDetailedRubricas ? extractRubricaFilterOptions(servidores) : []),
    [servidores, hasAnyDetailedRubricas]
  );

  const toggleDimensionValue = (key: FilterDimensionKey, value: string) => {
    const current = filters[key];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChangeFilters({ ...filters, [key]: next });
  };

  const toggleRubricaValue = (value: string) => {
    const current = filters.rubrica;
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChangeFilters({ ...filters, rubrica: next });
  };

  const clearSingleDimension = (key: FilterDimensionKey) => {
    onChangeFilters({ ...filters, [key]: [] });
  };

  const setComissionado = (val: ComissionadoFilter) => {
    onChangeFilters({ ...filters, comissionado: val });
  };

  const handleResetAll = () => {
    setSearchInput('');
    onChangeFilters(INITIAL_FILTERS);
    setOpenDropdown(null);
  };

  const hasSalaryFilter =
    filters.salarioMin !== null || filters.salarioMax !== null;

  const salaryLabel = useMemo(() => {
    if (filters.salarioMin !== null && filters.salarioMax !== null) {
      return `${formatBRL(filters.salarioMin)} – ${formatBRL(filters.salarioMax)}`;
    }
    if (filters.salarioMin !== null) {
      return `≥ ${formatBRL(filters.salarioMin)}`;
    }
    if (filters.salarioMax !== null) {
      return `≤ ${formatBRL(filters.salarioMax)}`;
    }
    return 'Faixa salarial';
  }, [filters.salarioMin, filters.salarioMax]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{
      id: string;
      label: string;
      value: string;
      onRemove: () => void;
    }> = [];

    if (filters.search.trim()) {
      chips.push({
        id: 'search',
        label: 'Busca',
        value: `"${filters.search.trim()}"`,
        onRemove: () => {
          setSearchInput('');
          onChangeFilters({ ...filters, search: '' });
        },
      });
    }

    FILTER_DIMENSIONS.forEach((dim) => {
      filters[dim.key].forEach((val) => {
        chips.push({
          id: `${dim.key}:${val}`,
          label: dim.label,
          value: val,
          onRemove: () => toggleDimensionValue(dim.key, val),
        });
      });
    });

    filters.rubrica.forEach((rub) => {
      chips.push({
        id: `rubrica:${rub}`,
        label: 'Rubrica',
        value: rub,
        onRemove: () => toggleRubricaValue(rub),
      });
    });

    if (hasSalaryFilter) {
      chips.push({
        id: 'salario',
        label: 'Bruto',
        value: salaryLabel,
        onRemove: () =>
          onChangeFilters({ ...filters, salarioMin: null, salarioMax: null }),
      });
    }

    if (filters.comissionado !== 'all') {
      chips.push({
        id: 'comissionado',
        label: 'Comissionado',
        value: filters.comissionado === 'sim' ? 'Sim' : 'Não',
        onRemove: () => setComissionado('all'),
      });
    }

    return chips;
  }, [filters, hasSalaryFilter, salaryLabel]);

  const primaryDimensions = FILTER_DIMENSIONS.filter((d) => d.group === 'primary');
  const advancedDimensions = FILTER_DIMENSIONS.filter(
    (d) => d.group === 'advanced'
  );
  const visibleDimensions = showAdvanced
    ? [...primaryDimensions, ...advancedDimensions]
    : primaryDimensions;

  const advancedActiveCount =
    advancedDimensions.reduce((acc, d) => acc + (filters[d.key].length > 0 ? 1 : 0), 0) +
    (filters.comissionado !== 'all' ? 1 : 0);

  return (
    <>
      {openDropdown !== null && (
        <div
          aria-hidden="true"
          onClick={() => {
            setOpenDropdown(null);
            setDropdownSearch('');
          }}
          className="no-print fixed inset-0 z-[25] bg-black/65 backdrop-blur-[4px] backdrop-saturate-50 transition-opacity"
        />
      )}
      <section
        aria-label="Filtros Globais"
        className="no-print relative z-30 glass-panel rounded-2xl p-3 sm:p-3.5 mb-4 sm:mb-5"
        ref={dropdownContainerRef}
      >
        {/* Linha 1: Busca + Controles Rápidos + Contador */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                <AppIcon name="search" size={18} />
              </span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar por nome, matrícula, cargo, órgão ou lotação..."
                className="w-full min-h-[42px] pl-10 pr-9 py-2.5 text-xs sm:text-sm leading-normal glass-input rounded-xl text-[#F3F7F5] placeholder-[#94A8A0]/80 focus:outline-none focus:border-[#7ec195] transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    onChangeFilters({ ...filters, search: '' });
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#94A8A0] hover:text-[#F3F7F5] rounded-lg"
                >
                  <AppIcon name="close" size={15} />
                </button>
              )}
            </div>

            {/* Botão Mobile para expandir/recolher filtros */}
            <button
              type="button"
              aria-expanded={mobileFiltersExpanded}
              onClick={() => setMobileFiltersExpanded((p) => !p)}
              className={`md:hidden min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-all shrink-0 ${
                mobileFiltersExpanded || activeFilterCount > 0
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'glass-card text-[#F3F7F5]'
              }`}
            >
              <AppIcon name="filter" size={16} />
              <span>Filtros</span>
              {activeFilterCount > 0 && (
                <span className="font-mono-num text-[11px]">
                  ({activeFilterCount})
                </span>
              )}
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 text-xs text-[#94A8A0] px-2.5 py-1.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
              <span>Exibindo</span>
              <strong className="font-mono-num text-[#7ec195] font-semibold">
                {formatInteger(filteredCount)}
              </strong>
              <span>de</span>
              <strong className="font-mono-num text-[#F3F7F5] font-semibold">
                {formatInteger(servidores.length)}
              </strong>
            </div>

            <button
              type="button"
              aria-expanded={filtersExpanded}
              onClick={() => setFiltersExpanded((prev) => !prev)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-all active:scale-[0.98] whitespace-nowrap ${
                filtersExpanded || activeFilterCount > 0
                  ? 'glass-card-accent text-[#7ec195]'
                  : 'glass-card text-[#F3F7F5] hover:border-[#7ec195]/45'
              }`}
            >
              <AppIcon name="filter" size={15} />
              <span>{filtersExpanded ? 'Ocultar filtros' : 'Filtros'}</span>
              {activeFilterCount > 0 && !filtersExpanded && (
                <span className="font-mono-num text-[11px] font-bold text-[#7ec195]">
                  ({activeFilterCount})
                </span>
              )}
            </button>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="group min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-colors whitespace-nowrap"
              >
                <AppIcon
                  name="reset"
                  size={15}
                  primaryColor="#06110D"
                  accentColor="#122620"
                />
                <span>Limpar ({activeFilterCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Linha 2: Filtros Principais + Rubrica + Faixa Salarial + Avançados */}
        <div
          className={`${
            mobileFiltersExpanded
              ? 'flex'
              : filtersExpanded
                ? 'hidden md:flex'
                : 'hidden'
          } mt-3 pt-3 border-t border-white/[0.07] flex-wrap items-center gap-2`}
        >
          {visibleDimensions.map((dim) => {
            const selectedValues = filters[dim.key];
            const isOpen = openDropdown === dim.key;
            const options = extractFilterOptions(servidores, dim.key);
            const filteredOptions = dropdownSearch.trim()
              ? options.filter((o) =>
                  o.value
                    .toLowerCase()
                    .includes(dropdownSearch.trim().toLowerCase())
                )
              : options;

            return (
              <div key={dim.key} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setOpenDropdown(isOpen ? null : dim.key);
                    setDropdownSearch('');
                  }}
                  className={`min-h-[38px] inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
                    selectedValues.length > 0
                      ? 'glass-card-accent text-[#7ec195] font-semibold'
                      : isOpen
                        ? 'glass-card border-[#7ec195]/50 text-[#F3F7F5]'
                        : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-white/20'
                  }`}
                >
                  <span>{dim.label}</span>
                  {selectedValues.length > 0 && (
                    <span className="font-mono-num text-[11px] font-semibold text-[#7ec195]">
                      ({selectedValues.length})
                    </span>
                  )}
                  <AppIcon name="chevron-down" size={14} />
                </button>

                {isOpen && (
                  <div className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto mt-1.5 sm:w-80 glass-popover rounded-2xl z-50 p-3">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.08]">
                      <span className="text-xs font-semibold text-[#F3F7F5]">
                        {dim.label} ({options.length})
                      </span>
                      <div className="flex items-center gap-2">
                        {selectedValues.length > 0 && (
                          <button
                            type="button"
                            onClick={() => clearSingleDimension(dim.key)}
                            className="text-xs font-medium text-[#7ec195] hover:underline"
                          >
                            Limpar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOpenDropdown(null)}
                          className="text-xs font-semibold text-[#94A8A0] hover:text-[#F3F7F5]"
                        >
                          OK
                        </button>
                      </div>
                    </div>

                    {options.length > 6 && (
                      <input
                        type="text"
                        value={dropdownSearch}
                        onChange={(e) => setDropdownSearch(e.target.value)}
                        placeholder={`Filtrar ${dim.label.toLowerCase()}...`}
                        className="w-full mb-2 px-2.5 py-2 text-xs glass-input rounded-lg text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                      />
                    )}

                    <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                      {filteredOptions.length === 0 ? (
                        <p className="text-xs text-[#94A8A0] py-3 text-center">
                          Nenhuma opção encontrada.
                        </p>
                      ) : (
                        filteredOptions.map((opt) => {
                          const checked = selectedValues.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className={`flex items-center justify-between gap-2 px-2.5 py-2 sm:py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[#153327]/90 text-[#7ec195] font-medium'
                                  : 'hover:bg-white/[0.05] text-[#F3F7F5]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleDimensionValue(dim.key, opt.value)
                                  }
                                  className="rounded border-white/20 bg-[#0A0F0D] text-[#7ec195] focus:ring-[#7ec195]"
                                />
                                <span className="truncate" title={opt.value}>
                                  {opt.value}
                                </span>
                              </div>
                              <span className="font-mono-num text-[11px] text-[#94A8A0] shrink-0">
                                {opt.count}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Filtro por Rubrica / Verba (exibido apenas quando a base possui rubricas detalhadas) */}
          {hasAnyDetailedRubricas && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(openDropdown === 'rubrica' ? null : 'rubrica');
                setDropdownSearch('');
              }}
              className={`min-h-[38px] inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
                filters.rubrica.length > 0
                  ? 'glass-card-accent text-[#7ec195] font-semibold'
                  : openDropdown === 'rubrica'
                    ? 'glass-card border-[#7ec195]/50 text-[#F3F7F5]'
                    : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-white/20'
              }`}
            >
              <span>Rubrica / Verba</span>
              {filters.rubrica.length > 0 && (
                <span className="font-mono-num text-[11px] font-semibold text-[#7ec195]">
                  ({filters.rubrica.length})
                </span>
              )}
              <AppIcon name="chevron-down" size={14} />
            </button>

            {openDropdown === 'rubrica' && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto mt-1.5 sm:w-80 glass-popover rounded-2xl z-50 p-3">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-[#F3F7F5]">
                    Rubricas / Verbas ({rubricaOptions.length})
                  </span>
                  <div className="flex items-center gap-2">
                    {filters.rubrica.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeFilters({ ...filters, rubrica: [] })
                        }
                        className="text-xs font-medium text-[#7ec195] hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(null)}
                      className="text-xs font-semibold text-[#94A8A0] hover:text-[#F3F7F5]"
                    >
                      OK
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={dropdownSearch}
                  onChange={(e) => setDropdownSearch(e.target.value)}
                  placeholder="Filtrar rubrica (ex: insalubridade, plantão)..."
                  className="w-full mb-2 px-2.5 py-2 text-xs glass-input rounded-lg text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                />

                <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                  {rubricaOptions
                    .filter(
                      (o) =>
                        !dropdownSearch.trim() ||
                        o.value
                          .toLowerCase()
                          .includes(dropdownSearch.trim().toLowerCase())
                    )
                    .map((opt) => {
                      const checked = filters.rubrica.includes(opt.value);
                      return (
                        <label
                          key={opt.value}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 sm:py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#153327]/90 text-[#7ec195] font-medium'
                              : 'hover:bg-white/[0.05] text-[#F3F7F5]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRubricaValue(opt.value)}
                              className="rounded border-white/20 bg-[#0A0F0D] text-[#7ec195] focus:ring-[#7ec195]"
                            />
                            <span className="truncate" title={opt.value}>
                              {opt.value}
                            </span>
                          </div>
                          <span className="font-mono-num text-[11px] text-[#94A8A0] shrink-0">
                            {opt.count}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
          )}

          {/* Filtro por Faixa Salarial Bruta */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenDropdown(openDropdown === 'salario' ? null : 'salario')
              }
              className={`min-h-[38px] inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
                hasSalaryFilter
                  ? 'glass-card-accent text-[#7ec195] font-semibold'
                  : openDropdown === 'salario'
                    ? 'glass-card border-[#7ec195]/50 text-[#F3F7F5]'
                    : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5] hover:border-white/20'
              }`}
            >
              <span>{salaryLabel}</span>
              <AppIcon name="chevron-down" size={14} />
            </button>

            {openDropdown === 'salario' && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto mt-1.5 sm:w-80 glass-popover rounded-2xl z-50 p-3.5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-[#F3F7F5]">
                    Faixa de Remuneração Bruta
                  </span>
                  {hasSalaryFilter && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          salarioMin: null,
                          salarioMax: null,
                        })
                      }
                      className="text-xs font-medium text-[#7ec195] hover:underline"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {SALARY_PRESETS.map((preset) => {
                    const isSelected =
                      filters.salarioMin === preset.min &&
                      filters.salarioMax === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onChangeFilters({
                            ...filters,
                            salarioMin: preset.min,
                            salarioMax: preset.max,
                          })
                        }
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-medium text-left transition-colors ${
                          isSelected
                            ? 'bg-[#7ec195] text-[#06110D] font-bold'
                            : 'glass-card text-[#F3F7F5] hover:border-[#7ec195]/50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-[#94A8A0] mb-1">
                      Mínimo (R$)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={filters.salarioMin ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        onChangeFilters({
                          ...filters,
                          salarioMin: raw === '' ? null : Number(raw),
                        });
                      }}
                      placeholder="Ex: 3000"
                      className="w-full px-2.5 py-2 text-xs font-mono-num glass-input rounded-lg text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#94A8A0] mb-1">
                      Máximo (R$)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={filters.salarioMax ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        onChangeFilters({
                          ...filters,
                          salarioMax: raw === '' ? null : Number(raw),
                        });
                      }}
                      placeholder="Ex: 10000"
                      className="w-full px-2.5 py-2 text-xs font-mono-num glass-input rounded-lg text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Toggle Avançados (+ Comissionado quando aberto) */}
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl transition-all whitespace-nowrap shrink-0 ${
              showAdvanced || advancedActiveCount > 0
                ? 'glass-card-accent text-[#7ec195]'
                : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5]'
            }`}
          >
            <span>{showAdvanced ? 'Menos filtros' : 'Mais filtros'}</span>
            {advancedActiveCount > 0 && !showAdvanced && (
              <span className="font-mono-num text-[11px] font-bold">
                ({advancedActiveCount})
              </span>
            )}
          </button>

          {showAdvanced && (
            <div className="flex items-center gap-1.5 glass-input rounded-xl p-1">
              <span className="text-xs font-medium text-[#94A8A0] px-2 whitespace-nowrap">
                Comissionado:
              </span>
              {(['all', 'sim', 'nao'] as ComissionadoFilter[]).map((opt) => {
                const isSelected = filters.comissionado === opt;
                const label =
                  opt === 'all' ? 'Todos' : opt === 'sim' ? 'Sim' : 'Não';
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setComissionado(opt)}
                    className={`min-h-[30px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#7ec195] text-[#06110D] font-semibold'
                        : 'text-[#94A8A0] hover:text-[#F3F7F5]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Contador & Limpar no Mobile */}
          <div className="md:hidden w-full flex items-center justify-between pt-2 mt-1 border-t border-white/[0.06] text-xs text-[#94A8A0]">
            <span>
              Exibindo{' '}
              <strong className="font-mono-num text-[#7ec195]">
                {formatInteger(filteredCount)}
              </strong>{' '}
              de{' '}
              <strong className="font-mono-num text-[#F3F7F5]">
                {formatInteger(servidores.length)}
              </strong>
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="text-xs font-semibold text-[#7ec195]"
              >
                Limpar tudo
              </button>
            )}
          </div>
        </div>

        {/* Linha 3: Resumo Limpo dos Filtros Ativos (Remoção Individual em 1 Clique) */}
        {activeFilterChips.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
            <span className="text-[11px] font-medium text-[#94A8A0]">
              Ativos:
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                title={`Remover filtro ${chip.label}: ${chip.value}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#153327]/70 hover:bg-[#1E4535] border border-[#7ec195]/35 text-[11px] text-[#F3F7F5] transition-colors max-w-[260px]"
              >
                <span className="text-[#94A8A0] shrink-0">{chip.label}:</span>
                <span className="font-semibold text-[#7ec195] truncate">
                  {chip.value}
                </span>
                <span aria-hidden="true" className="text-[#94A8A0] hover:text-white ml-0.5">
                  ×
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
