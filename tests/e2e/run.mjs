// Runs all end-to-end tests against the built index.html:  npm run build && npm test
// Needs the Playwright browsers (npx playwright install chromium firefox webkit),
// or run inside the mcr.microsoft.com/playwright image (see README).
// BROWSERS=chromium npm test  — limit browsers;  BASE=https://…/  — test a deployed copy.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, results } from './common.mjs';
import { generate } from './gen.mjs';

mkdirSync(join(OUT, 'shots'), { recursive: true });
await generate();
for (const name of ['basic', 'i18n', 'interface', 'ai', 'items', 'rows', 'searchable', 'journal', 'folder', 'scans', 'pages', 'sheets', 'packs']) {
  if (process.env.BASE && ['items', 'rows', 'searchable', 'journal', 'folder', 'scans', 'pages', 'sheets', 'packs'].includes(name)) continue; // need their own local server
  console.log('— ' + name);
  const n = results.length;
  try { await (await import('./' + name + '.mjs')).run(); }
  catch (e) { results.push(['FAIL', name + ': crashed', e.message.split('\n')[0]]); }
  for (const r of results.slice(n)) console.log(r.filter(Boolean).join('  '));
}
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed} passed, ${failed} failed. Screenshots: tests/e2e/.out/shots`);
process.exit(failed ? 1 : 0);
