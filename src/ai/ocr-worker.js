/* потік розпізнавання: Tesseract з українською моделлю. Сторінка приходить сірим зображенням, назад іде TSV зі словами й місцями */
let M=null,api=null;
/* лінії таблиць псують розпізнавання: знаходимо їх, замальовуємо тлом і повертаємо місця — це межі клітинок.
   v: [x, y1, y2], h: [y, x1, x2] у точках */
function unrule(g,w,h,dpi){
  const R=20,W=w+1,I=new Float64Array(W*(h+1)),ink=new Uint8Array(w*h),bg=new Uint8Array(w*h);
  for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=g[y*w+x];I[(y+1)*W+x+1]=I[y*W+x+1]+s;}}
  for(let y=0;y<h;y++){const a=Math.max(0,y-R),b=Math.min(h,y+R+1);for(let x=0;x<w;x++){const c=Math.max(0,x-R),d=Math.min(w,x+R+1),m=(I[b*W+d]-I[a*W+d]-I[b*W+c]+I[a*W+c])/((b-a)*(d-c)),i=y*w+x;bg[i]=m;ink[i]=g[i]<m*.9?1:0;}}
  /* довгі тонкі відрізки вздовж рядків або стовпців. Розмитий жирний текст теж буває суцільним, тому дивимося, чи порожньо обабіч на кількох відстанях */
  const scan=(n,len,at,min,near,one)=>{
    const o=[],free=(a,q,d)=>{for(const k of near){const i=a+d*k;if(i>=0&&i<n&&ink[at(i,q)])return false;}return true;};
    for(let a=0;a<n;a++){let s=-1,e=-1,c=0;
      for(let b=0;b<=len+3;b++){
        if(b<len&&ink[at(a,b)]){if(s<0){s=b;c=0;}e=b;c++;}
        else if(s>=0&&b-e>3){
          if(e-s>=min&&c>=(e-s+1)*.9){let k=0,m=0;for(let q=s;q<=e;q+=2){m++;const l=free(a,q,-1),r=free(a,q,1);if(l&&r||one&&e-s>one&&(l||r))k++;}if(k>=m*.85)o.push([a,s,e]);}
          s=-1;}
      }}
    return o;
  };
  const hz=scan(h,w,(a,b)=>a*w+b,Math.round(dpi*.45),[Math.round(dpi/40),Math.round(dpi/24),Math.round(dpi/18)]),vt=scan(w,h,(a,b)=>b*w+a,Math.round(dpi*.2),[Math.round(dpi/24)],Math.round(dpi*.35));
  const wipe=(L,n,at)=>{for(const [a,s,e] of L)for(let b=s;b<=e;b++)for(let k=Math.max(0,a-3);k<=Math.min(n-1,a+3);k++){const i=at(k,b);g[i]=Math.max(g[i],bg[i]);}};
  wipe(hz,h,(a,b)=>a*w+b);wipe(vt,w,(a,b)=>b*w+a);
  /* сусідні відрізки — одна лінія */
  const join=L=>{const o=[];for(const [a,s,e] of L){const t=o.find(t=>Math.abs(t.a-a)<=5&&s<=t.e+20&&e>=t.s-20);if(t){t.a=a;t.sum+=a;t.n++;t.s=Math.min(t.s,s);t.e=Math.max(t.e,e);}else o.push({a,sum:a,n:1,s,e});}return o.map(t=>[Math.round(t.sum/t.n),t.s,t.e]);};
  return{h:join(hz),v:join(vt)};
}
/* клітинка, обрізана по чорнилу з невеликим полем; поодинокі цятки не рахуємо */
function tight(g,W,[x,y,w,h]){
  const n=new Uint32Array(256);let c=0,bg=255,k=0;for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){n[g[j*W+i]]++;c++;}
  for(let v=0,s=0;v<256;v++){s+=n[v];if(s>c/2){bg=v;break;}}
  const cx=new Uint16Array(w),cy=new Uint16Array(h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(g[(y+j)*W+x+i]<bg*.65){cx[i]++;cy[j]++;k++;}
  const a=cx.findIndex(v=>v>1),b=cx.findLastIndex(v=>v>1),d=cy.findIndex(v=>v>1),e=cy.findLastIndex(v=>v>1);if(k<12||a<0||d<0||b<=a||e<=d)return null;
  const P=9,x0=Math.max(x,x+a-P),y0=Math.max(y,y+d-P);return[x0,y0,Math.min(x+w,x+b+P)-x0,Math.min(y+h,y+e+P)-y0];
}
onmessage=async e=>{
  const {n,op,a}=e.data;
  try{
    if(op==='open'){
      M=await TesseractCore({wasmBinary:a.wasm,print(){},printErr(){},TesseractProgress(){}});
      M.FS.writeFile('ukr.traineddata',new Uint8Array(a.data));api=new M.TessBaseAPI();
      if(api.Init(null,'ukr',1))throw new Error('init');
      api.SetVariable('tessedit_pageseg_mode','6');api.SetVariable('user_defined_dpi',String(a.dpi));postMessage({n,r:1});return;
    }
    const px=new Uint8Array(a.g),grid=unrule(px,a.w,a.h,a.dpi||240),h=new TextEncoder().encode('P5\n'+a.w+' '+a.h+'\n255\n'),f=new Uint8Array(h.length+px.length);f.set(h);f.set(px,h.length);
    M.FS.writeFile('/input',f);if(api.SetImageFile(1,0)===1)throw new Error('image');
    /* окремі клітинки: спершу текст, далі числа, де можливі лише цифри */
    if(op==='cells'){
      const words=(a.words||[]).map(b=>{api.SetPageSegMode(6);api.SetRectangle(...b);return String(api.GetUTF8Text()||'').replace(/\s+/g,' ').trim();});
      api.SetVariable('tessedit_char_whitelist','0123456789., ');
      /* 7 — рядок, 8 — слово, 10 — один знак: самотню цифру режим рядка часто пропускає; 6 — число, перенесене в клітинці */
      const r=a.boxes.map(b0=>[false,true].flatMap(fit=>{const b=fit?tight(px,a.w,b0):b0,M=!b?[]:!fit?[7,10]:b[3]>a.dpi*.26?[6]:b[2]<b[3]*1.1?[10,8]:[7,8];
        return M.map(m=>{api.SetPageSegMode(m);api.SetRectangle(...b);return String(api.GetUTF8Text()||'').replace(/\s+/g,' ').trim();});}));
      api.SetVariable('tessedit_char_whitelist','');api.SetPageSegMode(6);postMessage({n,r:{r,words}});return;
    }
    api.Recognize(null);postMessage({n,r:{tsv:api.GetTSVText(),grid}});
  }catch(x){postMessage({n,err:String(x&&x.message||x)});}
};
