import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';

const content = fileURLToPath(new URL('../../content/', import.meta.url));
const inventory = {};
for (const [directory, key] of [['rules', 'rules'], ['kb', 'items']]) {
  const root = path.join(content, directory);
  const files = fs.readdirSync(root).sort().filter((file) =>
    /\.ya?ml$/.test(file) && !(key === 'rules' && file.startsWith('sample_')));
  const seen = new Set();
  const labels = new Map();
  const entries = files.flatMap((file) => load(fs.readFileSync(path.join(root, file), 'utf8'))[key].map((item) => {
    const source = item.source?.trim() ?? '';
    const flags = [];
    if (seen.has(item.id)) flags.push('duplicate-id');
    if (!source) flags.push('missing-source');
    if (/\bBPHS\b.*charak|\s(?:&|\+)\s/i.test(source)) flags.push('possible-combined-source');
    if (source && !/\b(ch(?:apter)?|pp?|verse|section)\.?\s*\d*([IVXLCDM]+|\d+)\b/i.test(source)) flags.push('check-locator');
    seen.add(item.id);
    if (source) labels.set(source, (labels.get(source) ?? 0) + 1);
    return { id: item.id, file, source, editorialReview: item.reviewed === true || item.reviewed === 1, flags };
  }));
  const count = (flag) => entries.filter((e) => e.flags.includes(flag)).length;
  inventory[directory] = {
    files: files.length, ids: seen.size, reviewed: entries.filter((e) => e.editorialReview).length,
    missing: count('missing-source'), possibleCombined: count('possible-combined-source'),
    checkLocator: count('check-locator'), duplicates: count('duplicate-id'), distinctSources: labels.size,
    ...(process.argv.includes('--json') && { labels: Object.fromEntries(labels), entries }),
  };
}
console.log(JSON.stringify(inventory, null, 2));
