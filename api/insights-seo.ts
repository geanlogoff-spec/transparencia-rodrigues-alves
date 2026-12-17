import {
  CATEGORY_LABELS,
  DEFAULT_OG_IMAGE,
  DEFAULT_SOURCE_NOTE,
  escapeHtml,
  fetchPublishedInsightBySlugServer,
  fetchPublishedInsightsServer,
  formatChartUnitValue,
  formatPtBrDate,
  FORMAT_LABELS,
  isValidInsightSlug,
  PublicInsightBlock,
  PublicInsightRecord,
  safeJsonLd,
  SITE_URL,
} from './_lib/supabasePublic.js';

function truncateText(text: string, maxLen = 160): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function renderBaseStyles(): string {
  return `
    body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #07110d; color: #f3f7f5; line-height: 1.65; }
    a { color: #7ec195; text-decoration: none; }
    a:hover { text-decoration: underline; }
    header, main, footer { max-width: 880px; margin: 0 auto; padding: 20px; }
    header { border-bottom: 1px solid rgba(255,255,255,0.12); display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    nav.breadcrumb { font-size: 13px; color: #94a8a0; margin-bottom: 16px; }
    .hero { background: linear-gradient(135deg, #0b241b, #123628); border: 1px solid rgba(126,193,149,0.28); border-radius: 16px; padding: 24px; margin-bottom: 24px; }
    .kicker { display: inline-block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #7ec195; margin-bottom: 8px; }
    h1 { font-size: 30px; line-height: 1.2; margin: 0 0 10px; color: #ffffff; }
    h2 { font-size: 21px; line-height: 1.3; margin: 28px 0 12px; color: #ffffff; }
    h3 { font-size: 17px; line-height: 1.35; margin: 18px 0 8px; color: #f3f7f5; }
    .lead { font-size: 16px; color: #d8e7e0; margin: 0 0 12px; }
    .stat-pill { display: inline-block; padding: 10px 14px; border-radius: 12px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); margin-top: 8px; }
    .stat-value { font-size: 22px; font-weight: 800; color: #7ec195; display: block; }
    .stat-label { font-size: 12px; color: #d8e7e0; }
    .card { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 14px; padding: 18px; margin-bottom: 16px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,0.12); }
    th { color: #7ec195; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
    dt { font-weight: 700; color: #ffffff; margin-top: 12px; }
    dd { margin: 4px 0 10px 0; color: #d8e7e0; }
    .meta { font-size: 13px; color: #94a8a0; }
    footer { border-top: 1px solid rgba(255,255,255,0.12); margin-top: 36px; font-size: 13px; color: #94a8a0; }
  `;
}

function renderBlockHtml(block: PublicInsightBlock): string {
  if (block.type === 'kpi_grid' && block.items?.length) {
    const itemsHtml = block.items
      .map(
        (kpi) =>
          `<div class="card">` +
          `<div class="meta">${escapeHtml(kpi.label)}</div>` +
          `<div class="stat-value">${escapeHtml(kpi.value)}</div>` +
          (kpi.helper ? `<div class="meta">${escapeHtml(kpi.helper)}</div>` : '') +
          `</div>`
      )
      .join('');
    return `<section>${block.title ? `<h2>${escapeHtml(block.title)}</h2>` : ''}<div class="kpi-grid">${itemsHtml}</div></section>`;
  }

  if (block.type === 'chart' && block.data?.length) {
    const rows = block.data
      .map(
        (pt) =>
          `<tr><td>${escapeHtml(pt.label)}</td><td>${escapeHtml(formatChartUnitValue(Number(pt.value || 0), block.unit))}</td></tr>`
      )
      .join('');
    return (
      `<section class="card">` +
      `<h2>${escapeHtml(block.title || 'Dados Analíticos')}</h2>` +
      (block.subtitle ? `<p class="meta">${escapeHtml(block.subtitle)}</p>` : '') +
      `<table><thead><tr><th>Categoria</th><th>Valor</th></tr></thead><tbody>${rows}</tbody></table>` +
      `</section>`
    );
  }

  if (
    block.type === 'comparison_table' &&
    block.columns?.length &&
    block.rows?.length
  ) {
    const thead = block.columns
      .map((c) => `<th>${escapeHtml(c)}</th>`)
      .join('');
    const tbody = block.rows
      .map(
        (row) =>
          `<tr>${block.columns!.map((_, i) => `<td>${escapeHtml(String(row[i] ?? '—'))}</td>`).join('')}</tr>`
      )
      .join('');
    return (
      `<section class="card">` +
      `<h2>${escapeHtml(block.title || 'Tabela Comparativa')}</h2>` +
      `<table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>` +
      `</section>`
    );
  }

  if (block.type === 'flashcards' && block.cards?.length) {
    const items = block.cards
      .map(
        (card) =>
          `<dt>${escapeHtml(card.front)}</dt><dd>${escapeHtml(card.back)}</dd>`
      )
      .join('');
    return (
      `<section class="card">` +
      `<h2>${escapeHtml(block.title || 'Perguntas e Respostas')}</h2>` +
      `<dl>${items}</dl>` +
      `</section>`
    );
  }

  if (block.type === 'callout' && block.text) {
    return (
      `<aside class="card">` +
      `<h3>${escapeHtml(block.title || 'Nota Explicativa')}</h3>` +
      `<p>${escapeHtml(block.text)}</p>` +
      `</aside>`
    );
  }

  return '';
}

function renderListingHtml(insights: PublicInsightRecord[]): string {
  const canonicalUrl = `${SITE_URL}/insights`;
  const title =
    'Insights & Boletins — Rodrigues Alves (AC) | Dados Públicos Explicados';
  const description = truncateText(
    'Análises estatísticas, gráficos, tabelas comparativas e flashcards interativos sobre a folha de pagamento pública de Rodrigues Alves (AC), em conformidade com a LAI e a LGPD.'
  );

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: 'Insights & Boletins — Rodrigues Alves (AC)',
        description,
        inLanguage: 'pt-BR',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: insights.length,
          itemListElement: insights.map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: item.title,
            url: `${SITE_URL}/insights/${item.slug}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Insights & Boletins',
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  const cardsHtml =
    insights.length > 0
      ? insights
          .map((item) => {
            const url = `${SITE_URL}/insights/${item.slug}`;
            const cat = CATEGORY_LABELS[item.category] || item.category;
            const fmt = FORMAT_LABELS[item.format] || item.format;
            const dateStr = formatPtBrDate(item.published_at || item.created_at);
            return (
              `<article class="card">` +
              `<div class="meta">${escapeHtml(cat)} · ${escapeHtml(fmt)}${item.competencia_label ? ` · ${escapeHtml(item.competencia_label)}` : ''}${dateStr ? ` · ${escapeHtml(dateStr)}` : ''}</div>` +
              `<h2><a href="${escapeHtml(url)}">${escapeHtml(item.title)}</a></h2>` +
              (item.subtitle ? `<p class="lead">${escapeHtml(item.subtitle)}</p>` : '') +
              (item.summary ? `<p>${escapeHtml(item.summary)}</p>` : '') +
              (item.cover_stat_value
                ? `<div class="stat-pill"><span class="stat-value">${escapeHtml(item.cover_stat_value)}</span>${item.cover_stat_label ? `<span class="stat-label">${escapeHtml(item.cover_stat_label)}</span>` : ''}</div>`
                : '') +
              `<p><a href="${escapeHtml(url)}">Ler boletim completo →</a></p>` +
              `</article>`
            );
          })
          .join('\n')
      : `<div class="card"><p>Novos boletins estatísticos sobre a folha municipal de Rodrigues Alves (AC) em preparação. Acesse a <a href="${SITE_URL}/">Consulta Nominal de Servidores</a>.</p></div>`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="geo.region" content="BR-AC" />
  <meta name="geo.placename" content="Rodrigues Alves" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:site_name" content="Transparência Folha — Rodrigues Alves (AC)" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />
  <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>
  <style>${renderBaseStyles()}</style>
</head>
<body>
  <header>
    <a href="${SITE_URL}/"><strong>Rodrigues Alves — Análise de Dados Públicos</strong></a>
    <nav aria-label="Navegação principal">
      <a href="${SITE_URL}/">Consulta Nominal</a> ·
      <a href="${SITE_URL}/insights">Insights &amp; Boletins</a> ·
      <a href="${SITE_URL}/llms.txt">llms.txt</a>
    </nav>
  </header>
  <main>
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="${SITE_URL}/">Início</a> / <span>Insights &amp; Boletins</span>
    </nav>
    <div class="hero">
      <span class="kicker">Dados Públicos Explicados · Rodrigues Alves (AC)</span>
      <h1>Insights &amp; Boletins</h1>
      <p class="lead">${escapeHtml(description)}</p>
    </div>
    ${cardsHtml}
  </main>
  <footer>
    <p>${escapeHtml(DEFAULT_SOURCE_NOTE)}</p>
  </footer>
</body>
</html>`;
}

function renderArticleHtml(
  insight: PublicInsightRecord,
  related: PublicInsightRecord[]
): string {
  const canonicalUrl = `${SITE_URL}/insights/${insight.slug}`;
  const pageTitle = `${insight.title} — Insights Rodrigues Alves (AC)`;
  const description = truncateText(
    insight.summary ||
      insight.subtitle ||
      `Boletim estatístico independente sobre dados públicos da folha salarial de Rodrigues Alves (AC).`
  );
  const ogImage = insight.cover_image_url || DEFAULT_OG_IMAGE;
  const categoryLabel = CATEGORY_LABELS[insight.category] || 'Dados Públicos';
  const formatLabel = FORMAT_LABELS[insight.format] || 'Boletim Analítico';
  const publishedIso = insight.published_at || insight.created_at;
  const modifiedIso = insight.updated_at || publishedIso;
  const dateDisplay = formatPtBrDate(publishedIso);

  const flashcardFaq = insight.blocks
    .filter((b) => b.type === 'flashcards')
    .flatMap((b) => b.cards || [])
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
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      headline: insight.title,
      alternativeHeadline: insight.subtitle || undefined,
      description,
      image: [ogImage],
      inLanguage: 'pt-BR',
      articleSection: categoryLabel,
      isAccessibleForFree: true,
      datePublished: publishedIso,
      dateModified: modifiedIso,
      keywords: [
        'Rodrigues Alves AC',
        'Folha de Pagamento Pública',
        'Transparência Pública',
        categoryLabel,
        insight.competencia_label,
      ].filter(Boolean),
      about: {
        '@type': 'Place',
        name: 'Rodrigues Alves, Acre, Brasil',
      },
      author: {
        '@type': 'Organization',
        name: 'Rodrigues Alves — Análise de Dados Públicos (Plataforma Independente)',
        url: `${SITE_URL}/`,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Rodrigues Alves — Análise de Dados Públicos',
        url: `${SITE_URL}/`,
      },
      citation: insight.source_note || DEFAULT_SOURCE_NOTE,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Insights & Boletins',
          item: `${SITE_URL}/insights`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: insight.title,
          item: canonicalUrl,
        },
      ],
    },
  ];

  if (flashcardFaq.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: flashcardFaq,
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  };

  const paragraphsHtml = insight.body_paragraphs
    .filter((p) => p.trim().length > 0)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  const blocksHtml = insight.blocks.map(renderBlockHtml).join('\n');

  const relatedHtml =
    related.length > 0
      ? `<section><h2>Leia também</h2><ul>${related
          .map(
            (r) =>
              `<li><a href="${SITE_URL}/insights/${escapeHtml(r.slug)}">${escapeHtml(r.title)}</a>${r.competencia_label ? ` (${escapeHtml(r.competencia_label)})` : ''}</li>`
          )
          .join('')}</ul></section>`
      : '';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="geo.region" content="BR-AC" />
  <meta name="geo.placename" content="Rodrigues Alves" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:site_name" content="Transparência Folha — Rodrigues Alves (AC)" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(insight.title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="article:published_time" content="${escapeHtml(publishedIso)}" />
  <meta property="article:modified_time" content="${escapeHtml(modifiedIso)}" />
  <meta property="article:section" content="${escapeHtml(categoryLabel)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(insight.title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>
  <style>${renderBaseStyles()}</style>
</head>
<body>
  <header>
    <a href="${SITE_URL}/"><strong>Rodrigues Alves — Análise de Dados Públicos</strong></a>
    <nav aria-label="Navegação principal">
      <a href="${SITE_URL}/">Consulta Nominal</a> ·
      <a href="${SITE_URL}/insights">Insights &amp; Boletins</a> ·
      <a href="${SITE_URL}/llms-full.txt">llms-full.txt</a>
    </nav>
  </header>
  <main>
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="${SITE_URL}/">Início</a> /
      <a href="${SITE_URL}/insights">Insights &amp; Boletins</a> /
      <span>${escapeHtml(categoryLabel)}</span>
    </nav>
    <article>
      <div class="hero">
        <span class="kicker">${escapeHtml(insight.cover_kicker || categoryLabel)}</span>
        <h1>${escapeHtml(insight.title)}</h1>
        ${insight.subtitle ? `<p class="lead">${escapeHtml(insight.subtitle)}</p>` : ''}
        <div class="meta">${escapeHtml(categoryLabel)} · ${escapeHtml(formatLabel)}${insight.competencia_label ? ` · Competência: ${escapeHtml(insight.competencia_label)}` : ''}${dateDisplay ? ` · Publicado em ${escapeHtml(dateDisplay)}` : ''}</div>
        ${
          insight.cover_stat_value
            ? `<div class="stat-pill"><span class="stat-value">${escapeHtml(insight.cover_stat_value)}</span>${insight.cover_stat_label ? `<span class="stat-label">${escapeHtml(insight.cover_stat_label)}</span>` : ''}</div>`
            : ''
        }
      </div>
      ${insight.summary ? `<section class="card"><h2>Resumo Executivo</h2><p>${escapeHtml(insight.summary)}</p></section>` : ''}
      ${paragraphsHtml ? `<section class="card">${paragraphsHtml}</section>` : ''}
      ${blocksHtml}
      <aside class="card">
        <h3>Transparência, Metodologia e Aviso Legal</h3>
        <p class="meta">${escapeHtml(insight.source_note || DEFAULT_SOURCE_NOTE)}</p>
      </aside>
    </article>
    ${relatedHtml}
  </main>
  <footer>
    <p><a href="${SITE_URL}/insights">← Voltar para todos os Insights &amp; Boletins</a> · <a href="${SITE_URL}/">Ir para Consulta Nominal de Servidores</a></p>
  </footer>
</body>
</html>`;
}

function renderNotFoundHtml(): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Boletim não encontrado — Insights Rodrigues Alves (AC)</title>
  <meta name="robots" content="noindex, follow" />
  <link rel="canonical" href="${SITE_URL}/insights" />
  <style>${renderBaseStyles()}</style>
</head>
<body>
  <main>
    <div class="card">
      <h1>Boletim não encontrado</h1>
      <p>O boletim solicitado não existe ou foi removido da listagem pública.</p>
      <p><a href="${SITE_URL}/insights">Ver todos os Insights &amp; Boletins</a> · <a href="${SITE_URL}/">Ir para Consulta Nominal</a></p>
    </div>
  </main>
</body>
</html>`;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawSlug = (url.searchParams.get('slug') || '').trim().toLowerCase();

  const commonHeaders: Record<string, string> = {
    'Content-Type': 'text/html; charset=utf-8',
    Vary: 'User-Agent',
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
  };

  if (!rawSlug) {
    const insights = await fetchPublishedInsightsServer(100);
    return new Response(renderListingHtml(insights), {
      status: 200,
      headers: {
        ...commonHeaders,
        'X-Robots-Tag':
          'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      },
    });
  }

  if (!isValidInsightSlug(rawSlug)) {
    return new Response(renderNotFoundHtml(), {
      status: 404,
      headers: {
        ...commonHeaders,
        'X-Robots-Tag': 'noindex, follow',
      },
    });
  }

  const [insight, allPublished] = await Promise.all([
    fetchPublishedInsightBySlugServer(rawSlug),
    fetchPublishedInsightsServer(12),
  ]);

  if (!insight) {
    return new Response(renderNotFoundHtml(), {
      status: 404,
      headers: {
        ...commonHeaders,
        'X-Robots-Tag': 'noindex, follow',
      },
    });
  }

  const related = allPublished
    .filter((i) => i.id !== insight.id)
    .slice(0, 4);

  return new Response(renderArticleHtml(insight, related), {
    status: 200,
    headers: {
      ...commonHeaders,
      'X-Robots-Tag':
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    },
  });
}
