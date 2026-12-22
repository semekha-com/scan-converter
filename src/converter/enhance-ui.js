/* ================= покращення: події ================= */
let enhT=0;
function enhChanged(){drawPreview();saveSet();clearTimeout(enhT);enhT=setTimeout(()=>{if(sources.length)runOne();if(pItems.length)estimateSoon();},500);}
EIDS.forEach(k=>$(k).addEventListener('input',enhChanged));
function preset(v){Object.entries(v).forEach(([k,x])=>{const el=$('e-'+k);if(el.type==='checkbox')el.checked=x;else el.value=x;});enhChanged();}
$('e-doc').onclick=()=>preset({deskew:true,crop:true,auto:true,bright:0,contr:15,white:true,sharp:true,color:'gray'});
$('e-photo').onclick=()=>preset({deskew:false,crop:false,auto:true,bright:5,contr:10,white:false,sharp:true,color:'as'});
$('e-reset').onclick=()=>preset({deskew:false,crop:false,auto:false,bright:0,contr:0,white:false,sharp:false,color:'as'});

