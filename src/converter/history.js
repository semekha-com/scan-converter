/* ================= історія ================= */
const HK='tif2jpg_hist',HMAX=300;
function hload(){try{return JSON.parse(localStorage.getItem(HK)||'[]');}catch(e){return [];}}
function hist(what,detail){
  if(!$('h-on').checked)return;
  const h=hload();h.unshift({t:Date.now(),what,detail});h.length=Math.min(h.length,HMAX);
  try{localStorage.setItem(HK,JSON.stringify(h));}catch(e){}hdraw();
}
function enhText(){const t=enhLabel(E());return t?T(' · покращення: ',' · enhancement: ')+t:'';}
const fmt=t=>new Date(t).toLocaleString(T('uk-UA','en-GB'),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
function hdraw(){
  const h=hload();$('hempty').hidden=!!h.length;$('htbl').hidden=!h.length;
  $('h-csv').disabled=!h.length;$('h-clr').disabled=!h.length;
  if(!h.length)disarm($('h-clr'));
  $('hlist').innerHTML=h.map(r=>'<tr><td>'+esc(fmt(r.t))+'</td><td><b>'+esc(whatL(r.what))+'</b></td><td>'+esc(r.detail)+'</td></tr>').join('');
  const b=document.querySelector('[data-view=history]');b.lastChild.textContent=T('Історія','History')+(h.length?' ('+h.length+')':'');
}
const armed=new Map();
function disarm(b){const s=armed.get(b);if(!s)return;clearTimeout(s.t);b.firstChild.nodeValue=T(s.uk,s.en);b.classList.remove('armed');armed.delete(b);}
function disarmAll(){for(const b of [...armed.keys()])disarm(b);}
function armConfirm(b,ukOrig,enOrig,ukAsk,enAsk,fn){
  if(armed.has(b)){disarm(b);fn();return;}
  b.firstChild.nodeValue=T(ukAsk,enAsk);b.classList.add('armed'); /* той самий текстовий вузол: переклад пам'ятає обидві мови */
  armed.set(b,{t:setTimeout(()=>disarm(b),4000),uk:ukOrig,en:enOrig});
}
$('h-on').addEventListener('change',saveSet);
$('h-clr').onclick=()=>{if(!hload().length)return;armConfirm($('h-clr'),'Очистити історію','Clear history','Точно очистити?','Confirm clear?',()=>{try{localStorage.removeItem(HK);}catch(e){}hdraw();});};
$('h-csv').onclick=async()=>{
  const h=hload();if(!h.length)return;
  const blob=await xlsx([{name:T('Історія','History'),w:[18,16,110],rows:[[T('Дата','Date'),T('Дія','Action'),T('Деталі','Details')]].concat(h.map(r=>[fmt(r.t),whatL(r.what),r.detail]))}]);
  save(T('історія_semekha-scan-converter_','semekha-scan-converter_history_')+today()+'.xlsx',blob);
};
function refreshAll(){example();modeUI();splitUI();drawPreview();$('o-pq').textContent=$('p-q').value;}
$('c-exp').onclick=async()=>{const ok=await save(T('semekha-scan-converter_налаштування.json','semekha-scan-converter_settings.json'),new Blob([JSON.stringify({app:'Semekha Scan Converter',version:VER,settings:getSet()},null,2)],{type:'application/json'}));$('cmsg').textContent=ok?T('Налаштування збережено у файл.','Settings saved to a file.'):'';};
$('c-imp').onclick=()=>$('c-file').click();
$('c-file').onchange=async()=>{
  const f=$('c-file').files[0];$('c-file').value='';if(!f)return;
  try{const j=JSON.parse(await f.text());const v=j.settings||j;delete v.view;applySet(v);saveSet();refreshAll();$('cmsg').textContent=T('Налаштування завантажено з «'+f.name+'».','Settings loaded from “'+f.name+'”.');}
  catch(e){$('cmsg').textContent=T('Це не файл налаштувань.','This is not a settings file.');}
};
$('c-rst').onclick=()=>armConfirm($('c-rst'),'Скинути до стандартних','Reset to defaults','Точно скинути?','Confirm reset?',()=>{const v={...DEF,'s-tpl':TPL_DEF[lang]};delete v.view;applySet(v);saveSet();refreshAll();$('cmsg').textContent=T('Налаштування скинуто до стандартних.','Settings reset to defaults.');});

