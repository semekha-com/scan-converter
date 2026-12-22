// Builds two self-contained pages with all libraries and fonts embedded (gzip + base64):
//   index.html — the converter, works fully offline, the network is forbidden in the page itself;
//   ai.html    — the AI cabinet, may talk only to the model API and only with the user's own key.
// A page in src/ pulls its parts in with /*@file path*/: src/shared/ is used by both pages,
// src/converter/ and src/ai/ belong to one of them.
//   npm install && npm run build
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Script } from 'node:vm';

const M = 'node_modules/';
const LIBS = {
  utif: M + 'utif/UTIF.js',
  jszip: M + 'jszip/dist/jszip.min.js',
  pdf: M + 'pdfjs-dist/build/pdf.min.js',
  pdfw: M + 'pdfjs-dist/build/pdf.worker.min.js',
  pdflib: M + 'pdf-lib/dist/pdf-lib.min.js',
};
// only the converter reads and prints QR separator sheets
const QR = { jsqr: M + 'jsqr/dist/jsQR.js', qrgen: M + 'qrcode-generator/dist/qrcode.js' };
// only the cabinet recognises text on the computer; the model file is already gzipped
const OCR = { tcore: M + 'tesseract.js-core/tesseract-core-simd-lstm.js', twasm: M + 'tesseract.js-core/tesseract-core-simd-lstm.wasm', tukr: M + '@tesseract.js-data/ukr/4.0.0_best_int/ukr.traineddata.gz' };
const FONT = M + '@fontsource/ibm-plex-sans/';
const RANGES = {
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
const read = (p) => readFileSync(p);
const text = (p) => readFileSync(p, 'utf8');
const lic = (p) => text(p).replaceAll('-->', '- ->');
const ver = (p) => JSON.parse(text(M + p + '/package.json')).version;

// a line with the marker is replaced by the file, which ends with its own line break
const page = (p) => text('src/' + p).replace(/\/\*@file ([\w./-]+)\*\/\n/g, (_, f) => text('src/' + f));
const pages = { 'index.html': page('scan-converter.html'), 'ai.html': page('ai.html') };

// a slip in a module must stop the build, not the page
for (const [name, src] of Object.entries(pages))
  for (const m of src.matchAll(/<script(?: type="text\/plain" id="\w+")?>\n([\s\S]*?)<\/script>/g)) new Script(m[1], { filename: name });

// 1. libraries
const emb = {};
for (const [k, p] of Object.entries({ ...LIBS, ...QR, ...OCR })) emb[k] = (p.endsWith('.gz') ? read(p) : gzipSync(read(p), { level: 9 })).toString('base64');

// 2. font
let css = '';
for (const [sub, range] of Object.entries(RANGES))
  for (const w of [400, 500, 600]) {
    const b64 = read(`${FONT}files/ibm-plex-sans-${sub}-${w}-normal.woff2`).toString('base64');
    css += `@font-face{font-family:'IBM Plex Sans';font-style:normal;font-display:swap;font-weight:${w};src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${range}}`;
  }

// 3. licenses of embedded third-party code
let jszip = text(M + 'jszip/LICENSE.markdown');
jszip = jszip.slice(0, jszip.indexOf('GPL version 3')).trim().replaceAll('-->', '- ->');
// the package has no licence file; this is the standard MIT text its header refers to
const mit = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
const bsd = `Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:
1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above
   copyright notice, this list of conditions and the following
   disclaimer in the documentation and/or other materials
   provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL ANY
CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`;
const line = '-'.repeat(80);
const notice = `<!--
${'='.repeat(80)}
ЛІЦЕНЗІЇ / LICENSES
${'='.repeat(80)}

Semekha Scan Converter (scan-converter) © 2026 Oleksandr Semekha — Apache License 2.0.

Цей файл містить вбудовані копії сторонніх бібліотек і шрифту (блоки id="libs"
та id="fonts"), що поширюються на умовах їхніх ліцензій:
This file embeds copies of the following third-party components:

  • UTIF.js ${ver('utif')}        — MIT        — © 2017 Photopea
  • JSZip ${ver('jszip')}        — MIT (chosen from MIT or GPLv3) — © Stuart Knightley et al.
  • PDF.js ${ver('pdfjs-dist')}     — Apache 2.0 — © Mozilla Foundation
  • pdf-lib ${ver('pdf-lib')}       — MIT        — © 2019 Andrew Dillon
  • jsQR ${ver('jsqr')}          — Apache 2.0 — © Cosmo Wolfe (index.html only)
  • qrcode-generator ${ver('qrcode-generator')} — MIT     — © 2009 Kazuhiko Arase (index.html only)
  • Tesseract ${ver('tesseract.js-core')} (tesseract.js-core), Ukrainian data (tessdata_best) — Apache 2.0 — © Google Inc., Tesseract contributors (ai.html only)
  • Leptonica (inside Tesseract) — BSD 2-Clause — © 2001 Leptonica (ai.html only)
  • IBM Plex Sans ${ver('@fontsource/ibm-plex-sans')}  — SIL Open Font License 1.1 — © 2019 IBM Corp.
    (pdf-lib and JSZip include pako — MIT/zlib; pdf-lib includes tslib — © Microsoft, 0BSD/Apache 2.0)

${line}
UTIF.js
${line}
${lic(M + 'utif/LICENSE')}
${line}
JSZip
${line}
${jszip}

${line}
pdf-lib
${line}
${lic(M + 'pdf-lib/LICENSE.md')}
${line}
qrcode-generator — Copyright (c) 2009 Kazuhiko Arase — MIT License
The word 'QR Code' is a registered trademark of DENSO WAVE INCORPORATED.
${line}
${mit}
${line}
Leptonica — Copyright (C) 2001 Leptonica. All rights reserved. — BSD 2-Clause License
${line}
${bsd}
${line}
IBM Plex Sans — SIL Open Font License 1.1
${line}
${lic(FONT + 'LICENSE')}
${line}
Apache License 2.0 (scan-converter, PDF.js, jsQR, Tesseract)
${line}
${lic(M + 'pdfjs-dist/LICENSE')}
-->`;
// 4. write the pages
const put = (s, slot, value) => {
  if (!s.includes(slot)) throw new Error('slot not found: ' + slot);
  return s.replace(slot, () => value);
};
for (const [name, src] of Object.entries(pages)) {
  let out = put(src, '<script type="application/json" id="libs">{}</script>',
    '<script type="application/json" id="libs">' + JSON.stringify(emb, Object.keys({ ...LIBS, ...(name === 'index.html' ? QR : OCR) })) + '</script>');
  out = put(out, '<style id="fonts"></style>', '<style id="fonts">' + css + '</style>');
  out = put(out, '<!-- LICENSES -->', notice);
  writeFileSync(name, out);
  console.log(name + ':', Math.round(out.length / 1024), 'KB');
}
