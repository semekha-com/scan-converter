const deflateOK=typeof CompressionStream!=='undefined';
async function deflate(u8){const s=new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'));return new Uint8Array(await new Response(s).arrayBuffer());}
function packBW(cv){const W=cv.width,H=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,rb=(W+7)>>3,o=new Uint8Array(rb*H);for(let y=0;y<H;y++){let p=y*W*4;const r=y*rb;for(let x=0;x<W;x++,p+=4)if(d[p]>127)o[r+(x>>3)]|=128>>(x&7);}return o;}
/* 1-бітний PNG (як факс-TIFF, але PNG) */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function chunk(type,data){const o=new Uint8Array(12+data.length),v=new DataView(o.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)o[4+i]=type.charCodeAt(i);o.set(data,8);v.setUint32(8+data.length,crc32(o.subarray(4,8+data.length)));return o;}
async function png1(cv,dpi){
  const W=cv.width,H=cv.height,bits=packBW(cv),rb=(W+7)>>3,raw=new Uint8Array((rb+1)*H);
  for(let y=0;y<H;y++)raw.set(bits.subarray(y*rb,(y+1)*rb),y*(rb+1)+1);
  const ih=new Uint8Array(13),iv=new DataView(ih.buffer);iv.setUint32(0,W);iv.setUint32(4,H);ih[8]=1;ih[9]=0;
  const ph=new Uint8Array(9),pv=new DataView(ph.buffer),ppm=Math.round((dpi||200)/0.0254);pv.setUint32(0,ppm);pv.setUint32(4,ppm);ph[8]=1;
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('pHYs',ph),chunk('IDAT',await deflate(raw)),chunk('IEND',new Uint8Array(0))],{type:'image/png'});
}
async function bwOut(r){const bits=await deflate(packBW(r.cv));const o={type:'bw',bytes:bits,w:r.cv.width,h:r.cv.height,pw:r.pw,ph:r.ph,rot:0,size:bits.length};r.cv.width=0;return o;}
const ORI={1:0,3:2,6:1,8:3};
async function encodeItem(it,mode,dpi,q,e){
  const s=it.src;
  if(mode==='keep'){
    if(s.kind==='pdf')return{type:'copy',size:s.size/s.n};
    if(s.jpeg&&ORI[s.orient]!==undefined){
      const bytes=new Uint8Array(await s.file.arrayBuffer()),bmp=await createImageBitmap(s.file);let w=bmp.width,h=bmp.height;bmp.close();
      const r=ORI[s.orient];if(r%2)[w,h]=[h,w];
      const [pw,ph]=fitA4(w,h);return{type:'jpg',bytes,pw,ph,rot:(r+it.rot)%4,size:bytes.length};
    }
    if(s.kind==='tif'&&isBilevel(s.ifds[it.idx])&&deflateOK)return await bwOut(await renderItem(it,10000));
    const r=await renderItem(it,s.kind==='tif'?10000:300),bytes=new Uint8Array(await (await toBlob(r.cv,0.92)).arrayBuffer());
    const o={type:'jpg',bytes,pw:r.pw,ph:r.ph,rot:0,size:bytes.length};r.cv.width=0;return o;
  }
  const r=await renderItem(it,dpi),g=geom(r.cv,e);
  if(g!==r.cv){r.pw*=g.width/r.cv.width;r.ph*=g.height/r.cv.height;r.cv.width=0;r.cv=g;}
  const autoBW=e.color==='as'&&$('p-autobw').checked&&((s.kind==='tif'&&isBilevel(s.ifds[it.idx]))||looksBW(r.cv));
  const bw=enhance(r.cv,e,autoBW);
  if(bw&&deflateOK)return await bwOut(r);
  const bytes=new Uint8Array(await (await toBlob(r.cv,q)).arrayBuffer());
  const o={type:'jpg',bytes,pw:r.pw,ph:r.ph,rot:0,size:bytes.length};r.cv.width=0;return o;
}
const OVER=1200;
/* прогноз: вибірка сторінок з кожного вихідного файлу */
async function estimate(list,mode,dpi,q,e,alive){
  const n=list.length;if(!n)return 0;
  const by=new Map();list.forEach(it=>{if(!by.has(it.src.id))by.set(it.src.id,[]);by.get(it.src.id).push(it);});
  let groups=[...by.values()];const all=groups.length;
  if(groups.length>24)groups=Array.from({length:24},(_,j)=>groups[Math.floor(j*(all-1)/23)]);
  const per=Math.max(1,Math.min(3,Math.floor(12/groups.length)));
  let sum=0,pagesCovered=0;
  for(const g of groups){
    const pick=g.length<=per?g:Array.from({length:per},(_,j)=>g[Math.floor(j*(g.length-1)/Math.max(1,per-1))]);
    let t=0;for(const it of pick){if(!alive())throw 'cancel';t+=(await encodeItem(it,mode,dpi,q,e)).size+OVER;await tick();}
    sum+=t/pick.length*g.length;pagesCovered+=g.length;
  }
  return sum*n/pagesCovered+4000;
}
const LADDER=[[300,.85],[250,.8],[200,.8],[200,.7],[175,.65],[150,.65],[150,.55],[125,.55],[110,.5],[100,.45],[90,.4],[80,.35],[72,.3],[60,.3]];
async function fitLadder(list,target,e,alive){
  const srcs=[...new Set(list.map(i=>i.src))];
  const bw=e.color==='bw'||(e.color==='as'&&$('p-autobw').checked&&srcs.every(s=>s.kind==='tif'&&s.ifds.every(isBilevel)));
  const L=bw?LADDER.filter((x,i,a)=>a.findIndex(y=>y[0]===x[0])===i):LADDER;
  let lo=0,hi=L.length-1,best=null;const cache={};
  const est=async i=>cache[i]??(cache[i]=await estimate(list,'qual',L[i][0],L[i][1],e,alive));
  while(lo<=hi){const m=(lo+hi)>>1,v=await est(m);if(v<=target*0.92){best={i:m,size:v};hi=m-1;}else lo=m+1;}
  if(!best)best={i:L.length-1,size:await est(L.length-1)};
  return{i:best.i,L,dpi:L[best.i][0],q:L[best.i][1],size:best.size,bw};
}
/* list — сторінки; enc — готові закодовані сторінки (необов'язково) */
async function buildPdf(list,mode,dpi,q,e,title,onProg,stop,enc){
  await lib('pdflib');const P=window.PDFLib;
  const doc=await P.PDFDocument.create(),a4=$('p-page').value==='a4',libs=new Map();
  for(let i=0;i<list.length;i++){
    if(stop())throw new Error('зупинено');
    const it=list[i];onProg(i);await tick();
    const o=enc?enc.get(it):await encodeItem(it,mode,dpi,q,e);
    if(o.type==='copy'){
      if(!libs.has(it.src.id))libs.set(it.src.id,await P.PDFDocument.load(await it.src.file.arrayBuffer(),{ignoreEncryption:true}));
      const [p]=await doc.copyPages(libs.get(it.src.id),[it.idx]);
      if(it.rot)p.setRotation(P.degrees((p.getRotation().angle+it.rot*90)%360));
      doc.addPage(p);continue;
    }
    const iw=o.pw,ih=o.ph;let W=iw,H=ih;
    if(a4){[W,H]=iw>ih?[A4[1],A4[0]]:A4;}
    const k=Math.min(W/iw,H/ih),dw=iw*k,dh=ih*k,x=(W-dw)/2,y=(H-dh)/2;
    const page=doc.addPage([W,H]);
    if(o.type==='jpg'){const img=await doc.embedJpg(o.bytes);page.drawImage(img,{x,y,width:dw,height:dh});}
    else{
      const st=doc.context.stream(o.bytes,{Type:'XObject',Subtype:'Image',Width:o.w,Height:o.h,ColorSpace:'DeviceGray',BitsPerComponent:1,Filter:'FlateDecode'});
      const name=page.node.newXObject('Im',doc.context.register(st));
      page.pushOperators(P.pushGraphicsState(),P.concatTransformationMatrix(dw,0,0,dh,x,y),P.drawObject(name),P.popGraphicsState());
    }
    if(o.rot)page.setRotation(P.degrees(o.rot*90));
  }
  doc.setTitle(title||T('документ','document'));doc.setCreator('Semekha Scan Converter '+VER);doc.setProducer('Semekha Scan Converter '+VER+' (Oleksandr Semekha)');
  try{doc.getInfoDict().set(P.PDFName.of('ScanConverter'),P.PDFString.of(VER));}catch(err){}
  return await doc.save({useObjectStreams:false});
}
/* PDF за налаштуваннями панелі «Стиснення PDF» */
async function makePdf(list,title,onProg,stop,say){
  const mode=pm(),e=E();
  if(mode!=='size'){const dpi=+$('p-dpi').value,q=+$('p-q').value/100;return{bytes:await buildPdf(list,mode,dpi,q,e,title,onProg,stop),info:mode==='keep'?T('без втрат','lossless'):dpi+' dpi'};}
  const target=+$('p-mb').value*1048576;say&&say(T('Підбираю якість під '+kb(target)+'…','Finding the best quality for '+kb(target)+'…'));
  const r=await fitLadder(list,target,e,()=>!stop());let i=r.i,bytes;
  for(let a=0;;a++){
    const [dpi,q]=r.L[i];bytes=await buildPdf(list,'qual',dpi,q,e,title,onProg,stop);
    if(bytes.length<=target||i>=r.L.length-1||a>=4)break;i++;say&&say(T('Трохи більше за ціль — стискаю сильніше…','Slightly over the target — compressing more…'));
  }
  const [dpi,q]=r.L[i];
  return{bytes,info:dpi+' dpi'+(r.bw?T(', ч/б',', B/W'):T(', якість ',', quality ')+Math.round(q*100))+(bytes.length<=target?'':T(' — не вклалося в ',' — did not fit into ')+kb(target)),over:bytes.length>target};
}
async function isOurs(file){
  const n=file.size,a=await file.slice(0,65536).text(),b=n>65536?await file.slice(Math.max(65536,n-65536)).text():'';
  const s=a+b;return s.includes('ScanConverter')||s.includes('SkanKonverter');
}

