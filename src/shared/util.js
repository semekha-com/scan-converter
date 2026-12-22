async function save(name,data){
  if(inClaude){
    if(!dl)return false;
    try{await dl.save({filename:name,data});return true;}catch(e){return false;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);return true;
}
const ext=n=>{const m=/\.(tiff?|pdf)$/i.exec(n);return m?(m[1].toLowerCase()==='pdf'?'pdf':'tif'):null;};
const kindOf=n=>ext(n)||(/\.(jpe?g|png|webp|bmp|gif)$/i.test(n)?'img':null);
const stem=n=>n.replace(/\.[^.]+$/,'');
const tick=()=>new Promise(r=>setTimeout(r,0));
const kb=b=>b>=1048576?(lang==='en'?(b/1048576).toFixed(1)+' MB':(b/1048576).toFixed(1).replace('.',',')+' МБ'):Math.max(1,Math.round(b/1024))+T(' КБ',' KB');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const toBlob=(cv,q)=>new Promise(r=>cv.toBlob(r,'image/jpeg',q));
const pad=(i,n)=>String(i+1).padStart(n>99?3:n>9?2:1,'0');
const coll=new Intl.Collator('uk',{numeric:true,sensitivity:'base'});
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const pl=(n,a,b,c)=>{const m=n%10,h=n%100;return n+' '+(m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c);};
const enPl=(n,a,b)=>n+' '+(n===1?a:(b||a+'s'));
const nParts=n=>T(pl(n,'частина','частини','частин'),enPl(n,'part'));
const safeName=s=>s.replace(/[\\/:*?"<>|]/g,'').trim();
async function openPdf(file){await pdfjs();return pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;}
function canvas(w,h){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d',{willReadFrequently:true});cx.fillStyle='#fff';cx.fillRect(0,0,w,h);return [cv,cx];}
function tiffDpi(d){let s=d.t282?+d.t282[0]:0;if(d.t296&&d.t296[0]==3)s*=2.54;return s>=50?s:0;}
function tiffCanvas(buf,d,ifds,dpi){
  UTIF.decodeImage(buf,d,ifds);
  const rgba=UTIF.toRGBA8(d),W=d.width,H=d.height,src=tiffDpi(d)||300;
  const k=Math.min(1,dpi/src),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const tmp=document.createElement('canvas');tmp.width=W;tmp.height=H;
  tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.length),W,H),0,0);
  const [cv,cx]=canvas(w,h);cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';cx.drawImage(tmp,0,0,w,h);
  d.data=null;tmp.width=tmp.height=0;return cv;
}
const isBilevel=d=>d&&d.t258&&+d.t258[0]===1;

