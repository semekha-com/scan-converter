const libP={};
function lib(n){
  if(window[GLB[n]])return Promise.resolve();
  if(!libP[n])libP[n]=(async()=>{
    if(typeof DecompressionStream==='undefined')throw new Error(T('браузер застарілий, оновіть його','this browser is too old, please update it'));
    const bin=Uint8Array.from(atob(EMB[n]||''),c=>c.charCodeAt(0));
    const txt=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    const s=document.createElement('script');s.textContent=txt;document.head.appendChild(s);
    if(!window[GLB[n]])throw new Error(T('не вдалося відкрити вбудовану бібліотеку','could not open a built-in library'));
  })().catch(e=>{delete libP[n];throw e;});
  return libP[n];
}
async function pdfjs(){await lib('pdf');await lib('pdfw');}
