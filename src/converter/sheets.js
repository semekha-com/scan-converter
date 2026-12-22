/* ================= аркуші-розділювачі: друк і поділ пачки ================= */
/* текст у QR починається з SEP: чужі коди на рахунках і чеках пачку не ділять */
/* група «Аркуші з QR» потрібна лише там, де пачка ділиться */
function qrUI(){$('b-qr').hidden=!(curView==='pdf-files'&&$('p-split').value==='qr'||curView==='pdf-dir'&&$('s-group').value==='pack');}
const useQr=()=>$('p-split').value==='qr';
const isSheet=it=>typeof it.qr==='string'&&it.cut!==false;
/* пачка → документи: новий починається після аркуша або там, де користувач натиснув ✂. Самі аркуші в PDF не йдуть */
function packs(list){
  const docs=[],lone=[];let cur=null,sheet=null,sheets=0;
  for(const it of list){
    if(isSheet(it)){sheets++;if(sheet)lone.push(sheet);sheet=it;cur=null;continue;}
    if(!cur||it.cut===true){cur=[];cur.title=sheet?safeName(sheet.qr).slice(0,120):'';docs.push(cur);sheet=null;}
    cur.push(it);
  }
  if(sheet)lone.push(sheet);
  return{docs,sheets,lone};
}
/* назви файлів: з QR, без назви — за номером; однакові отримують _2, _3 */
function packNames(docs,base){
  const used=new Set(),w=String(docs.length).length;
  return docs.map((d,i)=>{const b=d.title||(docs.length>1?base+'_'+String(i+1).padStart(w,'0'):base);let n=b;for(let k=2;used.has(n.toLowerCase());k++)n=b+'_'+k;used.add(n.toLowerCase());return n;});
}
async function readSheet(it){
  const s=it.src;if(s.kind!=='pdf')return engine('sheet',{src:s,idx:it.idx});
  const {cv}=await renderItem({...it,rot:0},150);return engine('sheet',{cv});
}
/* шукає QR на ще не перевірених сторінках; false — зупинено */
async function findSheets(){
  const todo=pItems.filter(it=>it.qr===undefined);if(!todo.length)return true;
  let i=0,bad=0;const pr=$('pprog');
  for await(const r of ahead(todo.length,k=>readSheet(todo[k]).catch(()=>null))){
    if(pStop)return false;
    const it=todo[i++];if(r){it.qr=r.qr;it.bare=r.blank;}else{it.qr=null;bad++;}
    $('pmsg').textContent=T('Шукаю аркуші з QR: ','Looking for QR sheets: ')+i+T(' з ',' of ')+todo.length;
    const p=Math.round(i/todo.length*100);pr.hidden=false;pr.firstElementChild.style.width=p+'%';pr.setAttribute('aria-valuenow',String(p));await tick();
  }
  pr.hidden=true;
  /* порожній зворот самого аркуша (двосторонній сканер) позначаємо, щоб його можна було вилучити */
  pItems.forEach((it,k)=>{if(k&&it.bare&&!it.seen&&typeof pItems[k-1].qr==='string')it.seen={blank:true,up:null};});
  $('pmsg').textContent=bad?T('Не вдалося перевірити сторінок: ','Pages that could not be checked: ')+bad+'.':'';
  return true;
}
/* запускається сама, коли обрано поділ за аркушами */
async function sheetsSoon(){
  if(!useQr()||pBusy||!pItems.some(it=>it.qr===undefined))return;
  pLock(true);pStop=false;
  try{if(!await findSheets())$('pmsg').textContent=T('Зупинено. Аркуші знайдено не всі.','Stopped. Not all sheets were found.');}
  finally{$('pprog').hidden=true;pLock(false);estimateSoon();}
}
/* підсумок над сторінками */
function packInfo(){
  const el=$('packInfo');el.hidden=!useQr()||!pItems.length;if(el.hidden)return;
  if(pItems.some(it=>it.qr===undefined)){el.textContent=T('Аркуші з QR ще не шукали.','QR sheets have not been looked for yet.');return;}
  const {docs,sheets,lone}=packs(pItems),nm=packNames(docs,safeName($('p-name').value)||T('документ','document'));
  el.textContent=(sheets||docs.length>1?T('Аркушів: '+sheets+', документів: '+docs.length+'. ','Sheets: '+sheets+', documents: '+docs.length+'. ')+nm.slice(0,12).map((n,i)=>n+' ('+docs[i].length+T(' с.',' p.')+')').join(', ')+(nm.length>12?'…':'')+'.':T('Аркушів з QR не знайдено, вийде один PDF. Почати документ із потрібної сторінки можна кнопкою ✂.','No QR sheets found, there will be one PDF. Use ✂ to start a document at a page.'))
    +(lone.length?T(' Після аркуша немає сторінок: ',' No pages after the sheet: ')+lone.map(s=>'«'+(s.qr||T('без назви','no name'))+'»').join(', ')+'.':'');
}
/* позначка на картці: аркуш або початок документа */
function packMarks(){
  const m=new Map();if(!useQr())return m;const {docs}=packs(pItems);
  pItems.forEach(it=>{if(isSheet(it))m.set(it,T('Аркуш: ','Sheet: ')+(it.qr||T('без назви','no name')));});
  if(docs.length>1||m.size)docs.forEach((d,i)=>m.set(d[0],T('Документ ','Document ')+(i+1)));
  return m;
}
const cutBtn=(it,i)=>useQr()?`<button type="button" class="cut" data-a="c" data-i="${i}" title="${typeof it.qr==='string'?T('Аркуш чи звичайна сторінка','Sheet or ordinary page'):T('Почати або не починати документ із цієї сторінки','Start or do not start a document here')}" aria-label="${T('Межа документа','Document boundary')}">✂</button>`:'';
function toggleCut(it){if(typeof it.qr==='string')it.cut=it.cut===false?undefined:false;else it.cut=it.cut===true?undefined:true;}

/* ---- друк аркушів ---- */
function drawSheet(name){
  const W=1654,H=2339,[cv,x]=canvas(W,H);
  const q=qrcode(0,'H');qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];q.addData(SEP+name,'Byte');q.make();
  const n=q.getModuleCount(),m=Math.floor(980/n),s=m*n,x0=Math.round((W-s)/2),y0=420;
  x.fillStyle='#000';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect(x0+c*m,y0+r*m,m,m);
  const ff='"IBM Plex Sans",Arial,sans-serif';x.textAlign='center';
  x.font='500 44px '+ff;x.fillText(T('Аркуш-розділювач','Separator sheet'),W/2,250);
  /* назва великими літерами на два-три рядки */
  let px=88,L=[];
  for(;px>=36;px-=8){x.font='600 '+px+'px '+ff;L=[];let l='';for(const w of name.split(/(?<=[\s\-_.])/)){if(l&&x.measureText(l+w).width>W-260){L.push(l);l=w;}else l+=w;}if(l)L.push(l);if(L.length<=3&&L.every(z=>x.measureText(z).width<=W-200))break;}
  L.slice(0,4).forEach((z,i)=>x.fillText(z.trim(),W/2,y0+s+170+i*px*1.25,W-160));
  x.font='400 34px '+ff;x.fillText(T('Покладіть перед першою сторінкою документа. У PDF цей аркуш не потрапить.','Put it before the first page of a document. It will not be in the PDF.'),W/2,H-150,W-160);
  return cv;
}
const sheetNames=()=>{const l=$('qrNames').value.split('\n').map(s=>s.trim().slice(0,100)).filter(Boolean);return l.length?l.slice(0,300):[''];};
$('qrMake').onclick=async()=>{
  const b=$('qrMake'),out=$('qrMsg');if(b.disabled)return;b.disabled=true;
  try{
    await lib('qrgen');await document.fonts.load('600 40px "IBM Plex Sans"','Аa').catch(()=>{});
    const N=sheetNames(),list=N.map(n=>({n})),name=T('аркуші-розділювачі','separator-sheets');
    out.textContent=T('Готую аркуші…','Making the sheets…');
    const enc={get:async it=>{await tick();return bwOut({cv:drawSheet(it.n),pw:A4[0],ph:A4[1]});}};
    const bytes=await checkPdf(await buildPdf(list,'qual',200,0.9,E(),name,()=>{},()=>false,enc),N.length);
    out.textContent=await save(name+'.pdf',new Blob([bytes],{type:'application/pdf'}))?T('Готово, аркушів: ','Done, sheets: ')+N.length+T('. Друкуйте без зменшення, чорним на білому.','. Print at full size, black on white.'):T('Не збережено.','Not saved.');
  }catch(e){out.textContent=T('Помилка: ','Error: ')+(e.message||e);}
  b.disabled=false;
};
