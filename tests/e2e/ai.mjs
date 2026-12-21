// AI cabinet (ai.html) against a stand-in for the model API: no key, no real requests.
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { IN, OUT, FILE_URL, BROWSERS, ok, watch } from './common.mjs';
import { chromium, firefox, webkit } from 'playwright';
const JSZip = createRequire(import.meta.url)('jszip');
const BASE = (process.env.BASE || FILE_URL).replace(/index\.html$/, '').replace(/\/?$/, '/') + 'ai.html';
const KEY = 'sk-ant-test-0000000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access, content-type', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const f = (value, sure = true, box = [100, 100, 400, 140], page = 1) => ({ value, page, box, sure });
const GOOD = { type: f('Акт'), number: f('45/2'), date: f('2026-12-14'), party: f('ТОВ «Приклад <b>x</b>»'), code: f('14360570'), net: f('1000.00'), vat: f('200.00'), total: f('1200.00', true, [500, 900, 700, 940], 2) };
const reply = (o, stop_reason = 'end_turn') => ({ status: 200, body: { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(o) }], stop_reason, usage: { input_tokens: 7000, output_tokens: 1000 } } });
const error = (status, type, message, details, headers) => ({ status, headers, body: { type: 'error', error: { type, message, details } } });

export async function run() {
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch(), ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA', viewport: { width: 1360, height: 900 } });
    const page = await ctx.newPage(), t = (n, c, d) => ok(bn + ': ai — ' + n, c, d), w = watch(page, BASE);
    const queue = [], seen = [];
    await page.route('https://api.anthropic.com/**', async (route) => {
      const q = route.request();
      if (q.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });
      seen.push({ url: q.url(), h: await q.allHeaders(), b: q.postDataJSON() });
      const r = queue.shift() || reply(GOOD);
      if (r.hang) return; // never answers
      await route.fulfill({ status: r.status, headers: { ...CORS, ...r.headers, 'content-type': 'application/json' }, body: JSON.stringify(r.body) });
    });
    const text = (s) => page.textContent(s), val = (id) => page.inputValue(`[data-f=${id}]`);
    const add = (...n) => page.setInputFiles('#files', n.map((x) => join(IN, x)));
    const idle = async () => { await page.waitForTimeout(150); await page.waitForFunction(() => document.querySelector('[data-act=run]') && !document.querySelector('.dot.work'), null, { timeout: 60000 }); };
    const read = async (...r) => { queue.push(...r); await page.click('[data-act=run]'); await idle(); };
    const clear = async () => { await page.click('[data-act=clear]'); await page.click('[data-act=clear]'); };
    page.on('dialog', (d) => d.accept());
    await page.goto(BASE);

    // key
    await add('scan.tif'); await page.click('[data-act=run]');
    t('no key: goes to Connection, sends nothing', await page.isVisible('#key') && seen.length === 0);
    await page.fill('#key', KEY); await read0();
    async function read0() { queue.push({ status: 200, body: { id: 'claude-opus-5-6' } }); await page.click('[data-act=ktest]'); await page.waitForFunction(() => /працює/.test(document.getElementById('kmsg').textContent)); }
    t('key check asks only about the model', seen.length === 1 && seen[0].url.endsWith('/v1/models/claude-opus-5-6') && !seen[0].b, seen.map((s) => s.url).join());
    t('key kept in the tab only', await page.evaluate((k) => sessionStorage.getItem('sc_ai_key') === k && !JSON.stringify(localStorage).includes(k), KEY));
    await page.check('#keep'); const kept = await page.evaluate(() => localStorage.getItem('sc_ai_key')); await page.uncheck('#keep');
    t('key saved on disk only while the box is ticked', kept === KEY && await page.evaluate(() => !localStorage.getItem('sc_ai_key')));

    // consent
    seen.length = 0; await page.click('[data-view=queue]'); await page.click('[data-act=run]');
    t('asks before sending', await page.isVisible('#ask') && /api\.anthropic\.com/.test(await text('#ask')) && seen.length === 0);
    await page.click('#askN'); await page.waitForTimeout(150);
    t('cancel sends nothing', seen.length === 0 && await page.locator('.dot.new').count() === 1);
    queue.push(reply(GOOD)); await page.click('[data-act=run]'); await page.click('#askY'); await idle();

    // request
    const b = seen[0].b, imgs = b.messages[0].content.filter((c) => c.type === 'image');
    t('request: model, schema, two pages', b.model === 'claude-opus-5-6' && imgs.length === 2 && imgs[0].source.media_type === 'image/jpeg' && b.output_config.format.schema.required.length === 8 && b.output_config.effort === 'medium', JSON.stringify(b.output_config).slice(0, 200));
    t('request: browser headers', seen[0].h['anthropic-dangerous-direct-browser-access'] === 'true' && seen[0].h['x-api-key'] === KEY && seen[0].h['anthropic-version'] === '2026-10-21');
    t('file name is not sent', !/scan\.tif/.test(JSON.stringify(b)));

    // review
    t('first document of a counterparty waits for a person', await page.locator('.dot.review').count() === 1 && /перший документ/.test(await text('#i-party')), await text('#form'));
    t('scanned text is shown as text', await val('party') === 'ТОВ «Приклад <b>x</b>»' && await page.locator('#list b b, #oname b').count() === 0);
    await page.focus('[data-f=total]');
    t('field shows its place on the right page', await page.locator('.mk').count() === 1 && await page.getAttribute('[data-pg="1"]', 'aria-pressed') === 'true');
    t('name built from fields', /Приклад -b-x-b-_Акт_45-2_2026-12-14\.tif/.test(await text('#oname')), await text('#oname'));
    await page.fill('[data-f=date]', '2026-02-30');
    t('impossible date blocks confirming', await page.isDisabled('#okb') && /справжня дата/.test(await text('#i-date')));
    await page.fill('[data-f=date]', '2026-12-14'); await page.fill('[data-f=code]', '14360571');
    t('wrong check digit is caught', /контрольна цифра/.test(await text('#i-code')));
    await page.fill('[data-f=code]', '31316718'); const c2 = await text('#i-code'); await page.fill('[data-f=code]', '14360570');
    t('valid codes pass', c2 === '' && await text('#i-code') === '');
    await page.fill('[data-f=total]', '1 300,00');
    t('totals that do not add up are caught', /не дорівнює/.test(await text('#i-total')));
    await page.fill('[data-f=total]', '1 200,00'); await page.fill('[data-f=party]', 'ТОВ «Приклад»');
    if (bn === 'chromium') { await page.focus('[data-f=party]'); await page.screenshot({ path: join(OUT, 'shots', 'ai-review.png') }); }
    await page.keyboard.press('Control+Enter');
    t('confirmed from the keyboard', await page.locator('.dot.done').count() === 1);

    // second and third documents: known counterparty, duplicate
    await add('doc.pdf'); await read(reply({ ...GOOD, number: f('46') }));
    t('known counterparty, all checks pass: ready without a person', await page.locator('.dot.ready').count() === 1, await text('#list'));
    await add('photo.png'); await read(reply({ ...GOOD, date: f('2026-12-14', false) }));
    await page.click('[data-doc="3"]');
    t('duplicate and unsure value go to review', /уже є: scan\.tif/.test(await text('#i-number')) && /не певна/.test(await text('#i-date')));
    t('one-page file sends one image', seen.at(-1).b.messages[0].content.filter((c) => c.type === 'image').length === 1);

    // export
    let [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=saveZip]')]);
    const z = await JSZip.loadAsync(readFileSync(await dl.path())), names = Object.keys(z.files).filter((n) => !z.files[n].dir).sort();
    t('ZIP: checked files in folders plus the register', names.length === 3 && names[0] === 'Приклад/2026/Приклад_Акт_45-2_2026-12-14.tif' && names[1] === 'Приклад/2026/Приклад_Акт_46_2026-12-14.pdf' && /^реєстр_.*xlsx$/.test(names[2]), names.join());
    t('originals are untouched', Buffer.compare(await z.file(names[0]).async('nodebuffer'), readFileSync(join(IN, 'scan.tif'))) === 0);
    const sheet = await (await JSZip.loadAsync(await z.file(names[2]).async('nodebuffer'))).file('xl/worksheets/sheet1.xml').async('string');
    t('register has fields and notes', /<v>1200<\/v>/.test(sheet) && /уже є/.test(sheet));
    t('says what was not saved', /Не збережено 1/.test(await text('#note')), await text('#note'));

    // spending
    const use = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('sc_ai_use')))[0]);
    t('spending counted', use.n === 3 && Math.abs(use.usd - 0.144) < 1e-9, JSON.stringify(use));
    await page.click('[data-view=spend]'); await page.fill('[data-s=limit]', '0.15'); await page.locator('[data-s=limit]').blur(); await page.click('[data-view=queue]');
    const before = seen.length; await add('doc.pdf'); await page.click('[data-act=run]'); await page.waitForFunction(() => /ліміт/.test(document.getElementById('note').textContent));
    t('daily limit stops reading', seen.length === before);
    await page.click('[data-view=spend]'); await page.fill('[data-s=limit]', '50'); await page.locator('[data-s=limit]').blur(); await page.click('[data-view=queue]');

    // failures
    let n0 = seen.length; await read(error(529, 'overloaded_error', 'x', null, { 'retry-after': '1' }), reply(GOOD));
    t('overload is retried', seen.length === n0 + 2 && await page.locator('.dot.err').count() === 0);
    await clear();
    await add('photo.png'); await read(reply({}, 'schema_enforcement_failed'));
    t('incomplete answer is an error, not data', await page.locator('.dot.err').count() === 1);
    await page.click('[data-act=manual]'); await page.fill('[data-f=number]', '7');
    t('can be filled in by hand', await page.locator('.dot.review').count() === 1);
    await clear(); await add('photo.png'); await read(reply({}, 'refusal'));
    t('refusal explained', /відмовилася/.test(await text('#form')));
    await clear(); await add('scan.tif', 'doc.pdf', 'photo.png'); n0 = seen.length;
    const bad = error(401, 'authentication_error', 'invalid x-api-key', null, { 'x-should-retry': 'false' }); await read(bad, bad, bad); queue.length = 0;
    t('rejected key stops the queue and keeps the documents', /ключ не підійшов/.test(await text('#note')) && await page.locator('.dot.new').count() === 3 && seen.length - n0 <= 3, await text('#note'));
    await clear(); await add('photo.png'); queue.push({ hang: true }); await page.click('[data-act=run]'); await page.waitForFunction(() => document.querySelector('.sheet img')); await page.waitForTimeout(300);
    await page.keyboard.press('Escape'); await idle();
    t('Esc stops, the document stays waiting', await page.locator('.dot.new').count() === 1);
    await clear();

    // settings: own field and folder template
    await page.click('[data-view=fields]'); await page.uncheck('[data-on=vat]'); await page.click('[data-act=cadd]'); await page.fill('[data-cn="0"]', 'Номер договору'); await page.fill('[data-ch="0"]', 'вказаний як підстава');
    await page.click('[data-view=names]'); await page.fill('[data-s=dir]', '../{контрагент}/{немає}'); await page.fill('[data-s=name]', '{номер договору}_{номер}');
    t('unknown token reported, folder cannot climb up', /немає/.test(await text('#ex')) && !/\.\./.test(await text('#ex')), await text('#ex'));
    await page.reload(); await page.click('[data-view=queue]'); await add('photo.png'); await page.click('[data-act=run]');
    queue.push(reply({ ...GOOD, x1: f('Д-9') })); await page.click('#askY'); await idle();
    const sc = seen.at(-1).b.output_config.format.schema;
    t('settings survive a reload and reach the request', !sc.properties.vat && /підстава/.test(sc.properties.x1.description) && await val('x1') === 'Д-9' && /Приклад -b-x-b\/Д-9_45-2\.png/.test(await text('#oname')), await text('#oname'));

    // languages, narrow screen, network
    let wide = [], left = [];
    await page.setViewportSize({ width: 380, height: 780 });
    for (const lang of ['uk', 'en']) {
      await page.click(`[data-lang=${lang}]`);
      for (const v of ['fields', 'names', 'spend', 'connect', 'queue']) {
        await page.click(`[data-view=${v}]`);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(lang + ' ' + v);
        if (lang === 'en' && v !== 'queue') { const x = (await page.innerText('#main')).replace(/ТОВ «Приклад» → Приклад|ЄДРПОУ|Приклад -b.*|\{номер договору\}|\{немає\}/g, ''); if (/[а-яіїєґ]/i.test(x)) left.push(v + ': ' + x.match(/[а-яіїєґ].{0,30}/i)[0]); }
      }
    }
    t('380 px fits', wide.length === 0, wide.join()); t('English is complete', left.length === 0, left.join(' | '));
    if (bn === 'chromium') {
      await page.screenshot({ path: join(OUT, 'shots', 'ai-mobile.png'), fullPage: true });
      await page.setViewportSize({ width: 1360, height: 900 }); await page.click('[data-lang=uk]');
      for (const v of ['fields', 'names', 'spend', 'connect']) { await page.click(`[data-view=${v}]`); await page.screenshot({ path: join(OUT, 'shots', `ai-${v}.png`) }); }
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await page.click('[data-view=queue]'); await page.screenshot({ path: join(OUT, 'shots', 'ai-dark.png') });
    }
    t('talks to the model only', w.ext.every((u) => u.startsWith('https://api.anthropic.com/v1/')), w.ext.join());
    const errs = w.errs.filter((e) => !/status of (401|529)|40[01]|529|Failed to load resource/.test(e)); t('no JS errors', errs.length === 0, errs.join(' | '));
    t('other addresses blocked by the page', await page.evaluate(() => fetch('https://example.com/').then(() => 'open', () => 'blocked')) === 'blocked');
    await br.close();
  }
}
