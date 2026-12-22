// AI cabinet: table rows read without AI, on this computer. Documents are drawn here, so every number is known.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BROWSERS, ok, serve, watch } from './common.mjs';
import * as PW from 'playwright';
const { PDFDocument } = createRequire(import.meta.url)('pdf-lib');
const top = (n, type = 'Видаткова накладна') => `<p>Постачальник: <b>ТОВ «Дніпро-Папір»</b><br>код за ЄДРПОУ 14360570</p><h2>${type} № РН-${n} від 05.11.2025</h2><p>Покупець: ТОВ «Наша Фірма»<br>код за ЄДРПОУ 11112222</p>`;
const sums = (a, b, c) => `<p align=right>Разом: ${a}<br>Сума ПДВ: ${b}<br><b>Усього з ПДВ: ${c}</b></p>`;
const table = (head, rows, line = 1) => `<table border=${line} cellspacing=0 cellpadding=4 width=100% style="border-collapse:collapse"><tr>${head.map((h) => '<th>' + h).join('')}${rows.map((r) => '<tr>' + r.map((c) => (/^[\d ]+(,\d+)?$/.test(c) ? '<td align=right>' : '<td>') + c.replace(/(\d) (?=\d)/g, '$1&nbsp;')).join('')).join('')}</table>`;
const H = ['№', 'Найменування', 'Од.', 'Кількість', 'Ціна без ПДВ', 'Сума без ПДВ'];
const LONG = 'Послуги з перевезення вантажу за маршрутом Київ – Львів, автомобіль до двадцяти тонн';
const PAGES = {
  ruled: [top(101) + table(H, [['1', 'Папір офісний', 'пач', '12', '185,40', '2 224,80'], ['2', LONG, 'послуга', '2', '14 500,00', '29 000,00'], ['3', 'Щебінь фракція 20', 'т', '8,25', '640,00', '5 280,00']]) + sums('36 504,80', '7 300,96', '43 805,76')],
  plain: [top(102) + table(['№', 'Назва', 'Одиниця', 'Кількість', 'Ціна, грн', 'Вартість, грн'], [['1', 'Крейда біла', 'кг', '15', '32,10', '481,50'], ['2', 'Цемент сірий, мішок', 'шт', '40', '168,75', '6 750,00']], 0) + sums('7 231,50', '1 446,30', '8 677,80')],
  two: [top(103) + table(H, [['1', 'Дошка обрізна', 'м', '24', '96,50', '2 316,00'], ['2', 'Картридж лазерний', 'шт', '16', '742,00', '11 872,00']]), table(H, [['3', 'Кабель мідний', 'м', '250', '41,20', '10 300,00']]) + sums('24 488,00', '4 897,60', '29 385,60')],
  act: [top(104, 'Акт') + table(['№', 'Найменування послуг', 'Сума, грн'], [['1', 'Технічне обслуговування техніки', '4 800,00'], ['2', 'Налагодження мережі', '1 250,00']]) + sums('6 050,00', '1 210,00', '7 260,00')],
  wrong: [top(105) + table(H, [['1', 'Папір офісний', 'пач', '12', '185,40', '2 224,80'], ['2', 'Щебінь фракція 20', 'т', '14', '640,00', '8 690,00']]) + sums('10 914,80', '2 182,96', '13 097,76')],
  letter: ['<h2>Договір № 17-Д від 05.11.2025</h2><p>ТОВ «Дніпро-Папір» (код 14360570), далі Виконавець, та ТОВ «Наша Фірма» (код 11112222) уклали цей договір.</p><p>1. Виконавець надає послуги, Замовник приймає й оплачує їх протягом 10 днів.</p><p>Загальна сума договору становить 12 000,00 грн з ПДВ.</p>'],
};
const want = {
  ruled: ['12|185.40|2224.80', '2|14500.00|29000.00', '8.25|640.00|5280.00'], plain: ['15|32.10|481.50', '40|168.75|6750.00'],
  two: ['24|96.50|2316.00', '16|742.00|11872.00', '250|41.20|10300.00'], act: ['||4800.00', '||1250.00'], wrong: ['12|185.40|2224.80', '14|640.00|8690.00'],
};

async function rows(bn, br, BASE) {
  const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA' }); ctx.setDefaultTimeout(15000); const page = await ctx.newPage(), t = (n, c, d) => ok(bn + ': rows without AI — ' + n, c, d), w = watch(page, new URL('.', BASE).href);
  const shot = await (await br.newContext({ viewport: { width: 794, height: 760 }, deviceScaleFactor: 2.5 })).newPage(), files = [];
  for (const [name, pages] of Object.entries(PAGES)) {
    const d = await PDFDocument.create(); for (const h of pages) { await shot.setContent(`<body style="margin:45px 50px;font:14px 'Liberation Sans',Arial,sans-serif"><style>table{font-size:14px}</style>${h}`); d.addPage([595, 569.5]).drawImage(await d.embedPng(await shot.screenshot()), { x: 0, y: 0, width: 595, height: 569.5 }); }
    files.push({ name: name + '.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) });
  }
  const read = async (act, n) => { await page.click(act); await page.waitForFunction((x) => new RegExp('Прочитано ' + x + ' ').test(document.getElementById('note')?.textContent || ''), n, { timeout: 60000 }); };
  const json = async () => { await page.click('#tb .menu summary'); const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=json]')]); return Object.fromEntries(JSON.parse(readFileSync(await d.path(), 'utf8')).map((x) => [x.source.replace('.pdf', ''), x])); };
  const open = async (name) => { await page.click('[data-view=docs]'); await page.click('[data-st=all]'); await page.locator('[data-doc]', { hasText: name + '.pdf' }).first().click(); await page.waitForSelector('[data-f=number]'); return (await page.textContent('#lines')).trim(); };
  await page.goto(BASE + '?lang=uk'); await page.waitForSelector('body[data-ready]'); await page.click('[data-act=goLocal]'); await page.click('[data-view=fields]'); await page.fill('[data-s=own]', 'ТОВ «Наша Фірма» 11112222');
  await page.click('[data-view=docs]'); await page.setInputFiles('#files', files[0]); await page.waitForSelector('#tbl'); await read('[data-act=run]', 1); t('off until asked for', !(await json()).ruled.lines);
  await open('ruled'); await page.click('[data-act=del]'); await page.click('#askY');
  await page.click('[data-view=fields]'); await page.check('[data-s=lines]'); await page.click('[data-view=docs]'); await page.setInputFiles('#files', files); await page.waitForSelector('#tbl'); await page.waitForTimeout(500); await read('[data-act=run]', files.length);
  const J = await json(), got = (k) => (J[k].lines || []).map((l) => [l.qty, l.price, l.sum].join('|')).join(' ; ');
  t('table with lines', got('ruled') === want.ruled.join(' ; '), got('ruled')); t('a name on several lines stays whole', /^Послуги з перевезення вантажу.*двадцяти тонн$/.test(J.ruled.lines?.[1]?.name || ''), J.ruled.lines?.[1]?.name);
  t('units', J.ruled.lines?.map((l) => l.unit).join() === 'пач,послуга,т', J.ruled.lines?.map((l) => l.unit).join());
  t('table without lines', got('plain') === want.plain.join(' ; ') && /^Крейда біла$/.test(J.plain.lines?.[0]?.name || ''), got('plain') + ' ' + J.plain.lines?.[0]?.name);
  t('table continued on the next page', got('two') === want.two.join(' ; '), got('two')); t('act with amounts only', got('act') === want.act.join(' ; ') && /^Технічне обслуговування/.test(J.act.lines?.[0]?.name || ''), got('act'));
  t('numbers are not corrected silently', got('wrong') === want.wrong.join(' ; '), got('wrong')); t('no table, no rows', !J.letter.lines, JSON.stringify(J.letter.lines));
  { const s = await open('wrong'); t('a row that does not add up is pointed out', /рядок 2: кількість × ціна/.test(s) && !/рядок 1/.test(s), s.slice(0, 200)); }
  await open('ruled'); { const s = await page.textContent('#i-lines'); t('rows that add up raise no warning', s === '', s); }
  await page.fill('[data-l="0"][data-k=sum]', ''); await page.waitForFunction(() => /рядок 1: прочитано не все/.test(document.getElementById('i-lines')?.textContent || '')); t('a gap is pointed out', true);
  t('no requests at all', w.ext.length === 0, w.ext.join(' ')); t('no JS errors', w.errs.length === 0, w.errs.join(' | '));
  await ctx.close(); await shot.context().close();
}
export async function run() {
  const srv = await serve();
  for (const bn of BROWSERS) { const br = await PW[bn].launch(); try { await rows(bn, br, srv.url + 'ai.html'); } finally { await br.close(); } }
  srv.close();
}
