// QR separator sheets: print them, "scan" a pack with them, split it into documents.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PDFDocument } from 'pdf-lib/dist/pdf-lib.esm.js';
import JSZip from 'jszip/lib/index.js';
import qrcode from 'qrcode-generator';
import { OUT, BROWSERS, ok, serve, watch } from './common.mjs';

const asPdf = async (d, name) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) });
// every page has its own width, so the result shows exactly which page went where
const plain = (d, w) => { const g = d.addPage([w, 300]); g.drawText('page ' + w, { x: 30, y: 150, size: 30 }); g.drawText('text', { x: 30, y: 100, size: 20 }); };

export async function run() {
  const srv = await serve();
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch(), t = bn + ': sheets — ', url = srv.url + 'index.html';
    const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA', viewport: { width: 1280, height: 900 } }), p = await ctx.newPage(), w = watch(p, url); p.setDefaultTimeout(45000);
    await p.goto(url); await p.click('[data-view="pdf-files"]'); await p.evaluate(() => { document.getElementById('b-out').open = true; }); await p.selectOption('#p-split', 'qr');
    const grab = async (sel) => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(sel)]); return { name: d.suggestedFilename(), bytes: readFileSync(await d.path()) }; };
    const print = async (names) => { await p.evaluate(() => { document.getElementById('b-qr').open = true; }); await p.waitForTimeout(100); await p.fill('#qrNames', names.join('\n')); const r = await grab('#qrMake'); await p.waitForFunction(() => /Готово/.test(document.getElementById('qrMsg').textContent)); return PDFDocument.load(r.bytes); };
    const found = () => p.waitForFunction(() => document.querySelectorAll('#pages .pc').length && document.getElementById('pstop').hidden && !/ще не шукали/.test(document.getElementById('packInfo').textContent) && !document.getElementById('pmake').disabled);
    const load = async (files) => { if (await p.locator('#pages .pc').count()) { await p.click('#pclr'); await p.click('#pclr'); } await p.setInputFiles('#pfile', files); await found(); };
    const marks = () => p.evaluate(() => [...document.querySelectorAll('#pages .pc')].map((c) => c.querySelector('.pk')?.textContent || '-').join());
    const make = async () => {
      const r = await grab('#pmake'), out = {}; await p.waitForFunction(() => /^Готово/.test(document.getElementById('pmsg').textContent));
      const files = /\.zip$/.test(r.name) ? await JSZip.loadAsync(r.bytes).then((z) => Promise.all(Object.keys(z.files).map(async (n) => [n, await z.file(n).async('nodebuffer')]))) : [[r.name, r.bytes]];
      for (const [n, b] of files) out[n] = (await PDFDocument.load(b)).getPages().map((g) => Math.round(g.getWidth())).join();
      return JSON.stringify(out);
    };
    await p.evaluate(() => { document.querySelector('input[name=pm][value=keep]').click(); });

    // print → scan → split
    const names = ['Накладна №125 від 03.12', 'Договір/2026', 'Акт', 'Акт'];
    const sheets = await print(names), s0 = sheets.getPage(0).getSize();
    ok(t + 'sheets are A4, one per name', sheets.getPageCount() === 4 && Math.round(s0.width) === 595 && Math.round(s0.height) === 842, sheets.getPageCount());
    const pack = await PDFDocument.create(); plain(pack, 201); let k = 202;
    for (const [i, n] of [[0, 2], [1, 1], [2, 3], [3, 1]]) { pack.addPage((await pack.copyPages(sheets, [i]))[0]); for (let j = 0; j < n; j++) plain(pack, k++); }
    await load(await asPdf(pack, 'pack.pdf')); let m = await marks();
    ok(t + 'finds the sheets and the documents', m === 'Документ 1,Аркуш: Накладна №125 від 03.12,Документ 2,-,Аркуш: Договір/2026,Документ 3,Аркуш: Акт,Документ 4,-,-,Аркуш: Акт,Документ 5', m);
    if (bn === 'chromium') { await p.waitForFunction(() => document.querySelectorAll('#pages .pc img').length === 12); await p.screenshot({ path: join(OUT, 'shots', 'uk-sheets.png'), fullPage: true }); }
    let r = await make();
    ok(t + 'one PDF per document, sheets left out, names from QR', r === '{"pack_1.pdf":"201","Накладна №125 від 03.12.pdf":"202,203","Договір2026.pdf":"204","Акт.pdf":"205,206,207","Акт_2.pdf":"208"}', r);
    ok(t + 'the message counts pages and sheets', /звірено сторінок 8:.*розділювачів вилучено: 4/.test(await p.textContent('#pmsg')), await p.textContent('#pmsg'));
    // corrections by hand
    await p.click('#pages [data-i="8"][data-a="c"]'); await p.click('#pages [data-i="4"][data-a="c"]'); r = await make();
    ok(t + '✂ starts a document and turns a sheet into a page', r === '{"pack_1.pdf":"201","Накладна №125 від 03.12.pdf":"202,203,595,204","Акт.pdf":"205","pack_4.pdf":"206,207","Акт_2.pdf":"208"}', r);
    await p.click('#pundo'); await p.click('#pundo'); ok(t + 'undo of ✂', await marks() === m);

    // bad scans of a sheet, and a code that is not ours
    const png = await p.evaluate(async ([fg]) => {
      const out = [], c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1240; c.height = 1754; x.fillStyle = '#fff'; x.fillRect(0, 0, 1240, 1754); x.fillStyle = '#000';
      fg.forEach((row, y) => row.forEach((v, i) => { if (v) x.fillRect(850 + i * 7, 150 + y * 7, 7, 7); })); x.font = '26px serif'; for (let i = 0; i < 20; i++) x.fillText('Рахунок на оплату, рядок ' + i, 120, 200 + i * 60);
      out.push(c.toDataURL().split(',')[1]); return out;
    }, [(() => { const q = qrcode(0, 'M'); q.addData('https://example.com/pay?id=125'); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => q.isDark(a, b))); })()]);
    // the sheet drawn by the app itself: page → PNG in the split section
    await p.click('[data-view="split-files"]'); await p.evaluate(() => { document.getElementById('s-fmt').value = 'png'; });
    await p.setInputFiles('#file', await asPdf(await (async () => { const d = await PDFDocument.create(); d.addPage((await d.copyPages(sheets, [0]))[0]); return d; })(), 'one.pdf'));
    await p.waitForFunction(() => document.querySelectorAll('#grid .pg img').length === 1 && !document.getElementById('all').disabled);
    const bad = await p.evaluate(async () => {
      // a fresh copy with a pause: WebKit may paint nothing on the very first draw
      const im = new Image(); im.src = document.querySelector('#grid .pg img').src; await im.decode(); im.style.cssText = 'position:fixed;width:1px'; document.body.append(im); await new Promise((r) => setTimeout(r, 300)); const W = im.naturalWidth, H = im.naturalHeight;
      const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); fn(x, c); return c; };
      const rot = (a) => (x, c) => { x.translate(c.width / 2, c.height / 2); x.rotate(a * Math.PI / 180); x.drawImage(im, -W / 2, -H / 2); };
      const list = {
        'tilted 6°': mk(W, H, rot(6)), 'upside down': mk(W, H, rot(180)), 'sideways': mk(H, W, rot(90)),
        'small and blurred': mk(W, H, (x) => { const s = mk(W * 0.3, H * 0.3, (z) => { z.imageSmoothingQuality = 'high'; z.drawImage(im, 0, 0, W * 0.3, H * 0.3); }); x.drawImage(s, 0, 0, W, H); }),
        'grey and noisy': mk(W, H, (x) => { x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, W, H); let z = 5; for (let i = 0; i < d.data.length; i += 4) { z = (Math.imul(z, 1103515245) + 12345) & 0x7fffffff; const v = 70 + d.data[i] * 0.5 + (((z >> 8) & 1023) / 1023 - 0.5) * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; } x.putImageData(d, 0, 0); }),
        'pen across the code': mk(W, H, (x) => { x.drawImage(im, 0, 0); x.strokeStyle = '#1a2a90'; x.lineWidth = W / 130; x.beginPath(); x.moveTo(W * 0.35, H * 0.3); x.lineTo(W * 0.62, H * 0.5); x.stroke(); }),
      };
      return Object.entries(list).map(([n, c]) => [n, c.toDataURL('image/png').split(',')[1]]);
    });
    await p.click('[data-view="pdf-files"]');
    await load([...bad.map(([n, b]) => ({ name: n + '.png', mimeType: 'image/png', buffer: Buffer.from(b, 'base64') })), { name: 'invoice.png', mimeType: 'image/png', buffer: Buffer.from(png[0], 'base64') }]);
    m = (await marks()).split(',');
    bad.forEach(([n], i) => ok(t + 'reads a sheet: ' + n, m[i] === 'Аркуш: ' + names[0], m[i]));
    ok(t + 'a QR code of an invoice does not split the pack', !/Аркуш/.test(m[bad.length]), m[bad.length]);
    ok(t + 'sheets without pages are reported', /Після аркуша немає сторінок/.test(await p.textContent('#packInfo')), await p.textContent('#packInfo'));

    // an empty back of a sheet (two-sided scanner) is marked, a sheet without a name works
    const un = await print([]), two = await PDFDocument.create(); two.addPage((await two.copyPages(un, [0]))[0]); two.addPage([595, 842]); plain(two, 210);
    await load(await asPdf(two, 'two.pdf'));
    ok(t + 'empty back of a sheet is marked, unnamed sheet works', await p.locator('#pages .mk').count() === 1 && /Аркуш: без назви/.test(await marks()), await marks());
    await p.click('#pdelb'); r = await make(); ok(t + 'after removing it one page is left', r === '{"two.pdf":"210"}', r);

    // a pack without sheets, and one with nothing but sheets
    const none = await PDFDocument.create(); plain(none, 220); plain(none, 221); await load(await asPdf(none, 'none.pdf')); const info = await p.textContent('#packInfo'); r = await make();
    ok(t + 'no sheets: one PDF and a hint', r === '{"none.pdf":"220,221"}' && /не знайдено/.test(info), r + ' ' + info);
    const only = await PDFDocument.create(); only.addPage((await only.copyPages(sheets, [0]))[0]); await load(await asPdf(only, 'only.pdf')); await p.click('#pmake');
    await p.waitForFunction(() => /лише аркуші/.test(document.getElementById('pmsg').textContent), null, { timeout: 10000 }).catch(() => {});
    ok(t + 'nothing but sheets: a clear refusal', /лише аркуші/.test(await p.textContent('#pmsg')), await p.textContent('#pmsg'));

    // a large pack: 60 documents, every page must be in its own document
    const many = await print(Array.from({ length: 60 }, (_, i) => 'Документ ' + (i + 1))), big = await PDFDocument.create(), want = {}; k = 300;
    const cp = await big.copyPages(many, [...Array(60).keys()]);
    for (let i = 0; i < 60; i++) { big.addPage(cp[i]); const n = 1 + (i * 7) % 5, l = []; for (let j = 0; j < n; j++) { l.push(k); plain(big, k++); } want['Документ ' + (i + 1) + '.pdf'] = l.join(); }
    const t0 = Date.now(); await load(await asPdf(big, 'big.pdf')); const t1 = Date.now() - t0; r = await make();
    ok(t + `60 documents, ${k - 300} pages: every page in its place`, r === JSON.stringify(want), `sheets found in ${t1} ms · ${(await p.textContent('#pmsg')).slice(-150)}`);

    await p.click('[data-lang=en]');
    const cyr = await p.evaluate(() => [...document.querySelectorAll('#b-qr *, #packInfo, #p-split option')].map((e) => (e.children.length ? '' : e.textContent)).join(' ').replace(/Документ \d+/g, ''));
    ok(t + 'English: no Cyrillic', !/[а-яіїєґ]/i.test(cyr), cyr.slice(0, 300));
    ok(t + 'no JS errors', w.errs.length === 0, w.errs.join(' | ')); ok(t + 'no external requests', w.ext.length === 0, w.ext.join(' '));
    await br.close();
  }
  srv.close();
}
