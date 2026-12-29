import { loadReferenceCatalog } from '../src/references.js';

const { audit } = loadReferenceCatalog({
  catalogFile: 'packages/content/references/catalog.yaml',
  rulesDir: 'packages/content/rules',
}, 'packages/content/kb');
console.log(JSON.stringify(audit, null, 2));
if (audit.some((row) => row.state === 'stale')) process.exitCode = 1;
