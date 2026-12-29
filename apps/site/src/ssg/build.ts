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
import { HomePage, HOME_FAQS } from '../pages/HomePage.tsx';
import { BlogIndexPage, BlogPostPage } from '../pages/BlogPages.tsx';
import { ToolPage, ToolsHubPage, TOOL_PAGES } from '../pages/ToolPage.tsx';
import { AiAstrologyPage, AI_ASTROLOGY_FAQS } from '../pages/AiAstrologyPage.tsx';
import { ZODIAC_SIGN_GUIDES } from '../data/zodiacCatalog.ts';
import { ZodiacHubPage, ZodiacDetailPage } from '../pages/ZodiacPages.tsx';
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
import { DASHA_PAIR_GUIDES, MAHADASHA_PILLAR_GUIDES } from '../data/dashaCatalog.ts';
import { DashaHubPage, MahadashaPillarPage, DashaPairDetailPage } from '../pages/DashaPages.tsx';
import { NAKSHATRA_MATCH_GUIDES, NAKSHATRA_REVERSE_MIRRORS } from '../data/compatibilityCatalog.ts';
import { CompatibilityHubPage, CompatibilityDetailPage } from '../pages/CompatibilityPages.tsx';
import {
  ZODIAC_COMPATIBILITY_GUIDES,
  ZODIAC_COMPATIBILITY_REVERSE_MIRRORS,
} from '../data/zodiacCompatibilityCatalog.ts';
import {
  ZodiacCompatibilityHubPage,
  ZodiacCompatibilityDetailPage,
} from '../pages/ZodiacCompatibilityPages.tsx';
import { buildCaseStudies } from '../data/caseStudies.ts';
import { CaseStudiesHubPage, CaseStudyDetailPage } from '../pages/CaseStudyPages.tsx';
import { buildDailyHoroscopeReport } from '../data/horoscopeCatalog.ts';
import { HoroscopeHubPage, HoroscopeSignDetailPage, HOROSCOPE_HUB_FAQS } from '../pages/HoroscopePages.tsx';
import { AboutPage, EmbedPage, ABOUT_FAQS } from '../pages/AuthorityPages.tsx';
import { ComparePage, COMPARE_FAQS } from '../pages/ComparePage.tsx';
import { SitemapPage } from '../pages/SitemapPage.tsx';
import { buildAiFactsJson, buildMarkdownMirrors } from './aiFacts.ts';
import {
  buildSitemapIndexXml,
  buildSitemapXsl,
  buildUrlSetXml,
  normalizeLastMod,
  SITEMAP_CLUSTERS,
  STATIC_CATALOG_LASTMOD,
  type ChangeFreq,
  type SitemapCluster,
  type SitemapEntry,
} from './sitemap.ts';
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
  sitemapCluster?: SitemapCluster;
  lastmod?: string;
  changefreq?: ChangeFreq;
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
    <meta property="og:locale" content="en_IN" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta property="og:site_name" content="Astoraya" />
    <meta name="application-name" content="Astoraya" />
    <meta property="og:type" content="${meta.ogType ?? 'website'}" />
    <meta property="og:title" content="${escapeAttr(meta.title)}" />
    <meta property="og:description" content="${escapeAttr(meta.description)}" />
    <meta property="og:url" content="${escapeAttr(canonicalUrl)}" />
    <meta property="og:image" content="${SITE_ORIGIN}/og-cover.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Astoraya — Swiss Ephemeris Vedic Astrology, Free Janam Kundli & AI Kundli" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${SITE_ORIGIN}/og-cover.png" />
    <meta name="author" content="Astoraya Jyotish Research Desk" />
    <link rel="alternate" type="text/plain" title="LLM Context" href="/llms.txt" />
    <link rel="alternate" type="text/markdown" title="Full AI Reference" href="/llms-full.txt" />
    <link rel="alternate" type="application/json" title="AI Knowledge Factsheet" href="/.well-known/ai-facts.json" />
    ${
      meta.relPath === '/' || meta.relPath === '/ai-astrology/' || meta.relPath === '/horoscope/' || meta.relPath.startsWith('/blog/')
        ? `<link rel="alternate" type="text/markdown" title="Clean Markdown" href="${escapeAttr(`${meta.relPath}index.md`)}" />`
        : ''
    }
    <link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="512x512" href="/astoraya-icon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <meta name="theme-color" content="#09090d" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <script>
      (function () {
        var KEY = 'astro_theme_mode_v1';
        function getMode() {
          try {
            var v = localStorage.getItem(KEY);
            return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
          } catch (e) {
            return 'system';
          }
        }
        function resolve(mode) {
          if (mode === 'light' || mode === 'dark') return mode;
          return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
        }
        function syncButtons(mode, resolved) {
          var btns = document.querySelectorAll('[data-theme-choice]');
          for (var i = 0; i < btns.length; i++) {
            var btn = btns[i];
            var choice = btn.getAttribute('data-theme-choice');
            var active = choice === mode;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-checked', active ? 'true' : 'false');
            if (choice === 'system') {
              btn.setAttribute('title', 'System theme (currently ' + (resolved === 'light' ? 'Light' : 'Dark') + ')');
            }
          }
        }
        function apply(mode) {
          var resolved = resolve(mode);
          var root = document.documentElement;
          root.dataset.theme = resolved;
          root.dataset.themeMode = mode;
          var meta = document.querySelector('meta[name="theme-color"]');
          if (meta) meta.setAttribute('content', resolved === 'light' ? '#fbf9f5' : '#09090d');
          syncButtons(mode, resolved);
        }
        apply(getMode());
        document.addEventListener('DOMContentLoaded', function () {
          apply(getMode());
        });
        document.addEventListener('click', function (e) {
          var target = e.target && e.target.closest ? e.target.closest('[data-theme-choice]') : null;
          if (!target) return;
          var choice = target.getAttribute('data-theme-choice');
          if (choice !== 'light' && choice !== 'dark' && choice !== 'system') return;
          try {
            localStorage.setItem(KEY, choice);
          } catch (err) {}
          apply(choice);
        });
        if (window.matchMedia) {
          var mql = window.matchMedia('(prefers-color-scheme: light)');
          var onChange = function () {
            if (getMode() === 'system') apply('system');
          };
          if (mql.addEventListener) mql.addEventListener('change', onChange);
        }
        window.addEventListener('storage', function (e) {
          if (e.key === KEY) apply(getMode());
        });
      })();
    </script>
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
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', '.quick-answer-box'],
      },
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
  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const posts = loadBlogPosts(BLOG_DIR, { asOfDate: todayIst });
  const planetGuides = loadPlanetInHouseGuides(REPO_ROOT);
  const lordGuides = loadLordInHouseGuides(REPO_ROOT);
  const cityPanchangs = await buildFeaturedCityPanchangs();
  const caseStudies = await buildCaseStudies();
  const horoscopeReport = await buildDailyHoroscopeReport();

  const sitemapBuckets: Record<SitemapCluster, SitemapEntry[]> = {
    tools: [],
    editorial: [],
    panchang: [],
    jyotish: [],
    planets: [],
    lords: [],
    dasha: [],
    compatibility: [],
  };
  let totalPagesBuilt = 0;
  const today = new Date().toISOString().slice(0, 10);
  const dailyToolSlugs = new Set(['panchang', 'choghadiya', 'rahu-kaal', 'sade-sati']);

  const emit = (meta: PageMeta, el: React.ReactElement) => {
    writeHtmlPage(meta, el, assets);
    totalPagesBuilt += 1;
    sitemapBuckets[meta.sitemapCluster ?? 'tools'].push({
      url: `${SITE_ORIGIN}${meta.relPath}`,
      lastmod: normalizeLastMod(meta.lastmod, STATIC_CATALOG_LASTMOD),
      changefreq: meta.changefreq ?? 'monthly',
      priority: meta.priority ?? '0.8',
    });
  };

  // 1. Home with rich Organization + WebSite + SoftwareApplication + ItemList + FAQ Schema
  emit(
    {
      relPath: '/',
      title: 'Astoraya – Free Kundli, AI Astrology & Horoscope',
      description: 'Discover your future with Astoraya. Generate your free Janam Kundli, explore Vedic astrology, check Kundli matching and get personalized answers from our AI astrologer.',
      priority: '1.0',
      sitemapCluster: 'tools',
      lastmod: today,
      changefreq: 'daily',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              '@id': `${SITE_ORIGIN}/#organization`,
              name: 'Astoraya',
              alternateName: ['Astoraya.com', 'Astoraya Jyotish', 'Astoraya AI Astrologer'],
              url: `${SITE_ORIGIN}/`,
              logo: {
                '@type': 'ImageObject',
                url: `${SITE_ORIGIN}/og-cover.png`,
              },
              email: 'evertraillabs@gmail.com',
              // Add official LinkedIn, X, YouTube, Product Hunt, and Wikidata URLs here as you create them:
              sameAs: ['https://github.com/imkks/KundliFlow'],
              publishingPrinciples: `${SITE_ORIGIN}/about/`,
              actionableFeedbackPolicy: `${SITE_ORIGIN}/about/`,
              description: 'Astoraya is a deterministic Swiss Ephemeris Vedic Astrology (Jyotish) observatory and evidence-verified AI Astrologer platform.',
              knowsAbout: ['Vedic Astrology', 'Janam Kundli', 'Kundli Matching', 'Gun Milan', 'Daily Horoscope', 'Aaj Ka Rashifal', 'AI Astrologer', 'Swiss Ephemeris', 'Vimshottari Dasha', 'Sade Sati'],
            },
            {
              '@type': 'WebSite',
              '@id': `${SITE_ORIGIN}/#website`,
              name: 'Astoraya',
              alternateName: 'Astoraya.com',
              url: `${SITE_ORIGIN}/`,
              inLanguage: 'en-IN',
              publisher: { '@id': `${SITE_ORIGIN}/#organization` },
              speakable: {
                '@type': 'SpeakableSpecification',
                cssSelector: ['h1', '.quick-answer-box'],
              },
            },
            {
              '@type': 'SoftwareApplication',
              name: 'Astoraya — Free Kundli, AI Astrology & Horoscope',
              operatingSystem: 'Web',
              applicationCategory: 'LifestyleApplication',
              url: `${SITE_ORIGIN}/`,
              publisher: { '@id': `${SITE_ORIGIN}/#organization` },
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'USD',
              },
              featureList: 'Free Janam Kundli Online, Kundli Matching (Gun Milan), Daily Horoscope 2026 (Aaj Ka Rashifal), Panchang & Choghadiya, Vimshottari Dasha, Vedic Numerology, AI Astrologer Online',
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
        buildFaqSchema(HOME_FAQS),
      ],
    },
    React.createElement(HomePage, { posts, horoscopeReport }),
  );

  // 1b. AI Astrology Showcase Landing Page
  emit(
    {
      relPath: '/ai-astrology/',
      title: 'AI Astrologer Online – Ask Your Astrology Questions',
      description: 'Ask your astrology questions to Astoraya’s verified AI Astrologer Online. Get Swiss Ephemeris Janam Kundli insights for career, marriage matching, Shani Sade Sati, and Dashas.',
      priority: '0.96',
      sitemapCluster: 'tools',
      lastmod: today,
      changefreq: 'weekly',
      includeHydration: true,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Astoraya AI Astrologer Online',
          operatingSystem: 'Web',
          applicationCategory: 'LifestyleApplication',
          url: `${SITE_ORIGIN}/ai-astrology/`,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          description: 'Evidence-verified AI Astrologer Online grounded in deterministic Swiss Ephemeris D1-D60 charts, Shadbala, Ashtakavarga, and Vimshottari/Chara Dashas.',
        },
        buildBreadcrumbs([
          { name: 'Home', relPath: '/' },
          { name: 'AI Astrologer Online', relPath: '/ai-astrology/' },
        ]),
        buildFaqSchema(AI_ASTROLOGY_FAQS),
      ],
    },
    React.createElement(AiAstrologyPage),
  );

  // 1c. Daily Horoscope 2026 (Hub + 12 Live Sidereal Rashi Horoscopes)
  emit(
    {
      relPath: '/horoscope/',
      title: 'Daily Horoscope 2026 – All 12 Zodiac Signs',
      description: `Read today’s Daily Horoscope 2026 & Aaj Ka Rashifal (आज का राशिफल) for all 12 Vedic Zodiac Signs—computed daily from live Swiss Ephemeris Moon (${horoscopeReport.moonSignToday}) & planet transits.`,
      priority: '0.95',
      sitemapCluster: 'jyotish',
      lastmod: horoscopeReport.dateStr,
      changefreq: 'daily',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Daily Horoscope 2026 — All 12 Zodiac Signs',
          itemListElement: horoscopeReport.signs.map((s, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${s.sign.englishName} (${s.hinglishName}) Daily Horoscope`,
            url: `${SITE_ORIGIN}/horoscope/${s.sign.slug}/`,
          })),
        },
        buildBreadcrumbs([
          { name: 'Home', relPath: '/' },
          { name: 'Daily Horoscope 2026', relPath: '/horoscope/' },
        ]),
        buildFaqSchema(HOROSCOPE_HUB_FAQS),
      ],
    },
    React.createElement(HoroscopeHubPage, { report: horoscopeReport }),
  );

  for (const entry of horoscopeReport.signs) {
    emit(
      {
        relPath: `/horoscope/${entry.sign.slug}/`,
        title: `${entry.sign.englishName} Daily Horoscope Today (${entry.hinglishName} Rashifal) | Astoraya`,
        description: `Read today’s ${entry.sign.englishName} (${entry.hindiDevanagari} / ${entry.hinglishName}) Daily Horoscope 2026: ${entry.scores.overall}% energy, Career, Love, Lucky ${entry.luckyColor} & live Gochar transits.`,
        ogType: 'article',
        priority: '0.88',
        sitemapCluster: 'jyotish',
        lastmod: entry.dateStr,
        changefreq: 'daily',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${entry.sign.englishName} Daily Horoscope Today (${entry.displayDate})`,
            description: entry.headline,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: entry.dateStr,
            dateModified: entry.dateStr,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Daily Horoscope 2026', relPath: '/horoscope/' },
            { name: entry.sign.englishName, relPath: `/horoscope/${entry.sign.slug}/` },
          ]),
          buildFaqSchema(entry.faqs),
        ],
      },
      React.createElement(HoroscopeSignDetailPage, { report: horoscopeReport, entry }),
    );
  }

  // 2. Blog index & pillar articles
  const latestPostDate = posts.reduce((max, p) => {
    const d = normalizeLastMod(p.frontmatter.updatedAt || p.frontmatter.publishedAt, STATIC_CATALOG_LASTMOD);
    return d > max ? d : max;
  }, STATIC_CATALOG_LASTMOD);

  emit(
    {
      relPath: '/blog/',
      title: 'Vedic Astrology Blog & Classical Guides | Astoraya',
      description: 'Read classical Parashari, K.N. Rao, Ashtakoota, D9 Navamsha, Double Transit, and Panchang timing guides grounded in Swiss Ephemeris precision.',
      priority: '0.9',
      sitemapCluster: 'editorial',
      lastmod: latestPostDate,
      changefreq: 'weekly',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Blog', relPath: '/blog/' }])],
    },
    React.createElement(BlogIndexPage, { posts }),
  );

  for (const post of posts) {
    const related = posts.filter((p) => p.frontmatter.slug !== post.frontmatter.slug);
    const postLastMod = normalizeLastMod(
      post.frontmatter.updatedAt || post.frontmatter.publishedAt,
      STATIC_CATALOG_LASTMOD,
    );
    emit(
      {
        relPath: `/blog/${post.frontmatter.slug}/`,
        title: `${post.frontmatter.title} | Astoraya`,
        description: post.frontmatter.description,
        ogType: 'article',
        jsonLd: buildBlogJsonLd(post),
        includeHydration: true,
        priority: '0.88',
        sitemapCluster: 'editorial',
        lastmod: postLastMod,
        changefreq: 'monthly',
      },
      React.createElement(BlogPostPage, { post, related }),
    );
  }

  // 3. Tools Directory Hub + 18 Interactive Tools with WebApplication + HowTo + FAQPage + BreadcrumbList
  emit(
    {
      relPath: '/tools/',
      title: `All ${TOOL_PAGES.length} Free Vedic Astrology Calculators (No Login) | Astoraya`,
      description: 'Free Janam Kundli, 36-pt Gun Milan, Choghadiya, Rahu Kaal, Kaal Sarp, Mangal Dosha, Sade-Sati, Navamsha, Ashtakavarga, Jaimini, and KP Sub-Lord calculators.',
      priority: '0.96',
      sitemapCluster: 'tools',
      lastmod: today,
      changefreq: 'weekly',
      jsonLd: [
        buildBreadcrumbs([
          { name: 'Home', relPath: '/' },
          { name: 'Free Vedic Calculators', relPath: '/tools/' },
        ]),
      ],
    },
    React.createElement(ToolsHubPage),
  );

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
        { name: 'Free Calculators', relPath: '/tools/' },
        { name: spec.headline, relPath: `/tools/${spec.slug}/` },
      ]),
      buildFaqSchema(spec.faqs),
    ];

    const isDailyTool = dailyToolSlugs.has(spec.slug);
    emit(
      {
        relPath: `/tools/${spec.slug}/`,
        title: spec.title,
        description: spec.description,
        jsonLd: toolJsonLd,
        includeHydration: true,
        priority: '0.95',
        sitemapCluster: 'tools',
        lastmod: isDailyTool ? today : STATIC_CATALOG_LASTMOD,
        changefreq: isDailyTool ? 'daily' : 'weekly',
      },
      React.createElement(ToolPage, { spec }),
    );
  }

  // 4. 12 Vedic Zodiac Signs (Rashis) & 27 Nakshatra Reference Pages
  emit(
    {
      relPath: '/zodiac-signs/',
      title: '12 Vedic Zodiac Signs (Rashis) — Sidereal Dates, Traits & Lagna Guide | Astoraya',
      description: 'Complete sidereal Lahiri Vedic Zodiac guide covering all 12 Rashis (Mesha to Meena): true star dates vs Western tropical signs, Lagna & Moon traits, lucky profile, and 2027 transits.',
      priority: '0.9',
      sitemapCluster: 'jyotish',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: '12 Vedic Zodiac Signs (Sidereal Rashis)',
          itemListElement: ZODIAC_SIGN_GUIDES.map((z, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${z.englishName} (${z.sanskritName})`,
            url: `${SITE_ORIGIN}/zodiac-signs/${z.slug}/`,
          })),
        },
        buildBreadcrumbs([
          { name: 'Home', relPath: '/' },
          { name: 'Vedic Zodiac Signs', relPath: '/zodiac-signs/' },
        ]),
      ],
    },
    React.createElement(ZodiacHubPage),
  );

  for (const sign of ZODIAC_SIGN_GUIDES) {
    emit(
      {
        relPath: `/zodiac-signs/${sign.slug}/`,
        title: `${sign.englishName} (${sign.sanskritName}) Vedic Zodiac: Lagna, Moon Sign & Dates | Astoraya`,
        description: `${sign.englishName} (${sign.sanskritName}) sidereal astrology guide: true Vedic Sun dates (${sign.siderealSunDates}), ${sign.ruler} ruler, constituent Nakshatras, Ghatak & lucky profile, and 2027 transits.`,
        ogType: 'article',
        priority: '0.84',
        sitemapCluster: 'jyotish',
        lastmod: STATIC_CATALOG_LASTMOD,
        changefreq: 'monthly',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'DefinedTerm',
            name: `${sign.englishName} (${sign.sanskritName}) Vedic Zodiac Sign`,
            description: `${sign.englishName} (${sign.sanskritName}) Rashi ruled by ${sign.ruler}; ${sign.element} element, ${sign.modality}.`,
            inDefinedTermSet: `${SITE_ORIGIN}/zodiac-signs/`,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${sign.englishName} (${sign.sanskritName}) in Vedic Astrology: Lagna, Moon Sign & Traits`,
            description: sign.lagnaProfile,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Vedic Zodiac Signs', relPath: '/zodiac-signs/' },
            { name: `${sign.englishName} (${sign.sanskritName})`, relPath: `/zodiac-signs/${sign.slug}/` },
          ]),
          buildFaqSchema(sign.faqs),
        ],
      },
      React.createElement(ZodiacDetailPage, { sign }),
    );
  }

  emit(
    {
      relPath: '/nakshatras/',
      title: 'All 27 Nakshatras — Lords, Padas, Syllables & Compatibility | Astoraya',
      description: 'Complete classical guide to the 27 Vedic Nakshatras including Navamsha Padas, 108 baby-naming aksharas, Gana, Nadi, and Yoni.',
      priority: '0.85',
      sitemapCluster: 'jyotish',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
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
        sitemapCluster: 'jyotish',
        lastmod: STATIC_CATALOG_LASTMOD,
        changefreq: 'monthly',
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
      sitemapCluster: 'jyotish',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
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
        sitemapCluster: 'jyotish',
        lastmod: STATIC_CATALOG_LASTMOD,
        changefreq: 'monthly',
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
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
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
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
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
      sitemapCluster: 'panchang',
      lastmod: today,
      changefreq: 'daily',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'City Panchang', relPath: '/panchang/' }])],
    },
    React.createElement(PanchangCitiesHubPage, { cities: cityPanchangs }),
  );

  for (const snap of cityPanchangs) {
    emit(
      {
        relPath: `/panchang/${snap.city.id}/`,
        title: `Today's Panchang, Rahu Kaal & Choghadiya in ${snap.city.name} | Astoraya`,
        description: `Live ${snap.city.name} Panchang (${snap.dateStr}): Sunrise ${snap.sunriseTime}, Sunset ${snap.sunsetTime}, Rahu Kaal ${snap.rahuKaal}, Abhijit Muhurta ${snap.abhijitMuhurta}, ${snap.tithi}, ${snap.nakshatra}.`,
        includeHydration: true,
        priority: '0.84',
        sitemapCluster: 'panchang',
        lastmod: snap.dateStr,
        changefreq: 'daily',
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
          buildFaqSchema(snap.faqs),
        ],
      },
      React.createElement(CityPanchangDetailPage, { snap, allCities: cityPanchangs }),
    );
  }

  // 9. 9 Mahadasha Pillar Hubs + 81 Vimshottari Mahadasha–Antardasha Guides
  emit(
    {
      relPath: '/dasha/',
      title: 'All 9 Mahadashas & 81 Antardasha Combinations | Astoraya',
      description: 'Complete Laghu Parashari & K.N. Rao guide to all 9 Mahadashas and 81 Antardasha periods with Pratyantardasha day tables and 12-Lagna matrices.',
      priority: '0.9',
      sitemapCluster: 'dasha',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Vimshottari Dasha', relPath: '/dasha/' }])],
    },
    React.createElement(DashaHubPage, { guides: DASHA_PAIR_GUIDES }),
  );

  for (const pillar of MAHADASHA_PILLAR_GUIDES) {
    emit(
      {
        relPath: `/dasha/${pillar.slug}/`,
        title: `${pillar.label} Mahadasha (${pillar.totalYears} Years) — Effects & 9 Antardashas | Astoraya`,
        description: `${pillar.label} (${pillar.sanskrit}) Mahadasha ${pillar.totalYears}-year guide: birth stars (${pillar.nakshatras.join(', ')}), thriving conditions, caution zones, and all 9 Antardashas.`,
        ogType: 'article',
        priority: '0.84',
        sitemapCluster: 'dasha',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${pillar.label} Mahadasha (${pillar.totalYears} Years) Guide`,
            description: pillar.quickAnswer,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Vimshottari Dasha', relPath: '/dasha/' },
            { name: `${pillar.label} Mahadasha`, relPath: `/dasha/${pillar.slug}/` },
          ]),
          buildFaqSchema(pillar.faqs),
        ],
      },
      React.createElement(MahadashaPillarPage, { guide: pillar }),
    );
  }

  for (const guide of DASHA_PAIR_GUIDES) {
    emit(
      {
        relPath: `/dasha/${guide.slug}/`,
        title: `${guide.mdLabel} Mahadasha ${guide.adLabel} Antardasha — Pratyantar & 12-Lagna Guide | Astoraya`,
        description: `${guide.mdLabel} Mahadasha ${guide.adLabel} Antardasha (${guide.exactDurationText}): all 9 Pratyantardasha durations, ${guide.dynamicTag}, and functional Lagna roles.`,
        ogType: 'article',
        priority: '0.78',
        sitemapCluster: 'dasha',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${guide.mdLabel} Mahadasha – ${guide.adLabel} Antardasha`,
            description: guide.quickAnswer,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Vimshottari Dasha', relPath: '/dasha/' },
            { name: `${guide.mdLabel} Mahadasha`, relPath: `/dasha/${guide.mdSlug}/` },
            { name: `${guide.mdLabel}–${guide.adLabel}`, relPath: `/dasha/${guide.slug}/` },
          ]),
          buildFaqSchema(guide.faqs),
        ],
      },
      React.createElement(DashaPairDetailPage, { guide }),
    );
  }

  // 10. 378 Canonical Nakshatra Marriage Compatibility Pages (+ 351 non-indexed reverse canonical bridges)
  emit(
    {
      relPath: '/kundli-matching/',
      title: `All ${NAKSHATRA_MATCH_GUIDES.length} Nakshatra Compatibility & Ashtakoota Pairs | Astoraya`,
      description: 'Look up exact bidirectional 36-point Gun Milan scores, 1–9 Tara Bala quality, Nadi Dosha Bhanga exceptions, and Pada marriage guidance across every Nakshatra combination.',
      priority: '0.92',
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
        description: `${guide.nakA.name} and ${guide.nakB.name} Gun Milan score: ${guide.primaryResult.totalPoints}/36 (${guide.primaryResult.verdict}), bidirectional Tara Bala, Nadi & Bhakoot checks, and marriage guidance.`,
        ogType: 'article',
        priority: '0.76',
        sitemapCluster: 'compatibility',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${guide.nakA.name} and ${guide.nakB.name} Nakshatra Compatibility`,
            description: guide.quickAnswer,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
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

  // Emit clean non-sitemap HTML canonical bridges for reverse-order slugs (avoids 404 while eliminating duplicate indexing)
  for (const mirror of NAKSHATRA_REVERSE_MIRRORS) {
    const mirrorOutDir = path.join(DIST_DIR, 'kundli-matching', mirror.slug);
    fs.mkdirSync(mirrorOutDir, { recursive: true });
    const targetUrl = `${SITE_ORIGIN}/kundli-matching/${mirror.canonicalSlug}/`;
    const bridgeHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${escapeAttr(targetUrl)}" />
    <meta http-equiv="refresh" content="0; url=${escapeAttr(targetUrl)}" />
    <title>${escapeAttr(`${mirror.nakAName} & ${mirror.nakBName} Nakshatra Compatibility | Astoraya`)}</title>
  </head>
  <body style="font-family:sans-serif;background:#0c0d14;color:#f3efe6;padding:32px">
    <p>Redirecting to canonical compatibility guide: <a style="color:#daaf62" href="${escapeAttr(targetUrl)}">${escapeAttr(mirror.nakAName)} &amp; ${escapeAttr(mirror.nakBName)} Compatibility</a>…</p>
  </body>
</html>`;
    fs.writeFileSync(path.join(mirrorOutDir, 'index.html'), bridgeHtml, 'utf8');
  }

  // 10b. 78 Canonical Zodiac Love Compatibility Pairs (+ 66 non-sitemap canonical bridges)
  emit(
    {
      relPath: '/zodiac-compatibility/',
      title: `Vedic Zodiac Love Compatibility Matrix: All ${ZODIAC_COMPATIBILITY_GUIDES.length} Canonical Pairs | Astoraya`,
      description: 'Compare any two Vedic Zodiac signs using Graha Maitri friendship, Bhakoot (2/12, 5/9, 6/8) cancellations, Elemental chemistry, and 36-pt Nakshatra sub-matches.',
      priority: '0.92',
      sitemapCluster: 'compatibility',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Zodiac Compatibility', relPath: '/zodiac-compatibility/' }])],
    },
    React.createElement(ZodiacCompatibilityHubPage, { guides: ZODIAC_COMPATIBILITY_GUIDES }),
  );

  for (const zc of ZODIAC_COMPATIBILITY_GUIDES) {
    emit(
      {
        relPath: `/zodiac-compatibility/${zc.slug}/`,
        title: `${zc.signA.englishName} & ${zc.signB.englishName} Love Compatibility (${zc.loveScoreOutOf100}% Vedic Match) | Astoraya`,
        description: `${zc.signA.englishName} (${zc.signA.sanskritName}) & ${zc.signB.englishName} (${zc.signB.sanskritName}) Vedic compatibility: ${zc.axisProfile.pairLabel} Bhakoot (${zc.bhakootPoints}/7), Graha Maitri (${zc.maitriPoints}/5), and constituent Nakshatra Ashtakoota links.`,
        ogType: 'article',
        priority: '0.82',
        sitemapCluster: 'compatibility',
        lastmod: STATIC_CATALOG_LASTMOD,
        changefreq: 'monthly',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${zc.signA.englishName} and ${zc.signB.englishName} Vedic Love Compatibility`,
            description: zc.relationshipHeadline,
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
          },
          buildBreadcrumbs([
            { name: 'Home', relPath: '/' },
            { name: 'Zodiac Compatibility', relPath: '/zodiac-compatibility/' },
            { name: `${zc.signA.englishName} & ${zc.signB.englishName}`, relPath: `/zodiac-compatibility/${zc.slug}/` },
          ]),
          buildFaqSchema(zc.faqs),
        ],
      },
      React.createElement(ZodiacCompatibilityDetailPage, { guide: zc }),
    );
  }

  for (const mirror of ZODIAC_COMPATIBILITY_REVERSE_MIRRORS) {
    const mirrorOutDir = path.join(DIST_DIR, 'zodiac-compatibility', mirror.slug);
    fs.mkdirSync(mirrorOutDir, { recursive: true });
    const targetUrl = `${SITE_ORIGIN}/zodiac-compatibility/${mirror.canonicalSlug}/`;
    const bridgeHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${escapeAttr(targetUrl)}" />
    <meta http-equiv="refresh" content="0; url=${escapeAttr(targetUrl)}" />
    <title>${escapeAttr(`${mirror.titleA} & ${mirror.titleB} Love Compatibility | Astoraya`)}</title>
  </head>
  <body style="font-family:sans-serif;background:#0c0d14;color:#f3efe6;padding:32px">
    <p>Redirecting to canonical compatibility guide: <a style="color:#daaf62" href="${escapeAttr(targetUrl)}">${escapeAttr(mirror.titleA)} &amp; ${escapeAttr(mirror.titleB)} Compatibility</a>…</p>
  </body>
</html>`;
    fs.writeFileSync(path.join(mirrorOutDir, 'index.html'), bridgeHtml, 'utf8');
  }

  // 11. Ephemeris-Verified Historical Case Studies (Hub + 5 Icons)
  emit(
    {
      relPath: '/case-studies/',
      title: 'Famous Kundli Case Studies (Ephemeris-Verified Charts & Dashas) | Astoraya',
      description: 'Inspect deterministic D1 Rashi, D9 Navamsha, Yogas, and historical Vimshottari Dasha milestones across iconic historical birth charts.',
      priority: '0.86',
      sitemapCluster: 'editorial',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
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
        sitemapCluster: 'editorial',
        lastmod: STATIC_CATALOG_LASTMOD,
        changefreq: 'monthly',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: `${study.name} Vedic Birth Chart Case Study`,
            description: study.keyTakeaways[0],
            author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
            datePublished: STATIC_CATALOG_LASTMOD,
            dateModified: STATIC_CATALOG_LASTMOD,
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

  // 12. Brand Authority, Backlink Embeds, Methodology & Curated HTML Sitemap
  emit(
    {
      relPath: '/about/',
      title: 'About Astoraya — Editorial Standards, Ephemeris & Jyotish Ethics',
      description: 'How Astoraya delivers accurate Free Kundli, Kundli Matching, Daily Horoscopes, and verified AI Astrologer guidance with zero superstition or ad tracking.',
      priority: '0.78',
      sitemapCluster: 'tools',
      lastmod: today,
      changefreq: 'monthly',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About Astoraya',
          url: `${SITE_ORIGIN}/about/`,
        },
        buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'About Astoraya', relPath: '/about/' }]),
        buildFaqSchema(ABOUT_FAQS),
      ],
    },
    React.createElement(AboutPage),
  );

  emit(
    {
      relPath: '/embed/',
      title: 'Free Vedic Astrology Widgets & Embeddable Badges | Astoraya',
      description: 'Add free Swiss Ephemeris Janam Kundli, 36-pt Kundli Matching, and Daily Horoscope badges to your blog or wedding portal without API keys.',
      priority: '0.72',
      sitemapCluster: 'tools',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Embed Widgets', relPath: '/embed/' }])],
    },
    React.createElement(EmbedPage),
  );

  emit(
    {
      relPath: '/compare/',
      title: 'Astoraya vs Generic Chatbots & Legacy Kundli Sites (2026 Accuracy Audit)',
      description: 'Side-by-side comparison of Vedic astrology accuracy, Swiss Ephemeris precision, Dosha Bhanga cancellations, privacy, and zero-login calculators.',
      priority: '0.9',
      sitemapCluster: 'tools',
      lastmod: today,
      changefreq: 'weekly',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: 'Astoraya vs Generic AI Chatbots & Legacy Astrology Portals',
          description: 'Technical accuracy, Swiss Ephemeris math, cancellation audit, and ad privacy benchmark.',
          author: { '@type': 'Organization', name: 'Astoraya Jyotish Research Desk' },
          datePublished: today,
          dateModified: today,
          speakable: {
            '@type': 'SpeakableSpecification',
            cssSelector: ['h1', '.quick-answer-box'],
          },
        },
        buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Compare Platforms', relPath: '/compare/' }]),
        buildFaqSchema(COMPARE_FAQS),
      ],
    },
    React.createElement(ComparePage),
  );

  for (const [shortPath, destRel, label] of [
    ['kundli', '/tools/free-kundli/', 'Free Kundli Online – Generate Your Janam Kundli | Astoraya'],
    ['matching', '/tools/kundli-milan/', 'Free Kundli Matching Online – Marriage Compatibility'],
  ] as const) {
    const aliasDir = path.join(DIST_DIR, shortPath);
    fs.mkdirSync(aliasDir, { recursive: true });
    const targetUrl = `${SITE_ORIGIN}${destRel}`;
    fs.writeFileSync(
      path.join(aliasDir, 'index.html'),
      `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="robots" content="noindex, follow" /><link rel="canonical" href="${escapeAttr(targetUrl)}" /><meta http-equiv="refresh" content="0; url=${escapeAttr(targetUrl)}" /><title>${escapeAttr(label)}</title></head><body style="font-family:sans-serif;background:#0c0d14;color:#f3efe6;padding:32px"><p>Redirecting to <a style="color:#daaf62" href="${escapeAttr(targetUrl)}">${escapeAttr(label)}</a>…</p></body></html>`,
      'utf8',
    );
  }

  emit(
    {
      relPath: '/methodology/',
      title: 'Vedic Calculation Methodology & Swiss Ephemeris Standards | Astoraya',
      description: 'How Astoraya computes planetary longitudes, Lahiri Chitra Paksha ayanamsha, Shadbala, Ashtakavarga, and verified AI citations.',
      priority: '0.8',
      sitemapCluster: 'tools',
      lastmod: STATIC_CATALOG_LASTMOD,
      changefreq: 'monthly',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Methodology', relPath: '/methodology/' }])],
    },
    React.createElement(MethodologyPage),
  );

  emit(
    {
      relPath: '/sitemap/',
      title: 'Astoraya Complete HTML Sitemap & Vedic Guide Directory',
      description: 'Browse all 18 free Vedic astrology calculators, research articles, Zodiac compatibility pairs, historical chart case studies, Nakshatra references, and city Panchang hubs.',
      priority: '0.6',
      sitemapCluster: 'tools',
      lastmod: today,
      changefreq: 'weekly',
      jsonLd: [buildBreadcrumbs([{ name: 'Home', relPath: '/' }, { name: 'Sitemap', relPath: '/sitemap/' }])],
    },
    React.createElement(SitemapPage, {
      posts,
      cityPanchangs,
      caseStudies,
      totalPagesCount: totalPagesBuilt + 1,
    }),
  );

  // Copy shared root static files from apps/web/public
  for (const assetName of ['CNAME', 'astoraya-icon.svg', 'astoraya-icon.png', 'apple-touch-icon.png', 'favicon-32x32.png', 'privacy.html', 'terms.html', 'delete-account.html']) {
    const src = path.join(WEB_PUBLIC_DIR, assetName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST_DIR, assetName));
    }
  }

  // Emit AI Agent Discovery Files (llms.txt + llms-full.txt + .well-known/ai-facts.json + .md mirrors)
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
      zodiacCount: ZODIAC_SIGN_GUIDES.length,
    }),
    'utf8',
  );
  fs.writeFileSync(
    path.join(DIST_DIR, 'llms-full.txt'),
    buildLlmsFullTxt({ posts, cityPanchangs, horoscopeReport }),
    'utf8',
  );

  const wellKnownDir = path.join(DIST_DIR, '.well-known');
  fs.mkdirSync(wellKnownDir, { recursive: true });
  fs.writeFileSync(
    path.join(wellKnownDir, 'ai-facts.json'),
    buildAiFactsJson({
      posts,
      cityPanchangs,
      horoscopeReport,
      totalCanonicalPages: totalPagesBuilt,
    }),
    'utf8',
  );

  const markdownMirrors = buildMarkdownMirrors({ posts, horoscopeReport });
  for (const mf of markdownMirrors) {
    const outPath = path.join(DIST_DIR, mf.relPath.replace(/^\//, ''));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, mf.content, 'utf8');
  }

  // Emit human-readable XSLT stylesheet + 8 modular cluster XML sitemaps + root sitemapindex
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xsl'), buildSitemapXsl(SITE_ORIGIN), 'utf8');

  for (const cf of SITEMAP_CLUSTERS) {
    const { xml } = buildUrlSetXml(sitemapBuckets[cf.key]);
    fs.writeFileSync(path.join(DIST_DIR, cf.filename), xml, 'utf8');
  }

  const sitemapIndexXml = buildSitemapIndexXml(SITE_ORIGIN, sitemapBuckets, STATIC_CATALOG_LASTMOD);
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapIndexXml, 'utf8');

  // Emit robots.txt welcoming Google, Bing & ALL AI Search/Answer/Retrieval Bots
  const robotsTxt = `# Astoraya Robots & AI Crawler Policy
# Sitemap index: ${SITE_ORIGIN}/sitemap.xml
# HTML directory: ${SITE_ORIGIN}/sitemap/
# LLM context index: ${SITE_ORIGIN}/llms.txt
# Structured AI factsheet: ${SITE_ORIGIN}/.well-known/ai-facts.json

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

User-agent: Perplexity-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: GoogleOther
Allow: /

User-agent: Applebot
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Amazonbot
Allow: /

User-agent: DuckAssistBot
Allow: /

User-agent: Meta-ExternalAgent
Allow: /

User-agent: cohere-ai
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');

  console.log(
    `[SSG] Built ${totalPagesBuilt} crawlable HTML pages + /sitemap/ + sitemap.xsl + ${SITEMAP_CLUSTERS.length} cluster sitemaps into ${DIST_DIR}`,
  );
}

main().catch((err) => {
  console.error('[SSG] Build failed:', err);
  process.exit(1);
});
