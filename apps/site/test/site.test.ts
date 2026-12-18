import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeChoghadiya } from '@astro/engine';
import { loadBlogPosts, markdownToHtml } from '../src/lib/markdown.js';
import { NAKSHATRA_GUIDES, YOGA_GUIDES } from '../src/data/jyotishCatalog.js';
import {
  buildFeaturedCityPanchangs,
  loadLordInHouseGuides,
  loadPlanetInHouseGuides,
} from '../src/data/programmaticCatalog.js';
import { buildLlmsFullTxt, buildLlmsTxt } from '../src/ssg/llms.js';
import {
  buildSitemapIndexXml,
  buildSitemapXsl,
  buildUrlSetXml,
  normalizeLastMod,
  SITEMAP_CLUSTERS,
  STATIC_CATALOG_LASTMOD,
  type SitemapCluster,
  type SitemapEntry,
} from '../src/ssg/sitemap.js';
import { TOOL_PAGES } from '../src/pages/ToolPage.tsx';
import { DASHA_PAIR_GUIDES, MAHADASHA_PILLAR_GUIDES } from '../src/data/dashaCatalog.js';
import {
  NAKSHATRA_MATCH_GUIDES,
  NAKSHATRA_MATCH_MATRIX,
  NAKSHATRA_REVERSE_MIRRORS,
} from '../src/data/compatibilityCatalog.js';
import { buildCaseStudies } from '../src/data/caseStudies.js';
import { ZODIAC_SIGN_GUIDES } from '../src/data/zodiacCatalog.js';
import { HOME_FAQS } from '../src/pages/HomePage.tsx';
import { AI_ASTROLOGY_FAQS } from '../src/pages/AiAstrologyPage.tsx';
import {
  ZODIAC_COMPATIBILITY_GUIDES,
  ZODIAC_COMPATIBILITY_REVERSE_MIRRORS,
  ZODIAC_COMPATIBILITY_LOOKUP,
} from '../src/data/zodiacCompatibilityCatalog.js';
import { calculateVedicNumerology } from '../src/lib/numerology.js';
import { buildDailyHoroscopeReport } from '../src/data/horoscopeCatalog.js';
import { HOROSCOPE_HUB_FAQS } from '../src/pages/HoroscopePages.tsx';
import { ABOUT_FAQS } from '../src/pages/AuthorityPages.tsx';
import { COMPARE_FAQS } from '../src/pages/ComparePage.tsx';
import { buildAiFactsJson, buildMarkdownMirrors } from '../src/ssg/aiFacts.js';
import { buildAppHref } from '../src/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '../..');
const BLOG_DIR = path.resolve(SITE_ROOT, 'content/blog');

describe('Astoraya Top-1% SEO, Programmatic Matrices & AI Citation Artifacts', () => {
  it('loads and validates all 19 pillar blog posts (including Daily Rashifal, Comparison Audit, Sade Sati, Numerology, Big 3 & 7th House)', () => {
    const posts = loadBlogPosts(BLOG_DIR);
    expect(posts.length).toBeGreaterThanOrEqual(19);
    const slugs = new Set<string>();
    for (const p of posts) {
      expect(p.frontmatter.title.length).toBeGreaterThan(15);
      expect(p.frontmatter.quickAnswer.length).toBeGreaterThan(40);
      expect(p.frontmatter.faqs.length).toBeGreaterThanOrEqual(1);
      expect(p.bodyHtml).toContain('<h2>');
      expect(slugs.has(p.frontmatter.slug)).toBe(false);
      slugs.add(p.frontmatter.slug);
    }
    expect(slugs.has('2027-yearly-rashifal-saturn-jupiter-transit-by-moon-sign')).toBe(true);
    expect(slugs.has('vedic-astrology-kundli-and-sidereal-zodiac-guide')).toBe(true);
    expect(slugs.has('sade-sati-2026-2027-dates-aquarius-pisces-aries-dhaiya')).toBe(true);
    expect(slugs.has('moolank-bhagyank-numerology-2027-personal-year-guide')).toBe(true);
    expect(slugs.has('vedic-big-3-vs-western-sun-moon-rising-signs')).toBe(true);
    expect(slugs.has('7th-house-spouse-prediction-harsh-truths-vs-navamsha-d9')).toBe(true);
    expect(slugs.has('hanuman-chalisa-saturn-rahu-remedies-40-day-discipline')).toBe(true);
    expect(slugs.has('aaj-ka-rashifal-daily-horoscope-2026-moon-transit-guide')).toBe(true);
    expect(slugs.has('best-free-kundli-and-ai-astrology-app-comparison-2026')).toBe(true);
  });

  it('renders Markdown tables, blockquotes, and embedded widgets cleanly', () => {
    const html = markdownToHtml(
      [
        '## Heading',
        '',
        '<div data-widget="mangal-dosha"></div>',
        '',
        '| A | B |',
        '| :--- | :--- |',
        '| 1 | 2 |',
        '',
        '> Note here.',
      ].join('\n'),
    );
    expect(html).toContain('<h2>Heading</h2>');
    expect(html).toContain('<div data-widget="mangal-dosha"></div>');
    expect(html).toContain('<table><thead><tr><th>A</th><th>B</th></tr></thead>');
    expect(html).toContain('<blockquote><p>Note here.</p></blockquote>');
  });

  it('builds enriched human narratives for all 108 Planet-in-House and 144 House-Lord guides', () => {
    const planets = loadPlanetInHouseGuides(REPO_ROOT);
    expect(planets).toHaveLength(108);
    for (const p of planets) {
      expect(p.lagnaMatrix).toHaveLength(12);
      expect(p.faqs).toHaveLength(3);
      expect(p.statement.length).toBeGreaterThan(20);
      expect(p.lifeExpression.careerAndMoney.length).toBeGreaterThan(30);
      expect(p.misconception.reality.length).toBeGreaterThan(30);
      expect(p.groundingPractice.length).toBeGreaterThan(20);
    }

    const lords = loadLordInHouseGuides(REPO_ROOT);
    expect(lords).toHaveLength(144);
    for (const l of lords) {
      expect(l.lagnaMatrix).toHaveLength(12);
      expect(l.faqs).toHaveLength(3);
      expect(l.statement.length).toBeGreaterThan(20);
      expect(l.editorialSummary.length).toBeGreaterThan(60);
      expect(l.timingAndD9Guidance.length).toBeGreaterThan(40);
    }
  });

  it('pre-computes 30 City Daily Panchang snapshots and builds llms.txt + llms-full.txt', async () => {
    const posts = loadBlogPosts(BLOG_DIR);
    const cityPanchangs = await buildFeaturedCityPanchangs();
    expect(cityPanchangs).toHaveLength(30);
    for (const c of cityPanchangs) {
      expect(c.sunriseTime).toMatch(/^\d{2}:\d{2}:\d{2}$/);
      expect(c.rahuKaal).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);
      expect(c.abhijitMuhurta).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);
      expect(c.dayChoghadiya).toHaveLength(8);
    }

    const chogSun = computeChoghadiya(0, '2026-12-20T06:50:00+05:30', '2026-12-20T17:30:00+05:30', '2026-12-21T06:51:00+05:30');
    expect(chogSun.day).toHaveLength(8);
    expect(chogSun.night).toHaveLength(8);
    expect(chogSun.day[0]?.name).toBe('Udveg');
    expect(chogSun.night[0]?.name).toBe('Shubh');

    const llmsTxt = buildLlmsTxt({
      posts,
      cityPanchangs,
      planetsCount: 108,
      lordsCount: 144,
      dashasCount: DASHA_PAIR_GUIDES.length,
      compatibilityCount: NAKSHATRA_MATCH_GUIDES.length,
      caseStudiesCount: 5,
      zodiacCount: ZODIAC_SIGN_GUIDES.length,
    });
    expect(llmsTxt).toContain('https://astoraya.com/horoscope/');
    expect(llmsTxt).toContain('https://astoraya.com/about/');
    expect(llmsTxt).toContain('https://astoraya.com/zodiac-compatibility/');
    expect(llmsTxt).toContain('https://astoraya.com/ai-astrology/');
    expect(llmsTxt).toContain('https://astoraya.com/zodiac-signs/');
    expect(llmsTxt).toContain('https://astoraya.com/tools/free-kundli/');
    expect(llmsTxt).toContain('https://astoraya.com/dasha/');
    expect(llmsTxt).toContain('https://astoraya.com/kundli-matching/');
    expect(llmsTxt).toContain('https://astoraya.com/case-studies/');
    expect(llmsTxt).toContain('https://astoraya.com/llms-full.txt');

    const llmsFull = buildLlmsFullTxt({ posts, cityPanchangs });
    expect(llmsFull).toContain('Chatur-Naadi Exemption');
    expect(llmsFull).toContain('Ashwini');
    expect(llmsFull).toContain('Revati');
  });

  it('builds 9 Mahadasha pillars & 81 Antardasha guides with exact Pratyantars & 12-Lagna tables', () => {
    expect(MAHADASHA_PILLAR_GUIDES).toHaveLength(9);
    for (const p of MAHADASHA_PILLAR_GUIDES) {
      expect(p.subPeriods).toHaveLength(9);
      expect(p.faqs.length).toBeGreaterThanOrEqual(2);
    }

    expect(DASHA_PAIR_GUIDES).toHaveLength(81);
    const venusVenus = DASHA_PAIR_GUIDES.find((g) => g.slug === 'venus-mahadasha-venus-antardasha');
    expect(venusVenus?.exactDurationText).toBe('3 years 4 months');
    const satMerc = DASHA_PAIR_GUIDES.find((g) => g.slug === 'saturn-mahadasha-mercury-antardasha');
    expect(satMerc?.exactDurationText).toBe('2 years 8 months 9 days');
    const ketuVen = DASHA_PAIR_GUIDES.find((g) => g.slug === 'ketu-mahadasha-venus-antardasha');
    expect(ketuVen?.pratyantardashas[0]?.daysApprox).toBe(70); // Ketu-Venus-Venus = 7*20*20/40 = 70d
    for (const g of DASHA_PAIR_GUIDES) {
      expect(g.lagnaNotes).toHaveLength(12);
      expect(g.pratyantardashas).toHaveLength(9);
      expect(g.axisGuides).toHaveLength(5);
      expect(g.siblingAntardashas).toHaveLength(9);
      expect(g.faqs).toHaveLength(3);
      expect(g.diagnosticChecklist.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('consolidates 729 compatibility combinations into 378 canonical pairs + 351 reverse canonical bridges', () => {
    expect(NAKSHATRA_MATCH_GUIDES).toHaveLength(378);
    expect(NAKSHATRA_REVERSE_MIRRORS).toHaveLength(351);
    expect(NAKSHATRA_MATCH_MATRIX.size).toBe(729);
    for (const m of NAKSHATRA_MATCH_GUIDES) {
      expect(m.isCanonical).toBe(true);
      expect(m.primaryResult.totalPoints).toBeGreaterThanOrEqual(0);
      expect(m.primaryResult.totalPoints).toBeLessThanOrEqual(36);
      expect(m.reverseResult.kootas).toHaveLength(8);
      expect(m.taraAtoB.name).toBeTruthy();
      expect(m.taraBtoA.name).toBeTruthy();
      expect(m.faqs).toHaveLength(4);
    }
    const krittikaRohini = NAKSHATRA_MATCH_GUIDES.find((m) => m.slug === 'krittika-and-rohini');
    expect(krittikaRohini?.alternateVariants.length).toBeGreaterThanOrEqual(1);
    const revatiMirror = NAKSHATRA_REVERSE_MIRRORS.find((m) => m.slug === 'revati-and-ashwini');
    expect(revatiMirror?.canonicalSlug).toBe('ashwini-and-revati');
  });

  it('computes 5 real ephemeris Historical Case Studies with D1, D9 & Dashas', async () => {
    const studies = await buildCaseStudies();
    expect(studies).toHaveLength(5);
    for (const s of studies) {
      expect(Object.keys(s.natal.grahas).length).toBeGreaterThanOrEqual(9);
      expect(Object.keys(s.d9Grahas).length).toBeGreaterThanOrEqual(9);
      expect(s.milestones).toHaveLength(3);
      expect(s.mahadashas.length).toBe(9);
    }
  });

  it('exposes complete 27 Nakshatra guides with FAQs, Yoga FAQs, 17 interactive tools, and AI handoff URLs', () => {
    expect(NAKSHATRA_GUIDES).toHaveLength(27);
    for (const nak of NAKSHATRA_GUIDES) {
      expect(nak.padas).toHaveLength(4);
      expect(nak.navamshaPadas).toHaveLength(4);
      expect(nak.faqs).toHaveLength(3);
      expect(nak.mythologyStory.length).toBeGreaterThan(40);
    }
    expect(YOGA_GUIDES.length).toBeGreaterThanOrEqual(8);
    for (const y of YOGA_GUIDES) {
      expect(y.faqs.length).toBeGreaterThanOrEqual(1);
      expect(y.howItManifests.length).toBeGreaterThan(40);
    }
    expect(TOOL_PAGES).toHaveLength(18);
    const slugs = new Set(TOOL_PAGES.map((t) => t.slug));
    for (const reqSlug of ['choghadiya', 'rahu-kaal', 'kaal-sarp-dosha', 'moon-sign-calculator', 'navamsha-chart', 'yoga-calculator', 'ashtakavarga-calculator', 'jaimini-karakas', 'kp-astrology-calculator', 'numerology-calculator']) {
      expect(slugs.has(reqSlug)).toBe(true);
    }
    expect(buildAppHref({ tab: 'ask', handoff: true, prompt: 'Check my D9' })).toBe(
      '/app/?tab=ask&handoff=1&prompt=Check+my+D9',
    );
  });

  it('builds deduplicated, XSLT-styled cluster XML sitemaps and accurate sitemapindex', () => {
    expect(SITEMAP_CLUSTERS).toHaveLength(8);
    expect(normalizeLastMod('2026-11-20', STATIC_CATALOG_LASTMOD)).toBe('2026-11-20');
    expect(normalizeLastMod('invalid', STATIC_CATALOG_LASTMOD)).toBe(STATIC_CATALOG_LASTMOD);

    const { xml, entries } = buildUrlSetXml([
      { url: 'https://astoraya.com/tools/rahu-kaal/', lastmod: '2026-12-15', changefreq: 'daily', priority: '0.95' },
      { url: 'https://astoraya.com/', lastmod: '2026-12-15', changefreq: 'daily', priority: '1.0' },
      { url: 'https://astoraya.com/', lastmod: '2026-12-15', changefreq: 'daily', priority: '1.0' },
    ]);
    expect(entries).toHaveLength(2);
    expect(entries[0]?.url).toBe('https://astoraya.com/');
    expect(xml).toContain('<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>');
    expect(xml).toContain('<changefreq>daily</changefreq>');

    const buckets = Object.fromEntries(SITEMAP_CLUSTERS.map((c) => [c.key, [] as SitemapEntry[]])) as Record<
      SitemapCluster,
      SitemapEntry[]
    >;
    buckets.tools = entries;
    buckets.editorial = [
      { url: 'https://astoraya.com/blog/', lastmod: '2026-12-10', changefreq: 'weekly', priority: '0.9' },
    ];
    const indexXml = buildSitemapIndexXml('https://astoraya.com', buckets, STATIC_CATALOG_LASTMOD);
    expect(indexXml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(indexXml).toContain('https://astoraya.com/sitemap-tools.xml');
    expect(indexXml).toContain('https://astoraya.com/sitemap-editorial.xml');
    expect(indexXml).not.toContain('sitemap-planets.xml'); // empty buckets omitted cleanly

    const xsl = buildSitemapXsl('https://astoraya.com');
    expect(xsl).toContain('<xsl:stylesheet');
    expect(xsl).toContain('Astoraya SEO Sitemap Index');
  });

  it('validates all 12 Vedic Zodiac Sign guides plus Home & AI Astrology FAQ schemas', () => {
    expect(ZODIAC_SIGN_GUIDES).toHaveLength(12);
    for (const sign of ZODIAC_SIGN_GUIDES) {
      expect(sign.constituentNakshatras).toHaveLength(3);
      expect(sign.faqs).toHaveLength(4);
      expect(sign.luckyProfile.ghatakDay).toBeTruthy();
      expect(sign.luckyProfile.ghatakNakshatra).toBeTruthy();
    }
    expect(HOME_FAQS).toHaveLength(4);
    expect(AI_ASTROLOGY_FAQS).toHaveLength(4);
  });

  it('computes Vedic Numerology (Moolank, Bhagyank, 2027 Year, Chaldean) and 78 canonical Zodiac Love pairs', () => {
    const num = calculateVedicNumerology('1998-09-07', 'Aarav');
    expect(num.moolank).toBe(7);
    expect(num.bhagyank).toBe(7);
    expect(num.personalYear2027).toBe(9);
    expect(num.universalYear2027).toEqual({ compound: 11, single: 2 });
    expect(num.chaldeanName.compoundTotal).toBe(11);
    expect(num.chaldeanName.singleDigit).toBe(2);

    expect(ZODIAC_COMPATIBILITY_GUIDES).toHaveLength(78);
    expect(ZODIAC_COMPATIBILITY_REVERSE_MIRRORS).toHaveLength(66);
    expect(ZODIAC_COMPATIBILITY_LOOKUP.size).toBe(144);

    const ariesLeo = ZODIAC_COMPATIBILITY_LOOKUP.get('leo::aries');
    expect(ariesLeo?.canonicalSlug).toBe('aries-and-leo');
    expect(ariesLeo?.guide.subNakshatraSamples).toHaveLength(9);
    expect(ariesLeo?.guide.faqs).toHaveLength(3);
  });

  it('builds astronomical Daily Horoscope 2026 for all 12 Rashis plus exact core SEO titles', async () => {
    const freeKundliTool = TOOL_PAGES.find((t) => t.slug === 'free-kundli');
    const matchingTool = TOOL_PAGES.find((t) => t.slug === 'kundli-milan');
    expect(freeKundliTool?.title).toBe('Free Kundli Online – Generate Your Janam Kundli | Astoraya');
    expect(matchingTool?.title).toBe('Free Kundli Matching Online – Marriage Compatibility');

    const report = await buildDailyHoroscopeReport('2026-12-18');
    expect(report.dateStr).toBe('2026-12-18');
    expect(report.signs).toHaveLength(12);
    for (const s of report.signs) {
      expect(s.moonTransitHouse).toBeGreaterThanOrEqual(1);
      expect(s.moonTransitHouse).toBeLessThanOrEqual(12);
      expect(s.hinglishName).toContain('Rashi');
      expect(s.faqs).toHaveLength(3);
    }
    expect(HOROSCOPE_HUB_FAQS).toHaveLength(3);
    expect(ABOUT_FAQS).toHaveLength(3);
    expect(COMPARE_FAQS).toHaveLength(3);
  });

  it('builds machine-readable AEO discovery artifacts (ai-facts.json, .md mirrors, expanded llms-full.txt)', async () => {
    const posts = loadBlogPosts(BLOG_DIR);
    const cityPanchangs = await buildFeaturedCityPanchangs();
    const horoscopeReport = await buildDailyHoroscopeReport('2026-12-18');

    const rawJson = buildAiFactsJson({
      posts,
      cityPanchangs,
      horoscopeReport,
      totalCanonicalPages: 949,
    });
    const parsed = JSON.parse(rawJson);
    expect(parsed.entity.name).toBe('Astoraya');
    expect(parsed.entity.privacyModel.freeToolsLoginRequired).toBe(false);
    expect(parsed.entity.privacyModel.thirdPartyAdTrackers).toBe(0);
    expect(parsed.entity.privacyModel.clientWasmBytes).toBe(0);
    expect(parsed.calculators).toHaveLength(18);
    expect(parsed.zodiacSignsSidereal).toHaveLength(12);
    expect(parsed.majorTransits2026to2028).toHaveLength(3);

    const mirrors = buildMarkdownMirrors({ posts, horoscopeReport });
    const paths = new Set(mirrors.map((m) => m.relPath));
    expect(paths.has('/index.md')).toBe(true);
    expect(paths.has('/ai-astrology/index.md')).toBe(true);
    expect(paths.has('/horoscope/index.md')).toBe(true);
    expect(paths.has('/blog/best-free-kundli-and-ai-astrology-app-comparison-2026/index.md')).toBe(true);

    const llmsFull = buildLlmsFullTxt({ posts, cityPanchangs, horoscopeReport });
    expect(llmsFull).toContain('Ad-Heavy Legacy Portals');
    expect(llmsFull).toContain('Universal Year 11/2');
    expect(llmsFull).toContain('Live Astronomical Reference (2026-12-18)');
  });

  it('filters draft and future-scheduled blog posts cleanly when asOfDate is provided', () => {
    const publishedToday = loadBlogPosts(BLOG_DIR, { asOfDate: '2026-12-18' });
    expect(publishedToday.length).toBeGreaterThanOrEqual(19);
    const earlierSlice = loadBlogPosts(BLOG_DIR, { asOfDate: '2026-12-14' });
    expect(earlierSlice.length).toBeGreaterThan(0);
    expect(earlierSlice.length).toBeLessThan(publishedToday.length);
    const allIncludingDrafts = loadBlogPosts(BLOG_DIR, { includeDrafts: true, asOfDate: '2026-12-14' });
    expect(allIncludingDrafts.length).toBeGreaterThanOrEqual(19);
  });
});
