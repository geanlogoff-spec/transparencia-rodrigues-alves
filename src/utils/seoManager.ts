import { SITE_CONFIG } from '../config/siteConfig';
import {
  DEFAULT_INSIGHT_SOURCE_NOTE,
  EditorialInsight,
  INSIGHT_CATEGORY_META,
} from '../types/insights';

export interface PublicFaqItem {
  question: string;
  answer: string;
}

/**
 * Perguntas frequentes estruturadas para cidadãos, Google Rich Results (FAQPage)
 * e citação direta por mecanismos de busca com IA (GEO).
 */
export const PUBLIC_FAQ_ITEMS: PublicFaqItem[] = [
  {
    question: 'Como consultar salários de servidores públicos de Rodrigues Alves (AC)?',
    answer:
      'Selecione o mês de competência desejado na página inicial e digite o nome do servidor, matrícula, cargo, lotação ou secretaria na barra de pesquisa. Clique em Raio-X para abrir a ficha funcional completa, ver o Custo Total ao Município e gerar o extrato em PDF ou CSV.',
  },
  {
    question: 'Onde ver análises, gráficos e boletins sobre a folha salarial de Rodrigues Alves (AC)?',
    answer:
      'Acesse a seção Insights & Boletins (/insights) para ler estudos estatísticos agregados sobre evolução mensal da folha, distribuição por secretarias e vínculos, flashcards educativos e tabelas comparativas em conformidade com a LAI e a LGPD, com opção de salvar em PDF.',
  },
  {
    question: 'Esta plataforma é o site oficial da Prefeitura de Rodrigues Alves?',
    answer:
      'Não. Esta é uma plataforma privada e independente de transparência e análise de dados públicos, sem vínculo institucional com a Prefeitura Municipal de Rodrigues Alves. Os registros exibidos são extraídos dos arquivos públicos (CSV) do Portal da Transparência do município.',
  },
  {
    question: 'O que é o Custo Total ao Município exibido no Raio-X do servidor?',
    answer:
      'É a soma da Remuneração Bruta com os encargos patronais pagos diretamente pelos cofres públicos (Contribuição Patronal RGPS + RAT × FAT). Esses encargos vão para a Previdência e não entram na conta bancária do servidor.',
  },
  {
    question: 'Qual a diferença entre Remuneração Contratual, Bruta e Líquida?',
    answer:
      'A Remuneração Contratual é o vencimento-base do cargo; a Remuneração Bruta soma todos os proventos antes dos descontos legais; e a Remuneração Líquida é o valor efetivamente creditado na conta do servidor após impostos e contribuições.',
  },
  {
    question: 'A consulta nominal de remuneração pública está de acordo com a LGPD e a LAI?',
    answer:
      'Sim. A divulgação nominal dos vencimentos de agentes públicos é garantida pela Lei de Acesso à Informação (Lei nº 12.527/2011), pelo STF (Tema 483 — ARE 652.777) e pela LGPD (art. 7º, § 3º e § 4º). Nenhum dado sensível (como CPF, endereço, telefone ou conta bancária) é exibido.',
  },
  {
    question: 'Como enviar dicas, sugestões, correções ou denúncias sobre os dados?',
    answer:
      'Utilize o botão "Canal Aberto · Enviar e-mail" localizado no rodapé da página inicial para escolher a categoria (Dica, Sugestão, Crítica ou Denúncia) e enviar sua mensagem.',
  },
];

const DEFAULT_DESCRIPTION =
  'Consulte salários, cargos, órgãos e custo total dos servidores públicos de Rodrigues Alves (AC). Plataforma independente de dados públicos (LAI e LGPD).';
const DEFAULT_OG_IMAGE = `${SITE_CONFIG.siteUrl}/og-cover.jpg`;
const DYNAMIC_LD_ATTR = 'data-dynamic-seo';

function truncateMeta(text: string, maxLen = 160): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function upsertMeta(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertDynamicJsonLd(graph: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector<HTMLScriptElement>(
    `script[type="application/ld+json"][${DYNAMIC_LD_ATTR}="true"]`
  );
  if (!graph) {
    existing?.remove();
    return;
  }
  const el = existing || document.createElement('script');
  el.type = 'application/ld+json';
  el.setAttribute(DYNAMIC_LD_ATTR, 'true');
  el.textContent = JSON.stringify(graph);
  if (!existing) {
    document.head.appendChild(el);
  }
}

export function updateInsightsListingSeo(insights: EditorialInsight[]): void {
  if (typeof document === 'undefined') return;
  const url = `${SITE_CONFIG.siteUrl}/insights`;
  const title =
    'Insights & Boletins — Rodrigues Alves (AC) | Dados Públicos Explicados';
  const description = truncateMeta(
    'Análises estatísticas, gráficos, tabelas comparativas e flashcards interativos sobre a folha de pagamento pública de Rodrigues Alves (AC), em conformidade com a LAI e a LGPD.'
  );

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta(
    'name',
    'robots',
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );
  upsertCanonical(url);

  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE);

  upsertDynamicJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#collection`,
        url,
        name: 'Insights & Boletins — Rodrigues Alves (AC)',
        description,
        inLanguage: 'pt-BR',
        isPartOf: { '@id': `${SITE_CONFIG.siteUrl}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: insights.length,
          itemListElement: insights.map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: item.title,
            url: `${SITE_CONFIG.siteUrl}/insights/${item.slug}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Início',
            item: `${SITE_CONFIG.siteUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Insights & Boletins',
            item: url,
          },
        ],
      },
    ],
  });
}

export function updateInsightDetailSeo(insight: EditorialInsight): void {
  if (typeof document === 'undefined') return;
  const url = `${SITE_CONFIG.siteUrl}/insights/${insight.slug}`;
  const title = `${insight.title} — Insights Rodrigues Alves (AC)`;
  const description = truncateMeta(
    insight.summary || insight.subtitle || DEFAULT_DESCRIPTION
  );
  const image =
    insight.coverImageUrl && insight.coverImageUrl.startsWith('https://')
      ? insight.coverImageUrl
      : DEFAULT_OG_IMAGE;
  const categoryLabel =
    INSIGHT_CATEGORY_META[insight.category]?.label || 'Dados Públicos';

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta(
    'name',
    'robots',
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );
  upsertCanonical(url);

  upsertMeta('property', 'og:type', 'article');
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:title', insight.title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', image);
  upsertMeta('name', 'twitter:title', insight.title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', image);

  const flashcardFaqEntities = insight.blocks
    .filter((b) => b.type === 'flashcards')
    .flatMap((b) => (b.type === 'flashcards' ? b.cards : []))
    .filter((c) => c.front?.trim() && c.back?.trim())
    .map((c) => ({
      '@type': 'Question',
      name: c.front.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: c.back.trim(),
      },
    }));

  const graphNodes: Record<string, unknown>[] = [
    {
      '@type': 'Article',
      '@id': `${url}#article`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      headline: insight.title,
      alternativeHeadline: insight.subtitle || undefined,
      description,
      image: [image],
      inLanguage: 'pt-BR',
      articleSection: categoryLabel,
      isAccessibleForFree: true,
      datePublished: insight.publishedAt || insight.createdAt,
      dateModified: insight.updatedAt || insight.publishedAt || insight.createdAt,
      keywords: [
        'Rodrigues Alves AC',
        'Folha de Pagamento Pública',
        'Transparência Pública',
        categoryLabel,
        insight.competenciaLabel,
      ].filter(Boolean),
      about: {
        '@type': 'Place',
        name: 'Rodrigues Alves, Acre, Brasil',
      },
      author: {
        '@type': 'Organization',
        name: 'Rodrigues Alves — Análise de Dados Públicos (Plataforma Independente)',
        url: `${SITE_CONFIG.siteUrl}/`,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Rodrigues Alves — Análise de Dados Públicos',
        url: `${SITE_CONFIG.siteUrl}/`,
      },
      citation: insight.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Início',
          item: `${SITE_CONFIG.siteUrl}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Insights & Boletins',
          item: `${SITE_CONFIG.siteUrl}/insights`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: insight.title,
          item: url,
        },
      ],
    },
  ];

  if (flashcardFaqEntities.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      mainEntity: flashcardFaqEntities,
    });
  }

  upsertDynamicJsonLd({
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  });
}

export function updateRouteSeo(params: {
  mode: 'public' | 'insights' | 'login' | 'admin';
  activeMonthLabel?: string | null;
  insightSlug?: string | null;
}): void {
  if (typeof document === 'undefined') return;

  if (params.mode === 'public') {
    const title = params.activeMonthLabel
      ? `Consulta de Servidores (${params.activeMonthLabel}) — Rodrigues Alves (AC)`
      : 'Consulta de Servidores — Rodrigues Alves (AC) | Folha Pública';
    document.title = title;
    upsertMeta('name', 'description', DEFAULT_DESCRIPTION);
    upsertMeta(
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertCanonical(`${SITE_CONFIG.siteUrl}/`);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', `${SITE_CONFIG.siteUrl}/`);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', DEFAULT_DESCRIPTION);
    upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', DEFAULT_DESCRIPTION);
    upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE);
    upsertDynamicJsonLd(null);
  } else if (params.mode === 'insights') {
    document.title =
      'Insights & Boletins — Rodrigues Alves (AC) | Dados Públicos Explicados';
    upsertMeta(
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    const canonicalPath = params.insightSlug
      ? `/insights/${params.insightSlug}`
      : '/insights';
    upsertCanonical(`${SITE_CONFIG.siteUrl}${canonicalPath}`);
  } else {
    document.title = 'Acesso Restrito';
    upsertMeta('name', 'robots', 'noindex, nofollow, noarchive');
    upsertCanonical(`${SITE_CONFIG.siteUrl}/`);
    upsertDynamicJsonLd(null);
  }
}
