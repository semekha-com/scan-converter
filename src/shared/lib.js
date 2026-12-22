async function libStream(n){
  if(typeof DecompressionStream==='undefined')throw new Error(T('браузер застарілий, оновіть його','this browser is too old, please update it'));
  const bin=Uint8Array.from(atob(EMB[n]||''),c=>c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip')));
}
const libText=async n=>(await libStream(n)).text(),libBytes=async n=>(await libStream(n)).arrayBuffer();
const libP={};
function lib(n){
  if(window[GLB[n]])return Promise.resolve();
  if(!libP[n])libP[n]=(async()=>{
    const txt=await libText(n);
    const s=document.createElement('script');s.textContent=txt;document.head.appendChild(s);
    if(!window[GLB[n]])throw new Error(T('не вдалося відкрити вбудовану бібліотеку','could not open a built-in library'));
  })().catch(e=>{delete libP[n];throw e;});
  return libP[n];
}
/* фоновий потік із тексту; null, якщо браузер його не дозволяє */
function blobWorker(parts){return new Promise(ok=>{
  let w=null;const bad=()=>{clearTimeout(t);if(w)w.terminate();ok(null);},t=setTimeout(bad,8000);
  try{w=new Worker(URL.createObjectURL(new Blob([...parts,'\n;postMessage("up");'],{type:'text/javascript'})));}catch(e){bad();return;}
  w.onerror=e=>{e.preventDefault();bad();};
  w.onmessage=e=>{if(e.data!=='up')return;clearTimeout(t);w.onerror=w.onmessage=null;ok(w);};
});}
/* PDF розбирається у фоновому потоці, малюється на сторінці */
let pdfWk=null,pdfP=null;
function pdfjs(){
  if(!pdfP)pdfP=(async()=>{
    await lib('pdf');
    const w=await blobWorker([await libText('pdfw')]);
    if(w)pdfWk=new pdfjsLib.PDFWorker({port:w});else await lib('pdfw');
  })().catch(e=>{pdfP=null;throw e;});
  return pdfP;
}
/* pdf.js малює покадрово, а у прихованій вкладці кадрів немає: тоді продовжуємо без них */
{const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=f=>{
  let done=false;const go=()=>{if(done)return;done=true;document.removeEventListener('visibilitychange',hid);f(performance.now());},hid=()=>{if(document.hidden)tick().then(go);};
  document.addEventListener('visibilitychange',hid);hid();return raf(go);
};}
