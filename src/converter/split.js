/* ================= JPEG зі сторінок ================= */
async function convert(file,kind,dpi,q,need,onPage,stop,fmt,v){
  const e=E();fmt=fmt||'jpg';
  const fin=async(cv,i,n,bil,odpi)=>{
    setPreview(cv,v);const g=geom(cv,e);if(g!==cv)cv.width=0;
    const bw=enhance(g,e,fmt!=='jpg'&&e.color==='as'&&(bil||looksBW(g)));
    let blob,x='jpg';
    if(fmt==='png'||(fmt==='auto'&&bw)){x='png';blob=bw&&deflateOK?await png1(g,odpi):await new Promise(r=>g.toBlob(r,'image/png'));}
    else blob=await toBlob(g,q);
    await onPage(i,n,blob,g.width,g.height,x);g.width=g.height=0;
  };
  if(kind==='pdf'){
    const doc=await openPdf(file),n=doc.numPages;
    try{
      for(let i=0;i<n;i++){
        if(stop())break;if(!need(i))continue;await tick();
        const pg=await doc.getPage(i+1),vp=pg.getViewport({scale:dpi/72});
        const [cv,cx]=canvas(Math.round(vp.width),Math.round(vp.height));
        await pg.render({canvasContext:cx,viewport:vp,background:'#fff'}).promise;pg.cleanup();
        await fin(cv,i,n,false,dpi);
      }
    }finally{doc.destroy();}
    return n;
  }
  await lib('utif');
  const buf=await file.arrayBuffer(),ifds=UTIF.decode(buf).filter(i=>i.t256&&i.t257),n=ifds.length;
  for(let i=0;i<n;i++){
    if(stop())break;if(!need(i))continue;await tick();
    await fin(tiffCanvas(buf,ifds[i],ifds,dpi),i,n,isBilevel(ifds[i]),Math.min(dpi,tiffDpi(ifds[i])||300));
  }
  return n;
}
async function countPages(file,kind){
  if(kind==='pdf'){const d=await openPdf(file),n=d.numPages;d.destroy();return n;}
  await lib('utif');return UTIF.decode(await file.arrayBuffer()).filter(i=>i.t256&&i.t257).length;
}

