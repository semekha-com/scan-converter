async function save(name,data){
  if(inClaude){
    if(!dl)return false;
    try{await dl.save({filename:name,data});return true;}catch(e){return false;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);return true;
}
const stem=n=>n.replace(/\.[^.]+$/,'');
/* віддати керування сторінці; на відміну від setTimeout, не сповільнюється у прихованій вкладці */
const tick=(()=>{const c=new MessageChannel(),q=[];c.port1.onmessage=()=>{const f=q.shift();if(f)f();};return()=>new Promise(r=>{q.push(r);c.port2.postMessage(0);});})();
const kb=b=>b>=1048576?(lang==='en'?(b/1048576).toFixed(1)+' MB':(b/1048576).toFixed(1).replace('.',',')+' МБ'):Math.max(1,Math.round(b/1024))+T(' КБ',' KB');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const pad=(i,n)=>String(i+1).padStart(n>99?3:n>9?2:1,'0');
const coll=new Intl.Collator('uk',{numeric:true,sensitivity:'base'});
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const pl=(n,a,b,c)=>{const m=n%10,h=n%100;return n+' '+(m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c);};
const enPl=(n,a,b)=>n+' '+(n===1?a:(b||a+'s'));
const nParts=n=>T(pl(n,'частина','частини','частин'),enPl(n,'part'));
const safeName=s=>s.replace(/[\\/:*?"<>|]/g,'').trim();
async function openPdf(file){await pdfjs();return pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,worker:pdfWk||undefined}).promise;}
