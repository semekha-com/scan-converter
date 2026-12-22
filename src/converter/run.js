/* ================= фонова обробка: сторінка надсилає завдання, потоки рахують ================= */
const WK_MAX=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)>>1)),WK_BIG=60*1048576;
let pool=[],poolP=null,wkN=0;
/* потік: {w, wait: завдання, що чекають відповіді}; null, якщо браузер не дозволяє */
async function newWk(){
  /* Safari: коли сторінку відкрито з диска, потік не може прочитати жодного блоба, тож рахує сторінка */
  if(location.protocol==='file:'&&/Apple/.test(navigator.vendor))return null;
  const w=await blobWorker(['const lang='+JSON.stringify(lang)+',T=(uk,en)=>lang==="en"?en:uk,lib=async()=>{};\n',await libText('utif'),'\n;',await libText('jsqr'),'\n;',$('wsrc').textContent]);
  if(!w)return null;
  const k={w,wait:new Map()};
  w.onmessage=e=>{const p=k.wait.get(e.data.n);if(!p)return;k.wait.delete(e.data.n);if(e.data.err!==undefined)p.no(new Error(e.data.err));else p.ok(e.data.r);};
  /* потік упав (найчастіше бракує пам'яті): його сторінки один раз повторює інший потік */
  w.onerror=e=>{e.preventDefault();w.terminate();k.dead=true;pool=pool.filter(x=>x!==k);if(!pool.length)poolP=null;k.wait.forEach(p=>p.no(Object.assign(new Error(T('браузеру забракло пам\'яті на цю сторінку','the browser ran out of memory on this page')),{lost:true})));k.wait.clear();};
  return k;
}
/* найвільніший потік; новий запускається, коли всі зайняті. Великий файл тримаємо в одному потоці, щоб не множити пам'ять */
let growing=false;
async function pickWk(s){
  if(!poolP)poolP=newWk().then(k=>{if(k)pool.push(k);return k;}).catch(()=>null);
  if(!await poolP&&!pool.length)return null;
  if(s&&s.size>WK_BIG)for(const k of s.opened.keys())if(!k.dead)return k;
  const k=pool.reduce((a,b)=>b.wait.size<a.wait.size?b:a);
  if(k.wait.size&&pool.length<WK_MAX&&!growing){growing=true;newWk().then(x=>{if(x)pool.push(x);}).catch(()=>{}).finally(()=>{growing=false;});}
  return k;
}
async function engine(op,a){
  try{return await engineOnce(op,a);}
  catch(e){if(e&&e.lost&&a.src)return engineOnce(op,a);throw e;}
}
async function engineOnce(op,a){
  const s=a.src,k=await pickWk(s);
  if(!k)await lib('utif');
  if(s){
    /* кожен потік відкриває файл один раз */
    const key=k||OPS;
    if(!s.opened.has(key)){const p=s.file.arrayBuffer().then(buf=>send(k,'open',{id:s.id,name:s.name,buf}));p.catch(()=>{});s.opened.set(key,p);}
    const o=await s.opened.get(key);if(op==='open')return o;
    a={...a,src:null,id:s.id};
  }
  return send(k,op,a);
}
function send(k,op,a){
  if(!k)return OPS[op](a);
  if(k.dead)return Promise.reject(Object.assign(new Error(T('фонову обробку перервано','background processing was interrupted')),{lost:true}));
  const tr=[];if(a.buf)tr.push(a.buf);
  if(a.cv){const c=a.cv,img=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);c.width=c.height=0;a={...a,cv:null,img};tr.push(img.data.buffer);}
  return new Promise((ok,no)=>{const n=++wkN;k.wait.set(n,{ok,no});k.w.postMessage({n,op,a},tr);});
}
/* сторінки готуються наперед кількома потоками, а віддаються по порядку */
async function* ahead(n,fn){
  const q=[];let i=0;
  while(i<n||q.length){
    const max=await pickWk()?WK_MAX+1:1;
    while(i<n&&q.length<max){const p=fn(i++);p.catch(()=>{});q.push(p);}
    yield await q.shift();
  }
}
/* PDF відкриває сторінка, решту — рушій */
let engId=0;
async function addSrc(f){
  const kind=kindOf(f.name);if(kind==='pdf')return makeSrc(f);
  const s={id:'e'+(++engId),file:f,name:f.name,kind,size:f.size,opened:new Map()},r=await engine('open',{src:s});
  s.n=r.n;s.bil=r.bil;return s;
}
function dropSrc(s){if(s.kind==='pdf')freeSrc(s);else for(const [k,p] of s.opened)p.then(()=>send(k===OPS?null:k,'free',{id:s.id})).catch(()=>{});}
/* зменшена сторінка для мініатюри й перегляду */
async function pageImage(it,dpi){return it.src.kind==='pdf'?(await renderItem({...it,rot:0},dpi)).cv:(await engine('render',{src:it.src,idx:it.idx,dpi})).pv;}
