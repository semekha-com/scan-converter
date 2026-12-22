/* ================= PDF із пошуком: невидимий текст поверх сторінок ================= */
/* вигляд сторінок не змінюється. Власний шрифт: усі символи — один гліф 500×1000 без площі, а ToUnicode каже, що це за літера. Розмір потрібен: символи нульової висоти Chrome на повернутій сторінці викидає */
const NOGLYPH="AAEAAAAIAIAAAwAAY21hcAAMAFMAAACMAAAALGdseWby6/D4AAAAuAAAACBoZWFkYQpEzQAAANgAAAA2aGhlYQXeAfUAAAEQAAAAJGhtdHgB9AAAAAABNAAAAAZsb2NhABAAAAAAATwAAAAGbWF4cAAEAAQAAAFEAAAAIHBvc3QAAwABAAABZAAAACAAAAABAAMAAQAAAAwABAAgAAAABAAEAAEAAAAg//8AAAAg////4QABAAAAAAABAAAAAAH0A+gAAgAAAQEBAAAA+gD6AAAB9AH0AAAAAAEAAAABAACreNCIXw889QADA+gAAAAAAAAAAAAAAAAAAAAAAAAAAAH0A+gAAAAIAAIAAAAAAAAAAQAAA+j//wAAAfQAAAAAAfQAAQAAAAAAAAAAAAAAAAAAAAEB9AAAAAAAAAAAAAAAEAAAAAEAAAACAAMAAQAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAA==";
function glyphless(L,x){
  const N=L.PDFName.of.bind(L.PDFName),map=new Uint8Array(131072);for(let i=1;i<map.length;i+=2)map[i]=1;
  const file=x.register(x.flateStream(Uint8Array.from(atob(NOGLYPH),c=>c.charCodeAt(0)),{Length1:388}));
  const desc=x.register(x.obj({Type:'FontDescriptor',FontName:'ScanText',Flags:5,FontBBox:[0,0,500,1000],ItalicAngle:0,Ascent:1000,Descent:-1,CapHeight:1000,StemV:80,FontFile2:file}));
  const cid=x.register(x.obj({Type:'Font',Subtype:'CIDFontType2',BaseFont:'ScanText',CIDSystemInfo:{Registry:L.PDFString.of('Adobe'),Ordering:L.PDFString.of('Identity'),Supplement:0},FontDescriptor:desc,DW:500,CIDToGIDMap:x.register(x.flateStream(map))}));
  const uni=x.register(x.flateStream('/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <</Registry (Adobe) /Ordering (UCS) /Supplement 0>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n1 beginbfrange\n<0000> <FFFF> <0000>\nendbfrange\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n'));
  return x.register(x.obj({Type:'Font',Subtype:'Type0',BaseFont:'ScanText',Encoding:N('Identity-H'),DescendantFonts:[cid],ToUnicode:uni}));
}
/* слова → оператори PDF. at(x,y) переводить частки видимої сторінки в її координати, тож поворот і поля враховано */
function textOps(lines,at){
  const f=v=>(+v.toFixed(3)).toString(),mid=a=>a.slice().sort((x,y)=>x-y)[a.length>>1],o=['q BT 3 Tr'];
  for(const l of lines){
    const H=mid(l.words.map(w=>w.b[3]-w.b[1])),y1=Math.min(...l.words.map(w=>w.b[1])),y2=Math.max(...l.words.map(w=>w.b[3])),flat=y2-y1<H*1.8;
    for(const [j,w] of l.words.entries()){
      /* знак № розпізнається як «Мо», «Ме» або «No»: перед номером це він */
      const t=/^(мо|ме|no|ne|n[°º])\.?$/i.test(w.t)&&l.words[j+1]&&/^[\p{L}-]{0,4}\d/u.test(l.words[j+1].t)?'№':[...w.t].filter(c=>c.length===1&&c>=' ').join('');if(!t)continue;
      const top=flat?y1:w.b[1],bot=flat?y2:w.b[3],p=at(w.b[0],bot),r=at(w.b[2],bot),u=at(w.b[0],top),W=Math.hypot(r[0]-p[0],r[1]-p[1]),h=Math.hypot(u[0]-p[0],u[1]-p[1]);if(!(W>0&&h>0))continue;
      const cx=(r[0]-p[0])/W,sx=(r[1]-p[1])/W,hex=[...t+' '].map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
      o.push('/ScText '+f(h)+' Tf '+f(W/(t.length*.5*h)*100)+' Tz '+[cx,sx,-sx,cx,p[0],p[1]].map(f).join(' ')+' Tm <'+hex+'> Tj');
    }
  }
  return o.length>1?o.join('\n')+'\nET Q':'';
}
/* сторінка зображення без втрат, де це можливо: JPEG байтами, чорно-білий TIFF — 1 біт на точку */
async function imagePage(L,o,s,i){
  if(s.jpeg&&s.orient===1)try{const im=await o.embedJpg(await s.file.arrayBuffer()),[w,h]=fitA4(im.width,im.height),p=o.addPage([w,h]);p.drawImage(im,{x:0,y:0,width:w,height:h});return p;}catch(e){}
  const bw=s.kind==='tif'&&isBilevel(s.ifds[i]),{cv,pw,ph}=await renderItem({src:s,idx:i,rot:0},bw?1200:300),p=o.addPage([pw,ph]);
  if(bw){
    const w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,row=(w+7)>>3,b=new Uint8Array(row*h);
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4)if(d[k]>127)b[y*row+(x>>3)]|=128>>(x&7);
    const n=p.node.newXObject('Im',o.context.register(o.context.flateStream(b,{Type:'XObject',Subtype:'Image',Width:w,Height:h,ColorSpace:'DeviceGray',BitsPerComponent:1})));
    p.pushOperators(L.pushGraphicsState(),L.concatTransformationMatrix(pw,0,0,ph,0,0),L.drawObject(n),L.popGraphicsState());
  }else p.drawImage(await o.embedJpg(await (await toBlob(cv,.9)).arrayBuffer()),{x:0,y:0,width:pw,height:ph});
  cv.width=0;return p;
}
const holds=(b,t)=>{const a=new Uint8Array(b),z=[...t].map(c=>c.charCodeAt(0));for(let i=a.indexOf(z[0]);i>=0;i=a.indexOf(z[0],i+1))if(z.every((c,j)=>a[i+j]===c))return true;return false;};
/* {buf, how}: text — текст додано, had — він уже був, kept — файл підписано або захищено, тож не чіпаємо; bad — сторінок, які не розпізналися */
async function searchable(d,sig,slot,step){
  const rec=await getFile(d.id),keep=how=>({buf:rec.buf,how,bad:0});await lib('pdflib');const L=window.PDFLib,s=await makeSrc(new File([rec.buf],d.name,{type:rec.type}));
  try{
    const pdf=s.kind==='pdf',q=d.rot||0;let o;
    if(pdf){if(holds(rec.buf,'/ByteRange'))return keep('kept');try{o=await L.PDFDocument.load(rec.buf,{updateMetadata:false});}catch(e){return keep('kept');}if(o.getPageCount()!==s.n)return keep('kept');}
    else{o=await L.PDFDocument.create();o.setCreator('Semekha Scan Converter');o.setProducer('Semekha Scan Converter');}
    const pages=[];for(let i=0;i<s.n;i++){if(sig.aborted)throw new DOMException('','AbortError');pages.push(pdf?o.getPage(i):await imagePage(L,o,s,i));}
    let font=null,n=0,bad=0;
    const one=async i=>{
      let at;
      if(pdf){const pg=await s.doc.getPage(i+1),vp=pg.getViewport({scale:1,rotation:(pg.rotate+q*90)%360}),tc=await pg.getTextContent();
        if(tc.items.reduce((a,x)=>a+(x.str||'').trim().length,0)>=20)return;at=(x,y)=>vp.convertToPdfPoint(x*vp.width,y*vp.height);}
      else{const {width:w,height:h}=pages[i].getSize();at=(x,y)=>{const [u,v]=q===1?[y,1-x]:q===2?[1-x,1-y]:q===3?[1-y,x]:[x,y];return[u*w,(1-v)*h];};}
      let lines;try{lines=await ocr((await renderItem({src:s,idx:i,rot:q},OCR_DPI)).cv,sig);}catch(e){if(e.name==='AbortError'||e.all||sig.aborted)throw e;bad++;return;}
      const t=textOps(lines,at);if(!t)return;
      font=font||glyphless(L,o.context);const nd=pages[i].node;nd.normalize();nd.setFontDictionary(L.PDFName.of('ScText'),font);nd.addContentStream(o.context.register(o.context.flateStream(t)));n++;
    };
    await Promise.all(pages.map((_,i)=>slot(async()=>{if(sig.aborted)throw new DOMException('','AbortError');await one(i);step();})));
    if(pdf&&!n&&!q)return{...keep(bad?'text':'had'),bad};
    if(q)pages.forEach(p=>p.setRotation(L.degrees((p.getRotation().angle+q*90)%360)));
    const buf=await o.save(),c=await openPdf(new Blob([buf])),m=c.numPages;c.destroy();if(m!==s.n)throw new Error(T('звірка сторінок не зійшлася','the page check failed'));
    return{buf,how:'text',bad};
  }finally{freeSrc(s);}
}
/* вміст файлів для збереження: оригінали або PDF із текстом. fn викликаємо по черзі */
async function eachOut(p,fn){
  if(!set.txt){for(const x of p)await fn(x,(await getFile(x.d.id)).buf);return null;}
  const ac=new AbortController(),r={kept:0,bad:0,stop:false},wait=[];let free=OCR_MAX,i=0,turn=Promise.resolve(),err=null;
  const slot=async f=>{if(free>0)free--;else await new Promise(g=>wait.push(g));try{return await f();}finally{const g=wait.shift();if(g)g();else free++;}};
  running=true;note=null;stopRun=()=>ac.abort();prog={n:0,of:p.reduce((a,x)=>a+(x.d.n||1),0)};draw();
  const worker=async()=>{while(i<p.length&&!ac.signal.aborted){const x=p[i++];
    try{const o=await searchable(x.d,ac.signal,slot,()=>{prog.n++;if(!soonT)soon(x.d);});if(ac.signal.aborted)return;if(o.how==='kept'){r.kept++;prog.n+=x.d.n||1;}r.bad+=o.bad;const w=turn.then(()=>fn(x,o.buf));turn=w.catch(()=>{});await w;}
    catch(e){if(e.name!=='AbortError'||!ac.signal.aborted)err=err||new Error('«'+x.d.name+'»: '+e.message);ac.abort();}}};
  try{await Promise.all(Array.from({length:Math.min(OCR_MAX,p.length)},worker));}
  finally{running=false;stopRun=null;prog=null;ocrFree();await released();}
  r.stop=ac.signal.aborted;r.err=err;return r;
}
const outNote=r=>r?(r.kept?T(' Без змін, бо підписані або захищені: ',' Unchanged because signed or protected: ')+r.kept+'.':'')+(r.bad?T(' Сторінок, де текст не розпізнано: ',' Pages where no text was recognised: ')+r.bad+'.':''):'';
