import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'js-yaml';
import { z } from 'zod';

const text = z.string().trim().min(1);
const id = text.regex(/^[a-z0-9_.-]+$/i);
const review = z.object({
  state: z.enum(['approved', 'withdrawn']),
  reviewer: text,
  date: z.string().date(),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  note: text,
}).strict();

export const ReferenceCatalogSchema = z.object({
  version: z.literal(1),
  works: z.array(z.object({ id, title: text, author: text, school: text,
    kind: z.enum(['classical', 'commentary']) }).strict()),
  editions: z.array(z.object({
    id, workId: id, edition: text, language: text, publisher: text.optional(),
    translator: text.optional(), year: z.number().int().optional(), access: text,
    permission: z.enum(['internal_only', 'paraphrase']),
  }).strict()),
  passages: z.array(z.object({ id, editionId: id, section: text, locator: text }).strict()),
  interpretations: z.array(z.object({
    id, paraphrase: text.max(360), conditions: text, exceptions: z.array(text),
  }).strict()),
  links: z.array(z.object({
    id, target: id, interpretationId: id, passageId: id.nullable(), workId: id,
    relationship: z.enum(['supports', 'qualifies', 'disagrees']),
    notes: text, reviews: z.array(review).default([]),
  }).strict()),
}).strict();

export type ReferenceCatalog = z.infer<typeof ReferenceCatalogSchema>;
export interface PublishedReference {
  id: string;
  target: string;
  revision: string;
  kind: 'classical' | 'commentary';
  title: string;
  author: string;
  school: string;
  edition: string;
  locator: string;
  paraphrase: string;
  conditions: string;
  exceptions: string[];
  relationship: 'supports' | 'qualifies' | 'disagrees';
}

export interface CatalogPaths { catalogFile: string; rulesDir: string }
export type Target = { id: string; reviewed?: boolean | number; [key: string]: unknown };

function index<T extends { id: string }>(items: T[]) {
  const result = new Map<string, T>();
  for (const item of items) {
    if (result.has(item.id)) throw new Error('Duplicate reference identifier: ' + item.id);
    result.set(item.id, item);
  }
  return (key: string) => {
    const value = result.get(key);
    if (!value) throw new Error('Missing reference target: ' + key);
    return value;
  };
}

/** Resolve links against the actual YAML, including conditions, exceptions and wording. */
export function compileReferences(input: unknown, targets: Target[]) {
  const catalog = ReferenceCatalogSchema.parse(input);
  const workById = index(catalog.works);
  const editionById = index(catalog.editions);
  const passageById = index(catalog.passages);
  const interpretationById = index(catalog.interpretations);
  const targetById = index(targets);
  index(catalog.links);
  for (const row of catalog.editions) workById(row.workId);
  for (const row of catalog.passages) editionById(row.editionId);

  const published: PublishedReference[] = [];
  const audit = catalog.links.map(({ reviews, notes, ...link }) => {
    const target = targetById(link.target);
    const work = workById(link.workId);
    const passage = link.passageId ? passageById(link.passageId) : undefined;
    const edition = passage && editionById(passage.editionId);
    if (edition && edition.workId !== work.id) throw new Error('Wrong work for ' + link.id);
    const interpretation = interpretationById(link.interpretationId);
    const revision = crypto.createHash('sha256')
      .update(JSON.stringify({ work, edition, passage, interpretation, link, target })).digest('hex');
    const last = reviews.at(-1);
    const state = !last ? 'pending' : last.state === 'withdrawn' ? 'withdrawn'
      : last.revision !== revision ? 'stale' : 'approved';
    if (state === 'approved') {
      if (!edition || !passage || edition.permission !== 'paraphrase' ||
          (target.reviewed !== true && target.reviewed !== 1)) {
        throw new Error('Incomplete or restricted approval: ' + link.id);
      }
      // Explicit allowlist. Access paths, scans, review history and private notes stay on the server.
      published.push({
        id: link.id, target: link.target, revision, title: work.title, author: work.author,
        kind: work.kind, school: work.school,
        edition: [edition.edition, edition.language, edition.translator, edition.publisher, edition.year].filter(Boolean).join(', '),
        locator: passage.section + ' · ' + passage.locator,
        relationship: link.relationship, paraphrase: interpretation.paraphrase,
        conditions: interpretation.conditions, exceptions: interpretation.exceptions,
      });
    }
    return { id: link.id, target: link.target, state, revision };
  });
  return { published, audit };
}

export function loadReferenceCatalog(paths: CatalogPaths, kbDir: string) {
  const targets: Target[] = [];
  for (const [dir, kind] of [[paths.rulesDir, 'rules'], [kbDir, 'items']] as const) {
    for (const file of fs.readdirSync(dir).sort()) {
      if (!/\.ya?ml$/.test(file) || (kind === 'rules' && file.startsWith('sample_'))) continue;
      const data = load(fs.readFileSync(path.join(dir, file), 'utf8')) as Record<string, Target[]>;
      for (const row of data[kind]) {
        targets.push({ ...row, id: kind === 'rules' ? 'finding.' + row.id : row.id });
      }
    }
  }
  return compileReferences(load(fs.readFileSync(paths.catalogFile, 'utf8')), targets);
}
