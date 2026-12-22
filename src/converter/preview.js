/* ================= попередній перегляд ================= */
let pvSrc=null,pvOut=null;
const pvByView={};
function clearPreview(v){
  const k=v||curView;
  if(pvByView[k]){pvByView[k].width=0;delete pvByView[k];}
  if(k===curView){pvSrc=null;pvOut=null;$('pvEmpty').hidden=false;$('pvBox').hidden=true;}
}
function syncPreview(){pvSrc=pvByView[curView]||null;pvOut=null;drawPreview();}
/* pic — полотно або зображення з рушія */
function setPreview(pic,v=curView){
  if(pvByView[v])return;const k=Math.min(1,1000/Math.max(pic.width,pic.height)),[c,cx]=canvas(Math.round(pic.width*k),Math.round(pic.height*k));
  cx.imageSmoothingQuality='high';cx.drawImage(pic,0,0,c.width,c.height);if(pic.close)pic.close();pvByView[v]=c;if(v===curView){pvSrc=c;drawPreview();}
}
function blit(id,src){const c=$(id);c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);}
function enhLabel(e){
  const p=[];if(e.deskew)p.push(T('вирівнювання','deskew'));if(e.crop)p.push(T('обрізання','crop'));if(e.auto)p.push(T('авто','auto'));if(e.bright)p.push(T('яскравість ','brightness ')+(e.bright>0?'+':'')+e.bright);if(e.contr)p.push(T('контраст ','contrast ')+(e.contr>0?'+':'')+e.contr);if(e.white)p.push(T('білий фон','white background'));if(e.sharp)p.push(T('різкість','sharpen'));if(e.color==='gray')p.push(T('сірий','greyscale'));if(e.color==='bw')p.push(T('ч/б','B/W'));
  return p.join(', ');
}
function drawPreview(){
  const e=E();
  $('o-bright').textContent=(e.bright>0?'+':'')+e.bright;$('o-contr').textContent=(e.contr>0?'+':'')+e.contr;
  $('enhSum').textContent=enhLabel(e)||T('вимкнено','off');
  if(!pvSrc){$('pvEmpty').hidden=false;$('pvBox').hidden=true;return;}$('pvEmpty').hidden=true;$('pvBox').hidden=false;
  const [c,cx]=canvas(pvSrc.width,pvSrc.height);cx.drawImage(pvSrc,0,0);
  const g=geom(c,e);enhance(g,e);if(g!==c)c.width=0;pvOut=g;
  blit('pvA',pvSrc);blit('pvB',pvOut);if(!$('modal').hidden){blit('mA',pvSrc);blit('mB',pvOut);}
}
let modalBack=null;
function closeModal(){
  if($('modal').hidden)return;
  $('modal').hidden=true;
  if(modalBack&&modalBack.isConnected)modalBack.focus();
  modalBack=null;
}
$('pvBig').onclick=()=>{if(!pvSrc)return;modalBack=document.activeElement||$('pvBig');$('modal').hidden=false;blit('mA',pvSrc);blit('mB',pvOut||pvSrc);$('mClose').focus();};
$('mClose').onclick=closeModal;
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeModal();});
document.addEventListener('keydown',e=>{
  if($('modal').hidden)return;
  if(e.key==='Escape'){e.preventDefault();closeModal();return;}
  if(e.key==='Tab'){
    const f=[...$('modal').querySelectorAll('button,[tabindex="0"]')].filter(x=>!x.disabled&&x.offsetParent!==null);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&(document.activeElement===first||!$('modal').contains(document.activeElement))){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&(document.activeElement===last||!$('modal').contains(document.activeElement))){e.preventDefault();first.focus();}
  }
});

