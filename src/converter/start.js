/* ================= старт ================= */
document.querySelectorAll('button:not([type])').forEach(b=>b.type='button');
document.querySelectorAll('svg:not([aria-label])').forEach(s=>s.setAttribute('aria-hidden','true'));
{const l=lang;lang='uk';applyLang(l);}
refreshAll();hdraw();drawPages();view(curView);
