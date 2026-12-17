import {
  escapeXml,
  fetchPublishedInsightsServer,
  SITE_URL,
  toIsoDateOnly,
} from './_lib/supabasePublic.js';

export async function GET(): Promise<Response> {
  const insights = await fetchPublishedInsightsServer(200);
  const today = new Date().toISOString().slice(0, 10);
  const latestInsightDate =
    insights.length > 0
      ? toIsoDateOnly(
          insights[0].updated_at ||
            insights[0].published_at ||
            insights[0].created_at
        )
      : today;

  const entries: Array<{
    loc: string;
    lastmod: string;
    changefreq: string;
    priority: string;
  }> = [
    {
      loc: `${SITE_URL}/`,
      lastmod: latestInsightDate,
      changefreq: 'weekly',
      priority: '1.0',
    },
    {
      loc: `${SITE_URL}/insights`,
      lastmod: latestInsightDate,
      changefreq: 'daily',
      priority: '0.9',
    },
    ...insights.map((item) => ({
      loc: `${SITE_URL}/insights/${item.slug}`,
      lastmod: toIsoDateOnly(
        item.updated_at || item.published_at || item.created_at
      ),
      changefreq: 'monthly',
      priority: item.featured ? '0.9' : '0.85',
    })),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${escapeXml(entry.loc)}</loc>\n` +
        `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n` +
        `    <changefreq>${escapeXml(entry.changefreq)}</changefreq>\n` +
        `    <priority>${escapeXml(entry.priority)}</priority>\n` +
        `  </url>`
    ),
    '</urlset>',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}
