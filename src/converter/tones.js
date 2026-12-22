/* ================= покращення тонів і кольору ================= */
const EIDS=['e-deskew','e-crop','e-auto','e-bright','e-contr','e-white','e-sharp','e-color'];
function E(){return{deskew:$('e-deskew').checked,crop:$('e-crop').checked,auto:$('e-auto').checked,bright:+$('e-bright').value,contr:+$('e-contr').value,white:$('e-white').checked,sharp:$('e-sharp').checked,color:$('e-color').value};}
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
      blk=adaptive(g,W,H,Math.min(otsu(h,N)*0.6,80));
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

