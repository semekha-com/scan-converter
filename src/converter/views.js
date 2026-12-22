/* ================= екрани ================= */
const VCFG=()=>({
  'split-files':{t:T('Розбити на сторінки — файли','Split into pages — files'),d:T('Кожна сторінка TIFF або PDF стає окремим JPEG або PNG.','Each page of a TIFF or PDF becomes a separate JPEG or PNG.'),tb:'tb-files',w:'w-files',p:['b-jpg','b-enh'],open:['b-jpg']},
  'split-dir':{t:T('Розбити на сторінки — ціла папка','Split into pages — whole folder'),d:T('Знаходить TIFF і PDF у папці та підпапках і кладе сторінки поруч з оригіналами. Уже зроблене пропускається.','Finds TIFF and PDF files in a folder and its subfolders and saves the pages next to the originals. Work already done is skipped.'),tb:'tb-dir',w:'w-dir',p:['b-scan-jpg','b-scan','b-jpg','b-enh'],open:['b-scan-jpg']},
  'pdf-files':{t:T('Зібрати PDF — файли','Merge into PDF — files'),d:T('Об’єднує PDF, JPEG, PNG і TIFF в один PDF потрібного розміру або в кілька частин.','Merges PDF, JPEG, PNG and TIFF into one PDF of the size you need, or into several parts.'),tb:'tb-pdf',w:'w-pdf',p:['b-est','b-out','b-qr','b-pdf','b-enh'],open:['b-pdf']},
  'pdf-dir':{t:T('Зібрати PDF — ціла папка','Merge into PDF — whole folder'),d:T('Кожна папка — в один PDF, кожен файл окремо, або пачки з аркушами QR — на документи. Наявні PDF не дублюються й не перезаписуються.','Each folder becomes one PDF, each file its own PDF, or packs with QR sheets are split into documents. Existing PDFs are never duplicated or overwritten.'),tb:'tb-dir',w:'w-dir',p:['b-src-pdf','b-qr','b-scan','b-pdf','b-enh'],open:['b-src-pdf']},
  'history':{t:T('Історія','History'),d:T('Що, коли і з якими параметрами було зроблено.','What was done, when and with which settings.'),tb:'tb-hist',w:'w-hist',p:[]},
  'settings':{t:T('Налаштування та про програму','Settings and about'),d:T('Можливості, гарячі клавіші, файл налаштувань і ліцензії.','Features, keyboard shortcuts, settings file and licenses.'),tb:null,w:'w-set',p:[]}
});
function view(v){
  if(busy||pBusy)return;
  disarmAll();
  curView=v;const c=VCFG()[v],park=$('park');
  [...$('tb').children,...$('work').children,...$('panel').children].forEach(n=>park.appendChild(n));
  if(c.tb)$('tb').appendChild($(c.tb));$('tb').hidden=!c.tb;
  $('work').appendChild($(c.w));c.p.forEach(id=>{const el=$(id);if(el.tagName==='DETAILS')el.open=(c.open||[]).includes(id);$('panel').appendChild(el);});
  $('panel').hidden=!c.p.length;$('body').classList.toggle('nopanel',!c.p.length);
  $('vt').textContent=c.t;$('vd').textContent=c.d;$('vd').hidden=!c.d;
  document.querySelectorAll('#nav [data-view]').forEach(b=>b.setAttribute('aria-current',b.dataset.view===v?'page':'false'));
  if(v==='split-dir'||v==='pdf-dir'){$('convL').textContent=v==='pdf-dir'?T('Створити PDF','Create PDF'):T('Конвертувати','Convert');switchAct(act());}
  document.title=c.t+' — Semekha Scan Converter';
  if(typeof autoInfo==='function')autoInfo();
  qrUI();
  syncPreview();
  saveSet();
}
document.querySelectorAll('#nav [data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
/* панель параметрів — акордеон: відкрита одна група */
$('panel').addEventListener('toggle',e=>{const d=e.target;if(d.tagName!=='DETAILS'||!d.open)return;$('panel').querySelectorAll('details[open]').forEach(x=>{if(x!==d)x.open=false;});setTimeout(()=>d.scrollIntoView({block:'nearest',behavior:'smooth'}),30);},true);

