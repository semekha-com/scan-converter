// Interface behaviour: network ban, confirmations, preview per section, theme, contrast, keyboard.
import { join } from 'node:path';
import { IN, OUT, FILE_URL, BROWSERS, ok } from './common.mjs';
import { chromium, firefox, webkit } from 'playwright';
const BASE = process.env.BASE || FILE_URL;
const VIEWS = ['split-files', 'split-dir', 'pdf-files', 'pdf-dir', 'history', 'settings'];
const PDF_IN = ['scan.tif', 'doc.pdf', 'photo.png'].map((f) => join(IN, f));

// contrast ratio of an element's text against its own background
const contrast = (page, sel) => page.locator(sel).evaluate((el) => {
  const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const s = getComputedStyle(el), [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
});

export async function run() {
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch();
    let ctx = await br.newContext({ acceptDownloads: true, locale: 'en-US' }), page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(BASE); await page.waitForTimeout(500);

    // preview stays in the section that made it, even if the user leaves while files are being split
    await page.setInputFiles('#file', [join(IN, 'scan.tif'), join(IN, 'doc.pdf')]);
    await page.click('[data-view="pdf-files"]');
    await page.waitForFunction(() => /^Done/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
    ok(bn + ': preview does not leak into another section', await page.evaluate(() => document.getElementById('pvBox').hidden));
    await page.click('[data-view="split-files"]');
    ok(bn + ': preview kept in its own section', await page.evaluate(() => !document.getElementById('pvBox').hidden));

    // PDF pages: focus follows a moved page, clearing needs a second click
    await page.click('[data-view="pdf-files"]'); await page.setInputFiles('#pfile', PDF_IN);
    await page.waitForFunction(() => document.querySelectorAll('#pages .pc img').length === 6 && /KB|MB/.test(document.getElementById('est').textContent), null, { timeout: 60000 });
    await page.focus('#pages [data-i="1"][data-a="r"]'); await page.keyboard.press('Enter');
    const f = await page.evaluate(() => document.activeElement.dataset.i + document.activeElement.dataset.a);
    ok(bn + ': focus follows the moved page', f === '2r', f);
    // starting right after a change must not leave the estimate on "calculating…"
    await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#pmake')]);
    const est = await page.waitForFunction(() => /KB|MB/.test(document.getElementById('est').textContent), null, { timeout: 30000 }).then(() => true, () => false);
    ok(bn + ': estimate finishes after the PDF is made', est, await page.textContent('#est'));
    await page.click('#pclr');
    ok(bn + ': first Clear click only asks', await page.locator('#pages .pc').count() === 6 && /Confirm/.test(await page.textContent('#pclr')), await page.textContent('#pclr'));
    await page.click('#pclr');
    ok(bn + ': second Clear click clears', await page.locator('#pages .pc').count() === 0 && await page.textContent('#pclr') === 'Clear', await page.textContent('#pclr'));

    // a confirmation that timed out must still follow the interface language
    await page.click('[data-view="settings"]'); await page.click('#c-rst');
    await page.waitForFunction(() => document.getElementById('c-rst').textContent === 'Reset to defaults', null, { timeout: 8000 });
    await page.click('[data-lang=uk]');
    ok(bn + ': button translated after a timed-out confirmation', await page.textContent('#c-rst') === 'Скинути до стандартних', await page.textContent('#c-rst'));

    // theme: saved, and readable in the dark
    for (const t of ['light', 'dark']) {
      await page.selectOption('#s-theme', t);
      const c = await contrast(page, '#nav [aria-current=page]');
      ok(bn + ': ' + t + ' theme — current section readable', c >= 4.5, c.toFixed(2) + ':1');
    }
    await page.reload(); await page.waitForTimeout(400);
    ok(bn + ': theme remembered', await page.getAttribute('html', 'data-theme') === 'dark');
    if (bn === 'chromium') await page.screenshot({ path: join(OUT, 'shots', 'uk-dark.png') });
    ok(bn + ': no JS errors', errs.length === 0, errs.join(' | '));

    // the page itself forbids the network (checked last: the browser logs each refusal as an error)
    const net = await page.evaluate(async () => {
      const seen = []; document.addEventListener('securitypolicyviolation', (e) => seen.push(e.effectiveDirective));
      const f = await fetch('https://example.com/').then(() => 'open', () => 'blocked');
      const i = await new Promise((r) => { const im = new Image(); im.onload = () => r('open'); im.onerror = () => r('blocked'); im.src = 'https://example.com/x.png'; });
      const s = await new Promise((r) => { const el = document.createElement('script'); el.onload = () => r('open'); el.onerror = () => r('blocked'); el.src = 'https://example.com/x.js'; document.head.append(el); });
      await new Promise((r) => setTimeout(r, 200));
      return { r: [f, i, s].join(), d: [...new Set(seen)].map((x) => x.replace(/-elem$/, '')).sort().join() };
    });
    ok(bn + ': network blocked by the page', net.r === 'blocked,blocked,blocked' && net.d === 'connect-src,img-src,script-src', net.r + ' · ' + net.d);
    await ctx.close();

    // narrow screen, both languages: no sideways scroll, every section reachable
    ctx = await br.newContext({ viewport: { width: 380, height: 780 }, locale: 'uk-UA' }); page = await ctx.newPage(); await page.goto(BASE);
    for (const lang of ['uk', 'en']) {
      await page.click(`[data-lang=${lang}]`); let wide = [];
      for (const v of VIEWS) { await page.click(`[data-view="${v}"]`); if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(v); }
      ok(bn + ': 380 px fits — ' + lang, wide.length === 0, wide.join());
    }
    await br.close();
  }
}
