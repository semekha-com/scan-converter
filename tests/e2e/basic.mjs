// Basic run of the built app (Ukrainian UI): split, ZIP, merge, offline, no tracking.
import { join } from 'node:path';
import { IN, OUT, FILE_URL, BROWSERS, ok } from './common.mjs';
import { chromium, firefox, webkit } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib/dist/pdf-lib.esm.js';
import JSZip from 'jszip/lib/index.js';
const BASE=process.env.BASE||FILE_URL;

export async function run(){
for (const [bn,bt] of [['chromium',chromium],['firefox',firefox],['webkit',webkit]].filter(([n])=>BROWSERS.includes(n))) {
  const br=await bt.launch(); const ctx=await br.newContext({acceptDownloads:true,locale:'uk-UA'}); const page=await ctx.newPage();
  const ext=[],errs=[];
  page.on('request',r=>{const u=r.url();if(!/^(file|data|blob|about):/.test(u)&&!u.startsWith(BASE.replace(/index\.html$/,'')))ext.push(u);});
  page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
  await page.goto(BASE); await page.waitForTimeout(800);
  const net=await page.textContent('#netb'); ok(bn+': offline badge',/без інтернету/.test(net),net);
  // split files
  await page.setInputFiles('#file',[join(IN,'scan.tif'),join(IN,'doc.pdf')]);
  await page.waitForFunction(()=>/Готово/.test(document.getElementById('status').textContent),null,{timeout:60000}).catch(()=>{});
  const st=await page.textContent('#status'); const n=await page.locator('#grid .pg').count();
  ok(bn+': split TIFF(2)+PDF(3) → 5 pages',n===5,st);
  const names=await page.locator('#grid .pg span').allTextContents(); ok(bn+': page names',names.join(',')==='scan_page1.jpg,scan_page2.jpg,doc_page1.jpg,doc_page2.jpg,doc_page3.jpg',names.join(', '));
  if(n){const [d]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.click('#all')]);
    const z=await JSZip.loadAsync(readFileSync(await d.path())); ok(bn+': ZIP has 5 files',Object.keys(z.files).length===5,d.suggestedFilename()+': '+Object.keys(z.files).join(', '));}
  // merge PDF
  await page.click('[data-view="pdf-files"]').catch(()=>{});
  await page.setInputFiles('#pfile',[join(IN,'scan.tif'),join(IN,'doc.pdf'),join(IN,'photo.png')]);
  await page.waitForFunction(()=>!document.getElementById('pmake').disabled,null,{timeout:60000}).catch(()=>{});
  await page.waitForTimeout(1500);
  const cards=await page.locator('#pages .pc').count(); ok(bn+': merge list 6 pages',cards===6,String(cards));
  const est=await page.textContent('#est').catch(()=>'');
  try{const [d]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#pmake')]);
    const b=readFileSync(await d.path()); const doc=await PDFDocument.load(b);
    ok(bn+': merged PDF 6 pages',doc.getPageCount()===6,d.suggestedFilename()+' '+Math.round(b.length/1024)+' KB, estimate '+est);
  }catch(e){ok(bn+': merged PDF',false,e.message);}
  // about page
  await page.click('[data-view="settings"]').catch(()=>{});
  ok(bn+': no stats checkbox',await page.locator('#h-stat').count()===0);
  if(bn==='chromium')await page.screenshot({path:join(OUT,'shots','uk-settings.png'),fullPage:true});
  ok(bn+': no external requests',ext.length===0,ext.join(' '));
  ok(bn+': no JS errors',errs.length===0,errs.join(' | '));
  await br.close();
}
}
