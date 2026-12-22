/* ================= модель ================= */
const API='https://api.anthropic.com/v1/';
/* ціни в доларах за 1 млн токенів: platform.claude.com/docs/en/about-claude/pricing, 21.12.2026 */
const MODELS={
  'claude-opus-5-6':{name:'Claude Opus 5.6',i:4,o:20},
  'claude-sonnet-5-6':{name:'Claude Sonnet 5.6',i:2,o:10},
  'claude-haiku-5-5':{name:'Claude Haiku 5.5',i:.1,o:.5},
  /* без ШІ: розпізнавання й правила в самому браузері */
  local:{get name(){return T('Без ШІ, на цьому комп’ютері','Without AI, on this computer');},i:0,o:0,local:true}
};
const DPI=150,EDGE=2576,VTOK=4784; /* межі, у яких модель не зменшує зображення сама */
const vtok=(w,h)=>Math.ceil(w/28)*Math.ceil(h/28);
const isLocal=(m=set.model)=>!!MODELS[m].local;
const costOf=(m,i,o)=>(i*MODELS[m].i+o*MODELS[m].o)/1e6;
const usd=v=>'$'+(v>0&&v<.01?v.toFixed(4):v.toFixed(2));

/* ================= поля й налаштування ================= */
const F={
  type:{uk:'Тип документа',en:'Document type',tok:['тип','type'],d:'Document type.'},
  number:{uk:'Номер',en:'Number',tok:['номер','number'],d:'Document number exactly as printed, without the № sign.'},
  date:{uk:'Дата',en:'Date',tok:['дата','date'],d:'Date of the document itself (not payment, delivery or stamp dates), as YYYY-MM-DD.'},
  party:{uk:'Контрагент',en:'Counterparty',tok:['контрагент','party'],d:'Name of the counterparty as printed.'},
  code:{uk:'ЄДРПОУ / ІПН контрагента',en:'Counterparty tax code',tok:['код','code'],d:'Registration code of the counterparty (ЄДРПОУ, 8 digits) or, for a private entrepreneur, the personal tax number (РНОКПП, 10 digits). Digits only.'},
  net:{uk:'Сума без ПДВ',en:'Net amount',tok:['безпдв','net'],d:'Document total without VAT, a plain number with a decimal point and no separators.'},
  vat:{uk:'ПДВ',en:'VAT',tok:['пдв','vat'],d:'VAT total, a plain number with a decimal point. Null if the document does not state VAT.'},
  contract:{uk:'Договір',en:'Contract',tok:['договір','contract'],d:'Number of the contract the document refers to, exactly as printed, without the № sign.'},
  currency:{uk:'Валюта',en:'Currency',tok:['валюта','currency'],d:'Currency of the totals as a three-letter ISO code, for example UAH.'},
  total:{uk:'Сума разом',en:'Total',tok:['сума','total'],d:'Grand total to pay including VAT, a plain number with a decimal point and no separators.'}
};
const MONEY=['net','vat','total'];
const TYPES={uk:'Рахунок, Акт, Видаткова накладна, Податкова накладна, ТТН, Договір, Додаткова угода, Довіреність, Чек, Інше',en:'Invoice, Act, Delivery note, Tax invoice, Waybill, Contract, Amendment, Power of attorney, Receipt, Other'};
const NAME={uk:'{контрагент}_{тип}_{номер}_{дата}',en:'{party}_{type}_{number}_{date}'},DIR={uk:'{контрагент}/{рік}',en:'{party}/{year}'};
const defs=()=>({model:'claude-opus-5-6',effort:'medium',pages:'ends',deskew:true,own:'',types:TYPES[lang],on:Object.keys(F).filter(k=>!['contract','currency'].includes(k)),req:['type','number','date','party'],custom:[],name:NAME[lang],dir:DIR[lang],limit:2,lines:false,txt:false,bas:{},store:true,days:0,cols:['type','number','date','party','total','note']});
/* беремо лише відомі параметри правильного типу */
function mergeSet(v){
  const o=defs();if(!v||typeof v!=='object')return o;
  for(const k in o)if(typeof v[k]===typeof o[k]&&Array.isArray(v[k])===Array.isArray(o[k]))o[k]=v[k];
  if(!MODELS[o.model])o.model='claude-opus-5-6';if(!['ends','first','all'].includes(o.pages))o.pages='ends';if(!['low','medium','high'].includes(o.effort))o.effort='medium';
  for(const k of ['on','req','cols'])o[k]=o[k].filter(x=>typeof x==='string');if(!(o.limit>0))o.limit=2;
  o.custom=o.custom.filter(c=>c&&/^x\d+$/.test(c.id)).slice(0,10).map(c=>({id:c.id,name:String(c.name||''),hint:String(c.hint||'')}));
  o.bas=Object.fromEntries(Object.entries(o.bas||{}).filter(([k,x])=>typeof x==='string').slice(0,100));
  return o;
}
let set=(()=>{try{return mergeSet(JSON.parse(localStorage.getItem('sc_ai')||'null'));}catch(e){return defs();}})();
function saveSet(){try{localStorage.setItem('sc_ai',JSON.stringify(set));}catch(e){}}
/* ключ: лише в цій вкладці, на диск — тільки за явною згодою */
const KEY='sc_ai_key';
let key='',keep=false,agreed=false;
try{key=localStorage.getItem(KEY)||'';keep=!!key;if(!key)key=sessionStorage.getItem(KEY)||'';}catch(e){}
function saveKey(){try{localStorage.removeItem(KEY);sessionStorage.removeItem(KEY);if(key)(keep?localStorage:sessionStorage).setItem(KEY,key);}catch(e){}}
const keyOk=k=>/^[\x21-\x7e]{20,}$/.test(k);

/* ================= витрати ================= */
const USE='sc_ai_use';
function useAll(){try{const v=JSON.parse(localStorage.getItem(USE)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(e){return {};}}
let useMem=useAll();
function addUse(n,usdv){
  const all=useAll(),d=today(),m=useMem[d];
  const r=all[d]||(m?{...m}:{n:0,usd:0});r.n+=n;r.usd+=usdv;all[d]=r;
  for(const k of Object.keys(all).sort().slice(0,-62))delete all[k];
  useMem=all;try{localStorage.setItem(USE,JSON.stringify(all));}catch(e){}
}
const spent=()=>((useAll()[today()]||useMem[today()]||{}).usd)||0;
const real={}; /* фактична середня ціна документа в цій вкладці */
const ALLMAX=20; /* більше сторінок одного документа не надсилаємо */
const pagesOf=n=>set.lines||set.pages==='all'?Math.min(n||2,ALLMAX):set.pages==='first'?1:Math.min(n||2,2);
const est1=(d,m=set.model)=>costOf(m,pagesOf(d&&d.n)*2835+1500,set.lines?2500:1000);
/* оцінка пачки: за сторінками, поправлена на те, скільки насправді виходило в цій вкладці */
function est(list,m=set.model){const r=real[m],k=r&&r.guess?r.usd/r.guess:1;return list.reduce((s,d)=>s+est1(d,m),0)*k;}

