# Semekha Scan Converter

**▶ Live demo: https://semekha-com.github.io/scan-converter/**

**Images ⇄ PDF for scanned documents — in your browser, offline, in a single HTML file.**

Split multi-page TIFF and PDF scans into JPEG/PNG pages, process whole folders without creating duplicates, and merge JPEG, PNG, TIFF and PDF files into one PDF that fits a size limit. Nothing is uploaded anywhere: all processing happens locally in the browser.

**⬇ Run offline:** download [`index.html`](index.html) and open it in Chrome or Edge.

The interface is in English and Ukrainian — switch it in the sidebar or in *Settings*. [Українською — README.uk.md](README.uk.md)

## Features

**Split into pages**
- TIFF and PDF → one JPEG or PNG per page
- **Auto** format: black-and-white pages are saved as 1-bit PNG (≈8× smaller than JPEG, lossless), colour pages and photos as JPEG
- 150 / 200 / 300 dpi presets
- File name template with `{name}`, `{N}` (page), `{date}`, `{folder}` (the Ukrainian `{назва}`, `{дата}`, `{папка}` work too)

**Whole folders**
- Recursively scans a folder tree; folders can be excluded by name
- **No duplicates:** finished files are skipped, partially converted ones are completed, files changed after conversion are redone
- TIFF + PDF pairs with the same name (the same scan saved twice) are processed only once
- Results are written next to the originals (Chrome/Edge); other browsers get a ZIP with the same folder structure
- **Auto-repeat** every 5–60 minutes while the page is open — new scans are picked up automatically
- Excel report (`.xlsx`) with "before → after" sizes

**Merge into PDF**
- PDF, JPEG, PNG, TIFF → one PDF; reorder by dragging, rotate and delete pages, with undo
- Two-sided scans (all fronts, then all backs) are put in pairs; empty, sideways and upside-down pages are found and marked
- Three compression modes: lossless merge, chosen quality, or **"no larger than X MB"** with a live size estimate
- Black-and-white pages are stored as 1-bit images — a two-page scan takes ~70 KB instead of ~600 KB
- Split the result: every N pages, one page per file, per source file, into parts of at most X MB, or by QR separator sheets
- Prints QR separator sheets with document names: put one before each document, scan the whole pack, get one named PDF per document; a whole folder of packs can be split too, with auto-repeat
- Folder → PDF (one PDF per folder or per file); existing PDFs not created by the app are never overwritten

**Image enhancement** (with before/after preview)
- Deskew (detects text-line angle up to 8°) and crop the background around a document photo
- Auto levels, brightness, contrast, sharpening, background whitening
- Greyscale and adaptive black-and-white (handles shadows and uneven lighting)

**Workspace**
- History of all operations, exportable to Excel
- Settings are remembered; export/import a settings file to share with colleagues
- English and Ukrainian interface; the choice is remembered (or open the page with `?lang=en` / `?lang=uk`)
- Keyboard shortcuts: `Ctrl+O` open, `Ctrl+Enter` run, `Esc` stop, `Ctrl+Z` undo page changes, `Alt+1…6` switch section
- Works without an internet connection — all libraries and fonts are embedded

## AI cabinet (trial)

[`ai.html`](ai.html) is a **separate page**: a model reads the type, number, date, counterparty, tax code and amounts from scans; you confirm anything doubtful; files are saved under proper names with a register. It is not linked from the converter yet, and accuracy on real documents has not been measured.

- **Document list:** statuses, search in all fields, filters by type and period, sorting, choice of columns, totals, bulk actions. Work is kept in the browser between visits (can be turned off).
- **Without AI:** the browser can read printed Ukrainian text itself (Tesseract and rules): no key, no cost, no requests. On 96 generated documents the type was right in all, wrong values appeared in names (4) and a number (1), some dates, codes and totals were left empty. Real scans have not been measured. Custom fields and handwriting are not read this way.
- **Table rows without AI** (turn on in “Fields”): name, quantity, unit, price and amount, also from tables without lines and tables that continue on the next page. Numbers that do not add up are read again cell by cell; a corrected number is accepted only if quantity × price = amount, otherwise the row is pointed out. On 80 generated documents all three numbers were right in about 93% of rows of clean and ordinary scans and in about 78% of blurred ones. Names are not confirmed by anything, compare them with the scan.
- **Checking:** the scan next to the fields, the place each value came from, zoom, keyboard only if you like. Table rows (goods and services) are optional.
- **Packs:** one scan with several documents is split by hand, evenly, at blank pages or where the model suggests. PDF pages are copied without loss.
- **Searchable PDF:** scans can be saved with an invisible text layer to search and copy; recognised in the browser, printed Ukrainian text, about one or two seconds per page. Signed and protected PDFs stay as they are.
- **Journal:** what was saved, when and under which name. A save can be undone: only unchanged files written by the cabinet are deleted, and only while the document is still in the cabinet.
- **Items:** load your list (.xlsx, CSV); choose your item for a supplier's name once, and it is remembered for that supplier. Similar items are offered, never filled in silently. Matching runs in the browser. Units are compared but not converted. Table rows can be read by a model or without AI, or typed by hand.
- **Counterparties:** the list fills itself from confirmed documents; one name per tax code, a default category, an “always check” rule.
- **Accuracy:** your corrections against the model's answers, by field; the same documents can be read by another model to compare quality and price.
- **Export:** ZIP or straight into folders, register in Excel, CSV or JSON.
- **1C / BAS:** a file for the [ScanConverterBAS](bas/README.md) processing, which creates unposted documents in BAS Accounting 2.1 or BAS KUP 2.5. The processing has not been run in a real BAS yet.
- **Checks without AI:** check digits of Ukrainian company and personal tax codes, net + VAT = total, quantity × price, sum of rows, real dates, duplicates.
- **Your own key.** You connect your own Anthropic API key and pay Anthropic directly. The key stays in the browser tab, or in the browser's storage if you ask for that; there is no server of ours. An estimate is shown before reading and a daily limit applies in this browser.
- **What is sent:** reduced images of the first and last page (of all pages if you read table rows), page thumbnails if you ask the model to split a pack, the list of fields and, if you fill it in, your company name. File names are not sent. The page asks for consent first and may contact `api.anthropic.com` only.

## Why are JPEGs larger than the original TIFF?

Scanned documents are usually stored as 1-bit TIFF with CCITT Group 4 (fax) compression, which is extremely efficient for black-and-white text. JPEG always stores greyscale, so sharp letter edges cost a lot. Example — a two-page certificate scan at 200 dpi:

| Format | Page 1 | Page 2 |
|---|---|---|
| Original TIFF (G4, 300 dpi) | 99 KB total | |
| JPEG | 417 KB | 213 KB |
| **PNG (1-bit)** | **50 KB** | **29 KB** |
| **PDF (1-bit)** | ~70 KB total | |

Use **PNG** or **Auto** when the destination accepts PNG, or merge into PDF.

## Browser support

| | Chrome / Edge | Firefox / Safari |
|---|---|---|
| Split / merge files | ✅ | ✅ |
| Folders — write results next to originals | ✅ | ZIP with the same structure |
| Auto-repeat | ✅ | — |

Writing directly into folders uses the File System Access API; the browser asks for permission once.

## Privacy

This is about the converter, `index.html`. The AI cabinet does send page images to the model, unless reading without AI is chosen, see above.

- Everything runs in your browser. Your files are never uploaded anywhere — there is no server.
- No usage statistics, analytics, cookies or tracking. Settings and history are kept only in your browser's local storage.
- All libraries and the font are embedded in `index.html`, so the app makes no network requests while it works. Network access is also blocked by the page itself (Content-Security-Policy), so it cannot send or load anything. Browsers too old to unpack the libraries (Firefox before 113, Safari before 16.4) show a request to update.
- The online version is the same file served by GitHub Pages; the downloaded copy works the same way from disk.

## Build from source

Each built page is a single HTML file. The build takes `src/scan-converter.html` and `src/ai.html`, puts the modules in place of the `/*@file …*/` lines and embeds the libraries (gzip + base64) and the font, so the result works fully offline. The source file does not work without the build.

```bash
npm install
npm run build      # → index.html (~1.3 MB) and ai.html (~5.3 MB)
```

### Tests

End-to-end tests run the built `index.html` in Chromium, Firefox and WebKit: both languages, splitting, merging, whole folders with direct writing, auto-repeat, difficult scans (`tests/e2e/fixtures`), 500 pages, dragging, undo and page checks, splitting by QR sheets in files and folders, equal results with and without background threads, and a check that the page makes no external requests. The AI cabinet is tested against a stand-in for the model, without a key or real requests.

```bash
npm install
npm run build
npx playwright install chromium firefox webkit
npm test
```

Or without installing browsers, in Docker:

```bash
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/repo -w /repo mcr.microsoft.com/playwright:v1.66.0-noble bash -c "npm install && npm run build && npm test"
```

```
src/scan-converter.html   converter: markup and the list of its modules
src/converter/            converter modules (engine.js and pixels.js also run in the background thread)
src/shared/               styles and code used by both pages
src/ai.html, src/ai/      AI cabinet source
build.mjs                 build script (embeds libraries, font and their licences)
index.html                built app — served by GitHub Pages, also the offline download
ai.html                   built AI cabinet
bas/                      processing for BAS (source files)
tests/e2e/                end-to-end tests (Playwright)
tests/bas/                tests of the BAS module (OneScript in Docker)
```

## Built with

[PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0) · [pdf-lib](https://pdf-lib.js.org/) (MIT) · [UTIF.js](https://github.com/photopea/UTIF.js) (MIT) · [JSZip](https://stuk.github.io/jszip/) (MIT) · [Tesseract](https://github.com/naptha/tesseract.js-core) (Apache 2.0) · [jsQR](https://github.com/cozmo/jsQR) (Apache 2.0) · [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) · [IBM Plex Sans](https://github.com/IBM/plex) (SIL OFL 1.1). See [NOTICE](NOTICE).

## Author

**Oleksandr Semekha** — author and developer. Built with the help of AI (Claude, Anthropic).

Questions and bug reports: https://github.com/semekha-com/scan-converter/issues

## License

[Apache License 2.0](LICENSE) © 2026 Oleksandr Semekha
