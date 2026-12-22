/* ================= мова: застосування й перемикання ================= */
function applyLang(l){
  disarmAll();
  const prev=lang;lang=l;try{localStorage.setItem('sc_lang',l);}catch(e){}
  document.documentElement.lang=l;i18nDom(document.body);
  /* стандартні значення, які користувач не змінював, — мовою інтерфейсу */
  if($('s-tpl').value===TPL_DEF[prev]&&prev!==l){$('s-tpl').value=TPL_DEF[l];saveSet();}
  DEF['s-tpl']=TPL_DEF[l];
  const sk={uk:'архів, archive',en:'archive'};if($('s-skip').value===sk[prev]&&prev!==l){$('s-skip').value=sk[l];saveSet();}DEF['s-skip']=sk[l];
  const dn={uk:'документ',en:'document'};if($('p-name').value===dn[prev])$('p-name').value=dn[l];
  document.querySelectorAll('[data-tpl]').forEach(b=>{if(!b.dataset.uk)b.dataset.uk=b.dataset.tpl;b.dataset.tpl=l==='en'?b.dataset.uk.replace('{назва}','{name}').replace('{дата}','{date}'):b.dataset.uk;});
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===l)));$('s-lang').value=l;
  netTexts();modeText();
  if(!rootH&&!rootFiles)$('root').textContent=T('Папку не обрано','No folder chosen');
  $('rootSub').textContent=rootSubText();
  if($('last').textContent)$('last').textContent=$('last').textContent.replace(/^(Остання|Last): /,T('Остання: ','Last: '));
}
function setLang(l){
  if(!LANGS.includes(l)||l===lang)return;
  applyLang(l);refreshAll();hdraw();drawPages();drawOne();draw();autoInfo();
  view(curView);
  if(!pBusy)$('pmsg').textContent='';$('qrMsg').textContent='';
  if(pItems.length&&!pBusy)estimateSoon();
}
document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>setLang(b.dataset.lang));
$('s-lang').onchange=()=>setLang($('s-lang').value);

