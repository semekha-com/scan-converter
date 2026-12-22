// Whole-folder mode with direct writing (File System Access API, as in Chrome/Edge) and auto-repeat.
// The folder picker is replaced by a folder in the origin-private file system: a real
// FileSystemDirectoryHandle, so the app's own reading and writing code runs unchanged.
// Long timers (auto-repeat, 5 min) are shortened 600×, so 5 minutes take 0.5 s.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib/dist/pdf-lib.esm.js';
import { IN, BROWSERS, ok, serve, watch } from './common.mjs';

export const INIT = () => {
  const st = window.setTimeout;
  window.setTimeout = (f, d, ...a) => st(f, d >= 60000 ? d / 600 : d, ...a);
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('scans', { create: true });
};
// put files into the test folder: [[path, base64 | 'jpg-stub']]
export const put = (page, files) => page.evaluate(async (files) => {
  const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('scans', { create: true });
  for (const [path, b64] of files) {
    const parts = path.split('/'); let d = root;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
    const w = await (await d.getFileHandle(parts.at(-1), { create: true })).createWritable();
    await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); await w.close();
    await new Promise((r) => setTimeout(r, 30)); // distinct modification times
  }
}, files);
export const list = (page) => page.evaluate(async () => {
  const out = [];
  async function walk(d, rel) { for await (const [n, h] of d.entries()) h.kind === 'file' ? out.push(rel + n) : await walk(h, rel + n + '/'); }
  await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('scans', { create: true }), '');
  return out.sort();
});
const readB64 = (page, path) => page.evaluate(async (path) => {
  let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('scans');
  const parts = path.split('/'); for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p);
  const b = new Uint8Array(await (await (await d.getFileHandle(parts.at(-1))).getFile()).arrayBuffer());
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s);
}, path);
export const idle = (page) => page.waitForFunction(() => document.getElementById('stop').hidden && document.getElementById('msg').textContent && !/…$/.test(document.getElementById('msg').textContent), null, { timeout: 90000 });

export async function run() {
  if (!BROWSERS.includes('chromium')) return;
  const srv = await serve();
  const tif = readFileSync(join(IN, 'scan.tif')).toString('base64');
  const png = readFileSync(join(IN, 'photo.png')).toString('base64');
  const pdf = readFileSync(join(IN, 'doc.pdf')).toString('base64');
  const jpg = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP////////////////////////////////////////////////////////////////////////////////////8AAAsIAAEAAQEBEQD/xAAUAAEAAAAAAAAAAAAAAAAAAAAD/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAAPwBH/9k=';
  for (const lang of ['uk', 'en']) {
    const L = (uk, en) => (lang === 'en' ? en : uk), tag = 'chromium/' + lang + ': ';
    const br = await chromium.launch(); const ctx = await br.newContext({ acceptDownloads: true }); const page = await ctx.newPage();
    await page.addInitScript(INIT);
    const base = srv.url + 'index.html?lang=' + lang, w = watch(page, base);
    await page.goto(base);
    // settings of version 1.2 with the old default template are migrated to _page{N}
    await page.evaluate(() => localStorage.setItem('tif2jpg', JSON.stringify({ 's-tpl': '{назва}_стор{N}' })));
    await page.reload();
    ok(tag + 'old template migrated', (await page.inputValue('#s-tpl')).endsWith('_page{N}'), await page.inputValue('#s-tpl'));
    ok(tag + 'direct folder mode', /(одразу в папки|straight into the folders)/.test(await page.textContent('#mode')), await page.textContent('#mode'));
    // scan.tif: new · old.tif: already split by 1.2 (_стор) · part.tif: one page of two · imgs/: for PDF · imgs2/: foreign PDF (also split into 3 pages)
    await put(page, [['scan.tif', tif], ['old.tif', tif], ['old_стор1.jpg', jpg], ['old_стор2.jpg', jpg], ['part.tif', tif], ['part_стор1.jpg', jpg],
      ['imgs/photo.png', png], ['imgs2/photo.png', png], ['imgs2/imgs2.pdf', pdf]]);
    await page.click('[data-view="split-dir"]');
    await page.click('#choose');
    await page.waitForFunction(() => document.getElementById('root').textContent === 'scans', null, { timeout: 10000 }).catch(() => {});
    ok(tag + 'folder chosen', (await page.textContent('#root')) === 'scans', await page.textContent('#root'));
    await page.click('#find'); await idle(page);
    const rows = await page.locator('#rows tr').allTextContents();
    const st = (n) => rows.find((r) => r.startsWith(n)) || '';
    ok(tag + 'find: new / done (old _стор) / partial', st('scan.tif').includes(L('Новий', 'New')) && st('old.tif').includes(L('Уже зроблено', 'Already done')) && st('part.tif').includes(L('Неповний', 'Incomplete')), rows.join(' | '));
    await page.click('#conv'); await idle(page);
    let files = await list(page);
    ok(tag + 'pages written into the folder', ['scan_page1.jpg', 'scan_page2.jpg', 'part_page2.jpg', 'imgs2/imgs2_page3.jpg'].every((f) => files.includes(f)) && !files.some((f) => /^(old_page|part_page1)/.test(f)), files.join(', '));
    ok(tag + 'convert message', new RegExp(L('^Готово: створено 6', '^Done: created 6')).test(await page.textContent('#msg')), await page.textContent('#msg'));
    await page.click('#find'); await idle(page);
    ok(tag + 'second find: nothing to do', new RegExp(L('Усе вже зроблено', 'already done')).test(await page.textContent('#msg')), await page.textContent('#msg'));
    // auto-repeat: a new scan appears and is processed without clicking anything
    await page.selectOption('#s-auto', '5');
    ok(tag + 'auto-repeat scheduled', new RegExp(L('наступна перевірка о', 'next check at')).test(await page.textContent('#autoInfo')), await page.textContent('#autoInfo'));
    await put(page, [['late.tif', tif]]);
    await page.waitForFunction(() => /(оброблено|processed this session): 1/.test(document.getElementById('autoInfo').textContent), null, { timeout: 30000 }).catch(() => {});
    files = await list(page);
    ok(tag + 'auto-repeat processed the new scan', files.includes('late_page1.jpg') && files.includes('late_page2.jpg'), (await page.textContent('#autoInfo')) + ' · ' + files.join(', '));
    await page.selectOption('#s-auto', '0');
    // folder → PDF: our own pages (old _стор and new _page) are not merged, foreign PDF is not touched
    await page.click('[data-view="pdf-dir"]');
    await page.click('#find'); await idle(page);
    const prow = await page.locator('#rows tr').allTextContents();
    ok(tag + 'pdf-dir find', prow.some((r) => r.startsWith('scans.pdf')) && prow.some((r) => r.startsWith('imgs/imgs.pdf')) && prow.some((r) => r.startsWith('imgs2/imgs2.pdf') && r.includes(L('PDF уже є', 'PDF already exists'))), prow.join(' | '));
    await page.click('#conv'); await idle(page);
    files = await list(page);
    const sc = await PDFDocument.load(Buffer.from(await readB64(page, 'scans.pdf'), 'base64'));
    ok(tag + 'PDFs written; own pages not merged', files.includes('imgs/imgs.pdf') && sc.getPageCount() === 8, 'scans.pdf pages: ' + sc.getPageCount() + ' (4 TIFF × 2) · ' + files.join(', '));
    ok(tag + 'foreign PDF untouched', (await readB64(page, 'imgs2/imgs2.pdf')) === pdf);
    await page.click('#find'); await idle(page);
    ok(tag + 'pdf-dir second find: nothing to do', new RegExp(L('Усе вже зроблено', 'already done')).test(await page.textContent('#msg')), await page.textContent('#msg'));
    await page.click('[data-view="history"]');
    ok(tag + 'history has folder and auto-repeat runs', new RegExp(L('автоповтор', 'auto-repeat')).test(await page.textContent('#hlist')), (await page.textContent('#hlist')).slice(0, 300));
    ok(tag + 'no JS errors', w.errs.length === 0, w.errs.join(' | '));
    ok(tag + 'no external requests', w.ext.length === 0, w.ext.join(' '));
    await br.close();
  }
  srv.close();
}
