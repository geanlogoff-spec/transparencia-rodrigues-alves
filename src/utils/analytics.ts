import {
  FilterDimensionKey,
  GlobalFilters,
  KpiSummary,
  ServidorConsolidado,
} from '../types/payroll';
import { classifySituacao, normalizeText } from './formatters';

export function filterServidores(
  servidores: ServidorConsolidado[],
  filters: GlobalFilters
): ServidorConsolidado[] {
  const searchNorm = normalizeText(filters.search.trim());

  return servidores.filter((srv) => {
    if (searchNorm) {
      const matchNome = normalizeText(srv.nome).includes(searchNorm);
      const matchMat = normalizeText(srv.matricula).includes(searchNorm);
      const matchCargo = normalizeText(srv.cargo).includes(searchNorm);
      const matchOrgao = normalizeText(srv.orgao).includes(searchNorm);
      const matchLotacao = normalizeText(srv.lotacao).includes(searchNorm);
      if (!matchNome && !matchMat && !matchCargo && !matchOrgao && !matchLotacao) {
        return false;
      }
    }

    if (filters.entidade.length > 0 && !filters.entidade.includes(srv.entidade)) {
      return false;
    }
    if (filters.orgao.length > 0 && !filters.orgao.includes(srv.orgao)) {
      return false;
    }
    if (filters.lotacao.length > 0 && !filters.lotacao.includes(srv.lotacao)) {
      return false;
    }
    if (filters.organograma.length > 0 && !filters.organograma.includes(srv.organograma)) {
      return false;
    }
    if (filters.cargo.length > 0 && !filters.cargo.includes(srv.cargo)) {
      return false;
    }
    if (filters.vinculo.length > 0 && !filters.vinculo.includes(srv.vinculo)) {
      return false;
    }
    if (filters.tipoMatricula.length > 0 && !filters.tipoMatricula.includes(srv.tipoMatricula)) {
      return false;
    }
    if (filters.situacao.length > 0 && !filters.situacao.includes(srv.situacao)) {
      return false;
    }
    if (filters.nivelSalarial.length > 0 && !filters.nivelSalarial.includes(srv.nivelSalarial)) {
      return false;
    }

    if (filters.rubrica.length > 0) {
      const hasRubrica = srv.rubricas.some((r) => filters.rubrica.includes(r.descricao));
      if (!hasRubrica) {
        return false;
      }
    }

    if (filters.salarioMin !== null && srv.remuneracaoBruta < filters.salarioMin) {
      return false;
    }
    if (filters.salarioMax !== null && srv.remuneracaoBruta > filters.salarioMax) {
      return false;
    }

    if (filters.comissionado === 'sim' && !srv.efetivoComissionado) {
      return false;
    }
    if (filters.comissionado === 'nao' && srv.efetivoComissionado) {
      return false;
    }

    return true;
  });
}

export function countActiveFilters(filters: GlobalFilters): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  if (filters.entidade.length > 0) count += 1;
  if (filters.orgao.length > 0) count += 1;
  if (filters.lotacao.length > 0) count += 1;
  if (filters.organograma.length > 0) count += 1;
  if (filters.cargo.length > 0) count += 1;
  if (filters.vinculo.length > 0) count += 1;
  if (filters.tipoMatricula.length > 0) count += 1;
  if (filters.situacao.length > 0) count += 1;
  if (filters.nivelSalarial.length > 0) count += 1;
  if (filters.rubrica.length > 0) count += 1;
  if (filters.salarioMin !== null || filters.salarioMax !== null) count += 1;
  if (filters.comissionado !== 'all') count += 1;
  return count;
}

export function describeActiveFilters(filters: GlobalFilters): string[] {
  const parts: string[] = [];
  if (filters.search.trim()) parts.push(`Busca: "${filters.search.trim()}"`);
  if (filters.orgao.length > 0) parts.push(`Órgão: ${filters.orgao.join(', ')}`);
  if (filters.lotacao.length > 0) parts.push(`Lotação: ${filters.lotacao.join(', ')}`);
  if (filters.cargo.length > 0) parts.push(`Cargo: ${filters.cargo.join(', ')}`);
  if (filters.vinculo.length > 0) parts.push(`Vínculo: ${filters.vinculo.join(', ')}`);
  if (filters.situacao.length > 0) parts.push(`Situação: ${filters.situacao.join(', ')}`);
  if (filters.nivelSalarial.length > 0) parts.push(`Nível: ${filters.nivelSalarial.join(', ')}`);
  if (filters.organograma.length > 0) parts.push(`Organograma: ${filters.organograma.join(', ')}`);
  if (filters.tipoMatricula.length > 0) parts.push(`Tipo Matrícula: ${filters.tipoMatricula.join(', ')}`);
  if (filters.entidade.length > 0) parts.push(`Entidade: ${filters.entidade.join(', ')}`);
  if (filters.rubrica.length > 0) parts.push(`Rubrica: ${filters.rubrica.join(', ')}`);
  if (filters.salarioMin !== null || filters.salarioMax !== null) {
    const min = filters.salarioMin !== null ? `R$ ${filters.salarioMin.toLocaleString('pt-BR')}` : '—';
    const max = filters.salarioMax !== null ? `R$ ${filters.salarioMax.toLocaleString('pt-BR')}` : '—';
    parts.push(`Faixa Bruta: ${min} a ${max}`);
  }
  if (filters.comissionado !== 'all') {
    parts.push(`Efetivo Comissionado: ${filters.comissionado === 'sim' ? 'Sim' : 'Não'}`);
  }
  return parts;
}

export function extractRubricaFilterOptions(
  servidores: ServidorConsolidado[]
): Array<{ value: string; count: number }> {
  const counts = new Map<string, number>();
  servidores.forEach((srv) => {
    const seen = new Set<string>();
    srv.rubricas.forEach((rub) => {
      const key = rub.descricao || 'Sem descrição';
      if (!seen.has(key)) {
        seen.add(key);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    });
  });

  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'pt-BR'));
}

export function extractFilterOptions(
  servidores: ServidorConsolidado[],
  dimension: FilterDimensionKey
): Array<{ value: string; count: number }> {
  const counts = new Map<string, number>();
  servidores.forEach((srv) => {
    const val = srv[dimension] || 'Não informado';
    counts.set(val, (counts.get(val) || 0) + 1);
  });

  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'pt-BR'));
}

export function calculateKpiSummary(servidores: ServidorConsolidado[]): KpiSummary {
  const totalServidores = servidores.length;
  if (totalServidores === 0) {
    return {
      totalServidores: 0,
      ativosCount: 0,
      afastadosCount: 0,
      inativosCount: 0,
      outrasSituacoesCount: 0,
      totalContratual: 0,
      totalBruto: 0,
      variacaoBrutoSobreContratualPct: 0,
      totalLiquido: 0,
      totalPatronalRGPS: 0,
      totalEmpregadoRGPS: 0,
      totalRatFat: 0,
      totalEncargosPatronais: 0,
      mediaBruta: 0,
      medianaBruta: 0,
      mediaLiquida: 0,
      comissionadosCount: 0,
      comissionadosPct: 0,
      totalRubricasCount: 0,
    };
  }

  let ativosCount = 0;
  let afastadosCount = 0;
  let inativosCount = 0;
  let outrasSituacoesCount = 0;

  let totalContratual = 0;
  let totalBruto = 0;
  let totalLiquido = 0;
  let totalPatronalRGPS = 0;
  let totalEmpregadoRGPS = 0;
  let totalRatFat = 0;
  let comissionadosCount = 0;
  let totalRubricasCount = 0;

  const brutosList: number[] = [];

  servidores.forEach((srv) => {
    const cat = classifySituacao(srv.situacao);
    if (cat === 'ativo') ativosCount += 1;
    else if (cat === 'afastado') afastadosCount += 1;
    else if (cat === 'inativo') inativosCount += 1;
    else outrasSituacoesCount += 1;

    totalContratual += srv.remuneracaoContratual;
    totalBruto += srv.remuneracaoBruta;
    totalLiquido += srv.remuneracaoLiquida;
    totalPatronalRGPS += srv.contribPatronalRGPS;
    totalEmpregadoRGPS += srv.contribEmpregadoRGPS;
    totalRatFat += srv.contribEmpregadoRatFat;

    if (srv.efetivoComissionado) {
      comissionadosCount += 1;
    }

    totalRubricasCount += srv.rubricas.length;
    brutosList.push(srv.remuneracaoBruta);
  });

  brutosList.sort((a, b) => a - b);
  const mid = Math.floor(brutosList.length / 2);
  const medianaBruta =
    brutosList.length % 2 !== 0
      ? brutosList[mid]
      : (brutosList[mid - 1] + brutosList[mid]) / 2;

  const variacaoBrutoSobreContratualPct =
    totalContratual > 0 ? ((totalBruto - totalContratual) / totalContratual) * 100 : 0;

  const totalEncargosPatronais = totalPatronalRGPS + totalRatFat;

  return {
    totalServidores,
    ativosCount,
    afastadosCount,
    inativosCount,
    outrasSituacoesCount,
    totalContratual,
    totalBruto,
    variacaoBrutoSobreContratualPct,
    totalLiquido,
    totalPatronalRGPS,
    totalEmpregadoRGPS,
    totalRatFat,
    totalEncargosPatronais,
    mediaBruta: totalBruto / totalServidores,
    medianaBruta,
    mediaLiquida: totalLiquido / totalServidores,
    comissionadosCount,
    comissionadosPct: (comissionadosCount / totalServidores) * 100,
    totalRubricasCount,
  };
}

export interface StructureAggregationItem {
  name: string;
  shortName: string;
  servidores: number;
  bruto: number;
  liquido: number;
  contratual: number;
  encargos: number;
  mediaBruta: number;
  pctBruto: number;
}

export function aggregateByStructure(
  servidores: ServidorConsolidado[],
  field: 'orgao' | 'lotacao' | 'organograma'
): StructureAggregationItem[] {
  const totalBrutoGeral = servidores.reduce((acc, s) => acc + s.remuneracaoBruta, 0);
  const map = new Map<
    string,
    {
      servidores: number;
      bruto: number;
      liquido: number;
      contratual: number;
      encargos: number;
    }
  >();

  servidores.forEach((srv) => {
    const key = srv[field] || 'Não informado';
    const curr = map.get(key) || {
      servidores: 0,
      bruto: 0,
      liquido: 0,
      contratual: 0,
      encargos: 0,
    };
    curr.servidores += 1;
    curr.bruto += srv.remuneracaoBruta;
    curr.liquido += srv.remuneracaoLiquida;
    curr.contratual += srv.remuneracaoContratual;
    curr.encargos += srv.contribPatronalRGPS + srv.contribEmpregadoRatFat;
    map.set(key, curr);
  });

  return Array.from(map.entries())
    .map(([name, data]) => ({
      name,
      shortName: name.length > 34 ? `${name.slice(0, 32)}…` : name,
      ...data,
      mediaBruta: data.servidores > 0 ? data.bruto / data.servidores : 0,
      pctBruto: totalBrutoGeral > 0 ? (data.bruto / totalBrutoGeral) * 100 : 0,
    }))
    .sort((a, b) => b.bruto - a.bruto);
}

export interface DistributionSlice {
  name: string;
  count: number;
  bruto: number;
  percentage: number;
}

export function aggregateDistribution(
  servidores: ServidorConsolidado[],
  field: 'vinculo' | 'situacao' | 'tipoMatricula'
): DistributionSlice[] {
  const total = servidores.length;
  const map = new Map<string, { count: number; bruto: number }>();

  servidores.forEach((srv) => {
    const key = srv[field] || 'Não informado';
    const curr = map.get(key) || { count: 0, bruto: 0 };
    curr.count += 1;
    curr.bruto += srv.remuneracaoBruta;
    map.set(key, curr);
  });

  return Array.from(map.entries())
    .map(([name, data]) => ({
      name,
      count: data.count,
      bruto: data.bruto,
      percentage: total > 0 ? (data.count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface RubricaRankingItem {
  descricao: string;
  shortDescricao: string;
  valorTotal: number;
  ocorrencias: number;
  mediaValor: number;
  tipo: 'provento' | 'desconto';
}

export function aggregateRubricas(servidores: ServidorConsolidado[]): RubricaRankingItem[] {
  const map = new Map<string, { valorTotal: number; ocorrencias: number }>();

  servidores.forEach((srv) => {
    srv.rubricas.forEach((rub) => {
      const key = rub.descricao || 'Sem descrição';
      const curr = map.get(key) || { valorTotal: 0, ocorrencias: 0 };
      curr.valorTotal += rub.valor;
      curr.ocorrencias += 1;
      map.set(key, curr);
    });
  });

  return Array.from(map.entries())
    .map(([descricao, data]) => {
      const isDesconto =
        data.valorTotal < 0 ||
        /desconto|inss|irrf|consignado|faltas|previdencia/i.test(descricao);
      return {
        descricao,
        shortDescricao: descricao.length > 36 ? `${descricao.slice(0, 34)}…` : descricao,
        valorTotal: Math.abs(data.valorTotal),
        ocorrencias: data.ocorrencias,
        mediaValor: data.ocorrencias > 0 ? Math.abs(data.valorTotal) / data.ocorrencias : 0,
        tipo: (isDesconto ? 'desconto' : 'provento') as 'provento' | 'desconto',
      };
    })
    .sort((a, b) => b.valorTotal - a.valorTotal);
}

export interface CargoNivelAggregationItem {
  name: string;
  shortName: string;
  servidores: number;
  massaSalarialBruta: number;
  massaSalarialLiquida: number;
  mediaSalarial: number;
}

export function aggregateByCargoOrNivel(
  servidores: ServidorConsolidado[],
  field: 'cargo' | 'nivelSalarial'
): CargoNivelAggregationItem[] {
  const map = new Map<
    string,
    { servidores: number; massaSalarialBruta: number; massaSalarialLiquida: number }
  >();

  servidores.forEach((srv) => {
    const key = srv[field] || 'Não informado';
    const curr = map.get(key) || {
      servidores: 0,
      massaSalarialBruta: 0,
      massaSalarialLiquida: 0,
    };
    curr.servidores += 1;
    curr.massaSalarialBruta += srv.remuneracaoBruta;
    curr.massaSalarialLiquida += srv.remuneracaoLiquida;
    map.set(key, curr);
  });

  return Array.from(map.entries())
    .map(([name, data]) => ({
      name,
      shortName: name.length > 30 ? `${name.slice(0, 28)}…` : name,
      ...data,
      mediaSalarial: data.servidores > 0 ? data.massaSalarialBruta / data.servidores : 0,
    }))
    .sort((a, b) => b.massaSalarialBruta - a.massaSalarialBruta);
}

export type ExplorerDimensionMode =
  | 'orgao'
  | 'lotacao'
  | 'cargo'
  | 'nivelSalarial'
  | 'rubrica';

export interface ExplorerGroupItem {
  key: string;
  servidores: ServidorConsolidado[];
  servidoresCount: number;
  totalBruto: number;
  totalLiquido: number;
  totalEncargos: number;
  mediaBruta: number;
  pctFolha: number;
  /** Quando mode === 'rubrica', guarda o valor total dessa rubrica específica */
  rubricaTotalValor?: number;
  /** Mapa servidor.id -> soma do valor dessa rubrica específica */
  rubricaValorByServidor?: Record<string, number>;
}

export function groupServidoresByDimension(
  servidores: ServidorConsolidado[],
  mode: ExplorerDimensionMode
): ExplorerGroupItem[] {
  const totalBrutoGeral = servidores.reduce((acc, s) => acc + s.remuneracaoBruta, 0);

  if (mode === 'rubrica') {
    const map = new Map<
      string,
      {
        servidoresMap: Map<string, ServidorConsolidado>;
        rubricaValorByServidor: Record<string, number>;
        rubricaTotalValor: number;
      }
    >();

    servidores.forEach((srv) => {
      srv.rubricas.forEach((rub) => {
        const key = rub.descricao || 'Sem descrição';
        const entry = map.get(key) || {
          servidoresMap: new Map<string, ServidorConsolidado>(),
          rubricaValorByServidor: {},
          rubricaTotalValor: 0,
        };
        entry.servidoresMap.set(srv.id, srv);
        entry.rubricaValorByServidor[srv.id] =
          (entry.rubricaValorByServidor[srv.id] || 0) + rub.valor;
        entry.rubricaTotalValor += rub.valor;
        map.set(key, entry);
      });
    });

    return Array.from(map.entries())
      .map(([key, data]) => {
        const list = Array.from(data.servidoresMap.values()).sort(
          (a, b) =>
            Math.abs(data.rubricaValorByServidor[b.id] || 0) -
            Math.abs(data.rubricaValorByServidor[a.id] || 0)
        );
        const totalBruto = list.reduce((acc, s) => acc + s.remuneracaoBruta, 0);
        const totalLiquido = list.reduce((acc, s) => acc + s.remuneracaoLiquida, 0);
        const totalEncargos = list.reduce(
          (acc, s) => acc + s.contribPatronalRGPS + s.contribEmpregadoRatFat,
          0
        );
        return {
          key,
          servidores: list,
          servidoresCount: list.length,
          totalBruto,
          totalLiquido,
          totalEncargos,
          mediaBruta: list.length > 0 ? Math.abs(data.rubricaTotalValor) / list.length : 0,
          pctFolha:
            totalBrutoGeral > 0
              ? (Math.abs(data.rubricaTotalValor) / totalBrutoGeral) * 100
              : 0,
          rubricaTotalValor: data.rubricaTotalValor,
          rubricaValorByServidor: data.rubricaValorByServidor,
        };
      })
      .sort(
        (a, b) =>
          Math.abs(b.rubricaTotalValor || 0) - Math.abs(a.rubricaTotalValor || 0)
      );
  }

  const map = new Map<string, ServidorConsolidado[]>();
  servidores.forEach((srv) => {
    const key = srv[mode] || 'Não informado';
    const list = map.get(key) || [];
    list.push(srv);
    map.set(key, list);
  });

  return Array.from(map.entries())
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => b.remuneracaoBruta - a.remuneracaoBruta);
      const totalBruto = sorted.reduce((acc, s) => acc + s.remuneracaoBruta, 0);
      const totalLiquido = sorted.reduce((acc, s) => acc + s.remuneracaoLiquida, 0);
      const totalEncargos = sorted.reduce(
        (acc, s) => acc + s.contribPatronalRGPS + s.contribEmpregadoRatFat,
        0
      );
      return {
        key,
        servidores: sorted,
        servidoresCount: sorted.length,
        totalBruto,
        totalLiquido,
        totalEncargos,
        mediaBruta: sorted.length > 0 ? totalBruto / sorted.length : 0,
        pctFolha: totalBrutoGeral > 0 ? (totalBruto / totalBrutoGeral) * 100 : 0,
      };
    })
    .sort((a, b) => b.totalBruto - a.totalBruto);
}
