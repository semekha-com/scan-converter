/* ================= огляд сторінки: порожня? як повернутий текст? ================= */
/* зв'язні темні плями: [{x,y,w,h,n,p}], p — точки (індекси) */
function blobs(dark,W,H,min,max){
  const seen=new Uint8Array(W*H),out=[],st=new Int32Array(W*H);
  for(let i=0;i<dark.length;i++){
    if(!dark[i]||seen[i])continue;
    let sp=0,x0=W,x1=0,y0=H,y1=0;const p=[];st[sp++]=i;seen[i]=1;let n=0;
    while(sp){
      const k=st[--sp],x=k%W,y=(k-x)/W;n++;if(n<=max)p.push(k);
      if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let b=y>0?-1:0;b<=(y<H-1?1:0);b++)for(let a=x>0?-1:0;a<=(x<W-1?1:0);a++){const q=k+b*W+a;if(dark[q]&&!seen[q]){seen[q]=1;st[sp++]=q;}}
    }
    if(n>=min)out.push({x:x0,y:y0,w:x1-x0+1,h:y1-y0+1,n,p});
  }
  return out;
}
/* темніше за середнє навколо на lim */
function darker(g,W,H,r,lim){
  const W1=W+1,I=new Float64Array(W1*(H+1)),out=new Uint8Array(W*H);
  for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){row+=g[y*W+x];I[(y+1)*W1+x+1]=I[y*W1+x+1]+row;}}
  for(let y=0;y<H;y++){const a=Math.max(0,y-r),b=Math.min(H,y+r+1);for(let x=0;x<W;x++){const l=Math.max(0,x-r),q=Math.min(W,x+r+1);
    if(g[y*W+x]<(I[b*W1+q]-I[a*W1+q]-I[b*W1+l]+I[a*W1+l])/((b-a)*(q-l))-lim)out[y*W+x]=1;}}
  return out;
}
/* порожня: немає нічого, крім пилу, тіні краю і дірок від діркопробивача. Самотній номер сторінки — вже не порожня */
function isBlank(cv){
  const {g,w,h}=grayOf(cv,900),hs=new Uint32Array(256);for(const v of g)hs[v]++;
  let c=0,med=0;while(med<255&&(c+=hs[med])<g.length/2)med++;
  if(med<110)return false;
  const ex=w*0.025,ey=h*0.025;let ink=0;
  for(const b of blobs(darker(g,w,h,24,28),w,h,10,0)){
    if(b.x<ex||b.y<ey||b.x+b.w>w-ex||b.y+b.h>h-ey)continue;
    const side=Math.max(b.w,b.h),round=Math.min(b.w,b.h)/side>0.8&&b.n/(b.w*b.h)>0.6,cx=b.x+b.w/2,cy=b.y+b.h/2;
    if(round&&side>=10&&side<=30&&Math.min(cx/w,1-cx/w,cy/h,1-cy/h)<0.1)continue;
    ink+=b.n;if(ink>=30)return false;
  }
  return true;
}
/* ---- напрям тексту: форма кожної літери порівнюється з літерами звичайних шрифтів у чотирьох поворотах ---- */
const GS=14,GN=GS*GS;
/* пляма → сітка GS×GS, середнє 0, довжина 1 */
function shape(b,W){
  const v=new Float32Array(GN),cnt=new Float32Array(GN);
  const on=new Uint8Array(b.w*b.h);for(const k of b.p){const x=k%W,y=(k-x)/W;on[(y-b.y)*b.w+x-b.x]=1;}
  const M=GS*2;for(let y=0;y<M;y++)for(let x=0;x<M;x++)v[(y>>1)*GS+(x>>1)]+=on[Math.min(b.h-1,Math.floor((y+0.5)*b.h/M))*b.w+Math.min(b.w-1,Math.floor((x+0.5)*b.w/M))];
  /* легке розмиття, щоб товщина штриха важила менше */
  for(let y=0;y<GS;y++)for(let x=0;x<GS;x++){let s=0,n=0;for(let a=-1;a<=1;a++)for(let q=-1;q<=1;q++){const Y=y+a,X=x+q;if(Y<0||X<0||Y>=GS||X>=GS)continue;const f=a||q?1:3;s+=v[Y*GS+X]*f;n+=f;}cnt[y*GS+x]=s/n;}
  let m=0;for(const z of cnt)m+=z;m/=GN;let l=0;for(let i=0;i<GN;i++){cnt[i]-=m;l+=cnt[i]*cnt[i];}
  l=Math.sqrt(l);if(l<1e-6)return null;for(let i=0;i<GN;i++)cnt[i]/=l;return cnt;
}
/* поворот сітки на 90° за годинниковою */
const turnShape=s=>{const o=new Float32Array(GN);for(let y=0;y<GS;y++)for(let x=0;x<GS;x++)o[x*GS+GS-1-y]=s[y*GS+x];return o;};
let glyphs=null;
function glyphSet(){
  if(glyphs)return glyphs;glyphs=[];
  const S=64,[c,x]=canvas(S*2,S*2);x.textBaseline='alphabetic';
  for(const font of ['serif','sans-serif','bold sans-serif','monospace'])for(const ch of 'абвгґдеєжзийклмнопрстуфхцчшщьюяАБВГДЕЄЖЗКЛМРСТУФЦЧЩЬЮЯabcdefghijkmnpqrtuvwyABCDEFGJKLMPQRTUVWY1234567890'){
    x.fillStyle='#fff';x.fillRect(0,0,S*2,S*2);x.fillStyle='#000';x.font=font.replace(/^(bold )?/,'$1'+S+'px ');x.fillText(ch,S/2,S*1.3);
    const d=x.getImageData(0,0,S*2,S*2).data,dark=new Uint8Array(S*S*4);for(let i=0;i<dark.length;i++)dark[i]=d[i*4]<128?1:0;
    const b=blobs(dark,S*2,S*2,20,S*S*4).sort((p,q)=>q.n-p.n)[0];if(!b)continue;
    const s=shape(b,S*2);if(s)glyphs.push({s,r:Math.log(b.w/b.h)});
  }
  c.width=0;return glyphs;
}
/* на скільки чвертей повернути за годинниковою, щоб текст став рівно; null — не певен */
function textTurn(cv){
  const {g,w,h}=grayOf(cv,1800),L=[];
  for(const b of blobs(darker(g,w,h,20,30),w,h,20,6000)){const a=Math.max(b.w,b.h),z=Math.min(b.w,b.h);if(a>=9&&a<=90&&z>=5&&a/z<3&&b.n/(b.w*b.h)<0.85&&b.n<=6000)L.push(b);}
  if(L.length<25)return null;
  const st=Math.max(1,L.length/350),G=glyphSet(),vote=[0,0,0,0];let used=0;
  for(let i=0;i<L.length;i+=st){
    const b=L[Math.floor(i)];let s=shape(b,w),r=Math.log(b.w/b.h);if(!s)continue;
    const best=[0,0,0,0];
    for(let t=0;t<4;t++){for(const q of G){if(Math.abs(q.r-r)>0.3)continue;let k=0;for(let j=0;j<GN;j++)k+=s[j]*q.s[j];if(k>best[t])best[t]=k;}s=turnShape(s);r=-r;}
    const o=[0,1,2,3].sort((a,z)=>best[z]-best[a]);if(best[o[0]]<0.8)continue;
    used++;vote[o[0]]+=Math.min(0.15,best[o[0]]-best[o[1]]);
  }
  const o=[0,1,2,3].sort((a,z)=>vote[z]-vote[a]);
  return used>=20&&vote[o[0]]>0.4&&vote[o[0]]>vote[o[1]]*1.5?o[0]:null;
}
/* аркуш-розділювач: назва з QR, '' — без назви, null — звичайна сторінка */
const SEP='SCSEP1\n';
/* чи є ділянка, густа, як QR-код: у тексті темного менше третини */
function maybeQr(cv){
  const {g,w,h,t}=grayOf(cv,450),B=12;let n=0,all=0;
  for(let y=0;y+B<=h;y+=B)for(let x=0;x+B<=w;x+=B){let d=0;for(let a=0;a<B;a++)for(let b=0;b<B;b++)if(g[(y+a)*w+x+b]<=t)d++;all++;if(d>B*B*0.33&&d<B*B*0.9)n++;}
  return n>all*0.025;
}
function sheetName(cv){
  const read=(d,w,h)=>jsQR(d,w,h,{inversionAttempts:'dontInvert'}),own=r=>{const t=new TextDecoder().decode(new Uint8Array(r.binaryData));return t.startsWith(SEP)?t.slice(SEP.length):null;};
  /* звичайній сторінці досить однієї спроби, схожій на аркуш — усі */
  const all=maybeQr(cv);
  for(const max of all?[900,1500]:[900]){
    const k=Math.min(1,max/Math.max(cv.width,cv.height)),w=Math.round(cv.width*k),h=Math.round(cv.height*k),[c,x]=canvas(w,h);
    x.imageSmoothingQuality='high';x.drawImage(cv,0,0,w,h);const r=read(x.getImageData(0,0,w,h).data,w,h);c.width=0;
    if(r)return own(r);
    if(k===1)break;
  }
  if(!all)return null;
  /* сірий або зашумлений скан: один поріг на всю сторінку */
  const {g,w,h,t}=grayOf(cv,700),d=new Uint8ClampedArray(w*h*4);for(let i=0,p=0;i<g.length;i++,p+=4){d[p]=d[p+1]=d[p+2]=g[i]>t?255:0;d[p+3]=255;}
  const r=read(d,w,h);return r?own(r):null;
}
