/* ================= рядки таблиці без ШІ ================= */
/* Стовпці беремо з ліній таблиці, а без них — із заголовка. Де кількість, ціна й сума, вирішує арифметика:
   кількість × ціна = сума. Виправлене число приймаємо лише тоді, коли з ним рядок сходиться; інакше лишаємо прочитане, і рядок чекає людини */
const THEAD={name:/назв|найм|товар|послуг|робіт|роботи|опис|зміст/i,unit:/^\(?од\b|^од[.,\s]|одиниц|вимір/i,code:/^код|артик|уктз/i,qty:/к[іи]л[ьі-]|к-?ть|к-с?ть|кількі|обсяг/i,price:/ц[іи]на|тариф/i,sum:/сума|варт[іи]сть/i};
const TEND=/^[^а-яіїєґ\d]*(?:раз[оa]м|вс[ьб]?[оa]го|ус[ьб]ого|підсумок|сума\s+пдв|п[іi]?дв\b|до\s+(?:сплати|оплати)|загальна|у\s+тому\s+числі|в\s+т\.?\s*ч)/i;
const UNIT=/^(?:шт|штук[аи]?|кг|г|гр|т|тн|тонн?а?|л|м|м2|м3|м²|м³|кв\.?м|куб\.?м|пог\.?м|м\.?п|км|посл|послуг[аи]?|уп|упак|пач|ящ|рул|компл|к-т|пар[аи]?|год|міс|діб|доба|рейс|бут|мішок|відро|набір|лист|арк|грн|од)\.?$/i;
const mid=(a,b)=>(a+b)/2;
/* слова клітинки по порядку читання: рядок за рядком, зліва направо */
const inOrder=ws=>{const y=w=>mid(w.b[1],w.b[3]),o=[];for(const w of [...ws].sort((a,b)=>y(a)-y(b))){const l=o[o.length-1];if(l&&y(w)-l.y<.0065)l.w.push(w);else o.push({y:y(w),w:[w]});}return o.flatMap(l=>l.w.sort((a,b)=>a.b[0]-b.b[0]));};
const cell=ws=>inOrder(ws).map(w=>w.t).join(' ').replace(/^[\s|[\](){}!:;,.'’_—-]+|[\s|[\](){}!:;'’_—-]+$/g,'').trim();
/* можливі прочитання числа: [значення, ціна сумніву]. Нуль — надруковане саме так.
   dec — скільки знаків після коми в цьому стовпці: якщо в сусідів вона є, а тут немає, кому, мабуть, не розпізнано */
function readings(s,money,dec){
  const o=new Map(),put=(v,c)=>{if(isFinite(v)&&v>0&&(!o.has(v)||o.get(v)>c))o.set(v,c);};
  const t=s.replace(/[|[\](){}'’_]/g,'').replace(/[.,:;\s]+$/,'').trim();if(!t)return[];
  if(/^(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d+)?$/.test(t)){const n=num(t),pt=/[.,]\d/.test(t);if(pt||!money||!dec)put(n,pt?money&&!/[.,]\d\d$/.test(t)?.5:0:dec?1.5:money?.4:0);}
  let c=0;const z=t.replace(/[ОоOoОQ]/g,()=>{c=1;return'0';}).replace(/[ЗзЭ]/g,()=>{c=1;return'3';}).replace(/б/g,()=>{c=1;return'6';}).replace(/[ІіIl!]/g,()=>{c=1;return'1';}).replace(/В/g,()=>{c=1;return'8';});
  if(/[а-яіїєґa-z]/i.test(z))return[...o];
  const d=z.replace(/\D/g,'');if(!d||d.length>12)return[...o];
  const m=/^(.*)[.,:;](\d{1,4})$/.exec(z);if(m)put(+(m[1].replace(/\D/g,'')||'0')+'.'+m[2]-0,c+.6);
  if(money){if(d.length>2)put(+d/100,c+1);}else{put(+d,c+1);if(dec&&d.length>1)put(+d/10**dec,c+1);}
  return[...o];
}
/* скільки знаків після коми в більшості чисел стовпця */
function decimals(list,money){
  const n=new Map();let all=0;for(const s of list){const t=s.trim();if(!/\d/.test(t))continue;all++;const m=/\d[.,](\d{1,4})\D*$/.exec(t);if(m)n.set(m[1].length,(n.get(m[1].length)||0)+1);}
  const b=[...n].sort((a,b)=>b[1]-a[1])[0];return b&&(money||b[0]===3)&&b[1]>=all*.2?b[0]:0;
}
/* ціну часто округлюють, тож сума може трохи відрізнятися; таке прочитання приймаємо, але рядок позначаємо */
const exact=(q,p,s)=>Math.abs(q*p-s)<.0101,fits=(q,p,s)=>Math.abs(q*p-s)<=Math.max(.0101,Math.abs(q)*.0051);
/* найменш сумнівна трійка, у якій усе сходиться; дві різні однаково сумнівні — не знаємо */
function triple(Q,P,S){
  let b=null,tie=false;
  for(const [q,a] of Q)for(const [p,e] of P)for(const [s,f] of S)if(fits(q,p,s)){const c=a+e+f+(exact(q,p,s)?0:.9);if(!b||c<b.c-1e-9){b={q,p,s,c};tie=false;}else if(Math.abs(c-b.c)<1e-9&&(b.q!==q||b.p!==p||b.s!==s))tie=true;}
  return b&&!tie?b:null;
}
const merge=(L,e)=>{const o=[];for(const x of [...L].sort((a,b)=>a-b))if(!o.length||x-o[o.length-1]>e)o.push(x);else o[o.length-1]=mid(x,o[o.length-1]);return o;};
/* одна сторінка. prev — ролі стовпців попередньої сторінки, якщо таблиця продовжується */
function tablePage(L,prev){
  const G=L.grid||{h:[],v:[]},Y=l=>mid(l.words[0].b[1],l.words[l.words.length-1].b[3]);
  const hits=l=>{const o=new Set();for(const w of l.words)for(const k in THEAD)if(THEAD[k].test(w.t))o.add(k);return o;};
  /* заголовок може займати кілька рядків тексту */
  let hs=-1,he=-1;
  for(let i=0;i<L.length&&hs<0;i++){
    if(hits(L[i]).size<2)continue;const all=new Set();let n=0;
    for(let j=i;j<Math.min(L.length,i+4);j++){const h=hits(L[j]);if(j>i&&(!h.size&&!/пдв|вим|грн/i.test(L[j].t)||L[j].words.some(w=>/\d[.,]\d\d/.test(w.t))||L[j].words.filter(w=>/\d{2}/.test(w.t)).length>1))break;h.forEach(k=>all.add(k));n=j;}
    if(all.has('name')&&(all.has('sum')||all.has('price'))&&(all.has('qty')||all.has('price')&&all.has('sum')||all.has('unit')||hits(L[i]).size>1)||['qty','price','sum'].every(k=>all.has(k))){hs=i;he=n;}
  }
  const vl=G.v.filter(v=>v[2]-v[1]>.012);
  if(hs<0&&!prev&&vl.length<4)return null;
  let y0=hs>=0?Math.max(...L.slice(hs,he+1).flatMap(l=>l.words.map(w=>mid(w.b[1],w.b[3]))))+.004:vl.length?Math.min(...vl.map(v=>v[1])):0;
  let end=L.findIndex((l,i)=>i>he&&Y(l)>y0&&TEND.test(l.t));
  const y1=end<0?1:Y(L[end])-.004,H=hs>=0?L.slice(hs,he+1).flatMap(l=>l.words):[],body=(end<0?L.slice(he+1):L.slice(he+1,end)).filter(l=>Y(l)>y0-.002&&Y(l)<y1);
  if(!body.length)return hs>=0?{rows:[],roles:prev,head:true}:null;
  /* межі стовпців */
  const yb=Math.max(...body.map(Y)),span=yb-y0,by=new Map();let xs=[];
  for(const v of vl)if(Math.min(v[2],yb+.01)-Math.max(v[1],y0)>0){const k=xs.findIndex(x=>Math.abs(x-v[0])<.007);const len=Math.min(v[2],yb+.01)-Math.max(v[1],y0);if(k<0){xs.push(v[0]);by.set(v[0],len);}else by.set(xs[k],by.get(xs[k])+len);}
  xs=merge(xs.filter(x=>by.get(x)>span*.4),.007);
  const ruled=xs.length>=4;
  if(!ruled){
    if(hs<0)return null;
    const g=[];for(const w of [...H].sort((a,b)=>a.b[0]-b.b[0])){const l=g[g.length-1];if(l&&w.b[0]-l[1]<.0078){l[1]=Math.max(l[1],w.b[2]);l[2]+=' '+w.t;}else g.push([w.b[0],w.b[2],w.t]);}
    if(g.length<3)return null;
    const W=[...H,...body.flatMap(l=>l.words)],N=1000,c=new Uint16Array(N+1);for(const w of W)for(let x=Math.max(0,w.b[0]*N|0);x<=Math.min(N,w.b[2]*N);x++)c[x]++;
    /* назва починається зліва, хоч її заголовок і посередині: шукаємо, звідки починається більшість назв */
    const from=e=>{const st=body.map(l=>l.words.find(w=>w.b[0]>e&&/[а-яіїєґa-z]{2}/i.test(w.t))).filter(Boolean).map(w=>w.b[0]);let b=0,v=0;for(const x of st){const k=st.filter(y=>Math.abs(x-y)<.007).length;if(k>b){b=k;v=x;}}return b&&b>=body.length*.3?v-.005:0;};
    xs=[0];for(let i=1;i<g.length;i++){
      const s0=THEAD.name.test(g[i][2])?from(g[i-1][1]-.012):0;if(s0>xs[xs.length-1]&&s0<g[i][1]){xs.push(s0);continue;}
      const a=mid(g[i-1][0],g[i-1][1])*N|0,b=mid(g[i][0],g[i][1])*N|0,m=Math.min(...c.slice(a,b+1));let best=[a,a],s=a;for(let x=a;x<=b+1;x++)if(x>b||c[x]>m){if(x-s>best[1]-best[0])best=[s,x];s=x+1;}xs.push(mid(...best)/N);}
    xs.push(1);
  }
  const n=xs.length-1,at=w=>{const x=mid(w.b[0],w.b[2]);for(let i=0;i<n;i++)if(x>=xs[i]&&x<xs[i+1])return i;return-1;},cols=Array.from({length:n},(_,i)=>cell(H.filter(w=>at(w)===i)));
  /* лінії між рядками; без них рядок починається там, де стоять числа */
  const hy=merge(G.h.filter(h=>h[2]-h[1]>.03&&h[0]>y0-.012&&h[0]<y1+.012).map(h=>h[0]),.006);
  const numeric=l=>new Set(l.words.filter(w=>/\d/.test(w.t)&&!/[а-яіїєґ]{2}/i.test(w.t)).map(at).filter(c=>c>=n-4&&c>0)).size;
  let rows=[];const most=Math.max(2,...body.map(numeric));
  if(ruled&&hy.length>1){
    for(let i=0;i+1<hy.length;i++){const a=hy[i],b=hy[i+1];if(b-a<.009)continue;const l=body.filter(l=>Y(l)>a&&Y(l)<b);
      /* лінію між рядками могли не помітити: тоді в клітинці кілька чисел одне під одним */
      const k=l.filter(x=>numeric(x)>=most).sort((x,y)=>Y(x)-Y(y)).filter((x,j,A)=>!j||Y(x)-Y(A[j-1])>.009);if(k.length>1)k.forEach((x,j)=>rows.push({L:l.filter(z=>Y(z)>=(j?Y(x)-.003:0)&&(j===k.length-1||Y(z)<Y(k[j+1])-.003)),y:[j?Y(x)-.009:a,j===k.length-1?b:Y(k[j+1])-.009]}));else rows.push({L:l,y:[a,b],full:true});}
    /* рядок, якого не видно в тексті, але є в сітці: прочитаємо його клітинки окремо */
    const some=rows.map((r,i)=>r.L.length?i:-1).filter(i=>i>=0),hh=some.map(i=>rows[i].y[1]-rows[i].y[0]).sort((a,b)=>a-b),h0=hh[hh.length>>1]||0;
    rows=rows.filter((r,i)=>r.L.length||r.full&&i>some[0]&&i<some[some.length-1]&&r.y[1]-r.y[0]>h0*.6);
  }else{
    let wait=[];for(const l of body){const h=l.words[0].b[3]-l.words[0].b[1];
      const z=rows[rows.length-1];if(z&&Math.abs(Y(l)-z.at)<.007){z.L.push(l);continue;}
      if(numeric(l)){rows.push({L:[...wait,l],y:[Y(l)-Math.max(.009,h*.8),Y(l)+Math.max(.009,h*.8)],at:Y(l)});wait=[];}
      else if(rows.length&&Y(l)-rows[rows.length-1].y[1]<.02){const r=rows[rows.length-1];r.L.push(l);}else wait=[l];}
  }
  for(const r of rows){r.w=Array.from({length:n},()=>[]);for(const l of r.L)for(const w of l.words){const i=at(w);if(i>=0)r.w[i].push(w);}r.c=r.w.map(cell);}
  /* нумерація стовпців «1 2 3 4 5 6» під заголовком — не товар */
  rows=rows.filter(r=>!r.L.length||!(r.c.filter(Boolean).length>=Math.min(4,n)&&r.c.every((c,i)=>!c||c===String(i+1)||c.length===1)));
  /* нижня частина заголовка в окремій клітинці */
  rows=rows.filter(r=>!r.L.length||r.c.filter(c=>/\d/.test(c)).length>1||Object.values(THEAD).filter(x=>r.c.some(c=>x.test(c))).length<2);
  if(!rows.length)return hs>=0?{rows:[],roles:prev,head:true}:null;
  /* ролі: заголовок підказує, арифметика вирішує */
  const dq=cols.map((_,i)=>decimals(rows.map(r=>r.c[i]),false)),cents=end>=0&&L.slice(end).some(l=>/\d[.,]\d\d(?!\d)/.test(l.t))?2:0,dm=cols.map((_,i)=>decimals(rows.map(r=>r.c[i]),true)||cents),M=rows.slice(0,60).map(r=>r.c.map((c,i)=>({q:readings(c,false,dq[i]),m:readings(c,true,dm[i])}))),vatIn=i=>/(?:^|\s)[зі]з?\s+п[іi]?дв/i.test(cols[i]);
  let best=null;
  for(let q=0;q<n;q++)for(let p=q+1;p<n;p++)for(let s=p+1;s<n;s++){
    let k=0;for(const r of M){const t=triple(r[q].q,r[p].m,r[s].m);if(t&&t.c<2.1)k++;}
    let v=k+.3*(THEAD.qty.test(cols[q])+THEAD.price.test(cols[p])+THEAD.sum.test(cols[s]))-.2*(vatIn(p)+vatIn(s))-.1*(p-q>2);
    if(prev&&prev.n===n&&prev.q===q&&prev.p===p&&prev.s===s)v+=1;
    if(!best||v>best.v+1e-9)best={q,p,s,k,v,n};
  }
  const head=k=>cols.findIndex(c=>THEAD[k].test(c));let R=best&&(best.k>=1&&(best.k>=rows.length*.25||best.v-best.k>=.8)||best.v>=.8)?best:null;
  /* акт без кількості: лише назва й сума */
  if(!R){const s=head('sum')>=0?head('sum'):-1;if(s<1||head('name')<0)return hs>=0?{rows:[],roles:prev,head:true}:null;R={q:-1,p:-1,s,n};}
  const used=new Set([R.q,R.p,R.s]),share=(i,re)=>rows.filter(r=>re.test(r.c[i])).length/rows.length;
  let u=cols.findIndex((c,i)=>!used.has(i)&&THEAD.unit.test(c));if(u<0)u=prev&&prev.n===n?prev.u:cols.findIndex((c,i)=>!used.has(i)&&i>0&&share(i,UNIT)>.5);
  let nm=cols.findIndex((c,i)=>!used.has(i)&&i!==u&&THEAD.name.test(c)&&!THEAD.code.test(c));
  if(nm<0&&prev&&prev.n===n)nm=prev.name;
  if(nm<0){let w=-1;for(let i=0;i<R.s;i++)if(!used.has(i)&&i!==u){const k=rows.reduce((a,r)=>a+r.c[i].replace(/[^а-яіїєґa-z]/gi,'').length,0);if(k>w){w=k;nm=i;}}}
  Object.assign(R,{u,name:nm});
  return{head:hs>=0,roles:R,ended:end>=0,rows:rows.map(r=>{
    const g=i=>i>=0?r.c[i]:'';
    return{name:g(nm).replace(/(^|\s)[АA]{2}(?=[345](?:\s|$|,))/g,'$1А').replace(/^\d{1,3}[.)|]?\s+(?=[А-ЯІЇЄҐA-Z])/,x=>nm===0?'':x).replace(/\s*\|\s*/g,' '),unit:g(u).replace(/[.,]+$/,''),t:{q:[g(R.q)],p:[g(R.p)],s:[g(R.s)]},dec:{q:dq[R.q]||0,p:dm[R.p]||0,s:dm[R.s]||0},
      box:k=>{const i=k==='name'?nm:k==='unit'?u:R[k];return i<0?null:[xs[i],r.y[0],xs[i+1],r.y[1]];}};})};
}
/* числа рядка: спершу як надруковано, далі — те, з чим рядок сходиться */
function rowSolve(r){
  const all=(k,m)=>{const o=new Map();for(const t of r.t[k])for(const [v,c] of readings(t,m,r.dec[k]))if(!o.has(v)||o.get(v)>c)o.set(v,c);return[...o];};
  const Q=all('q',false),P=all('p',true),S=all('s',true),t=triple(Q,P,S),low=A=>{const z=A.filter(x=>x[1]<.55).map(x=>x[0]);return z.length?z[0]:null;};
  return t?{q:t.q,p:t.p,s:t.s,ok:exact(t.q,t.p,t.s)}:{q:low(Q),p:low(P),s:low(S),ok:false};
}
const rowOut=r=>{const x=rowSolve(r),m=v=>v===null?'':v.toFixed(2);return{name:r.name,qty:x.q===null?'':String(+x.q.toFixed(4)),unit:r.unit,price:m(x.p),sum:m(x.s)};};
