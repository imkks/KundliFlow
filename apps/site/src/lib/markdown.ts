import fs from 'node:fs';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';
import { z } from 'zod';

const FaqSchema = z.object({
  question: z.string(),
  answer: z.string(),
});

export const BlogFrontmatterSchema = z.object({
  title: z.string(),
  description: z.string(),
  slug: z.string(),
  publishedAt: z.string(),
  updatedAt: z.string().optional(),
  draft: z.boolean().default(false),
  author: z.string().default('Astoraya Jyotish Research Desk'),
  reviewer: z.string().default('Classical Parashara & K.N. Rao Editorial Review'),
  category: z.string().default('Vedic Fundamentals'),
  readingMinutes: z.number().default(6),
  tags: z.array(z.string()).default([]),
  quickAnswer: z.string(),
  ctaToolHref: z.string().default('/tools/free-kundli/'),
  ctaToolLabel: z.string().default('Try Free Kundli Calculator'),
  ctaAiPrompt: z.string().optional(),
  faqs: z.array(FaqSchema).default([]),
});

export type BlogFrontmatter = z.infer<typeof BlogFrontmatterSchema>;

export interface ParsedBlogPost {
  frontmatter: BlogFrontmatter;
  bodyHtml: string;
  rawMarkdown: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInline(text: string): string {
  let out = escapeHtml(text);
  // Links [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    const safeHref = String(href).trim();
    const isExternal = /^https?:\/\//i.test(safeHref);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(safeHref)}"${attrs}>${label}</a>`;
  });
  // Inline code `code`
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Bold **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  return out;
}

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Raw HTML directives like widget containers passed cleanly
    if (/^<div\s+data-widget=/.test(trimmed)) {
      html.push(trimmed);
      i++;
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{2,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1]!.length;
      html.push(`<h${level}>${formatInline(hMatch[2]!)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquotes
    if (trimmed.startsWith('> ')) {
      const bqLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('> ')) {
        bqLines.push(lines[i]!.trim().slice(2));
        i++;
      }
      html.push(`<blockquote><p>${formatInline(bqLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Tables
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1]!.trim())) {
      const headers = trimmed
        .slice(1, -1)
        .split('|')
        .map((s) => s.trim());
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('|')) {
        const rowCells = lines[i]!
          .trim()
          .slice(1, -1)
          .split('|')
          .map((s) => s.trim());
        rows.push(rowCells);
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${formatInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      html.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!.trim())) {
        items.push(`<li>${formatInline(lines[i]!.trim().replace(/^[-*]\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!.trim())) {
        items.push(`<li>${formatInline(lines[i]!.trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== '' &&
      !/^(#{2,3}\s+|>\s+|\||[-*]\s+|\d+\.\s+|<div\s+data-widget=)/.test(lines[i]!.trim())
    ) {
      pLines.push(lines[i]!.trim());
      i++;
    }
    html.push(`<p>${formatInline(pLines.join(' '))}</p>`);
  }

  return html.join('\n');
}

export interface LoadBlogPostsOptions {
  includeDrafts?: boolean;
  asOfDate?: string; // YYYY-MM-DD: filters out posts with publishedAt > asOfDate unless includeDrafts is true
}

export function loadBlogPosts(blogDir: string, options: LoadBlogPostsOptions = {}): ParsedBlogPost[] {
  if (!fs.existsSync(blogDir)) return [];
  const { includeDrafts = false, asOfDate } = options;
  const files = fs
    .readdirSync(blogDir)
    .filter((f) => f.endsWith('.md'))
    .sort();

  const posts: ParsedBlogPost[] = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(blogDir, file), 'utf8');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!match) {
      throw new Error(`Blog file ${file} is missing YAML frontmatter`);
    }
    const fm = BlogFrontmatterSchema.parse(parseYaml(match[1]!));
    if (!includeDrafts) {
      if (fm.draft) continue;
      if (asOfDate && fm.publishedAt > asOfDate) continue;
    }
    posts.push({
      frontmatter: fm,
      bodyHtml: markdownToHtml(match[2]!),
      rawMarkdown: match[2]!.trim(),
    });
  }

  return posts.sort((a, b) => b.frontmatter.publishedAt.localeCompare(a.frontmatter.publishedAt));
}
