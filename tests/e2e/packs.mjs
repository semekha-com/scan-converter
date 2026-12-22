// Whole folder of packs with QR sheets → documents in subfolders: direct writing (Chromium) and ZIP (all browsers).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib/dist/pdf-lib.esm.js';
import JSZip from 'jszip/lib/index.js';
import { REPO, OUT, BROWSERS, ok, serve, watch } from './common.mjs';
import { INIT, put, list, idle } from './folder.mjs';

const bytes = async (d) => Buffer.from(await d.save()), b64 = (b) => Buffer.from(b).toString('base64');
const plain = (d, w) => d.addPage([w, 300]).drawText('page ' + w, { x: 30, y: 150, size: 30 });
const widths = async (b) => (await PDFDocument.load(b)).getPages().map((g) => Math.round(g.getWidth())).join();
// [sheet index | [page widths]] …
async function pack(sheets, parts) {
  const d = await PDFDocument.create();
  for (const x of parts) if (Array.isArray(x)) x.forEach((w) => plain(d, w)); else d.addPage((await d.copyPages(sheets, [x]))[0]);
  return bytes(d);
}
const open = async (page) => {
  await page.click('[data-view="pdf-dir"]'); await page.evaluate(() => { document.getElementById('b-src-pdf').open = true; });
  await page.selectOption('#s-group', 'pack'); await page.evaluate(() => { document.querySelector('input[name=pm][value=keep]').click(); });
};
const print = async (page, names) => {
  await page.evaluate(() => { document.getElementById('b-qr').open = true; }); await page.fill('#qrNames', names.join('\n'));
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#qrMake')]); return readFileSync(await d.path());
};

export async function run() {
  const srv = await serve();
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch(), t = bn + ': packs — ', page = await (await br.newContext({ acceptDownloads: true, locale: 'uk-UA' })).newPage(); page.setDefaultTimeout(30000);
    // ZIP mode: no folder access, as in Firefox and Safari
    await page.addInitScript(() => { delete window.showDirectoryPicker; });
    const w = watch(page, srv.url + 'index.html'); await page.goto(srv.url + 'index.html?lang=uk'); await open(page);
    const sheetsB = await print(page, ['Акт 1', 'Рахунок']), sheets = await PDFDocument.load(sheetsB);
    const dir = join(OUT, 'packs-' + bn); rmSync(dir, { recursive: true, force: true }); mkdirSync(join(dir, 'sub'), { recursive: true });
    writeFileSync(join(dir, 'day.pdf'), await pack(sheets, [0, [201, 202], 1, [203]])); writeFileSync(join(dir, 'sub/two.pdf'), await pack(sheets, [[210], 1, [211]]));
    writeFileSync(join(dir, 'letter.pdf'), await pack(sheets, [[220]])); writeFileSync(join(dir, 'sheets.pdf'), sheetsB);
    await page.setInputFiles('#dirinp', dir); await page.click('#find'); await idle(page);
    const found = (await page.locator('#rows tr').allTextContents()).join(' | ');
    ok(t + 'ZIP: finds packs, skips the sheets themselves', /day\.pdf.*letter\.pdf.*sub\/two\.pdf/.test(found) && !/sheets\.pdf/.test(found), found);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#conv')]); await idle(page);
    const z = await JSZip.loadAsync(readFileSync(await d.path())), got = {};
    for (const n of Object.keys(z.files).filter((n) => /\.pdf$/.test(n)).sort()) got[n] = await widths(await z.file(n).async('nodebuffer'));
    ok(t + 'ZIP: documents in subfolders with a list', JSON.stringify(got) === '{"day/Акт 1.pdf":"201,202","day/Рахунок.pdf":"203","sub/two/two_1.pdf":"210","sub/two/Рахунок.pdf":"211"}' && !!z.file('day/_split.csv') && !!z.file('sub/two/_split.csv'), JSON.stringify(got));
    ok(t + 'ZIP: a file without sheets is left as is', /letter\.pdf.*Без аркушів QR/.test((await page.locator('#rows tr').allTextContents()).join(' | ')) && /не змінено: 1/.test(await page.textContent('#msg')), await page.textContent('#msg'));
    // the unpacked archive is recognised
    for (const n of Object.keys(z.files).filter((n) => !z.files[n].dir)) { mkdirSync(join(dir, n, '..'), { recursive: true }); writeFileSync(join(dir, n), await z.file(n).async('nodebuffer')); }
    await page.setInputFiles('#dirinp', dir); await page.click('#find'); await idle(page);
    ok(t + 'ZIP: unpacked result counts as done', /Усе вже зроблено/.test(await page.textContent('#msg')), await page.textContent('#msg'));
    await page.click('[data-lang=en]'); const cyr = await page.evaluate(() => document.getElementById('b-src-pdf').textContent + document.getElementById('b-qr').textContent);
    ok(t + 'English: no Cyrillic', !/[а-яіїєґ]/i.test(cyr), cyr.slice(0, 300)); ok(t + 'no JS errors', w.errs.length === 0, w.errs.join(' | ')); ok(t + 'no external requests', w.ext.length === 0, w.ext.join(' '));
    await br.close(); rmSync(dir, { recursive: true, force: true });
    if (bn !== 'chromium') continue;

    // direct writing
    const b2 = await chromium.launch(), p = await (await b2.newContext({ locale: 'uk-UA' })).newPage(), tt = t + 'folder: '; p.setDefaultTimeout(30000);
    await p.addInitScript(INIT); await p.goto(srv.url + 'index.html?lang=uk'); await open(p); await p.click('#choose'); await p.waitForFunction(() => document.getElementById('root').textContent === 'scans');
    const go = async () => { await p.click('#find'); await idle(p); const f = await p.textContent('#msg'); if (await p.isEnabled('#conv')) { await p.click('#conv'); await idle(p); } return [f, await p.textContent('#msg'), (await p.locator('#rows tr').allTextContents()).join(' | '), (await list(p)).join()]; };
    const fs = (op, path, to) => p.evaluate(async ([op, path, to]) => {
      let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('scans'); const q = path.split('/'); for (const x of q.slice(0, -1)) d = await d.getDirectoryHandle(x);
      if (op === 'rename') { const h = await d.getFileHandle(q.at(-1)), b = await (await h.getFile()).arrayBuffer(), n = await (await d.getFileHandle(to, { create: true })).createWritable(); await n.write(b); await n.close(); await d.removeEntry(q.at(-1)); return ''; }
      return (await (await d.getFileHandle(q.at(-1))).getFile()).text();
    }, [op, path, to]);
    const day = b64(await pack(sheets, [0, [201, 202], 1, [203]])), broken = b64(readFileSync(join(REPO, 'tests/e2e/fixtures/broken.tif')));
    await put(p, [['day.pdf', day], ['broken.tif', broken]]);
    let [, msg, rows, files] = await go();
    ok(tt + 'documents and the list are written', files === 'broken.tif,day.pdf,day/_split.csv,day/Акт 1.pdf,day/Рахунок.pdf' && /документів: 2, сторінок: 3, аркушів вилучено: 2/.test(rows), files + ' · ' + rows);
    ok(tt + 'a pack with an unreadable page is not split at all', /broken\.tif.*сторінку 2 не вдалося прочитати/.test(rows), rows);
    const csv = await fs('read', 'day/_split.csv'); ok(tt + 'the list names files and pages', /"Акт 1\.pdf";"2";"2 3"/.test(csv) && /"Рахунок\.pdf";"1";"5"/.test(csv), csv);
    await fs('rename', 'day/Акт 1.pdf', 'Акт підписаний.pdf'); [msg, , rows, files] = await go();
    ok(tt + 'renamed documents do not come back', /day\.pdf.*Уже зроблено/.test(rows) && !files.includes('Акт 1.pdf'), files + ' · ' + rows);
    // a foreign file with the same name
    await put(p, [['next.pdf', day], ['next/Рахунок.pdf', b64(await pack(sheets, [[999]]))]]); [, , rows, files] = await go();
    ok(tt + 'an existing subfolder is left alone, the pack gets its own', files.includes('next/Рахунок.pdf') && !files.includes('next/_split.csv') && !files.includes('next/Акт 1.pdf') && files.includes('next_2/Акт 1.pdf') && files.includes('next_2/_split.csv'), rows + ' · ' + files);
    // the same name, TIFF next to PDF: each pack keeps its own subfolder, also when the second one comes later
    await put(p, [['next.tif', b64(readFileSync(join(REPO, 'tests/e2e/fixtures/g4.tif')))]]); [, , rows] = await go();
    ok(tt + 'a TIFF with the name of a finished PDF is looked at on its own', /next\.pdf[^|]*Уже зроблено[^|]*next_2/.test(rows) && /next\.tif[^|]*Без аркушів QR/.test(rows), rows);
    // a changed pack, a page upside down
    const up = await PDFDocument.create(), f = await up.embedFont(StandardFonts.TimesRoman); up.addPage((await up.copyPages(sheets, [0]))[0]);
    for (const a of [0, 180]) { const g = up.addPage([595, 842]); for (let i = 0; i < 24; i++) g.drawText(`${i + 1}. The buyer confirms that all goods were received in full, amount ${i * 7 + 3}`, a ? { x: 540, y: 100 + i * 26, size: 12, font: f, rotate: degrees(180) } : { x: 55, y: 740 - i * 26, size: 12, font: f }); }
    await p.waitForTimeout(2300); await put(p, [['day.pdf', b64(await bytes(up))]]); await p.evaluate(() => { document.getElementById('b-src-pdf').open = true; }); await p.check('#s-turn');
    const read = async (path) => Buffer.from(await p.evaluate(async (path) => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('scans'); const q = path.split('/'); for (const x of q.slice(0, -1)) d = await d.getDirectoryHandle(x); const b = new Uint8Array(await (await (await d.getFileHandle(q.at(-1))).getFile()).arrayBuffer()); let s = ''; b.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s); }, path), 'base64');
    const before = await read('day/Рахунок.pdf'); [msg, , rows, files] = await go(); const rot = (await PDFDocument.load(await read('day_2/Акт 1.pdf'))).getPages().map((g) => g.getRotation().angle).join();
    ok(tt + 'the upside-down page is turned', rot === '0,180' && /повернуто сторінок: 1/.test(rows), rot + ' · ' + rows);
    ok(tt + 'a scanner reusing the file name does not touch earlier documents', before.equals(await read('day/Рахунок.pdf')) && files.includes('day/Акт підписаний.pdf') && /day\.pdf[^|]*підпапка «day_2»/.test(rows), files + ' · ' + rows);
    [, , rows, files] = await go(); ok(tt + 'the second pack counts as done', /day\.pdf[^|]*Уже зроблено[^|]*day_2/.test(rows) && !files.includes('day_3'), files + ' · ' + rows);
    // overwriting only when asked
    await p.evaluate(() => { document.getElementById('b-scan').open = true; }); await p.selectOption('#s-ex-mode', 'over'); [, , rows, files] = await go();
    ok(tt + 'overwriting on request stays in the same subfolder', /day\.pdf[^|]*Готово[^|]*day_2/.test(rows) && !files.includes('day_3') && before.equals(await read('day/Рахунок.pdf')), files + ' · ' + rows);
    await p.evaluate(() => { document.getElementById('b-scan').open = true; }); await p.selectOption('#s-ex-mode', 'skip');
    // auto-repeat takes a new pack by itself, but not while it is still being written
    await p.selectOption('#s-auto', '5'); const t0 = Date.now(); await put(p, [['late.pdf', day]]);
    do { await p.waitForTimeout(400); files = await list(p); } while (!files.includes('late/_split.csv') && Date.now() - t0 < 30000);
    ok(tt + 'auto-repeat splits a new pack once it has settled', files.includes('late/Акт 1.pdf') && files.includes('late/Рахунок.pdf') && Date.now() - t0 > 9000, (Date.now() - t0) + ' ms · ' + files.join());
    await b2.close();
  }
  srv.close();
}
