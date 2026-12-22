/* ================= сторінки окремими файлами ================= */
/* помилка однієї сторінки не зупиняє решту: повертає {n: сторінок у файлі, bad: [{page,msg}]} */
async function convert(file,kind,dpi,q,need,onPage,stop,fmt,v){
  const e=E(),bad=[];v=v||curView;
  let doc=null,src=null,n;
  if(kind==='pdf'){doc=await openPdf(file);n=doc.numPages;}else{src=await addSrc(file);n=src.n;}
  try{
    const list=[];for(let i=0;i<n;i++)if(need(i))list.push(i);
    let want=!pvByView[v];
    const one=async i=>{
      try{
        const a={dpi,q,e,fmt:fmt||'jpg',want};want=false;
        if(doc){
          const pg=await doc.getPage(i+1),vp=pg.getViewport({scale:dpi/72});
          const [cv,cx]=canvas(Math.round(vp.width),Math.round(vp.height));
          await pg.render({canvasContext:cx,viewport:vp,background:'#fff'}).promise;pg.cleanup();a.cv=cv;
        }else{a.src=src;a.idx=i;}
        return{i,r:await engine('split',a)};
      }catch(x){return{i,msg:x&&x.message||String(x)};}
    };
    if(!stop())for await(const {i,r,msg} of ahead(list.length,k=>one(list[k]))){
      if(stop())break;
      if(!r){bad.push({page:i+1,msg});continue;}
      if(r.pv)setPreview(r.pv,v);
      await onPage(i,n,r.blob,r.w,r.h,r.x);await tick();
    }
  }finally{if(doc)doc.destroy();else dropSrc(src);}
  return{n,bad};
}
async function countPages(file,kind){
  if(kind==='pdf'){const d=await openPdf(file),n=d.numPages;d.destroy();return n;}
  const s=await addSrc(file);dropSrc(s);return s.n;
}
/* звірка: які сторінки не вийшли, коротко */
const badPages=bad=>T('сторінки ','pages ')+bad.slice(0,10).map(b=>b.page).join(', ')+(bad.length>10?'…':'')+' ('+bad[0].msg+')';

