/* ================= гарячі клавіші ================= */
document.addEventListener('keydown',e=>{
  if(!$('modal').hidden)return;
  const k=e.key,mod=e.ctrlKey||e.metaKey;
  if(e.altKey&&!mod&&/^[1-6]$/.test(k)){e.preventDefault();view(VIEWS[+k-1]);return;}
  if(mod&&k.toLowerCase()==='o'){e.preventDefault();
    if(curView==='split-files')$('file').click();else if(curView==='pdf-files')$('pfile').click();else if(curView.endsWith('-dir')&&!busy)$('choose').click();return;}
  if(mod&&k==='Enter'){e.preventDefault();
    if(curView.endsWith('-dir')){if(!$('conv').disabled)$('conv').click();else if(!$('find').disabled)$('find').click();}
    else if(curView==='pdf-files'&&!$('pmake').disabled)$('pmake').click();
    else if(curView==='split-files'&&!$('all').disabled)$('all').click();return;}
  if(mod&&curView==='pdf-files'&&/^[zy]$/i.test(k)&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)){e.preventDefault();$(k.toLowerCase()==='y'||e.shiftKey?'predo':'pundo').click();return;}
  if(k==='Escape'){if(drag){dragEnd(false);return;}if(busy)$('stop').click();if(pBusy)$('pstop').click();}
});
[['choose','Ctrl+O'],['find','Ctrl+Enter'],['conv','Ctrl+Enter'],['f-add','Ctrl+O'],['p-add','Ctrl+O'],['pmake','Ctrl+Enter'],['all','Ctrl+Enter'],['pstop','Esc'],['pundo','Ctrl+Z'],['predo','Ctrl+Shift+Z']].forEach(([id,k])=>{$(id).title=($(id).title?$(id).title+' · ':'')+k;});
document.querySelectorAll('#nav [data-view]').forEach((b,i)=>b.title='Alt+'+(i+1));

