import {
  AggregatedPayrollBrief,
  DEFAULT_INSIGHT_SOURCE_NOTE,
  EditorialInsightDraftInput,
  InsightPreset,
} from '../types/insights';
import { PayrollDataset } from '../types/payroll';
import {
  aggregateByCargoOrNivel,
  aggregateByStructure,
  aggregateDistribution,
  calculateKpiSummary,
} from './analytics';
import { formatBRL, formatCompactBRL, formatInteger, formatPercent } from './formatters';

export function buildInsightSlug(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'boletim-folha'}-${suffix}`;
}

/**
 * Monta um resumo estatístico estritamente agregado e anônimo.
 * NENHUM nome de servidor, matrícula ou dado pessoal é incluído.
 */
export function buildAggregatedPayrollBrief(
  activeDataset: PayrollDataset,
  allDatasets: PayrollDataset[]
): AggregatedPayrollBrief {
  const kpi = calculateKpiSummary(activeDataset.servidores);
  const orgaos = aggregateByStructure(activeDataset.servidores, 'orgao').slice(0, 8);
  const vinculos = aggregateDistribution(activeDataset.servidores, 'vinculo').slice(0, 8);
  const cargos = aggregateByCargoOrNivel(activeDataset.servidores, 'cargo').slice(0, 8);

  const historicoMensal = [...allDatasets]
    .reverse()
    .slice(-12)
    .map((ds) => {
      const servidores =
        ds.servidoresLoaded === false && ds.summary
          ? ds.summary.totalServidores
          : ds.servidores.length;
      const bruto =
        ds.servidoresLoaded === false && ds.summary
          ? ds.summary.totalBruto
          : ds.servidores.reduce((acc, s) => acc + s.remuneracaoBruta, 0);
      const liquido =
        ds.servidoresLoaded === false && ds.summary
          ? ds.summary.totalLiquido
          : ds.servidores.reduce((acc, s) => acc + s.remuneracaoLiquida, 0);
      const encargosPatronais =
        ds.servidoresLoaded === false && ds.summary
          ? ds.summary.totalEncargosPatronais
          : ds.servidores.reduce(
              (acc, s) => acc + s.contribPatronalRGPS + s.contribEmpregadoRatFat,
              0
            );
      return {
        competencia: ds.label,
        servidores,
        bruto: Number(bruto.toFixed(2)),
        liquido: Number(liquido.toFixed(2)),
        encargosPatronais: Number(encargosPatronais.toFixed(2)),
        custoTotal: Number((bruto + encargosPatronais).toFixed(2)),
      };
    });

  return {
    municipio: 'Rodrigues Alves (AC)',
    competenciaAtiva: {
      label: activeDataset.label,
      totalServidores: kpi.totalServidores,
      ativos: kpi.ativosCount,
      afastados: kpi.afastadosCount,
      inativos: kpi.inativosCount,
      comissionados: kpi.comissionadosCount,
      comissionadosPct: Number(kpi.comissionadosPct.toFixed(1)),
      totalContratual: Number(kpi.totalContratual.toFixed(2)),
      totalBruto: Number(kpi.totalBruto.toFixed(2)),
      totalLiquido: Number(kpi.totalLiquido.toFixed(2)),
      totalPatronalRGPS: Number(kpi.totalPatronalRGPS.toFixed(2)),
      totalRatFat: Number(kpi.totalRatFat.toFixed(2)),
      totalEncargosPatronais: Number(kpi.totalEncargosPatronais.toFixed(2)),
      custoTotalMunicipio: Number(
        (kpi.totalBruto + kpi.totalEncargosPatronais).toFixed(2)
      ),
      mediaBruta: Number(kpi.mediaBruta.toFixed(2)),
      medianaBruta: Number(kpi.medianaBruta.toFixed(2)),
      mediaLiquida: Number(kpi.mediaLiquida.toFixed(2)),
    },
    principaisOrgaos: orgaos.map((o) => ({
      orgao: o.name,
      servidores: o.servidores,
      bruto: Number(o.bruto.toFixed(2)),
      encargos: Number(o.encargos.toFixed(2)),
      pctBruto: Number(o.pctBruto.toFixed(1)),
    })),
    distribuicaoVinculos: vinculos.map((v) => ({
      vinculo: v.name,
      servidores: v.count,
      pct: Number(v.percentage.toFixed(1)),
      bruto: Number(v.bruto.toFixed(2)),
    })),
    principaisCargosAgregados: cargos.map((c) => ({
      cargo: c.name,
      servidores: c.servidores,
      mediaBruta: Number(c.mediaSalarial.toFixed(2)),
    })),
    historicoMensal,
  };
}

/**
 * Gera um rascunho estatístico local instantâneo (100% determinístico, sem custo de API)
 * baseado nos dados reais agregados — útil tanto como base imediata quanto quando a
 * chave do Gemini ainda não foi configurada.
 */
export function buildInstantLocalDraft(
  preset: InsightPreset,
  brief: AggregatedPayrollBrief
): EditorialInsightDraftInput {
  const c = brief.competenciaAtiva;
  const topOrgao = brief.principaisOrgaos[0];

  if (preset === 'evolucao_mensal' && brief.historicoMensal.length >= 2) {
    const first = brief.historicoMensal[0];
    const last = brief.historicoMensal[brief.historicoMensal.length - 1];
    const diffPct =
      first.bruto > 0 ? ((last.bruto - first.bruto) / first.bruto) * 100 : 0;

    return {
      slug: buildInsightSlug(`evolucao-folha-${c.label}`),
      title: `Evolução Mensal da Folha Pública (${brief.historicoMensal.length} competências)`,
      subtitle: `Acompanhe a trajetória da massa salarial bruta e do custo total em Rodrigues Alves (AC) de ${first.competencia} a ${last.competencia}.`,
      summary: `Entre ${first.competencia} e ${last.competencia}, a folha bruta registrou variação acumulada de ${formatPercent(diffPct, true)}, somando ${formatBRL(last.custoTotal)} em custo total no mês mais recente.`,
      category: 'evolucao_mensal',
      format: 'comparativo',
      competenciaLabel: `${first.competencia} — ${last.competencia}`,
      coverStyle: 'emerald',
      coverKicker: `Série Histórica · ${brief.historicoMensal.length} meses`,
      coverStatValue: formatPercent(diffPct, true),
      coverStatLabel: 'Variação da Folha Bruta',
      coverImageUrl: null,
      bodyParagraphs: [
        `O acompanhamento mês a mês dos dados públicos de Rodrigues Alves (AC) permite observar o comportamento regular da folha de pagamento ao longo do ano, incluindo oscilações sazonais como férias, substituições e encargos previdenciários.`,
        `Na competência mais recente (${last.competencia}), o município contabilizou ${formatInteger(last.servidores)} vínculos consolidados, com remuneração bruta de ${formatBRL(last.bruto)} e encargos patronais de ${formatBRL(last.encargosPatronais)}.`,
      ],
      blocks: [
        {
          type: 'kpi_grid',
          title: 'Resumo da Série Histórica',
          items: [
            {
              label: 'Competências Analisadas',
              value: formatInteger(brief.historicoMensal.length),
              helper: `${first.competencia} até ${last.competencia}`,
            },
            {
              label: `Bruta (${last.competencia})`,
              value: formatCompactBRL(last.bruto),
              helper: formatBRL(last.bruto),
            },
            {
              label: 'Custo Total Recente',
              value: formatCompactBRL(last.custoTotal),
              helper: 'Bruta + Patronal + RAT×FAT',
            },
          ],
        },
        {
          type: 'chart',
          title: 'Evolução da Remuneração Bruta por Competência',
          subtitle: 'Valores consolidados por Matrícula + Entidade (em R$)',
          chartType: 'area',
          unit: 'brl',
          data: brief.historicoMensal.map((m) => ({
            label: m.competencia.replace(' / ', '/').slice(0, 12),
            value: m.bruto,
          })),
        },
        {
          type: 'comparison_table',
          title: 'Quadro Comparativo Mensal',
          columns: ['Competência', 'Servidores', 'Folha Bruta', 'Custo Total'],
          rows: brief.historicoMensal.map((m) => [
            m.competencia,
            formatInteger(m.servidores),
            formatBRL(m.bruto),
            formatBRL(m.custoTotal),
          ]),
        },
      ],
      sourceNote: DEFAULT_INSIGHT_SOURCE_NOTE,
      status: 'draft',
      featured: false,
    };
  }

  if (preset === 'flashcards_educativos') {
    return {
      slug: buildInsightSlug(`flashcards-entenda-a-folha-${c.label}`),
      title: `Entenda a Folha Pública em 5 Flashcards (${c.label})`,
      subtitle:
        'Cartões interativos com perguntas e respostas diretas para interpretar salários, encargos patronais e órgãos municipais.',
      summary: `Descubra de forma rápida quanto custa a folha mensal (${formatCompactBRL(c.custoTotalMunicipio)}), o que é o RGPS Patronal e qual secretaria concentra mais servidores.`,
      category: 'flashcards',
      format: 'flashcards',
      competenciaLabel: c.label,
      coverStyle: 'amber',
      coverKicker: `Flashcards Educativos · ${c.label}`,
      coverStatValue: '5 cartões',
      coverStatLabel: 'Clique para virar e aprender',
      coverImageUrl: null,
      bodyParagraphs: [
        `Ler uma planilha pública de folha de pagamento pode parecer complexo por causa de siglas previdenciárias e colunas diferentes para bruto, líquido e encargos. Reunimos os 5 conceitos essenciais em cartões rápidos baseados nos dados reais de ${c.label}.`,
      ],
      blocks: [
        {
          type: 'flashcards',
          title: 'Toque ou clique nos cartões para revelar a resposta',
          cards: [
            {
              tag: 'Custo Total',
              front: `Por que o Custo Total ao Município (${formatCompactBRL(c.custoTotalMunicipio)}) é maior que a Folha Bruta?`,
              back: `Porque além da remuneração bruta (${formatBRL(c.totalBruto)}), a Prefeitura recolhe encargos patronais obrigatórios ao INSS (${formatBRL(c.totalEncargosPatronais)}). Esse valor vai para a Previdência, não para a conta do servidor.`,
            },
            {
              tag: 'Bruto × Líquido',
              front: 'Qual a diferença prática entre Remuneração Bruta e Líquida?',
              back: `Em ${c.label}, a soma bruta foi de ${formatBRL(c.totalBruto)} (antes dos descontos), enquanto o líquido efetivamente depositado aos servidores somou ${formatBRL(c.totalLiquido)} após INSS, IRRF e consignações.`,
            },
            {
              tag: 'Secretarias',
              front: topOrgao
                ? `Qual órgão concentra a maior fatia da folha em ${c.label}?`
                : 'Como os gastos se dividem entre as secretarias?',
              back: topOrgao
                ? `${topOrgao.orgao} concentra ${formatPercent(topOrgao.pctBruto)} da massa bruta (${formatBRL(topOrgao.bruto)}), reunindo ${formatInteger(topOrgao.servidores)} servidores consolidados.`
                : 'A maior parte do orçamento de pessoal nos municípios brasileiros concentra-se em Educação e Saúde devido ao volume de professores e profissionais assistenciais.',
            },
            {
              tag: 'Média × Mediana',
              front: `Por que a mediana (${formatBRL(c.medianaBruta)}) ajuda a entender melhor que a média (${formatBRL(c.mediaBruta)})?`,
              back: `A média pode ser puxada para cima por poucos salários mais altos. Já a mediana mostra o valor exatamente do meio do quadro: metade dos servidores recebe até ${formatBRL(c.medianaBruta)} brutos.`,
            },
            {
              tag: 'Transparência',
              front: 'A divulgação da folha de pagamento respeita a LGPD?',
              back: 'Sim. A Lei de Acesso à Informação (Lei nº 12.527/2011) e o STF (Tema 483) garantem a publicidade dos vencimentos públicos, preservando a privacidade ao omitir CPF, endereço, telefone e dados bancários.',
            },
          ],
        },
        {
          type: 'callout',
          title: 'Consolidação sem Dupla Contagem',
          text: `Cada servidor é consolidado pela chave única Matrícula + Entidade (${formatInteger(c.totalServidores)} registros únicos em ${c.label}), evitando que múltiplas rubricas inflam artificialmente os totais.`,
        },
      ],
      sourceNote: DEFAULT_INSIGHT_SOURCE_NOTE,
      status: 'draft',
      featured: false,
    };
  }

  return {
    slug: buildInsightSlug(`panorama-folha-${c.label}`),
    title: `Panorama da Folha Pública — ${c.label}`,
    subtitle: `Distribuição de ${formatInteger(c.totalServidores)} servidores por secretaria, massa bruta, líquida e encargos patronais em Rodrigues Alves (AC).`,
    summary: `Em ${c.label}, a folha municipal somou ${formatBRL(c.totalBruto)} brutos, ${formatBRL(c.totalLiquido)} líquidos e ${formatBRL(c.custoTotalMunicipio)} de custo total aos cofres públicos.`,
    category: preset === 'secretarias_vinculos' ? 'orgaos' : 'curiosidades',
    format: preset === 'secretarias_vinculos' ? 'infografico' : 'artigo',
    competenciaLabel: c.label,
    coverStyle: 'emerald',
    coverKicker: `Boletim Estatístico · ${c.label}`,
    coverStatValue: formatCompactBRL(c.custoTotalMunicipio),
    coverStatLabel: 'Custo Total ao Município',
    coverImageUrl: null,
    bodyParagraphs: [
      `Na competência de ${c.label}, os dados públicos consolidados de Rodrigues Alves (AC) registram ${formatInteger(c.totalServidores)} vínculos únicos distribuídos entre ${brief.principaisOrgaos.length} órgãos municipais.`,
      topOrgao
        ? `${topOrgao.orgao} representa a maior parcela da folha bruta (${formatPercent(topOrgao.pctBruto)}, equivalente a ${formatBRL(topOrgao.bruto)}). A mediana salarial bruta situou-se em ${formatBRL(c.medianaBruta)}, frente a uma média de ${formatBRL(c.mediaBruta)}.`
        : `A mediana salarial bruta situou-se em ${formatBRL(c.medianaBruta)}, frente a uma média de ${formatBRL(c.mediaBruta)}.`,
    ],
    blocks: [
      {
        type: 'kpi_grid',
        title: `Números-Chave de ${c.label}`,
        items: [
          {
            label: 'Servidores Únicos',
            value: formatInteger(c.totalServidores),
            helper: `${formatInteger(c.ativos)} ativos`,
          },
          {
            label: 'Folha Bruta',
            value: formatCompactBRL(c.totalBruto),
            helper: formatBRL(c.totalBruto),
          },
          {
            label: 'Encargos Patronais',
            value: formatCompactBRL(c.totalEncargosPatronais),
            helper: 'RGPS Patronal + RAT×FAT',
          },
          {
            label: 'Mediana Bruta',
            value: formatBRL(c.medianaBruta),
            helper: `Média: ${formatBRL(c.mediaBruta)}`,
          },
        ],
      },
      {
        type: 'chart',
        title: 'Massa Salarial Bruta por Órgão Municipal',
        subtitle: `Valores consolidados em ${c.label} (em R$)`,
        chartType: 'horizontal_bar',
        unit: 'brl',
        data: brief.principaisOrgaos.slice(0, 6).map((o) => ({
          label: o.orgao.length > 26 ? `${o.orgao.slice(0, 24)}…` : o.orgao,
          value: o.bruto,
        })),
      },
      {
        type: 'callout',
        title: 'Nota de Transparência (LAI & LGPD)',
        text: 'Os valores acima representam exclusivamente agregações estatísticas obtidas dos arquivos públicos da folha municipal, sem exposição de dados sensíveis ou juízo de valor individual.',
      },
    ],
    sourceNote: DEFAULT_INSIGHT_SOURCE_NOTE,
    status: 'draft',
    featured: false,
  };
}
