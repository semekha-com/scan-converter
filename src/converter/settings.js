/* ================= налаштування (запам'ятовуються) ================= */
const ids=['s-fmt','s-tif','s-pdf','s-rec','s-pair','s-q','s-where','s-tpl','s-ex-mode','s-skip','s-src-jpg','s-src-png','s-src-tif','s-group','s-own','s-turn',...EIDS,'p-dpi','p-q','p-mb','p-page','p-split','p-n','p-smb','p-autobw','s-theme'];
const VIEWS=['split-files','split-dir','pdf-files','pdf-dir','history','settings'];
const DEF={};ids.forEach(k=>{const e=$(k);DEF[k]=e.type==='checkbox'?e.checked:e.value;});DEF.pm='qual';DEF.view='split-files';DEF.hist=true;
let curView='split-files';
const pm=()=>(document.querySelector('input[name=pm]:checked')||{}).value||'qual';
function applyTheme(){const t=$('s-theme').value;if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;}
$('s-theme').addEventListener('change',()=>{applyTheme();saveSet();});
function applySet(v){
  if(v['s-suf']&&!v['s-tpl'])v['s-tpl']='{назва}'+v['s-suf']+'{N}'; /* перехід зі старої версії */
  if(v['s-tpl']==='{назва}_стор{N}')v['s-tpl']='{назва}_page{N}'; /* 1.3: стандартні назви сторінок — _page{N} */
  ids.forEach(k=>{if(v[k]===undefined)return;const e=$(k);if(e.type==='checkbox')e.checked=!!v[k];else e.value=v[k];if(e.tagName==='SELECT'&&e.selectedIndex<0)e.value=DEF[k];});
  const r=v.pm&&document.querySelector('input[name=pm][value="'+String(v.pm).replace(/[^a-z]/g,'')+'"]');if(r)r.checked=true;
  if(v.hist!==undefined)$('h-on').checked=!!v.hist;
  if(VIEWS.includes(v.view))curView=v.view;
  applyTheme();
}
function getSet(){const o={};ids.forEach(k=>{const e=$(k);o[k]=e.type==='checkbox'?e.checked:e.value;});o.pm=pm();o.view=curView;o.hist=$('h-on').checked;return o;}
try{applySet(JSON.parse(localStorage.getItem('tif2jpg')||'{}'));}catch(e){}
function saveSet(){try{localStorage.setItem('tif2jpg',JSON.stringify(getSet()));}catch(e){}}

/* шаблон назв JPEG */
const TOKS=/(\{(?:назва|N|дата|папка)\})/;
const TPL_DEF={uk:'{назва}_page{N}',en:'{name}_page{N}'};
/* англійські мітки {name} {date} {folder} — синоніми українських */
const normTpl=t=>t.replace(/\{name\}/gi,'{назва}').replace(/\{date\}/gi,'{дата}').replace(/\{folder\}/gi,'{папка}');
function tpl(){let t=normTpl(safeName($('s-tpl').value)||TPL_DEF[lang]);if(!t.includes('{N}'))t+='_{N}';return t;}
function tplName(v){return tpl().replace(/\{(назва|N|дата|папка)\}/g,(m,k)=>v[k]??'');}
/* сторінки, нарізані раніше зі старим «_стор{N}», теж вважаються готовими */
function tplRe(v,any){
  const part=t=>t.split(TOKS).map(p=>p==='{N}'?'(\\d+)':p==='{дата}'?'\\d{4}-\\d{2}-\\d{2}':p==='{назва}'?(any?'.+':reEsc(v['назва'].toLowerCase())):p==='{папка}'?(any?'.*':reEsc((v['папка']||'').toLowerCase())):reEsc(p.toLowerCase())).join('');
  const t=tpl(),old=t.replace('_page{N}','_стор{N}');
  return new RegExp('^(?:'+part(t)+(old!==t?'|'+part(old):'')+')\\.(jpe?g|png)$');
}
const tplNum=m=>+(m[1]??m[2]); /* номер сторінки з будь-якої гілки tplRe */
function S(){
  saveSet();const [dpi,q]=$('s-q').value.split('|').map(Number);
  return{tif:$('s-tif').checked,pdf:$('s-pdf').checked,rec:$('s-rec').checked,pair:$('s-pair').value,dpi,q,sub:$('s-where').value==='sub'?'jpg':'',ex:$('s-ex-mode').value,
    skip:new Set($('s-skip').value.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)),
    fmt:$('s-fmt').value,srcJpg:$('s-src-jpg').checked,srcPng:$('s-src-png').checked,srcTif:$('s-src-tif').checked,group:$('s-group').value,own:$('s-own').checked};
}
function example(){
  const v={'назва':T('Сертифікат','Certificate'),'дата':today(),'папка':T('Партія_12','Batch_12')};
  $('tplEx').textContent=tplName({...v,N:'1'})+'.'+($('s-fmt').value==='png'?'png':'jpg');
  const fm=$('s-fmt').value;
  $('b-jpg-s').textContent=({jpg:'JPEG',auto:T('Авто','Auto'),png:'PNG'})[fm]+' · '+$('s-q').value.split('|')[0]+' dpi';
  $('fmtHint').textContent=fm==='jpg'?T('Найсумісніший. Для ч/б сканів у 3–5 разів більший за TIFF.','Most compatible. For B/W scans 3–5× larger than the TIFF.'):fm==='png'?T('Без втрат. Ч/б скани в 8 разів менші за JPEG, фото — навпаки більші.','Lossless. B/W scans are 8× smaller than JPEG, photos are larger.'):T('Найменший розмір: ч/б сторінки — PNG без втрат, кольорові й фото — JPEG.','Smallest size: B/W pages as lossless PNG, colour pages and photos as JPEG.');
  $('qHint').textContent=fm==='jpg'?T('JPEG на сторінку: ~1 МБ / ~400 КБ / ~250 КБ.','JPEG per page: ~1 MB / ~400 KB / ~250 KB.'):fm==='png'?T('PNG (ч/б): ~60 / ~40 / ~25 КБ; фото — кілька МБ.','PNG (B/W): ~60 / ~40 / ~25 KB; photos — several MB.'):T('Ч/б PNG: ~25–60 КБ; кольоровий JPEG: ~250 КБ–1 МБ.','B/W PNG: ~25–60 KB; colour JPEG: ~250 KB–1 MB.');
  sums();
}
function sums(){
  const f=[$('s-tif').checked&&'TIFF',$('s-pdf').checked&&'PDF'].filter(Boolean).join(', ')||T('нічого','nothing');
  $('b-scan-jpg-s').textContent=f+($('s-where').value==='sub'?' → jpg/':'');
  const g=[$('s-src-jpg').checked&&'JPG',$('s-src-png').checked&&'PNG',$('s-src-tif').checked&&'TIFF'].filter(Boolean).join('/')||T('нічого','nothing');
  $('b-src-pdf-s').textContent=$('s-group').value==='pack'?T('пачки з QR','packs with QR'):g;
  $('f-src').hidden=$('f-own').hidden=$('s-group').value==='pack';$('f-pack').hidden=$('s-group').value!=='pack';qrUI();
  $('b-scan-s').textContent=($('s-rec').checked?T('підпапки','subfolders'):T('без підпапок','no subfolders'))+' · '+($('s-ex-mode').value==='skip'?T('без повторів','skip finished'):T('перезапис','overwrite'));
  $('b-pdf-s').textContent=pdfModeText();
  const sp=$('p-split').value;$('b-out-s').textContent={none:T('один PDF','one PDF'),n:T('по '+$('p-n').value+' стор.','every '+$('p-n').value+' pages'),each:T('кожна окремо','one per file'),src:T('за файлами','by source file'),qr:T('за аркушами QR','by QR sheets'),mb:T('до '+$('p-smb').value+' МБ','up to '+$('p-smb').value+' MB')}[sp];
  const ct=normTpl($('s-tpl').value.trim());
  document.querySelectorAll('[data-tpl]').forEach(b=>b.setAttribute('aria-pressed',String(normTpl(b.dataset.tpl)===ct)));
  const cm=+$('p-mb').value;
  document.querySelectorAll('[data-mb]').forEach(b=>b.setAttribute('aria-pressed',String(pm()==='size'&&+b.dataset.mb===cm)));
}
document.querySelectorAll('[data-tpl]').forEach(b=>b.onclick=()=>{$('s-tpl').value=b.dataset.tpl;example();saveSet();folderDirty();});
['s-fmt','s-tif','s-pdf','s-rec','s-pair','s-q','s-where','s-tpl','s-ex-mode','s-skip','s-src-jpg','s-src-png','s-src-tif','s-group','s-own','s-turn'].forEach(k=>$(k).addEventListener('change',()=>{example();saveSet();folderDirty();}));
$('s-tpl').addEventListener('input',example);

