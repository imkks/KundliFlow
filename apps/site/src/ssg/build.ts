import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { SITE_ORIGIN } from '../config.ts';
import { loadBlogPosts, type ParsedBlogPost } from '../lib/markdown.ts';
import { NAKSHATRA_GUIDES, YOGA_GUIDES } from '../data/jyotishCatalog.ts';
import {
  buildFeaturedCityPanchangs,
  loadLordInHouseGuides,
  loadPlanetInHouseGuides,
} from '../data/programmaticCatalog.ts';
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
import {
  PlanetsHubPage,
  PlanetInHouseDetailPage,
  LordsHubPage,
  LordInHouseDetailPage,
  PanchangCitiesHubPage,
  CityPanchangDetailPage,
} from '../pages/ProgrammaticPages.tsx';
import { DASHA_PAIR_GUIDES } from '../data/dashaCatalog.ts';
import { DashaHubPage, DashaPairDetailPage } from '../pages/DashaPages.tsx';
import { NAKSHATRA_MATCH_GUIDES } from '../data/compatibilityCatalog.ts';
import { CompatibilityHubPage, CompatibilityDetailPage } from '../pages/CompatibilityPages.tsx';
import { buildCaseStudies } from '../data/caseStudies.ts';
import { CaseStudiesHubPage, CaseStudyDetailPage } from '../pages/CaseStudyPages.tsx';
import { buildLlmsFullTxt, buildLlmsTxt } from './llms.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '../..');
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
  relPath: string;
  title: string;
  description: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, any>[];
  includeHydration?: boolean;
  priority?: string;
  sitemapCluster?: 'core' | 'planets' | 'lords' | 'dasha' | 'compatibility';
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
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
    <meta property="og:site_name" content="Astoraya" />
    <meta property="og:type" content="${meta.ogType ?? 'website'}" />
    <meta property="og:title" content="${escapeAttr(meta.title)}" />
    <meta property="og:description" content="${escapeAttr(meta.description)}" />
    <meta property="og:url" content="${escapeAttr(canonicalUrl)}" />
    <meta property="og:image" content="${SITE_ORIGIN}/astoraya-icon.svg" />
    <meta name="twitter:card" content="summary" />
    <link rel="alternate" type="text/plain" title="LLM Context" href="/llms.txt" />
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

function buildFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

function buildBreadcrumbs(items: Array<{ name: string; relPath: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      item: `${SITE_ORIGIN}${it.relPath}`,
    })),
  };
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
      author: { '@type': 'Organization', name: fm.author, url: `${SITE_ORIGIN}/methodology/` },
      publisher: { '@type': 'Organization', name: 'Astoraya', url: SITE_ORIGIN },
      mainEntityOfPage: url,
      about: fm.tags,
    },
    buildBreadcrumbs([
      { name: 'Home', relPath: '/' },
      { name: 'Blog', relPath: '/blog/' },
      { name: fm.title, relPath: `/blog/${fm.slug}/` },
    ]),
  ];
  if (fm.faqs.length > 0) {
    list.push(buildFaqSchema(fm.faqs));
  }
  return list;
}

async function main() {
  const assets = readViteManifest();
  const posts = loadBlogPosts(BLOG_DIR);
  const planetGuides = loadPlanetInHouseGuides(REPO_ROOT);
  const lordGuides = loadLordInHouseGuides(REPO_ROOT);
  const cityPanchangs = await buildFeaturedCityPanchangs();
  const caseStudies = await buildCaseStudies();

  const sitemapBuckets: Record<'core' | 'planets' | 'lords' | 'dasha' | 'compatibility', Array<{ url: string; lastmod: string; priority: string }>> = {
    core: [],
    planets: [],
    lords: [],
    dasha: [],
    compatibility: [],
  };
  let totalPagesBuilt = 0;
  const today = new Date().toISOString().slice(0, 10);

  const emit = (meta: PageMeta, el: React.ReactElement) => {
    writeHtmlPage(meta, el, assets);
    totalPagesBuilt += 1;
    sitemapBuckets[meta.sitemapCluster ?? 'core'].push({
      url: `${SITE_ORIGIN}${meta.relPath}`,
      lastmod: today,
      priority: meta.priority ?? '0.8',
    });
  };

  // 1. Home with rich Organization + WebSite + Tool ItemList Schema
  emit(
    {
      relPath: '/',
      title: 'Astoraya — Free Vedic Kundli Tools, Jyotish Guides & Verified AI Kundli',
      description: 'Free Janam Kundli, 36-point Kundli Milan, Daily Panchang, Mangal Dosha Bhanga checker, 108 Planet & 144 House-Lord guides—plus Swiss Ephemeris AI Kundli.',
      priority: '1.0',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              name: 'Astoraya',
              url: `${SITE_ORIGIN}/`,
              logo: `${SITE_ORIGIN}/astoraya-icon.svg`,
              description: 'Deterministic Swiss Ephemeris Vedic Astrology (Jyotish) observatory and evidence-verified AI Kundli platform.',
              knowsAbout: ['Vedic Astrology', 'Jyotish', 'Swiss Ephemeris', 'Janam Kundli', 'Ashtakoota Gun Milan', 'Vimshottari Dasha', 'Ashtakavarga', 'Panchang'],
            },
            {
              '@type': 'WebSite',
              name: 'Astoraya',
              url: `${SITE_ORIGIN}/`,
            },
            {
              '@type': 'ItemList',
              name: 'Free Vedic Astrology Calculators',
              itemListElement: TOOL_PAGES.map((t, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: t.headline,
                url: `${SITE_ORIGIN}/tools/${t.slug}/`,
              })),
            },
          ],
        },
      ],
    },
    React.createElement(HomePage, { posts }),
  );

  // 2. Blog index & pillar articles
  emit(
    {
      relPath: '/blog/',
      title: 'Vedic Astrology Blog & Classical Guides | Astoraya',
      description: 'Read classical Parashari, K.N. Rao, Ashtakoota, D9 Navamsha, Double Transit, and Panchang timing guides grounded in Swiss Ephemeris precision.',
      priority: '0.9',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Blog', relPath: '/blog/' }])],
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
        priority: '0.88',
      },
      React.createElement(BlogPostPage, { post, related }),
    );
  }

  // 3. Five Interactive Tools with WebApplication + HowTo + FAQPage + BreadcrumbList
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
        '@type': 'HowTo',
        name: `How to use ${spec.headline}`,
        step: [
          { '@type': 'HowToStep', position: 1, text: 'Enter birth or location details in the instant calculator above (no login required).' },
          { '@type': 'HowToStep', position: 2, text: 'Review deterministic Vedic positions, tables, and classical cancellation checks immediately.' },
          { '@type': 'HowToStep', position: 3, text: 'Optionally open AI Kundli with Google Sign-In for deeper chart-verified Q&A.' },
        ],
      },
      buildBreadcrumbs([
        { name: 'Home', relPath: '/' },
        { name: spec.headline, relPath: `/tools/${spec.slug}/` },
      ]),
      buildFaqSchema(spec.faqs),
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
      description: 'Complete classical guide to the 27 Vedic Nakshatras including Navamsha Padas, 108 baby-naming aksharas, Gana, Nadi, and Yoni.',
      priority: '0.85',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Nakshatras', relPath: '/nakshatras/' }])],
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
        priority: '0.78',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'DefinedTerm',
            name: `${nak.name} Nakshatra`,
            description: nak.summary,
            inDefinedTermSet: `${SITE_ORIGIN}/nakshatras/`,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Nakshatras', relPath: '/nakshatras/' },
            { name: nak.name, relPath: `/nakshatras/${nak.slug}/` },
          ]),
          buildFaqSchema(nak.faqs),
        ],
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
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Yogas & Doshas', relPath: '/yogas/' }])],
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
        priority: '0.78',
        jsonLd: [
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Yogas & Doshas', relPath: '/yogas/' },
            { name: yoga.name, relPath: `/yogas/${yoga.slug}/` },
          ]),
          buildFaqSchema(yoga.faqs),
        ],
      },
      React.createElement(YogaDetailPage, { yoga }),
    );
  }

  // 6. 108 Planet-in-House Guides (Hub + 108 Pages with 12-Lagna Matrix)
  emit(
    {
      relPath: '/vedic-astrology/planets/',
      title: 'All 108 Planet-in-House Placements in Vedic Astrology | Astoraya',
      description: 'Complete 9 planets × 12 houses guide with Ascendant-wise dignity, functional benefic/malefic roles, Digbala, and D9 checks.',
      priority: '0.85',
      sitemapCluster: 'planets',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Planets in Houses', relPath: '/vedic-astrology/planets/' }])],
    },
    React.createElement(PlanetsHubPage, { guides: planetGuides }),
  );

  for (const guide of planetGuides) {
    emit(
      {
        relPath: `/vedic-astrology/planets/${guide.slug}/`,
        title: `${guide.planetLabel} in ${guide.ordinal} House Across All 12 Lagnas | Astoraya`,
        description: `${guide.planetLabel} (${guide.sanskritName}) in the ${guide.ordinal} house: classical Bhava Phala, 12-Lagna dignity & lordship table, aspects, and timing.`,
        ogType: 'article',
        priority: '0.74',
        sitemapCluster: 'planets',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${guide.planetLabel} in ${guide.ordinal} House in Vedic Astrology`,
            description: guide.statement,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: '2026-12-15',
            dateModified: today,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Planets in Houses', relPath: '/vedic-astrology/planets/' },
            { name: `${guide.planetLabel} in ${guide.ordinal}`, relPath: `/vedic-astrology/planets/${guide.slug}/` },
          ]),
          buildFaqSchema(guide.faqs),
        ],
      },
      React.createElement(PlanetInHouseDetailPage, { guide }),
    );
  }

  // 7. 144 House-Lord-in-House Guides (Hub + 144 Pages with 12-Lagna Matrix)
  emit(
    {
      relPath: '/vedic-astrology/house-lords/',
      title: 'All 144 House-Lord-in-House Placements (Bhavesha Phala) | Astoraya',
      description: 'Explore every 1st–12th house lord across all 12 houses, showing exact lordship planets per Lagna, Raja Yogas, and Vipareeta combinations.',
      priority: '0.85',
      sitemapCluster: 'lords',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'House Lords', relPath: '/vedic-astrology/house-lords/' }])],
    },
    React.createElement(LordsHubPage, { guides: lordGuides }),
  );

  for (const guide of lordGuides) {
    emit(
      {
        relPath: `/vedic-astrology/house-lords/${guide.slug}/`,
        title: `${guide.ownerOrdinal} Lord in ${guide.placedOrdinal} House Across 12 Lagnas | Astoraya`,
        description: `${guide.ownerOrdinal} house lord in ${guide.placedOrdinal} house: ${guide.specialTag}, 12-Ascendant lord table, and classical Bhavesha Phala.`,
        ogType: 'article',
        priority: '0.72',
        sitemapCluster: 'lords',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${guide.ownerOrdinal} Lord in ${guide.placedOrdinal} House`,
            description: guide.statement,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: '2026-12-15',
            dateModified: today,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'House Lords', relPath: '/vedic-astrology/house-lords/' },
            { name: `${guide.ownerOrdinal} in ${guide.placedOrdinal}`, relPath: `/vedic-astrology/house-lords/${guide.slug}/` },
          ]),
          buildFaqSchema(guide.faqs),
        ],
      },
      React.createElement(LordInHouseDetailPage, { guide }),
    );
  }

  // 8. 30 Featured City Daily Panchang Pages (Pre-rendered sunrise/Rahu Kaal + Live Widget)
  emit(
    {
      relPath: '/panchang/',
      title: 'Daily Panchang & Rahu Kaal by City (India & Global) | Astoraya',
      description: 'Live sunrise-anchored Tithi, Nakshatra, Abhijit Muhurta, and Rahu Kaal for 30 major Indian and global diaspora cities.',
      priority: '0.9',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'City Panchang', relPath: '/panchang/' }])],
    },
    React.createElement(PanchangCitiesHubPage, { cities: cityPanchangs }),
  );

  for (const snap of cityPanchangs) {
    emit(
      {
        relPath: `/panchang/${snap.city.id}/`,
        title: `Today's Panchang in ${snap.city.name} — Rahu Kaal & Muhurta | Astoraya`,
        description: `Live ${snap.city.name} Panchang (${snap.dateStr}): Sunrise ${snap.sunriseTime}, Sunset ${snap.sunsetTime}, Rahu Kaal ${snap.rahuKaal}, Abhijit Muhurta ${snap.abhijitMuhurta}, ${snap.tithi}, ${snap.nakshatra}.`,
        includeHydration: true,
        priority: '0.82',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            name: `${snap.city.name} Daily Vedic Panchang`,
            description: `Sunrise-anchored Hindu Panchang, Rahu Kaal, and Abhijit Muhurta timings for ${snap.city.name} (${snap.city.tzId}).`,
            spatialCoverage: {
              '@type': 'Place',
              name: snap.city.name,
              geo: { '@type': 'GeoCoordinates', latitude: snap.city.lat, longitude: snap.city.lon },
            },
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'City Panchang', relPath: '/panchang/' },
            { name: snap.city.name, relPath: `/panchang/${snap.city.id}/` },
          ]),
        ],
      },
      React.createElement(CityPanchangDetailPage, { snap, allCities: cityPanchangs }),
    );
  }

  // 9. 81 Vimshottari Mahadasha–Antardasha Guides (Hub + 81 Pairs)
  emit(
    {
      relPath: '/dasha/',
      title: 'All 81 Vimshottari Mahadasha & Antardasha Combinations | Astoraya',
      description: 'Complete Laghu Parashari & K.N. Rao guide to all 81 Mahadasha–Antardasha periods with exact Antardasha lengths, Swabhukti dynamics, and 12-Lagna tables.',
      priority: '0.88',
      sitemapCluster: 'dasha',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Vimshottari Dasha', relPath: '/dasha/' }])],
    },
    React.createElement(DashaHubPage, { guides: DASHA_PAIR_GUIDES }),
  );

  for (const guide of DASHA_PAIR_GUIDES) {
    emit(
      {
        relPath: `/dasha/${guide.slug}/`,
        title: `${guide.mdLabel} Mahadasha ${guide.adLabel} Antardasha — Meaning & 12-Lagna Effects | Astoraya`,
        description: `${guide.mdLabel} Mahadasha ${guide.adLabel} Antardasha (${guide.exactDurationText}): ${guide.dynamicTag}, career, relationships, and functional Lagna roles.`,
        ogType: 'article',
        priority: '0.75',
        sitemapCluster: 'dasha',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${guide.mdLabel} Mahadasha – ${guide.adLabel} Antardasha`,
            description: guide.quickAnswer,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: '2026-12-15',
            dateModified: today,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Vimshottari Dasha', relPath: '/dasha/' },
            { name: `${guide.mdLabel}–${guide.adLabel}`, relPath: `/dasha/${guide.slug}/` },
          ]),
          buildFaqSchema(guide.faqs),
        ],
      },
      React.createElement(DashaPairDetailPage, { guide }),
    );
  }

  // 10. 729 Nakshatra Marriage Compatibility Pages (Hub + 729 Pairs)
  emit(
    {
      relPath: '/kundli-matching/',
      title: 'All 729 Nakshatra Compatibility & Ashtakoota Gun Milan Pairs | Astoraya',
      description: 'Look up exact 36-point Gun Milan scores, Nadi Dosha Bhanga exceptions, Bhakoot Rashi variants, and Yoni harmony across all 729 Nakshatra combinations.',
      priority: '0.9',
      sitemapCluster: 'compatibility',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Kundli Matching', relPath: '/kundli-matching/' }])],
    },
    React.createElement(CompatibilityHubPage, { guides: NAKSHATRA_MATCH_GUIDES }),
  );

  for (const guide of NAKSHATRA_MATCH_GUIDES) {
    emit(
      {
        relPath: `/kundli-matching/${guide.slug}/`,
        title: `${guide.nakA.name} & ${guide.nakB.name} Nakshatra Compatibility (${guide.primaryResult.totalPoints}/36 Gun Milan) | Astoraya`,
        description: `${guide.nakA.name} and ${guide.nakB.name} Gun Milan score: ${guide.primaryResult.totalPoints}/36 (${guide.primaryResult.verdict}), Nadi & Bhakoot checks, and marriage guidance.`,
        ogType: 'article',
        priority: '0.7',
        sitemapCluster: 'compatibility',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${guide.nakA.name} and ${guide.nakB.name} Nakshatra Compatibility`,
            description: guide.quickAnswer,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: '2026-12-15',
            dateModified: today,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Kundli Matching', relPath: '/kundli-matching/' },
            { name: `${guide.nakA.name} & ${guide.nakB.name}`, relPath: `/kundli-matching/${guide.slug}/` },
          ]),
          buildFaqSchema(guide.faqs),
        ],
      },
      React.createElement(CompatibilityDetailPage, { guide }),
    );
  }

  // 11. Ephemeris-Verified Historical Case Studies (Hub + 5 Icons)
  emit(
    {
      relPath: '/case-studies/',
      title: 'Famous Kundli Case Studies (Ephemeris-Verified Charts & Dashas) | Astoraya',
      description: 'Inspect deterministic D1 Rashi, D9 Navamsha, Yogas, and historical Vimshottari Dasha milestones across iconic historical birth charts.',
      priority: '0.86',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Case Studies', relPath: '/case-studies/' }])],
    },
    React.createElement(CaseStudiesHubPage, { studies: caseStudies }),
  );

  for (const study of caseStudies) {
    emit(
      {
        relPath: `/case-studies/${study.slug}/`,
        title: `${study.name} Kundli Analysis: ${study.lagnaSign} Lagna, D9 & Dashas | Astoraya`,
        description: `${study.name} Vedic birth chart (${study.birthDisplay}): ${study.lagnaSign} Lagna, ${study.moonSign} Moon (${study.moonNakshatra}), D1/D9 SVGs, Yogas & Dasha timeline.`,
        ogType: 'article',
        priority: '0.82',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${study.name} Vedic Birth Chart Case Study`,
            description: study.keyTakeaways[0],
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: '2026-12-15',
            dateModified: today,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Case Studies', relPath: '/case-studies/' },
            { name: study.name, relPath: `/case-studies/${study.slug}/` },
          ]),
          buildFaqSchema(study.faqs),
        ],
      },
      React.createElement(CaseStudyDetailPage, { study }),
    );
  }

  // 12. Methodology Page
  emit(
    {
      relPath: '/methodology/',
      title: 'Vedic Calculation Methodology & Swiss Ephemeris Standards | Astoraya',
      description: 'How Astoraya computes planetary longitudes, Lahiri Chitra Paksha ayanamsha, Shadbala, Ashtakavarga, and verified AI citations.',
      priority: '0.8',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Methodology', relPath: '/methodology/' }])],
    },
    React.createElement(MethodologyPage),
  );

  // Copy shared root static files from apps/web/public
  for (const assetName of ['CNAME', 'astoraya-icon.svg', 'privacy.html', 'terms.html', 'delete-account.html']) {
    const src = path.join(WEB_PUBLIC_DIR, assetName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST_DIR, assetName));
    }
  }

  // Emit AI Agent Discovery Files (llms.txt + llms-full.txt)
  fs.writeFileSync(
    path.join(DIST_DIR, 'llms.txt'),
    buildLlmsTxt({
      posts,
      cityPanchangs,
      planetsCount: planetGuides.length,
      lordsCount: lordGuides.length,
      dashasCount: DASHA_PAIR_GUIDES.length,
      compatibilityCount: NAKSHATRA_MATCH_GUIDES.length,
      caseStudiesCount: caseStudies.length,
    }),
    'utf8',
  );
  fs.writeFileSync(
    path.join(DIST_DIR, 'llms-full.txt'),
    buildLlmsFullTxt({ posts, cityPanchangs }),
    'utf8',
  );

  // Emit modular cluster sitemaps + root sitemapindex at sitemap.xml
  const writeClusterSitemap = (filename: string, entries: Array<{ url: string; lastmod: string; priority: string }>) => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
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
    fs.writeFileSync(path.join(DIST_DIR, filename), xml, 'utf8');
  };

  const clusterFiles: Array<{ filename: string; key: keyof typeof sitemapBuckets }> = [
    { filename: 'sitemap-core.xml', key: 'core' },
    { filename: 'sitemap-planets.xml', key: 'planets' },
    { filename: 'sitemap-lords.xml', key: 'lords' },
    { filename: 'sitemap-dasha.xml', key: 'dasha' },
    { filename: 'sitemap-compatibility.xml', key: 'compatibility' },
  ];

  for (const cf of clusterFiles) {
    writeClusterSitemap(cf.filename, sitemapBuckets[cf.key]);
  }

  const sitemapIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${clusterFiles
  .map(
    (cf) => `  <sitemap>
    <loc>${SITE_ORIGIN}/${cf.filename}</loc>
    <lastmod>${today}</lastmod>
  </sitemap>`,
  )
  .join('\n')}
</sitemapindex>
`;
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapIndexXml, 'utf8');

  // Emit robots.txt welcoming Google, Bing & AI Search/Retrieval Bots
  const robotsTxt = `# Astoraya Robots & AI Crawler Policy
# LLM context index: ${SITE_ORIGIN}/llms.txt

User-agent: *
Allow: /
Disallow: /app/?

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: GPTBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');

  console.log(
    `[SSG] Built ${totalPagesBuilt} crawlable HTML pages + llms.txt + llms-full.txt + 5 clustered sitemaps into ${DIST_DIR}`,
  );
}

main().catch((err) => {
  console.error('[SSG] Build failed:', err);
  process.exit(1);
});
