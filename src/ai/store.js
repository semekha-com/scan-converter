/* ================= сховище: IndexedDB цього браузера ================= */
/* docs — реквізити й стан, files — вміст файлу та сторінки для моделі, parties — контрагенти, items і ties — номенклатура, log — журнал збережень */
let db=null,storeErr='';
const mem=new Map(); /* коли зберігання вимкнено або браузер його не дозволяє */
const META=['id','name','size','n','at','st','v','ai','runs','model','lines','edited','ok','out','err','cost','cat','rot','bas'];
function openDb(){return new Promise((ok,no)=>{
  const r=indexedDB.open('sc_ai',3);
  r.onupgradeneeded=()=>{const d=r.result;for(const n of ['docs','files','parties','items','ties','log'])if(!d.objectStoreNames.contains(n))d.createObjectStore(n,n==='files'?undefined:{keyPath:'id'});};
  let late=false;r.onblocked=()=>{late=true;no(new Error(T('кабінет відкрито в іншій вкладці, закрийте її','the cabinet is open in another tab, close it')));};
  r.onsuccess=()=>{const d=r.result;if(late){d.close();return;}d.onversionchange=()=>d.close();ok(d);};r.onerror=()=>no(r.error);
});}
function tx(store,mode,fn){return new Promise((ok,no)=>{
  let q;const t=db.transaction(store,mode);t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error||new Error('storage'));
  q=fn(t.objectStore(store));
});}
function storeFail(e){storeErr=T('Браузер не зміг зберегти роботу: ','The browser could not save your work: ')+(e&&e.name==='QuotaExceededError'?T('бракує місця. Збережіть документи й видаліть зайві.','not enough space. Save the documents and delete the ones you do not need.'):(e&&e.message)||e);note={bad:true,t:storeErr};drawNote();}
const metaOf=d=>{const o={};for(const k of META)o[k]=k==='edited'?[...d.edited]:k==='st'&&d.st==='work'?(d.v?'read':'new'):d[k];return o;};
const dirty=new Map();
function saveDoc(d){if(!db)return;clearTimeout(dirty.get(d));dirty.set(d,setTimeout(()=>writeDoc(d),300));}
function writeDoc(d){clearTimeout(dirty.get(d));dirty.delete(d);if(!db||!docs.includes(d))return Promise.resolve();return tx('docs','readwrite',s=>s.put(metaOf(d))).catch(storeFail);}
function flush(){for(const d of [...dirty.keys()])writeDoc(d);}
async function putFile(id,rec){if(db){try{await tx('files','readwrite',s=>s.put(rec,id));mem.delete(id);return;}catch(e){storeFail(e);}}mem.set(id,rec);}
async function getFile(id){const r=mem.get(id)||(db&&await tx('files','readonly',s=>s.get(id)));if(!r)throw new Error(T('вміст файлу не знайдено, додайте його ще раз','file content is missing, add it again'));return r;}
async function dropDocs(list){
  const ids=new Set(list.map(d=>d.id));docs=docs.filter(d=>!ids.has(d.id));
  for(const d of list){clearTimeout(dirty.get(d));dirty.delete(d);mem.delete(d.id);sel.delete(d.id);}
  if(cur&&ids.has(cur.id))cur=null;
  if(db)try{await tx('docs','readwrite',s=>{ids.forEach(i=>s.delete(i));});await tx('files','readwrite',s=>{ids.forEach(i=>s.delete(i));});}catch(e){storeFail(e);}
}
function saveParty(p){if(db)tx('parties','readwrite',s=>s.put(p)).catch(storeFail);}
function dropParty(p){parties=parties.filter(x=>x!==p);if(db)tx('parties','readwrite',s=>s.delete(p.id)).catch(storeFail);}
async function loadAll(){
  if(!set.store)return;
  try{
    db=await openDb();
    const get=n=>tx(n,'readonly',s=>s.getAll());
    parties=(await get('parties'))||[];items=(await get('items'))||[];ties=new Map(((await get('ties'))||[]).map(t=>[t.id,t]));itemsChanged();log=((await get('log'))||[]).sort((a,b)=>a.at-b.at);
    docs=((await get('docs'))||[]).map(d=>({...d,edited:new Set(d.edited||[]),runs:d.runs||{}})).sort((a,b)=>a.at-b.at);
    /* вміст без картки (вкладку закрили посеред роботи) не лишаємо; найновіші може саме додавати інша вкладка */
    const ids=new Set(docs.map(d=>d.id)),lost=((await tx('files','readonly',s=>s.getAllKeys()))||[]).filter(i=>!ids.has(i)&&!(parseInt(String(i).slice(0,8),36)>Date.now()-36e5));
    if(lost.length)await tx('files','readwrite',s=>{lost.forEach(i=>s.delete(i));});
    if(set.days>0){const old=docs.filter(d=>d.out&&Date.now()-d.out>set.days*864e5);if(old.length)await dropDocs(old);}
  }catch(e){db=null;storeErr=T('Браузер не дозволяє зберігати роботу. Документи зникнуть, коли закриєте вкладку.','The browser does not allow saving work. Documents are gone when you close the tab.');note={t:storeErr};}
}
/* вимкнути — перенести все в пам'ять вкладки й стерти з диска; увімкнути — навпаки */
async function setStore(on){
  if(on){
    set.store=true;db=await openDb();
    for(const d of docs){await writeDoc(d);if(mem.has(d.id))await putFile(d.id,mem.get(d.id));}
    parties.forEach(saveParty);putAll('items',items);putAll('ties',[...ties.values()]);for(const r of log.slice())await saveLog(r);
  }else{
    for(const d of docs)if(!mem.has(d.id))mem.set(d.id,await getFile(d.id));
    for(const n of ['docs','files','parties','items','ties','log'])await tx(n,'readwrite',s=>s.clear());
    db.close();db=null;set.store=false;
  }
  saveSet();
}
