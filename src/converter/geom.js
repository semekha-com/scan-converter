/* сторінка фактично чорно-біла (скан у PDF тощо): майже немає кольору й півтонів */
function looksBW(cv){
  const k=Math.min(1,700/Math.max(cv.width,cv.height)),w=Math.max(1,Math.round(cv.width*k)),h=Math.max(1,Math.round(cv.height*k)),[c,x]=canvas(w,h);
  x.drawImage(cv,0,0,w,h);const d=x.getImageData(0,0,w,h).data,n=w*h;c.width=0;let mid=0,col=0;
  for(let p=0;p<d.length;p+=4){const r=d[p],g=d[p+1],b=d[p+2];if(Math.max(r,g,b)-Math.min(r,g,b)>24)col++;const v=(r*77+g*150+b*29)>>8;if(v>60&&v<195)mid++;}
  return col<n*0.003&&mid<n*0.12;
}

