const LANGS=['uk','en'];
let lang=(()=>{try{
  const q=new URLSearchParams(location.search).get('lang');if(LANGS.includes(q)){localStorage.setItem('sc_lang',q);return q;}
  const v=localStorage.getItem('sc_lang');if(LANGS.includes(v))return v;
  if(localStorage.getItem('tif2jpg'))return 'uk'; /* користувачі попередніх версій */
}catch(e){}return /^uk\b/i.test(navigator.language||'')?'uk':'en';})();
const T=(uk,en)=>lang==='en'?en:uk;
