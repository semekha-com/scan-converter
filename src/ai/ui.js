/* ================= екрани ================= */
const VIEWS={
  docs:[()=>T('Документи','Documents'),()=>T('Модель читає реквізити, ви підтверджуєте сумнівне, файли отримують нові назви.','The model reads the details, you confirm anything doubtful, files get new names.')],
  parties:[()=>T('Контрагенти','Counterparties'),()=>T('Поповнюється сам, коли ви підтверджуєте документи. Назва звідси йде в назви файлів.','Fills itself as you confirm documents. The name given here goes into file names.')],
  items:[()=>T('Номенклатура','Items'),()=>T('Ваш список товарів і назви, під якими їх пишуть постачальники.','Your list of items and the names suppliers use for them.')],
  log:[()=>T('Журнал','Journal'),()=>T('Що, коли й під якою назвою збережено. Збереження можна скасувати.','What was saved, when and under which name. A save can be undone.')],
  quality:[()=>T('Точність','Accuracy'),()=>T('Відповіді моделі проти того, що ви підтвердили.','The model’s answers against what you confirmed.')],
  spend:[()=>T('Витрати','Spending'),()=>T('Орієнтовно, за цінами Anthropic. Точна сума — у вашому рахунку в них.','Approximate, at Anthropic’s prices. The exact amount is on your account with them.')],
  fields:[()=>T('Поля','Fields'),()=>T('Що саме читати з документів.','What to read from the documents.')],
  names:[()=>T('Назви й папки','Names and folders'),()=>T('Як називати файли та куди їх складати.','How to name the files and where to put them.')],
  bas:[()=>T('1С / BAS','1C / BAS'),()=>T('Файл, з якого обробка створює документи в BAS Бухгалтерії 2.1 або BAS КУП 2.5.','A file from which the processing creates documents in BAS Accounting 2.1 or BAS KUP 2.5.')],
  connect:[()=>T('Підключення й дані','Connection and data'),()=>T('Ваш ключ до моделі. Ми його не бачимо: програма не має сервера.','Your key to the model. We never see it: the app has no server.')]
};
const FLT0={st:'act',q:'',type:'',from:'',to:'',by:'at',dir:1,page:0},PER=100;
let curView='docs',flt={...FLT0},pq='';
const cardF=(l,c,h)=>'<label class="fl">'+l+c+(h?'<small>'+h+'</small>':'')+'</label>';
const opt=(v,t,s)=>'<option value="'+esc(v)+'"'+(v===s?' selected':'')+'>'+esc(t)+'</option>';
const btn=(a,t,c,dis,ti)=>'<button type="button" data-act="'+a+'"'+(c?' class="'+c+'"':'')+(dis?' disabled':'')+(ti?' title="'+ti+'"':'')+'>'+t+'</button>';
/* ціна на кнопці; читання без ШІ безкоштовне */
const pr=(v,m)=>isLocal(m)?'':' · ≈ '+usd(v);
const NOTE='<div id="note" role="status" aria-live="polite"></div>';
function drawNote(){const n=$('note');if(n)n.innerHTML=note?'<p class="note'+(note.bad?' bad':'')+'">'+esc(note.t)+(note.go==='log'?' <button type="button" data-view="log">'+T('Журнал','Journal')+'</button>':note.go?' <button type="button" data-act="goReview">'+T('Перевірити','Check them')+'</button>':'')+'</p>':'';}
/* елемент у фокусі знаходимо знову після перемалювання */
function keepFocus(root,fn){
  const a=document.activeElement,inside=a&&root.contains(a);let q='';
  if(inside)for(const k of ['act','doc','sel','sort','st','cut','skip','pg'])if(a.dataset[k]!==undefined){q='[data-'+k+'="'+a.dataset[k]+'"]';break;}
  fn();if(q){const e=root.querySelector(q);if(e&&!e.disabled)e.focus({preventScroll:true});}
}
function shell(){
  const at=curView==='review'||curView==='split'?'docs':curView,nav=k=>'<button type="button" data-view="'+k+'"'+(k===at?' aria-current="page"':'')+'>'+VIEWS[k][0]()+'</button>';
  document.documentElement.lang=lang;document.title=T('Кабінет ШІ','AI cabinet')+' — Semekha Scan Converter';
  $('skip').textContent=T('Перейти до основного вмісту','Skip to main content');$('brandS').textContent=T('Кабінет ШІ','AI cabinet');
  $('side').setAttribute('aria-label',T('Меню програми','App menu'));$('nav').setAttribute('aria-label',T('Розділи','Sections'));
  $('nav').innerHTML='<div class="nh">'+T('Робота','Work')+'</div>'+['docs','parties','items','log','quality','spend'].map(nav).join('')+'<div class="nh">'+T('Налаштування','Settings')+'</div>'+['fields','names','bas','connect'].map(nav).join('')+'<div class="nh">'+T('Інше','Other')+'</div><a href="index.html">'+T('← Конвертер без ШІ','← Converter without AI')+'</a>';
  $('meta').textContent=T('Сторінки документів надсилаються моделі лише після вашої згоди.','Document pages go to the model only after you agree.');
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
  if(curView==='review'){$('vt').textContent=cur?cur.name:'';$('vd').textContent=T('Звірте поля зі сканом і підтвердьте.','Compare the fields with the scan and confirm.');}
  else if(curView==='split'){$('vt').textContent=T('Поділ пачки: ','Split a pack: ')+(pack?pack.d.name:'');$('vd').textContent=T('Позначте, з якої сторінки починається кожен документ. Файл на диску не змінюється.','Mark the page each document starts on. The file on disk is not changed.');}
  else{$('vt').textContent=VIEWS[curView][0]();$('vd').textContent=VIEWS[curView][1]();}
}
function view(v,keepNote){if(v!=='split')closePack();if(v!=='review')dropImgs();curView=v;if(!keepNote)note=null;$('work').innerHTML='';shell();draw();$('work').scrollTop=0;}
function draw(){
  drawTb();
  if(curView==='docs')drawDocs();else if(curView==='review')drawReview();else if(curView==='split'){$('work').innerHTML=NOTE+'<div id="pack"></div>';drawPack();}
  else{$('work').innerHTML=NOTE+({parties:vParties,items:vItems,log:vLog,quality:vQuality,fields:vFields,names:vNames,bas:vBas,spend:vSpend,connect:vConnect})[curView]();if(curView==='connect')drawUsage();}
  drawNote();
}
/* часті зміни під час читання малюємо не частіше ніж 8 разів на секунду */
let soonT=0,press=false,upT=0;const soonSet=new Set();
/* поки кнопку миші натиснуто, не перемальовуємо: замінена кнопка не отримала б клік */
document.addEventListener('pointerdown',()=>{clearTimeout(upT);press=true;},true);
for(const k of ['pointerup','pointercancel'])document.addEventListener(k,()=>{clearTimeout(upT);upT=setTimeout(()=>{press=false;},0);},true);
window.addEventListener('blur',()=>{press=false;});
const released=async()=>{while(press)await new Promise(r=>setTimeout(r,60));};
function soon(d){soonSet.add(d);if(!soonT)soonT=setTimeout(soonDraw,120);}
function soonDraw(){if(press){soonT=setTimeout(soonDraw,60);return;}soonT=0;const me=soonSet.has(cur);soonSet.clear();
  if(curView==='docs'){drawTb();drawDocs();}
  else if(curView==='review'){drawTb();if(me){if(cur.st!=='work'||!$('form').querySelector('[data-f]'))drawForm();loadImgs();}}
  else if(curView==='quality'||curView==='split')drawTb();}

/* ================= панель дій ================= */
const menu=(t,items)=>'<details class="menu"><summary>'+t+'</summary><div>'+items+'</div></details>';
const exportMenu=dis=>dis?'':menu(T('Вивантажити','Export'),btn('xlsx','Excel (.xlsx)')+btn('csv','CSV')+btn('json','JSON')+btn('bas',T('1С / BAS','1C / BAS')));
const stopBtn=()=>btn('stop',T('Зупинити','Stop')+(prog&&prog.of>1?' · '+prog.n+T(' з ',' of ')+prog.of:''),'dang',false,'Esc');
const back=()=>btn('list',T('← До списку','← To the list'));
function drawTb(){
  const t=$('tb'),h=curView==='docs'?tbDocs():curView==='review'?tbReview():curView==='split'?tbSplit():curView==='parties'?tbParties():curView==='items'?tbItems():curView==='log'?tbLog():curView==='quality'&&running?stopBtn():'';
  t.hidden=!h;if(t.querySelector('details[open]')||t.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;
  keepFocus(t,()=>{t.innerHTML=h;});
}
function tbDocs(){
  const p=picked(),L=links();
  if(p.length){
    const r=p.filter(toRead),o=outDocs(L),v=p.filter(d=>d.v&&!d.ok&&!d.out);
    return'<b class="cnt">'+T('Вибрано: ','Selected: ')+p.length+'</b>'+btn('unsel',T('Зняти вибір','Clear selection'))+'<span class="sep"></span>'+
      (running?stopBtn():btn('run',T('Прочитати','Read')+(r.length?' '+r.length+pr(est(r)):''),r.length?'pri':'',!r.length))+btn('okSel',T('Підтвердити','Confirm')+(v.length?' '+v.length:''),'',!v.length)+btn('catSel',T('Категорія','Category'),'',!p.some(d=>d.v))+
      (p.length===1&&p[0].n>1?btn('split',T('Поділити пачку','Split the pack'),'',running):'')+'<span class="grow"></span>'+exportMenu(false)+
      (direct?btn('saveDir',T('Зберегти в папку','Save to folder'),'',!o.length||running):'')+btn('saveZip',T('Завантажити ZIP','Download ZIP')+(o.length?' ('+o.length+')':''),'',!o.length||running)+btn('delSel',T('Видалити','Delete'),'dang',running);
  }
  const n=docs.filter(toRead),o=outDocs(L).length;
  return btn('add',T('Додати файли','Add files'),n.length||o?'':'pri',false,'Ctrl+O')+btn('addDir',T('Додати папку','Add folder'))+'<span class="sep"></span>'+
    (running?stopBtn():btn('run',n.length?T('Прочитати ','Read ')+n.length+pr(est(n)):T('Прочитати','Read'),n.length?'pri':'',!n.length))+'<span class="grow"></span>'+exportMenu(!docs.some(d=>d.v))+
    (direct?btn('saveDir',T('Зберегти в папку','Save to folder'),'',!o||running):'')+btn('saveZip',T('Завантажити ZIP','Download ZIP')+(o?' ('+o+')':''),!n.length&&o?'pri':'',!o||running);
}

/* ================= список документів ================= */
const TABS=[['act',()=>T('У роботі','In progress')],['new',()=>T('Чекають','Waiting')],['review',()=>T('Перевірити','To check')],['ready',()=>T('Готові','Ready')],['err',()=>T('З помилкою','Errors')],['out',()=>T('Збережені','Saved')],['all',()=>T('Усі','All')]];
const inTab=(s,t)=>t==='all'||(t==='act'?s!=='out':t==='new'?s==='new'||s==='work':t==='ready'?isReady(s):s===t);
function colDefs(){
  const c={};for(const f of fields())c[f.id]={n:f.name,num:MONEY.includes(f.id),v:d=>f.id==='party'?partyName(d):(d.v&&d.v[f.id])||''};
  c.cat={n:T('Категорія','Category'),v:catOf};c.pages={n:T('Сторінок','Pages'),num:true,v:d=>d.n||''};c.added={n:T('Додано','Added'),v:d=>new Date(d.at).toLocaleDateString('sv-SE')};
  c.cost={n:T('Витрачено','Spent'),num:true,v:d=>d.cost?usd(d.cost):'',s:d=>d.cost||0};c.bas={n:T('Документ у BAS','Document in BAS'),v:d=>d.v?BASK[basKind(d)]():''};c.note={n:T('Зауваження','Notes')};return c;
}
const issueText=(d,L)=>check(d,L).map(i=>(L.fl.find(f=>f.id===i.f)||{name:T('Рядки','Rows')}).name+': '+i.t).join('; ');
let stCache=new Map();
function shownDocs(){
  const L=links();stCache=new Map(docs.map(d=>[d,stOf(d,L)]));const C=colDefs(),q=flt.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const r=docs.filter(d=>{const v=d.v||{};
    return inTab(stCache.get(d),flt.st)&&(!flt.type||v.type===flt.type)&&(!flt.from||(v.date||'')>=flt.from)&&(!flt.to||v.date&&v.date<=flt.to)&&
      (!q.length||(h=>q.every(w=>h.includes(w)))([d.name,partyName(d),catOf(d),...Object.values(v),...(d.lines||[]).map(l=>l.name)].join(' ').toLowerCase()));});
  const c=C[flt.by],key=flt.by==='st'?d=>TABS.findIndex(t=>t[0]!=='act'&&inTab(stCache.get(d),t[0])):flt.by==='name'?d=>d.name:c&&c.s?c.s:c&&c.v?(c.num?d=>{const n=num(c.v(d));return isNaN(n)?'':n;}:c.v):d=>d.at;
  return r.map(d=>[key(d),d]).sort((a,b)=>(a[0]==='')-(b[0]==='')||flt.dir*(typeof a[0]==='number'&&typeof b[0]==='number'?a[0]-b[0]:coll.compare(a[0],b[0]))||a[1].at-b[1].at).map(x=>x[1]);
}
function drawDocs(){
  if(!docs.length){
    $('work').innerHTML=NOTE+(key||isLocal()?'':'<p class="note">'+T('Читати може модель ШІ за вашим ключем або сам браузер, без ключа й без інтернету.','An AI model can read with your key, or the browser itself, with no key and no internet.')+' <button type="button" data-view="connect">'+T('Додати ключ','Add a key')+'</button> '+btn('goLocal',T('Читати без ШІ','Read without AI'))+'</p>')+
    '<div class="drop" id="drop" role="button" tabindex="0" data-act="add"><b>'+T('Перетягніть скани документів','Drop scanned documents here')+'</b><small>'+T('або натисніть, щоб обрати. PDF, TIFF, JPEG, PNG. Пачку з кількох документів можна поділити тут же.','or click to choose. PDF, TIFF, JPEG, PNG. A pack of several documents can be split right here.')+'</small></div>';
    drawNote();return;
  }
  const C=colDefs();
  if(!$('tbl')){
    $('work').innerHTML=NOTE+'<div class="tabs" id="tabs" role="group" aria-label="'+T('Стан','Status')+'"></div><div class="fb"><input type="text" id="fq" value="'+esc(flt.q)+'" placeholder="'+T('Пошук: номер, контрагент, сума, файл','Search: number, counterparty, amount, file')+'" aria-label="'+T('Пошук','Search')+'"><select id="ft" aria-label="'+T('Тип документа','Document type')+'"></select>'+
      '<label>'+T('Дата з','Date from')+' <input type="date" id="fa" value="'+esc(flt.from)+'"></label><label>'+T('по','to')+' <input type="date" id="fz" value="'+esc(flt.to)+'"></label><button type="button" data-act="fclr" id="fclr">'+T('Скинути','Reset')+'</button>'+
      '<details class="menu right"><summary>'+T('Колонки','Columns')+'</summary><div>'+Object.entries(C).map(([k,c])=>'<label class="ck"><input type="checkbox" data-col="'+k+'"'+(set.cols.includes(k)?' checked':'')+'><span>'+esc(c.n)+'</span></label>').join('')+'</div></details></div><div class="grid scr" id="tbl"></div><div class="ft" id="ft2"></div>';
    drawNote();
  }
  const list=shownDocs(),cnt=t=>{let n=0;for(const s of stCache.values())if(inTab(s,t))n++;return n;};
  keepFocus($('tabs'),()=>{$('tabs').innerHTML=TABS.map(([k,n])=>'<button type="button" data-st="'+k+'" aria-pressed="'+(k===flt.st)+'">'+n()+' <span>'+cnt(k)+'</span></button>').join('');});
  if(document.activeElement!==$('ft')){const types=[...new Set(docs.map(d=>d.v&&d.v.type).filter(Boolean))].sort(coll.compare);$('ft').innerHTML=opt('',T('Усі типи','All types'),flt.type)+types.map(x=>opt(x,x,flt.type)).join('');}
  $('fclr').hidden=!(flt.q||flt.type||flt.from||flt.to);
  const pages=Math.max(1,Math.ceil(list.length/PER));flt.page=Math.min(flt.page,pages-1);const part=list.slice(flt.page*PER,(flt.page+1)*PER),cols=Object.keys(C).filter(k=>set.cols.includes(k)),L=links();
  const th=(k,n,num)=>'<th'+(num?' class="n"':'')+(k!=='note'?' aria-sort="'+(flt.by===k?(flt.dir>0?'ascending':'descending'):'none')+'"':'')+'>'+(k==='note'?esc(n):'<button type="button" data-sort="'+k+'">'+esc(n)+'<i>'+(flt.by===k?(flt.dir>0?'↑':'↓'):'')+'</i></button>')+'</th>';
  const row=d=>{const s=stCache.get(d);
    const note=()=>d.err&&s==='err'?d.err:s==='review'?issueText(d,L):s==='new'&&d.n>2?T(d.n+' стор.: якщо це пачка, поділіть',d.n+' pages: split it if this is a pack'):'';
    return'<tr data-row="'+d.id+'"'+(sel.has(d.id)?' class="on"':'')+'><td class="k"><input type="checkbox" data-sel="'+d.id+'"'+(sel.has(d.id)?' checked':'')+' aria-label="'+T('Вибрати ','Select ')+esc(d.name)+'"></td><td class="nw"><i class="dot '+s+'"></i>'+T(...ST[s])+'</td><td class="fn"><button type="button" class="lnk" data-doc="'+d.id+'" title="'+esc(d.name)+'">'+esc(d.name)+'</button></td>'+
      cols.map(k=>{const x=k==='note'?note():C[k].v(d),m=MONEY.includes(k)&&x&&!isNaN(num(x))?money(num(x)):x;return'<td'+(C[k].num?' class="n"':k==='note'?' class="nt"':k==='date'||k==='added'?' class="nw"':'')+(k==='note'||k==='party'?' title="'+esc(m)+'"':'')+'>'+esc(m)+'</td>';}).join('')+'</tr>';};
  const all=part.length&&part.every(d=>sel.has(d.id));
  keepFocus($('tbl'),()=>{$('tbl').innerHTML=part.length?'<table><thead><tr><th class="k"><input type="checkbox" data-sel="all"'+(all?' checked':'')+' aria-label="'+T('Вибрати всі на сторінці','Select all on this page')+'"></th>'+th('st',T('Стан','Status'))+th('name',T('Файл','File'))+cols.map(k=>th(k,C[k].n,C[k].num)).join('')+'</tr></thead><tbody>'+part.map(row).join('')+'</tbody></table>':
    '<div class="empty"><b>'+T('Тут порожньо','Nothing here')+'</b>'+(flt.q||flt.type||flt.from||flt.to?T('За цим відбором документів немає.','No documents match this filter.'):flt.st==='act'?T('Усе збережено. Перетягніть нові скани.','Everything is saved. Drop new scans.'):T('У цьому стані документів немає.','No documents in this status.'))+'</div>';});
  /* підсумок відбору, окремо за валютами */
  const sum=new Map();if(set.on.includes('total'))for(const d of list){const t=num((d.v||{}).total);if(d.v&&d.v.total&&!isNaN(t)){const c=(d.v.currency||'').toUpperCase();sum.set(c,(sum.get(c)||0)+t);}}
  keepFocus($('ft2'),()=>{$('ft2').innerHTML='<span>'+T('Документів: ','Documents: ')+list.length+'</span>'+(sum.size?'<span>'+T('Разом: ','Total: ')+'<b>'+[...sum].map(([c,v])=>money(v)+(c?' '+esc(c):'')).join(' · ')+'</b></span>':'')+(pages>1?'<span class="grow"></span>'+btn('pgPrev','←','',!flt.page,T('Попередня сторінка','Previous page'))+'<span>'+(flt.page+1)+' / '+pages+'</span>'+btn('pgNext','→','',flt.page>=pages-1,T('Наступна сторінка','Next page')):'');});
}

/* ================= перевірка документа ================= */
let order=[],active='',shown=0,zoom=1,imgs=null,imgErr='';
function dropImgs(){if(imgs)imgs.list.forEach(x=>URL.revokeObjectURL(x.url));imgs=null;}
function openDoc(d){if(!d)return;if(curView!=='review')order=shownDocs().map(x=>x.id);cur=d;active='';shown=0;imgErr='';dropImgs();view('review');const f=$('form').querySelector('input[aria-invalid=true]');if(f)f.focus();}
/* рівно ті зображення, які отримує модель */
async function loadImgs(){
  const d=cur;if(!d||d.bad)return;const how=()=>[d.id,set.lines||set.pages==='all'?'all':set.pages,set.deskew,d.rot||0].join();if(imgs&&imgs.how===how())return;const h=how();
  try{const r=await prepare(d);if(cur!==d||curView!=='review'||imgs&&imgs.how===h||h!==how())return;dropImgs();imgs={how:h,list:r.map(x=>({...x,url:URL.createObjectURL(new Blob([x.buf],{type:'image/jpeg'}))}))};imgErr='';}
  catch(e){if(cur!==d)return;imgErr=T('Не вдалося показати: ','Could not show: ')+e.message;}
  drawScan();
}
function tbReview(){
  const d=cur;if(!d)return back();const i=order.indexOf(d.id),L=links(),r=docs.filter(x=>stOf(x,L)==='review').length;
  return back()+'<span class="sep"></span>'+btn('prev','←','',i<=0,'Alt+←')+'<span class="cnt">'+(i+1)+T(' з ',' of ')+order.length+'</span>'+btn('nextDoc','→','',i<0||i>=order.length-1,'Alt+→')+(r?'<span class="mute">'+T('перевірити ще: ','left to check: ')+r+'</span>':'')+'<span class="grow"></span>'+
    (running?stopBtn():btn('again',(d.v?T('Прочитати знову','Read again'):T('Прочитати','Read'))+pr(est([d])),d.v?'':'pri',d.bad))+(d.n>1?btn('split',T('Поділити пачку','Split the pack'),'',running):'')+btn('orig',T('Завантажити оригінал','Download the original'))+btn('del',T('Видалити','Delete'),'dang',d.st==='work');
}
function drawReview(){
  if(!cur){view('docs',true);return;}
  $('work').innerHTML=NOTE+'<div class="rv"><section class="scan" id="scan" aria-label="'+T('Скан','Scan')+'"></section><section class="frm" id="form" aria-label="'+T('Поля','Fields')+'"></section></div><section id="lines" class="lines"></section>';
  drawScan();drawForm();loadImgs();
}
function drawScan(){
  const s=$('scan');if(!s)return;const d=cur;
  if(!imgs){s.innerHTML='<p class="msg">'+esc(imgErr||(d.bad?d.err:T('Готую сторінки…','Preparing pages…')))+'</p>';return;}
  if(shown>=imgs.list.length)shown=0;
  const im=imgs.list[shown],a=d.ai&&d.ai[active],b=a&&a.img===shown&&a.box,p=x=>(x*100).toFixed(2)+'%',old=s.querySelector('.vp'),pos=old&&[old.scrollLeft,old.scrollTop];
  keepFocus(s,()=>{s.innerHTML='<div class="pgs">'+(imgs.list.length>1?imgs.list.map((x,i)=>'<button type="button" data-pg="'+i+'" aria-pressed="'+(i===shown)+'">'+T('Стор. ','Page ')+x.page+'</button>').join(''):'')+'<span class="grow"></span>'+btn('zOut','−','',zoom<=1,T('Зменшити','Zoom out'))+'<span class="cnt">'+Math.round(zoom*100)+'%</span>'+btn('zIn','+','',zoom>=4,T('Збільшити','Zoom in'))+btn('rot','↻','',running,T('Повернути на 90° для читання','Rotate by 90° for reading'))+'</div>'+
    '<div class="vp" tabindex="0" aria-label="'+T('Сторінка','Page')+'"><div class="sheet" style="width:'+zoom*100+'%"><img src="'+im.url+'" width="'+im.w+'" height="'+im.h+'" alt="'+T('Скан, сторінка ','Scan, page ')+im.page+'">'+(b?'<div class="mk" style="left:calc('+p(b[0])+' - 4px);top:calc('+p(b[1])+' - 4px);width:calc('+p(b[2]-b[0])+' + 8px);height:calc('+p(b[3]-b[1])+' + 8px)"></div>':'')+'</div></div>'+
    (d.n>imgs.list.length?'<p class="hint">'+T('У файлі '+pl(d.n,'сторінка','сторінки','сторінок')+'. Тут ті, які бачить модель.','The file has '+enPl(d.n,'page')+'. These are the ones the model sees.')+'</p>':d.ai?'<p class="hint">'+T('Оберіть поле, щоб побачити на скані, звідки його взято (приблизно).','Select a field to see where on the scan it was found (approximately).')+'</p>':'');});
  const vp=s.querySelector('.vp'),sh=vp.firstChild;if(pos)vp.scrollTo(pos[0],pos[1]);
  if(b){const x=(b[0]+b[2])/2*sh.offsetWidth,y=(b[1]+b[3])/2*sh.offsetHeight;if(x<vp.scrollLeft||x>vp.scrollLeft+vp.clientWidth||y<vp.scrollTop+20||y>vp.scrollTop+vp.clientHeight-20)vp.scrollTo(x-vp.clientWidth/2,y-vp.clientHeight/2);}
}
const cats=()=>[...new Set([...docs.map(d=>d.cat),...parties.map(p=>p.cat)].filter(Boolean))].sort(coll.compare);
function drawForm(){
  const d=cur,f=$('form');if(!f)return;
  if(!d.v){f.innerHTML=(d.err?'<p class="note bad">'+esc(d.err)+'</p>':'<p class="msg">'+(d.st==='work'?T('Модель читає документ…','The model is reading the document…'):T('Ще не прочитано.','Not read yet.'))+'</p>')+'<div class="btns">'+btn('manual',T('Заповнити вручну','Fill in by hand'),'',d.st==='work')+'</div>';drawLines();return;}
  f.innerHTML='<div class="fg">'+fields().map(x=>'<label class="fl'+(x.id==='party'||x.id==='type'?' w':'')+'">'+esc(x.name)+'<input type="text" data-f="'+x.id+'" value="'+esc(d.v[x.id]||'')+'"'+(x.id==='date'?' placeholder="2026-12-31"':x.id==='type'?' list="types"':'')+' autocomplete="off" spellcheck="false" aria-describedby="i-'+x.id+'"><span class="iss" id="i-'+x.id+'"></span></label>').join('')+
    '<label class="fl w">'+T('Категорія','Category')+'<input type="text" id="cat" value="'+esc(d.cat||'')+'" list="cats" maxlength="100" autocomplete="off" placeholder="'+esc((findParty(d.v)||{}).cat||T('Наприклад: Оренда','For example: Rent'))+'"></label><label class="fl w">'+T('Документ у BAS','Document in BAS')+'<select id="basK">'+opt('',T('За типом: ','By type: ')+BASK[basOf(d.v.type)](),d.bas||'')+Object.entries(BASK).map(([k,n])=>opt(k,n(),d.bas||'')).join('')+'</select></label></div>'+
    '<datalist id="types">'+set.types.split(',').map(t=>'<option value="'+esc(t.trim())+'">').join('')+'</datalist><datalist id="cats">'+cats().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist>'+
    '<div class="out" id="oname"></div><div class="btns">'+'<button type="button" class="pri" data-act="ok" id="okb" title="Ctrl+Enter"></button>'+btn('next',T('Наступний на перевірку','Next to check'))+'</div><p class="hint" id="okh"></p>'+
    (d.model?'<p class="hint">'+(d.model==='local'?T('Прочитано без ШІ, на цьому комп’ютері','Read without AI, on this computer'):T('Прочитала модель ','Read by ')+esc((MODELS[d.model]||{name:d.model}).name)+', '+usd(d.cost))+(d.edited.size?T('. Виправлено полів: ','. Fields corrected: ')+d.edited.size:'')+'</p>':'');
  drawInfo();drawLines();
}
function drawInfo(){
  const d=cur;if(!d||!d.v||!$('oname'))return;const is=check(d),hide=i=>(d.ok||d.out)&&!i.stop;
  for(const x of fields()){const t=is.filter(i=>i.f===x.id&&!hide(i)).map(i=>i.t).join('; '),e=$('i-'+x.id);if(!e)continue;e.textContent=t;e.parentNode.querySelector('input').setAttribute('aria-invalid',String(!!t));}
  $('oname').innerHTML='<small>'+T('Нова назва','New name')+'</small>'+esc((outDir(d)?outDir(d)+'/':'')+outName(d));
  if($('basK'))$('basK').options[0].textContent=T('За типом: ','By type: ')+BASK[basOf(d.v.type)]();
  const stop=is.some(i=>i.stop);$('okb').disabled=stop||d.ok;$('okb').textContent=d.ok?T('Підтверджено','Confirmed'):T('Підтвердити','Confirm');
  $('okh').textContent=stop?T('Виправте або зітріть дату, щоб підтвердити.','Correct or clear the date to confirm.'):'';
  const e=$('i-lines');if(e)e.textContent=is.filter(i=>i.f==='lines'&&!hide(i)).map(i=>i.t).join('; ');
}
function drawLines(){
  const d=cur,s=$('lines');if(!s)return;if(!d.v||!d.lines&&!set.lines){s.innerHTML='';return;}
  const n=LNAME(),r=d.lines||[],own=hasItems();
  s.innerHTML='<h2>'+T('Рядки таблиці','Table rows')+' <span class="mute">'+r.length+'</span></h2><p class="iss" id="i-lines"></p>'+(r.length?'<div class="grid scr"><table><thead><tr><th class="k">№</th>'+LN.map(k=>'<th'+(k==='name'?' class="wd"':'')+'>'+n[k]+'</th>').join('')+(own?'<th class="wi">'+T('Ваша номенклатура','Your item')+'</th>':'')+'<th></th></tr></thead><tbody>'+
    r.map((l,i)=>'<tr><td class="k">'+(i+1)+'</td>'+LN.map(k=>'<td><input type="text" data-l="'+i+'" data-k="'+k+'" value="'+esc(l[k]||'')+'" aria-label="'+n[k]+', '+T('рядок ','row ')+(i+1)+'" autocomplete="off" spellcheck="false"></td>').join('')+(own?'<td class="ic" data-ic="'+i+'"></td>':'')+'<td><button type="button" data-ldel="'+i+'" aria-label="'+T('Прибрати рядок ','Remove row ')+(i+1)+'">×</button></td></tr>').join('')+'</tbody></table></div>':'')+'<div class="btns">'+btn('ladd',T('Додати рядок','Add a row'))+'</div>'+(r.length&&!own?'<p class="hint">'+T('Щоб рядки отримували ваші товари, завантажте список у розділі «Номенклатура».','To match rows with your items, load the list in “Items”.')+'</p>':'');
  if(own)drawItemCells(true);drawInfo();
}
function next(){
  const L=links(),i=order.indexOf(cur&&cur.id),o=[...order.slice(i+1),...order.slice(0,Math.max(0,i))].map(id=>docs.find(d=>d.id===id)).filter(Boolean),d=o.find(x=>stOf(x,L)==='review')||docs.find(x=>x!==cur&&stOf(x,L)==='review');
  if(d){if(!order.includes(d.id))order.push(d.id);openDoc(d);if(!$('form').contains(document.activeElement)){const f=$('form').querySelector('input');if(f)f.focus();}}
  else{view('docs');note={t:T('Усе перевірено.','Everything is checked.')};drawNote();}
}
const step=n=>{const d=docs.find(x=>x.id===order[order.indexOf(cur.id)+n]);if(d)openDoc(d);};
function confirmDoc(){if(!cur||!cur.v||cur.ok||cur.st==='work'||check(cur).some(i=>i.stop))return;approve(cur);next();}

/* ================= поділ пачки ================= */
function tbSplit(){
  const p=pack;if(!p)return back();const w=p.busy||running||!p.pages.length;
  return back()+'<span class="sep"></span><label class="auto">'+T('Кожні','Every')+' <input type="number" id="every" min="1" max="50" value="'+p.every+'"> '+T('стор.','pages')+'</label>'+btn('cutEvery',T('Поділити рівно','Split evenly'),'',w)+btn('cutBlank',T('За порожніми сторінками','At blank pages'),'',w||!p.pages.some(x=>x.blank))+
    (running?stopBtn():isLocal()?'':btn('cutAi',T('Запитати модель','Ask the model')+pr(packCost()),'',w))+'<span class="grow"></span>'+btn('doSplit',p.busy?T('Зачекайте…','Please wait…'):T('Поділити на ','Split into ')+segs().length,'pri',w||segs().length<1||segs().length===1&&!p.pages.some(x=>x.skip));
}
function drawPack(){
  const e=$('pack'),p=pack;if(!e||!p)return;const g=[];for(const x of p.pages){if(x.cut||!g.length)g.push([]);g[g.length-1].push(x);}let n=0;
  keepFocus(e,()=>{e.innerHTML=(p.busy&&p.pages.length<p.d.n?'<p class="msg">'+T('Відкриваю сторінки: ','Opening pages: ')+p.pages.length+T(' з ',' of ')+(p.d.n||'…')+'</p>':'')+g.map(s=>{const k=s.filter(x=>!x.skip);
    return'<section class="sg"><h2>'+(k.length?T('Документ ','Document ')+ ++n+' <span class="mute">'+T('стор. ','p. ')+(k[0].i+1)+(k.length>1?'–'+(k[k.length-1].i+1):'')+'</span>':T('Не потрапить у документи','Left out'))+'</h2><div class="th">'+s.map(x=>'<div class="pg'+(x.skip?' off':'')+'"><img src="'+x.url+'" width="'+x.w+'" height="'+x.h+'" alt="'+T('Сторінка ','Page ')+(x.i+1)+'"><b>'+(x.i+1)+(x.blank?' <span class="mute">'+T('порожня','blank')+'</span>':'')+'</b><button type="button" data-cut="'+x.i+'" aria-pressed="'+x.cut+'"'+(x.i===0?' disabled':'')+'>'+T('Початок документа','Document starts')+'</button><button type="button" data-skip="'+x.i+'" aria-pressed="'+x.skip+'">'+T('Пропустити','Leave out')+'</button></div>').join('')+'</div></section>';}).join('');});
}

/* ================= контрагенти ================= */
const tbParties=()=>'<input type="text" id="pq" value="'+esc(pq)+'" placeholder="'+T('Пошук: назва або код','Search: name or code')+'" aria-label="'+T('Пошук','Search')+'">'+btn('padd',T('Додати контрагента','Add a counterparty'));
function vParties(){return'<div id="pt"></div>'+(setTimeout(drawParties,0),'');}
function drawParties(){
  const e=$('pt');if(!e)return;const st=new Map();
  for(const d of docs){const p=d.v&&findParty(d.v);if(!p)continue;const s=st.get(p)||{n:0,t:new Map()};s.n++;const t=num(d.v.total||'');if(d.v.total&&!isNaN(t)){const c=(d.v.currency||'').toUpperCase();s.t.set(c,(s.t.get(c)||0)+t);}st.set(p,s);}
  const q=pq.trim().toLowerCase(),list=parties.filter(p=>!q||(p.name+' '+p.code+' '+p.cat).toLowerCase().includes(q)).sort((a,b)=>coll.compare(shortParty(a.name),shortParty(b.name))).slice(0,300);
  const inp=(p,k,l,w)=>'<input type="text" data-p="'+p.id+'" data-pk="'+k+'" value="'+esc(p[k])+'" maxlength="'+w+'" aria-label="'+l+': '+esc(p.name)+'"'+(k==='cat'?' list="cats"':'')+' autocomplete="off" spellcheck="false">';
  e.innerHTML=list.length?'<div class="grid scr"><table class="pt"><thead><tr><th class="wd">'+T('Назва','Name')+'</th><th>'+T('Код','Code')+'</th><th>'+T('Категорія','Category')+'</th><th class="c">'+T('Завжди перевіряти','Always check')+'</th><th class="n">'+T('Документів','Documents')+'</th><th class="n">'+T('Сума','Total')+'</th><th></th></tr></thead><tbody>'+
    list.map(p=>{const s=st.get(p);return'<tr><td>'+inp(p,'name',T('Назва','Name'),200)+'</td><td>'+inp(p,'code',T('Код','Code'),12)+(p.code&&!codeOk(p.code)?'<span class="iss">'+T('перевірте код','check the code')+'</span>':'')+'</td><td>'+inp(p,'cat',T('Категорія','Category'),100)+'</td><td class="c"><input type="checkbox" data-pc="'+p.id+'"'+(p.check?' checked':'')+' aria-label="'+T('Завжди перевіряти: ','Always check: ')+esc(p.name)+'"></td><td class="n">'+(s?'<button type="button" class="lnk" data-pf="'+p.id+'">'+s.n+'</button>':0)+'</td><td class="n">'+(s?[...s.t].map(([c,v])=>money(v)+(c?' '+esc(c):'')).join('<br>'):'')+'</td><td><button type="button" data-pdel="'+p.id+'" aria-label="'+T('Прибрати: ','Remove: ')+esc(p.name)+'">×</button></td></tr>';}).join('')+
    '</tbody></table></div><datalist id="cats">'+cats().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist><p class="hint">'+T('Категорію контрагента отримують усі його документи, якщо в документі не вказано іншої.','All documents of a counterparty get its category unless the document has its own.')+'</p>':
    '<div class="empty"><b>'+(q?T('Нічого не знайдено','Nothing found'):T('Довідник порожній','No counterparties yet'))+'</b>'+(q?'':T('Підтвердьте перший документ, і контрагент з’явиться тут.','Confirm the first document and the counterparty appears here.'))+'</div>';
}

/* ================= точність ================= */
const pct=(a,b)=>b?(Math.floor(a/b*1000)/10).toLocaleString(T('uk-UA','en-GB'))+'%':'—';
let cmpM='';
function vQuality(){
  const ok=docs.filter(d=>d.ok&&d.v),ms=Object.keys(MODELS).filter(m=>ok.some(d=>d.runs[m]));
  if(!ms.length)return'<div class="empty"><b>'+T('Поки нема що рахувати','Nothing to count yet')+'</b>'+T('Прочитайте й підтвердьте кілька документів. Кожне ваше виправлення потрапить у цей звіт.','Read and confirm a few documents. Every correction you make counts here.')+'</div>';
  const res=ms.map(m=>({m,a:accuracy(m)})),names=Object.fromEntries(fields().map(f=>[f.id,f.name])),others=Object.keys(MODELS).filter(m=>ok.some(d=>!d.runs[m]));
  if(!others.includes(cmpM))cmpM=others[0]||'';const left=cmpM?ok.filter(d=>!d.runs[cmpM]).slice(0,200):[];
  return'<div class="set"><div class="card wide"><h2>'+T('Моделі','Models')+'</h2><div class="scr"><table><thead><tr><th>'+T('Модель','Model')+'</th><th class="n">'+T('Документів','Documents')+'</th><th class="n">'+T('Без жодної правки','No corrections')+'</th><th class="n">'+T('Полів правильно','Fields correct')+'</th><th class="n">'+T('Впевнених помилок','Confident mistakes')+'</th><th class="n">'+T('За документ','Per document')+'</th></tr></thead><tbody>'+
    res.map(({m,a})=>{const f=Object.values(a.by),n=f.reduce((s,x)=>s+x.n,0);return'<tr><td>'+MODELS[m].name+'</td><td class="n">'+a.docs+'</td><td class="n">'+pct(a.clean,a.docs)+'</td><td class="n">'+pct(f.reduce((s,x)=>s+x.ok,0),n)+'</td><td class="n">'+f.reduce((s,x)=>s+x.quiet,0)+'</td><td class="n">'+usd(a.usd/a.docs)+'</td></tr>';}).join('')+'</tbody></table></div><p class="hint">'+T('Впевнена помилка — модель помилилася, але не позначила сумнів. Рахуються лише документи, які ви підтвердили.','A confident mistake is a wrong value the model did not mark as doubtful. Only documents you confirmed are counted.')+(ok.length<30?' '+T('Документів поки мало: для висновку треба хоча б 100.','Too few documents so far: you need at least 100 for a conclusion.'):'')+'</p>'+
    (left.length?'<div class="btns cmp"><select id="cmpM" aria-label="'+T('Інша модель','Another model')+'">'+others.map(m=>opt(m,MODELS[m].name,cmpM)).join('')+'</select>'+btn('compare',T('Прочитати ці самі документи: ','Read the same documents: ')+left.length+pr(est(left,cmpM),cmpM),'',running)+'</div><p class="hint">'+T('Ваші підтверджені поля не зміняться, з’явиться лише порівняння.','Your confirmed fields do not change, only the comparison appears.')+'</p>':'')+'</div>'+
    res.map(({m,a})=>'<div class="card wide"><h2>'+MODELS[m].name+'</h2><div class="scr"><table><thead><tr><th>'+T('Поле','Field')+'</th><th class="n">'+T('Правильно','Correct')+'</th><th class="n">'+T('Помилкове','Wrong')+'</th><th class="n">'+T('Пропущене','Missed')+'</th><th class="n">'+T('Зайве','Extra')+'</th><th class="n">'+T('Впевнених помилок','Confident mistakes')+'</th></tr></thead><tbody>'+
      Object.entries(a.by).map(([k,x])=>'<tr><td>'+esc(names[k]||(F[k]?T(F[k].uk,F[k].en):k))+'</td><td class="n">'+pct(x.ok,x.n)+' <span class="mute">'+x.ok+'/'+x.n+'</span></td><td class="n">'+x.fix+'</td><td class="n">'+x.miss+'</td><td class="n">'+x.extra+'</td><td class="n">'+x.quiet+'</td></tr>').join('')+'</tbody></table></div></div>').join('')+'</div>';
}
