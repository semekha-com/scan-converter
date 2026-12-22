// AI cabinet: journal of saves and undo. Undo may delete only what the cabinet wrote and nobody changed.
import { join } from 'node:path';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { IN, OUT, BROWSERS, ok, serve, watch } from './common.mjs';
import * as PW from 'playwright';
const JSZip = createRequire(import.meta.url)('jszip');

async function check(bn, br, BASE) {
  const t = (n, c, d) => ok(bn + ': journal — ' + n, c, d), dir = bn === 'chromium';
  const ctx = await br.newContext({ acceptDownloads: true, locale: 'uk-UA' }); ctx.setDefaultTimeout(12000); const page = await ctx.newPage(), w = watch(page, new URL('.', BASE).href);
  // the picker is replaced by a folder of the origin-private file system
  if (dir) await page.addInitScript(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('out', { create: true }); });
  const load = async () => { await page.goto(BASE + '?lang=uk'); await page.waitForSelector('body[data-ready]'); }, nav = (v) => page.click(`[data-view=${v}]`), say = () => page.textContent('#note');
  const note = (re) => page.waitForFunction((x) => new RegExp(x).test(document.getElementById('note')?.textContent || ''), re.source), tab = async (s) => { await nav('docs'); return page.$eval(`[data-st=${s}] span`, (e) => +e.textContent); };
  const add = async (names) => {
    await nav('docs'); await page.setInputFiles('#files', names.map((n) => ({ name: n + '.tif', mimeType: 'image/tiff', buffer: readFileSync(join(IN, 'scan.tif')) })));
    for (const n of names) { await nav('docs'); await page.click('[data-st=all]'); await page.locator('[data-doc]', { hasText: n + '.tif' }).first().click(); await page.click('[data-act=manual]');
      for (const [k, v] of Object.entries({ type: 'Акт', number: n, date: '2026-01-05', party: 'ТОВ «Приклад»' })) await page.fill(`[data-f=${k}]`, v); await page.click('#okb'); }
    await nav('docs');
  };
  const undo = async (i = 0) => { await nav('log'); await page.locator('[data-lu]').nth(i).click(); await page.waitForSelector('#ask[open]'); await page.click('#askY'); };
  await load(); await nav('log'); t('empty at first', /Журнал порожній/.test(await page.textContent('#work')));

  // ZIP: undo only returns the documents
  await add(['A1', 'A2']); let d = page.waitForEvent('download'); await page.click('[data-act=saveZip]'); await d; await note(/Збережено 2/); t('saved documents leave the work list', await tab('out') === 2);
  await load(); await undo(); await note(/незбережених документів: 2/); t('ZIP: undo survives a reload and returns documents', await tab('out') === 0 && await tab('ready') === 2);
  await nav('log'); t('an undone save cannot be undone twice', await page.locator('[data-lu]').count() === 0 && /Скасовано/.test(await page.textContent('#work')));
  await page.click('[data-lo]'); t('files of a save are listed', /A1\.tif/.test(await page.textContent('.lf')) && /Приклад\/2026\/Приклад_Акт_A1_2026-01-05\.tif/.test(await page.textContent('.lf')), await page.textContent('.lf'));
  d = page.waitForEvent('download'); await page.click('[data-act=logx]'); const x = await JSZip.loadAsync(readFileSync(await (await d).path())), xml = (await Promise.all(Object.keys(x.files).filter((n) => /xml$/.test(n)).map((n) => x.file(n).async('string')))).join(''); t('journal goes to Excel', /A2\.tif/.test(xml) && /скасовано/.test(xml));

  if (dir) {
    const tree = () => page.evaluate(async () => { const o = []; const walk = async (h, p) => { for await (const [n, x] of h.entries()) if (x.kind === 'file') o.push(p + n); else { o.push(p + n + '/'); await walk(x, p + n + '/'); } }; await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('out', { create: true }), ''); return o.sort(); });
    const put = (p, s) => page.evaluate(async ([p, s]) => { let h = await (await navigator.storage.getDirectory()).getDirectoryHandle('out', { create: true }); const a = p.split('/'), n = a.pop(); for (const k of a) h = await h.getDirectoryHandle(k, { create: true }); const q = await (await h.getFileHandle(n, { create: true })).createWritable(); await q.write(s); await q.close(); }, [p, s]);
    const save = async (n) => { await nav('docs'); await page.click('[data-act=saveDir]'); await note(new RegExp('Збережено ' + n + ' ')); };
    const F = (n) => `Приклад/2026/Приклад_Акт_${n}_2026-01-05.tif`;
    await put('my.txt', 'mine'); await save(2); let a = await tree(); t('folder: files are written', a.includes(F('A1')) && a.includes(F('A2')) && a.some((n) => /^реєстр_/.test(n)), a.join());
    await page.click('#note [data-view=log]'); await load(); await undo(); await note(/Видалено файлів: 3/); a = await tree(); t('folder: undo after a reload removes files, register and own folders, not other files', a.join() === 'my.txt', a.join()); t('folder: documents are unsaved again', await tab('ready') === 2 && await tab('out') === 0);

    // changed and foreign files stay, a missing one is reported, a folder with foreign files stays
    await add(['A3']); await save(3); await put(F('A1'), 'changed'); await put('Приклад/2026/own.txt', 'x'); await page.evaluate(async (p) => { let h = await (await navigator.storage.getDirectory()).getDirectoryHandle('out'); const a = p.split('/'), n = a.pop(); for (const k of a) h = await h.getDirectoryHandle(k); await h.removeEntry(n); }, F('A2'));
    await undo(); await note(/Видалено файлів: 2\. Лишено.*: 1\. Уже не було на місці: 1/); a = await tree(); t('folder: a changed file and other files stay', a.filter((n) => !n.endsWith('/')).join() === ['my.txt', F('A1'), 'Приклад/2026/own.txt'].sort().join(), a.join() + ' ' + await say()); t('folder: the document of a kept file stays saved', await tab('out') === 1 && await tab('ready') === 2);

    // two saves of the same document: undoing the later one leaves it saved by the earlier one
    await save(2); await page.click('[data-st=out]'); await page.click('[data-sel=all]'); await page.click('[data-act=saveDir]'); await note(/Збережено 3 /); await undo(0); await note(/Видалено файлів: 4/); t('folder: a document saved twice stays saved after one undo', await tab('out') === 3, String(await tab('out')));

    // the document is gone from the cabinet: its file may be the only copy
    await page.click('[data-st=all]'); await page.click('[data-sel=all]'); await page.click('[data-act=delSel]'); await page.click('#askY'); await page.waitForSelector('#drop'); const was = (await tree()).filter((n) => /\.tif$/.test(n)).length; await undo(0); await note(/Лишено.*: 2/); t('folder: files of documents deleted from the cabinet are never deleted', (await tree()).filter((n) => /\.tif$/.test(n)).length === was && was === 3, was + ' ' + await say());

    // a file that cannot be deleted now can be tried again
    await add(['B1']); await save(1); await page.evaluate(() => { const o = FileSystemDirectoryHandle.prototype.removeEntry; let n = 0; FileSystemDirectoryHandle.prototype.removeEntry = function (...a) { if (!n++) throw new DOMException('busy', 'NoModificationAllowedError'); return o.apply(this, a); }; });
    await undo(0); await note(/Не вдалося видалити/); await nav('log'); t('folder: a busy file is reported, the save can be undone again', /Скасовано частково/.test(await page.textContent('#work'))); await undo(0); await note(/Видалено файлів: 1/); t('folder: second try finishes', !(await tree()).includes(F('B1')) && await tab('ready') === 1);

    // the folder itself is gone
    await save(1); await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('out', { recursive: true })); await undo(0); await note(/недоступна/); t('folder: a missing folder changes nothing', await tab('out') === 1);
  }
  await nav('log'); mkdirSync(join(OUT, 'shots'), { recursive: true }); if (dir) { await page.locator('[data-lo]').last().click(); await page.screenshot({ path: join(OUT, 'shots', 'ai-log.png') }); }
  await page.click('[data-act=logclr]'); await page.click('#askY'); await page.waitForSelector('.empty'); await load(); await nav('log'); t('cleared for good', /Журнал порожній/.test(await page.textContent('#work')));
  t('no requests at all', w.ext.length === 0, w.ext.join(' ')); t('no JS errors', w.errs.length === 0, w.errs.join(' | ')); await ctx.close();
}
export async function run() {
  const srv = await serve();
  for (const bn of BROWSERS) { const br = await PW[bn].launch(); try { await check(bn, br, srv.url + 'ai.html'); } finally { await br.close(); } }
  srv.close();
}
