/* вхід фонового потоку: бібліотеки UTIF і jsQR додано перед цим кодом */
self.onmessage=async e=>{
  const {n,op,a}=e.data;
  try{
    const r=await OPS[op](a),tr=[];if(r&&r.pv)tr.push(r.pv);if(r&&r.bytes)tr.push(r.bytes.buffer);
    postMessage({n,r},tr);
  }catch(x){postMessage({n,err:String(x&&x.message||x)});}
};
