/* потік розпізнавання: Tesseract з українською моделлю. Сторінка приходить сірим зображенням, назад іде TSV зі словами й місцями */
let M=null,api=null;
onmessage=async e=>{
  const {n,op,a}=e.data;
  try{
    if(op==='open'){
      M=await TesseractCore({wasmBinary:a.wasm,print(){},printErr(){},TesseractProgress(){}});
      M.FS.writeFile('ukr.traineddata',new Uint8Array(a.data));api=new M.TessBaseAPI();
      if(api.Init(null,'ukr',1))throw new Error('init');
      api.SetVariable('tessedit_pageseg_mode','6');api.SetVariable('user_defined_dpi',String(a.dpi));postMessage({n,r:1});return;
    }
    const h=new TextEncoder().encode('P5\n'+a.w+' '+a.h+'\n255\n'),f=new Uint8Array(h.length+a.g.byteLength);f.set(h);f.set(new Uint8Array(a.g),h.length);
    M.FS.writeFile('/input',f);if(api.SetImageFile(1,0)===1)throw new Error('image');
    api.Recognize(null);postMessage({n,r:api.GetTSVText()});
  }catch(x){postMessage({n,err:String(x&&x.message||x)});}
};
