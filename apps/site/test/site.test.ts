import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBlogPosts, markdownToHtml } from '../src/lib/markdown.js';
import { NAKSHATRA_GUIDES, YOGA_GUIDES } from '../src/data/jyotishCatalog.js';
import { TOOL_PAGES } from '../src/pages/ToolPage.js';
import { buildAppHref } from '../src/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BLOG_DIR = path.resolve(__dirname, '../content/blog');

describe('Astoraya SEO Site Content, Guides & App Handoff', () => {
  it('loads and validates all pillar blog posts cleanly', () => {
    const posts = loadBlogPosts(BLOG_DIR);
    expect(posts.length).toBeGreaterThanOrEqual(5);
    const slugs = new Set<string>();
    for (const p of posts) {
      expect(p.frontmatter.title.length).toBeGreaterThan(15);
      expect(p.frontmatter.quickAnswer.length).toBeGreaterThan(40);
      expect(p.frontmatter.faqs.length).toBeGreaterThanOrEqual(1);
      expect(p.bodyHtml).toContain('<h2>');
      expect(slugs.has(p.frontmatter.slug)).toBe(false);
      slugs.add(p.frontmatter.slug);
    }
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

  it('exposes complete 27 Nakshatra guides, Yoga guides, and 5 core tools', () => {
    expect(NAKSHATRA_GUIDES).toHaveLength(27);
    for (const nak of NAKSHATRA_GUIDES) {
      expect(nak.padas).toHaveLength(4);
      expect(nak.navamshaPadas).toHaveLength(4);
    }
    expect(YOGA_GUIDES.length).toBeGreaterThanOrEqual(8);
    expect(TOOL_PAGES).toHaveLength(5);
  });

  it('constructs AI Kundli handoff URLs pointing to /app/?tab=ask', () => {
    const url = buildAppHref({ tab: 'ask', handoff: true, prompt: 'Check my D9' });
    expect(url).toBe('/app/?tab=ask&handoff=1&prompt=Check+my+D9');
  });
});
