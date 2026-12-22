const A4=[595.28,841.89];
let sid=0;
function exifOrient(buf){
  const v=new DataView(buf);if(v.byteLength<4||v.getUint16(0)!==0xFFD8)return 1;let o=2;
  while(o+4<v.byteLength){const m=v.getUint16(o);if((m&0xFF00)!==0xFF00)return 1;const len=v.getUint16(o+2);
    if(m===0xFFE1&&o+10<v.byteLength&&v.getUint32(o+4)===0x45786966){const t=o+10,le=v.getUint16(t)===0x4949,g16=p=>v.getUint16(p,le),g32=p=>v.getUint32(p,le),ifd=t+g32(t+4),n=g16(ifd);for(let i=0;i<n;i++){const e=ifd+2+i*12;if(g16(e)===0x0112)return g16(e+8);}return 1;}
    if(m===0xFFDA)return 1;o+=2+len;}
  return 1;
}
async function makeSrc(f){
  const s={id:++sid,file:f,name:f.name,kind:kindOf(f.name),size:f.size};
  if(s.kind==='pdf'){s.doc=await openPdf(f);s.n=s.doc.numPages;}
  else if(s.kind==='tif'){await lib('utif');s.buf=await f.arrayBuffer();s.ifds=UTIF.decode(s.buf).filter(i=>i.t256&&i.t257);s.n=s.ifds.length;}
  else{s.n=1;if(/\.jpe?g$/i.test(f.name)){s.orient=exifOrient(await f.slice(0,131072).arrayBuffer());s.jpeg=true;}}
  return s;
}
function freeSrc(s){if(s.doc)s.doc.destroy();s.buf=null;s.ifds=null;}
function fitA4(w,h){const L=w>=h;const [W,H]=L?[A4[1],A4[0]]:A4;const k=Math.min(W/w,H/h);return [w*k,h*k];}
/* сторінки PDF малюються строго по одній: у WebKit (Safari) одночасне малювання підставляє картинку сусідньої сторінки */
let drawQ=Promise.resolve();
function inTurn(fn){const r=drawQ.then(fn);drawQ=r.catch(()=>{});return r;}
async function drawPdf(doc,idx,dpi){return inTurn(async()=>{
  const pg=await doc.getPage(idx+1),v1=pg.getViewport({scale:1}),vp=pg.getViewport({scale:dpi/72});
  const [cv,c]=canvas(Math.max(1,Math.round(vp.width)),Math.max(1,Math.round(vp.height)));
  await pg.render({canvasContext:c,viewport:vp,background:'#fff'}).promise;pg.cleanup();return{cv,pw:v1.width,ph:v1.height};
});}
async function renderItem(it,dpi){
  const s=it.src;let cv,pw,ph;
  if(s.kind==='pdf'){
    ({cv,pw,ph}=await drawPdf(s.doc,it.idx,dpi));
  }else if(s.kind==='tif'){
    const d=s.ifds[it.idx],src=tiffDpi(d);
    const DW=+d.t256[0],DH=+d.t257[0];
    if(src){pw=DW/src*72;ph=DH/src*72;cv=tiffCanvas(s.buf,d,s.ifds,dpi);}
    else{[pw,ph]=fitA4(DW,DH);cv=tiffCanvas(s.buf,d,s.ifds,300*dpi*Math.max(pw,ph)/72/Math.max(DW,DH));}
  }else{
    const bmp=await createImageBitmap(s.file);[pw,ph]=fitA4(bmp.width,bmp.height);
    const k=Math.min(1,dpi*Math.max(pw,ph)/72/Math.max(bmp.width,bmp.height));
    let c;[cv,c]=canvas(Math.max(1,Math.round(bmp.width*k)),Math.max(1,Math.round(bmp.height*k)));
    c.imageSmoothingQuality='high';c.drawImage(bmp,0,0,cv.width,cv.height);bmp.close();
  }
  if(it.rot%4){const r=it.rot%4,sw=r%2;const [c2,x]=canvas(sw?cv.height:cv.width,sw?cv.width:cv.height);x.translate(c2.width/2,c2.height/2);x.rotate(r*Math.PI/2);x.drawImage(cv,-cv.width/2,-cv.height/2);cv.width=cv.height=0;cv=c2;if(sw)[pw,ph]=[ph,pw];}
  return{cv,pw,ph};
}
