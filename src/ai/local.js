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
/* потік, який вільний або звільниться раніше за інші */
async function ocrDo(sig,fn){
  let s=ocrPool.reduce((a,b)=>!a||b.busy<a.busy?b:a,null);
  if(!s||s.busy&&ocrPool.length<OCR_MAX){s={busy:0,p:ocrOpen()};s.p.then(k=>{s.k=k;},()=>{ocrPool=ocrPool.filter(x=>x!==s);});ocrPool.push(s);}
  s.busy++;
  try{const k=await s.p;if(sig&&sig.aborted)throw new DOMException('','AbortError');return await fn(k);}finally{s.busy--;}
}
/* keep — лишити зображення, щоб окремі клітинки можна було прочитати ще раз */
const ocr=(cv,sig,keep)=>ocrDo(sig,async k=>{
  const w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,g=new Uint8Array(w*h);
  for(let i=0,p=0;i<g.length;i++,p+=4)g[i]=(d[p]*77+d[p+1]*150+d[p+2]*29)>>8;
  cv.width=0;const copy=keep?g.slice():null,r=await k.send('read',{g:g.buffer,w,h,dpi:OCR_DPI},[g.buffer]),L=tsvLines(r.tsv,w,h);
  L.grid={h:r.grid.h.map(([y,a,b])=>[y/h,a/w,b/w]),v:r.grid.v.map(([x,a,b])=>[x/w,a/h,b/h])};if(copy)L.im={g:copy,w,h};return L;
});
/* рядки таблиці з однієї сторінки; числа, що не сходяться, читаємо вдруге поклітинно */
async function pageRows(L,prev,sig){
  const t=tablePage(L,prev),im=L.im;if(!t)return null;
  const bad=t.rows.filter(r=>!rowSolve(r).ok),todo=bad.flatMap(r=>['q','p','s'].map(k=>({r,k,b:r.box(k)})).filter(x=>x.b));
  const text=t.rows.flatMap(r=>['name','unit'].map(k=>({r,k,b:r.box(k)})).filter(x=>x.b&&(x.k==='name'?!r.name:!r.name&&!r.unit)));
  if((todo.length||text.length)&&im){
    const px=([a,b,c,d])=>{const x=Math.round(a*im.w)+4,y=Math.max(0,Math.round(b*im.h)+3);return[x,y,Math.max(8,Math.min(im.w,Math.round(c*im.w)-4)-x),Math.max(8,Math.min(im.h,Math.round(d*im.h)-3)-y)];};
    let out;try{out=await ocrDo(sig,k=>k.send('cells',{g:im.g.buffer,w:im.w,h:im.h,dpi:OCR_DPI,boxes:todo.map(x=>px(x.b)),words:text.map(x=>px(x.b))},[im.g.buffer]));}catch(e){if(e.name==='AbortError'||sig.aborted||e.all)throw e;return t;} /* лишається перше прочитання */
    todo.forEach((x,i)=>{for(const t of new Set(out.r[i]))if(t)x.r.t[x.k].push(t);});
    text.forEach((x,i)=>{x.r[x.k]=out.words[i].replace(/^[\s|_.,-]+|[\s|_]+$/g,'');});
  }
  return t;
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
  const s=await makeSrc(await fileOf(d)),lines=[];let rows=null,tab=null,seen=false;
  try{
    if(!s.n)throw new Error(T('у файлі немає сторінок','the file has no pages'));
    d.n=s.n;const idx=pageIdx(s.n);
    for(let k=0;k<idx.length;k++){
      if(sig.aborted)throw new DOMException('','AbortError');await tick();
      const L=await ocr(await pageCv(s,idx[k],d,OCR_DPI),sig,set.lines);for(const l of L)lines.push({...l,img:k});
      /* таблиця може тривати на наступних сторінках, доки не з'явиться підсумок */
      if(set.lines&&!(tab&&tab.ended)){const t=await pageRows(L,tab&&tab.roles,sig);if(t){tab=t;seen=true;const r=t.rows.map(rowOut).filter(l=>LN.some(k=>l[k]));if(r.length)rows=[...(rows||[]),...r].slice(0,500);}}
      L.im=null;
    }
  }finally{freeSrc(s);}
  if(sig.aborted)throw new DOMException('','AbortError');
  const r=rules(lines.map(l=>l.t),set.own,typeList()),v={},ai={},sure={};
  /* контрагента з довідника впізнаємо за кодом із правильною контрольною цифрою */
  if(r.code&&r.code.sure&&r.party&&parties.some(p=>p.code===r.code.v))r.party.sure=true;
  for(const f of fields()){const x=r[f.id];v[f.id]=x?x.v:'';sure[f.id]=!!x&&x.sure;ai[f.id]={sure:sure[f.id],img:x?lines[x.i].img:-1,box:x?boxOf(lines[x.i],x.v):null};}
  return{v,ai,sure,lines:rows||(seen?[]:null),usd:0};
}
/* типи з налаштувань і слова, за якими їх видно в українському документі */
function typeList(){
  const cut=s=>s.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean),uk=cut(TYPES.uk),en=cut(TYPES.en);
  return cut(set.types).map(t=>{const i=en.findIndex(x=>x.toLowerCase()===t.toLowerCase());return{t,w:i<0?t:uk[i]};});
}
