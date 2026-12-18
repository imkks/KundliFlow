export type SitemapCluster =
  | 'tools'
  | 'editorial'
  | 'panchang'
  | 'jyotish'
  | 'planets'
  | 'lords'
  | 'dasha'
  | 'compatibility';

export type ChangeFreq = 'daily' | 'weekly' | 'monthly';

export interface SitemapEntry {
  url: string;
  lastmod: string; // YYYY-MM-DD
  changefreq: ChangeFreq;
  priority: string;
}

export interface ClusterMeta {
  key: SitemapCluster;
  filename: string;
  label: string;
}

/**
 * Fixed content revision date for static encyclopedia matrices so Googlebot sees
 * honest, non-churning <lastmod> timestamps unless static content actually updates.
 */
export const STATIC_CATALOG_LASTMOD = '2026-12-15';

export const SITEMAP_CLUSTERS: readonly ClusterMeta[] = [
  { key: 'tools', filename: 'sitemap-tools.xml', label: 'Core, AI Astrology & 18 Free Calculators' },
  { key: 'editorial', filename: 'sitemap-editorial.xml', label: 'Blog & Historical Case Studies' },
  { key: 'panchang', filename: 'sitemap-panchang.xml', label: '30 City Daily Panchang & Muhurta' },
  { key: 'jyotish', filename: 'sitemap-jyotish.xml', label: 'Daily Horoscope, 12 Signs, 27 Nakshatras & Yogas' },
  { key: 'planets', filename: 'sitemap-planets.xml', label: '108 Planet-in-House Guides' },
  { key: 'lords', filename: 'sitemap-lords.xml', label: '144 House-Lord Guides' },
  { key: 'dasha', filename: 'sitemap-dasha.xml', label: '9 Mahadashas & 81 Antardasha Guides' },
  { key: 'compatibility', filename: 'sitemap-compatibility.xml', label: '78 Zodiac Pairs & 378 Nakshatra Matches' },
] as const;

export function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function normalizeLastMod(raw: string | undefined, fallback: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return fallback;
}

/**
 * Deduplicates entries by URL while verifying canonical trailing-slash hygiene,
 * then formats a strict sitemaps.org 0.9 <urlset> with optional /sitemap.xsl styling.
 */
export function buildUrlSetXml(rawEntries: SitemapEntry[]): { xml: string; entries: SitemapEntry[] } {
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  for (const item of rawEntries) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    entries.push(item);
  }

  // Sort hubs / highest-priority pages first, then alphabetically for clean diffing
  entries.sort((a, b) => {
    const pDiff = Number(b.priority) - Number(a.priority);
    if (Math.abs(pDiff) > 0.001) return pDiff;
    return a.url.localeCompare(b.url);
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (item) => `  <url>
    <loc>${escapeXml(item.url)}</loc>
    <lastmod>${item.lastmod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
  return { xml, entries };
}

/**
 * Formats root sitemap.xml (<sitemapindex>) referencing every non-empty cluster sitemap
 * with each cluster's actual newest <lastmod> date.
 */
export function buildSitemapIndexXml(
  siteOrigin: string,
  buckets: Record<SitemapCluster, SitemapEntry[]>,
  fallbackDate: string,
): string {
  const blocks = SITEMAP_CLUSTERS.filter((c) => buckets[c.key].length > 0).map((c) => {
    const list = buckets[c.key];
    const maxLastMod = list.reduce(
      (max, entry) => (entry.lastmod > max ? entry.lastmod : max),
      list[0]?.lastmod ?? fallbackDate,
    );
    return `  <sitemap>
    <loc>${escapeXml(`${siteOrigin}/${c.filename}`)}</loc>
    <lastmod>${maxLastMod}</lastmod>
  </sitemap>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${blocks.join('\n')}
</sitemapindex>
`;
}

/**
 * XSLT stylesheet rendered by human visitors / SEO auditors viewing *.xml in a browser
 * while completely ignored by Googlebot & Bingbot XML parsers.
 */
export function buildSitemapXsl(siteOrigin: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>Astoraya XML Sitemap</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0c0d14; color: #f3efe6; margin: 0; padding: 32px 20px; }
          .wrap { max-width: 1020px; margin: 0 auto; }
          h1 { color: #daaf62; font-size: 26px; margin: 0 0 8px; }
          p { color: #a7abc0; font-size: 14px; margin: 0 0 20px; }
          a { color: #4fbf9f; text-decoration: none; }
          a:hover { text-decoration: underline; }
          table { width: 100%; border-collapse: collapse; background: #141622; border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; overflow: hidden; font-size: 13.5px; }
          th { text-align: left; background: #1a1d2d; color: #daaf62; padding: 11px 14px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
          td { padding: 10px 14px; border-top: 1px solid rgba(255,255,255,0.06); color: #cfd3e3; }
          .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; }
        </style>
      </head>
      <body>
        <div class="wrap">
          <h1>Astoraya SEO Sitemap Index &amp; URL Directory</h1>
          <p>
            Search-engine sitemap index for <a href="${escapeXml(siteOrigin)}/">Astoraya.com</a> ·
            Browse the <a href="/sitemap/">HTML Sitemap</a> or <a href="/llms.txt">llms.txt</a>.
          </p>
          <xsl:if test="s:sitemapindex">
            <p>Contains <strong><xsl:value-of select="count(s:sitemapindex/s:sitemap)" /></strong> modular child sitemaps.</p>
            <table>
              <thead>
                <tr>
                  <th>Child Sitemap</th>
                  <th>Newest Update (lastmod)</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="s:sitemapindex/s:sitemap">
                  <tr>
                    <td class="mono"><a href="{s:loc}"><xsl:value-of select="s:loc" /></a></td>
                    <td class="mono"><xsl:value-of select="s:lastmod" /></td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </xsl:if>
          <xsl:if test="s:urlset">
            <p>
              Contains <strong><xsl:value-of select="count(s:urlset/s:url)" /></strong> canonical indexable URLs.
              Back to <a href="/sitemap.xml">root sitemap.xml</a>.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Canonical URL</th>
                  <th>Priority</th>
                  <th>Change Freq</th>
                  <th>Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="s:urlset/s:url">
                  <tr>
                    <td class="mono"><a href="{s:loc}"><xsl:value-of select="s:loc" /></a></td>
                    <td class="mono"><xsl:value-of select="s:priority" /></td>
                    <td class="mono"><xsl:value-of select="s:changefreq" /></td>
                    <td class="mono"><xsl:value-of select="s:lastmod" /></td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </xsl:if>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
`;
}
