/* ================= ПАПКА: пачки з аркушами QR → окремі PDF ================= */
/* документи пачки «скан.pdf» лежать у підпапці «скан», поруч — перелік. Є перелік, новіший за пачку, — пачку зроблено:
   документи можна перейменовувати й переносити, повторно вони не з'являться */
const PACK_LIST='_split.csv';
const plainSeen=new Set(); /* файли без аркушів, перевірені за цей сеанс */
const packKey=(it,f)=>it.rel+'/'+it.name+'|'+f.size+'|'+f.lastModified;
/* перелік з підпапки, якщо він є */
async function packList(it){
  if(rootH){
    try{return await (await (await it.dir.h.getDirectoryHandle(it.sub)).getFileHandle(PACK_LIST)).getFile();}catch(e){if(e.name==='NotFoundError'||e.name==='TypeMismatchError')return null;throw e;}
  }
  const p=(it.rel?it.rel+'/':'')+it.sub+'/'+PACK_LIST;
  return rootFiles.find(f=>(f.webkitRelativePath||'').split('/').slice(1).join('/').toLowerCase()===p.toLowerCase())||null;
}
async function findPacks(dirs,s){
  for(const d of dirs){
    const used=new Set(),L=d.files.filter(f=>ext(f.name)&&!f.name.startsWith('~$')).sort((a,b)=>coll.compare(a.name,b.name));
    for(const f of L){
      if(stopFlag)return;
      msg(T('Переглядаю: ','Scanning: ')+(d.rel?d.rel+'/':'')+f.name);
      const it={dir:d,rel:d.rel,name:f.name,files:[f],pages:null,state:'new',note:'',made:0,pdf:true,pack:true};
      try{
        const file=await f.get();
        if(ext(f.name)==='pdf'&&await isOurs(file))continue; /* наші документи й самі аркуші */
        /* сканер міг ще не дописати файл: автоповтор повернеться до нього наступного разу */
        if(autoRun&&Math.abs(Date.now()-file.lastModified)<10000)continue;
        let sub=stem(f.name);if(used.has(sub.toLowerCase()))sub+='_'+f.name.split('.').pop().toLowerCase();used.add(sub.toLowerCase());it.sub=sub;
        if(plainSeen.has(packKey(it,file))){it.state='plain';items.push(it);continue;}
        const l=await packList(it);
        if(l){
          if(s.ex==='over')it.state='redo';
          else if(file.lastModified>l.lastModified+2000){it.state='changed';it.note=T('пачка новіша за документи','the pack is newer than its documents');}
          else{it.state='done';it.note=T('документи в підпапці «'+sub+'»','documents are in the “'+sub+'” subfolder');}
        }
      }catch(e){it.state='err';it.note=e.message||String(e);}
      items.push(it);
    }
  }
}
/* чужий файл із такою ж назвою не перезаписуємо */
async function packTaken(dir,name){
  if(!dir)return false;
  try{return !await isOurs(await (await dir.getFileHandle(name)).getFile());}catch(e){if(e.name==='NotFoundError')return false;throw e;}
}
/* одна пачка: повертає {docs, bytes}; пише лише тоді, коли прочитано всі сторінки */
async function doPack(it,zip,say){
  const file=await it.files[0].get(),src=await addSrc(file),stop=()=>stopFlag;
  it.inB=file.size;it.outB=0;
  try{
    const list=Array.from({length:src.n},(_,i)=>({src,idx:i,rot:0}));let i=0;
    for await(const r of ahead(list.length,k=>readSheet(list[k]).catch(e=>({err:e})))){
      if(stopFlag)throw new Error('зупинено');
      const p=list[i++];if(r.err)throw new Error(T('сторінку '+i+' не вдалося прочитати, пачку не поділено: ','page '+i+' could not be read, the pack was not split: ')+(r.err.message||r.err));
      p.qr=r.qr;p.bare=r.blank;say(T(' — шукаю аркуші, сторінка ',' — looking for sheets, page ')+i+T(' з ',' of ')+list.length,i/list.length*0.4);await tick();
    }
    it.pages=list.length;
    /* порожній зворот аркуша від двостороннього сканера */
    const kept=list.filter((p,k)=>!(p.bare&&k&&typeof list[k-1].qr==='string')),backs=list.length-kept.length,{docs,sheets,lone}=packs(kept);
    if(!sheets){plainSeen.add(packKey(it,file));it.state='plain';return{docs:0,bytes:0};}
    const total=docs.reduce((a,d)=>a+d.length,0);
    if(total+sheets+backs!==src.n)throw new Error(T('звірка не зійшлася: частина сторінок не потрапила в документи','check failed: some pages are not in any document'));
    if(!total)throw new Error(T('у пачці лише аркуші-розділювачі','the pack has only separator sheets'));
    const turned=await turnUpright(docs.flat(),n=>say(T(' — перевіряю поворот, сторінка ',' — checking rotation, page ')+n+T(' з ',' of ')+total,0.4+0.2*n/total));
    const names=packNames(docs,safeName(stem(it.name))),rows=[[T('Файл','File'),T('Сторінок','Pages'),T('Сторінки в пачці','Pages in the pack')]];
    const dir=rootH?await it.dir.h.getDirectoryHandle(it.sub,{create:true}):null;let done=0;
    for(const n of names)if(await packTaken(dir,n+'.pdf'))throw new Error(T('у підпапці вже є чужий файл «'+n+'.pdf», не перезаписую','the subfolder already has “'+n+'.pdf” made by another program, not overwriting'));
    /* документи з попереднього поділу, яких тепер немає: не видаляємо, а називаємо */
    const was=await packList(it),old=[];
    if(was&&dir)for(const m of (await was.text()).matchAll(/^\ufeff?"((?:[^"]|"")+\.pdf)";/gm)){const n=m[1].replace(/""/g,'"').replace(/^'(?=[=+\-@])/,'');if(!names.includes(n.slice(0,-4)))try{await dir.getFileHandle(n);old.push(n);}catch(e){}}
    for(let g=0;g<docs.length;g++){
      const r=await makePdf(docs[g],names[g],k=>say(T(' — документ ',' — document ')+(g+1)+T(' з ',' of ')+docs.length,0.6+0.4*(done+k+1)/total),stop);
      if(stopFlag)throw new Error('зупинено');
      const blob=new Blob([r.bytes],{type:'application/pdf'});
      if(dir)await putBlob(dir,names[g]+'.pdf',blob);else zip.file((it.rel?it.rel+'/':'')+it.sub+'/'+names[g]+'.pdf',blob);
      done+=docs[g].length;it.outB+=blob.size;rows.push([names[g]+'.pdf',docs[g].length,docs[g].map(p=>p.idx+1).join(' ')]);
    }
    /* перелік пишеться останнім: перервана пачка залишиться незробленою */
    const cell=v=>{let s=String(v);if(/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"';},csv=new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n'],{type:'text/csv'});
    if(dir)await putBlob(dir,PACK_LIST,csv);else zip.file((it.rel?it.rel+'/':'')+it.sub+'/'+PACK_LIST,csv);
    it.state='ok';
    it.note=T('документів: ','documents: ')+docs.length+T(', сторінок: ',', pages: ')+total+T(', аркушів вилучено: ',', sheets left out: ')+sheets+(backs?T(', порожніх зворотів аркушів вилучено: ',', empty backs of sheets left out: ')+backs:'')+(turned?T(', повернуто сторінок: ',', pages turned: ')+turned:'')+(lone.length?T('. Без сторінок після аркуша: ','. No pages after the sheet: ')+lone.map(x=>'«'+(x.qr||T('без назви','no name'))+'»').join(', '):'')+(old.length?T('. Лишилися від попереднього поділу, перевірте: ','. Left from the previous split, please check: ')+old.join(', '):'');
    return{docs:docs.length,bytes:it.outB};
  }finally{dropSrc(src);}
}
/* за бажанням: повернути рівно сторінки, де напрям тексту визначено впевнено */
async function turnUpright(list,say){
  if(!$('s-turn').checked)return 0;let i=0,n=0;
  for await(const r of ahead(list.length,k=>inspectItem(list[k]).catch(()=>null))){
    if(stopFlag)throw new Error('зупинено');
    const p=list[i++];if(r&&r.up){p.rot=r.up;n++;}say(i);await tick();
  }
  return n;
}
