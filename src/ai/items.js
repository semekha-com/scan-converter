/* ================= номенклатура: ваш список товарів і назви постачальників ================= */
/* items — ваші товари; ties — «ця назва в цього постачальника = цей товар», ключ: код або назва контрагента + назва рядка */
let items=[],ties=new Map(),itemIx=null,iq='';
const ITEMMAX=50000,itemCand=new Map(),inormMem=new Map();
/* однакові на вигляд літери зводимо до кирилиці, цифри й дробову частину бережемо: «1,5» і «15» — різні товари */
const LOOK={a:'а',b:'в',c:'с',e:'е',h:'н',i:'і',k:'к',m:'м',o:'о',p:'р',t:'т',x:'х',y:'у','ї':'і','ґ':'г','ё':'е','×':'х','*':'х'};
function inorm(s){
  s=String(s||'');let r=inormMem.get(s);if(r!==undefined)return r;
  r=(s.normalize('NFKC').toLowerCase().replace(/['’‘`ʼ]/g,'').replace(/(\d)[.,](?=\d)/g,'$1.').replace(/[abcehikmoptxyїґё×*]/g,c=>LOOK[c]).match(/\d+(?:\.\d+)*|\p{L}+|[+%]/gu)||[]).join(' ');
  if(inormMem.size>1e5)inormMem.clear();inormMem.set(s,r);return r;
}
const stems=n=>[...new Set(n.split(' ').filter(Boolean).map(t=>/^\d/.test(t)?t:t.slice(0,5)))];
function itemsChanged(){itemIx=null;itemCand.clear();}
function ixOf(){
  if(itemIx)return itemIx;
  const id=new Map(),name=new Map(),st=new Map(),of=new Map();
  for(const x of items){id.set(x.id,x);const n=inorm(x.name);if(!n)continue;name.set(n,name.has(n)?'':x.id);const s=stems(n);of.set(x,s);for(const t of s){if(!st.has(t))st.set(t,[]);st.get(t).push(x);}}
  const w=t=>Math.log(1+items.length/((st.get(t)||[]).length||1)),sum=new Map();for(const [x,s] of of)sum.set(x,s.reduce((a,t)=>a+w(t),0));
  return itemIx={id,name,st,of,w,sum};
}
/* схожі товари: лише підказка, сама програма їх не ставить. exact=false, коли різняться числа (розмір, вага, кількість) */
function similar(text){
  const n=inorm(text);if(!n)return[];if(itemCand.has(n))return itemCand.get(n);
  const I=ixOf(),q=stems(n),qs=q.reduce((a,t)=>a+I.w(t),0),sc=new Map(),dig=t=>/^\d/.test(t);
  for(const t of q)for(const x of I.st.get(t)||[])sc.set(x,(sc.get(x)||0)+I.w(t));
  const r=[...sc].map(([x,c])=>{const s=I.of.get(x),nums=q.filter(dig).every(t=>s.includes(t))&&s.filter(dig).every(t=>q.includes(t));return{it:x,s:2*c/(qs+I.sum.get(x))*(nums?1:.8),nums};}).filter(x=>x.s>.33).sort((a,b)=>b.s-a.s||coll.compare(a.it.name,b.it.name)).slice(0,6);
  itemCand.set(n,r);return r;
}
/* код надійніший за назву; назви лишаємо, бо на частині документів коду немає */
function tieKeys(v){const p=findParty(v);return[...new Set([v.code,p&&p.code,alias(v.party),...(p?p.alias:[])].filter(Boolean))];}
const tieId=(k,n)=>k+'\n'+n;
/* для кожного рядка: {it, how}. how: set — обрала людина, tie — запам'ятано, name — та сама назва, skip — без відповідника, '' — не відомо */
function itemsOf(d){
  const L=d.lines||[];if(!L.length||!items.length&&!ties.size)return L.map(()=>({it:null,how:''}));
  const I=ixOf(),keys=tieKeys(d.v||{}),good=x=>x==='-'||I.id.has(x)?x:'',own=new Map();
  for(const l of L)if(good(l.item))own.set(inorm(l.name),l.item);
  return L.map(l=>{
    const n=inorm(l.name);let how='set',x=good(l.item)||(n&&own.get(n))||'';
    if(!x&&n){how='tie';for(const k of keys){const t=ties.get(tieId(k,n));if(t&&(x=good(t.item)))break;}}
    if(!x&&n){how='name';x=I.name.get(n)||'';}
    return{it:I.id.get(x)||null,how:x==='-'?'skip':x?how:''};
  });
}
const noItem=d=>items.length&&basKind(d)!=='-'?itemsOf(d).filter((m,i)=>!m.how&&d.lines[i].name).length:0;
const putAll=(store,list)=>{if(db&&list.length)tx(store,'readwrite',s=>{list.forEach(x=>s.put(x));}).catch(storeFail);};
const delAll=(store,ids)=>{if(db&&ids.length)tx(store,'readwrite',s=>{ids.forEach(x=>s.delete(x));}).catch(storeFail);};
/* запам'ятовуємо вибір лише разом із підтвердженням документа */
function learnItems(d){
  const k=tieKeys(d.v)[0],o=[];if(!k)return;
  for(const l of d.lines||[]){const n=inorm(l.name);if(!l.item||!n||l.item!=='-'&&!ixOf().id.has(l.item))continue;const t={id:tieId(k,n),key:k,t:l.name,pn:partyName(d),item:l.item};ties.set(t.id,t);o.push(t);}
  putAll('ties',o);
}
function dropItems(list){
  const ids=new Set(list.map(x=>x.id)),t=[...ties.values()].filter(x=>ids.has(x.item));
  items=items.filter(x=>!ids.has(x.id));t.forEach(x=>ties.delete(x.id));itemsChanged();delAll('items',[...ids]);delAll('ties',t.map(x=>x.id));
}
/* той самий код — той самий товар; без коду порівнюємо назву */
function mergeItems(list){
  const code=new Map(),name=new Map(),ch=new Set(),ids=new Map();let add=0,upd=0,over=0;
  for(const x of items){if(x.code)code.set(x.code,x);const n=inorm(x.name);if(!name.has(n))name.set(n,x);}
  for(const r of list){
    const nm=String(r.name||'').replace(/\s+/g,' ').trim().slice(0,300),c=String(r.code||'').trim().slice(0,50),u=String(r.unit||'').trim().slice(0,30),n=inorm(nm);if(!n)continue;
    const same=name.get(n);let x=c?code.get(c)||(same&&!same.code?same:null):same;
    if(!x){if(items.length>=ITEMMAX){over++;continue;}x={id:uid(),name:nm,code:c,unit:u};items.push(x);add++;ch.add(x);}
    else if(x.name!==nm||c&&x.code!==c||u&&x.unit!==u){Object.assign(x,{name:nm,code:c||x.code,unit:u||x.unit});if(!ch.has(x))upd++;ch.add(x);}
    if(x.code)code.set(x.code,x);if(!name.has(n))name.set(n,x);if(r.id)ids.set(r.id,x.id);
  }
  itemsChanged();putAll('items',[...ch]);return{add,upd,over,ids};
}

/* ---- список із файлу: Excel (.xlsx), CSV або текст із BAS ---- */
async function xlsxRows(f){
  await lib('jszip');const z=await JSZip.loadAsync(await f.arrayBuffer()),xml=async p=>{const e=z.file(p.replace(/^\//,''));return e?new DOMParser().parseFromString(await e.async('string'),'application/xml'):null;},all=(n,t)=>n?[...n.getElementsByTagNameNS('*',t)]:[];
  const wb=await xml('xl/workbook.xml'),sh=all(wb,'sheet')[0];if(!sh)throw new Error(T('у файлі немає аркуша','the file has no sheet'));
  const rid=[...sh.attributes].find(a=>a.localName==='id'&&a.name!=='id'),rel=all(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(r=>rid&&r.getAttribute('Id')===rid.value),to=rel?rel.getAttribute('Target'):'worksheets/sheet1.xml';
  const text=n=>all(n,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join(''),ss=all(await xml('xl/sharedStrings.xml'),'si').map(text);
  return all(await xml(to.startsWith('/')?to:'xl/'+to),'row').map(r=>{const o=[];let at=0;
    for(const c of all(r,'c')){const m=/^[A-Z]+/.exec(c.getAttribute('r')||'');if(m)at=[...m[0]].reduce((s,x)=>s*26+x.charCodeAt(0)-64,0)-1;const t=c.getAttribute('t'),v=all(c,'v')[0];if(at<200)o[at]=t==='s'?ss[+(v&&v.textContent)]||'':t==='inlineStr'?text(c):v?v.textContent:'';at++;}
    return Array.from(o,x=>x||'');});
}
function csvRows(buf){
  const b=new Uint8Array(buf);let s;
  if(b[0]===255&&b[1]===254)s=new TextDecoder('utf-16le').decode(b);else try{s=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch(e){s=new TextDecoder('windows-1251').decode(b);}
  s=s.replace(/^\ufeff/,'');const head=s.split('\n').slice(0,20).join('\n'),n=c=>head.split(c).length,sep=['\t',';',','].sort((x,y)=>n(y)-n(x))[0],rows=[];let row=[],v='',q=false;
  for(let i=0;i<s.length;i++){const c=s[i];
    if(q){if(c==='"'){if(s[i+1]==='"'){v+='"';i++;}else q=false;}else v+=c;}
    else if(c==='"'&&!v)q=true;else if(c===sep){row.push(v);v='';}else if(c==='\n'){row.push(v.replace(/\r$/,''));rows.push(row);row=[];v='';}else v+=c;}
  if(v||row.length){row.push(v.replace(/\r$/,''));rows.push(row);}
  return rows;
}
const HEAD={name:/^((робоче|рабочее|повне|полное)\s+)?(найменування|наименование|назва|название|номенклатура|товар|name|item)(\s|,|\(|$)/i,code:/^(код|code)(\s|,|\(|$)/i,unit:/^((базова|базовая)\s+)?(од\.|одиниця|единица|ед\.|unit)/i};
function tableItems(rows){
  rows=rows.map(r=>r.map(x=>String(x).trim()));
  for(let i=0;i<Math.min(rows.length,30);i++){const at=k=>rows[i].findIndex(x=>HEAD[k].test(x)),n=at('name');if(n<0)continue;const c=at('code'),u=at('unit');
    if(rows[i].filter(Boolean).length<2&&rows.some((r,j)=>j>i&&r.filter(Boolean).length>1))continue; /* заголовок звіту, а не таблиці */
    return rows.slice(i+1).map(r=>({name:r[n]||'',code:c<0?'':r[c]||'',unit:u<0?'':r[u]||''})).filter(x=>x.name);}
  if(rows.every(r=>r.filter(Boolean).length<2))return rows.map(r=>({name:r.find(Boolean)||'',code:'',unit:''})).filter(x=>x.name);
  throw new Error(T('не знайдено колонку з назвою товару. Назвіть колонки: «Найменування», «Код», «Одиниця».','no column with the item name. Name the columns “Name”, “Code”, “Unit”.'));
}
async function importItems(f){
  if(f.size>4e7)throw new Error(T('файл завеликий','the file is too large'));
  if(/\.xls$/i.test(f.name))throw new Error(T('старий формат .xls. Збережіть список як .xlsx або .csv.','the old .xls format. Save the list as .xlsx or .csv.'));
  let rows;if(/\.xlsx$/i.test(f.name)){try{rows=await xlsxRows(f);}catch(e){throw new Error(T('файл Excel не читається: ','cannot read the Excel file: ')+e.message);}}else rows=csvRows(await f.arrayBuffer());
  const l=tableItems(rows);if(!l.length)throw new Error(T('у файлі немає товарів','the file has no items'));
  const r=mergeItems(l);note={bad:!!r.over,t:T('Номенклатура: додано ','Items: added ')+r.add+T(', оновлено ',', updated ')+r.upd+'.'+(r.over?T(' Не вмістилося: ',' Did not fit: ')+r.over+'.':'')};draw();
}

/* ---- розділ «Номенклатура» ---- */
const tbItems=()=>'<input type="text" id="iq" value="'+esc(iq)+'" placeholder="'+T('Пошук: назва, код, назва постачальника','Search: name, code, supplier’s name')+'" aria-label="'+T('Пошук','Search')+'">'+btn('iadd',T('Додати товар','Add an item'))+btn('iimp',T('Завантажити список','Load a list'),items.length?'':'pri',false,'.xlsx, .csv, .txt')+'<span class="grow"></span>'+(items.length?btn('iclr',T('Очистити','Clear'),'dang'):'');
const vItems=()=>'<div id="it"></div>'+(setTimeout(drawItems,0),'');
function drawItems(){
  const e=$('it');if(!e)return;const by=new Map(),q=iq.trim().toLowerCase().split(/\s+/).filter(Boolean),P=200;
  for(const t of ties.values()){if(!by.has(t.item))by.set(t.item,[]);by.get(t.item).push(t);}
  const hay=x=>[x.name,x.code,...(by.get(x.id)||[]).map(t=>t.t+' '+t.pn)].join(' ').toLowerCase(),hit=q.length?items.filter(x=>(h=>q.every(w=>h.includes(w)))(hay(x))):items.slice(),list=hit.sort((a,b)=>coll.compare(a.name,b.name)).slice(0,P),skip=by.get('-')||[];
  const inp=(x,k,l,w)=>'<input type="text" data-i="'+x.id+'" data-ik="'+k+'" value="'+esc(x[k])+'" maxlength="'+w+'" aria-label="'+l+': '+esc(x.name)+'" autocomplete="off" spellcheck="false">';
  const tie=t=>'<li><span>'+esc(t.t)+' <span class="mute">'+esc(t.pn||t.key)+'</span></span><button type="button" data-tdel="'+esc(t.id)+'" aria-label="'+T('Забути назву: ','Forget the name: ')+esc(t.t)+'">×</button></li>';
  e.innerHTML=(list.length?'<div class="grid scr"><table class="pt its"><thead><tr><th class="wd">'+T('Ваша назва','Your name')+'</th><th>'+T('Код','Code')+'</th><th>'+T('Од.','Unit')+'</th><th class="wd">'+T('Назви в постачальників','Suppliers’ names')+'</th><th></th></tr></thead><tbody>'+
    list.map(x=>'<tr><td>'+inp(x,'name',T('Назва','Name'),300)+'</td><td>'+inp(x,'code',T('Код','Code'),50)+'</td><td>'+inp(x,'unit',T('Одиниця','Unit'),30)+'</td><td><ul class="tl">'+(by.get(x.id)||[]).map(tie).join('')+'</ul></td><td><button type="button" data-idel="'+x.id+'" aria-label="'+T('Прибрати: ','Remove: ')+esc(x.name)+'">×</button></td></tr>').join('')+'</tbody></table></div><p class="hint">'+T('Товарів: ','Items: ')+items.length+(hit.length>P?T('. Показано перші '+P+' із '+hit.length+', решту знайдіть пошуком','. The first '+P+' of '+hit.length+' are shown, search for the rest'):'')+'.</p>':
    '<div class="empty"><b>'+(q.length?T('Нічого не знайдено','Nothing found'):T('Номенклатури ще немає','No items yet'))+'</b>'+(q.length?'':T('Завантажте список товарів із BAS: Excel (.xlsx), CSV або текст із колонками «Найменування», «Код», «Одиниця». Далі в рядках документа обираєте свій товар один раз, і програма пам’ятає його для цього постачальника.','Load the list of items from BAS: Excel (.xlsx), CSV or text with the columns “Name”, “Code”, “Unit”. Then choose your item in a document row once, and the app remembers it for that supplier.'))+'</div>')+
    (skip.length&&!q.length?'<div class="card skp"><h2>'+T('Без відповідника','No matching item')+'</h2><ul class="tl">'+skip.slice(0,P).map(tie).join('')+'</ul></div>':'');
}

/* ---- вибір у рядках документа ---- */
const HOW={set:()=>T('обрано','chosen'),tie:()=>T('запам’ятано','remembered'),name:()=>T('та сама назва','same name'),skip:()=>'','':()=>''};
const hasItems=()=>items.length>0||ties.size>0;
function itemCell(d,i,m){
  const l=d.lines[i],s=similar(l.name),best=!m.how&&s[0]&&s[0].nums&&s[0].s>=.5?s[0].it:null,seen=new Set(),o=x=>{if(seen.has(x.id))return'';seen.add(x.id);return opt('i:'+x.id,x.name+(x.code?' · '+x.code:''),m.it===x?'i:'+x.id:'');},u=m.it&&m.it.unit&&l.unit&&inorm(m.it.unit)!==inorm(l.unit);
  return'<select data-li="'+i+'" aria-label="'+T('Ваша номенклатура, рядок ','Your item, row ')+(i+1)+'"'+(m.how?'':' class="no"')+'>'+opt('',T('Оберіть…','Choose…'),m.how?'-':'')+(m.it?o(m.it):'')+(s.length?'<optgroup label="'+T('Схожі','Similar')+'">'+s.map(x=>o(x.it)).join('')+'</optgroup>':'')+opt('?',T('Знайти в списку…','Find in the list…'))+opt('+',T('Додати як новий товар','Add as a new item'))+opt('-',T('Без відповідника','No matching item'),m.how==='skip'?'-':'')+'</select>'+
    (best?'<button type="button" class="yes" data-ly="'+i+'" data-id="'+best.id+'">✓ '+esc(best.name)+'</button>':'')+(HOW[m.how]()||u?'<small>'+HOW[m.how]()+(u?' · <span class="iss">'+T('одиниця інша: ','another unit: ')+esc(l.unit)+' → '+esc(m.it.unit)+'</span>':'')+'</small>':'');
}
function drawItemCells(force){
  const d=cur,c=$('lines')&&$('lines').querySelectorAll('[data-ic]');if(!d||!c||!c.length)return;const M=itemsOf(d);
  c.forEach(e=>{const i=+e.dataset.ic;if(M[i]&&(force||!e.contains(document.activeElement)))e.innerHTML=itemCell(d,i,M[i]);});
}
function setItem(i,v){
  const d=cur,n=inorm(d.lines[i].name);
  /* однакові назви в одному документі — один товар */
  d.lines.forEach((l,j)=>{if(j===i||n&&inorm(l.name)===n){if(v)l.item=v;else delete l.item;}});
  touched(d);drawItemCells(true);drawInfo();const s=$('lines').querySelector('[data-li="'+i+'"]');if(s)s.focus();
}
async function findItem(i){
  const d=cur,l=d.lines[i],p=box('<h2 id="askT">'+T('Знайти товар','Find an item')+'</h2><p class="mute">'+esc(l.name)+'</p><label class="fl">'+T('Назва або код','Name or code')+'<input type="text" id="fi" autocomplete="off" spellcheck="false"></label><select id="fl" size="8" aria-label="'+T('Знайдені товари','Items found')+'"></select><p class="hint" id="fh"></p>',T('Обрати','Choose'));
  const f=$('fi'),s=$('fl'),y=$('askY'),show=()=>{const q=f.value.toLowerCase().split(/\s+/).filter(Boolean),r=q.length?items.filter(x=>(h=>q.every(w=>h.includes(w)))((x.name+' '+x.code).toLowerCase())):similar(l.name).map(x=>x.it),a=r.slice(0,100);
    s.innerHTML=a.map(x=>opt(x.id,x.name+(x.code?' · '+x.code:''))).join('');if(a.length)s.selectedIndex=0;y.disabled=!a.length;$('fh').textContent=r.length>a.length?T('Показано 100 із ','Showing 100 of ')+r.length:q.length&&!r.length?T('Нічого не знайдено','Nothing found'):'';};
  f.oninput=show;s.ondblclick=()=>y.click();for(const e of [f,s])e.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();if(!y.disabled)y.click();}else if(e===f&&ev.key==='ArrowDown'){ev.preventDefault();s.focus();}};
  show();f.focus();const ok=await p,id=s.value;if(cur!==d||d.lines[i]!==l)return;if(ok&&id)setItem(i,id);else{drawItemCells(true);const b=$('lines').querySelector('[data-li="'+i+'"]');if(b)b.focus();}
}
function pickItem(i,v){
  const l=cur.lines[i];
  if(v==='?')return findItem(i);
  if(v==='+'){if(!inorm(l.name)){drawItemCells(true);return;}const x={id:uid(),name:l.name.slice(0,300),code:'',unit:(l.unit||'').slice(0,30)};items.push(x);itemsChanged();putAll('items',[x]);v=x.id;}
  setItem(i,v.replace(/^i:/,''));
}
