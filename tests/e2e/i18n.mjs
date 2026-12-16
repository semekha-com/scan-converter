// English UI: no Cyrillic left anywhere, every flow in English, switching back to Ukrainian.
import { join } from 'node:path';
import { IN, OUT, FILE_URL, BROWSERS, ok } from './common.mjs';
import { chromium, firefox, webkit } from 'playwright';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib/dist/pdf-lib.esm.js';
import JSZip from 'jszip/lib/index.js';
const BASE=process.env.BASE||FILE_URL;
const ALLOW=new Set(['УКР','Українська','Language / Мова','Мова / Language']);
// all Cyrillic visible to the user anywhere in the page (texts, tooltips, option labels, input values)
const cyr=page=>page.evaluate(([allow])=>{
  const A=new Set(allow),out=new Set(),re=/[А-Яа-яІіЇїЄєҐґ]/;
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=w.nextNode();n;n=w.nextNode()){const p=n.parentNode.nodeName;if(p==='SCRIPT'||p==='STYLE')continue;const t=n.nodeValue.trim();if(re.test(t)&&!A.has(t))out.add(t);}
  document.querySelectorAll('[title],[aria-label],input[type=text]').forEach(e=>{for(const v of [e.getAttribute('title'),e.getAttribute('aria-label'),e.value])if(v&&re.test(v)&&!A.has(v))out.add('«attr» '+v);});
  if(re.test(document.title))out.add('«title» '+document.title);
  return [...out];
},[[...ALLOW]]);
const views=['split-files','split-dir','pdf-files','pdf-dir','history','settings'];
export async function run(){
for (const [bn,bt] of [['chromium',chromium],['firefox',firefox],['webkit',webkit]].filter(([n])=>BROWSERS.includes(n))) {
  const br=await bt.launch(); const ctx=await br.newContext({acceptDownloads:true,locale:'uk-UA'}); const page=await ctx.newPage();
  const errs=[],ext=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
  page.on('request',r=>{const u=r.url();if(!/^(file|data|blob|about):/.test(u)&&!u.startsWith(BASE.replace(/index\.html$/,'')))ext.push(u);});
  await page.goto(BASE);await page.waitForTimeout(500);
  ok(bn+': default uk for uk browser',await page.textContent('#vt')==='Розбити на сторінки — файли',await page.textContent('#vt'));
  // switch to English with the sidebar button
  await page.click('[data-lang=en]');
  ok(bn+': html lang=en',await page.getAttribute('html','lang')==='en');
  for(const v of views){await page.click(`[data-view="${v}"]`);await page.waitForTimeout(150);}
  let left=await cyr(page);ok(bn+': EN idle — no Cyrillic anywhere',left.length===0,left.join(' | '));
  if(bn==='chromium')for(const v of views){await page.click(`[data-view="${v}"]`);await page.screenshot({path:join(OUT,'shots',`en-${v}.png`)});}
  // split files
  await page.click('[data-view="split-files"]');
  await page.setInputFiles('#file',[join(IN,'scan.tif'),join(IN,'doc.pdf')]);
  await page.waitForFunction(()=>/^Done/.test(document.getElementById('status').textContent),null,{timeout:60000}).catch(()=>{});
  const names=await page.locator('#grid .pg span').allTextContents();
  ok(bn+': EN split names',names.join(',')==='scan_page1.jpg,scan_page2.jpg,doc_page1.jpg,doc_page2.jpg,doc_page3.jpg',(await page.textContent('#status'))+' '+names.join(','));
  const [d1]=await Promise.all([page.waitForEvent('download'),page.click('#all')]);ok(bn+': EN zip name',d1.suggestedFilename()==='pages.zip',d1.suggestedFilename());
  // merge pdf
  await page.click('[data-view="pdf-files"]');
  await page.setInputFiles('#pfile',[join(IN,'scan.tif'),join(IN,'doc.pdf'),join(IN,'photo.png')]);
  await page.waitForFunction(()=>!document.getElementById('pmake').disabled&&/KB|MB/.test(document.getElementById('est').textContent),null,{timeout:60000}).catch(()=>{});
  ok(bn+': EN estimate',/KB|MB/.test(await page.textContent('#est')),(await page.textContent('#est'))+' / '+(await page.textContent('#estSub')));
  await page.check('input[name=pm][value=size]');await page.click('#b-out summary');await page.selectOption('#p-split','n');await page.fill('#p-n','2');await page.dispatchEvent('#p-n','input');
  await page.waitForFunction(()=>/part/.test(document.getElementById('estSub').textContent),null,{timeout:60000}).catch(()=>{});
  ok(bn+': EN estimate parts',/3 parts/.test(await page.textContent('#estSub')),await page.textContent('#estSub'));
  await page.selectOption('#p-split','none');await page.click('#b-pdf summary');await page.check('input[name=pm][value=qual]');await page.waitForTimeout(800);
  const [d2]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#pmake')]);
  const doc=await PDFDocument.load(readFileSync(await d2.path()));
  ok(bn+': EN merged PDF',doc.getPageCount()===6&&doc.getCreator().startsWith('Semekha Scan Converter'),d2.suggestedFilename()+' · '+doc.getCreator()+' · '+await page.textContent('#pmsg'));
  // enhancement panel
  await page.click('#b-enh summary');await page.click('#e-doc');await page.waitForTimeout(400);
  ok(bn+': EN enhancement summary',/deskew/.test(await page.textContent('#enhSum')),await page.textContent('#enhSum'));
  await page.click('#e-reset');
  // folder flow (ZIP mode)
  await page.click('[data-view="split-dir"]');
  let dirOk=true;try{await page.setInputFiles('#dirinp',join(IN,'dir'));}catch(e){dirOk=false;ok(bn+': folder input',false,e.message);}
  if(dirOk){
    await page.click('#find');await page.waitForFunction(()=>document.getElementById('stop').hidden&&/Found|nothing|No /.test(document.getElementById('msg').textContent),null,{timeout:60000}).catch(()=>{});
    ok(bn+': EN folder find',/^Found/.test(await page.textContent('#msg')),(await page.textContent('#msg'))+' | '+(await page.textContent('#sum'))+' | '+(await page.textContent('#rows')));
    if(!await page.isDisabled('#conv')){
      const [d3]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#conv')]);
      const z=await JSZip.loadAsync(readFileSync(await d3.path()));
      ok(bn+': EN folder convert ZIP',Object.keys(z.files).some(f=>/scan_page1\.jpg$/.test(f)),d3.suggestedFilename()+': '+Object.keys(z.files).join(', '));
      ok(bn+': EN folder message',/^Done/.test(await page.textContent('#msg')),await page.textContent('#msg'));
    }
    await page.click('[data-view="pdf-dir"]');await page.click('#find');
    await page.waitForFunction(()=>document.getElementById('stop').hidden&&/Found|nothing|No /.test(document.getElementById('msg').textContent),null,{timeout:60000}).catch(()=>{});
    ok(bn+': EN pdf-dir find',/Found/.test(await page.textContent('#msg')),(await page.textContent('#msg'))+' | '+(await page.textContent('#rows')));
    const [d4]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#csv')]);ok(bn+': EN report name',/^report_/.test(d4.suggestedFilename()),d4.suggestedFilename());
  }
  await page.click('[data-view="history"]');
  ok(bn+': EN history',/Files → pages|PDF created/.test(await page.textContent('#hlist')),(await page.textContent('#hlist')).slice(0,200));
  if(bn==='chromium'){await page.screenshot({path:join(OUT,'shots','en-history-filled.png')});await page.click('[data-view="pdf-files"]');await page.screenshot({path:join(OUT,'shots','en-pdf-filled.png')});}
  left=await cyr(page);
  // history details created in EN must be EN; file names of test files are latin, so any Cyrillic is a miss
  ok(bn+': EN after work — no Cyrillic',left.length===0,left.join(' | '));
  // persistence + switch back
  await page.reload();await page.waitForTimeout(500);
  ok(bn+': EN persists after reload',(await page.textContent('#vt')).match(/[A-Za-z]/)&&!(await page.textContent('#vt')).match(/[А-Яа-я]/),await page.textContent('#vt'));
  await page.click('[data-view="settings"]');await page.selectOption('#s-lang','uk');
  ok(bn+': back to UK',await page.textContent('#vt')==='Налаштування та про програму'&&await page.inputValue('#s-tpl')==='{назва}_page{N}'&&await page.inputValue('#s-skip')==='архів, archive',await page.textContent('#vt')+' · '+await page.inputValue('#s-tpl')+' · '+await page.inputValue('#s-skip'));
  for(const v of views){await page.click(`[data-view="${v}"]`);}
  const enLeft=await page.evaluate(()=>{const out=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);for(let n=w.nextNode();n;n=w.nextNode()){const p=n.parentNode.nodeName;if(p==='SCRIPT'||p==='STYLE')continue;const t=n.nodeValue.trim();if(/\b(the|and|Choose|Files|Pages|History|Settings|Merge|Split)\b/.test(t.replace('GitHub Pages','')))out.add(t);}return [...out];});
  ok(bn+': UK — no English UI words left',enLeft.length===0,enLeft.join(' | '));
  ok(bn+': no JS errors',errs.length===0,errs.join(' | '));ok(bn+': no external requests',ext.length===0,ext.join(' '));
  await ctx.close();
  // English browser → English by default
  const c2=await br.newContext({locale:'en-US'});const p2=await c2.newPage();await p2.goto(BASE);await p2.waitForTimeout(400);
  ok(bn+': default en for en browser',await p2.textContent('#vt')==='Split into pages — files',await p2.textContent('#vt'));
  if(bn==='chromium'){await p2.setViewportSize({width:390,height:844});await p2.screenshot({path:join(OUT,'shots','en-mobile.png')});}
  await c2.close();await br.close();
}
}
