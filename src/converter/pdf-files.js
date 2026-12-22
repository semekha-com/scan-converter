/* ================= ЗІБРАТИ PDF: ФАЙЛИ ================= */
let pSrc=[],pItems=[],pBusy=false,pStop=false;
async function addPdfFiles(files){
  const list=[...files].filter(f=>kindOf(f.name));
  if(!list.length){$('pmsg').textContent=T('Потрібні файли PDF, JPEG, PNG або TIFF.','PDF, JPEG, PNG or TIFF files are needed.');return;}
  if(!pItems.length)$('p-name').value=stem(list[0].name);
  clearPreview('pdf-files');
  let shown=0,first=true;
  for(const f of list){
    let s;try{$('pmsg').textContent=T('Читаю ','Reading ')+f.name+'…';s=await addSrc(f);}
    catch(e){$('pmsg').textContent=T('Не вдалося прочитати «'+f.name+'»: ','Could not read “'+f.name+'”: ')+(e.message||e);continue;}
    pSrc.push(s);if(first&&pItems.length){pUndo.push(pSnap());pRedo=[];}first=false;for(let i=0;i<s.n;i++)pItems.push({key:s.id+'_'+i,src:s,idx:i,rot:0,thumb:null});
    if(Date.now()-shown>300){drawPages();shown=Date.now();}
  }
  $('pmsg').textContent='';drawPages();thumbs();estimateSoon();sheetsSoon();
}
async function thumbs(){
  for(const it of pItems){
    if(!pItems.includes(it)||it.thumb!==null||it.busy)continue;it.busy=true;
    try{
      const pic=await pageImage(it,28),[c,x]=canvas(pic.width,pic.height);x.drawImage(pic,0,0);if(pic.close)pic.close();it.thumb=c.toDataURL('image/jpeg',0.7);
      if(!pvByView['pdf-files']){const big=await pageImage(it,110);if(pItems.includes(it))setPreview(big,'pdf-files');}
    }catch(e){it.thumb='';}
    it.busy=false;drawThumb(it);await tick();
  }
}
const thumbImg=it=>it.thumb?`<img draggable="false" src="${it.thumb}" alt="" style="transform:rotate(${it.rot*90}deg)">`:'';
function drawThumb(it){const c=$('pages').children[pItems.indexOf(it)];if(c)c.querySelector('.th').insertAdjacentHTML('beforeend',thumbImg(it));}
const KN={pdf:'PDF',tif:'TIFF',img:'IMG'};
function drawPages(){
  const ae=document.activeElement,keep=ae&&$('pages').contains(ae)&&ae.dataset.a?{a:ae.dataset.a,i:ae.dataset.i}:null;
  const lastIdx=pItems.length-1,pk=packMarks();
  $('pages').innerHTML=pItems.map((it,i)=>`<div class="pc${isEmpty(it)||isTurned(it)||isSheet(it)&&useQr()?' q':''}"><div class="th" title="${T('Перетягніть, щоб змінити порядок','Drag to reorder')}"><i>${i+1}</i><em>${KN[it.src.kind]}</em>${thumbImg(it)}${pageMark(it)}</div>${pk.has(it)?`<p class="pk">${esc(pk.get(it))}</p>`:''}<p class="cap">${esc(it.src.name)}${it.src.n>1?T(' · с.',' · p.')+(it.idx+1):''}</p><div class="bt"><button type="button" data-a="l" data-i="${i}"${i===0?' disabled':''} title="${T('Раніше','Earlier')}" aria-label="${T('Перемістити раніше','Move earlier')}">←</button><button type="button" data-a="r" data-i="${i}"${i===lastIdx?' disabled':''} title="${T('Пізніше','Later')}" aria-label="${T('Перемістити пізніше','Move later')}">→</button><button type="button" data-a="o" data-i="${i}" title="${T('Повернути на 90°','Rotate 90°')}" aria-label="${T('Повернути на 90°','Rotate 90°')}">⟳</button><button type="button" data-a="x" data-i="${i}" title="${T('Видалити','Delete')}" aria-label="${T('Видалити сторінку','Delete page')}">✕</button>${cutBtn(it,i)}</div></div>`).join('');
  if(keep){const el=$('pages').querySelector(`button[data-i="${keep.i}"][data-a="${keep.a}"]:not(:disabled)`);if(el)el.focus();}
  const n=pItems.length,srcN=new Set(pItems.map(i=>i.src)).size;
  $('pinfo').textContent=n?T('Сторінок: '+n+' з '+pl(srcN,'файлу','файлів','файлів')+'. Порядок змінюється перетягуванням або кнопками під сторінками.','Pages: '+n+' from '+enPl(srcN,'file')+'. Reorder by dragging or with the buttons under each page.'):'';
  $('pdrop').classList.toggle('small',!!n);
  ['psort','pclr','pmake'].forEach(k=>$(k).disabled=!n||pBusy);
  $('p-add').classList.toggle('pri',!n);$('pmake').classList.toggle('pri',!!n);
  if(!n){$('est').textContent='—';$('estSub').textContent=T('Додайте файли','Add files');$('estNote').textContent='';}
  pagesUI();
}
$('pages').addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');if(!b||pBusy)return;const i=+b.dataset.i,a=b.dataset.a;
  let ni=i,na=a;const was=pSnap();
  if(a==='l'&&i>0){[pItems[i-1],pItems[i]]=[pItems[i],pItems[i-1]];ni=i-1;if(ni===0)na='r';}
  else if(a==='r'&&i<pItems.length-1){[pItems[i+1],pItems[i]]=[pItems[i],pItems[i+1]];ni=i+1;if(ni===pItems.length-1)na='l';}
  else if(a==='o')pItems[i].rot=(pItems[i].rot+1)%4;
  else if(a==='c')toggleCut(pItems[i]);
  else if(a==='x'){pItems.splice(i,1);ni=Math.min(i,pItems.length-1);}
  else return;
  pUndo.push(was);if(pUndo.length>200)pUndo.shift();pRedo=[];
  drawPages();
  if(pItems.length){
    const target=$('pages').querySelector(`button[data-i="${ni}"][data-a="${na}"]:not(:disabled)`)||$('pages').querySelector(`button[data-i="${ni}"]:not(:disabled)`);
    if(target)target.focus();
  }else $('pdrop').focus();
  estimateSoon();
});
$('psort').onclick=()=>{if(pBusy)return;pChange(()=>pItems.sort((a,b)=>coll.compare(a.src.name,b.src.name)||a.idx-b.idx));drawPages();estimateSoon();};
function clearPdf(){clearTimeout(estT);estTok++;estPending=false;pSrc.forEach(dropSrc);pSrc=[];pItems=[];pUndo=[];pRedo=[];$('pmsg').textContent='';$('pprog').hidden=true;$('pprog').firstElementChild.style.width='0%';$('pprog').setAttribute('aria-valuenow','0');clearPreview('pdf-files');drawPages();}
$('pclr').onclick=()=>{if(!pBusy&&pItems.length)armConfirm($('pclr'),'Очистити','Clear','Точно очистити?','Confirm clear?',clearPdf);};
$('p-name').addEventListener('input',packInfo);
$('p-add').onclick=()=>$('pfile').click();

/* розділення */
function parts(list){
  const sp=$('p-split').value,n=Math.max(1,+$('p-n').value||1),out=[];
  if(sp==='n')for(let i=0;i<list.length;i+=n)out.push(list.slice(i,i+n));
  else if(sp==='each')list.forEach(x=>out.push([x]));
  else if(sp==='src')list.forEach(x=>{const l=out[out.length-1];if(l&&l[0].src===x.src)l.push(x);else out.push([x]);});
  else if(sp==='qr')return packs(list).docs;
  else out.push(list.slice());
  return out;
}
function splitUI(){const sp=$('p-split').value;$('f-n').hidden=sp!=='n';$('f-qr').hidden=sp!=='qr';$('f-smb').hidden=sp!=='mb';$('splitHint').textContent=sp==='mb'&&pm()==='size'?T('У режимі «Частинами до X МБ» стиснення «Під розмір файлу» не діє — використовуються роздільність і якість з «Задати якість».','With “Parts of up to X MB”, “Fit a file size” does not apply — resolution and quality from “Set quality” are used.'):T('Кілька частин — одним ZIP.','Several parts are saved as one ZIP.');}

/* прогноз */
let estTok=0,estT=0,estPending=false;
function estimateSoon(){clearTimeout(estT);estTok++;if(!pItems.length){estPending=false;drawPages();return;}estPending=true;$('est').textContent=T('рахую…','calculating…');$('estSub').textContent='';$('estNote').textContent='';estT=setTimeout(doEstimate,450);}
async function doEstimate(){
  if(!pItems.length||pBusy)return;const tok=++estTok,alive=()=>tok===estTok,e=E(),sp=$('p-split').value;
  let mode=pm();if(sp==='mb'&&mode==='size')mode='qual';
  const P=parts(pItems),all=P.flat(),n=all.length;if(!n){estPending=false;$('est').textContent='—';return;}
  try{
    if(mode==='size'){
      const target=+$('p-mb').value*1048576;if(!(target>0)){estPending=false;$('est').textContent='—';return;}
      const r=await fitLadder(P[0],target,e,alive);if(!alive())return;
      estPending=false;
      $('est').textContent='≈ '+kb(r.size)+(P.length>1?T(' / частина',' / part'):'');
      $('estSub').textContent=T(n+' стор.',enPl(n,'page'))+(P.length>1?' · '+nParts(P.length):'')+' · '+r.dpi+' dpi'+(r.bw?T(', ч/б',', B/W'):T(', якість ',', quality ')+Math.round(r.q*100));
      $('estNote').textContent=r.size>target?T('Навіть за найсильнішого стиснення не влазить. Увімкніть чорно-білий режим у «Покращенні зображення» або розділіть на частини.','Does not fit even with the strongest compression. Turn on black-and-white in “Image enhancement” or split into parts.'):(r.dpi<120&&!r.bw?T('Текст може стати погано читабельним. Для документів увімкніть чорно-білий режим — так влізе значно краща якість.','Text may become hard to read. For documents, turn on black-and-white — much better quality will fit.'):'');
    }else{
      const dpi=+$('p-dpi').value,q=+$('p-q').value/100,v=await estimate(all,mode,dpi,q,e,alive);if(!alive())return;
      estPending=false;
      let sub=T(n+' стор.',enPl(n,'page'));
      if(sp==='mb'){const lim=+$('p-smb').value*1048576;sub+=' · ≈ '+nParts(Math.max(1,Math.ceil(v/(lim*0.95))))+T(' до ',' up to ')+kb(lim);}
      else if(P.length>1)sub+=' · '+nParts(P.length);
      $('est').textContent=(n>4||mode==='keep'?'≈ ':'')+kb(v);$('estSub').textContent=sub+' · '+(mode==='keep'?T('без втрат','lossless'):dpi+' dpi');
      $('estNote').textContent=mode==='keep'?T('Сторінки PDF і JPEG вставляються без змін, тож розмір близький до суми файлів.','PDF and JPEG pages are inserted unchanged, so the size is close to the sum of the files.'):'';
    }
  }catch(err){if(err!=='cancel'){estPending=false;$('est').textContent='—';$('estNote').textContent=T('Помилка: ','Error: ')+(err.message||err);}}
}
document.querySelectorAll('input[name=pm]').forEach(r=>r.addEventListener('change',()=>{modeUI();splitUI();sums();saveSet();estimateSoon();}));
function modeUI(){const m=pm();$('m-qual').hidden=m!=='qual';$('m-size').hidden=m!=='size';}
['p-dpi','p-q','p-mb','p-page','p-split','p-n','p-smb','p-autobw'].forEach(k=>$(k).addEventListener('input',()=>{$('o-pq').textContent=$('p-q').value;splitUI();sums();saveSet();if(k==='p-split'){drawPages();sheetsSoon();}if(k!=='p-page')estimateSoon();}));
document.querySelectorAll('[data-mb]').forEach(b=>b.onclick=()=>{$('p-mb').value=b.dataset.mb;if(pm()!=='size'){document.querySelector('input[name=pm][value=size]').checked=true;modeUI();}splitUI();sums();saveSet();estimateSoon();});

/* створення */
$('pmake').onclick=async()=>{
  if(pBusy||!pItems.length)return;pLock(true);pStop=false;clearTimeout(estT);estTok++;
  const pr=f=>{const p=Math.round(f*100);$('pprog').hidden=p<=0;$('pprog').firstElementChild.style.width=p+'%';$('pprog').setAttribute('aria-valuenow',String(p));},pmsg=t=>$('pmsg').textContent=t,stop=()=>pStop;
  const base=safeName($('p-name').value)||T('документ','document'),sp=$('p-split').value,e=E();let n=pItems.length,note='';
  try{
    const outs=[];let info='';
    if(sp==='mb'){
      let mode=pm();if(mode==='size')mode='qual';
      const dpi=+$('p-dpi').value,q=+$('p-q').value/100,lim=+$('p-smb').value*1048576,enc=new Map();
      let i=-1;
      for await(const o of ahead(n,k=>encodeItem(pItems[k],mode,dpi,q,e))){i++;if(pStop)throw new Error('зупинено');pmsg(T('Готую сторінки: ','Preparing pages: ')+(i+1)+T(' з ',' of ')+n);pr(i/n*0.6);enc.set(pItems[i],o);await tick();}
      const groups=[];let cur=[],sz=4000;
      for(const it of pItems){const s=(enc.get(it).size||0)+OVER;if(cur.length&&sz+s>lim*0.97){groups.push(cur);cur=[];sz=4000;}cur.push(it);sz+=s;}
      if(cur.length)groups.push(cur);
      for(let g=0;g<groups.length;g++){
        const t=groups.length>1?base+'_'+String(g+1).padStart(String(groups.length).length,'0'):base;
        const bytes=await buildPdf(groups[g],mode,dpi,q,e,t,i=>{pr(0.6+0.4*(g+i/groups[g].length)/groups.length);pmsg(T('Складаю частину ','Building part ')+(g+1)+T(' з ',' of ')+groups.length);},stop,enc);
        await checkPdf(bytes,groups[g].length);outs.push({name:t+'.pdf',bytes});
      }
      info=(mode==='keep'?T('без втрат','lossless'):dpi+' dpi')+T(', частини до ',', parts up to ')+kb(lim);
      if(outs.some(o=>o.bytes.length>lim))info+=T(' (окремі сторінки більші за ліміт)',' (some pages are larger than the limit)');
    }else{
      if(sp==='qr'&&!await findSheets())throw new Error('зупинено');
      const P=parts(pItems),nm=sp==='qr'?packNames(P,base):null;let done=0;
      if(nm){
        const k=packs(pItems);n=P.reduce((a,x)=>a+x.length,0);
        if(!n)throw new Error(T('у пачці лише аркуші-розділювачі','the pack has only separator sheets'));
        if(n+k.sheets!==pItems.length)throw new Error(T('звірка не зійшлася: частина сторінок не потрапила в документи','check failed: some pages are not in any document'));
        note=T('. Аркушів-розділювачів вилучено: ','. Separator sheets left out: ')+k.sheets+(k.lone.length?T(', з них без сторінок: ',', of them without pages: ')+k.lone.length:'');
      }
      for(let g=0;g<P.length;g++){
        const t=nm?nm[g]:P.length>1?base+'_'+String(g+1).padStart(String(P.length).length,'0'):base;
        const r=await makePdf(P[g],t,i=>{pr((done+i+1)/n);pmsg((P.length>1?T('Частина ','Part ')+(g+1)+T(' з ',' of ')+P.length+': ':'')+T('сторінка ','page ')+(i+1)+T(' з ',' of ')+P[g].length);},stop,pmsg);
        done+=P[g].length;outs.push({name:t+'.pdf',bytes:r.bytes});info=r.info;
      }
    }
    pr(1);
    const total=outs.reduce((a,o)=>a+o.bytes.length,0);let ok,fname;
    if(outs.length===1){fname=outs[0].name;ok=await save(fname,new Blob([outs[0].bytes],{type:'application/pdf'}));}
    else{await lib('jszip');const z=new JSZip();outs.forEach(o=>z.file(o.name,o.bytes));fname=base+T('_частини.zip','_parts.zip');ok=await save(fname,await z.generateAsync({type:'blob'}));}
    const inT=[...new Set(pItems.map(i=>i.src))].reduce((a,x)=>a+x.size,0);
    const desc=(outs.length>1?outs.length+T(' PDF у ',' PDFs in ')+fname:fname)+' · '+T(n+' стор. · ',enPl(n,'page')+' · ')+kb(inT)+' → '+kb(total)+' ('+info+')';
    pmsg((ok?T('Готово, звірено сторінок '+n+': ','Done, '+enPl(n,'page')+' checked: '):T('Створено, але не збережено: ','Created but not saved: '))+desc+note+'.');
    const nf=[...new Set(pItems.map(i=>i.src.name))].length;
    if(ok)hist('Зібрано PDF',desc+T(' з '+pl(nf,'файлу','файлів','файлів'),' from '+enPl(nf,'file'))+(pm()==='keep'?'':enhText()));
  }catch(err){pmsg(err.message==='зупинено'?T('Зупинено.','Stopped.'):T('Помилка: ','Error: ')+(err.message||err));}
  pLock(false);
  if(estPending&&pItems.length)estimateSoon();
};
$('pstop').onclick=()=>{pStop=true;};

