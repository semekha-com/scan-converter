/* ================= документи ================= */
let docs=[],parties=[],cur=null,running=false,stopRun=null,inflight=0,note=null,did=0;
const sel=new Set();
const uid=()=>Date.now().toString(36)+(++did).toString(36)+Math.random().toString(36).slice(2,6);
const fields=()=>[...Object.keys(F).filter(k=>set.on.includes(k)).map(k=>({id:k,name:T(F[k].uk,F[k].en),d:F[k].d,req:set.req.includes(k)})),
  ...set.custom.filter(c=>c.name.trim()).map(c=>({id:c.id,name:c.name.trim(),d:c.name.trim()+(c.hint.trim()?'. '+c.hint.trim():''),req:false}))];
async function addDoc(file){
  const d={id:uid(),name:file.name,size:file.size,n:0,at:Date.now()+did/1000,st:'new',v:null,ai:null,runs:{},model:'',lines:null,edited:new Set(),ok:false,out:0,err:'',cost:0,cat:'',rot:0,bas:''};
  await putFile(d.id,{buf:await file.arrayBuffer(),type:file.type||''});
  docs.push(d);await writeDoc(d);return d;
}
/* кількість сторінок рахуємо у фоні: видно пачки й точнішу ціну */
let counting=false;
async function countAll(){
  if(counting)return;counting=true;
  for(let d;(d=docs.find(x=>!x.n&&x.st==='new'&&!x.bad));){
    try{const s=await makeSrc(await fileOf(d));d.n=s.n;freeSrc(s);if(!d.n)throw new Error(T('у файлі немає сторінок','the file has no pages'));}
    catch(e){d.bad=true;if(d.st==='new'){d.st='err';d.err=T('файл не відкрився: ','could not open the file: ')+e.message;}}
    saveDoc(d);soon(d);await tick();
  }
  counting=false;
}
const fileOf=async d=>{const r=await getFile(d.id);return new File([r.buf],d.name,{type:r.type});};

/* ================= контрагенти ================= */
const alias=s=>norm(shortParty(s||''));
function findParty(v){
  if(!v)return null;const c=v.code||'',a=alias(v.party);
  return (c&&parties.find(p=>p.code===c))||(a&&parties.find(p=>p.alias.includes(a)&&(!c||!p.code)))||null;
}
/* довідник поповнюється сам, коли людина підтверджує документ */
function learn(d){
  const v=d.v;if(!v.party&&!v.code)return;let p=findParty(v);const a=alias(v.party);
  if(!p){p={id:uid(),name:v.party||v.code,code:v.code||'',cat:d.cat||'',check:false,alias:a?[a]:[]};parties.push(p);}
  else{if(a&&!p.alias.includes(a))p.alias.push(a);if(!p.code&&v.code)p.code=v.code;if(!p.cat&&d.cat)p.cat=d.cat;}
  saveParty(p);
}
const partyName=d=>{const p=findParty(d.v);return p?p.name:(d.v&&d.v.party)||'';};
const catOf=d=>d.cat||(findParty(d.v)||{}).cat||'';

/* ================= перевірки без ШІ ================= */
const num=v=>{const s=String(v).replace(/[\s\u00a0\u202f']/g,'').replace(',','.');return /^-?\d+(\.\d+)?$/.test(s)?+s:NaN;};
function isDate(v){const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(v);if(!m)return false;const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===m[2]-1&&d.getUTCDate()===+m[3];}
/* контрольні цифри: ЄДРПОУ (8) і РНОКПП (10) */
function codeOk(v){
  const d=[...v].map(Number);
  if(/^\d{8}$/.test(v)){
    const n=+v,w=n>=30000000&&n<=60000000?[7,1,2,3,4,5,6]:[1,2,3,4,5,6,7],s=a=>w.reduce((t,k,i)=>t+(k+a)*d[i],0)%11;
    let c=s(0);if(c===10){c=s(2);if(c===10)c=0;}return c===d[7];
  }
  if(/^\d{10}$/.test(v)){const s=[-1,5,7,9,4,6,10,5,7].reduce((t,k,i)=>t+k*d[i],0);return ((s%11+11)%11)%10===d[9];}
  return /^\d{12}$/.test(v); /* ІПН платника ПДВ: перевіряємо лише довжину */
}
const norm=s=>String(s||'').toLowerCase().replace(/[«»"“”„'’`\s.,]/g,'');

const partyKey=v=>v.code||alias(v.party);
const dupKey=d=>d.v&&d.v.number?[partyKey(d.v),norm(d.v.type),norm(d.v.number),d.v.date].join('|'):'';
function links(){const dup=new Map();for(const d of docs){const k=dupKey(d);if(k&&!dup.has(k))dup.set(k,d);}return{dup,fl:fields()};}
const LN=['name','qty','unit','price','sum'];
function lineIssues(d){
  const o=[],r=d.lines||[],loc=d.model==='local';let all=0,okAll=true;
  if(!r.length)return loc&&d.lines?[{i:-1,t:T('таблиця є, але її рядки не прочитано: додайте їх вручну','there is a table, but its rows were not read: add them by hand')}]:o;
  const gap=[],loose=[],few=!r.some(l=>l.qty||l.price);
  r.forEach((l,i)=>{const q=num(l.qty),p=num(l.price),s=num(l.sum);if(isNaN(s))okAll=false;else all+=s;
    if(few?isNaN(s):[q,p,s].some(isNaN)||!l.name)gap.push(i+1);else if(!few&&Math.abs(q*p-s)>.0101&&Math.abs(q*p-s)<=Math.max(.021,Math.abs(q)*.0051))loose.push(i+1);
    if(![q,p,s].some(isNaN)&&Math.abs(q*p-s)>Math.max(.021,Math.abs(q)*.0051))o.push({i,t:T('рядок '+(i+1)+': кількість × ціна не дорівнює сумі','row '+(i+1)+': quantity × price does not equal the sum')});});
  const n=num(d.v.net),t=num(d.v.total),near=x=>!isNaN(x)&&Math.abs(all-x)<=.011+.005*r.length;
  /* без ШІ: кажемо про все, чого арифметика не підтвердила */
  const rows=a=>T(a.length>1?'рядки ':'рядок ',a.length>1?'rows ':'row ')+a.slice(0,12).join(', ')+(a.length>12?'…':'');
  if(loc&&gap.length)o.push({i:-1,t:rows(gap)+T(': прочитано не все',': not everything was read')});
  if(loc&&loose.length)o.push({i:-1,t:rows(loose)+T(': кількість × ціна сходиться із сумою лише приблизно, звірте',': quantity × price matches the sum only roughly, please compare')});
  if(loc&&isNaN(n)&&isNaN(t))o.push({i:-1,t:T('немає підсумку, з яким можна звірити рядки','there is no total to compare the rows with')});
  if(okAll&&!(isNaN(n)&&isNaN(t))&&!near(n)&&!near(t))o.push({i:-1,t:T('рядки разом дають ','the rows add up to ')+money(all)+T(', а в документі інша сума',', the document says otherwise')});
  return o;
}
function check(d,L=links()){
  const o=[],add=(f,uk,en,stop)=>o.push({f,t:T(uk,en),stop:!!stop}),v=d.v,on=new Set(L.fl.map(f=>f.id));
  for(const f of L.fl){
    const x=v[f.id]||'';
    if(!x){if(f.req)add(f.id,'не знайдено','not found');continue;}
    if(d.ai&&d.ai[f.id]&&!d.ai[f.id].sure&&!d.edited.has(f.id))d.model==='local'?add(f.id,'прочитано непевно, звірте зі сканом','not certain, compare with the scan'):add(f.id,'модель не певна, звірте зі сканом','the model is not sure, compare with the scan');
    if(f.id==='date'){
      if(!isDate(x))add('date','потрібна справжня дата: рік-місяць-день','needs a real date: year-month-day',true);
      else if(x>today())add('date','дата в майбутньому','date is in the future');
      else if(x<'1992')add('date','надто стара дата','date is too old');
    }
    if(f.id==='code'){
      const len=/^(\d{8}|\d{10})$/.test(x);
      if(!codeOk(x))add('code',len?'контрольна цифра не збігається':'має бути 8, 10 або 12 цифр',len?'check digit does not match':'must be 8, 10 or 12 digits');
      else if(set.own&&set.own.split(/\D+/).includes(x))add('code','це код вашої фірми','this is your own company code');
    }
    if(MONEY.includes(f.id)&&isNaN(num(x)))add(f.id,'не схоже на число','does not look like a number');
  }
  if(MONEY.every(k=>on.has(k)&&v[k]&&!isNaN(num(v[k])))&&Math.abs(num(v.net)+num(v.vat)-num(v.total))>.021)add('total','без ПДВ + ПДВ не дорівнює сумі','net + VAT does not equal the total');
  const k=dupKey(d),a=k&&L.dup.get(k);if(a&&a!==d)add('number','такий документ уже є: '+a.name,'same document already in the list: '+a.name);
  if(d.ai&&on.has('party')&&(v.party||v.code)){const p=findParty(v);if(!p)add('party','новий контрагент, звірте','new counterparty, please compare');else if(p.check)add('party','правило: завжди перевіряти','rule: always check');}
  for(const i of lineIssues(d))o.push({f:'lines',t:i.t,stop:false});
  const no=noItem(d);if(no)add('lines','без вашої номенклатури рядків: '+no,'rows without your item: '+no);
  return o;
}
const stOf=(d,L)=>d.st!=='read'?d.st:d.out?'out':d.ok?'done':check(d,L).length?'review':'ready';
const ST={new:['чекає','waiting'],work:['читаю…','reading…'],err:['помилка','error'],review:['перевірте','check'],ready:['готово','ready'],done:['підтверджено','confirmed'],out:['збережено','saved']};
const isReady=s=>s==='ready'||s==='done';
const money=n=>n.toLocaleString(T('uk-UA','en-GB'),{minimumFractionDigits:2,maximumFractionDigits:2});
/* реквізити змінили — підтвердження й позначка «збережено» вже не дійсні */
function touched(d){d.ok=false;d.out=0;saveDoc(d);}
function approve(d){d.ok=true;d.out=0;learn(d);learnItems(d);saveDoc(d);}

/* ================= точність: відповіді моделей проти підтвердженого людиною ================= */
const same=(f,a,b)=>MONEY.includes(f)&&!isNaN(num(a))&&!isNaN(num(b))?Math.abs(num(a)-num(b))<.005:norm(a)===norm(b);
function accuracy(model){
  const by={},r={docs:0,clean:0,usd:0};
  for(const d of docs){const run=d.runs[model];if(!run||!d.v||!d.ok)continue;r.docs++;r.usd+=run.usd||0;let bad=0;
    for(const f of Object.keys(run.v)){
      const a=run.v[f]||'',b=d.v[f]||'';if(!a&&!b)continue;
      const x=by[f]=by[f]||{n:0,ok:0,fix:0,miss:0,extra:0,quiet:0};x.n++;
      if(same(f,a,b))x.ok++;else{bad++;if(!a)x.miss++;else{if(!b)x.extra++;else x.fix++;if(run.sure[f])x.quiet++;}}
    }
    if(!bad)r.clean++;}
  r.by=by;return r;
}

/* ================= назви файлів ================= */
const FORMS=/^(товариство з обмеженою відповідальністю|приватне підприємство|фізична особа[- ]підприємець|публічне акціонерне товариство|приватне акціонерне товариство|акціонерне товариство|тов|пп|фоп|ат|пат|прат|дп|кп|llc|ltd|inc)[\s.,]+(?=\S)/i;
const clean=s=>String(s).replace(/[«»"“”„]/g,'').replace(/[\\/:*?<>|\x00-\x1f\x7f]+/g,'-').replace(/\s+/g,' ').trim();
const shortParty=s=>{const c=clean(s);return c.replace(FORMS,'')||c;};
function fill(t,d){
  const v=d.v||{},dt=isDate(v.date||'')?v.date:'',m={};
  for(const k in F)for(const n of F[k].tok)m[n]=k==='party'?shortParty(partyName(d)):k==='date'?dt:clean(v[k]||'');
  for(const c of set.custom)if(c.name.trim())m[c.name.trim().toLowerCase()]=clean(v[c.id]||'');
  m['рік']=m.year=dt.slice(0,4);m['місяць']=m.month=dt.slice(5,7);m['файл']=m.file=clean(stem(d.name));m['категорія']=m.category=clean(catOf(d));
  let r=t.replace(/\{([^{}]+)\}/g,(x,n)=>m[n.trim().toLowerCase()]??'');
  r=clean(r).replace(/(\s*_\s*)+/g,'_').replace(/^[_\-.\s]+|[_\-.\s]+$/g,'').slice(0,120).replace(/[.\s]+$/,'');
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(r)?'_'+r:r;
}
const extOf=n=>(/\.[^.]+$/.exec(n)||[''])[0].toLowerCase();
const outName=d=>(fill(set.name,d)||clean(stem(d.name)))+(set.txt?'.pdf':extOf(d.name));
const outDir=d=>set.dir.split(/[\\/]/).map(p=>fill(p,d)).filter(Boolean).join('/');
const TOK2={uk:['рік','місяць','файл','категорія'],en:['year','month','file','category']};
const badTokens=t=>[...t.matchAll(/\{([^{}]+)\}/g)].map(m=>m[1].trim().toLowerCase()).filter(n=>![...TOK2.uk,...TOK2.en].includes(n)&&!Object.values(F).some(f=>f.tok.includes(n))&&!set.custom.some(c=>c.name.trim().toLowerCase()===n));
