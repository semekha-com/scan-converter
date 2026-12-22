/* ================= читання без ШІ: розпізнавання на цьому комп'ютері й правила ================= */
const OCR_DPI=240,OCR_MAX=Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)>>1));
let ocrPool=[],ocrN=0;
/* один потік: важить близько 100 МБ, тож після читання його закриваємо */
async function ocrOpen(){
  const w=await blobWorker([await libText('tcore'),'\n;',$('osrc').textContent]);
  if(!w)throw new Fail(T('браузер не дозволяє фонову обробку','the browser does not allow background work'),true);
  const k={w,wait:new Map(),busy:0};
  k.send=(op,a,tr)=>new Promise((ok,no)=>{const n=++ocrN;k.wait.set(n,{ok,no});w.postMessage({n,op,a},tr);});
  k.stop=m=>{w.terminate();k.wait.forEach(p=>p.no(new Fail(m)));k.wait.clear();};
  w.onmessage=e=>{const p=k.wait.get(e.data.n);if(!p)return;k.wait.delete(e.data.n);if(e.data.err!==undefined)p.no(new Fail(T('сторінку не вдалося розпізнати','the page could not be recognised')));else p.ok(e.data.r);};
  w.onerror=e=>{e.preventDefault();ocrPool=ocrPool.filter(x=>x.k!==k);k.stop(T('браузеру забракло пам’яті','the browser ran out of memory'));};
  const wasm=await libBytes('twasm'),data=await libBytes('tukr');
  try{await k.send('open',{wasm,data,dpi:OCR_DPI},[wasm,data]);}catch(e){w.terminate();throw new Fail(T('не вдалося запустити розпізнавання','could not start the recognition'),true);}
  return k;
}
async function ocr(cv,sig){
  let s=ocrPool.reduce((a,b)=>!a||b.busy<a.busy?b:a,null);
  if(!s||s.busy&&ocrPool.length<OCR_MAX){s={busy:0,p:ocrOpen()};s.p.then(k=>{s.k=k;},()=>{ocrPool=ocrPool.filter(x=>x!==s);});ocrPool.push(s);}
  s.busy++;
  try{
    const k=await s.p;if(sig&&sig.aborted)throw new DOMException('','AbortError');
    const w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,g=new Uint8Array(w*h);
    for(let i=0,p=0;i<g.length;i++,p+=4)g[i]=(d[p]*77+d[p+1]*150+d[p+2]*29)>>8;
    cv.width=0;return tsvLines(await k.send('read',{g:g.buffer,w,h},[g.buffer]),w,h);
  }finally{s.busy--;}
}
function ocrFree(){const m=T('читання зупинено','reading stopped');ocrPool.forEach(s=>s.p.then(k=>k.stop(m),()=>{}));ocrPool=[];}
/* TSV → рядки: {t, words:[{t,b:[x1,y1,x2,y2] у частках сторінки}]} */
function tsvLines(tsv,W,H){
  const m=new Map();
  for(const l of tsv.split('\n')){const c=l.split('\t');if(c[0]!=='5')continue;const t=c.slice(11).join(' ').trim();if(!t)continue;
    const k=c.slice(1,5).join(),[x,y,w,h]=c.slice(6,10).map(Number);if(!m.has(k))m.set(k,[]);m.get(k).push({t,b:[x/W,y/H,(x+w)/W,(y+h)/H]});}
  return[...m.values()].map(words=>({t:words.map(w=>w.t).join(' '),words}));
}
/* де значення на сторінці: його слова, а якщо їх не видно — увесь рядок */
function boxOf(line,v){
  const n=norm(v),hit=line.words.filter(w=>{const z=norm(w.t);return z.length>1&&(n.includes(z)||z.includes(n));}),L=hit.length?hit:line.words;
  return[Math.min(...L.map(w=>w.b[0])),Math.min(...L.map(w=>w.b[1])),Math.max(...L.map(w=>w.b[2])),Math.max(...L.map(w=>w.b[3]))];
}
async function readLocal(d,sig){
  const s=await makeSrc(await fileOf(d)),lines=[];
  try{
    if(!s.n)throw new Error(T('у файлі немає сторінок','the file has no pages'));
    d.n=s.n;const idx=pageIdx(s.n);
    for(let k=0;k<idx.length;k++){
      if(sig.aborted)throw new DOMException('','AbortError');await tick();
      for(const l of await ocr(await pageCv(s,idx[k],d,OCR_DPI),sig))lines.push({...l,img:k});
    }
  }finally{freeSrc(s);}
  if(sig.aborted)throw new DOMException('','AbortError');
  const r=rules(lines.map(l=>l.t),set.own,typeList()),v={},ai={},sure={};
  /* контрагента з довідника впізнаємо за кодом із правильною контрольною цифрою */
  if(r.code&&r.code.sure&&r.party&&parties.some(p=>p.code===r.code.v))r.party.sure=true;
  for(const f of fields()){const x=r[f.id];v[f.id]=x?x.v:'';sure[f.id]=!!x&&x.sure;ai[f.id]={sure:sure[f.id],img:x?lines[x.i].img:-1,box:x?boxOf(lines[x.i],x.v):null};}
  return{v,ai,sure,lines:null,usd:0};
}
/* типи з налаштувань і слова, за якими їх видно в українському документі */
function typeList(){
  const cut=s=>s.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean),uk=cut(TYPES.uk),en=cut(TYPES.en);
  return cut(set.types).map(t=>{const i=en.findIndex(x=>x.toLowerCase()===t.toLowerCase());return{t,w:i<0?t:uk[i]};});
}
