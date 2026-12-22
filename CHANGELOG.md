# Changelog

## Unreleased
- AI cabinet: table rows without AI (off by default, “Fields”). Reads name, quantity, unit, price and amount in the browser, with or without table lines, across pages, and acts with amounts only. Numbers that do not add up are read a second time cell by cell and are accepted only when quantity × price = amount; gaps, rough matches and a missing total are pointed out
- AI cabinet: table lines are removed from the image before recognition, so numbers in tables are read far better; totals are found more often. The searchable PDF uses this too, the saved page itself is not changed
- AI cabinet: journal of saves with undo. It lists what was saved, when, where and under which name, and goes to Excel. Undoing a save to a folder deletes only the files the cabinet wrote, and only if they are unchanged and the document is still in the cabinet; subfolders it created are removed when empty. Undoing a ZIP marks the documents as unsaved. The journal stays in the browser, last 200 saves
- AI cabinet: a file that could not be written completely is removed from the folder
- AI cabinet: files can be saved as PDF with searchable text (off by default). The browser recognises printed Ukrainian text and puts it invisibly over the scan; page images are not recompressed inside PDFs, and an ordinary JPEG is embedded as it is. Pages that already have text are skipped, signed and protected PDFs are left untouched and counted. The rotation set while checking is kept. Saving shows progress and can be stopped
- AI cabinet, a separate trial page `ai.html`: reads document details with the user's own Anthropic key, checks them, names and sorts the files. Document list with filters and totals, work kept between visits, pack splitting, table rows, counterparties with rules, accuracy report with model comparison, export to Excel, CSV and JSON, exchange file for BAS Accounting 2.1 and BAS KUP 2.5 with a processing that creates unposted documents (`bas/`, not yet run in a real BAS). The converter itself still has no network access
- AI cabinet: your own items in table rows. Load the list from Excel (.xlsx), CSV or text; choose your item for a supplier's name once, and after you confirm the document it is remembered for that supplier. Only a remembered or identical name is filled in; similar ones are offered. Sizes and quantities are compared, so 1.5 and 15 are different items. The list stays in the browser and is not sent to the model
- The chosen item goes to the register, JSON and the BAS file (`rows[].item`); ScanConverterBAS accepts the code only together with the name
- AI cabinet: “Document in BAS” now follows a type typed by hand
- AI cabinet: a second click made quickly after the first could still be missed while the toolbar was being redrawn
- AI cabinet: reading without AI. The browser recognises printed Ukrainian text (Tesseract) and finds the type, number, date, counterparty, tax code, amounts and contract by rules. No key, no price, no requests. Values are taken as certain only when something else confirms them (check digit, net + VAT = total); the rest wait for a person. Your own fields and handwriting are not read this way. The page grew from 1.1 to 5.3 MB
- AI cabinet: a document deleted while its pages were being prepared could leave its contents in the browser storage. Fixed; leftovers are removed at the next start
- AI cabinet: files saved to a folder are checked for size after writing

## 1.9 — 2026-12-22
- Whole folder: packs with QR sheets are split into documents. Each PDF or TIFF with sheets gets its own subfolder with one PDF per document and a list, `_split.csv` (file, pages, which pages of the pack). Works with auto-repeat, which waits until a file has not changed for 10 seconds
- The list also names the pack and its size, so a finished pack is recognised even after its documents or the subfolder are renamed. A new pack always gets a new subfolder (`scan`, `scan_2`, …): a scanner may write to the same `scan.pdf` every day, and earlier documents stay as they are
- AI cabinet: a button pressed while the toolbar was being redrawn could miss the click
- Nothing is written if any page of a pack cannot be read; files made by other programs are not overwritten; files without sheets and the originals are left as they are
- Folder → PDF can turn sideways and upside-down pages upright (off by default)

## 1.8 — 2026-12-22
- Splitting a pack by separator sheets: print sheets with a QR code and a document name, put one before each document, scan everything at once and choose “By QR separator sheets”. Each document becomes a PDF named from its sheet, the sheets themselves are left out
- The documents are shown before the PDF is made; ✂ under a page starts a document there or turns a sheet back into an ordinary page, and can be undone
- The page check counts pages and sheets; sheets with no pages after them are reported. Other QR codes, such as those on invoices, do not split the pack

## 1.7 — 2026-12-22
- PDF pages can be dragged into place with a mouse, or with a finger after a short hold; the arrow buttons stay
- Undo and redo (buttons, `Ctrl+Z`, `Ctrl+Shift+Z`) for moving, rotating, deleting, sorting, adding files, pairing and the fixes below; clearing the list cannot be undone and still asks first
- Two-sided scans from a one-sided scanner: all fronts, then all backs, in reverse or the same order, are put in pairs. Unequal halves are refused
- Finds empty pages (dust, edge shadows and punch holes are ignored, a lone page number counts as content) and pages turned sideways or upside down (by the shapes of Ukrainian and English letters and digits). Pages are only marked; removing and turning them is up to the user

## 1.6 — 2026-12-22
- Pages are processed in background threads (up to 4), so the page stays responsive on long jobs; processing goes on in a hidden tab. Where a browser does not allow threads (Safari with the file opened from disk) the page does the work itself, as before
- Page check: after every run the number of pages made is compared with the number in the source files; a created PDF is opened again and its pages are counted; files written into folders are checked by size
- One damaged page no longer stops the rest of the file: the other pages are made, the failed ones are listed, and the next folder search retries them. A page whose data is cut off is reported instead of coming out blank
- Folder mode: two files that would get the same page name are reported instead of one overwriting the other; the Excel report has a “Created” column
- Fixed: large solid black areas (codes, logos) no longer turn hollow when a clean page is saved as black and white
- Source split into modules (`src/converter/`, `src/shared/`); the build checks their syntax

## 1.5 — 2026-12-21
- Network access is blocked by the page itself (Content-Security-Policy); libraries are only the embedded ones, the CDN fallback for very old browsers is gone
- Dark theme with readable accents and visible field borders; theme switch (system / light / dark) in Settings
- Phones: all sections visible at once, controls at least 44 px high, history and folder tables readable on narrow screens
- Keyboard and screen readers: skip link, landmarks, live status messages, focus kept when moving pages and returned after the preview closes
- One main button per toolbar; confirmation before clearing pages or history and before resetting settings
- Fixed: page numbers hidden under thumbnails, size estimate stuck on "calculating…", enhancement preview shown in the wrong section, singular and plural forms

## 1.4 — 2026-12-16
- Product renamed to **Semekha Scan Converter** (was Scan Converter / СканКонвертер) in both languages: page title, interface, PDF metadata, Excel reports, exported settings and history file names
- Saved settings and history from earlier versions keep working

## 1.3 — 2026-12-15
- English interface with a language switch (sidebar and Settings); the choice is remembered, `?lang=en` / `?lang=uk` in the URL also works
- First visit: Ukrainian if the browser language is Ukrainian or settings from an earlier version exist, otherwise English
- Pages are now named `…_page1.jpg` in both languages (was `…_стор1.jpg`); pages split earlier with `_стор` are still recognised as done, so nothing is converted twice
- English template tokens `{name}`, `{date}`, `{folder}`; the Ukrainian ones keep working
- End-to-end tests (`npm test`): Chromium, Firefox, WebKit, both languages, whole-folder writing and auto-repeat
- Excel reports, history and PDF metadata follow the interface language

## 1.2 — 2026-12-15
- Online version on GitHub Pages
- PNG output and **Auto** format (1-bit PNG for black-and-white pages, JPEG for the rest)
- Auto-repeat for folders (every 5–60 minutes while open)
- Excel (`.xlsx`) reports and history export; "before → after" sizes
- Keyboard shortcuts; About page with features and release notes
- Compact interface, accordion settings panel, IBM Plex Sans font
- Fixes: results kept when switching sections; preview follows the latest added file

## 1.1 — 2026-12-15
- ERP-style interface: sections menu, toolbar, parameters panel
- Works fully offline (libraries embedded)
- Folder → PDF without duplicates; never overwrites foreign PDFs
- Deskew and background crop
- File name templates; PDF splitting (N pages, per page, per file, by size)
- Automatic 1-bit compression for black-and-white pages in PDF

## 1.0 — 2026-12-15
- Split TIFF/PDF into JPEG pages; whole folders without duplicates
- Merge into PDF with size estimate and "no larger than X MB" mode
- Image enhancement with preview; history and saved settings
