/* ================= рушій сторінок: той самий код у фоновому потоці й на сторінці ================= */
const srcs=new Map();
const srcOf=a=>srcs.get(a.id);
function canvasOf(a){if(a.cv)return a.cv;const [c,x]=canvas(a.img.width,a.img.height);x.putImageData(a.img,0,0);return c;}
const bitmapOf=c=>c.transferToImageBitmap?c.transferToImageBitmap():c;
function shrink(cv,max){
  const k=Math.min(1,max/Math.max(cv.width,cv.height)),[c,x]=canvas(Math.round(cv.width*k),Math.round(cv.height*k));
  x.imageSmoothingQuality='high';x.drawImage(cv,0,0,c.width,c.height);return bitmapOf(c);
}
const jpgOut=async(r,q)=>{const bytes=new Uint8Array(await (await toBlob(r.cv,q)).arrayBuffer()),o={type:'jpg',bytes,pw:r.pw,ph:r.ph,rot:0,size:bytes.length};r.cv.width=0;return o;};
const OPS={
  /* вміст файлу читає сторінка: Safari не дає потокові читати файли, коли сторінку відкрито з диска */
  async open(a){const s=await makeSrc(new File([a.buf],a.name));if(s.buf)s.file=null;srcs.set(a.id,s);return{n:s.n,bil:!!s.ifds&&s.ifds.every(isBilevel)};},
  free(a){const s=srcs.get(a.id);if(s){freeSrc(s);srcs.delete(a.id);}},
  async render(a){const r=await renderItem({src:srcOf(a),idx:a.idx,rot:0},a.dpi);return{pv:bitmapOf(r.cv)};},
  /* порожня? скільки чвертей довернути? */
  async inspect(a){
    const cv=a.id?(await renderItem({src:srcOf(a),idx:a.idx,rot:0},200)).cv:canvasOf(a),blank=isBlank(cv),up=blank?null:textTurn(cv);
    cv.width=cv.height=0;return{blank,up};
  },
  async sheet(a){
    await lib('jsqr');const cv=a.id?(await renderItem({src:srcOf(a),idx:a.idx,rot:0},150)).cv:canvasOf(a),qr=sheetName(cv),blank=qr===null&&isBlank(cv);
    cv.width=cv.height=0;return{qr,blank};
  },
  /* сторінка → окремий файл */
  async split(a){
    let cv,bil=false,odpi=a.dpi;
    if(a.id){const s=srcOf(a),d=s.ifds[a.idx];cv=tiffCanvas(s.buf,d,s.ifds,a.dpi);bil=isBilevel(d);odpi=Math.min(a.dpi,tiffDpi(d)||300);}
    else cv=canvasOf(a);
    const pv=a.want?shrink(cv,1000):null,g=geom(cv,a.e);if(g!==cv)cv.width=0;
    const bw=enhance(g,a.e,a.fmt!=='jpg'&&a.e.color==='as'&&(bil||looksBW(g)));
    let blob,x='jpg';
    if(a.fmt==='png'||(a.fmt==='auto'&&bw)){x='png';blob=bw&&deflateOK?await png1(g,odpi):await blobOf(g,'image/png');}
    else blob=await toBlob(g,a.q);
    const o={blob,w:g.width,h:g.height,x,pv};g.width=g.height=0;return o;
  },
  /* сторінка → зображення для PDF */
  async encode(a){
    const s=a.id?srcOf(a):null,it=s&&{src:s,idx:a.idx,rot:a.rot},bil=!!s&&s.kind==='tif'&&isBilevel(s.ifds[a.idx]);
    if(a.mode==='keep'){
      if(s.jpeg&&ORI[s.orient]!==undefined){
        const bytes=new Uint8Array(await s.file.arrayBuffer()),bmp=await createImageBitmap(s.file);let w=bmp.width,h=bmp.height;bmp.close();
        const r=ORI[s.orient];if(r%2)[w,h]=[h,w];
        const [pw,ph]=fitA4(w,h);return{type:'jpg',bytes,pw,ph,rot:(r+a.rot)%4,size:bytes.length};
      }
      if(bil&&deflateOK)return bwOut(await renderItem(it,10000));
      return jpgOut(await renderItem(it,s.kind==='tif'?10000:300),0.92);
    }
    const r=s?await renderItem(it,a.dpi):{cv:canvasOf(a),pw:a.pw,ph:a.ph},g=geom(r.cv,a.e);
    if(g!==r.cv){r.pw*=g.width/r.cv.width;r.ph*=g.height/r.cv.height;r.cv.width=0;r.cv=g;}
    const bw=enhance(r.cv,a.e,a.e.color==='as'&&a.autobw&&(bil||looksBW(r.cv)));
    return bw&&deflateOK?bwOut(r):jpgOut(r,a.q);
  }
};
