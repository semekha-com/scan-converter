// Generates test inputs into tests/e2e/.out/in: 2-page 1-bit TIFF, 3-page PDF, colour PNG.
import { writeFileSync, mkdirSync } from 'node:fs';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib/dist/pdf-lib.esm.js';
import { join } from 'node:path';
import { IN } from './common.mjs';
import { deflateSync, crc32 } from 'node:zlib';
export async function generate(){
mkdirSync(join(IN,'dir/sub'), { recursive: true });
// --- multi-page bilevel TIFF, uncompressed, 200 dpi
function tiff(pages){ // pages: [{w,h,bits(Uint8Array packed rows)}]
  const parts=[]; let off=8; const head=Buffer.alloc(8); head.write('II'); head.writeUInt16LE(42,2);
  const chunks=[head]; const ifdOffsets=[];
  // layout: header, then for each page: data, rational(2x8), ifd
  let pos=8; const bufs=[];
  pages.forEach((p,i)=>{
    const dataOff=pos; pos+=p.bits.length; bufs.push(Buffer.from(p.bits));
    const resOff=pos; const r=Buffer.alloc(8); r.writeUInt32LE(200,0); r.writeUInt32LE(1,4); bufs.push(r); pos+=8;
    if(pos%2){bufs.push(Buffer.alloc(1));pos++;}
    const tags=[[256,3,1,p.w],[257,3,1,p.h],[258,3,1,1],[259,3,1,1],[262,3,1,0],[273,4,1,dataOff],[277,3,1,1],[278,3,1,p.h],[279,4,1,p.bits.length],[282,5,1,resOff],[283,5,1,resOff],[296,3,1,2]];
    const ifd=Buffer.alloc(2+tags.length*12+4); ifd.writeUInt16LE(tags.length,0);
    tags.forEach((t,k)=>{const o=2+k*12;ifd.writeUInt16LE(t[0],o);ifd.writeUInt16LE(t[1],o+2);ifd.writeUInt32LE(t[2],o+4);if(t[1]===3)ifd.writeUInt16LE(t[3],o+8);else ifd.writeUInt32LE(t[3],o+8);});
    ifdOffsets.push([pos,ifd]); bufs.push(ifd); pos+=ifd.length;
  });
  head.writeUInt32LE(ifdOffsets[0][0],4);
  ifdOffsets.forEach(([o,ifd],i)=>{ifd.writeUInt32LE(i+1<ifdOffsets.length?ifdOffsets[i+1][0]:0,ifd.length-4);});
  return Buffer.concat([head,...bufs]);
}
function page(w,h,seed){ // white page (0=white with photometric 0) with black text-like bars
  const rb=Math.ceil(w/8),b=new Uint8Array(rb*h);
  for(let y=100;y<h-100;y+=40) for(let yy=0;yy<14;yy++) for(let x=120;x<w-120-((y*seed)%300);x++){ if(((x>>4)+seed)%5===0)continue; b[(y+yy)*rb+(x>>3)]|=0x80>>(x&7); }
  return {w,h,bits:b};
}
const scan= tiff([page(1654,2339,1),page(1654,2339,3)]);
writeFileSync(join(IN,'scan.tif'),scan);writeFileSync(join(IN,'dir/scan.tif'),scan);
// --- PDF, 3 pages
const pdf=await PDFDocument.create(); const f=await pdf.embedFont(StandardFonts.Helvetica);
for(let i=1;i<=3;i++){const p=pdf.addPage([595,842]);p.drawText('Test page '+i,{x:60,y:760,size:28,font:f});p.drawRectangle({x:60,y:400,width:300,height:200,color:rgb(0.2*i,0.5,0.8)});}
const pdfBytes=await pdf.save();writeFileSync(join(IN,'doc.pdf'),pdfBytes);writeFileSync(join(IN,'dir/sub/doc.pdf'),pdfBytes);
// --- PNG colour 400x300
const W=400,H=300,raw=Buffer.alloc((W*3+1)*H);
for(let y=0;y<H;y++){raw[y*(W*3+1)]=0;for(let x=0;x<W;x++){const o=y*(W*3+1)+1+x*3;raw[o]=x%256;raw[o+1]=y%256;raw[o+2]=128;}}
const chunk=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const c=Buffer.alloc(4);c.writeUInt32BE(crc32(td)>>>0);return Buffer.concat([l,td,c]);};
const ih=Buffer.alloc(13);ih.writeUInt32BE(W,0);ih.writeUInt32BE(H,4);ih[8]=8;ih[9]=2;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
writeFileSync(join(IN,'photo.png'),png);writeFileSync(join(IN,'dir/photo.png'),png);
}
