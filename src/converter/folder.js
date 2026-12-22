/* ================= ПАПКА (обидві дії) ================= */
function modeText(){$('mode').textContent=direct
 ?T('Результати записуються одразу в папки. Браузер один раз попросить дозвіл на зміну файлів.','Results are written straight into the folders. The browser asks once for permission to change files.')
 :T('Цей браузер не може записувати у ваші папки — результат буде одним ZIP-архівом з тією самою структурою папок. Розпакуйте його в обрану папку. Щоб записувати одразу, відкрийте HTML-файл у Chrome або Edge.','This browser cannot write into your folders — the result is one ZIP archive with the same folder structure. Unpack it into the chosen folder. To write directly, open the HTML file in Chrome or Edge.');}
modeText();
let rootH=null,rootFiles=null,rootName='',items=[],busy=false,stopFlag=false,flt='all';
const act=()=>curView==='pdf-dir'?'pdf':'jpg';
/* кожна дія (→ JPEG і → PDF) має власний список результатів */
const fstate={jpg:null,pdf:null};let shownAct='jpg';
function snap(){return{items,flt,msg:$('msg').textContent,bar:$('prog').firstElementChild.style.width,res:!$('res').hidden};}
function restore(st){
  items=st?st.items:[];flt=st?st.flt:'all';$('msg').textContent=st?st.msg:'';const bw=st?st.bar:'0%';$('prog').firstElementChild.style.width=bw;$('prog').hidden=!bw||bw==='0%';$('res').hidden=!(st&&st.res);draw();
}
function switchAct(a){if(a===shownAct)return;fstate[shownAct]=snap();shownAct=a;restore(fstate[a]);}
function folderDirty(force){
  if(busy)return;
  if(force==='all'){fstate.jpg=fstate.pdf=null;clearPreview('split-dir');clearPreview('pdf-dir');restore(null);return;}
  if(items.length||force){items=[];items.act=null;clearPreview();$('res').hidden=true;draw();if(rootH||rootFiles)msg('');}
}
function idb(){return new Promise((ok,no)=>{const r=indexedDB.open('tif2jpg',1);r.onupgradeneeded=()=>r.result.createObjectStore('h');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function idbSet(v){try{const d=await idb();d.transaction('h','readwrite').objectStore('h').put(v,'root');}catch(e){}}
async function idbGet(){try{const d=await idb();return await new Promise(ok=>{const r=d.transaction('h').objectStore('h').get('root');r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(null);});}catch(e){return null;}}
if(direct)idbGet().then(h=>{if(h){$('last').hidden=false;$('last').textContent=T('Остання: ','Last: ')+h.name;$('last').onclick=async()=>{try{if(await h.requestPermission({mode:'readwrite'})==='granted')setRoot(h);}catch(e){msg(T('Немає доступу до папки: ','No access to the folder: ')+e.message);}};}});
function rootSubText(){
  if(!rootH&&!rootFiles)return T('Натисніть тут або «Обрати папку» на панелі інструментів.','Click here or “Choose folder” on the toolbar.');
  if(rootFiles)return T(pl(rootFiles.length,'файл','файли','файлів')+' прочитано. Натисніть «Знайти».',enPl(rootFiles.length,'file')+' read. Click “Find”.');
  return T('Натисніть «Знайти», щоб побачити, що буде зроблено.','Click “Find” to see what will be done.');
}
function setRoot(h){rootH=h;rootFiles=null;rootName=h.name;$('rootc').classList.add('picked');$('root').textContent=h.name;$('rootSub').textContent=rootSubText();$('find').disabled=false;folderDirty('all');}
$('rootc').onclick=()=>{if(!busy)$('choose').click();};
$('rootc').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!busy){e.preventDefault();$('choose').click();}});
$('choose').onclick=async()=>{
  if(direct){
    try{const h=await window.showDirectoryPicker({mode:'readwrite',id:'scans'});setRoot(h);idbSet(h);$('last').hidden=true;}
    catch(e){if(e.name!=='AbortError'){$('res').hidden=false;msg(T('Не вдалося відкрити папку: ','Could not open the folder: ')+e.message);}}
  }else $('dirinp').click();
};
$('dirinp').onchange=()=>{
  const fl=[...$('dirinp').files];if(!fl.length)return;
  rootH=null;rootFiles=fl;rootName=(fl[0].webkitRelativePath||'').split('/')[0]||T('папка','folder');
  $('rootc').classList.add('picked');$('root').textContent=rootName;$('rootSub').textContent=rootSubText();$('find').disabled=false;folderDirty('all');
};
async function walkDirect(s){
  const out=[];
  async function go(h,rel){
    const files=[],subs=[];const node={rel,h,files,jpgs:new Map(),all:new Map()};out.push(node);
    for await(const [name,c] of h.entries()){
      if(c.kind==='file')files.push({name,get:()=>c.getFile()});
      else if(s.sub&&name.toLowerCase()===s.sub){for await(const [n2,c2] of c.entries())if(c2.kind==='file')node.jpgs.set(n2.toLowerCase(),{get:()=>c2.getFile()});}
      else if(!name.startsWith('.')&&!s.skip.has(name.toLowerCase()))subs.push([name,c]);
    }
    files.forEach(f=>node.all.set(f.name.toLowerCase(),f));if(!s.sub)node.jpgs=node.all;
    msg(T('Переглядаю: ','Scanning: ')+(rel||rootName)+' …');
    if(s.rec)for(const [n,c] of subs)await go(c,rel?rel+'/'+n:n);
  }
  await go(rootH,'');return out;
}
function walkList(s){
  const map=new Map();const node=rel=>{if(!map.has(rel))map.set(rel,{rel,files:[],jpgs:new Map(),all:new Map()});return map.get(rel);};
  node('');
  for(const f of rootFiles){
    const parts=(f.webkitRelativePath||f.name).split('/');parts.shift();
    const name=parts.pop();let dirs=parts;
    if(dirs.some(d=>d.startsWith('.')||s.skip.has(d.toLowerCase())))continue;
    let inSub=false;
    if(s.sub&&dirs.length&&dirs[dirs.length-1].toLowerCase()===s.sub){inSub=true;dirs=dirs.slice(0,-1);}
    if(!s.rec&&dirs.length)continue;
    const n=node(dirs.join('/')),e={name,get:async()=>f};
    if(inSub)n.jpgs.set(name.toLowerCase(),e);
    else{n.files.push(e);n.all.set(name.toLowerCase(),e);if(!s.sub)n.jpgs.set(name.toLowerCase(),e);}
  }
  return [...map.values()];
}
const dirName=d=>d.rel?d.rel.split('/').pop():rootName;
const LABELS={uk:{new:'Новий',partial:'Неповний',changed:'Змінено після конвертації',redo:'Буде перезаписано',done:'Уже зроблено',pair:'Дубль',exists:'PDF уже є',plain:'Без аркушів QR',ok:'Готово',err:'Помилка',stop:'Зупинено'},
  en:{new:'New',partial:'Incomplete',changed:'Changed after conversion',redo:'Will be overwritten',done:'Already done',pair:'Duplicate',exists:'PDF already exists',plain:'No QR sheets',ok:'Done',err:'Error',stop:'Stopped'}};
const TODO=new Set(['new','partial','changed','redo']),SKIP=new Set(['done','pair','exists','plain']);
$('find').onclick=async()=>{
  if(busy)return;busy=true;lock(true);$('res').hidden=false;
  const s=S(),a=act();items=[];items.act=a;stopFlag=false;bar(0);flt='all';
  if(a==='pdf')s.sub='';
  try{
    if(a==='jpg'&&!s.tif&&!s.pdf)throw new Error(T('оберіть хоча б один формат на панелі «Що шукати»','choose at least one format in the “What to look for” panel'));
    if(a==='pdf'&&s.group!=='pack'&&!s.srcJpg&&!s.srcPng&&!s.srcTif)throw new Error(T('оберіть хоча б один формат на панелі «Що збирати в PDF»','choose at least one format in the “What to merge into PDF” panel'));
    const dirs=rootH?await walkDirect(s):walkList(s);
    if(a==='jpg')await findJpg(dirs,s);else if(s.group==='pack')await findPacks(dirs,s);else await findPdf(dirs,s);
    bar(0);
    const t=items.filter(i=>TODO.has(i.state)).length;
    msg(items.length?(t?T('Знайдено. Натисніть «'+$('convL').textContent+'», щоб обробити: '+t+'.','Found. Click “'+$('convL').textContent+'” to process: '+t+'.'):T('Усе вже зроблено — роботи немає.','Everything is already done — nothing to do.')):(a==='jpg'?T('TIFF або PDF не знайдено.','No TIFF or PDF files found.'):s.group==='pack'?T('Нових PDF або TIFF не знайдено. Документи, створені цією програмою, пропускаються.','No new PDF or TIFF files found. Documents made by this app are skipped.'):T('Зображень не знайдено.','No images found.')));
    clearPreview();{const f=items.find(i=>!SKIP.has(i.state));if(f)try{const fe=a==='jpg'?f:f.files[0],file=await fe.get(),k=kindOf(fe.name);if(k==='img'){const b=await createImageBitmap(file);const [c,x]=canvas(b.width,b.height);x.drawImage(b,0,0);b.close();setPreview(c);}else await convert(file,k,60,0.5,i=>i===0,async()=>{},()=>false);}catch(e){}}
  }catch(e){msg(T('Помилка пошуку: ','Search error: ')+(e.message||e));}
  busy=false;lock(false);draw();
};
async function findJpg(dirs,s){
  for(const d of dirs){
    const cand=d.files.filter(f=>{const k=ext(f.name);return k&&!f.name.startsWith('~$')&&(k==='tif'?s.tif:s.pdf);});
    const byStem=new Map();cand.forEach(f=>{const k=stem(f.name).toLowerCase();byStem.set(k,(byStem.get(k)||[]).concat(f));});
    for(const f of cand){
      const kind=ext(f.name),st=stem(f.name),hasPair=byStem.get(st.toLowerCase()).some(t=>ext(t.name)!==kind);
      const it={dir:d,rel:d.rel,name:f.name,kind,get:f.get,out:st,pages:null,have:new Set(),state:'new',note:'',made:0};
      if(hasPair&&s.pair!=='both'&&s.pair!==kind){it.state='pair';it.note=T('є '+(kind==='tif'?'PDF':'TIFF')+' з такою ж назвою','a '+(kind==='tif'?'PDF':'TIFF')+' with the same name exists');}
      if(hasPair&&s.pair==='both'&&kind==='pdf')it.out=st+'_pdf';
      const re=tplRe({'назва':it.out,'папка':dirName(d)});
      for(const [jn,j] of d.jpgs){const m=re.exec(jn);if(m){const k=tplNum(m);it.have.add(k);if(!it.first||k===1)it.first=j;}}
      items.push(it);
    }
  }
  const chk=items.filter(i=>i.state!=='pair'&&i.have.size);
  for(let k=0;k<chk.length;k++){
    const it=chk[k];if(stopFlag)break;
    msg(T('Перевіряю раніше зроблене: ','Checking earlier work: ')+path(it)+' ('+(k+1)+T(' з ',' of ')+chk.length+')');bar((k+1)/chk.length);
    try{
      if(s.ex==='over'){it.state='redo';it.note=T('є сторінок: ','pages present: ')+it.have.size;continue;}
      const file=await it.get();it.pages=await countPages(file,it.kind);
      const jf=it.first?await it.first.get():null;
      let all=true;for(let p=1;p<=it.pages;p++)if(!it.have.has(p)){all=false;break;}
      if(jf&&file.lastModified>jf.lastModified+2000){it.state='changed';it.note=T('оригінал новіший за сторінки','original is newer than the pages');}
      else if(all){it.state='done';it.note=T(it.pages+' стор.',enPl(it.pages,'page'));}
      else{it.state='partial';it.note=T('є ','')+[...it.have].filter(p=>p<=it.pages).length+T(' з ',' of ')+it.pages+T('',' present');}
    }catch(e){it.state='err';it.note=e.message||String(e);}
  }
}
async function findPdf(dirs,s){
  const own=tplRe({},true);
  for(const d of dirs){
    let imgs=d.files.filter(f=>{const n=f.name.toLowerCase();if(n.startsWith('~$'))return false;
      if(/\.jpe?g$/.test(n))return s.srcJpg&&!(s.own&&own.test(n));if(/\.png$/.test(n))return s.srcPng&&!(s.own&&own.test(n));if(/\.tiff?$/.test(n))return s.srcTif;return false;});
    if(!imgs.length)continue;
    imgs.sort((a,b)=>coll.compare(a.name,b.name));
    const groups=s.group==='folder'?[{out:safeName(dirName(d))||T('документ','document'),files:imgs}]:imgs.map(f=>({out:stem(f.name),files:[f]}));
    const used=new Set();
    for(const g of groups){
      let out=g.out+'.pdf';if(used.has(out.toLowerCase()))out=g.out+'_'+g.files[0].name.split('.').pop().toLowerCase()+'.pdf';used.add(out.toLowerCase());
      items.push({dir:d,rel:d.rel,name:out,files:g.files,pages:null,state:'new',note:g.files.length>1?T('файлів: ','files: ')+g.files.length:'',made:0,pdf:true});
    }
  }
  const chk=items.filter(i=>i.dir.all.has(i.name.toLowerCase()));
  for(let k=0;k<chk.length;k++){
    const it=chk[k];msg(T('Перевіряю наявні PDF (','Checking existing PDFs (')+(k+1)+T(' з ',' of ')+chk.length+')');bar((k+1)/chk.length);
    try{
      const pf=await it.dir.all.get(it.name.toLowerCase()).get();
      if(!await isOurs(pf)){it.state='exists';it.note=T('створений не цією програмою — не чіпаю','made by another program — left untouched');continue;}
      if(s.ex==='over'){it.state='redo';continue;}
      let newest=0;for(const f of it.files)newest=Math.max(newest,(await f.get()).lastModified);
      if(newest>pf.lastModified+2000){it.state='changed';it.note=T('зображення новіші за PDF','images are newer than the PDF');}else{it.state='done';it.note=kb(pf.size);}
    }catch(e){it.state='err';it.note=e.message||String(e);}
  }
}
/* звірка запису: файл на диску має той самий розмір */
async function putBlob(dir,name,blob){
  const fh=await dir.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(blob);await w.close();
  if((await fh.getFile()).size!==blob.size)throw new Error(T('файл «'+name+'» записано не повністю','the file “'+name+'” was not written completely'));
}
$('conv').onclick=async()=>{
  if(busy)return;const todo=items.filter(i=>TODO.has(i.state));if(!todo.length)return;
  busy=true;stopFlag=false;lock(true);
  const s=S(),a=items.act,zip=rootH?null:(await lib('jszip'),new JSZip());let made=0,bytes=0,inBytes=0,want=0,shown=0,plain=0;const written=new Map();
  for(let k=0;k<todo.length;k++){
    const it=todo[k];if(stopFlag){it.state='stop';continue;}
    msg((a==='pdf'?T('Створюю ','Creating '):T('Конвертую ','Converting '))+(k+1)+T(' з ',' of ')+todo.length+': '+path(it));bar(k/todo.length);
    try{
      if(it.pack){
        const r=await doPack(it,zip,(t,f)=>{bar((k+f)/todo.length);msg(T('Ділю пачку ','Splitting pack ')+(k+1)+T(' з ',' of ')+todo.length+': '+path(it)+t);});
        made+=r.docs;bytes+=r.bytes;if(r.docs)inBytes+=it.inB;else plain++;
      }else if(a==='pdf'){
        const srcs=[];let r,list;
        try{
        for(const f of it.files)srcs.push(await addSrc(await f.get()));
        it.inB=srcs.reduce((x,sr)=>x+sr.size,0);inBytes+=it.inB;
        list=[];srcs.forEach(sr=>{for(let i=0;i<sr.n;i++)list.push({src:sr,idx:i,rot:0});});
        const tn=await turnUpright(list,i=>msg(T('Перевіряю поворот: ','Checking rotation: ')+path(it)+T(' — сторінка ',' — page ')+i+T(' з ',' of ')+list.length));
        it.tn=tn?T(' · повернуто сторінок: ',' · pages turned: ')+tn:'';
        r=await makePdf(list,stem(it.name),i=>{bar((k+(i+1)/list.length)/todo.length);msg(T('Створюю ','Creating ')+(k+1)+T(' з ',' of ')+todo.length+': '+path(it)+T(' — сторінка ',' — page ')+(i+1)+T(' з ',' of ')+list.length);},()=>stopFlag);
        }finally{srcs.forEach(dropSrc);}
        const blob=new Blob([r.bytes],{type:'application/pdf'});
        if(rootH)await putBlob(it.dir.h,it.name,blob);
        else zip.file((it.rel?it.rel+'/':'')+it.name,blob);
        it.pages=list.length;it.state='ok';it.note=kb(it.inB)+' → '+kb(r.bytes.length)+' · '+r.info+it.tn;it.outB=r.bytes.length;made++;bytes+=r.bytes.length;
      }else{
        const file=await it.get(),only=it.state==='partial'?it.have:null;
        it.inB=file.size;inBytes+=file.size;it.outB=0;
        let target=null;
        if(rootH)target=s.sub?await it.dir.h.getDirectoryHandle(s.sub,{create:true}):it.dir.h;
        it.made=0;
        const {n,bad}=await convert(file,it.kind,s.dpi,s.q,i=>!only||!only.has(i+1),async(i,n,blob,w,h,x)=>{
          const nm=tplName({'назва':it.out,N:pad(i,n),'дата':today(),'папка':dirName(it.dir)})+'.'+x;
          const key=((it.rel?it.rel+'/':'')+nm).toLowerCase(),own=written.get(key);
          if(own)throw new Error(T('назва «'+nm+'» уже зайнята файлом «'+own+'». Додайте {назва} у шаблон назви','the name “'+nm+'” is already taken by “'+own+'”. Add {name} to the name template'));
          written.set(key,it.name);
          if(rootH)await putBlob(target,nm,blob);
          else zip.file((it.rel?it.rel+'/':'')+(s.sub?s.sub+'/':'')+nm,blob);
          it.made++;made++;bytes+=blob.size;it.outB+=blob.size;
          msg(T('Конвертую ','Converting ')+(k+1)+T(' з ',' of ')+todo.length+': '+path(it)+T(' — сторінка ',' — page ')+(i+1)+T(' з ',' of ')+n);
          bar((k+(i+1)/n)/todo.length);
        },()=>stopFlag,s.fmt);
        it.pages=n;const need=n-(only?[...only].filter(p=>p<=n).length:0);want+=stopFlag?it.made:need;
        if(stopFlag&&it.made+bad.length<need){it.state='stop';it.note=T('зроблено файлів: ','files done: ')+it.made;}
        else if(it.made<need){it.state='err';it.note=T('не вийшли ','failed: ')+badPages(bad)+T('; записано ','; written ')+it.made+T(' з ',' of ')+need;}
        else{it.state='ok';it.note=T('створено файлів: ','files created: ')+it.made+' · '+kb(it.inB)+' → '+kb(it.outB);}
      }
    }catch(e){if(e==='cancel'||e.message==='зупинено'){it.state='stop';it.note='';}else{it.state='err';it.note=e.message||String(e);}}
    if(Date.now()-shown>250){draw();shown=Date.now();}
  }
  bar(1);draw();
  const er=items.filter(i=>i.state==='err').length,unit=a==='pdf'?'PDF':({jpg:'JPEG',png:'PNG',auto:'JPEG/PNG'})[s.fmt];
  const ba=made?T(' Оригінали ',' Originals ')+kb(inBytes)+T(' → результат ',' → result ')+kb(bytes)+' ('+(bytes<=inBytes?'−'+Math.round(100-bytes/inBytes*100)+'%':'+'+Math.round(bytes/inBytes*100-100)+'%')+').':'';
  let fin=(stopFlag?T('Зупинено. ','Stopped. '):T('Готово: ','Done: '))+T('створено ','created ')+made+' '+unit+'.'+(a==='jpg'&&want?T(' Звірка: сторінок '+made+' з '+want+'.',' Checked: '+made+' of '+want+' pages.'):'')+ba+(er?T(' Помилок: ',' Errors: ')+er+T(' — див. таблицю.',' — see the table.'):'')+(plain?T(' Без аркушів QR, не змінено: ',' No QR sheets, left as is: ')+plain+'.':'')+(stopFlag?T(' Наступний пошук продовжить з того ж місця.',' The next search continues from the same place.'):'');
  if(zip&&made){
    msg(T('Збираю ZIP-архів…','Building the ZIP archive…'));
    const ok=await save((a==='pdf'?'pdf_':T('сторінки_','pages_'))+rootName+'.zip',await zip.generateAsync({type:'blob'}));
    fin+=ok?T(' Розпакуйте архів у папку «'+rootName+'».',' Unpack the archive into the “'+rootName+'” folder.'):T(' Архів не збережено.',' The archive was not saved.');
  }
  if(made||er)hist(a==='pdf'?'Папка → PDF':'Папка → сторінки',T('«'+rootName+'»: створено ','“'+rootName+'”: created ')+made+' '+unit+' · '+kb(inBytes)+' → '+kb(bytes)+(autoRun?T(' · автоповтор',' · auto-repeat'):'')+(er?T(', помилок — ',', errors — ')+er:'')+(stopFlag?T(', зупинено',', stopped'):'')+' · '+(a==='pdf'?pdfModeText():S().dpi+' dpi, '+unit)+enhText());
  msg(fin);busy=false;lock(false);draw();
};
function pdfModeText(){const m=pm();return m==='keep'?T('без втрат','lossless'):m==='size'?T('до '+$('p-mb').value+' МБ','up to '+$('p-mb').value+' MB'):$('p-dpi').value+T(' dpi, якість ',' dpi, quality ')+$('p-q').value;}
$('stop').onclick=()=>{stopFlag=true;msg(T('Зупиняюся після поточної сторінки…','Stopping after the current page…'));};
/* автоповтор: поки сторінка відкрита й обрано цей розділ */
let autoOn=false,autoRun=false,autoT=0,autoNext=0,autoView='',autoLast='',autoDone=0;
const hm=t=>new Date(t).toLocaleTimeString(T('uk-UA','en-GB'),{hour:'2-digit',minute:'2-digit'});
function autoInfo(){
  const el=$('autoInfo');el.classList.toggle('on',autoOn);
  if(!autoOn){el.textContent='';return;}
  el.textContent=(curView!==autoView?T('призупинено (інший розділ)','paused (another section)'):T('наступна перевірка о ','next check at ')+hm(autoNext))+(autoLast?' · '+autoLast:'');
}
function autoSched(){clearTimeout(autoT);if(!autoOn)return;const m=+$('s-auto').value;autoNext=Date.now()+m*60000;autoT=setTimeout(autoTick,m*60000);autoInfo();}
async function autoTick(){
  if(!autoOn)return;
  if(busy||pBusy||curView!==autoView||!rootH){autoNext=Date.now()+60000;autoT=setTimeout(autoTick,60000);autoInfo();return;}
  autoRun=true;
  try{
    if(rootH.queryPermission&&await rootH.queryPermission({mode:'readwrite'})!=='granted')throw new Error(T('браузер скасував дозвіл на папку — оберіть її знову','the browser revoked folder access — choose the folder again'));
    await $('find').onclick();
    const t=items.filter(i=>TODO.has(i.state)).length;
    if(t)await $('conv').onclick();
    autoDone+=items.filter(i=>i.state==='ok').length;autoLast=T('перевірено о ','checked at ')+hm(Date.now())+T(' · за сеанс оброблено: ',' · processed this session: ')+autoDone;
  }catch(e){autoLast=T('помилка: ','error: ')+(e.message||e);}
  autoRun=false;autoSched();
}
$('s-auto').addEventListener('change',()=>{
  const m=+$('s-auto').value;
  if(m&&!direct){$('s-auto').value='0';msg(T('Автоповтор працює лише в Chrome або Edge, коли HTML-файл відкрито з диска.','Auto-repeat works only in Chrome or Edge with direct folder access.'));$('res').hidden=false;return;}
  if(m&&!rootH){$('s-auto').value='0';$('res').hidden=false;msg(T('Спершу оберіть папку.','Choose a folder first.'));return;}
  autoOn=!!m;autoView=curView;autoLast='';autoDone=0;autoSched();if(!m)autoInfo();
});
$('csv').onclick=async()=>{
  const pdf=items.act==='pdf';
  const rows=[lang==='en'?['Folder','File','Sources','Pages','Created','Status','Note','Original, KB','Result, KB']:['Папка','Файл','Джерела','Сторінок','Створено','Стан','Примітка','Оригінал, КБ','Результат, КБ']]
    .concat(items.map(i=>[i.rel||'.',i.name,pdf?i.files.map(f=>f.name).join(', '):'',i.pages??'',pdf?(i.state==='ok'?i.pages:''):i.made||'',LABELS[lang][i.state],i.note,KBn(i.inB),KBn(i.outB)]));
  const tIn=items.reduce((a,i)=>a+(i.inB||0),0),tOut=items.reduce((a,i)=>a+(i.outB||0),0),c={};items.forEach(i=>c[i.state]=(c[i.state]||0)+1);
  const sum=[[T('Показник','Metric'),T('Значення','Value')],[T('Папка','Folder'),rootName],[T('Дія','Action'),pdf?T('Папка → PDF','Folder → PDF'):T('Папка → сторінки','Folder → pages')],[T('Дата','Date'),fmt(Date.now())],[T('Усього файлів','Total files'),items.length]]
    .concat(Object.entries(c).map(([k,v])=>[LABELS[lang][k],v])).concat([[T('Оригінали (оброблені), КБ','Originals (processed), KB'),KBn(tIn)],[T('Результат, КБ','Result, KB'),KBn(tOut)],[T('Програма','App'),'Semekha Scan Converter '+VER]]);
  save(T('звіт_','report_')+rootName+'_'+today()+'.xlsx',await xlsx([{name:T('Файли','Files'),w:[28,44,40,10,10,24,44,14,14],rows},{name:T('Підсумок','Summary'),w:[30,40],rows:sum}]));
};
const path=i=>(i.rel?i.rel+'/':'')+i.name;
function msg(t){$('msg').textContent=t;}
function bar(f){const p=Math.round(f*100);$('prog').hidden=p<=0;$('prog').firstElementChild.style.width=p+'%';$('prog').setAttribute('aria-valuenow',String(p));}
function lock(on){
  const hasRoot=!!(rootH||rootFiles),hasTodo=items.some(i=>TODO.has(i.state));
  $('find').disabled=on||!hasRoot;$('choose').disabled=on;$('last').disabled=on;
  $('conv').disabled=on||!hasTodo;$('csv').disabled=on||!items.length;$('s-auto').disabled=on&&!autoOn;
  $('choose').classList.toggle('pri',!hasRoot);
  $('find').classList.toggle('pri',hasRoot&&!hasTodo);
  $('conv').classList.toggle('pri',hasRoot&&hasTodo);
  $('stop').hidden=!on;document.querySelectorAll('#nav button').forEach(b=>b.disabled=on);
}
$('sum').addEventListener('click',e=>{const b=e.target.closest('button[data-f]');if(b){flt=b.dataset.f;draw();}});
function draw(){
  const c={};items.forEach(i=>c[i.state]=(c[i.state]||0)+1);
  const todo=items.filter(i=>TODO.has(i.state)).length,skip=items.filter(i=>SKIP.has(i.state)).length;
  const chips=[['all',T('Усі','All'),items.length],['todo',T('До обробки','To do'),todo],['skip',T('Пропущено','Skipped'),skip],['ok',T('Зроблено зараз','Done now'),c.ok||0],['err',T('Помилки','Errors'),c.err||0]].filter((x,k)=>k<2||x[2]);
  $('sum').innerHTML=chips.map(([f,l,v])=>'<button type="button" data-f="'+f+'" aria-pressed="'+(flt===f)+'">'+l+': <b>'+v+'</b></button>').join('');
  const list=items.filter(i=>flt==='all'||(flt==='todo'&&TODO.has(i.state))||(flt==='skip'&&SKIP.has(i.state))||(flt===i.state));
  const max=1000;
  $('rows').innerHTML=list.slice(0,max).map(i=>'<tr><td class="p">'+esc(path(i))+(i.pdf&&!i.pack&&i.files.length===1?'<small>← '+esc(i.files[0].name)+'</small>':'')+'</td><td class="n">'+(i.pages??'—')+'</td><td class="st-'+i.state+'">'+LABELS[lang][i.state]+(i.note?' · '+esc(i.note):'')+'</td></tr>').join('');
  $('more').hidden=list.length<=max;$('more').textContent=T('Показано перші '+max+' з '+list.length+'. Повний список — у звіті Excel.','Showing the first '+max+' of '+list.length+'. The full list is in the Excel report.');
  if(!busy)lock(false);
}

