/* ================= сторінки PDF: скасування, перетягування, двосторонній скан, перевірка ================= */
let pUndo=[],pRedo=[];
const pSnap=()=>pItems.map(it=>[it,it.rot,it.cut]);
function pRestore(s){pItems=s.map(([it,r,c])=>{it.rot=r;it.cut=c;return it;});}
/* кожна зміна списку йде через pChange: так її завжди можна скасувати */
function pChange(fn){pUndo.push(pSnap());if(pUndo.length>200)pUndo.shift();pRedo=[];fn();}
function pStep(from,to){
  if(pBusy||!from.length)return;const btn=document.activeElement;
  to.push(pSnap());pRestore(from.pop());drawPages();thumbs();estimateSoon();
  if(btn&&btn.disabled)$(btn.id==='pundo'?'predo':'pundo').focus();
}
$('pundo').onclick=()=>pStep(pUndo,pRedo);
$('predo').onclick=()=>pStep(pRedo,pUndo);
/* блокування панелей на час роботи */
function pLock(on){
  pBusy=on;$('pstop').hidden=!on;
  document.querySelectorAll('#nav button,#tb-pdf button:not(#pstop),#ptools button,#duplex button,#pfound button').forEach(b=>b.disabled=on);
  if(!on)drawPages();
}

/* ---- перетягування: мишею одразу, пальцем — після утримання ---- */
let drag=null;
function dragAt(x,y){
  let best=null,bd=1e9;
  [...$('pages').children].forEach((c,i)=>{const r=c.getBoundingClientRect(),dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom),d=dx+dy*3;if(d<bd){bd=d;best={i,after:x>r.left+r.width/2};}});
  return best?best.i+(best.after?1:0):0;
}
function dragMark(){
  const L=[...$('pages').children];L.forEach(c=>c.classList.remove('to-l','to-r'));
  if(!drag||!drag.on||drag.to===drag.i||drag.to===drag.i+1)return;
  if(drag.to<L.length)L[drag.to].classList.add('to-l');else L[L.length-1].classList.add('to-r');
}
function dragStart(){drag.on=true;drag.el.classList.add('drag');document.body.classList.add('dragging');drag.to=dragAt(drag.x,drag.y);dragMark();dragScroll();}
/* біля краю екрана сторінка прокручується сама */
function dragScroll(){
  if(!drag||!drag.on)return;const m=60,v=drag.y<m?-(m-drag.y)/4:drag.y>innerHeight-m?(drag.y-innerHeight+m)/4:0;
  if(v){let e=$('pages');while(e&&!(e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY)))e=e.parentElement;(e||document.scrollingElement).scrollBy(0,v);drag.to=dragAt(drag.x,drag.y);dragMark();}
  setTimeout(dragScroll,16);
}
function dragEnd(drop){
  if(!drag)return;const d=drag;clearTimeout(d.t);drag=null;d.el.classList.remove('drag');document.body.classList.remove('dragging');dragMark();
  if(!drop||!d.on||pBusy||d.to===d.i||d.to===d.i+1)return;
  pChange(()=>{const [it]=pItems.splice(d.i,1);pItems.splice(d.to>d.i?d.to-1:d.to,0,it);});
  drawPages();estimateSoon();
}
$('pages').addEventListener('pointerdown',e=>{
  const th=e.target.closest('.th');if(!th||pBusy||e.button||drag)return;const el=th.parentElement;
  drag={el,i:[...$('pages').children].indexOf(el),x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,on:false,id:e.pointerId};
  if(e.pointerType!=='mouse')drag.t=setTimeout(()=>{if(drag)dragStart();},350);else drag.mouse=true;
});
document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;drag.x=e.clientX;drag.y=e.clientY;const far=Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)>6;
  if(!drag.on){if(!far)return;if(drag.mouse)dragStart();else dragEnd(false);return;}
  drag.to=dragAt(drag.x,drag.y);dragMark();
});
document.addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.id)dragEnd(true);});
document.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id)dragEnd(false);});
$('pages').addEventListener('touchmove',e=>{if(drag&&drag.on)e.preventDefault();},{passive:false});
$('pages').addEventListener('contextmenu',e=>{if(drag)e.preventDefault();});
$('pages').addEventListener('dragstart',e=>e.preventDefault());

/* ---- двосторонній скан: спершу всі лицьові, потім усі зворотні ---- */
/* скільки лицьових; 0 — порівну не ділиться */
function duplexHalf(){
  const n=pItems.length,set=[...new Set(pItems.map(i=>i.src))];
  if(set.length===2){const a=pItems.findIndex(i=>i.src!==pItems[0].src);if(pItems.slice(a).every(i=>i.src!==pItems[0].src))return a*2===n?a:0;}
  return n%2?0:n/2;
}
function duplexUI(){
  if($('duplex').hidden)return;const n=pItems.length,h=duplexHalf();
  $('dupInfo').textContent=!n?T('Додайте файли.','Add files.'):h?T('Лицьові — сторінки 1–'+h+', зворотні — '+(h+1)+'–'+n+'.','Fronts are pages 1–'+h+', backs are pages '+(h+1)+'–'+n+'.'):T('Лицьових і зворотних сторінок має бути порівну. Проскануйте й порожні звороти, їх можна вилучити потім.','There must be as many backs as fronts. Scan the empty backs too, you can remove them later.');
  $('dupGo').disabled=!h||pBusy;
}
$('pduplex').onclick=()=>{const o=$('duplex').hidden;$('duplex').hidden=!o;$('pduplex').setAttribute('aria-expanded',String(o));duplexUI();};
$('dupGo').onclick=()=>{
  const h=duplexHalf();if(!h||pBusy)return;
  pChange(()=>{const f=pItems.slice(0,h),b=pItems.slice(h);if($('dupRev').value==='rev')b.reverse();pItems=f.flatMap((x,i)=>[x,b[i]]);});
  $('duplex').hidden=true;$('pduplex').setAttribute('aria-expanded','false');drawPages();estimateSoon();$('pundo').focus();
  $('pmsg').textContent=T('Сторінки складено парами: лицьова, зворотна. Перевірте порядок; якщо не так — «Скасувати».','Pages are paired: front, back. Check the order; if it is wrong, press “Undo”.');
};

/* ---- пошук порожніх і перевернутих ---- */
const isTurned=it=>!!it.seen&&it.seen.up!==null&&it.seen.up!==it.rot;
const isEmpty=it=>!!it.seen&&it.seen.blank;
async function inspectItem(it){
  const s=it.src;if(s.kind!=='pdf')return engine('inspect',{src:s,idx:it.idx});
  const {cv}=await renderItem({...it,rot:0},150);return engine('inspect',{cv});
}
$('pcheck').onclick=async()=>{
  if(pBusy||!pItems.length)return;pLock(true);pStop=false;
  const todo=pItems.filter(it=>!it.seen);let i=0,bad=0;
  try{
    for await(const r of ahead(todo.length,k=>inspectItem(todo[k]).catch(()=>null))){
      if(pStop)break;if(r)todo[i].seen=r;else bad++;i++;
      $('pmsg').textContent=T('Перевіряю сторінки: ','Checking pages: ')+i+T(' з ',' of ')+todo.length;$('pprog').hidden=false;$('pprog').firstElementChild.style.width=Math.round(i/todo.length*100)+'%';$('pprog').setAttribute('aria-valuenow',String(Math.round(i/todo.length*100)));await tick();
    }
  }finally{
    pLock(false);$('pprog').hidden=true;
    const e=pItems.filter(isEmpty).length,t=pItems.filter(isTurned).length;
    $('pmsg').textContent=(pStop?T('Зупинено. ','Stopped. '):'')+(e||t?T('Знайдено порожніх: '+e+', повернутих: '+t+'. Подивіться позначені сторінки й вирішіть.','Found empty: '+e+', turned: '+t+'. Look at the marked pages and decide.'):T('Порожніх і повернутих сторінок не знайдено.','No empty or turned pages found.'))+(bad?T(' Не вдалося перевірити: ',' Could not check: ')+bad+'.':'');
    if(estPending&&pItems.length)estimateSoon();
  }
};
function foundUI(){
  const e=pItems.filter(isEmpty).length,t=pItems.filter(isTurned).length;
  $('pfound').hidden=!e&&!t;$('pdelb').hidden=!e;$('pturn').hidden=!t;$('pdelb').disabled=$('pturn').disabled=pBusy;
  $('pdelb').textContent=T('Вилучити порожні: ','Remove empty: ')+e;$('pturn').textContent=T('Повернути рівно: ','Turn upright: ')+t;
}
$('pdelb').onclick=()=>{if(pBusy)return;pChange(()=>{pItems=pItems.filter(it=>!isEmpty(it));});drawPages();estimateSoon();$('pundo').focus();};
$('pturn').onclick=()=>{if(pBusy)return;pChange(()=>pItems.forEach(it=>{if(isTurned(it))it.rot=it.seen.up;}));drawPages();estimateSoon();$('pundo').focus();};
const pageMark=it=>isEmpty(it)?`<b class="mk">${T('Порожня?','Empty?')}</b>`:isTurned(it)?`<b class="mk">${T('Повернута?','Turned?')}</b>`:'';
/* стан кнопок і панелей після кожного перемальовування */
function pagesUI(){
  const n=pItems.length;$('ptools').hidden=!n&&!pUndo.length&&!pRedo.length;
  $('pundo').disabled=pBusy||!pUndo.length;$('predo').disabled=pBusy||!pRedo.length;
  $('pduplex').disabled=pBusy||n<2;$('pcheck').disabled=pBusy||!n;
  if(n<2&&!$('duplex').hidden){$('duplex').hidden=true;$('pduplex').setAttribute('aria-expanded','false');}
  duplexUI();foundUI();packInfo();
}
