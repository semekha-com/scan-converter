// Shared helpers for the end-to-end tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

export const REPO = process.cwd(); // run from the repository root: npm test
export const OUT = join(REPO, 'tests/e2e/.out');
export const IN = join(OUT, 'in');
export const FILE_URL = 'file://' + join(REPO, 'index.html');
export const BROWSERS = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',');

// result collector: every check prints PASS/FAIL, the run fails if any check failed
export const results = [];
export const ok = (name, cond, detail = '') => {
  results.push([cond ? 'PASS' : 'FAIL', name, String(detail).slice(0, 400)]);
};

// tiny static server over the repo, so a page can run on an http origin like GitHub Pages
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.pdf': 'application/pdf', '.tif': 'image/tiff' };
export function serve() {
  const srv = createServer(async (req, res) => {
    try {
      const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
      const body = await readFile(join(REPO, p === '/' ? 'index.html' : p));
      res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() })));
}

// requests that leave the page's own origin (the app must make none)
export function watch(page, base) {
  const errs = [], ext = [];
  const own = base.replace(/index\.html(\?.*)?$/, '');
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => { const u = r.url(); if (!/^(file|data|blob|about):/.test(u) && !u.startsWith(own)) ext.push(u); });
  return { errs, ext };
}
