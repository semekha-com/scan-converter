/* ================= події ================= */
const byId=id=>docs.find(d=>d.id===id);
let lastSel='';
async function askDel(list,all){
  const n=list.length,un=list.filter(d=>!d.out).length;
  return box('<h2 id="askT">'+T('Видалити '+pl(n,'документ','документи','документів')+'?','Delete '+enPl(n,'document')+'?')+'</h2><p>'+T('Зникнуть із кабінету разом із реквізитами. Файли на вашому диску лишаться.','They leave the cabinet along with their details. Files on your disk stay.')+(un?' '+T('Ще не збережено: ','Not saved yet: ')+un+'.':'')+(all&&log.length?' '+T('Журнал збережень теж очиститься.','The journal of saves is cleared too.'):'')+'</p>',T('Видалити','Delete'),T('Скасувати','Cancel'),true);
}
const ACT={
  add:()=>$('files').click(),addDir:()=>$('folder').click(),run:()=>{const p=picked();return run(p.length?p:docs.slice());},stop:()=>stopRun&&stopRun(),
  saveZip,saveDir,xlsx:()=>exportData('xlsx'),csv:()=>exportData('csv'),json:()=>exportData('json'),bas:exportBas,
  goLocal:()=>{set.model='local';saveSet();note={t:T('Документи читатиме сам браузер. Змінити можна в «Підключенні й даних».','The browser itself will read the documents. You can change this in “Connection and data”.')};draw();},
  goReview:()=>{const L=links(),d=docs.find(x=>stOf(x,L)==='review');flt={...FLT0,st:'review'};if(d){order=shownDocs().map(x=>x.id);curView='review';openDoc(d);}},
  list:()=>view('docs'),prev:()=>step(-1),nextDoc:()=>step(1),ok:confirmDoc,next,
  manual:()=>{Object.assign(cur,{v:{},ai:null,st:'read',err:'',edited:new Set(),ok:false});saveDoc(cur);drawTb();drawForm();const i=$('form').querySelector('input');if(i)i.focus();},
  again:()=>run([cur],set.model,false,true),
  del:async()=>{const d=cur;if(!await askDel([d]))return;const i=order.indexOf(d.id);order=order.filter(x=>x!==d.id);await dropDocs([d]);const n=byId(order[Math.min(i,order.length-1)]);if(n)openDoc(n);else view('docs');},
  orig:async()=>{const r=await getFile(cur.id);await save(cur.name,new Blob([r.buf],{type:r.type||'application/octet-stream'}));},
  split:()=>openPack(curView==='review'?cur:picked()[0]),
  cutEvery:()=>{cutEvery(pack.every);drawTb();drawPack();},cutBlank:()=>{cutBlank();drawTb();drawPack();},cutAi,doSplit,
  zIn:()=>{zoom=Math.min(4,zoom+.5);drawScan();},zOut:()=>{zoom=Math.max(1,zoom-.5);drawScan();},
  rot:()=>{const d=cur;d.rot=((d.rot||0)+1)%4;if(d.ai)for(const k in d.ai)d.ai[k].box=null;saveDoc(d);loadImgs();},
  ladd:()=>{(cur.lines=cur.lines||[]).push(Object.fromEntries(LN.map(k=>[k,''])));touched(cur);drawLines();const e=$('lines').querySelectorAll('[data-k=name]');e[e.length-1].focus();},
  unsel:()=>{sel.clear();drawTb();drawDocs();},
  okSel:async()=>{const p=picked().filter(d=>d.v&&!d.ok&&!d.out&&!check(d).some(i=>i.stop));if(!p.length){note={bad:true,t:T('Спершу виправте дати в цих документах.','Correct the dates in these documents first.')};drawNote();return;}
    if(!await box('<h2 id="askT">'+T('Підтвердити '+pl(p.length,'документ','документи','документів')+' без перегляду?','Confirm '+enPl(p.length,'document')+' without opening?')+'</h2><p>'+T('Зауваження буде знято, а прочитане вважатиметься правильним і у звіті про точність.','Notes will be cleared, and the values will count as correct in the accuracy report too.')+'</p>',T('Підтвердити','Confirm')))return;
    p.forEach(approve);sel.clear();draw();},
  catSel:async()=>{const p=picked().filter(d=>d.v);if(!await box('<h2 id="askT">'+T('Категорія для ','Category for ')+T(pl(p.length,'документа','документів','документів'),enPl(p.length,'document'))+'</h2><label class="fl">'+T('Порожньо — як у контрагента','Empty means as in the counterparty')+'<input type="text" id="bc" list="bcs" maxlength="100"></label><datalist id="bcs">'+cats().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist>',T('Застосувати','Apply')))return;
    const c=$('bc').value.trim();p.forEach(d=>{d.cat=c;saveDoc(d);});draw();},
  delSel:async()=>{const p=picked();if(await askDel(p)){await dropDocs(p);draw();}},
  wipe:async()=>{if(await askDel(docs,true)){await dropDocs(docs.slice());await clearLog();draw();}},
  fclr:()=>{flt={...flt,q:'',type:'',from:'',to:'',page:0};$('work').innerHTML='';drawDocs();$('fq').focus();},
  pgPrev:()=>{flt.page--;drawDocs();},pgNext:()=>{flt.page++;drawDocs();},
  padd:()=>{const p={id:uid(),name:T('Новий контрагент','New counterparty'),code:'',cat:'',check:false,alias:[]};parties.push(p);saveParty(p);pq='';drawTb();drawParties();const e=document.querySelector('[data-p="'+p.id+'"]');if(e){e.focus();e.select();}},
  iadd:()=>{const x={id:uid(),name:T('Новий товар','New item'),code:'',unit:''};items.push(x);itemsChanged();putAll('items',[x]);iq='';$('iq').value='';drawTb();drawItems();const e=document.querySelector('[data-i="'+x.id+'"]');if(e){e.focus();e.select();}},
  iimp:()=>$('ifile').click(),
  iclr:async()=>{if(!await box('<h2 id="askT">'+T('Очистити номенклатуру?','Clear all items?')+'</h2><p>'+T('Зникнуть товари: '+items.length+' і запам’ятані назви постачальників: '+ties.size+'. Документи лишаться.','Items: '+items.length+' and remembered suppliers’ names: '+ties.size+' will be removed. Documents stay.')+'</p>',T('Очистити','Clear'),T('Скасувати','Cancel'),true))return;const t=[...ties.keys()];ties.clear();delAll('ties',t);dropItems(items);iq='';draw();},
  logx:logFile,logclr:async()=>{if(await box('<h2 id="askT">'+T('Очистити журнал?','Clear the journal?')+'</h2><p>'+T('Скасувати минулі збереження буде неможливо. Файли й документи лишаться.','Past saves can no longer be undone. Files and documents stay.')+'</p>',T('Очистити','Clear'),T('Скасувати','Cancel'),true)){await clearLog();draw();}},
  compare:()=>{const m=cmpM;return run(docs.filter(d=>d.ok&&d.v&&!d.runs[m]).slice(0,200),m,true);},
  setup,setupIn:()=>$('cfg').click(),
  cadd:()=>{const n=Math.max(0,...set.custom.map(c=>+c.id.slice(1)),...docs.flatMap(d=>Object.keys(d.v||{}).filter(k=>/^x\d+$/.test(k)).map(k=>+k.slice(1))))+1;set.custom.push({id:'x'+n,name:'',hint:''});saveSet();draw();const e=document.querySelectorAll('[data-cn]');e[e.length-1].focus();},
  nreset:()=>{set.name=NAME[lang];set.dir=DIR[lang];saveSet();draw();},
  kdel:()=>{key='';keep=false;saveKey();draw();$('kmsg').textContent=T('Ключ видалено з браузера.','The key is removed from this browser.');},
  ktest:async b=>{b.disabled=true;$('kmsg').textContent=T('Перевіряю…','Checking…');let t;try{if(!keyOk(key))throw new Fail(T('ключ має зайві символи або неповний','the key is incomplete or has extra characters'));await call('models/'+(isLocal()?defs().model:set.model));t=T('Ключ працює, модель доступна.','The key works, the model is available.');}catch(e){t=T('Не вдалося: ','Failed: ')+e.message;}if($('kmsg'))$('kmsg').textContent=t;b.disabled=false;}
};
const fail=x=>{note={bad:true,t:T('Не вдалося: ','Failed: ')+x.message};drawNote();};
document.addEventListener('click',async e=>{
  for(const m of document.querySelectorAll('details.menu[open]'))if(!m.contains(e.target)||e.target.closest('[data-act]'))m.open=false;
  const b=e.target.closest('[data-act],[data-view],[data-doc],[data-pg],[data-cd],[data-lang],[data-st],[data-sort],[data-sel],[data-cut],[data-skip],[data-ldel],[data-pdel],[data-idel],[data-tdel],[data-lo],[data-lu],[data-ly],[data-pf],[data-row]');if(!b||b.disabled)return;const s=b.dataset;
  if(s.view){view(s.view);const n=$('nav').querySelector('[aria-current]');if(n)n.focus();}
  else if(s.lang)setLang(s.lang);
  else if(s.sel){
    const ids=[...document.querySelectorAll('[data-sel]')].map(x=>x.dataset.sel).filter(x=>x!=='all'),on=b.checked;
    if(s.sel==='all')ids.forEach(i=>on?sel.add(i):sel.delete(i));
    else{const a=ids.indexOf(lastSel),z=ids.indexOf(s.sel);(e.shiftKey&&a>=0?ids.slice(Math.min(a,z),Math.max(a,z)+1):[s.sel]).forEach(i=>on?sel.add(i):sel.delete(i));lastSel=s.sel;}
    drawTb();drawDocs();}
  else if(s.doc||s.row){if(s.row&&(e.target.closest('td.k')||String(window.getSelection())))return;openDoc(byId(s.doc||s.row));}
  else if(s.st){flt.st=s.st;flt.page=0;sel.clear();drawTb();drawDocs();}
  else if(s.sort){if(flt.by===s.sort){if(flt.dir>0)flt.dir=-1;else{flt.by='at';flt.dir=1;}}else{flt.by=s.sort;flt.dir=1;}drawDocs();}
  else if(s.pg){shown=+s.pg;active='';drawScan();}
  else if(s.cut||s.skip){if(pack.busy||running)return;const x=pack.pages[+(s.cut||s.skip)];if(s.cut)x.cut=!x.cut;else x.skip=!x.skip;drawTb();drawPack();}
  else if(s.ldel){cur.lines.splice(+s.ldel,1);touched(cur);drawLines();}
  else if(s.lo){if(!logOpen.delete(s.lo))logOpen.add(s.lo);draw();const x=document.querySelector('[data-lo="'+s.lo+'"]');if(x)x.focus();}
  else if(s.lu){const r=log.find(x=>x.id===s.lu);if(r)try{await undo(r);}catch(x){draw();fail(x);}}
  else if(s.ly)pickItem(+s.ly,s.id);
  else if(s.idel){const x=items.find(y=>y.id===s.idel);if(x&&await box('<h2 id="askT">'+T('Прибрати товар?','Remove the item?')+'</h2><p>'+esc(x.name)+'. '+T('Назви постачальників для нього теж забудуться.','Its suppliers’ names are forgotten too.')+'</p>',T('Прибрати','Remove'),T('Скасувати','Cancel'),true)){dropItems([x]);drawTb();drawItems();}}
  else if(s.tdel){ties.delete(s.tdel);delAll('ties',[s.tdel]);drawItems();$('iq').focus();}
  else if(s.pdel){const p=parties.find(x=>x.id===s.pdel);if(p&&await box('<h2 id="askT">'+T('Прибрати з довідника?','Remove from the list?')+'</h2><p>'+esc(p.name)+'. '+T('Документи лишаться.','The documents stay.')+'</p>',T('Прибрати','Remove'),T('Скасувати','Cancel'),true)){dropParty(p);drawParties();}}
  else if(s.pf){const p=parties.find(x=>x.id===s.pf);flt={...FLT0,st:'all',q:p.name};view('docs');}
  else if(s.cd){set.custom.splice(+s.cd,1);saveSet();draw();}
  else if(s.act)try{await ACT[s.act](b);}catch(x){fail(x);}
});
document.addEventListener('focusin',e=>{const f=e.target.dataset&&e.target.dataset.f;if(!f||f===active||!cur)return;active=f;const a=cur.ai&&cur.ai[f];if(a&&a.img>=0)shown=a.img;drawScan();});
let typeT=0;const later=f=>{clearTimeout(typeT);typeT=setTimeout(f,150);};
document.addEventListener('input',e=>{
  const t=e.target,s=t.dataset;
  if(s.f&&cur&&cur.v){cur.v[s.f]=t.value.trim();cur.edited.add(s.f);touched(cur);drawInfo();}
  else if(t.id==='cat'&&cur){cur.cat=t.value.trim();cur.out=0;saveDoc(cur);drawInfo();}
  else if(s.l!==undefined&&cur){const l=cur.lines[+s.l];l[s.k]=t.value.trim();if(s.k==='name')delete l.item;touched(cur);drawInfo();if(s.k==='name'||s.k==='unit')later(()=>drawItemCells());}
  else if(t.id==='fq'){flt.q=t.value;flt.page=0;later(()=>{if(curView==='docs')drawDocs();});}
  else if(t.id==='iq'){iq=t.value;later(drawItems);}
  else if(t.id==='pq'){pq=t.value;later(drawParties);}
  else if(t.id==='every'){pack.every=Math.max(1,Math.min(50,Math.floor(+t.value)||1));}
  else if(s.cn!==undefined){set.custom[+s.cn].name=t.value.replace(/[{}]/g,'');saveSet();}
  else if(s.ch!==undefined){set.custom[+s.ch].hint=t.value;saveSet();}
  else if(s.s&&t.type==='text'){set[s.s]=t.value;saveSet();if($('ex'))$('ex').innerHTML=nameInfo();}
  else if(t.id==='key'){key=t.value.trim();saveKey();document.querySelectorAll('[data-act=ktest],[data-act=kdel]').forEach(b=>{b.disabled=!key;});$('kmsg').textContent='';}
});
document.addEventListener('change',async e=>{
  const t=e.target,s=t.dataset;
  if(s.on||s.req){const k=s.on||s.req,a=s.on?'on':'req';set[a]=t.checked?[...set[a],k]:set[a].filter(x=>x!==k);saveSet();if(s.on){draw();$('work').querySelector('[data-on="'+k+'"]').focus();}}
  else if(s.col){set.cols=t.checked?[...set.cols,s.col]:set.cols.filter(x=>x!==s.col);saveSet();drawDocs();}
  else if(t.id==='ft'||t.id==='fa'||t.id==='fz'){flt[{ft:'type',fa:'from',fz:'to'}[t.id]]=t.value;flt.page=0;drawDocs();}
  else if(s.pk){const p=parties.find(x=>x.id===s.p);if(!p)return;let v=t.value.trim();
    if(s.pk==='code')v=v.replace(/\D/g,'');if(s.pk==='name'&&!v)v=p.name;
    const twin=s.pk==='code'&&v&&parties.find(x=>x!==p&&x.code===v);if(twin){note={bad:true,t:T('Такий код уже має ','This code already belongs to ')+twin.name+'.'};drawNote();t.value=p.code;return;}
    p[s.pk]=v;if(s.pk==='name'){const a=alias(v);if(a&&!p.alias.includes(a)&&!parties.some(x=>x!==p&&x.alias.includes(a)))p.alias.push(a);}t.value=v;saveParty(p);}
  else if(s.li!==undefined&&cur)pickItem(+s.li,t.value);
  else if(s.ik){const x=items.find(y=>y.id===s.i);if(!x)return;let v=t.value.trim();if(s.ik==='name'&&!inorm(v))v=x.name;
    const twin=s.ik==='code'&&v&&items.find(y=>y!==x&&y.code===v);if(twin){note={bad:true,t:T('Такий код уже має ','This code already belongs to ')+twin.name+'.'};drawNote();t.value=x.code;return;}
    x[s.ik]=v;t.value=v;itemsChanged();putAll('items',[x]);}
  else if(s.bas!==undefined&&t.tagName==='SELECT'){set.bas={...set.bas,[s.bas]:t.value};saveSet();}
  else if(t.id==='basK'&&cur){cur.bas=t.value;writeDoc(cur);}
  else if(s.pc){const p=parties.find(x=>x.id===s.pc);p.check=t.checked;saveParty(p);}
  else if(t.id==='cmpM'){cmpM=t.value;draw();$('cmpM').focus();}
  else if(t.id==='store'){t.disabled=true;try{await setStore(t.checked);storeErr='';}catch(x){fail(x);}draw();if($('store'))$('store').focus();}
  else if(s.s==='deskew'||s.s==='lines'||s.s==='txt'){set[s.s]=t.checked;saveSet();if($('ex'))$('ex').innerHTML=nameInfo();}
  else if(s.s==='limit'){const v=+t.value;if(v>0&&v<=1000)set.limit=v;else t.value=set.limit;saveSet();}
  else if(s.s==='days'){set.days=+t.value;saveSet();}
  else if(s.s&&t.tagName==='SELECT'){set[s.s]=t.value;saveSet();}
  else if(t.id==='keep'){keep=t.checked;saveKey();}
});
for(const id of ['files','folder'])$(id).onchange=()=>{const f=[...$(id).files];$(id).value='';addFiles(f);};
$('ifile').onchange=async()=>{const f=$('ifile').files[0];$('ifile').value='';if(!f)return;try{await importItems(f);}catch(x){fail(x);}};
$('cfg').onchange=async()=>{const f=$('cfg').files[0];$('cfg').value='';if(!f)return;try{await loadSetup(f);draw();}catch(x){fail(x);}};
document.addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('over');if($('drop'))$('drop').classList.add('over');});
const unover=()=>{document.body.classList.remove('over');if($('drop'))$('drop').classList.remove('over');};
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)unover();});
document.addEventListener('drop',e=>{e.preventDefault();unover();if(e.dataTransfer.files.length&&!running)addFiles([...e.dataTransfer.files]);});
document.addEventListener('wheel',e=>{if(!e.ctrlKey||!e.target.closest||!e.target.closest('.vp'))return;e.preventDefault();const z=Math.max(1,Math.min(4,zoom+(e.deltaY<0?.25:-.25)));if(z!==zoom){zoom=z;drawScan();}},{passive:false});
document.addEventListener('keydown',e=>{
  if($('ask').open)return;const mod=e.ctrlKey||e.metaKey,s=e.target.dataset||{},up=e.key==='ArrowUp',dn=e.key==='ArrowDown';
  if(e.target.id==='drop'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('files').click();}
  else if(mod&&e.key.toLowerCase()==='o'){e.preventDefault();$('files').click();}
  else if(mod&&e.key==='Enter'&&curView==='review'){e.preventDefault();confirmDoc();}
  else if(e.altKey&&curView==='review'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
  else if(e.key==='Escape'){const m=document.querySelector('details.menu[open]');if(m){m.open=false;m.querySelector('summary').focus();}else if(running)stopRun();else if(curView==='review'||curView==='split'&&!pack.busy)view('docs');}
  else if((up||dn)&&(s.doc||s.sel)){e.preventDefault();const k=s.doc?'doc':'sel',a=[...document.querySelectorAll('[data-'+k+']')],n=a[a.indexOf(e.target)+(up?-1:1)];if(n)n.focus();}
  else if((up||dn||e.key==='Enter')&&s.k){e.preventDefault();const n=$('lines').querySelector('[data-l="'+(+s.l+(up?-1:1))+'"][data-k="'+s.k+'"]');if(n){n.focus();n.select();}}
});
window.addEventListener('beforeunload',e=>{flush();if(running||!db&&docs.some(d=>d.v&&!d.out)){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
function setLang(l){
  if(!LANGS.includes(l)||l===lang)return;const p=lang;lang=l;try{localStorage.setItem('sc_lang',l);}catch(e){}
  if(set.name===NAME[p])set.name=NAME[l];if(set.dir===DIR[p])set.dir=DIR[l];if(set.types===TYPES[p])set.types=TYPES[l];saveSet();
  note=null;$('work').innerHTML='';shell();draw();const b=document.querySelector('[data-lang='+l+']');if(b)b.focus();
}

/* ================= старт ================= */
try{const t=JSON.parse(localStorage.getItem('tif2jpg')||'{}')['s-theme'];if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}
shell();
loadAll().then(()=>{
  draw();document.body.dataset.ready='1';countAll();
  /* дві вкладки перезаписували б роботу одна одної */
  if(db&&navigator.locks)navigator.locks.request('sc_ai',{ifAvailable:true},l=>{if(l)return new Promise(()=>{});note={bad:true,t:T('Кабінет уже відкрито в іншій вкладці. Працюйте в одній, інакше зміни загубляться.','The cabinet is already open in another tab. Work in one of them, or changes will be lost.')};drawNote();}).catch(()=>{});
});
