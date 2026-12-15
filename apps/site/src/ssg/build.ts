import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { SITE_ORIGIN } from '../config.ts';
import { loadBlogPosts, type ParsedBlogPost } from '../lib/markdown.ts';
import { NAKSHATRA_GUIDES, YOGA_GUIDES } from '../data/jyotishCatalog.ts';
import { HomePage } from '../pages/HomePage.tsx';
import { BlogIndexPage, BlogPostPage } from '../pages/BlogPages.tsx';
import { ToolPage, TOOL_PAGES } from '../pages/ToolPage.tsx';
import {
  NakshatraIndexPage,
  NakshatraDetailPage,
  YogaIndexPage,
  YogaDetailPage,
  MethodologyPage,
} from '../pages/GuidePages.tsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const BLOG_DIR = path.join(SITE_ROOT, 'content/blog');
const WEB_PUBLIC_DIR = path.resolve(SITE_ROOT, '../web/public');

interface ManifestEntry {
  file: string;
  css?: string[];
}

function readViteManifest(): { jsFiles: string[]; cssFiles: string[] } {
  const manifestPath = path.join(DIST_DIR, '.vite/manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Vite manifest not found at ${manifestPath}. Run vite build first.`);
  }
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, ManifestEntry>;
  const entry = raw['src/client/hydrate.tsx'];
  if (!entry) {
    throw new Error('Manifest missing src/client/hydrate.tsx entry');
  }
  const jsFiles = [`/${entry.file}`];
  const cssFiles = (entry.css ?? []).map((c) => `/${c}`);
  return { jsFiles, cssFiles };
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildJsonLd(scripts: Record<string, any>[]): string {
  return scripts
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`)
    .join('\n    ');
}

interface PageMeta {
  relPath: string; // e.g. "/" or "/blog/slug/"
  title: string;
  description: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, any>[];
  includeHydration?: boolean;
  priority?: string;
}

function writeHtmlPage(
  meta: PageMeta,
  element: React.ReactElement,
  assets: { jsFiles: string[]; cssFiles: string[] },
) {
  const canonicalUrl = `${SITE_ORIGIN}${meta.relPath}`;
  const outDir = meta.relPath === '/' ? DIST_DIR : path.join(DIST_DIR, meta.relPath.replace(/^\/|\/$/g, ''));
  fs.mkdirSync(outDir, { recursive: true });

  const bodyHtml = renderToString(element);
  const cssLinks = assets.cssFiles
    .map((href) => `<link rel="stylesheet" href="${escapeAttr(href)}" />`)
    .join('\n    ');
  const scriptTags = meta.includeHydration
    ? assets.jsFiles.map((src) => `<script type="module" src="${escapeAttr(src)}"></script>`).join('\n    ')
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeAttr(meta.title)}</title>
    <meta name="description" content="${escapeAttr(meta.description)}" />
    <link rel="canonical" href="${escapeAttr(canonicalUrl)}" />
    <meta name="robots" content="index, follow" />
    <meta property="og:site_name" content="Astoraya" />
    <meta property="og:type" content="${meta.ogType ?? 'website'}" />
    <meta property="og:title" content="${escapeAttr(meta.title)}" />
    <meta property="og:description" content="${escapeAttr(meta.description)}" />
    <meta property="og:url" content="${escapeAttr(canonicalUrl)}" />
    <meta property="og:image" content="${SITE_ORIGIN}/astoraya-icon.svg" />
    <meta name="twitter:card" content="summary" />
    <link rel="icon" type="image/svg+xml" href="/astoraya-icon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
    ${cssLinks}
    ${meta.jsonLd ? buildJsonLd(meta.jsonLd) : ''}
  </head>
  <body>
    <div id="site-root">${bodyHtml}</div>
    ${scriptTags}
  </body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

function buildBlogJsonLd(post: ParsedBlogPost): Record<string, any>[] {
  const { frontmatter: fm } = post;
  const url = `${SITE_ORIGIN}/blog/${fm.slug}/`;
  const list: Record<string, any>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: fm.title,
      description: fm.description,
      datePublished: fm.publishedAt,
      dateModified: fm.updatedAt || fm.publishedAt,
      author: { '@type': 'Organization', name: fm.author },
      publisher: { '@type': 'Organization', name: 'Astoraya', url: SITE_ORIGIN },
      mainEntityOfPage: url,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog/` },
        { '@type': 'ListItem', position: 3, name: fm.title, item: url },
      ],
    },
  ];
  if (fm.faqs.length > 0) {
    list.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: fm.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }
  return list;
}

function main() {
  const assets = readViteManifest();
  const posts = loadBlogPosts(BLOG_DIR);
  const sitemapEntries: Array<{ url: string; lastmod: string; priority: string }> = [];
  const today = new Date().toISOString().slice(0, 10);

  const emit = (meta: PageMeta, el: React.ReactElement) => {
    writeHtmlPage(meta, el, assets);
    sitemapEntries.push({
      url: `${SITE_ORIGIN}${meta.relPath}`,
      lastmod: today,
      priority: meta.priority ?? '0.8',
    });
  };

  // 1. Home
  emit(
    {
      relPath: '/',
      title: 'Astoraya — Free Vedic Kundli Tools, Jyotish Blog & AI Kundli',
      description: 'Free Janam Kundli, 36-point Kundli Milan, Daily Panchang, Mangal Dosha checker, and research-grade Vedic astrology guides—plus Google-verified AI Kundli.',
      priority: '1.0',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'Astoraya',
          url: `${SITE_ORIGIN}/`,
        },
      ],
    },
    React.createElement(HomePage, { posts }),
  );

  // 2. Blog index & articles
  emit(
    {
      relPath: '/blog/',
      title: 'Vedic Astrology Blog & Classical Guides | Astoraya',
      description: 'Read classical Parashari, K.N. Rao, Ashtakoota, and Panchang timing guides grounded in Swiss Ephemeris precision.',
      priority: '0.9',
    },
    React.createElement(BlogIndexPage, { posts }),
  );

  for (const post of posts) {
    const related = posts.filter((p) => p.frontmatter.slug !== post.frontmatter.slug);
    emit(
      {
        relPath: `/blog/${post.frontmatter.slug}/`,
        title: `${post.frontmatter.title} | Astoraya`,
        description: post.frontmatter.description,
        ogType: 'article',
        jsonLd: buildBlogJsonLd(post),
        includeHydration: true,
        priority: '0.85',
      },
      React.createElement(BlogPostPage, { post, related }),
    );
  }

  // 3. Five Free Interactive Tools
  for (const spec of TOOL_PAGES) {
    const url = `${SITE_ORIGIN}/tools/${spec.slug}/`;
    const toolJsonLd: Record<string, any>[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: spec.headline,
        url,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'All',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: spec.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      },
    ];

    emit(
      {
        relPath: `/tools/${spec.slug}/`,
        title: spec.title,
        description: spec.description,
        jsonLd: toolJsonLd,
        includeHydration: true,
        priority: '0.95',
      },
      React.createElement(ToolPage, { spec }),
    );
  }

  // 4. Nakshatra Reference Pages (Index + 27 Guides)
  emit(
    {
      relPath: '/nakshatras/',
      title: 'All 27 Nakshatras — Lords, Padas, Syllables & Compatibility | Astoraya',
      description: 'Complete classical guide to the 27 Vedic Nakshatras including Navamsha Padas, baby-naming aksharas, Gana, Nadi, and Yoni.',
      priority: '0.85',
    },
    React.createElement(NakshatraIndexPage),
  );

  for (const nak of NAKSHATRA_GUIDES) {
    emit(
      {
        relPath: `/nakshatras/${nak.slug}/`,
        title: `${nak.name} Nakshatra: Meaning, 4 Padas & Baby Name Syllables | Astoraya`,
        description: `${nak.name} Nakshatra (${nak.rashiSpan}, ruled by ${nak.lord}): deity ${nak.deity}, Navamsha Padas, naming syllables (${nak.padas.join(', ')}), career, and compatibility.`,
        ogType: 'article',
        priority: '0.75',
      },
      React.createElement(NakshatraDetailPage, { nak }),
    );
  }

  // 5. Yoga & Dosha Pages
  emit(
    {
      relPath: '/yogas/',
      title: 'Classical Vedic Yogas & Dosha Cancellation Rules | Astoraya',
      description: 'Explore Gaja-Kesari, Pancha Mahapurusha, Vipareeta Raja, Neecha Bhanga, Kuja Dosha, Kaal Sarp, and Kemadruma rules and Bhanga exceptions.',
      priority: '0.85',
    },
    React.createElement(YogaIndexPage),
  );

  for (const yoga of YOGA_GUIDES) {
    emit(
      {
        relPath: `/yogas/${yoga.slug}/`,
        title: `${yoga.name} — Formation Rules & Classical Cancellations | Astoraya`,
        description: `${yoga.name}: exact classical formation rules, Bhanga cancellations, and interpretation.`,
        ogType: 'article',
        priority: '0.75',
      },
      React.createElement(YogaDetailPage, { yoga }),
    );
  }

  // 6. Methodology Page
  emit(
    {
      relPath: '/methodology/',
      title: 'Vedic Calculation Methodology & Swiss Ephemeris Standards | Astoraya',
      description: 'How Astoraya computes planetary longitudes, Lahiri Chitra Paksha ayanamsha, Shadbala, Ashtakavarga, and verified AI citations.',
      priority: '0.7',
    },
    React.createElement(MethodologyPage),
  );

  // Copy shared public assets from apps/web/public (CNAME, icon, legal pages) cleanly to root
  for (const assetName of ['CNAME', 'astoraya-icon.svg', 'privacy.html', 'terms.html', 'delete-account.html']) {
    const src = path.join(WEB_PUBLIC_DIR, assetName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST_DIR, assetName));
    }
  }

  // Emit sitemap.xml & robots.txt
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries
  .map(
    (item) => `  <url>
    <loc>${escapeAttr(item.url)}</loc>
    <lastmod>${item.lastmod}</lastmod>
    <priority>${item.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  const robotsTxt = `User-agent: *
Allow: /
Disallow: /app/?

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');

  console.log(`[SSG] Built ${sitemapEntries.length} crawlable HTML pages + sitemap.xml into ${DIST_DIR}`);
}

main();
