function otsu(h,N){let sum=0;for(let i=0;i<256;i++)sum+=i*h[i];let sB=0,wB=0,best=0,t=128;for(let i=0;i<256;i++){wB+=h[i];if(!wB)continue;const wF=N-wB;if(!wF)break;sB+=i*h[i];const mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)*(mB-mF);if(v>best){best=v;t=i;}}return t;}
function grayOf(cv,max){
  const k=Math.min(1,max/Math.max(cv.width,cv.height)),w=Math.max(1,Math.round(cv.width*k)),h=Math.max(1,Math.round(cv.height*k));
  const [c,x]=canvas(w,h);x.imageSmoothingQuality='high';x.drawImage(cv,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,g=new Uint8Array(w*h);for(let i=0,p=0;i<g.length;i++,p+=4)g[i]=(d[p]*77+d[p+1]*150+d[p+2]*29)>>8;
  c.width=0;const hs=new Float64Array(256);for(let i=0;i<g.length;i++)hs[g[i]]++;
  return{g,w,h,k,t:otsu(hs,g.length)};
}
function cropBox(s,fr){
  const {g,w,h,t}=s;
  const rf=y=>{let c=0;const o=y*w;for(let x=0;x<w;x++)if(g[o+x]>t)c++;return c/w;};
  let top=0;while(top<h&&rf(top)<fr)top++;let bot=h-1;while(bot>top&&rf(bot)<fr)bot--;
  if(bot-top<h*0.2)return null;
  const cf=x=>{let c=0;for(let y=top;y<=bot;y++)if(g[y*w+x]>t)c++;return c/(bot-top+1);};
  let l=0;while(l<w&&cf(l)<fr)l++;let r=w-1;while(r>l&&cf(r)<fr)r--;
  if(r-l<w*0.2)return null;
  if(top<h*0.012&&l<w*0.012&&h-1-bot<h*0.012&&w-1-r<w*0.012)return null;
  let si=0,ni=0,so=0,no=0;
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const v=g[y*w+x];if(y>=top&&y<=bot&&x>=l&&x<=r){si+=v;ni++;}else{so+=v;no++;}}
  if(!no||si/ni-so/no<35)return null; /* фон має бути помітно темнішим за папір */
  const p=Math.round(Math.min(w,h)*0.006);
  return{x:l+p,y:top+p,w:r-l+1-2*p,h:bot-top+1-2*p,bg:Math.round(so/no)};
}
function skewAngle(s){
  const {g,w,h,t}=s,xs=[],ys=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(g[y*w+x]<=t){xs.push(x);ys.push(y);}
  const n=xs.length;if(n<300||n>g.length*0.3)return 0;
  const st=Math.max(1,Math.floor(n/50000)),D=w+h+4;
  const score=a=>{const r=a*Math.PI/180,c=Math.cos(r),sn=Math.sin(r),b=new Float64Array(2*D);for(let i=0;i<n;i+=st)b[Math.round(ys[i]*c-xs[i]*sn)+D]++;let v=0;for(let i=0;i<b.length;i++)v+=b[i]*b[i];return v;};
  let best=0,bs=score(0)*1.0001;
  for(let a=-8;a<=8.001;a+=0.5){const v=score(a);if(v>bs){bs=v;best=a;}}
  const c0=best;for(let a=c0-0.45;a<=c0+0.451;a+=0.05){const v=score(a);if(v>bs){bs=v;best=a;}}
  return Math.round(best*100)/100;
}
function rotateCanvas(cv,deg,fill){
  const r=-deg*Math.PI/180,c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
  const W=Math.round(cv.width*c+cv.height*s),H=Math.round(cv.width*s+cv.height*c),[o,x]=canvas(W,H);
  if(fill){x.fillStyle=fill;x.fillRect(0,0,W,H);}
  x.imageSmoothingQuality='high';x.translate(W/2,H/2);x.rotate(r);x.drawImage(cv,-cv.width/2,-cv.height/2);return o;
}
function cutCanvas(cv,b,k){const [c,x]=canvas(Math.max(1,Math.round(b.w/k)),Math.max(1,Math.round(b.h/k)));x.drawImage(cv,-Math.round(b.x/k),-Math.round(b.y/k));return c;}
/* повертає нове полотно (або те саме): знайти документ → виміряти нахил усередині → повернути → обрізати */
function geom(cv,e){
  if(!e.deskew&&!e.crop)return cv;
  let out=cv;const swap=c=>{if(out!==cv)out.width=0;out=c;};
  let box=null;
  if(e.crop){const s=grayOf(out,900);box=cropBox(s,0.3);if(box)box.k=s.k;}
  let rotated=false;
  if(e.deskew){
    const reg=box?cutCanvas(out,box,box.k):out,s=grayOf(reg,1200),a=skewAngle(s);if(reg!==out)reg.width=0;
    if(Math.abs(a)>=0.2){swap(rotateCanvas(out,a,box?'rgb('+box.bg+','+box.bg+','+box.bg+')':null));rotated=true;}
  }
  if(e.crop){
    if(rotated){const s=grayOf(out,900),b=cropBox(s,0.5);if(b)swap(cutCanvas(out,b,s.k));}
    else if(box)swap(cutCanvas(out,box,box.k));
  }
  return out;
}
