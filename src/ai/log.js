/* ================= журнал збережень і скасування ================= */
/* запис: {id, at, kind:'dir'|'zip', root, h — папка, dirs — створені нами підпапки, files:[{doc,src,dir,name,size,sha,prev,end}], undone} */
/* end: del — видалено скасуванням, miss — файлу вже не було, left — лишили, бо файл змінено або документа немає в кабінеті */
let log=[];
const LOGMAX=200,logOpen=new Set();
const sha=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function saveLog(r){
  if(!log.includes(r)){log.push(r);const old=log.splice(0,Math.max(0,log.length-LOGMAX));if(old.length&&db)delAll('log',old.map(x=>x.id));}
  if(!db)return;
  try{await tx('log','readwrite',s=>s.put(r));}
  catch(e){if(e.name!=='DataCloneError')return storeFail(e);try{await tx('log','readwrite',s=>s.put({...r,h:null}));}catch(x){storeFail(x);}}
}
async function clearLog(){log=[];logOpen.clear();if(db)try{await tx('log','readwrite',s=>s.clear());}catch(e){storeFail(e);}}
const newRec=(kind,root,h)=>({id:uid(),at:Math.max(Date.now(),...log.map(r=>r.at+1)),kind,root,h:h||null,dirs:[],files:[],undone:0});
const recDocs=r=>r.files.filter(f=>f.doc);
/* наявних файлів не перезаписуємо; недописаний файл прибираємо */
async function putNew(h,name,data){
  const x=extOf(name),b=name.slice(0,name.length-x.length);let c=name;
  for(let i=2;;i++){let has=true;try{await h.getFileHandle(c);}catch(e){if(e.name==='NotFoundError')has=false;else if(e.name!=='TypeMismatchError')throw e;}if(!has)break;c=b+'_'+i+x;}
  const f=await h.getFileHandle(c,{create:true});
  try{const w=await f.createWritable();await w.write(data);await w.close();if((await f.getFile()).size!==(data.size??data.byteLength))throw new Error(T('файл «'+c+'» записано не повністю','the file “'+c+'” was not written completely'));}
  catch(e){try{await h.removeEntry(c);}catch(x){}throw e;}
  return c;
}
/* підпапка; створені нами запам'ятовуємо, щоб скасування прибрало лише їх */
async function dirFor(rec,dir){
  let h=rec.h,at='';
  for(const s of dir.split('/').filter(Boolean)){at+=(at?'/':'')+s;
    try{h=await h.getDirectoryHandle(s);}catch(e){if(e.name!=='NotFoundError')throw e;h=await h.getDirectoryHandle(s,{create:true});rec.dirs.push(at);}}
  return h;
}
async function walk(h,dir){for(const s of dir.split('/').filter(Boolean))h=await h.getDirectoryHandle(s);return h;}
/* документ знову незбережений, якщо його не зберігали іншим, не скасованим разом */
function unsave(r,f){
  const d=byId(f.doc);if(!d||d.out!==r.at)return;
  const live=log.filter(x=>x!==r&&x.at<r.at&&x.files.some(y=>y.doc===f.doc&&(!y.end||y.end==='left'))).map(x=>x.at);
  d.out=live.length?Math.max(...live):f.prev&&!log.some(x=>x.at===f.prev)?f.prev:0;saveDoc(d);
}
async function undo(r){
  if(running||r.undone)return;const zip=r.kind==='zip',todo=r.files.filter(f=>!f.end),n=todo.filter(f=>f.doc).length;
  if(!zip&&!r.h)throw new Error(T('браузер не зберіг доступу до цієї папки','the browser did not keep access to this folder'));
  if(!await box('<h2 id="askT">'+T('Скасувати це збереження?','Undo this save?')+'</h2><p>'+(zip?T('Документи знову стануть незбереженими: '+n+'. Завантажений ZIP лишиться на диску.','Documents that become unsaved again: '+n+'. The downloaded ZIP stays on the disk.')
    :T('З папки «'+esc(r.root)+'» буде видалено файли, які записав кабінет: '+todo.length+'. Документи лишаться в кабінеті й знову стануть незбереженими.','Files the cabinet wrote will be deleted from the folder “'+esc(r.root)+'”: '+todo.length+'. The documents stay in the cabinet and become unsaved again.')+'</p><p>'+
      T('Не видаляються: файли, які ви змінили, файли документів, яких уже немає в кабінеті, і все, що записала не ця програма.','Not deleted: files you have changed, files of documents that are no longer in the cabinet, and anything this app did not write.'))+'</p>',T('Скасувати збереження','Undo the save'),T('Ні','No'),true))return;
  if(!zip&&r.h.requestPermission&&await r.h.requestPermission({mode:'readwrite'})!=='granted')throw new Error(T('немає дозволу на цю папку','no permission for this folder'));
  if(running)return;
  let del=0,miss=0,left=0,err='',stop=false;note=null;running=true;stopRun=()=>{stop=true;};prog={n:0,of:todo.length};draw();
  try{
    if(!zip)try{await r.h.entries().next();}catch(e){throw new Error(T('папка «'+r.root+'» недоступна: її перенесли, видалили або диск не підключено','the folder “'+r.root+'” is not available: it was moved or deleted, or the disk is not connected'));}
    for(const f of todo){
      if(stop)break;
      if(zip){f.end='del';del++;}
      else try{
        /* видаляємо лише те, що записали самі, і лише поки оригінал є в кабінеті */
        let own=!f.doc;if(f.doc&&byId(f.doc))try{await getFile(f.doc);own=true;}catch(e){}
        if(!own){f.end='left';left++;}
        else{
          const h=await walk(r.h,f.dir),x=await (await h.getFileHandle(f.name)).getFile();
          if(x.size!==f.size||await sha(await x.arrayBuffer())!==f.sha){f.end='left';left++;}
          else{await h.removeEntry(f.name);f.end='del';del++;}
        }
      }catch(e){if(e.name==='NotFoundError'){f.end='miss';miss++;}else err=err||'«'+f.name+'»: '+e.message;}
      if(f.doc&&(f.end==='del'||f.end==='miss'))unsave(r,f);
      if(++prog.n%20===0){await saveLog(r);if(!press)drawTb();}
    }
    /* непорожню папку браузер не видалить */
    if(!zip&&r.files.every(f=>f.end))for(const p of [...r.dirs].reverse())try{const i=p.lastIndexOf('/');await (await walk(r.h,i<0?'':p.slice(0,i))).removeEntry(p.slice(i+1));}catch(e){}
  }finally{running=false;stopRun=null;prog=null;if(r.files.every(f=>f.end))r.undone=Date.now();await saveLog(r);await released();}
  note={bad:!!err||stop,t:(stop?T('Зупинено. ','Stopped. '):'')+(zip?T('Знову незбережених документів: ','Documents unsaved again: ')+del+'.':T('Видалено файлів: ','Files deleted: ')+del+'.'+(left?T(' Лишено, бо змінено або документа вже немає в кабінеті: ',' Kept, because changed or no longer in the cabinet: ')+left+'.':'')+(miss?T(' Уже не було на місці: ',' Already gone: ')+miss+'.':''))+
    (err?T(' Не вдалося видалити ',' Could not delete ')+err+T('. Закрийте файл в інших програмах і повторіть.','. Close the file in other programs and try again.'):'')};
  draw();
}
const when=t=>new Date(t).toLocaleString(T('uk-UA','en-GB'),{dateStyle:'short',timeStyle:'short'});
const recState=r=>r.undone?T('Скасовано ','Undone ')+when(r.undone):r.files.some(f=>f.end)?T('Скасовано частково','Partly undone'):T('Збережено','Saved');
const END={del:()=>T('видалено','deleted'),miss:()=>T('не було на місці','was not there'),left:()=>T('лишено','kept')};
const endOf=(r,f)=>!f.end?T('збережено','saved'):r.kind==='zip'?T('скасовано','undone'):END[f.end]();
const tbLog=()=>running?stopBtn():btn('logx',T('Завантажити журнал (Excel)','Download the journal (Excel)'),'',!log.length)+'<span class="grow"></span>'+btn('logclr',T('Очистити журнал','Clear the journal'),'dang',!log.length);
function vLog(){
  if(!log.length)return'<div class="empty"><b>'+T('Журнал порожній','The journal is empty')+'</b>'+T('Збережіть документи в папку або ZIP, і запис з’явиться тут.','Save documents to a folder or a ZIP and a record appears here.')+'</div>';
  return'<div class="grid scr"><table class="lg"><thead><tr><th>'+T('Коли','When')+'</th><th>'+T('Куди','Where')+'</th><th class="n">'+T('Документів','Documents')+'</th><th>'+T('Стан','Status')+'</th><th></th></tr></thead><tbody>'+
    [...log].reverse().map(r=>{const o=logOpen.has(r.id),L=recDocs(r),SHOW=300;
      return'<tr><td class="nw">'+when(r.at)+'</td><td>'+(r.kind==='zip'?'ZIP: ':T('Папка: ','Folder: '))+esc(r.root)+'</td><td class="n"><button type="button" class="lnk" data-lo="'+r.id+'" aria-expanded="'+o+'" aria-label="'+T('Файли збереження, документів: ','Files of the save, documents: ')+L.length+'">'+L.length+(o?' ▴':' ▾')+'</button></td><td class="nw">'+recState(r)+'</td><td class="n">'+(r.undone?'':'<button type="button" data-lu="'+r.id+'"'+(running||r.kind==='dir'&&!r.h?' disabled':'')+'>'+T('Скасувати','Undo')+'</button>')+'</td></tr>'+
        (o?'<tr class="lf"><td colspan="5"><table><thead><tr><th>'+T('Оригінал','Original')+'</th><th>'+T('Збережено як','Saved as')+'</th><th>'+T('Стан','Status')+'</th></tr></thead><tbody>'+r.files.slice(0,SHOW).map(f=>'<tr><td>'+esc(f.doc?f.src:T('Реєстр','Register'))+'</td><td>'+esc((f.dir?f.dir+'/':'')+f.name)+'</td><td class="nw">'+endOf(r,f)+'</td></tr>').join('')+'</tbody></table>'+(r.files.length>SHOW?'<p class="hint">'+T('Показано перші '+SHOW+', повний список — у файлі Excel.','The first '+SHOW+' are shown, the full list is in the Excel file.')+'</p>':'')+'</td></tr>':'');}).join('')+
    '</tbody></table></div><p class="hint">'+T('Останні '+LOGMAX+' збережень. Журнал лежить у цьому браузері й нікуди не надсилається.','The last '+LOGMAX+' saves. The journal stays in this browser and is not sent anywhere.')+'</p>';
}
const logFile=async()=>save(T('журнал_','journal_')+today()+'.xlsx',await xlsx([{name:T('Журнал','Journal'),w:[18,10,26,34,30,42,18],rows:[[T('Коли','When'),T('Спосіб','Method'),T('Куди','Where'),T('Оригінал','Original'),T('Папка','Folder'),T('Збережено як','Saved as'),T('Стан','Status')],...[...log].reverse().flatMap(r=>r.files.map(f=>[new Date(r.at).toLocaleString('sv-SE').slice(0,16),r.kind==='zip'?'ZIP':T('Папка','Folder'),r.root,f.doc?f.src:T('Реєстр','Register'),f.dir,f.name,endOf(r,f)]))]}]));
