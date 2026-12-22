async function encodeItem(it,...a){
  try{return await encodeOnce(it,...a);}
  catch(e){throw new Error('«'+it.src.name+'», '+T('сторінка ','page ')+(it.idx+1)+': '+(e&&e.message||e));}
}
async function encodeOnce(it,mode,dpi,q,e){
  const s=it.src,a={mode,dpi,q,e,autobw:$('p-autobw').checked,idx:it.idx,rot:it.rot};
  if(s.kind!=='pdf')return engine('encode',{...a,src:s});
  if(mode==='keep')return{type:'copy',size:s.size/s.n};
  return engine('encode',{...a,...await renderItem(it,dpi)});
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
  const bw=e.color==='bw'||(e.color==='as'&&$('p-autobw').checked&&srcs.every(s=>s.bil));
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
  let i=-1;
  for await(const o of ahead(list.length,async k=>enc?enc.get(list[k]):encodeItem(list[k],mode,dpi,q,e))){
    if(stop())throw new Error('зупинено');
    const it=list[++i];onProg(i);await tick();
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
/* звірка: готовий PDF відкриваємо заново й рахуємо сторінки */
async function checkPdf(bytes,n){
  const d=await openPdf(new Blob([bytes])),m=d.numPages;d.destroy();
  if(m!==n)throw new Error(T('звірка не зійшлася: у PDF сторінок '+m+' замість '+n,'check failed: the PDF has '+m+' pages instead of '+n));
  return bytes;
}
/* PDF за налаштуваннями панелі «Стиснення PDF» */
async function makePdf(list,title,onProg,stop,say){
  const mode=pm(),e=E();
  if(mode!=='size'){const dpi=+$('p-dpi').value,q=+$('p-q').value/100;return{bytes:await checkPdf(await buildPdf(list,mode,dpi,q,e,title,onProg,stop),list.length),info:mode==='keep'?T('без втрат','lossless'):dpi+' dpi'};}
  const target=+$('p-mb').value*1048576;say&&say(T('Підбираю якість під '+kb(target)+'…','Finding the best quality for '+kb(target)+'…'));
  const r=await fitLadder(list,target,e,()=>!stop());let i=r.i,bytes;
  for(let a=0;;a++){
    const [dpi,q]=r.L[i];bytes=await buildPdf(list,'qual',dpi,q,e,title,onProg,stop);
    if(bytes.length<=target||i>=r.L.length-1||a>=4)break;i++;say&&say(T('Трохи більше за ціль — стискаю сильніше…','Slightly over the target — compressing more…'));
  }
  await checkPdf(bytes,list.length);
  const [dpi,q]=r.L[i];
  return{bytes,info:dpi+' dpi'+(r.bw?T(', ч/б',', B/W'):T(', якість ',', quality ')+Math.round(q*100))+(bytes.length<=target?'':T(' — не вклалося в ',' — did not fit into ')+kb(target)),over:bytes.length>target};
}
async function isOurs(file){
  const n=file.size,a=await file.slice(0,65536).text(),b=n>65536?await file.slice(Math.max(65536,n-65536)).text():'';
  const s=a+b;return s.includes('ScanConverter')||s.includes('SkanKonverter');
}

