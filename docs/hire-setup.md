# Preparing a working copy

How to set up your own working copy of this repository so that you can change the page and check that nothing broke. Run every step yourself, in your own working copy, under your own user.

## What you need

- **Node.js 24** (tested with 24 and 26; 20 or later should work). Check with `node -v`.
- git.
- Internet access for the first `npm install` and the browser download. The app itself works offline.

## Steps

From the repository root:

```bash
npm install --no-package-lock
npx playwright install chromium
npm run build
BROWSERS=chromium npm test
```

- `npm install --no-package-lock`: the repository has no lock file and must not get one. Do not commit `package-lock.json`.
- `npx playwright install chromium` downloads the browser the tests drive. On a fresh Linux machine Playwright may also need system libraries (`npx playwright install-deps chromium`, run as root). If you cannot run that yourself, ask the machine's administrator.
- `npm run build` turns `src/scan-converter.html` into `index.html`. **Run it after every change to the source**, before testing: the tests open `index.html`, not the source.
- `BROWSERS=chromium npm test` runs the end-to-end tests in Chromium only. Without `BROWSERS` the tests also try Firefox and WebKit. If those browsers are not installed, the run fails with "Executable doesn't exist" instead of a real result.

## What counts as green

The last lines of the run look like this:

```
63 passed, 0 failed. Screenshots: tests/e2e/.out/shots
```

and the command exits with code 0 (`echo $?` prints `0`).

- **Green:** `0 failed`, exit code 0. With Chromium only there are 63 checks at the time of writing; the number grows when tests are added.
- **Not green:** any `FAIL` line, any `crashed` line, or a non-zero exit code. A line that names the failing check and its detail is printed above the summary.

## Screenshots

Each run writes screenshots of the main screens to `tests/e2e/.out/shots/`:

`en-split-files.png`, `en-split-dir.png`, `en-pdf-files.png`, `en-pdf-filled.png`, `en-pdf-dir.png`, `en-history.png`, `en-history-filled.png`, `en-settings.png`, `en-mobile.png`, `uk-settings.png`.

The folder is overwritten on every run, so copy it somewhere else before you change anything if you need "before" pictures. It is ignored by git; never commit it.

## Before you hand in a change

- `npm run build`, then `BROWSERS=chromium npm test`: green.
- `git status` shows only the files you meant to change, plus `index.html` (rebuilt). No `package-lock.json`, nothing under `tests/e2e/.out/`.
- The page loads nothing from the internet: the tests check this, and it must stay so. Do not add external scripts, fonts, analytics, counters or cookies.
