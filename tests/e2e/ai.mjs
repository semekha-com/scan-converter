// AI cabinet (ai.html) against a stand-in for the model API: no key, no real requests.
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { IN, OUT, FILE_URL, BROWSERS, ok, serve, watch } from './common.mjs';
import { chromium, firefox, webkit } from 'playwright';
const req = createRequire(import.meta.url), JSZip = req('jszip'), { PDFDocument, StandardFonts } = req('pdf-lib');
const BASE = (process.env.BASE || FILE_URL).replace(/index\.html$/, '').replace(/\/?$/, '/') + 'ai.html';
const KEY = 'sk-ant-test-0000000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access, content-type', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const f = (value, sure = true, box = [100, 100, 400, 140], page = 1) => ({ value, page, box, sure });
const GOOD = { type: f('Акт'), number: f('45/2'), date: f('2026-12-14'), party: f('ТОВ «Приклад <b>x</b>»'), code: f('14360570'), net: f('1000.00'), vat: f('200.00'), total: f('1200.00', true, [500, 900, 700, 940], 2) };
const reply = (o, stop_reason = 'end_turn') => ({ status: 200, body: { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(o) }], stop_reason, usage: { input_tokens: 7000, output_tokens: 1000 } } });
const error = (status, type, message, details, headers) => ({ status, headers, body: { type: 'error', error: { type, message, details } } });

// Reading without AI: text recognition in the browser, no key, no requests
const paper = (o) => `<body style="margin:50px 55px;font:14px 'Liberation Sans',Arial,sans-serif"><p>Постачальник: <b>${o.party}</b><br>код за ЄДРПОУ ${o.code}, тел. 044-200-10-10</p><h2>${o.type} № ${o.number} від ${o.date}</h2><hr><p>Покупець: ТОВ «Наша Фірма»<br>код за ЄДРПОУ 11112222</p><p>Договір: № 73-Д від 25.01.2024</p><table border=1 cellspacing=0 cellpadding=4 width=100%><tr><th>№<th>Товари<th>Кількість<th>Ціна<th>Сума<tr><td>1<td>Папір офісний<td>10<td>150,00<td>1 500,00</table><p align=right>Разом: 1 500,00<br>Сума ПДВ: 300,00<br><b>Всього з ПДВ: 1 800,00</b></p>`;
async function local(bn, br, BASE) {
  const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA' }); ctx.setDefaultTimeout(15000); const page = await ctx.newPage(), t = (n, c, d) => ok(bn + ': ai — without AI: ' + n, c, d), w = watch(page, BASE);
  const shot = await (await br.newContext({ viewport: { width: 794, height: 700 }, deviceScaleFactor: 2.5 })).newPage(), docs = [{ type: 'Рахунок на оплату', number: 'СФ-0000754', date: '1 грудня 2025 р.', party: 'ТОВ «Дніпро-Папір»', code: '14360570' }, { type: 'Видаткова накладна', number: 'РН-118', date: '05.11.2025', party: 'ТОВ «Північна Енергія»', code: '37663766' }], files = [];
  for (const o of docs) { await shot.setContent(paper(o)); files.push({ name: `scan${files.length + 1}.png`, mimeType: 'image/png', buffer: await shot.screenshot() }); }
  await page.goto(BASE + '?lang=uk'); await page.waitForSelector('body[data-ready]'); await page.click('[data-act=goLocal]');
  await page.click('[data-view=fields]'); await page.fill('[data-s=own]', 'ТОВ «Наша Фірма» 11112222'); await page.click('[data-view=docs]');
  await page.setInputFiles('#files', files); await page.waitForSelector('#tbl'); await page.waitForTimeout(400);
  t('no price on the button', !/\$/.test(await page.textContent('[data-act=run]')), await page.textContent('[data-act=run]'));
  const t0 = Date.now(); await page.click('[data-act=run]'); await page.waitForFunction(() => /Прочитано 2/.test(document.getElementById('note')?.textContent || ''), null, { timeout: 60000 }); const ms = Date.now() - t0;
  const val = async (name) => { await page.click('[data-view=docs]'); await page.click('[data-st=all]'); await page.locator('[data-doc]', { hasText: name }).first().click(); await page.waitForSelector('[data-f=number]'); return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-f]')].map((e) => [e.dataset.f, e.value]))); };
  const a = await val('scan1.png'), b = await val('scan2.png');
  t('details of an invoice', a.type === 'Рахунок' && a.number === 'СФ-0000754' && a.date === '2025-12-01' && /Дніпро-Папір/.test(a.party) && a.code === '14360570' && a.total === '1800.00' && a.vat === '300.00' && a.net === '1500.00', JSON.stringify(a) + ' ' + ms + ' ms');
  t('details of a delivery note', b.type === 'Видаткова накладна' && b.number === 'РН-118' && b.date === '2025-11-05' && /Північна Енергія/.test(b.party) && b.code === '37663766', JSON.stringify(b));
  { const s = await page.textContent('#form'); t('number and counterparty wait for a person', /Номер[^]*непевно/i.test(s) && /Контрагент[^]*(непевно|новий контрагент)/i.test(s), s); }
  // a document deleted while it is being read leaves nothing behind
  await page.click('[data-view=docs]'); await page.setInputFiles('#files', { ...files[0], name: 'gone.png' }); await page.locator('[data-doc]', { hasText: 'gone.png' }).first().click(); await page.click('[data-act=del]'); await page.click('#askY'); await page.waitForTimeout(1500);
  const left = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('sc_ai'); q.onsuccess = () => { const x = q.result.transaction(['docs', 'files']), n = {}; for (const s of ['docs', 'files']) x.objectStore(s).count().onsuccess = (e) => { n[s] = e.target.result; }; x.oncomplete = () => { q.result.close(); r(n); }; }; }));
  t('a deleted document leaves nothing in the browser', left.docs === 2 && left.files === 2, JSON.stringify(left));
  t('no requests at all', w.ext.length === 0, w.ext.join(' ')); t('no JS errors', w.errs.length === 0, w.errs.join(' | '));
  await ctx.close(); await shot.context().close();
}

export async function run() {
  for (const [bn, bt] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]].filter(([n]) => BROWSERS.includes(n))) {
    const br = await bt.launch(), ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA', viewport: { width: 1360, height: 900 } });
    ctx.setDefaultTimeout(10000); const page = await ctx.newPage(), t = (n, c, d) => ok(bn + ': ai — ' + n, c, d), w = watch(page, BASE);
    const queue = [], seen = []; let n = 0;
    await page.route('https://api.anthropic.com/**', async (route) => {
      const q = route.request();
      if (q.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });
      seen.push({ url: q.url(), h: await q.allHeaders(), b: q.postDataJSON() });
      const r = queue.shift() || reply(GOOD);
      if (r.hang) return; // never answers
      await route.fulfill({ status: r.status, headers: { ...CORS, ...r.headers, 'content-type': 'application/json' }, body: JSON.stringify(r.body) });
    });
    const text = (s) => page.textContent(s), val = (id) => page.inputValue(`[data-f=${id}]`);
    const nav = (v) => page.click(`[data-view=${v}]`);
    const add = async (...n) => { await page.setInputFiles('#files', n.map((x) => join(IN, x))); await page.waitForFunction(() => document.getElementById('tbl')); await page.waitForTimeout(400); };
    const idle = async () => { await page.waitForTimeout(250); await page.waitForFunction(() => !document.querySelector('[data-act=stop]') && !document.querySelector('.dot.work'), null, { timeout: 60000 }); await page.waitForTimeout(150); };
    const read = async (...r) => { queue.push(...r); await page.click('[data-act=run]'); await idle(); };
    const tab = (k) => page.click(`[data-st=${k}]`);
    const dots = (k) => page.locator('#tbl .dot.' + k).count();
    const open = async (name) => { await tab('all'); await page.locator('[data-doc]', { hasText: name }).first().click(); };
    const wipe = async () => { await nav('connect'); await page.click('[data-act=wipe]'); await page.click('#askY'); await page.waitForTimeout(150); await nav('docs'); };
    page.on('dialog', (d) => d.accept());
    const load = async () => { await page.waitForSelector('body[data-ready]'); };
    await page.goto(BASE); await load();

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
    seen.length = 0; await page.click('[data-view=docs]'); await page.click('[data-act=run]');
    t('asks before sending', await page.isVisible('#ask') && /api\.anthropic\.com/.test(await text('#ask')) && seen.length === 0);
    await page.click('#askN'); await page.waitForTimeout(150);
    t('cancel sends nothing', seen.length === 0 && await dots('new') === 1);
    queue.push(reply(GOOD)); await page.click('[data-act=run]'); await page.click('#askY'); await idle();

    // request
    const b = seen[0].b, imgs = b.messages[0].content.filter((c) => c.type === 'image');
    t('request: model, schema, two pages', b.model === 'claude-opus-5-6' && imgs.length === 2 && imgs[0].source.media_type === 'image/jpeg' && b.output_config.format.schema.required.length === 8 && b.output_config.effort === 'medium', JSON.stringify(b.output_config).slice(0, 200));
    t('request: browser headers', seen[0].h['anthropic-dangerous-direct-browser-access'] === 'true' && seen[0].h['x-api-key'] === KEY && seen[0].h['anthropic-version'] === '2026-10-21');
    t('file name is not sent', !/scan\.tif/.test(JSON.stringify(b)));

    // review
    t('first document of a counterparty waits for a person', await dots('review') === 1 && /новий контрагент/.test(await text('#tbl')), await text('#tbl'));
    await open('scan.tif'); await page.waitForSelector('.sheet img');
    t('scanned text is shown as text', await val('party') === 'ТОВ «Приклад <b>x</b>»' && await page.locator('#oname b').count() === 0);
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
    await page.click('[data-act=zIn]'); await page.focus('[data-f=total]');
    t('zoom keeps the marked place in view', await page.evaluate(() => { const v = document.querySelector('.vp').getBoundingClientRect(), m = document.querySelector('.mk').getBoundingClientRect(); return m.top >= v.top - 5 && m.bottom <= v.bottom + 5 && m.left >= v.left - 5 && m.right <= v.right + 5; }));
    await page.keyboard.press('Control+Enter');
    t('confirmed from the keyboard, back to the list', await dots('done') === 1 && /Усе перевірено/.test(await text('#note')));

    // known counterparty, duplicate
    await add('doc.pdf'); await read(reply({ ...GOOD, number: f('46') }));
    t('known counterparty, all checks pass: ready without a person', await dots('ready') === 1, await text('#tbl'));
    await add('photo.png'); await read(reply({ ...GOOD, date: f('2026-12-14', false) }));
    await open('photo.png');
    t('duplicate and unsure value go to review', /уже є: scan\.tif/.test(await text('#i-number')) && /не певна/.test(await text('#i-date')));
    t('one-page file sends one image', seen.at(-1).b.messages[0].content.filter((c) => c.type === 'image').length === 1);

    // work survives a reload; counterparties
    await page.reload(); await load();
    t('work survives a reload', await page.locator('[data-doc]').count() === 3 && await dots('done') === 1 && await dots('review') === 1, await text('#work'));
    await open('scan.tif'); await page.waitForSelector('.sheet img');
    t('scan opens after a reload', await val('total') === '1 200,00');
    await nav('parties'); await page.waitForSelector('#pt table');
    t('counterparty learned from the confirmed document', await page.inputValue('[data-pk=name]') === 'ТОВ «Приклад»' && await page.inputValue('[data-pk=code]') === '14360570' && await text('[data-pf]') === '3');
    await page.fill('[data-pk=name]', 'ТОВ «Зразок»'); await page.fill('[data-pk=cat]', 'Оренда'); await page.locator('[data-pk=cat]').blur(); await page.check('[data-pc]');
    if (bn === 'chromium') await page.screenshot({ path: join(OUT, 'shots', 'ai-parties.png') });
    await nav('docs');
    t('rule “always check” sends ready documents to review', await dots('ready') === 0 && await dots('review') === 2, await text('#tbl'));
    await nav('parties'); await page.waitForSelector('[data-pc]'); await page.uncheck('[data-pc]'); await nav('docs');

    // list: search, tabs, sorting, columns, totals
    t('totals of the list', /3\s600,00/.test(await text('#ft2')), await text('#ft2'));
    await page.fill('#fq', '46 зразок'); await page.waitForTimeout(250);
    t('search in all fields', await page.locator('[data-doc]').count() === 1 && await page.evaluate(() => document.activeElement.id === 'fq'));
    await page.click('[data-act=fclr]'); await page.click('[data-sort=number]'); await page.click('[data-sort=number]');
    t('sorting', (await text('[data-row] .fn')) === 'doc.pdf', await text('[data-row] .fn')); await page.click('[data-sort=number]');
    await page.click('.fb .menu summary'); await page.check('[data-col=cat]'); await page.keyboard.press('Escape');
    t('extra column and the category from the counterparty', (await text('#tbl')).split('Оренда').length === 4);
    if (bn === 'chromium') await page.screenshot({ path: join(OUT, 'shots', 'ai-list.png') });
    await tab('review'); t('status tab', await page.locator('[data-doc]').count() === 1); await tab('act');

    // accuracy: two confirmed documents, one party corrected
    await open('doc.pdf'); await page.keyboard.press('Control+Enter'); await nav('quality');
    t('accuracy counts corrections', /50%/.test(await text('#work')) && /Контрагент50%/.test((await text('#work')).replace(/\s/g, '')), await text('#work'));
    queue.push(reply(GOOD), reply({ ...GOOD, total: f('1.00') })); n = seen.length; await page.click('[data-act=compare]'); await page.click('#askY'); await idle();
    t('another model reads the same set, confirmed fields stay', seen.length === n + 2 && seen.at(-1).b.model === 'claude-sonnet-5-6' && /Sonnet/.test(await text('#work table')), await text('#work'));
    if (bn === 'chromium') await page.screenshot({ path: join(OUT, 'shots', 'ai-quality.png') });
    await nav('docs'); await open('doc.pdf'); t('comparison changes no fields', await val('number') === '46' && await page.isDisabled('#okb')); await page.click('[data-act=list]');

    // export
    await tab('act'); let [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=saveZip]')]);
    const z = await JSZip.loadAsync(readFileSync(await dl.path())), names = Object.keys(z.files).filter((n) => !z.files[n].dir).sort();
    t('ZIP: checked files in folders plus the register', names.length === 3 && names[0] === 'Зразок/2026/Зразок_Акт_45-2_2026-12-14.tif' && names[1] === 'Зразок/2026/Зразок_Акт_46_2026-12-14.pdf' && /^реєстр_.*xlsx$/.test(names[2]), names.join());
    t('originals are untouched', Buffer.compare(await z.file(names[0]).async('nodebuffer'), readFileSync(join(IN, 'scan.tif'))) === 0);
    const sheet = await (await JSZip.loadAsync(await z.file(names[2]).async('nodebuffer'))).file('xl/worksheets/sheet1.xml').async('string');
    t('register has fields and category', /<v>1200<\/v>/.test(sheet) && /Оренда/.test(sheet));
    t('saved documents leave the work list', /Ще не збережено: 1/.test(await text('#note')) && await page.locator('[data-doc]').count() === 1, await text('#note'));
    await tab('out'); t('and stay in the archive', await page.locator('[data-doc]').count() === 2);
    const grab = async (a) => { await page.click('#tb .menu summary'); const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-act=${a}]`)]); return readFileSync(await d.path(), 'utf8'); };
    await tab('all'); const cs = await grab('csv'), js = JSON.parse(await grab('json'));
    t('CSV for Excel', cs.startsWith('\ufeffОригінал;') && cs.split('\r\n').length === 4 && /;1200;/.test(cs), cs.slice(0, 300));
    t('JSON', js.length === 3 && js[0].total === 1200 && js[0].status === 'out' && js[0].file.startsWith('Зразок/2026/'), JSON.stringify(js[0]));

    // selection
    await page.check('[data-sel=all]'); t('selection', /Вибрано: 3/.test(await text('#tb')));
    await page.click('[data-act=catSel]'); await page.fill('#bc', '=1+1'); await page.click('#askY'); await page.waitForTimeout(100);
    t('category for the selection, formulas are defused in CSV', (await grab('csv')).split(";'=1+1;").length === 4);
    await page.click('[data-act=unsel]');

    // spending
    const use = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('sc_ai_use')))[0]);
    t('spending counted', use.n === 5 && Math.abs(use.usd - 0.192) < 1e-9, JSON.stringify(use));
    await page.click('[data-view=spend]'); await page.fill('[data-s=limit]', '0.2'); await page.locator('[data-s=limit]').blur(); await page.click('[data-view=docs]');
    const before = seen.length; await add('doc.pdf'); await page.click('[data-act=run]'); await page.waitForFunction(() => /ліміт/.test(document.getElementById('note').textContent));
    t('daily limit stops reading', seen.length === before);
    await page.click('[data-view=spend]'); await page.fill('[data-s=limit]', '50'); await page.locator('[data-s=limit]').blur(); await page.click('[data-view=docs]');

    // failures
    let n0 = seen.length; await read(error(529, 'overloaded_error', 'x', null, { 'retry-after': '1' }), reply(GOOD));
    t('overload is retried', seen.length === n0 + 2 && await dots('err') === 0);
    await wipe(); await add('photo.png'); await read(reply({}, 'schema_enforcement_failed'));
    t('incomplete answer is an error, not data', await dots('err') === 1);
    await open('photo.png'); await page.click('[data-act=manual]'); await page.fill('[data-f=number]', '7'); await page.click('[data-act=list]');
    t('can be filled in by hand', await dots('review') === 1);
    await open('photo.png'); await read0b(reply({}, 'refusal'));
    async function read0b(x) { queue.push(x); await page.click('[data-act=again]'); await idle(); }
    t('a failed second reading keeps the fields', await val('number') === '7' && /відмовилася/.test(await text('#note')), await text('#note'));
    await wipe(); await add('scan.tif', 'doc.pdf', 'photo.png'); n0 = seen.length;
    const bad = error(401, 'authentication_error', 'invalid x-api-key', null, { 'x-should-retry': 'false' }); await read(bad, bad, bad); queue.length = 0;
    t('rejected key stops the queue and keeps the documents', /ключ не підійшов/.test(await text('#note')) && await dots('new') === 3 && seen.length - n0 <= 3, await text('#note'));
    await wipe(); await add('photo.png'); n0 = seen.length; queue.push({ hang: true }); await page.click('[data-act=run]'); await page.waitForFunction(() => document.querySelector('.dot.work')); for (let i = 0; i < 50 && seen.length === n0; i++) await page.waitForTimeout(100);
    await page.keyboard.press('Escape'); await idle();
    t('Esc stops, the document stays waiting', await dots('new') === 1);
    await wipe();

    // pack: 5 pages, the third is blank
    const pd = await PDFDocument.create(), font = await pd.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 5; i++) { const g = pd.addPage([595, 842]); if (i !== 2) for (let k = 0; k < 20; k++) g.drawText('Page ' + (i + 1) + ' some text of the document line ' + k, { x: 60, y: 780 - k * 30, size: 14, font }); }
    const packFile = join(OUT, 'pack.pdf'); writeFileSync(packFile, await pd.save());
    await page.setInputFiles('#files', packFile); await page.waitForFunction(() => /якщо це пачка/.test(document.getElementById('tbl')?.textContent || ''));
    await page.click('[data-doc]'); await page.click('[data-act=split]'); await page.waitForFunction(() => document.querySelectorAll('.pg').length === 5 && !document.querySelector('[data-act=cutBlank]').disabled);
    await page.click('[data-act=cutBlank]');
    t('pack: blank page separates documents', await page.locator('.sg').count() === 2 && await page.locator('.pg.off').count() === 1, await text('#pack'));
    queue.push(reply({ starts: [1, 4, 5, 99], blank: [3] })); await page.click('[data-act=cutAi]'); await idle();
    t('pack: the model suggests borders, wrong page numbers are ignored', await page.locator('.sg').count() === 3 && await page.locator('.pg.off').count() === 1 && seen.at(-1).b.messages[0].content.filter((c) => c.type === 'image').length === 5, await text('#pack'));
    if (bn === 'chromium') await page.screenshot({ path: join(OUT, 'shots', 'ai-split.png') });
    await page.click('[data-cut="4"]'); await page.click('[data-act=doSplit]'); await page.waitForFunction(() => document.querySelectorAll('[data-doc]').length === 2);
    t('pack: split without losing pages', /pack_стор1-2\.pdf/.test(await text('#tbl')) && /pack_стор4-5\.pdf/.test(await text('#tbl')), await text('#tbl'));
    await open('pack_стор4-5'); const [dp] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=orig]')]);
    t('pack: a part is a real two-page PDF', (await PDFDocument.load(readFileSync(await dp.path()))).getPageCount() === 2);
    // the toolbar is redrawn while files are being counted: a button held down at that moment must still work
    const many = Array.from({ length: 500 }, (_, i) => ({ name: `many${i}.pdf`, mimeType: 'application/pdf', buffer: readFileSync(packFile) }));
    await page.click('[data-act=list]'); await page.setInputFiles('#files', many); await page.waitForFunction(() => /502/.test(document.getElementById('tabs').textContent)); await open('pack_стор4-5');
    await page.evaluate(() => { window.redraws = 0; new MutationObserver(() => { window.redraws++; }).observe(document.getElementById('tb'), { childList: true }); });
    // a second press right after a release, before the page has had time to handle the first one
    const quick = await page.evaluate(async () => { const ev = (n) => document.body.dispatchEvent(new PointerEvent(n, { bubbles: true })); ev('pointerdown'); ev('pointerup'); ev('pointerdown'); await new Promise((r) => setTimeout(r, 30)); const a = window.redraws; await new Promise((r) => setTimeout(r, 400)); const b = window.redraws; ev('pointerup'); await new Promise((r) => setTimeout(r, 300)); return [a, b, window.redraws]; });
    t('a quick second press is not lost either', quick[0] === quick[1] && quick[2] > quick[1], quick.join(' → '));
    const redraws = () => page.evaluate(() => window.redraws), hold = await page.evaluate(() => { const r = document.querySelector('[data-act=orig]').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }); await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await page.mouse.down(); const r0 = await redraws(); await page.waitForTimeout(400); const r1 = await redraws();
    const held = page.waitForEvent('download', { timeout: 5000 }).catch(() => null); await page.mouse.up(); const file = await held; await page.waitForTimeout(400); const r2 = await redraws();
    t('a click is not lost while the toolbar is being redrawn', !!file && r1 === r0 && r2 > r1, `${r0} → ${r1} → ${r2}, file: ${!!file}`);
    await wipe();

    // table rows
    await nav('fields'); await page.check('[data-s=lines]'); await nav('docs'); await add('doc.pdf');
    const L = (name, qty, price, sum) => ({ name, qty, unit: 'шт', price, sum });
    await read(reply({ ...GOOD, lines: [L('Папір', '2', '300.00', '600.00'), L('Ручки', '10', '40.00', '390.00')] }));
    t('rows are asked for with all pages', !!seen.at(-1).b.output_config.format.schema.properties.lines && seen.at(-1).b.max_tokens === 16000);
    await open('doc.pdf'); t('row arithmetic is checked', /рядок 2: кількість × ціна/.test(await text('#i-lines')) && /990,00/.test(await text('#i-lines')), await text('#i-lines'));
    await page.fill('[data-l="1"][data-k=sum]', '400.00'); t('corrected rows pass', await text('#i-lines') === '');
    if (bn === 'chromium') { await page.locator('#lines').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(OUT, 'shots', 'ai-lines.png') }); }
    await page.click('[data-act=list]'); await page.click('#tb .menu summary'); const [dx] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=xlsx]')]);
    const s2 = (await JSZip.loadAsync(readFileSync(await dx.path()))).file('xl/worksheets/sheet2.xml'); t('rows go to their own sheet', !!s2 && /Папір/.test(await s2.async('string')));

    // exchange file for BAS
    await nav('bas'); const kindOf = (x) => page.inputValue(`[data-bas="${x}"]`);
    t('BAS: document kind is guessed from the type', await kindOf('Акт') === 'receipt.services' && await page.locator('[data-bas]').count() >= 4, await page.innerText('#main table'));
    await page.selectOption('[data-bas="Акт"]', '-'); await nav('docs'); await open('doc.pdf'); if (await page.isEnabled('#okb')) await page.click('#okb'); if (await page.locator('[data-act=list]').count()) await page.click('[data-act=list]');
    await tab('all'); await page.click('#tb .menu summary'); await page.click('[data-act=bas]'); await page.waitForFunction(() => /немає перевірених документів/.test(document.getElementById('note').textContent));
    t('BAS: “do not export” is respected and explained', true);
    await open('doc.pdf'); await page.selectOption('#basK', 'receipt.goods'); await page.click('[data-act=list]');
    const saved = () => page.evaluate(() => new Promise((r) => { const q = indexedDB.open('sc_ai'); q.onsuccess = () => { const d = q.result, a = d.transaction('docs').objectStore('docs').getAll(); a.onsuccess = () => { d.close(); r(a.result.map((x) => x.bas).join()); }; }; }));
    for (let i = 0; i < 40 && await saved() !== 'receipt.goods'; i++) await page.waitForTimeout(50);
    await page.reload(); await load(); await tab('all');
    const raw = await grab('bas'), bx = JSON.parse(raw), b0 = bx.documents[0]; writeFileSync(join(OUT, `bas-${bn}.json`), raw);
    t('BAS: file header', bx.format === 'scan-converter-bas' && bx.version === 1 && Array.isArray(bx.own) && bx.documents.length === 1);
    t('BAS: choice for one document survives a reload', b0.kind === 'receipt' && b0.table === 'goods', b0.kind + '.' + b0.table);
    t('BAS: document fields', b0.number === '45/2' && b0.date === '2026-12-14' && b0.party.code === '14360570' && b0.currency === 'UAH' && b0.total === 1200 && b0.vat === 200 && b0.vat_included === false && b0.sums_match === true, JSON.stringify(b0));
    t('BAS: rows with VAT', JSON.stringify(b0.rows.map((x) => [x.name, x.qty, x.price, x.sum, x.rate, x.vat])) === '[["Папір",2,300,600,"20",120],["Ручки",10,40,400,"20",80]]', JSON.stringify(b0.rows));
    const sums = (v, ...l) => page.evaluate(([v, l]) => { const s = basSums({ v, lines: l.map((sum) => ({ name: 'x', qty: '1', price: sum, sum })) }); return [s.rate, s.inc, s.ok, s.total, ...s.rows.map((r) => r.vat)].join(); }, [v, l]);
    const got = [await sums({ total: '100.00', vat: '16.67' }, '33.33', '33.33', '33.34'), await sums({ total: '107.00', net: '100.00' }, '100.00'), await sums({ total: '500.00' }, '500.00'), await sums({ total: '221.00', vat: '28.00' }, '193.00'), await sums({ total: '1200.00', vat: '200.00' }), await sums({ total: '900.00', vat: '150.00' }, '100.00')];
    t('BAS: VAT inside the price, 7 %, none, mixed, no rows, sums that differ', got.join(' ') === '20,true,true,100,5.56,5.56,5.55 7,false,true,107,7 none,false,true,500,0 ,false,true,221, 20,true,true,1200,200 20,false,false,900,20', got.join(' '));
    await nav('fields'); await page.uncheck('[data-s=lines]');

    // storage off: nothing left on disk; move settings
    await nav('connect'); const [ds] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=setup]')]), cfg = readFileSync(await ds.path(), 'utf8');
    t('settings file has rules but no key and no documents', /Зразок/.test(cfg) && !cfg.includes(KEY) && !/doc\.pdf/.test(cfg));
    await page.uncheck('#store'); await page.waitForFunction(() => !document.getElementById('store').disabled && !document.getElementById('store').checked);
    const left0 = await page.evaluate(() => new Promise((r) => { const q = indexedDB.open('sc_ai'); q.onsuccess = () => { const d = q.result, x = d.transaction(['docs', 'files', 'parties']), a = ['docs', 'files', 'parties'].map((n) => x.objectStore(n).count()); x.oncomplete = () => { d.close(); r(a.map((c) => c.result).join()); }; }; }));
    await nav('docs'); t('storage off: disk is empty, the tab still has the work', left0 === '0,0,0' && await page.locator('[data-doc]').count() === 1, left0);
    await page.reload(); await load(); t('storage off: gone after a reload', await page.locator('[data-doc]').count() === 0);
    await nav('connect'); await page.check('#store'); await page.setInputFiles('#cfg', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(cfg) }); await page.waitForFunction(() => /контрагентів: 1/.test(document.getElementById('note').textContent));
    await page.setInputFiles('#cfg', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"x"}') }); await page.waitForFunction(() => /не файл/.test(document.getElementById('note').textContent)); t('settings move to another computer, foreign files are refused', true);

    // settings: own field and folder template
    await page.click('[data-view=fields]'); await page.uncheck('[data-on=vat]'); await page.click('[data-act=cadd]'); await page.fill('[data-cn="0"]', 'Номер договору'); await page.fill('[data-ch="0"]', 'вказаний як підстава');
    await page.click('[data-view=names]'); await page.fill('[data-s=dir]', '../{контрагент}/{немає}'); await page.fill('[data-s=name]', '{номер договору}_{номер}');
    t('unknown token reported, folder cannot climb up', /немає/.test(await text('#ex')) && !/\.\./.test(await text('#ex')), await text('#ex'));
    await page.reload(); await load(); await add('photo.png'); await page.click('[data-act=run]');
    queue.push(reply({ ...GOOD, x1: f('Д-9') })); await page.click('#askY'); await idle(); await open('photo.png');
    const sc = seen.at(-1).b.output_config.format.schema;
    t('settings survive a reload and reach the request', !sc.properties.vat && /підстава/.test(sc.properties.x1.description) && await val('x1') === 'Д-9' && /Зразок\/Д-9_45-2\.png/.test(await text('#oname')), await text('#oname'));

    // languages, narrow screen, network
    let wide = [], left = [];
    await page.setViewportSize({ width: 380, height: 780 });
    for (const lang of ['uk', 'en']) {
      await page.click(`[data-lang=${lang}]`);
      for (const v of ['fields', 'names', 'bas', 'spend', 'connect', 'parties', 'log', 'quality', 'docs']) {
        await page.click(`[data-view=${v}]`);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(lang + ' ' + v);
        if (lang === 'en' && v !== 'docs' && v !== 'parties') { if (v === 'bas') await page.evaluate(() => document.querySelectorAll('#main tbody td:first-child').forEach((e) => { e.textContent = ''; })); // the user's own type names
          const x = (await page.innerText('#main')).replace(/ТОВ «Приклад» → Приклад|ЄДРПОУ|Приклад -b.*|\{номер договору\}|\{немає\}/g, ''); if (/[а-яіїєґ]/i.test(x)) left.push(v + ': ' + x.match(/[а-яіїєґ].{0,30}/i)[0]); }
      }
    }
    await page.click('[data-doc]'); await page.waitForSelector('.sheet img'); if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push('review');
    t('380 px fits', wide.length === 0, wide.join()); t('English is complete', left.length === 0, left.join(' | '));
    if (bn === 'chromium') {
      await page.screenshot({ path: join(OUT, 'shots', 'ai-mobile.png'), fullPage: true });
      await page.setViewportSize({ width: 1360, height: 900 }); await page.click('[data-lang=uk]');
      for (const v of ['fields', 'names', 'bas', 'spend', 'connect']) { await page.click(`[data-view=${v}]`); await page.screenshot({ path: join(OUT, 'shots', `ai-${v}.png`) }); }
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await page.click('[data-view=docs]'); await page.screenshot({ path: join(OUT, 'shots', 'ai-dark.png') });
    }
    t('talks to the model only', w.ext.every((u) => u.startsWith('https://api.anthropic.com/v1/')), w.ext.join());
    const errs = w.errs.filter((e) => !/status of (401|529)|40[01]|529|Failed to load resource/.test(e)); t('no JS errors', errs.length === 0, errs.join(' | '));
    t('other addresses blocked by the page', await page.evaluate(() => fetch('https://example.com/').then(() => 'open', () => 'blocked')) === 'blocked');
    await local(bn, br, BASE);
    await br.close();
  }
  if (BROWSERS.includes('chromium') && !process.env.BASE) await folder();
}

// saving straight into a folder; the picker is replaced by a folder of the origin-private file system
async function folder() {
  const srv = await serve(), br = await chromium.launch(), ctx = await br.newContext({ locale: 'uk-UA' }); ctx.setDefaultTimeout(10000);
  const page = await ctx.newPage(), t = (n, c, d) => ok('chromium: ai — ' + n, c, d);
  await page.addInitScript(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('ai', { create: true }); });
  await page.goto(srv.url + 'ai.html'); await page.waitForSelector('body[data-ready]');
  const one = async () => {
    await page.setInputFiles('#files', join(IN, 'scan.tif')); await page.waitForSelector('[data-st=new]'); await page.click('[data-st=new]'); await page.waitForSelector('[data-doc]'); await page.click('[data-doc]'); await page.click('[data-act=manual]');
    for (const [k, v] of Object.entries({ type: 'Акт', number: '9', date: '2026-01-05', party: 'ТОВ «Приклад»' })) await page.fill(`[data-f=${k}]`, v);
    await page.keyboard.press('Control+Enter'); await page.click('[data-act=saveDir]'); await page.waitForFunction(() => /Збережено 1/.test(document.getElementById('note').textContent));
  };
  await one(); await one();
  const files = await page.evaluate(async () => { const out = []; const walk = async (d, p) => { for await (const [n, h] of d.entries()) h.kind === 'file' ? out.push([p + n, (await h.getFile()).size]) : await walk(h, p + n + '/'); }; await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('ai'), ''); return out.sort(); });
  const size = readFileSync(join(IN, 'scan.tif')).length, by = Object.fromEntries(files);
  t('saved into folders, an existing file is never overwritten', by['Приклад/2026/Приклад_Акт_9_2026-01-05.tif'] === size && by['Приклад/2026/Приклад_Акт_9_2026-01-05_2.tif'] === size && files.length === 4, JSON.stringify(files));
  const p2 = await ctx.newPage(); await p2.goto(srv.url + 'ai.html'); await p2.waitForFunction(() => /в іншій вкладці/.test(document.getElementById('note')?.textContent || ''));
  t('a second tab warns', true);
  await br.close(); srv.close();
}
