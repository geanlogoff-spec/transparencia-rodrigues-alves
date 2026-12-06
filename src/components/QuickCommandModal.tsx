import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { normalizeSearchString } from '../hooks/usePublicSearch';
import { NavigationTab, ServidorConsolidado } from '../types/payroll';
import { formatBRL, formatInteger } from '../utils/formatters';
import { AppIcon, MinimalisticIconName } from './AppIcon';

interface QuickCommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  servidores: ServidorConsolidado[];
  isLight: boolean;
  onSelectServidor: (srv: ServidorConsolidado) => void;
  onFilterByOrgao: (orgao: string) => void;
  onNavigateTab: (tab: NavigationTab) => void;
  onToggleTheme: () => void;
  onOpenPublicSearch: () => void;
}

interface CommandItem {
  id: string;
  group: 'Servidores (Raio-X)' | 'Órgãos' | 'Navegação & Ações';
  title: string;
  subtitle: string;
  meta?: string;
  icon: MinimalisticIconName;
  onRun: () => void;
}

const NAV_COMMANDS: Array<{
  tab: NavigationTab;
  title: string;
  subtitle: string;
  icon: MinimalisticIconName;
}> = [
  {
    tab: 'overview',
    title: 'Ir para Visão Geral',
    subtitle: 'Custo total, KPIs e insights executivos',
    icon: 'dashboard',
  },
  {
    tab: 'structure',
    title: 'Ir para Estrutura & Cargos',
    subtitle: 'Explorar órgãos, lotações, cargos e níveis',
    icon: 'building',
  },
  {
    tab: 'charts',
    title: 'Ir para Análises Gráficas',
    subtitle: '5 painéis interativos da folha',
    icon: 'charts',
  },
  {
    tab: 'servers',
    title: 'Ir para Tabela de Servidores',
    subtitle: 'Listagem completa ordenável',
    icon: 'users',
  },
  {
    tab: 'comparison',
    title: 'Ir para Comparativo entre Folhas',
    subtitle: 'Evolução entre competências CSV',
    icon: 'compare',
  },
  {
    tab: 'reports',
    title: 'Ir para Relatórios & PDF A4',
    subtitle: 'Impressão, PDF, Excel e CSV',
    icon: 'report',
  },
  {
    tab: 'import',
    title: 'Ir para Importar CSV',
    subtitle: 'Carregar novas competências',
    icon: 'upload',
  },
];

export const QuickCommandModal: React.FC<QuickCommandModalProps> = ({
  isOpen,
  onClose,
  servidores,
  isLight,
  onSelectServidor,
  onFilterByOrgao,
  onNavigateTab,
  onToggleTheme,
  onOpenPublicSearch,
}) => {
  const [query, setQuery] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const orgaoStats = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < servidores.length; i += 1) {
      const org = servidores[i].orgao;
      map.set(org, (map.get(org) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([orgao, count]) => ({ orgao, count }))
      .sort((a, b) => b.count - a.count);
  }, [servidores]);

  const commands = useMemo<CommandItem[]>(() => {
    const normQuery = normalizeSearchString(query);
    const tokens = normQuery ? normQuery.split(/\s+/).filter(Boolean) : [];
    const results: CommandItem[] = [];

    // 1. Servidores (quando há busca com >= 2 caracteres)
    if (normQuery.length >= 2) {
      let matchedCount = 0;
      for (let i = 0; i < servidores.length && matchedCount < 8; i += 1) {
        const srv = servidores[i];
        const haystack = normalizeSearchString(
          `${srv.nome} ${srv.matricula} ${srv.cargo} ${srv.orgao} ${srv.lotacao}`
        );
        if (tokens.every((tk) => haystack.includes(tk))) {
          matchedCount += 1;
          results.push({
            id: `srv-${srv.id}`,
            group: 'Servidores (Raio-X)',
            title: srv.nome,
            subtitle: `${srv.cargo} · ${srv.orgao}`,
            meta: formatBRL(srv.remuneracaoBruta),
            icon: 'xray',
            onRun: () => {
              onSelectServidor(srv);
              onClose();
            },
          });
        }
      }
    }

    // 2. Órgãos
    const matchingOrgaos = orgaoStats.filter((item) => {
      if (tokens.length === 0) return true;
      const hay = normalizeSearchString(item.orgao);
      return tokens.every((tk) => hay.includes(tk));
    });
    matchingOrgaos.slice(0, normQuery ? 5 : 4).forEach((item) => {
      results.push({
        id: `org-${item.orgao}`,
        group: 'Órgãos',
        title: `Filtrar órgão: ${item.orgao}`,
        subtitle: `${formatInteger(item.count)} servidores na competência`,
        icon: 'building',
        onRun: () => {
          onFilterByOrgao(item.orgao);
          onClose();
        },
      });
    });

    // 3. Navegação & Ações
    const actionItems: CommandItem[] = [
      ...NAV_COMMANDS.map((nav) => ({
        id: `nav-${nav.tab}`,
        group: 'Navegação & Ações' as const,
        title: nav.title,
        subtitle: nav.subtitle,
        icon: nav.icon,
        onRun: () => {
          onNavigateTab(nav.tab);
          onClose();
        },
      })),
      {
        id: 'action-theme',
        group: 'Navegação & Ações',
        title: isLight
          ? 'Alternar para Modo Escuro (Esmeralda)'
          : 'Alternar para Modo Branco & Laranja',
        subtitle: 'Sincroniza painel, gráficos, 3D e PDFs',
        icon: 'sparkles-sample',
        onRun: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'action-public',
        group: 'Navegação & Ações',
        title: 'Abrir Página de Consulta Pública',
        subtitle: 'Alternar para a tela pública de pesquisa',
        icon: 'globe',
        onRun: () => {
          onOpenPublicSearch();
          onClose();
        },
      },
    ];

    actionItems.forEach((act) => {
      if (tokens.length === 0) {
        results.push(act);
      } else {
        const hay = normalizeSearchString(`${act.title} ${act.subtitle}`);
        if (tokens.every((tk) => hay.includes(tk))) {
          results.push(act);
        }
      }
    });

    return results;
  }, [
    query,
    servidores,
    orgaoStats,
    isLight,
    onSelectServidor,
    onFilterByOrgao,
    onNavigateTab,
    onToggleTheme,
    onOpenPublicSearch,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          commands.length > 0 ? (prev + 1) % commands.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          commands.length > 0
            ? (prev - 1 + commands.length) % commands.length
            : 0
        );
      } else if (e.key === 'Enter' && commands[activeIndex]) {
        e.preventDefault();
        commands[activeIndex].onRun();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, commands, activeIndex, onClose]);

  if (!isOpen) return null;

  // Agrupa mantendo índices globais contínuos para navegação por setas
  const grouped: Array<{
    group: CommandItem['group'];
    entries: Array<{ item: CommandItem; flatIndex: number }>;
  }> = [];
  commands.forEach((item, flatIndex) => {
    let bucket = grouped.find((g) => g.group === item.group);
    if (!bucket) {
      bucket = { group: item.group, entries: [] };
      grouped.push(bucket);
    }
    bucket.entries.push({ item, flatIndex });
  });

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida e comandos do painel"
      className="no-print fixed inset-0 z-[9999] flex items-start justify-center pt-[10vh] px-3.5 sm:px-6 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#0D1613] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden ra-reveal"
      >
        {/* Campo de busca */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-[#0A120F]">
          <AppIcon name="search" size={18} primaryColor="#7ec195" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar servidor (nome ou matrícula), órgão ou comando..."
            aria-label="Buscar servidor, órgão ou comando"
            className="flex-1 bg-transparent border-0 outline-none text-sm text-[#F3F7F5] placeholder-[#94A8A0]/70"
          />
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.1] font-mono-num text-[10px] text-[#94A8A0]">
            ESC
          </kbd>
        </div>

        {/* Lista de resultados */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {commands.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#94A8A0]">
              Nenhum servidor, órgão ou ação encontrado para "{query}".
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group}>
                <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#94A8A0]">
                  {section.group}
                </p>
                <div className="space-y-0.5">
                  {section.entries.map(({ item, flatIndex }) => {
                    const isSelected = flatIndex === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(flatIndex)}
                        onClick={item.onRun}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                          isSelected
                            ? 'bg-[#10241C] border border-[#7ec195]/45'
                            : 'border border-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AppIcon
                            name={item.icon}
                            size={16}
                            primaryColor={isSelected ? '#7ec195' : '#94A8A0'}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F3F7F5] truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#94A8A0] truncate">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        {item.meta && (
                          <span className="font-mono-num text-xs font-bold text-[#7ec195] shrink-0">
                            {item.meta}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé de atalhos */}
        <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#0A120F] flex items-center justify-between text-[11px] text-[#94A8A0]">
          <span>
            Digite 2+ letras para buscar entre{' '}
            <strong className="font-mono-num text-[#F3F7F5]">
              {formatInteger(servidores.length)}
            </strong>{' '}
            servidores
          </span>
          <span className="hidden sm:inline font-mono-num">
            ↑↓ navegar · Enter abrir
          </span>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
