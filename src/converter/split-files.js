/* ================= РОЗБИТИ: ОКРЕМІ ФАЙЛИ ================= */
const grid=$('grid'),status=$('status');
let pages=[],sources=[],obusy=false,oagain=false;
async function runOne(){
  if(obusy){oagain=true;return;}obusy=true;$('all').disabled=true;
  do{
    oagain=false;pages.forEach(p=>URL.revokeObjectURL(p.url));pages=[];drawOne();
    const s=S();let err='',all=0,lost=0;
    for(const f of sources){
      if(oagain)break;
      try{const c=await convert(f,ext(f.name),s.dpi,s.q,()=>true,async(i,n,blob,w,h,x)=>{
        let nm=tplName({'назва':stem(f.name),N:pad(i,n),'дата':today(),'папка':''}),r=nm+'.'+x,k=2;while(pages.some(p=>p.name===r))r=nm+'_'+(k++)+'.'+x;
        pages.push({name:r,blob,url:URL.createObjectURL(blob),w,h});status.textContent=f.name+T(': сторінка ',': page ')+(i+1)+T(' з ',' of ')+n+'…';grid.insertAdjacentHTML('beforeend',cardOne(pages.length-1));
      },()=>oagain,s.fmt,'split-files');
        all+=c.n;lost+=c.bad.length;if(c.bad.length)err+=T(' Не вийшли з «'+f.name+'»: ',' Failed in “'+f.name+'”: ')+badPages(c.bad)+'.';
      }catch(e){err+=T(' Помилка у «'+f.name+'»: ',' Error in “'+f.name+'”: ')+(e.message||e)+'.';}
    }
    if(!oagain){const t=pages.reduce((a,p)=>a+p.blob.size,0);status.textContent=(pages.length?T('Готово: сторінок — '+pages.length+', усього '+kb(t)+'.','Done: '+enPl(pages.length,'page')+', '+kb(t)+' in total.')+T(' Звірка: '+(all-lost)+' з '+all+'.',' Checked: '+(all-lost)+' of '+all+'.'):'')+err;}
  }while(oagain);
  obusy=false;$('all').disabled=!pages.length;$('clr').disabled=!sources.length;$('f-add').classList.toggle('pri',!pages.length);$('all').classList.toggle('pri',!!pages.length);
}
function addOne(files){
  const ok=[...files].filter(f=>ext(f.name));
  if(!ok.length){if(!pages.length)status.textContent=T('Потрібен файл TIFF або PDF.','A TIFF or PDF file is needed.');return;}
  clearPreview('split-files');sources.push(...ok);$('drop').classList.add('small');$('clr').disabled=false;runOne();
}
function cardOne(i){const p=pages[i];return `<div class="pg"><img loading="lazy" decoding="async" src="${p.url}" alt="${esc(p.name)}"><div><span>${esc(p.name)}</span><small>${p.w}×${p.h} px · ${kb(p.blob.size)}</small><button type="button" data-i="${i}">${T('Завантажити','Download')}</button></div></div>`;}
function drawOne(){grid.innerHTML=pages.map((p,i)=>cardOne(i)).join('');}
grid.addEventListener('click',async e=>{const b=e.target.closest('button[data-i]');if(b){const p=pages[+b.dataset.i];if(await save(p.name,p.blob))hist('Файли → сторінки',T('збережено ','saved ')+p.name+' ('+kb(p.blob.size)+')');}});
$('s-q').addEventListener('change',()=>{if(sources.length)runOne();});
$('s-fmt').addEventListener('change',()=>{if(sources.length)runOne();});
$('s-tpl').addEventListener('change',()=>{if(sources.length)runOne();});
$('f-add').onclick=()=>$('file').click();
$('all').onclick=async()=>{
  if(!pages.length||obusy)return;$('all').disabled=true;await lib('jszip');
  const z=new JSZip();pages.forEach(p=>z.file(p.name,p.blob));
  const names=[...new Set(sources.map(f=>stem(f.name)))],zn=names.length===1?names[0]+T('_сторінки.zip','_pages.zip'):T('сторінки.zip','pages.zip');
  if(await save(zn,await z.generateAsync({type:'blob'})))hist('Файли → сторінки',sources.map(f=>f.name).join(', ')+' → '+T(pages.length+' стор. у ',enPl(pages.length,'page')+' in ')+zn+' · '+S().dpi+' dpi, '+({jpg:'JPEG',png:'PNG',auto:'JPEG/PNG'})[S().fmt]+enhText());
  $('all').disabled=false;
};
$('clr').onclick=()=>{if(obusy)return;pages.forEach(p=>URL.revokeObjectURL(p.url));pages=[];sources=[];grid.innerHTML='';status.textContent='';$('drop').classList.remove('small');$('clr').disabled=true;$('all').disabled=true;$('f-add').classList.add('pri');$('all').classList.remove('pri');clearPreview('split-files');};

