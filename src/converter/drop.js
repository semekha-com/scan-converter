/* ================= перетягування ================= */
function dropZone(zone,input,handler){
  input.onchange=()=>{handler(input.files);input.value='';};
  zone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click();}});
  ['dragenter','dragover'].forEach(t=>zone.addEventListener(t,e=>{e.preventDefault();zone.classList.add('over');}));
  ['dragleave','drop'].forEach(t=>zone.addEventListener(t,e=>{e.preventDefault();zone.classList.remove('over');}));
  zone.addEventListener('drop',e=>handler(e.dataTransfer.files));
}
dropZone($('drop'),$('file'),addOne);
dropZone($('pdrop'),$('pfile'),addPdfFiles);
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{
  e.preventDefault();if(e.target.closest('.drop'))return;
  if(curView==='split-files')addOne(e.dataTransfer.files);else if(curView==='pdf-files')addPdfFiles(e.dataTransfer.files);
});

