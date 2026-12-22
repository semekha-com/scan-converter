/* ================= додавання й збереження ================= */
async function addFiles(fl){
  let bad=0,n=0;const added=[];
  const ok=[...fl].filter(f=>{if(f.name.startsWith('.'))return false;if(!kindOf(f.name)){bad++;return false;}return true;}).sort((a,b)=>coll.compare(a.webkitRelativePath||a.name,b.webkitRelativePath||b.name));
  if(curView!=='docs')view('docs');
  for(const f of ok){try{added.push(await addDoc(f));}catch(e){bad++;}if(++n%20===0){draw();await tick();}}
  note=bad?{t:T('Пропущено '+pl(bad,'файл','файли','файлів')+': інший тип або файл не читається.','Skipped '+enPl(bad,'file')+': another type or unreadable.')}:null;
  if(added.length){flt={...FLT0};if(db&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}
  draw();countAll();
}
const picked=()=>docs.filter(d=>sel.has(d.id));
/* що зберігаємо: вибране, а без вибору — усе готове */
function outDocs(L=links()){const p=picked();return p.length?p.filter(d=>['ready','done','out'].includes(stOf(d,L))):docs.filter(d=>isReady(stOf(d,L)));}
/* кінцеві шляхи без збігів назв */
function plan(list){const used=new Set();return list.map(d=>{const dir=outDir(d),n=outName(d),x=extOf(n),b=n.slice(0,n.length-x.length);let c=n,i=2;while(used.has((dir+'/'+c).toLowerCase()))c=b+'_'+i+++x;used.add((dir+'/'+c).toLowerCase());return{d,dir,name:c};});}
const cellV=(f,v)=>MONEY.includes(f)&&v&&!isNaN(num(v))?num(v):v||'';
const LNAME=()=>({name:T('Назва','Item'),qty:T('Кількість','Quantity'),unit:T('Од.','Unit'),price:T('Ціна','Price'),sum:T('Сума','Amount')});
function tableOf(list,pl0){
  const L=links(),by=new Map(pl0.map(p=>[p.d,p])),fl=fields();
  const head=[T('Оригінал','Original'),T('Нова назва','New name'),T('Папка','Folder'),...fl.map(f=>f.name),T('Категорія','Category'),T('Стан','Status'),T('Зауваження','Notes')];
  return[head,...list.map(d=>{const s=stOf(d,L),p=by.get(d);
    return[d.name,p?p.name:'',p?p.dir:'',...fl.map(f=>cellV(f.id,d.v&&d.v[f.id])),d.v?catOf(d):'',T(...ST[s]),d.err||(s==='review'?issueText(d,L):'')];})];
}
function register(list,pl0){
  const fl=fields(),sheets=[{name:T('Реєстр','Register'),rows:tableOf(list,pl0),w:[30,42,26,...fl.map(()=>18),18,14,50]}],n=LNAME();
  const own=items.length>0,rows=list.flatMap(d=>{const M=itemsOf(d);return(d.lines||[]).map((l,i)=>[d.v.type||'',d.v.number||'',d.v.date||'',partyName(d),i+1,l.name,...['qty'].map(k=>isNaN(num(l[k]))?l[k]:num(l[k])),l.unit,...['price','sum'].map(k=>isNaN(num(l[k]))?l[k]:num(l[k])),...(own?[M[i].it?M[i].it.name:'',M[i].it?M[i].it.code:'']:[])]);});
  if(rows.length)sheets.push({name:T('Рядки','Rows'),rows:[[T('Тип','Type'),T('Номер','Number'),T('Дата','Date'),T('Контрагент','Counterparty'),'№',...LN.map(k=>n[k]),...(own?[T('Ваша номенклатура','Your item'),T('Код номенклатури','Item code')]:[])],...rows],w:[16,14,12,30,6,46,12,8,14,14,46,18]});
  return xlsx(sheets);
}
/* CSV для Excel: крапка з комою, UTF-8 з позначкою; текст, схожий на формулу, знешкоджуємо */
const csvCell=v=>{if(typeof v==='number')return T(String(v).replace('.',','),String(v));let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[";\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
const csv=rows=>new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
function json(list,pl0){const by=new Map(pl0.map(p=>[p.d,p])),L=links();
  return new Blob([JSON.stringify(list.filter(d=>d.v).map(d=>{const p=by.get(d),o={source:d.name,file:p?(p.dir?p.dir+'/':'')+p.name:null,status:stOf(d,L)};
    for(const f of L.fl){const v=d.v[f.id]||'';o[F[f.id]?f.id:f.name]=v===''?null:MONEY.includes(f.id)&&!isNaN(num(v))?num(v):v;}
    o.party_name=partyName(d)||null;o.category=catOf(d)||null;if(d.lines){const M=itemsOf(d);o.lines=d.lines.map((l,i)=>({...Object.fromEntries(LN.map(k=>[k,l[k]||''])),...(M[i].it?{own_name:M[i].it.name,own_code:M[i].it.code||null}:{})}));}return o;}),null,2)],{type:'application/json'});}
async function exportData(kind){
  const p=picked(),list=p.length?p:shownDocs(),L=links(),pl0=plan(list.filter(d=>d.v&&stOf(d,L)!=='review')),n=T('реєстр_','register_')+today();
  if(kind==='xlsx')await save(n+'.xlsx',await register(list,pl0));
  else if(kind==='csv')await save(n+'.csv',csv(tableOf(list,pl0)));
  else await save(n+'.json',json(list,pl0));
}
function saved(list,r){
  const t=Date.now();list.forEach(d=>{d.out=t;saveDoc(d);});sel.clear();const L=links(),rest=docs.filter(d=>!['out'].includes(stOf(d,L))).length;
  note={bad:!!(r&&r.stop),t:(r&&r.stop?T('Зупинено. ','Stopped. '):'')+T('Збережено '+pl(list.length,'документ','документи','документів')+' і реєстр.','Saved '+enPl(list.length,'document')+' and the register.')+outNote(r)+(rest?T(' Ще не збережено: '+rest+'.',' Not saved yet: '+rest+'.'):'')};draw();
}
const nothing=r=>{note={bad:true,t:T('Зупинено, нічого не збережено.','Stopped, nothing was saved.')};draw();if(r.err)throw r.err;};
const regName=()=>T('реєстр_','register_')+today()+'.xlsx';
async function saveZip(){
  await lib('jszip');const list=outDocs(),p=plan(list),z=new JSZip();
  const r=await eachOut(p,(x,buf)=>{z.file((x.dir?x.dir+'/':'')+x.name,buf);});if(r&&r.stop)return nothing(r);
  z.file(regName(),await register(list,p));
  await save(T('документи_','documents_')+today()+'.zip',await z.generateAsync({type:'blob',compression:'STORE'}));saved(list,r);
}
async function saveDir(){
  const list=outDocs();let root;try{root=await window.showDirectoryPicker({mode:'readwrite',id:'scans-ai'});}catch(e){if(e.name!=='AbortError')throw e;return;}
  const p=plan(list),done=[];
  /* наявних файлів не перезаписуємо */
  const put=async(h,name,data)=>{const x=extOf(name),b=name.slice(0,name.length-x.length);let c=name;
    for(let i=2;;i++){let has=true;try{await h.getFileHandle(c);}catch(e){if(e.name==='NotFoundError')has=false;else if(e.name!=='TypeMismatchError')throw e;}if(!has)break;c=b+'_'+i+x;}
    const w=await (await h.getFileHandle(c,{create:true})).createWritable();await w.write(data);await w.close();const n=data.size??data.byteLength;if((await (await h.getFileHandle(c)).getFile()).size!==n)throw new Error(T('файл «'+c+'» записано не повністю','the file “'+c+'” was not written completely'));return c;};
  let r;
  try{r=await eachOut(p,async(x,buf)=>{let h=root;for(const s of x.dir.split('/').filter(Boolean))h=await h.getDirectoryHandle(s,{create:true});x.name=await put(h,x.name,buf);done.push(x);});}
  catch(e){r={stop:true,err:e,kept:0,bad:0};}
  /* зупинка чи збій посередині: уже записане потрапляє в реєстр і вважається збереженим */
  if(!done.length)return nothing(r);
  await put(root,regName(),await register(done.map(x=>x.d),done));saved(done.map(x=>x.d),r);if(r&&r.err)throw new Error(r.err.message+T('. Записано до збою: ','. Written before the failure: ')+done.length);
}
/* налаштування й довідник одним файлом, без ключа й документів */
const setup=()=>save('scan-converter-ai_'+today()+'.json',new Blob([JSON.stringify({app:'scan-converter-ai',v:1,settings:set,parties,items,ties:[...ties.values()]},null,2)],{type:'application/json'}));
async function loadSetup(f){
  let j;try{j=JSON.parse(await f.text());}catch(e){j=null;}
  if(!j||j.app!=='scan-converter-ai')throw new Error(T('це не файл налаштувань кабінету','this is not a cabinet settings file'));
  const st=set.store;set=mergeSet(j.settings);set.store=st;saveSet();let n=0;
  for(const x of Array.isArray(j.parties)?j.parties:[]){
    if(!x||typeof x.name!=='string'||!x.name.trim())continue;const c=/^\d{8,12}$/.test(x.code)?x.code:'';
    const p=findParty({code:c,party:x.name})||{id:uid(),alias:[]};if(!parties.includes(p))parties.push(p);
    Object.assign(p,{name:x.name.slice(0,200),code:c,cat:String(x.cat||'').slice(0,100),check:!!x.check});
    p.alias=[...new Set([...p.alias,alias(x.name),...(Array.isArray(x.alias)?x.alias.filter(a=>typeof a==='string').slice(0,50):[])])].filter(Boolean);saveParty(p);n++;}
  const r=mergeItems((Array.isArray(j.items)?j.items:[]).filter(x=>x&&typeof x==='object')),o=[];
  for(const t of (Array.isArray(j.ties)?j.ties:[]).slice(0,2e5)){if(!t||typeof t.key!=='string'||typeof t.t!=='string')continue;const it=t.item==='-'?'-':r.ids.get(t.item),q=inorm(t.t);if(!it||!q||!t.key)continue;const y={id:tieId(t.key.slice(0,200),q),key:t.key.slice(0,200),t:t.t.slice(0,300),pn:String(t.pn||'').slice(0,200),item:it};ties.set(y.id,y);o.push(y);}
  putAll('ties',o);
  note={t:T('Налаштування завантажено, контрагентів: ','Settings loaded, counterparties: ')+n+(items.length?T(', товарів: ',', items: ')+items.length:'')+'.'};
}
