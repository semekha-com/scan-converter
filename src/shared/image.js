/* полотна й TIFF: працює і на сторінці, і у фоновому потоці */
const ext=n=>{const m=/\.(tiff?|pdf)$/i.exec(n);return m?(m[1].toLowerCase()==='pdf'?'pdf':'tif'):null;};
const kindOf=n=>ext(n)||(/\.(jpe?g|png|webp|bmp|gif)$/i.test(n)?'img':null);
const newCanvas=(w,h)=>{if(typeof document==='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const blobOf=(cv,type,q)=>cv.convertToBlob?cv.convertToBlob({type,quality:q}):new Promise((r,no)=>cv.toBlob(b=>b?r(b):no(new Error(T('сторінка завелика для цього браузера','the page is too large for this browser'))),type,q));
const toBlob=(cv,q)=>blobOf(cv,'image/jpeg',q);
function canvas(w,h){const cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.fillStyle='#fff';cx.fillRect(0,0,w,h);return [cv,cx];}
function tiffDpi(d){let s=d.t282?+d.t282[0]:0;if(d.t296&&d.t296[0]==3)s*=2.54;return s>=50?s:0;}
/* обірваний файл: UTIF мовчки намалював би порожню або зіпсовану сторінку */
function tiffWhole(buf,d){
  const at=d.t273||d.t324,len=d.t279||d.t325;if(!at)return;
  for(let i=0;i<at.length;i++)if(+at[i]>=buf.byteLength||len&&+at[i]+ +len[i]>buf.byteLength+64)throw new Error(T('файл обірваний, даних сторінки немає','the file is cut short, the page data is missing'));
}
function tiffCanvas(buf,d,ifds,dpi){
  tiffWhole(buf,d);
  UTIF.decodeImage(buf,d,ifds);
  const rgba=UTIF.toRGBA8(d),W=d.width,H=d.height,src=tiffDpi(d)||300;
  const k=Math.min(1,dpi/src),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const tmp=newCanvas(W,H);
  tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.length),W,H),0,0);
  const [cv,cx]=canvas(w,h);cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';cx.drawImage(tmp,0,0,w,h);
  d.data=null;tmp.width=tmp.height=0;return cv;
}
const isBilevel=d=>d&&d.t258&&+d.t258[0]===1;
