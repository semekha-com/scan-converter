// Page tools of "Merge into PDF": dragging, undo, two-sided scans, empty and turned pages.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PDFDocument } from 'pdf-lib/dist/pdf-lib.esm.js';
import { REPO, IN, OUT, BROWSERS, ok, serve, watch } from './common.mjs';

const FIX = join(REPO, 'tests/e2e/fixtures/');
// n small one-colour pages with the number on them, as one PDF
async function numbered(n, name, shift = 0) {
  const d = await PDFDocument.create();
  for (let i = 1; i <= n; i++) d.addPage([200, 280]).drawText(String(i + shift), { x: 70, y: 120, size: 60 });
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) };
}
// pages drawn by the browser: text (turned by `turn` quarters clockwise), an empty one with dust and punch holes, a page number only
const drawn = (page, list) => page.evaluate((list) => list.map(([kind, turn]) => {
  const W = 1240, H = 1754, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = turn % 2 ? H : W; c.height = turn % 2 ? W : H; x.fillStyle = '#fdfcf8'; x.fillRect(0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2); x.rotate(turn * Math.PI / 2); x.translate(-W / 2, -H / 2); x.fillStyle = '#222';
  if (kind === 'text') { x.font = '24px "Liberation Serif", "Times New Roman", serif'; for (let i = 0; i < 24; i++) x.fillText(`${i + 1}. Видаткова накладна від постачальника, кількість ${i * 7 + 3}, разом до сплати`, 130, 200 + i * 48); }
  if (kind === 'empty') { for (let i = 0; i < 40; i++) x.fillRect((i * 397) % W, (i * 743) % H, 2, 2); for (const y of [640, 1110]) { x.beginPath(); x.arc(72, y, 17, 0, 7); x.fill(); } }
  if (kind === 'number') { x.font = '24px serif'; x.fillText('12', W / 2, H - 100); }
  return c.toDataURL('image/png').split(',')[1];
}), list).then((r) => r.map((b, i) => ({ name: `p${i + 1}.png`, mimeType: 'image/png', buffer: Buffer.from(b, 'base64') })));

export async function run() {
  const srv = await serve();
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch(), t = bn + ': pages — ', url = srv.url + 'index.html';
    const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA', viewport: { width: 1280, height: 900 } }), p = await ctx.newPage(), w = watch(p, url);
    await p.goto(url); await p.click('[data-view="pdf-files"]');
    const order = () => p.evaluate(() => [...document.querySelectorAll('#pages .cap')].map((c) => /с\.(\d+)/.exec(c.textContent)?.[1] || c.textContent).join());
    const add = async (files, n) => { await p.setInputFiles('#pfile', files); await p.waitForFunction((n) => document.querySelectorAll('#pages .pc img').length === n, n, { timeout: 30000 }); };
    const clear = async () => { await p.click('#pclr'); await p.click('#pclr'); };
    const box = (i) => p.locator('#pages .pc .th').nth(i).boundingBox();
    const drag = async (from, to, side, drop = true) => {
      await p.locator('#pages .pc').nth(Math.max(from, to)).scrollIntoViewIfNeeded(); const a = await box(from), b = await box(to);
      await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
      await p.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 4); await p.mouse.move(b.x + b.width * side, b.y + b.height / 2, { steps: 5 });
      if (drop) await p.mouse.up();
    };

    // dragging with the mouse
    await add(await numbered(6, 'six.pdf'), 6);
    await drag(0, 3, 0.8); let o = await order();
    ok(t + 'drag forward', o === '2,3,4,1,5,6', o);
    await drag(5, 0, 0.2); o = await order();
    ok(t + 'drag to the start', o === '6,2,3,4,1,5', o);
    await drag(2, 2, 0.7); o = await order();
    ok(t + 'dropped in its own place: no change', o === '6,2,3,4,1,5', o);
    await drag(1, 4, 0.8, false); await p.keyboard.press('Escape'); await p.mouse.up(); o = await order();
    ok(t + 'Escape cancels a drag', o === '6,2,3,4,1,5' && await p.locator('.pc.drag, .pc.to-l, .pc.to-r').count() === 0, o);
    // a finger: holding starts a drag, a quick move is scrolling
    const touch = (hold) => p.evaluate(async (hold) => {
      const c = [...document.querySelectorAll('#pages .th')], a = c[0].getBoundingClientRect(), b = c[2].getBoundingClientRect();
      const ev = (type, r, k) => c[0].dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', clientX: r.left + r.width * k, clientY: r.top + r.height / 2, button: 0 }));
      ev('pointerdown', a, 0.5); await new Promise((r) => setTimeout(r, hold)); ev('pointermove', b, 0.4); ev('pointermove', b, 0.8); ev('pointerup', b, 0.8);
    }, hold);
    await touch(20); o = await order(); ok(t + 'touch: a quick move does not reorder', o === '6,2,3,4,1,5', o);
    await touch(500); o = await order(); ok(t + 'touch: hold and drag', o === '2,3,6,4,1,5', o);

    // undo and redo of every action
    await p.click('#pundo'); await p.click('#pundo'); o = await order(); ok(t + 'undo twice', o === '2,3,4,1,5,6', o);
    await p.click('#predo'); o = await order(); ok(t + 'redo', o === '6,2,3,4,1,5', o);
    await p.click('#pundo'); await p.keyboard.press('Control+z'); o = await order(); ok(t + 'Ctrl+Z', o === '1,2,3,4,5,6' && await p.isDisabled('#predo') === false, o);
    await p.keyboard.press('Control+Shift+z'); o = await order(); ok(t + 'Ctrl+Shift+Z', o === '2,3,4,1,5,6', o);
    await p.click('#pages [data-i="0"][data-a="x"]'); await p.click('#pages [data-i="0"][data-a="o"]'); await p.click('#pages [data-i="0"][data-a="r"]');
    const deg = () => p.evaluate(() => [...document.querySelectorAll('#pages .th img')].map((i) => +/rotate\((\d+)/.exec(i.style.transform)[1]).join());
    ok(t + 'delete, rotate, move', await order() === '4,3,1,5,6' && await deg() === '0,90,0,0,0', await order() + ' ' + await deg());
    for (let i = 0; i < 3; i++) await p.click('#pundo');
    ok(t + 'undo delete, rotation and move', await order() === '2,3,4,1,5,6' && await deg() === '0,0,0,0,0,0', await order() + ' ' + await deg());
    await p.click('#pages [data-i="0"][data-a="l"]', { force: true }).catch(() => {});
    await p.click('#psort'); o = await order(); await p.click('#pundo');
    ok(t + 'undo sorting', o === '1,2,3,4,5,6' && await order() === '2,3,4,1,5,6', o);
    await add(await numbered(2, 'two.pdf'), 8); await p.click('#pundo'); o = await order();
    ok(t + 'undo adding files', o === '2,3,4,1,5,6' && /з 1 файлу/.test(await p.textContent('#pinfo')), o + ' ' + await p.textContent('#pinfo'));
    await p.evaluate(() => { const g = document.getElementById('p-name').closest('details'); if (g) g.open = true; }); await p.focus('#p-name'); await p.keyboard.press('Control+z');
    ok(t + 'Ctrl+Z in a text field leaves the pages alone', await order() === o && await p.evaluate(() => document.activeElement.id) === 'p-name', await order());
    await clear(); ok(t + 'clearing resets the undo history', await p.isHidden('#ptools'));

    // two-sided scans
    await add(await numbered(6, 'six.pdf'), 6); await p.click('#pduplex');
    ok(t + 'two-sided: halves are named', /1–3.*4–6/.test(await p.textContent('#dupInfo')), await p.textContent('#dupInfo'));
    await p.click('#dupGo'); o = await order(); ok(t + 'two-sided: flipped stack', o === '1,6,2,5,3,4', o);
    await p.click('#pundo'); await p.click('#pduplex'); await p.selectOption('#dupRev', 'same'); await p.click('#dupGo'); o = await order();
    ok(t + 'two-sided: same order', o === '1,4,2,5,3,6', o);
    await clear(); await add([await numbered(4, 'front.pdf'), await numbered(2, 'back.pdf')], 6); await p.click('#pduplex');
    ok(t + 'two-sided: unequal files are refused', await p.isDisabled('#dupGo') && /порівну/.test(await p.textContent('#dupInfo')), await p.textContent('#dupInfo'));
    await clear();

    // empty and turned pages
    await add(await drawn(p, [['text', 0], ['empty', 0], ['text', 2], ['text', 1], ['number', 0], ['text', 3]]), 6);
    const t0 = Date.now(); await p.click('#pcheck');
    await p.waitForFunction(() => /Знайдено|не знайдено/.test(document.getElementById('pmsg').textContent), null, { timeout: 60000 }).catch(() => {});
    const marks = () => p.evaluate(() => [...document.querySelectorAll('#pages .pc')].map((c) => c.querySelector('.mk')?.textContent || '-').join());
    let m = await marks();
    ok(t + 'finds the empty and the turned pages', m === '-,Порожня?,Повернута?,Повернута?,-,Повернута?', `${m} · ${Date.now() - t0} ms · ${await p.textContent('#pmsg')}`);
    if (bn === 'chromium') await p.screenshot({ path: join(OUT, 'shots', 'uk-pages.png'), fullPage: true });
    await p.click('#pturn'); ok(t + 'turns pages upright', await deg() === '0,0,180,270,0,90' && await marks() === '-,Порожня?,-,-,-,-', await deg());
    await p.click('#pdelb'); ok(t + 'removes empty pages', await p.locator('#pages .pc').count() === 5 && await p.isHidden('#pfound'));
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#pmake')]);
    const pdf = await PDFDocument.load(readFileSync(await d.path())), up = pdf.getPages().map((g) => { const s = g.getSize(); return (g.getRotation().angle % 180 ? s.width > s.height : s.height > s.width) ? 1 : 0; }).join('');
    ok(t + 'PDF has 5 upright pages', up === '11111', up);
    await p.click('#pundo'); await p.click('#pundo'); m = await marks();
    ok(t + 'undo brings the page and the marks back', m === '-,Порожня?,Повернута?,Повернута?,-,Повернута?', m);
    await clear(); await add([join(IN, 'doc.pdf'), FIX + 'skew.tif', FIX + 'g4.tif', FIX + 'pale.tif'], 8); await p.click('#pcheck');
    await p.waitForFunction(() => /Знайдено|не знайдено/.test(document.getElementById('pmsg').textContent), null, { timeout: 60000 }).catch(() => {});
    ok(t + 'ordinary PDF and TIFF scans: nothing marked', /не знайдено/.test(await p.textContent('#pmsg')), await p.textContent('#pmsg'));

    // nothing left in the wrong language
    await p.click('[data-lang=en]'); await p.click('#pduplex');
    const cyr = await p.evaluate(() => [...document.querySelectorAll('#w-pdf *')].filter((e) => !e.children.length && /[а-яіїєґ]/i.test(e.textContent + (e.title || '') + (e.getAttribute('aria-label') || ''))).map((e) => e.textContent || e.title).join(' | '));
    ok(t + 'English: no Cyrillic', !cyr.replace(/[^а-яіїєґ]/gi, '') , cyr);
    // phone
    await p.setViewportSize({ width: 380, height: 780 });
    ok(t + '380 px fits', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (bn === 'chromium') await p.screenshot({ path: join(OUT, 'shots', 'en-pages-phone.png'), fullPage: true });
    ok(t + 'no JS errors', w.errs.length === 0, w.errs.join(' | ')); ok(t + 'no external requests', w.ext.length === 0, w.ext.join(' '));
    await br.close();
  }
  srv.close();
}
