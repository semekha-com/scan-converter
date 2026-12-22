/* ================= реквізити з розпізнаного тексту: правила замість моделі ================= */
/* lines — рядки сторінки по порядку; own — наша фірма; types — [{t: тип, w: як він надрукований}].
   Повертає {поле: {v, i: номер рядка, sure}}. sure — лише коли значення підтверджує щось іще: контрольна цифра, арифметика, другий збіг */
const MON=['січ','лют','берез','квіт','трав','черв','лип','серп','верес','жовт','листоп','груд'];
const DATE1=/(?<!\d)(\d{1,2})\s?[.,/]\s?(\d{1,2})\s?[.,/]\s?((?:19|20)\d\d)(?!\d)/,DATE2=/(?<!\d)["«„”“]?(\d{1,2})["»”“]?\s+([а-яіїєґ']{3,12})\s+((?:19|20)\d\d)(?!\d)/i;
const FIRM=/(?:^|[\s(,:;|])((?:ТОВ|ПП|ФОП|ПрАТ|ПАТ|АТ|ДП|КП|Товариство з обмеженою відповідальністю|Приватне підприємство|Фізична особа[- ]підприємець|(?:Приватне |Публічне )?Акціонерне товариство)(?=[\s"«„“'])[^|;]*)/i;
const SUM='(\\d{1,3}(?:[ \\u00a0\\u202f\']\\d{3})+[.,]\\d\\d|\\d+[.,]\\d\\d)(?!\\d|[.,]\\d)';
function ruleDate(s){
  let m=DATE1.exec(s),d,k,y;
  if(m)[,d,k,y]=m;
  else{m=DATE2.exec(s);if(!m)return null;const w=m[2].toLowerCase();k=MON.findIndex(x=>w.startsWith(x))+1;if(!k)return null;d=m[1];y=m[3];}
  const v=y+'-'+String(k).padStart(2,'0')+'-'+String(d).padStart(2,'0');return isDate(v)?{v,at:m.index}:null;
}
function ruleFirm(s){
  const m=FIRM.exec(s);if(!m)return'';let t=m[1];
  /* назва в лапках закінчується лапками; без них — до коду, коми чи дужки */
  const q=/^([^"«„“]{2,60}?)\s*["«„“]([^"»”“]{2,80})["»”“]/.exec(t);
  if(q)return q[1].trim()+' «'+q[2].trim()+'»';
  t=t.replace(/\s*(?:[,(]|код\b|ЄДРПОУ|ІПН|РНОКПП|далі|в особі|тел\.?\s|адреса|IBAN|п\/р).*$/i,'').trim();return t.length>5?t:'';
}
function rules(lines,own,types){
  const o={},put=(k,v,i,sure)=>{if(v&&!o[k])o[k]={v,i,sure:!!sure};},ownN=alias(own.replace(/\d{8,12}/g,'')),ownC=own.split(/\D+/).filter(x=>/^(\d{8}|\d{10}|\d{12})$/.test(x));
  const isOwn=t=>ownN.length>2&&alias(t).includes(ownN);
  /* заголовок: тип, номер, дата. Замість «№» розпізнавання часто дає Мо, Ко, Ме, Хо */
  const T0=types.filter(x=>x.w.length>2&&!/^інше$/i.test(x.w)).sort((a,b)=>b.w.length-a.w.length),W=t=>t.toLowerCase().replace(/[^а-яіїєґa-z0-9]+/gi,' ').trim();
  const NUM=/(?:№|N[o°º]?\.?|[МКХЖ][оеa°»]|Ме|Мо|Мь|Хе)\s*[:.]?\s*([А-ЯІЇЄҐA-Z0-9][А-ЯІЇЄҐA-Z0-9\-/.]*)/i;
  let head=-1;
  for(let i=0;i<Math.min(lines.length,40)&&head<0;i++){
    const s=' '+W(lines[i])+' ';
    for(const {t,w:tw} of T0){const w=W(tw),at=s.indexOf(' '+w);if(at<0||at>12)continue;
      /* «Договір: № …» усередині рахунка — посилання, а не заголовок */
      const later=T0.some(x=>x.t!==t&&lines.slice(i+1,i+15).some(l=>(' '+W(l)).startsWith(' '+W(x.w)+' ')&&NUM.test(l)));
      if(/^\s*\S+\s*:/.test(lines[i])&&later)continue;
      const near=lines.slice(i,i+3).join(' ');if(!NUM.test(near)&&!ruleDate(near))continue;
      head=i;put('type',t,i,NUM.test(lines[i]));break;}
  }
  if(head>=0)for(let i=head;i<Math.min(head+3,lines.length);i++){
    const s=lines[i],from=i===head?Math.max(0,s.search(/№|\s(?:N|[МКХЖ])[оеa°»]?\.?\s/)):0,m=NUM.exec(s.slice(from));
    if(m&&/\d/.test(m[1])&&!o.number)put('number',m[1].replace(/[.\-/]+$/,''),i,false);
  }
  /* дата: у заголовку або поруч */
  if(head>=0)for(let i=head;i<Math.min(head+5,lines.length)&&!o.date;i++){const d=ruleDate(lines[i]);if(d&&(i===head||!/догов/i.test(lines[i])))put('date',d.v,i,i===head);}
  if(!o.date)for(let i=0;i<Math.min(lines.length,25)&&!o.date;i++){const d=ruleDate(lines[i]);if(d&&!/договір|договор/i.test(lines[i]))put('date',d.v,i,false);}
  /* сторони: кожна назва зі своїм кодом поруч; наша фірма відпадає */
  const sides=[];let last=null;
  lines.forEach((s,i)=>{
    for(const part of s.split(/\s(?=(?:та|і|й)\s+(?:ТОВ|ПП|ФОП|ПрАТ|ПАТ|АТ|ДП|КП)\s)/)){
      const f=ruleFirm(part);if(f){last={name:f,i,code:'',ci:-1,own:isOwn(f),buyer:/покуп|замовник|отримувач|платник|одержувач/i.test(part.split(f.slice(0,4))[0]||'')};sides.push(last);}
      const re=/(?<!\d)(\d{8}|\d{10}|\d{12})(?!\d)/g;let m;
      while((m=re.exec(part))){const c=m[1];if(ownC.includes(c)){if(last&&!last.code)last.own=true;continue;}
        if(!/код|єдрпоу|едрпоу|іпн|рнокпп|\(/i.test(part))continue;
        if(last&&!last.code&&i-last.i<=3){last.code=c;last.ci=i;}}
    }
  });
  const cand=sides.filter(x=>!x.own),best=cand.find(x=>!x.buyer&&x.code)||cand.find(x=>!x.buyer)||cand[0];
  if(best){
    /* назва ніколи не певна: розпізнавання плутає Ґ і Г, Ї і І */
    put('party',best.name,best.i,false);if(best.code)put('code',best.code,best.ci,best.code.length<12&&codeOk(best.code));
  }
  /* суми: з ПДВ, ПДВ, без ПДВ; певні, коли сходяться між собою */
  const find=(re,no)=>{for(let i=lines.length-1;i>=0;i--){if(no&&no.test(lines[i]))continue;const m=new RegExp(re+'[^\\d]{0,24}'+SUM,'i').exec(lines[i]);if(m){const n=num(m[1]);if(!isNaN(n))return{n,i};}}return null;};
  let tot=find('(?:всього|усього|разом|сума|становить)[^\\d]{0,24}(?<![а-яіїєґ])(?:з|із|вкл\\S*)\\s*пдв')||find('(?:до сплати|до оплати|загальна сума|сума договору)[^\\d]{0,30}');
  const vat=find('(?:сума\\s+пдв|в\\s*т\\.?\\s*ч\\.?\\s*пдв|(?:^|\\s)пдв)',/(?:без|з|із)\s*пдв\s*:?\s*[\d]/i),plain=find('^\\s*(?:разом|всього|усього)\\s*:?',/пдв/i),net=find('(?:без\\s*пдв)')||(vat?plain:null);
  /* просто «Разом» — підсумок лише там, де про ПДВ не згадано: порожнє поле краще за суму без податку */
  if(!tot&&!lines.some(s=>/пдв/i.test(s)))tot=plain;
  const cents=x=>x.n.toFixed(2),fit=tot&&vat&&net&&Math.abs(net.n+vat.n-tot.n)<.021;
  if(tot)put('total',cents(tot),tot.i,fit);if(vat)put('vat',cents(vat),vat.i,fit);if(net)put('net',cents(net),net.i,fit);
  /* договір, на який посилається документ */
  for(let i=0;i<lines.length&&!o.contract;i++){if(i===head)continue;const m=/догов\S*[^\d№]{0,20}?(?:№|N|[МКХЖ][оеa°»])\s*([А-ЯІЇЄҐA-Z0-9][А-ЯІЇЄҐA-Z0-9\-/.]*)/i.exec(lines[i]);if(m&&/\d/.test(m[1]))put('contract',m[1].replace(/[.\-/]+$/,''),i,false);}
  if(lines.some(s=>/грн|гривень|₴/i.test(s)))put('currency','UAH',lines.findIndex(s=>/грн|гривень|₴/i.test(s)),true);
  return o;
}
