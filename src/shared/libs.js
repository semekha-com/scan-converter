const GLB={utif:'UTIF',jszip:'JSZip',pdf:'pdfjsLib',pdfw:'pdfjsWorker',pdflib:'PDFLib'};
let EMB={};try{EMB=JSON.parse($('libs').textContent||'{}');}catch(e){}
const offline=Object.keys(GLB).every(k=>EMB[k])&&typeof DecompressionStream!=='undefined';
