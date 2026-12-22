/* ================= обмін з BAS / 1С ================= */
/* файл читає обробка bas/ScanConverterBAS; опис формату — bas/README.md */
const BASK={
  'receipt.goods':()=>T('Надходження: товари','Goods receipt'),
  'receipt.services':()=>T('Надходження: послуги','Services receipt'),
  'supplier_invoice.goods':()=>T('Рахунок від постачальника','Supplier invoice'),
  'sale.goods':()=>T('Реалізація: товари','Sale of goods'),
  'sale.services':()=>T('Реалізація: послуги','Sale of services'),
  'customer_invoice.goods':()=>T('Рахунок покупцю','Customer invoice'),
  '-':()=>T('Не вивантажувати','Do not export')
};
/* поки людина не обрала сама: за назвою типу, як для документів від постачальника */
function basGuess(t){
  const s=String(t||'').toLowerCase();
  if(/податков|ттн|товарно-транспорт|tax invoice|waybill/.test(s))return'-';
  if(/накладна|delivery note/.test(s))return'receipt.goods';
  if(/(^|\s)акт|^act/.test(s))return'receipt.services';
  if(/рахунок|invoice/.test(s))return'supplier_invoice.goods';
  return'-';
}
const basOf=t=>BASK[set.bas[t]]?set.bas[t]:basGuess(t);
const basKind=d=>BASK[d.bas]?d.bas:basOf(d.v&&d.v.type);
const r2=x=>Math.round(+(x*100).toFixed(6))/100,near=(a,b,e)=>Math.abs(a-b)<=e+1e-9;
/* рядки, ставка й ПДВ: рахуємо тут, щоб в обробці лишилося тільки записати */
function basSums(d){
  const v=d.v,n=x=>{const y=num(x||'');return x&&!isNaN(y)?y:null;};
  let total=n(v.total),net=n(v.net),vat=n(v.vat);
  if(vat===null&&net!==null&&total!==null)vat=r2(total-net);
  if(total===null&&net!==null)total=r2(net+(vat||0));
  const M=itemsOf(d),src=(d.lines||[]).map((l,i)=>{const it=M[i].it;const q=n(l.qty),p=n(l.price),s=n(l.sum);return{name:l.name||'',unit:l.unit||'',qty:q,price:p,sum:s!==null?s:q!==null&&p!==null?r2(q*p):null,item:it?{name:it.name,code:it.code}:null};}).filter(l=>l.sum!==null&&(l.name||l.sum));
  const base=total===null?null:r2(total-(vat||0)),e=.02+.005*src.length;
  /* ставку визначаємо лише коли вона одна на весь документ; 0 у документі — і «0%», і «без ПДВ», тож не вгадуємо */
  let rate=null;
  if(vat===null)rate=total===null?null:'none';
  else if(vat>0&&base>0){const r=[20,14,7].find(x=>near(base*x/100,vat,e));if(r)rate=String(r);}
  const all=r2(src.reduce((s,l)=>s+l.sum,0));let inc=false;
  if(!src.length){
    if(total===null)return{rows:[],rate,inc,total,vat,ok:false};
    src.push({name:'',unit:'',qty:1,price:total,sum:total,item:null});inc=!!vat;
  }else if(vat&&total!==null)inc=near(all,total,e)&&!near(all,base,e);
  const sum=r2(src.reduce((s,l)=>s+l.sum,0)),ok=total===null||near(sum,inc||!vat?total:base,e);
  const k=rate===null||rate==='none'?0:+rate;let left=vat||0;
  /* копійки округлення забирає останній рядок */
  const rows=src.map((l,i)=>{let t=k?r2(inc?l.sum*k/(100+k):l.sum*k/100):0;if(k&&ok&&i===src.length-1)t=r2(left);left=r2(left-t);return{...l,rate,vat:rate===null?null:t};});
  return{rows,rate,inc,total:total===null?r2(sum+(inc?0:vat||0)):total,vat,ok};
}
function basDoc(d,file){
  const v=d.v,s=basSums(d),p=findParty(v),[kind,table]=basKind(d).split('.'),code=v.code||(p&&p.code)||'';
  return{id:d.id,kind,table,file,type:v.type||'',number:v.number||'',date:isDate(v.date||'')?v.date:'',
    party:{name:partyName(d),short:shortParty(partyName(d)),code},contract:v.contract||'',currency:(v.currency||'UAH').toUpperCase(),category:catOf(d),
    total:s.total,vat:s.vat,vat_included:s.inc,sums_match:s.ok,rows:s.rows};
}
/* вивантажуємо лише перевірене: вибране або те, що у списку */
async function exportBas(){
  const p=picked(),src=p.length?p:shownDocs(),L=links();
  const list=src.filter(d=>['ready','done','out'].includes(stOf(d,L))&&basKind(d)!=='-');
  if(!list.length)throw new Error(T('немає перевірених документів, які можна вивантажити в BAS. Відповідність типів — у розділі «1С / BAS».','no checked documents that can go to BAS. Types are matched in “1C / BAS”.'));
  const by=new Map(plan(list).map(x=>[x.d,(x.dir?x.dir+'/':'')+x.name]));
  const own=set.own.split(/\D+/).filter(x=>/^(\d{8}|\d{10})$/.test(x));
  await save('bas_'+today()+'.json',new Blob([JSON.stringify({format:'scan-converter-bas',version:1,created:new Date().toISOString().slice(0,19),own,documents:list.map(d=>basDoc(d,by.get(d)))},null,1)],{type:'application/json'}));
  note={t:T('Файл для BAS: '+pl(list.length,'документ','документи','документів'),'File for BAS: '+enPl(list.length,'document'))+'.'+
    (src.length>list.length?T(' Не потрапили (не перевірені або «Не вивантажувати»): ',' Left out (not checked or “Do not export”): ')+(src.length-list.length)+'.':'')+
    T(' Відкрийте його обробкою ScanConverterBAS.',' Open it with the ScanConverterBAS processing.')};
  drawNote();
}
const basTypes=()=>[...new Set([...set.types.split(/[,;\n]+/).map(s=>s.trim()),...docs.map(d=>d.v&&d.v.type)].filter(Boolean))].slice(0,60);
function vBas(){
  const own=set.own.split(/\D+/).some(x=>/^(\d{8}|\d{10})$/.test(x));
  return'<div class="set"><div class="card wide"><h2>'+T('Який документ створювати','Which document to create')+'</h2><div class="scr"><table><thead><tr><th>'+T('Тип у скані','Type on the scan')+'</th><th>'+T('Документ у BAS','Document in BAS')+'</th></tr></thead><tbody>'+
    basTypes().map(t=>'<tr><td>'+esc(t)+'</td><td><select data-bas="'+esc(t)+'" aria-label="'+T('Документ у BAS: ','Document in BAS: ')+esc(t)+'">'+Object.entries(BASK).map(([k,n])=>opt(k,n(),basOf(t))).join('')+'</select></td></tr>').join('')+
    '</tbody></table></div><p class="hint">'+T('Для окремого документа можна обрати інше на екрані перевірки.','You can choose another one for a single document on the checking screen.')+'</p></div>'+
    '<div class="card"><h2>'+T('Як це працює','How it works')+'</h2><ol><li>'+T('У «Документах» натисніть «Вивантажити», потім «1С / BAS». Збережеться файл.','In “Documents” press “Export”, then “1C / BAS”. A file is saved.')+'</li><li>'+T('У BAS відкрийте обробку ScanConverterBAS і оберіть цей файл.','In BAS open the ScanConverterBAS processing and choose the file.')+'</li><li>'+T('Перевірте контрагентів і натисніть «Створити документи».','Check the counterparties and press “Create documents”.')+'</li></ol><p>'+T('Документи записуються без проведення. Проводить бухгалтер.','Documents are written unposted. The accountant posts them.')+'</p><p>'+T('У справжній BAS обробку ще не запускали. Почніть із копії бази.','The processing has not been run in a real BAS yet. Start with a copy of the database.')+'</p></div>'+
    '<div class="card"><h2>'+T('Щоб документи були повними','To get complete documents')+'</h2><p>'+(own?T('Код вашої фірми вказано: обробка знайде організацію сама.','Your company code is set: the processing finds the organization itself.'):T('Вкажіть код вашої фірми в «Полях», інакше організацію доведеться обрати в обробці.','Give your company code in “Fields”, otherwise the organization is chosen in the processing.'))+'</p><p>'+
    (set.lines?T('Рядки таблиці читаються.','Table rows are read.'):T('Рядки таблиці не читаються: документ матиме один рядок на всю суму. Увімкніть їх у «Полях».','Table rows are not read: the document gets one row for the whole amount. Turn them on in “Fields”.'))+'</p><p>'+(items.length?T('Номенклатура: '+items.length+'. Обраний у рядку товар передається в BAS з кодом.','Items: '+items.length+'. The item chosen in a row goes to BAS with its code.'):T('Завантажте список у «Номенклатурі», щоб обирати свої товари тут, а не в BAS.','Load your list in “Items” to choose your items here instead of in BAS.'))+'</p></div></div>';
}
