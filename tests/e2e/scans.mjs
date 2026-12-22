// Difficult scans (tests/e2e/fixtures), the page check, background threads and 500 pages.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import { PDFDocument, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } from 'pdf-lib/dist/pdf-lib.esm.js';
import JSZip from 'jszip/lib/index.js';
import { REPO, BROWSERS, ok, serve, watch } from './common.mjs';
import { INIT, put, list, idle } from './folder.mjs';

const FIX = join(REPO, 'tests/e2e/fixtures/'), fx = (...n) => n.map((f) => FIX + f);
const status = (p) => p.textContent('#status');

// split files with the given settings → [{ name, bytes }]
async function split(p, files, fmt, e = {}) {
  await p.evaluate(([fmt, e]) => {
    const g = (i) => document.getElementById(i);
    for (const k of ['e-deskew', 'e-crop', 'e-auto', 'e-white', 'e-sharp']) g(k).checked = !!e[k];
    g('e-color').value = e['e-color'] || 'as'; g('s-fmt').value = fmt;
  }, [fmt, e]);
  if (await p.locator('#grid .pg').count()) await p.click('#clr');
  await p.setInputFiles('#file', files);
  await p.waitForFunction(() => /Готово/.test(document.getElementById('status').textContent) && !document.getElementById('all').disabled, null, { timeout: 60000 });
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#all')]);
  const b = readFileSync(await d.path());
  if (!/\.zip$/.test(d.suggestedFilename())) return [{ name: d.suggestedFilename(), bytes: b }];
  const z = await JSZip.loadAsync(b);
  return Promise.all(Object.keys(z.files).map(async (name) => ({ name, bytes: await z.file(name).async('nodebuffer') })));
}
// decode in the browser and measure: size, tilt of the rule under the title, brightness, a digest of the pixels
const look = (p, bytes) => p.evaluate(async (b64) => {
  const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
  const w = bmp.width, h = bmp.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, at = (X, Y) => d[(Math.floor(Y) * w + Math.floor(X)) * 4];
  const rule = (X) => { let y = Math.floor(h * 0.02); while (y < h && at(X, y) > 110) y++; return y; };
  const x1 = w * 0.55, x2 = w * 0.85;
  const dark = (l, t, r, b) => { let n = 0, k = 0; for (let Y = h * t; Y < h * b; Y++) for (let X = w * l; X < w * r; X++) { k++; if (at(X, Y) < 128) n++; } return n / k; };
  let blue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] - d[i] > 80) blue++;
  let hash = 0; for (let i = 0; i < d.length; i++) hash = (Math.imul(hash, 31) + d[i]) | 0;
  return { w, h, tilt: Math.atan2(rule(x2) - rule(x1), x2 - x1) * 180 / Math.PI, corners: Math.min(at(3, 3), at(w - 4, 3), at(3, h - 4), at(w - 4, h - 4)), margin: dark(0.93, 0.05, 0.99, 0.95), text: dark(0.09, 0.13, 0.5, 0.8), blue, hash };
}, bytes.toString('base64'));

// a TIFF with n pages that all point to the same image data
function longTiff(n) {
  const b = readFileSync(FIX + 'lzw.tif'), o = b.readUInt32LE(4), len = 2 + b.readUInt16LE(o) * 12 + 4, parts = [Buffer.from(b)];
  for (let i = 0; i < n; i++) { const f = Buffer.from(b.subarray(o, o + len)); f.writeUInt32LE(i < n - 1 ? b.length + (i + 1) * len : 0, len - 4); parts.push(f); }
  parts[0].writeUInt32LE(b.length, 4); return Buffer.concat(parts);
}
// a PDF of 1-bit pictures: page i has a solid black bar i/40 of the page wide, so a mixed-up page is seen at once
async function bars(n) {
  const d = await PDFDocument.create();
  for (let i = 1; i <= n; i++) {
    const b = new Uint8Array(50 * 560).fill(255); for (let y = 100; y < 460; y++) for (let x = 0; x < 10 * i; x++) b[y * 50 + (x >> 3)] &= ~(0x80 >> (x & 7));
    const p = d.addPage([200, 280]), im = p.node.newXObject('Im', d.context.register(d.context.stream(b, { Type: 'XObject', Subtype: 'Image', Width: 400, Height: 560, ColorSpace: 'DeviceGray', BitsPerComponent: 1 })));
    p.pushOperators(pushGraphicsState(), concatTransformationMatrix(200, 0, 0, 280, 0, 0), drawObject(im), popGraphicsState());
  }
  return { name: 'bars.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) };
}
const SETS = [
  [['g4.tif', 'stamp.tif'], 'auto', {}], [['skew.tif', 'lid.tif'], 'png', { 'e-deskew': 1, 'e-crop': 1 }],
  [['pale.tif'], 'jpg', { 'e-auto': 1, 'e-white': 1, 'e-sharp': 1 }], [['pale.tif'], 'png', { 'e-color': 'bw' }],
];

export async function run() {
  const srv = await serve();
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch(), t = bn + ': scans — ', url = srv.url + 'index.html';
    const open = async (init) => {
      const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA' }), p = await ctx.newPage(); let threads = 0;
      p.on('worker', () => threads++); if (init) await p.addInitScript(init);
      const w = watch(p, url); await p.goto(url); return { p, w, ctx, threads: () => threads };
    };
    const a = await open(), p = a.p;
    // compressions, stamp, format choice
    let r = await split(p, fx('g4.tif', 'lzw.tif', 'pack.tif', 'stamp.tif'), 'auto');
    ok(t + 'G4, LZW and PackBits: 6 pages checked', r.length === 6 && /Звірка: 6 з 6\./.test(await status(p)), await status(p));
    ok(t + 'Auto: black-and-white → PNG, stamp → JPEG', r.filter((f) => /^g4_.*png$/.test(f.name)).length === 3 && r.some((f) => /^stamp.*jpg$/.test(f.name)), r.map((f) => f.name).join(', '));
    ok(t + 'work is done in background threads', a.threads() > 0, a.threads());
    let m = await look(p, r.find((f) => /^stamp/.test(f.name)).bytes);
    ok(t + 'the stamp stays blue', m.blue > 1500, m.blue);
    // tilt
    m = await look(p, (await split(p, fx('skew.tif'), 'png'))[0].bytes);
    ok(t + 'control: the source is tilted by about 3.2°', Math.abs(Math.abs(m.tilt) - 3.2) < 0.4, m.tilt.toFixed(2));
    m = await look(p, (await split(p, fx('skew.tif'), 'png', { 'e-deskew': 1 }))[0].bytes);
    ok(t + 'deskew leaves less than 0.3°', Math.abs(m.tilt) < 0.3, m.tilt.toFixed(2));
    m = await look(p, (await split(p, fx('lid.tif'), 'png', { 'e-deskew': 1, 'e-crop': 1 }))[0].bytes);
    ok(t + 'dark lid: straight, cropped to the sheet, no dark corners', Math.abs(m.tilt) < 0.3 && Math.abs(m.w / 1240 - 1) < 0.05 && Math.abs(m.h / 1754 - 1) < 0.05 && m.corners > 200, `${m.tilt.toFixed(2)}° ${m.w}×${m.h} corners ${m.corners}`);
    m = await look(p, (await split(p, fx('pale.tif'), 'png', { 'e-color': 'bw' }))[0].bytes);
    ok(t + 'pale text under uneven light: clean margin, text kept', m.margin < 0.01 && m.text > 0.02 && m.text < 0.3, `margin ${m.margin.toFixed(4)} text ${m.text.toFixed(4)}`);
    // a damaged page
    r = await split(p, fx('broken.tif', 'lzw.tif'), 'jpg');
    ok(t + 'damaged page: the others are made, the failed one is named', r.map((f) => f.name).sort().join() === 'broken_page1.jpg,broken_page3.jpg,lzw_page1.jpg' && /Звірка: 3 з 4\./.test(await status(p)) && /сторінки 2 \(/.test(await status(p)), await status(p));
    // merge
    await p.click('[data-view="pdf-files"]');
    await p.setInputFiles('#pfile', fx('g4.tif', 'phone.jpg'));
    await p.waitForFunction(() => document.querySelectorAll('#pages .pc img').length === 4 && !document.getElementById('pmake').disabled, null, { timeout: 30000 });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#pmake')]);
    const pdf = await PDFDocument.load(readFileSync(await d.path())), last = pdf.getPage(3), s = last.getSize(), side = last.getRotation().angle % 180 !== 0;
    ok(t + 'PDF: 4 pages checked, the phone photo stands upright', pdf.getPageCount() === 4 && (side ? s.width > s.height : s.height > s.width) && /звірено сторінок 4/.test(await p.textContent('#pmsg')), `${Math.round(s.width)}×${Math.round(s.height)} rot ${last.getRotation().angle} · ${await p.textContent('#pmsg')}`);
    await p.setInputFiles('#pfile', fx('broken.tif'));
    await p.waitForFunction(() => document.querySelectorAll('#pages .pc').length === 7 && !document.getElementById('pmake').disabled, null, { timeout: 30000 });
    await p.click('#pmake');
    await p.waitForFunction(() => /broken\.tif/.test(document.getElementById('pmsg').textContent), null, { timeout: 30000 }).catch(() => {});
    ok(t + 'PDF with a damaged page is refused, the page is named', /broken\.tif.*сторінка 2/.test(await p.textContent('#pmsg')), await p.textContent('#pmsg'));
    ok(t + 'no JS errors', a.w.errs.length === 0, a.w.errs.join(' | '));
    ok(t + 'no external requests', a.w.ext.length === 0, a.w.ext.join(' '));
    await a.ctx.close();

    // pages of a PDF must not get each other's pictures; solid black must stay solid in black and white
    const q = await open(), pdf40 = await bars(40), wrong = []; let holes = 0;
    for (let k = 0; k < 3; k++) for (const f of await split(q.p, pdf40, k ? 'jpg' : 'png')) {
      const n = +/page(\d+)/.exec(f.name)[1], [bar, solid] = await q.p.evaluate(async (b64) => {
        const m = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])), c = document.createElement('canvas'); c.width = m.width; c.height = m.height;
        const x = c.getContext('2d'); x.drawImage(m, 0, 0); const d = x.getImageData(0, m.height >> 1, m.width, 1).data; let last = -1, dark = 0; for (let i = 0; i < m.width; i++) if (d[i * 4] < 128) { last = i; dark++; }
        return [Math.round((last + 1) / m.width * 40), dark === last + 1];
      }, f.bytes.toString('base64'));
      if (bar !== n) wrong.push(n + '→' + bar); if (!solid) holes++;
    }
    ok(t + 'PDF pages are not mixed up (3 × 40)', wrong.length === 0, wrong.join(' ')); ok(t + 'solid black stays solid', holes === 0, holes);
    await q.ctx.close();

    // the same pixels with threads and without them
    const out = [];
    for (const init of [null, () => { delete window.Worker; }]) {
      const o = await open(init), h = [];
      for (const [f, fmt, e] of SETS) for (const x of await split(o.p, fx(...f), fmt, e)) h.push(x.name + ':' + (await look(o.p, x.bytes)).hash);
      out.push([o.threads(), h.join(' ')]); await o.ctx.close();
    }
    ok(t + 'same result with and without threads', out[0][0] > 0 && out[1][0] === 0 && out[0][1] === out[1][1], out.map((x) => x.join(' ')).join(' | '));

    // a thread that dies: its pages are done again by another one
    const c = await open(() => {
      const send = Worker.prototype.postMessage; let dead = false;
      Worker.prototype.postMessage = function (m, ...x) { if (!dead && m && m.op === 'split') { dead = true; window.killed = 1; this.dispatchEvent(new ErrorEvent('error', { cancelable: true })); return; } return send.call(this, m, ...x); };
    });
    r = await split(c.p, fx('g4.tif'), 'jpg');
    ok(t + 'a crashed thread loses no page', r.length === 3 && await c.p.evaluate(() => window.killed) === 1 && /Звірка: 3 з 3/.test(await status(c.p)), await status(c.p));
    await c.ctx.close();

    // hidden tab: no animation frames at all; PDF pages are drawn by the page itself
    const hid = await open(() => { Object.defineProperty(document, 'hidden', { get: () => true }); window.requestAnimationFrame = () => 0; });
    r = await split(hid.p, [join(REPO, 'tests/e2e/.out/in/doc.pdf')], 'jpg').catch(() => []);
    ok(t + 'a hidden tab keeps working', r.length === 3, await status(hid.p));
    await hid.ctx.close();

    // 500 pages
    const b = await open();
    await b.p.evaluate(() => { window.gaps = []; let t0 = performance.now(); setInterval(() => { const n = performance.now(); gaps.push(n - t0 - 20); t0 = n; }, 20); });
    const t0 = Date.now();
    await b.p.setInputFiles('#file', { name: 'long.tif', mimeType: 'image/tiff', buffer: longTiff(500) });
    await b.p.waitForFunction(() => /Готово/.test(document.getElementById('status').textContent), null, { timeout: 120000 }).catch(() => {});
    const worst = Math.round(await b.p.evaluate(() => Math.max(...gaps)));
    ok(t + '500 pages, longest pause under 1 s', await b.p.locator('#grid .pg').count() === 500 && /Звірка: 500 з 500/.test(await status(b.p)) && worst < 1000, `${Date.now() - t0} ms, longest pause ${worst} ms · ${await status(b.p)}`);
    await br.close();
  }
  // whole folder: a damaged page and two files that would get the same names
  if (BROWSERS.includes('chromium')) {
    const br = await chromium.launch(), page = await (await br.newContext()).newPage(), t = 'chromium: scans — folder: ', b64 = (f) => readFileSync(FIX + f).toString('base64');
    await page.addInitScript(INIT); await page.goto(srv.url + 'index.html?lang=uk');
    await put(page, [['broken.tif', b64('broken.tif')], ['a.tif', b64('lzw.tif')]]);
    await page.click('[data-view="split-dir"]'); await page.click('#choose');
    await page.waitForFunction(() => document.getElementById('root').textContent === 'scans');
    const go = async () => { await page.click('#find'); await idle(page); await page.click('#conv'); await idle(page); return [await page.textContent('#msg'), (await page.locator('#rows tr').allTextContents()).join(' | '), (await list(page)).join()]; };
    let [msg, rows, files] = await go();
    ok(t + 'damaged page is an error, the rest is written', /Звірка: сторінок 3 з 4/.test(msg) && /не вийшли сторінки 2/.test(rows) && files === 'a.tif,a_page1.jpg,broken.tif,broken_page1.jpg,broken_page3.jpg', msg + ' · ' + rows + ' · ' + files);
    await put(page, [['broken.tif', b64('g4.tif')]]);
    [msg, rows, files] = await go();
    ok(t + 'after the file is replaced it is completed', files.includes('broken_page2.jpg') && !/не вийшли/.test(rows), msg + ' · ' + files);
    await page.evaluate(() => { const e = document.getElementById('s-tpl'); e.value = 'x{N}'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
    [msg, rows, files] = await go();
    ok(t + 'same names: reported, nothing overwritten', /уже зайнята/.test(rows), msg + ' · ' + rows + ' · ' + files);
    await br.close();
  }
  srv.close();
}
