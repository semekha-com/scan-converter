/* сторінка фактично чорно-біла (скан у PDF тощо): майже немає кольору й півтонів */
function looksBW(cv){
  const k=Math.min(1,700/Math.max(cv.width,cv.height)),w=Math.max(1,Math.round(cv.width*k)),h=Math.max(1,Math.round(cv.height*k)),[c,x]=canvas(w,h);
  x.drawImage(cv,0,0,w,h);const d=x.getImageData(0,0,w,h).data,n=w*h;c.width=0;let mid=0,col=0;
  for(let p=0;p<d.length;p+=4){const r=d[p],g=d[p+1],b=d[p+2];if(Math.max(r,g,b)-Math.min(r,g,b)>24)col++;const v=(r*77+g*150+b*29)>>8;if(v>60&&v<195)mid++;}
  return col<n*0.003&&mid<n*0.12;
}

/* ================= покращення тонів і кольору ================= */
const tonesNoop=e=>!e.auto&&!e.bright&&!e.contr&&!e.white&&!e.sharp&&e.color==='as';
function adaptive(g,W,H,low){
  const W1=W+1,I=new Uint32Array(W1*(H+1)),out=new Uint8Array(W*H),r=Math.max(8,Math.round(Math.min(W,H)/48));
  for(let y=0;y<H;y++){let row=0;const a=(y+1)*W1,b=y*W1;for(let x=0;x<W;x++){row+=g[y*W+x];I[a+x+1]=I[b+x+1]+row;}}
  for(let y=0;y<H;y++){const y0=Math.max(0,y-r),y1=Math.min(H,y+r+1);
    for(let x=0;x<W;x++){const x0=Math.max(0,x-r),x1=Math.min(W,x+r+1),c=(x1-x0)*(y1-y0),sum=(I[y1*W1+x1]-I[y0*W1+x1]-I[y1*W1+x0]+I[y0*W1+x0])>>>0,i=y*W+x,v=g[i];
      out[i]=(v*c<sum*0.85||v<low)?1:0;}}
  return out;
}
function sharpen(g,W,H){const s=g.slice(),a=0.6;for(let y=1;y<H-1;y++){let i=y*W+1;for(let x=1;x<W-1;x++,i++){const v=s[i];g[i]=v+a*(4*v-s[i-1]-s[i+1]-s[i-W]-s[i+W]);}}}
/* змінює полотно; true — результат чорно-білий */
function enhance(cv,e,forceBW){
  const bw=forceBW||e.color==='bw';
  if(tonesNoop(e)&&!bw)return false;
  const W=cv.width,H=cv.height,cx=cv.getContext('2d',{willReadFrequently:true}),img=cx.getImageData(0,0,W,H),d=img.data,N=W*H;
  const gray=e.color!=='as'||bw;let isBW=false;
  let lo=0,hi=255;
  if(e.auto){
    const h=new Uint32Array(256);let cnt=0;
    for(let i=0;i<d.length;i+=16){h[(d[i]*77+d[i+1]*150+d[i+2]*29)>>8]++;cnt++;}
    let c=0;for(lo=0;lo<255;lo++){c+=h[lo];if(c>cnt*0.005)break;}
    c=0;for(hi=255;hi>0;hi--){c+=h[hi];if(c>cnt*0.03)break;}
    if(hi-lo<60){lo=0;hi=255;}
  }
  const k=Math.tan((e.contr/100+1)*Math.PI/4),b=e.bright*1.6,lut=new Uint8ClampedArray(256);
  for(let v=0;v<256;v++){let x=(v-lo)*255/(hi-lo);x=(x-128)*k+128+b;if(e.white&&x>=222)x=255;lut[v]=x;}
  if(gray){
    const g=new Uint8ClampedArray(N);
    for(let i=0,p=0;i<N;i++,p+=4)g[i]=lut[(d[p]*77+d[p+1]*150+d[p+2]*29)>>8];
    if(e.sharp&&!bw)sharpen(g,W,H);
    let blk=null;isBW=bw;
    if(bw){
      const h=new Float64Array(256);for(let i=0;i<N;i++)h[g[i]]++;
      /* не нижче 40: інакше на чисто чорно-білій сторінці великі чорні ділянки стають порожнистими */
      blk=adaptive(g,W,H,Math.max(40,Math.min(otsu(h,N)*0.6,80)));
      let dark=0;for(let i=0;i<N;i++)dark+=blk[i];
      if(dark>N*0.45&&!forceBW)isBW=false; /* схоже на фото — лишаємо відтінки сірого */
    }
    for(let i=0,p=0;i<N;i++,p+=4){const v=isBW?(blk[i]?0:255):g[i];d[p]=d[p+1]=d[p+2]=v;}
  }else{
    for(let p=0;p<d.length;p+=4){d[p]=lut[d[p]];d[p+1]=lut[d[p+1]];d[p+2]=lut[d[p+2]];}
    if(e.white)for(let p=0;p<d.length;p+=4)if(d[p]>235&&d[p+1]>235&&d[p+2]>235)d[p]=d[p+1]=d[p+2]=255;
    if(e.sharp){const ch=new Uint8ClampedArray(N);for(let c=0;c<3;c++){for(let i=0;i<N;i++)ch[i]=d[i*4+c];sharpen(ch,W,H);for(let i=0;i<N;i++)d[i*4+c]=ch[i];}}
  }
  cx.putImageData(img,0,0);return gray?isBW:false;
}
const deflateOK=typeof CompressionStream!=='undefined';
async function deflate(u8){const s=new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'));return new Uint8Array(await new Response(s).arrayBuffer());}
function packBW(cv){const W=cv.width,H=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,rb=(W+7)>>3,o=new Uint8Array(rb*H);for(let y=0;y<H;y++){let p=y*W*4;const r=y*rb;for(let x=0;x<W;x++,p+=4)if(d[p]>127)o[r+(x>>3)]|=128>>(x&7);}return o;}
/* 1-бітний PNG (як факс-TIFF, але PNG) */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function chunk(type,data){const o=new Uint8Array(12+data.length),v=new DataView(o.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)o[4+i]=type.charCodeAt(i);o.set(data,8);v.setUint32(8+data.length,crc32(o.subarray(4,8+data.length)));return o;}
async function png1(cv,dpi){
  const W=cv.width,H=cv.height,bits=packBW(cv),rb=(W+7)>>3,raw=new Uint8Array((rb+1)*H);
  for(let y=0;y<H;y++)raw.set(bits.subarray(y*rb,(y+1)*rb),y*(rb+1)+1);
  const ih=new Uint8Array(13),iv=new DataView(ih.buffer);iv.setUint32(0,W);iv.setUint32(4,H);ih[8]=1;ih[9]=0;
  const ph=new Uint8Array(9),pv=new DataView(ph.buffer),ppm=Math.round((dpi||200)/0.0254);pv.setUint32(0,ppm);pv.setUint32(4,ppm);ph[8]=1;
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('pHYs',ph),chunk('IDAT',await deflate(raw)),chunk('IEND',new Uint8Array(0))],{type:'image/png'});
}
async function bwOut(r){const bits=await deflate(packBW(r.cv));const o={type:'bw',bytes:bits,w:r.cv.width,h:r.cv.height,pw:r.pw,ph:r.ph,rot:0,size:bits.length};r.cv.width=0;return o;}
const ORI={1:0,3:2,6:1,8:3};
