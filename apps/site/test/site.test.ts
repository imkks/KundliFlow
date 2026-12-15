import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBlogPosts, markdownToHtml } from '../src/lib/markdown.js';
import { NAKSHATRA_GUIDES, YOGA_GUIDES } from '../src/data/jyotishCatalog.js';
import {
  buildFeaturedCityPanchangs,
  loadLordInHouseGuides,
  loadPlanetInHouseGuides,
} from '../src/data/programmaticCatalog.js';
import { buildLlmsFullTxt, buildLlmsTxt } from '../src/ssg/llms.js';
import { TOOL_PAGES } from '../src/pages/ToolPage.tsx';
import { DASHA_PAIR_GUIDES } from '../src/data/dashaCatalog.js';
import { NAKSHATRA_MATCH_GUIDES } from '../src/data/compatibilityCatalog.js';
import { buildCaseStudies } from '../src/data/caseStudies.js';
import { buildAppHref } from '../src/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '../..');
const BLOG_DIR = path.resolve(SITE_ROOT, 'content/blog');

describe('Astoraya Top-1% SEO, Programmatic Matrices & AI Citation Artifacts', () => {
  it('loads and validates all 11 pillar blog posts (including 2027 Rashifal)', () => {
    const posts = loadBlogPosts(BLOG_DIR);
    expect(posts.length).toBeGreaterThanOrEqual(11);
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
    }

    const llmsTxt = buildLlmsTxt({
      posts,
      cityPanchangs,
      planetsCount: 108,
      lordsCount: 144,
      dashasCount: DASHA_PAIR_GUIDES.length,
      compatibilityCount: NAKSHATRA_MATCH_GUIDES.length,
      caseStudiesCount: 5,
    });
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

  it('builds all 81 Vimshottari Mahadasha-Antardasha guides with exact math & 12-Lagna tables', () => {
    expect(DASHA_PAIR_GUIDES).toHaveLength(81);
    const venusVenus = DASHA_PAIR_GUIDES.find((g) => g.slug === 'venus-mahadasha-venus-antardasha');
    expect(venusVenus?.exactDurationText).toBe('3 years 4 months');
    const satMerc = DASHA_PAIR_GUIDES.find((g) => g.slug === 'saturn-mahadasha-mercury-antardasha');
    expect(satMerc?.exactDurationText).toBe('2 years 8 months 9 days');
    for (const g of DASHA_PAIR_GUIDES) {
      expect(g.lagnaNotes).toHaveLength(12);
      expect(g.faqs).toHaveLength(3);
      expect(g.diagnosticChecklist.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('pre-computes all 729 Nakshatra Compatibility pairs with cusp-Rashi variations', () => {
    expect(NAKSHATRA_MATCH_GUIDES).toHaveLength(729);
    for (const m of NAKSHATRA_MATCH_GUIDES) {
      expect(m.primaryResult.totalPoints).toBeGreaterThanOrEqual(0);
      expect(m.primaryResult.totalPoints).toBeLessThanOrEqual(36);
      expect(m.primaryResult.kootas).toHaveLength(8);
      expect(m.faqs).toHaveLength(3);
    }
    const krittikaRohini = NAKSHATRA_MATCH_GUIDES.find((m) => m.slug === 'krittika-and-rohini');
    expect(krittikaRohini?.alternateVariants.length).toBeGreaterThanOrEqual(1);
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

  it('exposes complete 27 Nakshatra guides with FAQs, Yoga FAQs, 8 interactive tools, and AI handoff URLs', () => {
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
    expect(TOOL_PAGES).toHaveLength(8);
    expect(buildAppHref({ tab: 'ask', handoff: true, prompt: 'Check my D9' })).toBe(
      '/app/?tab=ask&handoff=1&prompt=Check+my+D9',
    );
  });
});
