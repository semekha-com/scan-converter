// AI cabinet: own items in table rows. No model is needed, rows are filled in by hand.
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { OUT, BROWSERS, ok, serve, watch } from './common.mjs';
import * as PW from 'playwright';
const JSZip = createRequire(import.meta.url)('jszip');

// Own items: list from a file, choice in a row, memory by supplier
async function goods(bn, br, BASE) {
  const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA' }); ctx.setDefaultTimeout(10000); const page = await ctx.newPage(), t = (n, c, d) => ok(bn + ': items — ' + n, c, d), w = watch(page, new URL('.', BASE).href);
  // storage made by the previous version: the upgrade must keep it
  await page.route('**/old-storage', (r) => r.fulfill({ contentType: 'text/html', body: 'x' })); await page.goto(new URL('old-storage', BASE).href);
  await page.evaluate(() => new Promise((r, no) => { const q = indexedDB.open('sc_ai', 1); q.onerror = no; q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('docs', { keyPath: 'id' }); d.createObjectStore('files'); d.createObjectStore('parties', { keyPath: 'id' }).put({ id: 'p1', name: 'ТОВ «Старий»', code: '14360570', cat: '', check: false, alias: ['старий'] }); }; q.onsuccess = () => { q.result.close(); r(); }; }));
  const load = async () => { await page.goto(BASE + '?lang=uk'); await page.waitForSelector('body[data-ready]'); }, nav = (v) => page.click(`[data-view=${v}]`), note = (re) => page.waitForFunction((x) => new RegExp(x).test(document.getElementById('note')?.textContent || ''), re.source);
  await load(); await nav('parties'); await page.waitForSelector('[data-pk=name]'); t('storage of the previous version is kept', await page.inputValue('[data-pk=name]') === 'ТОВ «Старий»');

  // Excel as accounting programs write it: a title above, shared strings, gaps between columns
  const z = new JSZip(), str = ['Номенклатура', 'Код', 'Найменування', 'Базова одиниця', '00-01', 'Папір офісний А4 500 арк', 'пач', '00-02', 'Труба ППР 20 мм', 'м', '00-03', 'Труба ППР 25 мм', 'Послуги <доставки> & "ін"', '00-04'], c = (r, k) => `<c r="${r}" t="s"><v>${k}</v></c>`, X = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  z.file('xl/workbook.xml', `<workbook ${X} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="TDSheet" sheetId="1" r:id="rId3"/></sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="styles.xml"/><Relationship Id="rId3" Type="x" Target="worksheets/list.xml"/></Relationships>');
  z.file('xl/sharedStrings.xml', `<sst ${X}>${str.map((x) => `<si><t>${esc(x)}</t></si>`).join('')}</sst>`);
  z.file('xl/worksheets/list.xml', `<worksheet ${X}><sheetData><row r="1">${c('A1', 0)}</row><row r="3">${c('A3', 1)}${c('C3', 2)}${c('E3', 3)}</row><row r="4">${c('A4', 4)}${c('C4', 5)}${c('E4', 6)}</row><row r="5">${c('A5', 7)}${c('C5', 8)}${c('E5', 9)}</row><row r="6">${c('A6', 10)}${c('C6', 11)}${c('E6', 9)}</row><row r="7">${c('A7', 13)}${c('C7', 12)}</row></sheetData></worksheet>`);
  await nav('items'); await page.setInputFiles('#ifile', { name: 'items.xlsx', mimeType: 'application/octet-stream', buffer: await z.generateAsync({ type: 'nodebuffer' }) }); await note(/додано 4, оновлено 0/);
  await page.waitForSelector('[data-ik=name]'); const cells = (k) => page.$$eval(`[data-ik=${k}]`, (e) => e.map((x) => x.value).join('|'));
  t('Excel list with a title and gaps', await cells('name') === 'Папір офісний А4 500 арк|Послуги <доставки> & "ін"|Труба ППР 20 мм|Труба ППР 25 мм' && await cells('code') === '00-01|00-04|00-02|00-03' && await cells('unit') === 'пач||м|м', await cells('name'));
  await page.setInputFiles('#ifile', { name: 'items.csv', mimeType: 'text/csv', buffer: Buffer.concat([Buffer.from([0xca, 0xee, 0xe4, 0x3b, 0xcd, 0xe0, 0xe7, 0xe2, 0xe0, 0x0d, 0x0a]), Buffer.from('00-02;', 'latin1'), Buffer.from([0xd2, 0xf0, 0xf3, 0xe1, 0xe0]), Buffer.from(' 20\r\n00-05;"A;B"\r\n', 'latin1')]) }); await note(/додано 1, оновлено 1/);
  t('CSV in Windows encoding updates by code', await cells('name') === 'Папір офісний А4 500 арк|Послуги <доставки> & "ін"|Труба 20|Труба ППР 25 мм|A;B', await cells('name'));
  await page.setInputFiles('#ifile', { name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from('x;y\n1;2\n') }); await note(/не знайдено колонку/); t('a list without a name column is refused', true);

  // rows by hand: no model is needed
  await nav('fields'); await page.check('[data-s=lines]');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const doc = async (name, party, code, rows) => {
    await nav('docs'); await page.setInputFiles('#files', { name, mimeType: 'image/png', buffer: png }); await page.click('[data-st=all]'); await page.locator('[data-doc]', { hasText: name }).first().click(); await page.click('[data-act=manual]');
    for (const [k, v] of Object.entries({ type: 'Видаткова накладна', number: name, date: '2026-12-01', party, code, total: '100.00' })) await page.fill(`[data-f=${k}]`, v);
    for (let i = 0; i < rows.length; i++) { await page.click('[data-act=ladd]'); await page.fill(`[data-l="${i}"][data-k=name]`, rows[i]); await page.fill(`[data-l="${i}"][data-k=unit]`, 'шт'); await page.fill(`[data-l="${i}"][data-k=sum]`, String(100 / rows.length)); }
    await page.waitForTimeout(300);
  };
  const byType = () => page.$eval('#basK', (e) => e.options[0].textContent);
  const cell = (i) => page.locator(`[data-ic="${i}"]`), chosen = (i) => page.$eval(`[data-li="${i}"]`, (e) => e.selectedOptions[0].textContent), iss = () => page.textContent('#i-lines');
  await doc('a.png', 'ТОВ «Альфа»', '31316718', ['Папір А4 офісний 500 арк.', 'Труба ППР 32 мм', 'Доставка', 'труба ппр 25мм']);
  t('document in BAS follows the type typed by hand', /Надходження: товари/.test(await byType()), await byType());
  t('nothing is chosen by likeness alone', await chosen(0) === 'Оберіть…' && await chosen(1) === 'Оберіть…' && /рядків: 3/.test(await iss()), await iss());
  t('one-click offer only when the numbers agree', /✓ Папір офісний/.test(await cell(0).textContent()) && await cell(1).locator('.yes').count() === 0 && /Труба ППР 25 мм/.test(await cell(1).textContent()), await cell(1).textContent());
  t('same name with another spacing and case is matched', /Труба ППР 25 мм/.test(await chosen(3)) && /та сама назва/.test(await cell(3).textContent()), await cell(3).textContent());
  await page.click('[data-ly="0"]'); t('chosen, another unit is pointed out', /Папір офісний.*00-01/.test(await chosen(0)) && /шт → пач/.test(await cell(0).textContent()), await cell(0).textContent());
  await page.selectOption('[data-li="1"]', '?'); await page.fill('#fi', 'труб 00-02'); await page.waitForFunction(() => document.querySelectorAll('#fl option').length === 1); await page.press('#fi', 'Enter'); await page.waitForFunction(() => /00-02/.test(document.querySelector('[data-li="1"]').selectedOptions[0].textContent));
  await page.selectOption('[data-li="2"]', '-'); t('all rows are settled', await iss() === '' && await chosen(2) === 'Без відповідника', await iss());
  if (bn === 'chromium') { await page.locator('#lines').scrollIntoViewIfNeeded(); await page.screenshot({ path: join(OUT, 'shots', 'ai-items-rows.png') }); }
  await page.click('#okb'); await page.waitForTimeout(400); await load();
  await doc('b.png', 'Альфа', '31316718', ['ПАПІР A4 офiсний 500 арк', 'Труба ППР 32 мм', 'Доставка']);
  t('remembered for this supplier after a reload, look-alike letters do not matter', /00-01/.test(await chosen(0)) && /00-02/.test(await chosen(1)) && await chosen(2) === 'Без відповідника' && await iss() === '' && /запам’ятано/.test(await cell(0).textContent()), await cell(0).textContent() + await iss());
  await doc('c.png', 'ТОВ «Бета»', '37663766', ['Труба ППР 32 мм', 'Папір 1,5', 'Папір 15']);
  t('another supplier is asked again', await chosen(0) === 'Оберіть…' && /рядків: 3/.test(await iss()), await iss());
  await page.selectOption('[data-li="1"]', '+'); t('new item from a row; 1,5 and 15 are different', /Папір 1,5/.test(await chosen(1)) && await chosen(2) === 'Оберіть…');
  await page.fill('[data-l="1"][data-k=name]', 'Щось інше'); await page.waitForTimeout(400); t('a changed name drops the choice', await chosen(1) === 'Оберіть…', await chosen(1));

  // exports
  await nav('docs'); await page.click('[data-st=all]'); await page.fill('#fq', 'b.png'); await page.waitForTimeout(400); await page.locator('[data-doc]').first().click(); if (await page.isEnabled('#okb')) await page.click('#okb'); await nav('docs');
  const get = async (a) => { await page.click('#tb .menu summary'); const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-act=${a}]`)]); return readFileSync(await d.path()); };
  await page.click('[data-st=all]'); await page.fill('#fq', 'b.png'); await page.waitForTimeout(400);
  const raw = await get('bas'), b = JSON.parse(raw).documents; writeFileSync(join(OUT, `bas-items-${bn}.json`), raw);
  t('BAS file carries the item with its code', b.length === 1 && JSON.stringify(b[0].rows.map((r) => r.item && r.item.code)) === '["00-01","00-02",null]' && b[0].rows[0].name === 'ПАПІР A4 офiсний 500 арк', JSON.stringify(b.map((x) => x.rows)));
  const x = await (await JSZip.loadAsync(await get('xlsx'))).file('xl/worksheets/sheet2.xml').async('string'), j = JSON.parse(await get('json'))[0].lines;
  t('register and JSON have the item', /Ваша номенклатура/.test(x) && /00-01/.test(x) && j[0].own_code === '00-01' && !('own_code' in j[2]) && !('item' in j[0]), JSON.stringify(j));

  // the list itself: search by the supplier's name, forget, move to another computer
  await nav('items'); await page.fill('#iq', 'ппр 32'); await page.waitForFunction(() => document.querySelectorAll('[data-ik=name]').length === 1); t('search by the supplier’s name', /Труба ППР 32 мм/.test(await page.textContent('.its .tl')));
  await page.fill('#iq', ''); await page.waitForFunction(() => document.querySelectorAll('[data-ik=name]').length > 1); if (bn === 'chromium') await page.screenshot({ path: join(OUT, 'shots', 'ai-items.png') });
  await nav('connect'); const [ds] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=setup]')]), cfg = readFileSync(await ds.path());
  await nav('items'); await page.click('[data-act=iclr]'); await page.click('#askY'); await page.waitForSelector('#it .empty'); await page.waitForTimeout(300);
  const left = () => page.evaluate(() => new Promise((r) => { const q = indexedDB.open('sc_ai'); q.onsuccess = () => { const d = q.result, s = d.transaction(['items', 'ties']), n = ['items', 'ties'].map((k) => s.objectStore(k).count()); s.oncomplete = () => { d.close(); r(n.map((c) => c.result).join()); }; }; })), l0 = await left();
  await page.setInputFiles('#cfg', { name: 'c.json', mimeType: 'application/json', buffer: cfg }); await note(/товарів: 6/); await page.waitForTimeout(300); const l1 = await left();
  t('clearing empties the storage', /^0,/.test(l0), l0); t('items and remembered names move with the settings', l1 === '6,3', l1);
  await doc('d.png', 'Альфа', '31316718', ['Труба ППР 32 мм']); t('and work there', /00-02/.test(await chosen(0)), await chosen(0));

  // a big list stays quick
  await nav('items'); await page.setInputFiles('#ifile', { name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.from('Код;Назва;Од.\n' + Array.from({ length: 20000 }, (_, i) => `N${i};Кріплення ${['болт', 'гайка', 'шайба', 'гвинт'][i % 4]} М${i % 40} довжина ${i} цинк;шт`).join('\n')) }); await note(/додано 20000/);
  await nav('docs'); await page.click('[data-st=all]'); await page.fill('#fq', 'c.png'); await page.waitForTimeout(400); const t0 = Date.now(); await page.locator('[data-doc]').first().click(); await page.waitForSelector('[data-li="0"]'); await page.fill('[data-l="0"][data-k=name]', 'Болт М5 кріплення довжина 12325 цинк'); await page.waitForFunction(() => /12325/.test(document.querySelector('[data-ic="0"]').textContent)); const ms = Date.now() - t0;
  t('20 000 items: hints appear quickly', ms < 3000, ms + ' ms');
  t('no requests at all', w.ext.length === 0, w.ext.join(' ')); t('no JS errors', w.errs.length === 0, w.errs.join(' | '));
  await ctx.close();
}

export async function run() {
  const srv = await serve();
  for (const bn of BROWSERS) { const br = await PW[bn].launch(); try { await goods(bn, br, srv.url + 'ai.html'); } finally { await br.close(); } }
  srv.close();
}
