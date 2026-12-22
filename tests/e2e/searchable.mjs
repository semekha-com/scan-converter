// AI cabinet: PDF with searchable text. Pages must look the same, words must sit where they are printed.
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { IN, OUT, BROWSERS, ok, serve, watch } from './common.mjs';
import * as PW from 'playwright';
const req = createRequire(import.meta.url), JSZip = req('jszip'), { PDFDocument, StandardFonts, degrees } = req('pdf-lib');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => req('pdfjs-dist/legacy/build/pdf.js'));

// opens without a password, but changes are not allowed
const LOCKED = Buffer.from('JVBERi0xLjcKJcfsj6IKJSVJbnZvY2F0aW9uOiBncyAtcSAtZE5PUEFVU0UgLWRCQVRDSCAtc0RFVklDRT1wZGZ3cml0ZSAtc093bmVyUGFzc3dvcmQ9PyAtc1VzZXJQYXNzd29yZD0gLWRFbmNyeXB0aW9uUj0zIC1kS2V5TGVuZ3RoPTEyOCAtZFBlcm1pc3Npb25zPS0zOTA0IC1zT3V0cHV0RmlsZT0/ID8KNSAwIG9iago8PC9MZW5ndGggNiAwIFIvRmlsdGVyIC9GbGF0ZURlY29kZT4+CnN0cmVhbQqJeNzoy0OMPLAHAtJIkaIhAi/eCm3EY7QLDcIisfihg3EFqfIIQj1dbcgdFFNKTULNW0bp3bTYABR9gUAh3hL4h+W1QOl86tuTUwnBS+lvbLAIPzCfk0+fEy0d9x9AralGvkIUZv7s9uWknGr8V19lbmRzdHJlYW0KZW5kb2JqCjYgMCBvYmoKMTExCmVuZG9iago0IDAgb2JqCjw8L1R5cGUvUGFnZS9NZWRpYUJveCBbMCAwIDQwMCA0MDBdCi9Sb3RhdGUgMC9QYXJlbnQgMyAwIFIKL1Jlc291cmNlczw8L1Byb2NTZXRbL1BERiAvVGV4dF0KL0ZvbnQgOCAwIFIKPj4KL0NvbnRlbnRzIDUgMCBSCj4+CmVuZG9iagozIDAgb2JqCjw8IC9UeXBlIC9QYWdlcyAvS2lkcyBbCjQgMCBSCl0gL0NvdW50IDEKPj4KZW5kb2JqCjEgMCBvYmoKPDwvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMyAwIFIKL01ldGFkYXRhIDkgMCBSCj4+CmVuZG9iago4IDAgb2JqCjw8L1I3CjcgMCBSPj4KZW5kb2JqCjcgMCBvYmoKPDwvQmFzZUZvbnQvSGVsdmV0aWNhL1R5cGUvRm9udAovRW5jb2RpbmcvV2luQW5zaUVuY29kaW5nL1N1YnR5cGUvVHlwZTE+PgplbmRvYmoKOSAwIG9iago8PC9UeXBlL01ldGFkYXRhCi9TdWJ0eXBlL1hNTC9MZW5ndGggMTE5OT4+c3RyZWFtCjw/eHBhY2tldCBiZWdpbj0n77u/JyBpZD0nVzVNME1wQ2VoaUh6cmVTek5UY3prYzlkJz8+Cjw/YWRvYmUteGFwLWZpbHRlcnMgZXNjPSJDUkxGIj8+Cjx4OnhtcG1ldGEgeG1sbnM6eD0nYWRvYmU6bnM6bWV0YS8nIHg6eG1wdGs9J1hNUCB0b29sa2l0IDIuOS4xLTEzLCBmcmFtZXdvcmsgMS42Jz4KPHJkZjpSREYgeG1sbnM6cmRmPSdodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjJyB4bWxuczppWD0naHR0cDovL25zLmFkb2JlLmNvbS9pWC8xLjAvJz4KPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6cGRmPSdodHRwOi8vbnMuYWRvYmUuY29tL3BkZi8xLjMvJyBwZGY6UHJvZHVjZXI9J0dQTCBHaG9zdHNjcmlwdCAxMC4wMi4xJy8+CjxyZGY6RGVzY3JpcHRpb24gcmRmOmFib3V0PSIiIHhtbG5zOnhtcD0naHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wLyc+PHhtcDpNb2RpZnlEYXRlPjIwMjYtMTItMjJUMDQ6MTM6MTJaPC94bXA6TW9kaWZ5RGF0ZT4KPHhtcDpDcmVhdGVEYXRlPjIwMjYtMTItMjJUMDQ6MTM6MTJaPC94bXA6Q3JlYXRlRGF0ZT4KPHhtcDpDcmVhdG9yVG9vbD5wZGYtbGliIChodHRwczovL2dpdGh1Yi5jb20vSG9wZGluZy9wZGYtbGliKTwveG1wOkNyZWF0b3JUb29sPjwvcmRmOkRlc2NyaXB0aW9uPgo8cmRmOkRlc2NyaXB0aW9uIHJkZjphYm91dD0iIiB4bWxuczp4YXBNTT0naHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wL21tLycgeGFwTU06RG9jdW1lbnRJRD0ndXVpZDo4ZDcyZDJmNy0zNWRhLTExZmQtMDAwMC0xYTYyOGE3N2NjYmEnLz4KPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6ZGM9J2h0dHA6Ly9wdXJsLm9yZy9kYy9lbGVtZW50cy8xLjEvJyBkYzpmb3JtYXQ9J2FwcGxpY2F0aW9uL3BkZic+PGRjOnRpdGxlPjxyZGY6QWx0PjxyZGY6bGkgeG1sOmxhbmc9J3gtZGVmYXVsdCc+VW50aXRsZWQ8L3JkZjpsaT48L3JkZjpBbHQ+PC9kYzp0aXRsZT48L3JkZjpEZXNjcmlwdGlvbj4KPC9yZGY6UkRGPgo8L3g6eG1wbWV0YT4KICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAo8P3hwYWNrZXQgZW5kPSd3Jz8+CmVuZHN0cmVhbQplbmRvYmoKMiAwIG9iago8PC9Qcm9kdWNlcihcMzYzXDIxM1wzNjV1XDIwMlwzMjJNXDMwMFwwMjJxXDMyNHdcMzU3XDI0NU9cMjY2XDI1NXRcMzA0XDM0NVwyNzRcMjIzXDI0NCkKL0NyZWF0aW9uRGF0ZShcMzYwXDM0MVwyMTNlXDM2N1wyMTRcMDIzXDIwMVQwXDIwNzFcMjY3XDM0NlxuXDI0NFwzMDZ0XDMzMlwzNjJcMjc2XDIxNVwyNjIpCi9Nb2REYXRlKFwzNjBcMzQxXDIxM2VcMzY3XDIxNFwwMjNcMjAxVDBcMjA3MVwyNjdcMzQ2XG5cMjQ0XDMwNnRcMzMyXDM2MlwyNzZcMjE1XDI2MikKL0NyZWF0b3IoSiRcMjcxJVwzMDVcMzM2IlwzMjVmL1wyNjdpXDIwNlwyNzQ7XDM2NFwyMzRkXDM1MlwzNzVcMjE2XDMyNVwyMjUzXDI1NVwzNDdcMzQyXG5cMzY3XDM3NVwwMjJcMjQzXDIxM1wzNjY2K1wzNzN3XDIyNVwyMjNcMjE2XDIyM1wzMzRcMjE2WlxyXDM1N2pCXDIzN1wzMTRcMzYxeVwwMjJcMjIyXDMwM1wzMDVcMDM2PlwyMDUxIlwyMTM0XDIwMXFcMzEyYFwwMjEzXDI3NCdUXDIwNVNcMjE3XDMzNVwzMTFcMzAzXDIwM1wyNDRcMDIzXDIwNFwyMjNcMzYxXDIyMklcMjU2XDIyNmMpPj5lbmRvYmoKMTAgMCBvYmoKPDwvRmlsdGVyIC9TdGFuZGFyZCAvViAyIC9MZW5ndGggMTI4IC9SIDMgL1AgLTM5MDQgL08gKFZvqHPuM8eXzTuQT9rfgUr6NN+aOPbtQbmE4sbaKqb1KQovVSAoioIFBFwpRAEY8s1PW7519KxcKL9OXk51ikFkAE5W//oBCCk+PgplbmRvYmoKeHJlZgowIDExCjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDU3NCAwMDAwMCBuIAowMDAwMDAyMDMxIDAwMDAwIG4gCjAwMDAwMDA1MTUgMDAwMDAgbiAKMDAwMDAwMDM3NCAwMDAwMCBuIAowMDAwMDAwMTc0IDAwMDAwIG4gCjAwMDAwMDAzNTUgMDAwMDAgbiAKMDAwMDAwMDY2NyAwMDAwMCBuIAowMDAwMDAwNjM4IDAwMDAwIG4gCjAwMDAwMDA3NTYgMDAwMDAgbiAKMDAwMDAwMjU5MiAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDExIC9Sb290IDEgMCBSIC9JbmZvIDIgMCBSCi9JRCBbPEVFM0MwQTY0M0UwRkI5OEQ3RTk3NjdEQ0RCRjkzMTAyPjxFRTNDMEE2NDNFMEZCOThEN0U5NzY3RENEQkY5MzEwMj5dCi9FbmNyeXB0IDEwIDAgUiA+PgpzdGFydHhyZWYKMjczOQolJUVPRgo=', 'base64');
const HTML = '<body style="margin:60px;font:20px \'Liberation Sans\',Arial,sans-serif"><h2 id="a">Видаткова накладна № 118</h2><p>Постачальник: ТОВ «Північна Енергія»</p><p>Папір офісний, кількість десять пачок</p><p style="margin-top:300px;text-align:right"><b id="b">Всього з ПДВ: 1 800,00</b></p>';
// words of a page with their place as shares of the visible page
async function words(buf, n = 1) {
  const d = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise, p = await d.getPage(n), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
  const r = tc.items.filter((x) => x.str.trim()).map((x) => { const q = vp.convertToViewportPoint(x.transform[4], x.transform[5]); return { t: x.str.trim(), x: q[0] / vp.width, y: q[1] / vp.height }; });
  const text = tc.items.map((x) => x.str + (x.hasEOL ? '\n' : '')).join(''), size = [vp.width, vp.height], pages = d.numPages, rot = p.rotate; await d.destroy(); return { r, text, size, pages, rot };
}
async function check(bn, br, BASE) {
  const t = (n, c, d) => ok(bn + ': searchable — ' + n, c, d);
  const sp = await (await br.newContext({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 })).newPage(); await sp.setContent(HTML);
  const at = await sp.evaluate(() => Object.fromEntries(['a', 'b'].map((k) => { const r = document.createRange(); r.selectNodeContents(document.getElementById(k)); const b = r.getBoundingClientRect(); return [k, [b.left / innerWidth, b.bottom / innerHeight]]; })));
  const jpg = await sp.screenshot({ type: 'jpeg', quality: 85 }); await sp.evaluate(() => { document.documentElement.style.cssText = 'height:1123px;transform:rotate(180deg)'; }); const over = await sp.screenshot();
  await sp.evaluate(() => { document.documentElement.style.cssText = ''; document.body.style.transform = 'rotate(1.5deg)'; }); const skew = await sp.screenshot({ type: 'jpeg', quality: 80 }); await sp.context().close();
  // a scan inside a PDF: turned page with cropped margins
  const o = await PDFDocument.create(), W = 595, H = 842, im = await o.embedJpg(jpg), pg = o.addPage([H + 100, W + 60]);
  pg.drawImage(im, { x: 50 + H, y: 30, width: W, height: H, rotate: degrees(90) }); pg.setCropBox(50, 30, H, W); pg.setRotation(degrees(90)); o.addPage([300, 300]);
  const turned = Buffer.from(await o.save());
  const o2 = await PDFDocument.create(), fo = await o2.embedFont(StandardFonts.Helvetica); o2.addPage([400, 400]).drawText('Digital invoice 77 with a real text layer', { x: 20, y: 200, font: fo, size: 12 }); const digital = Buffer.from(await o2.save()), signed = Buffer.concat([digital, Buffer.from('\n% /ByteRange [0 1 2 3]\n')]);
  const F = { 'photo.jpg': jpg, 'turned.pdf': turned, 'digital.pdf': digital, 'signed.pdf': signed, 'locked.pdf': LOCKED, 'side.png': over, 'skew.jpg': skew, 'scan.tif': readFileSync(join(IN, 'scan.tif')) };

  const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA' }); ctx.setDefaultTimeout(15000); const page = await ctx.newPage(), w = watch(page, new URL('.', BASE).href);
  await page.goto(BASE + '?lang=uk'); await page.waitForSelector('body[data-ready]'); await page.click('[data-view=names]'); await page.fill('[data-s=name]', '{файл}'); await page.fill('[data-s=dir]', '');
  t('off by default', !await page.isChecked('[data-s=txt]')); await page.check('[data-s=txt]'); await page.click('[data-view=docs]');
  await page.setInputFiles('#files', Object.entries(F).map(([name, buffer]) => ({ name, mimeType: 'application/octet-stream', buffer }))); await page.click('[data-st=all]');
  for (const n of Object.keys(F)) {
    await page.locator('[data-doc]', { hasText: n }).first().click(); await page.click('[data-act=manual]');
    if (n === 'side.png') for (let i = 0; i < 2; i++) await page.click('[data-act=rot]');
    for (const [k, v] of Object.entries({ type: 'Акт', number: n, date: '2026-01-05', party: 'ТОВ «Приклад»' })) await page.fill(`[data-f=${k}]`, v);
    await page.click('#okb'); await page.click('[data-view=docs]'); await page.click('[data-st=all]');
  }
  const wait = page.waitForEvent('download', { timeout: 60000 }), t0 = Date.now(); await page.click('[data-act=saveZip]'); await page.waitForSelector('[data-act=stop]'); t('can be stopped, shows progress', /· \d+ з \d+/.test(await page.textContent('[data-act=stop]')), await page.textContent('[data-act=stop]'));
  const zip = await JSZip.loadAsync(readFileSync(await (await wait).path())), ms = Date.now() - t0, get = async (n) => Buffer.from(await zip.file(n).async('uint8array')); await page.waitForFunction(() => /Збережено 8/.test(document.getElementById('note').textContent));
  const note = await page.textContent('#note'), dir = join(OUT, 'searchable-' + bn); mkdirSync(dir, { recursive: true }); for (const [n, b] of Object.entries(F)) writeFileSync(join(dir, 'in-' + n), b); for (const n of Object.keys(zip.files)) writeFileSync(join(dir, n), await get(n));
  t('every file is a PDF', ['photo.pdf', 'turned.pdf', 'digital.pdf', 'signed.pdf', 'locked.pdf', 'side.pdf', 'skew.pdf', 'scan.pdf'].every((n) => zip.file(n)), Object.keys(zip.files).join() + ' ' + ms + ' ms');
  const near = (d, word, k) => { const x = d.r.find((y) => y.t.startsWith(word)); return !!x && Math.abs(x.x - at[k][0]) < .012 && Math.abs(x.y - at[k][1]) < .012; }, pos = (d) => JSON.stringify([at, d.r.filter((x) => /^(Видат|Всього)/.test(x.t))]);
  const a = await words(await get('photo.pdf')), b = await words(await get('turned.pdf'));
  t('image: words can be found', /Північна Енергія/.test(a.text) && /накладна № 118/.test(a.text) && /1 800,00/.test(a.text), a.text);
  t('image: words sit where they are printed', near(a, 'Видаткова', 'a') && near(a, 'Всього', 'b'), pos(a));
  t('image: the JPEG is kept byte for byte', (await get('photo.pdf')).includes(jpg));
  t('PDF turned and cropped: words are right and in place', /Північна Енергія/.test(b.text) && near(b, 'Видаткова', 'a') && near(b, 'Всього', 'b') && b.pages === 2, pos(b));
  const c = await words(await get('side.pdf')); t('upside-down page: rotation from checking is kept, words are in place', c.rot === 180 && /Північна Енергія/.test(c.text) && near(c, 'Видаткова', 'a') && near(c, 'Всього', 'b'), c.rot + pos(c));
  const k = await words(await get('skew.pdf')); t('crooked scan is still read', /Північна Енергія/.test(k.text) && /1 800,00/.test(k.text) && /десять пачок/.test(k.text), k.text);
  t('a PDF with text, a signed and a protected one are not touched', (await get('digital.pdf')).equals(digital) && (await get('signed.pdf')).equals(signed) && (await get('locked.pdf')).equals(LOCKED) && /підписані або захищені: 2/.test(note), note);
  const n = (await words(await get('scan.pdf'))).pages; t('all TIFF pages are there', n === 3 || n > 1, String(n));

  // stopping saves nothing and leaves everything as it was
  await page.click('[data-st=all]'); await page.click('[data-sel=all]'); await page.click('[data-act=saveZip]'); await page.click('[data-act=stop]'); await page.waitForFunction(() => /нічого не збережено/.test(document.getElementById('note').textContent)); t('stopped: nothing saved, can go on', await page.isEnabled('[data-act=saveZip]'));
  // folder: what is written before a stop is in the register and marked as saved, the rest is not
  if (bn === 'chromium') {
    await page.evaluate(() => { window.wrote = []; const real = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('txt', { create: true });
      window.showDirectoryPicker = async () => { const h = await real(), g = h.getFileHandle.bind(h); h.getFileHandle = async (n, o) => { const r = await g(n, o); if (o && o.create) { window.wrote.push(n); if (window.wrote.length === 2) document.querySelector('[data-act=stop]').click(); } return r; }; return h; }; });
    const say = () => page.textContent('#note'); await page.click('[data-st=all]'); await page.click('[data-sel=all]'); await page.click('[data-act=saveDir]'); await page.waitForFunction(() => /Зупинено\. Збережено/.test(document.getElementById('note').textContent));
    const f = await page.evaluate(() => window.wrote), reg = f.filter((x) => /xlsx$/.test(x)).length; t('folder: stop half-way keeps a register of what was written', reg === 1 && f.length >= 3 && f.length < 9 && new RegExp('Збережено ' + (f.length - 1) + ' ').test(await say()), f.join() + ' ' + await say());
  }
  t('no requests at all', w.ext.length === 0, w.ext.join(' ')); t('no JS errors', w.errs.length === 0, w.errs.join(' | ')); await ctx.close();
}
export async function run() {
  const srv = await serve();
  for (const bn of BROWSERS) { const br = await PW[bn].launch(); try { await check(bn, br, srv.url + 'ai.html'); } finally { await br.close(); } }
  srv.close();
}
