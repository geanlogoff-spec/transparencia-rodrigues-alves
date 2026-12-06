import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { PayrollDataset, ServidorConsolidado } from '../types/payroll';

export type PublicSearchSort = 'bruto_desc' | 'bruto_asc' | 'nome_asc';

export interface OrgaoFacet {
  orgao: string;
  count: number;
}

interface IndexedServidor {
  servidor: ServidorConsolidado;
  searchable: string;
  normalizedNome: string;
}

const datasetSearchIndexCache = new WeakMap<PayrollDataset, IndexedServidor[]>();

function getOrBuildSearchIndex(dataset: PayrollDataset): IndexedServidor[] {
  const cached = datasetSearchIndexCache.get(dataset);
  if (cached) return cached;
  const built = dataset.servidores.map((srv) => ({
    servidor: srv,
    searchable: normalizeSearchString(
      `${srv.nome} ${srv.matricula} ${srv.cargo} ${srv.orgao} ${srv.lotacao}`
    ),
    normalizedNome: normalizeSearchString(srv.nome),
  }));
  datasetSearchIndexCache.set(dataset, built);
  return built;
}

export function normalizeSearchString(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function readInitialQueryFromURL(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('q') || '').trim().slice(0, 100);
  } catch {
    return '';
  }
}

const PAGE_SIZE = 25;

export function usePublicSearch(dataset: PayrollDataset | null) {
  const [searchQuery, setSearchQueryState] = useState<string>(() =>
    readInitialQueryFromURL()
  );
  const [selectedOrgao, setSelectedOrgao] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<PublicSearchSort>('bruto_desc');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

  const deferredQuery = useDeferredValue(searchQuery);
  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = useMemo(
    () => normalizeSearchString(deferredQuery.trim()),
    [deferredQuery]
  );

  const hasActiveSearch = normalizedQuery.length >= 2;
  const isStale = searchQuery !== deferredQuery;

  // Índice pré-normalizado com cache em WeakMap (0ms ao voltar para a Consulta Pública)
  const searchIndex = useMemo<IndexedServidor[]>(() => {
    if (!dataset) return [];
    return getOrBuildSearchIndex(dataset);
  }, [dataset]);

  const setSearchQuery = useCallback((next: string) => {
    setSearchQueryState(next);
    setSelectedOrgao('ALL');
    setVisibleLimit(PAGE_SIZE);
  }, []);

  const handleSelectOrgao = useCallback((orgao: string) => {
    setSelectedOrgao(orgao);
    setVisibleLimit(PAGE_SIZE);
  }, []);

  const handleLoadMore = useCallback(() => {
    setVisibleLimit((prev) => prev + PAGE_SIZE);
  }, []);

  // Sincronização leve da URL (?q=...) sem poluir o histórico do navegador
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const currentParam = url.searchParams.get('q') || '';
    if (trimmedQuery.length >= 2) {
      if (currentParam !== trimmedQuery) {
        url.searchParams.set('q', trimmedQuery);
        window.history.replaceState(null, '', url.toString());
      }
    } else if (currentParam) {
      url.searchParams.delete('q');
      window.history.replaceState(null, '', url.toString());
    }
  }, [trimmedQuery]);

  // Busca base (antes do filtro de órgão) para montar chips de facetas
  const baseMatches = useMemo<ServidorConsolidado[]>(() => {
    if (!dataset || !hasActiveSearch) return [];
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];

    const matched: ServidorConsolidado[] = [];
    for (let i = 0; i < searchIndex.length; i += 1) {
      const entry = searchIndex[i];
      let ok = true;
      for (let t = 0; t < tokens.length; t += 1) {
        if (!entry.searchable.includes(tokens[t])) {
          ok = false;
          break;
        }
      }
      if (ok) matched.push(entry.servidor);
    }
    return matched;
  }, [dataset, hasActiveSearch, normalizedQuery, searchIndex]);

  const orgaoFacets = useMemo<OrgaoFacet[]>(() => {
    if (baseMatches.length === 0) return [];
    const counts = new Map<string, number>();
    for (let i = 0; i < baseMatches.length; i += 1) {
      const org = baseMatches[i].orgao;
      counts.set(org, (counts.get(org) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([orgao, count]) => ({ orgao, count }))
      .sort((a, b) => b.count - a.count);
  }, [baseMatches]);

  const filteredAndSorted = useMemo<ServidorConsolidado[]>(() => {
    if (baseMatches.length === 0) return [];
    const byOrgao =
      selectedOrgao === 'ALL'
        ? baseMatches
        : baseMatches.filter((s) => s.orgao === selectedOrgao);

    if (sortBy === 'bruto_desc') {
      // Base já vem ordenada por maior bruto desc
      return byOrgao;
    }
    const copy = [...byOrgao];
    if (sortBy === 'bruto_asc') {
      copy.sort((a, b) => a.remuneracaoBruta - b.remuneracaoBruta);
    } else {
      copy.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    }
    return copy;
  }, [baseMatches, selectedOrgao, sortBy]);

  const visibleServidores = useMemo(
    () => filteredAndSorted.slice(0, visibleLimit),
    [filteredAndSorted, visibleLimit]
  );

  const highlightTokens = useMemo(
    () =>
      trimmedQuery
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    [trimmedQuery]
  );

  const quickExamples = useMemo(() => {
    if (!dataset || dataset.servidores.length === 0) return [];
    const suggestions: string[] = [];

    const commonFirstNames = [
      'Maria',
      'José',
      'João',
      'Pedro',
      'Ana',
      'Francisco',
      'Antônio',
    ];
    const matchingCommonNames = commonFirstNames.filter((name) => {
      const norm = normalizeSearchString(name);
      let count = 0;
      for (let i = 0; i < searchIndex.length; i += 1) {
        if (searchIndex[i].normalizedNome.includes(norm)) {
          count += 1;
          if (count >= 2) return true;
        }
      }
      return false;
    });

    if (matchingCommonNames.length > 0) {
      suggestions.push(...matchingCommonNames.slice(0, 2));
    } else {
      suggestions.push('Maria', 'José');
    }

    const hasSaude = dataset.servidores.some((s) =>
      normalizeSearchString(s.orgao).includes('saude')
    );
    if (hasSaude) suggestions.push('Saúde');

    const hasEducacao = dataset.servidores.some((s) =>
      normalizeSearchString(s.orgao).includes('educacao')
    );
    if (hasEducacao) suggestions.push('Educação');

    for (const fallback of ['Pedro', 'João', 'Maria', 'José']) {
      if (suggestions.length >= 4) break;
      if (!suggestions.includes(fallback)) suggestions.push(fallback);
    }

    return suggestions.slice(0, 4);
  }, [dataset, searchIndex]);

  return {
    searchQuery,
    setSearchQuery,
    trimmedQuery,
    hasActiveSearch,
    isStale,
    selectedOrgao,
    setSelectedOrgao: handleSelectOrgao,
    sortBy,
    setSortBy,
    orgaoFacets,
    totalBaseMatches: baseMatches.length,
    totalMatches: filteredAndSorted.length,
    matchingServidores: visibleServidores,
    hasMore: filteredAndSorted.length > visibleServidores.length,
    remainingCount: Math.max(0, filteredAndSorted.length - visibleServidores.length),
    loadMore: handleLoadMore,
    highlightTokens,
    quickExamples,
  };
}
