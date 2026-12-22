/* статичні тексти сторінки: українська → англійська */
const I18N={
'Зображення та PDF — в обидва боки':'Images and PDF — both ways',
'Розбити на сторінки':'Split into pages','Файли':'Files','Ціла папка':'Whole folder','Зібрати PDF':'Merge into PDF','Сервіс':'Tools','Історія':'History','Налаштування':'Settings',
'Автор і розробник':'Author and developer','Питання та помилки':'Questions and bug reports','Мова / Language':'Language / Мова',
'Формат і назви':'Format and names','Формат':'Format','Авто: ч/б → PNG, решта → JPEG':'Auto: B/W → PNG, the rest → JPEG',
'Роздільність':'Resolution','Максимум — 300 dpi':'Maximum — 300 dpi','Оптимально — 200 dpi':'Optimal — 200 dpi','Компактно — 150 dpi':'Compact — 150 dpi',
'JPEG на сторінку: ~1 МБ / ~400 КБ / ~250 КБ.':'JPEG per page: ~1 MB / ~400 KB / ~250 KB.',
'Шаблон назви':'Name template','{назва} {N} {дата} {папка} ·':'{name} {N} {date} {folder} ·',
'назва_page1':'name_page1','назва_p1':'name_p1','дата_назва_1':'date_name_1',
'Що шукати':'What to look for','Якщо є TIFF і PDF з однаковою назвою':'If a TIFF and a PDF have the same name',
'Брати лише TIFF':'Use only the TIFF','Брати лише PDF':'Use only the PDF','Брати обидва (PDF з позначкою _pdf)':'Use both (PDF pages get a _pdf suffix)',
'Куди зберігати сторінки':'Where to save pages','Поруч з оригіналом':'Next to the original','У підпапку «jpg»':'In a “jpg” subfolder',
'Що збирати в PDF':'What to merge into PDF','Як групувати':'Grouping','Уся папка → один PDF':'Whole folder → one PDF','Кожен файл → окремий PDF':'Each file → its own PDF',
'Пропускати сторінки, нарізані цією програмою':'Skip pages split by this app',
'За шаблоном назви, напр. «…_page1.jpg». Чужі PDF не перезаписуються.':'Matched by the name template, e.g. “…_page1.jpg”. PDFs made by other programs are never overwritten.',
'Обхід папок':'Folder scan','Шукати в підпапках':'Include subfolders','Не заходити в папки':'Skip folders named','Через кому; приховані — завжди.':'Comma-separated; hidden folders are always skipped.',
'Якщо результат уже є':'If the result already exists','Пропускати готові':'Skip finished','Перезаписувати':'Overwrite','Неповні доробляються, змінені — переробляються.':'Incomplete ones are completed, changed ones are redone.',
'Прогноз розміру':'Estimated size','Результат':'Output','Назва PDF':'PDF name','Розділити':'Split',
'Не ділити — один PDF':'Don’t split — one PDF','По N сторінок':'Every N pages','Кожна сторінка окремо':'One page per file','За вихідними файлами':'By source file','Частинами до X МБ':'Parts of up to X MB',
'Сторінок у частині':'Pages per part','Не більше МБ на частину':'Max MB per part','Якість не змінюється.':'Quality is not changed.','Кілька частин — одним ZIP.':'Several parts are saved as one ZIP.',
'Стиснення PDF':'PDF compression','Без втрат':'Lossless','PDF і JPEG вставляються як є':'PDF and JPEG are inserted as is','Задати якість':'Set quality','Ви обираєте dpi і якість':'You choose dpi and quality',
'Під розмір файлу':'Fit a file size','Найкраща якість, що влазить':'Best quality that fits',
'300 dpi — друк, розпізнавання':'300 dpi — print, OCR','200 dpi — оптимально':'200 dpi — optimal','150 dpi — компактно':'150 dpi — compact','100 dpi — лише для екрана':'100 dpi — screen only',
'Якість JPEG':'JPEG quality','Не більше, МБ':'Max size, MB','1 МБ':'1 MB','2 МБ':'2 MB','5 МБ':'5 MB','10 МБ':'10 MB','20 МБ':'20 MB',
'Ч/б сторінки — без втрат, у рази менше':'B/W pages — lossless and much smaller','Скани зберігаються 1-бітними; колір і фото не зачіпаються.':'Scans are stored as 1-bit; colour pages and photos are not affected.',
'Розмір сторінок':'Page size','Як в оригіналі':'As in the original','Усі на A4 (вписати)':'All A4 (fit)',
'Покращення зображення':'Image enhancement','вимкнено':'off','Попередній перегляд з\'явиться, щойно ви додасте файл.':'A preview appears as soon as you add a file.',
'Було':'Before','Стане':'After','Переглянути крупно':'View larger','Для документів':'For documents','Для фото':'For photos','Скинути':'Reset',
'Вирівняти перекіс':'Deskew','За рядками тексту, до 8°':'By text lines, up to 8°','Обрізати фон навколо документа':'Crop the background around the document','Стіл на фото, чорні смуги сканера':'Desk in a photo, black scanner edges',
'Автопокращення':'Auto enhance','Сірий папір → білий':'Grey paper → white','Яскравість':'Brightness','Контраст':'Contrast','Відбілити фон':'Whiten background','Прибирає шум, зменшує розмір':'Removes noise, reduces size',
'Підвищити різкість':'Sharpen','Колір':'Colour','Відтінки сірого':'Greyscale','Чорно-білий — для документів':'Black and white — for documents',
'Ч/б: PDF і PNG у 8–10 разів менші; печатки стануть чорними.':'B/W: PDF and PNG are 8–10× smaller; stamps turn black.',
'Додати файли':'Add files','Завантажити все (ZIP)':'Download all (ZIP)','Очистити':'Clear','Обрати папку':'Choose folder','Знайти':'Find','Конвертувати':'Convert','Зупинити':'Stop',
'Автоповтор':'Auto-repeat','Поки програма відкрита, сама шукає й обробляє нові файли в обраній папці':'While the app is open, it finds and processes new files in the chosen folder',
'вимк.':'off','кожні 5 хв':'every 5 min','кожні 15 хв':'every 15 min','кожні 30 хв':'every 30 min','щогодини':'hourly',
'Таблиця всіх знайдених файлів з розмірами — в Excel':'Table of all found files with sizes, in Excel','Звіт Excel':'Excel report',
'Сортувати за назвою':'Sort by name',
'Аркуші з QR':'QR sheets','Пачки з аркушами QR → документи':'Packs with QR sheets → documents','Кожен PDF або TIFF з аркушами QR ділиться на документи у власну підпапку. Файли без аркушів і оригінали не змінюються.':'Each PDF or TIFF with QR sheets is split into documents in its own subfolder. Files without sheets and the originals are not changed.',
'Повертати перевернуті сторінки рівно':'Turn pages upright','За напрямом тексту; якщо програма не певна, сторінка лишається як є. Перевірте результат.':'By the direction of the text; if the app is not sure, the page stays as it is. Check the result.',
'Ціла папка пачок з аркушами QR → документи в підпапках':'A whole folder of packs with QR sheets → documents in subfolders',
'— поділ пачок за аркушами з QR у цілій папці, також з автоповтором; повертання перевернутих сторінок під час збирання папки в PDF.':'— splitting packs by QR sheets in a whole folder, also with auto-repeat; turning pages upright when a folder is merged into PDF.',
'За аркушами з QR':'By QR separator sheets','Назви документів, по одній у рядку':'Document names, one per line','Порожньо — один аркуш без назви: його можна копіювати.':'Empty — one sheet without a name: it can be copied.','Створити аркуші (PDF)':'Make sheets (PDF)',
'Надрукуйте аркуші, покладіть по одному перед кожним документом і проскануйте всю пачку разом. Кожен документ стане окремим PDF з назвою з аркуша.':'Print the sheets, put one before each document and scan the whole pack at once. Each document becomes a separate PDF named from its sheet.',
'Поділ пачки за аркушами-розділювачами з QR і друк таких аркушів':'Splitting a pack by QR separator sheets and printing such sheets',
'— поділ пачки за аркушами з QR: надрукуйте аркуші з назвами, проскануйте все разом, кожен документ стане окремим PDF.':'— splitting a pack by QR sheets: print sheets with names, scan everything at once, each document becomes a separate PDF.',
'Скасувати':'Undo','Повернути зміну':'Redo','Двосторонній скан':'Two-sided scan','Знайти порожні й перевернуті':'Find empty and turned pages',
'Для сканера, що знімає один бік: спершу всі лицьові сторінки, потім усі зворотні. Програма складе їх парами.':'For a scanner that reads one side: first all the fronts, then all the backs. The app puts them in pairs.',
'Зворотні скановано':'Backs were scanned','з останньої до першої (пачку перевернули)':'from the last to the first (the stack was flipped)','з першої до останньої':'from the first to the last','Скласти парами':'Put in pairs',
'Створити PDF':'Create PDF','Зберегти всю історію в Excel':'Save the whole history to Excel','Експорт в Excel':'Export to Excel','Очистити історію':'Clear history',
'Перетягніть TIFF або PDF':'Drop TIFF or PDF files here','або натисніть, щоб обрати':'or click to choose',
'Папку не обрано':'No folder chosen','Натисніть тут або «Обрати папку» на панелі інструментів.':'Click here or “Choose folder” on the toolbar.','Файл':'File','Сторінок':'Pages','Стан':'Status',
'Перетягніть PDF, JPEG, PNG або TIFF':'Drop PDF, JPEG, PNG or TIFF files here','або натисніть, щоб обрати. Нові сторінки стануть у кінець.':'or click to choose. New pages are added at the end.',
'Вести історію виконаної роботи':'Keep a history of completed work','Зберігається лише в цьому браузері на цьому комп\'ютері. До 300 записів.':'Stored only in this browser on this computer. Up to 300 entries.',
'Коли':'When','Дія':'Action','Деталі':'Details','Історія порожня':'History is empty','Тут з\'являтимуться записи про конвертації та створені PDF.':'Conversions and created PDFs will be listed here.',
'реліз':'release','· зображення та PDF — в обидва боки':'· images and PDF — both ways',
'TIFF і PDF → JPEG або PNG, кожна сторінка окремо':'TIFF and PDF → JPEG or PNG, one file per page','Формат «Авто»: ч/б сторінки в PNG (у 8 разів менше), фото в JPEG':'“Auto” format: B/W pages as PNG (8× smaller), photos as JPEG',
'Роздільність 150 / 200 / 300 dpi':'150 / 200 / 300 dpi','Шаблон назв: {назва}, {N}, {дата}, {папка}':'Name template: {name}, {N}, {date}, {folder}',
'Цілі папки':'Whole folders','Обхід підпапок, список винятків':'Subfolders, exclusion list','Без дублів: готове пропускається, неповне доробляється, змінене переробляється':'No duplicates: finished files are skipped, partial ones completed, changed ones redone',
'Пари TIFF + PDF з однаковою назвою не дублюються':'TIFF + PDF pairs with the same name are processed once','Автоповтор кожні 5–60 хв, поки програма відкрита':'Auto-repeat every 5–60 min while the app is open','Звіт Excel із розмірами «було → стало»':'Excel report with “before → after” sizes',
'PDF, JPEG, PNG, TIFF → один PDF; порядок, поворот, видалення сторінок':'PDF, JPEG, PNG, TIFF → one PDF; reorder, rotate, delete pages','Без втрат, задана якість або «не більше X МБ» з прогнозом розміру':'Lossless, chosen quality or “no larger than X MB” with a size estimate',
'Ч/б сторінки — 1-бітні, у рази менші':'B/W pages are 1-bit and much smaller','Розділення: по N сторінок, кожна окремо, за файлами, частинами до X МБ':'Split: every N pages, one per file, by source file, parts up to X MB','Ціла папка → PDF; чужі PDF не перезаписуються':'Whole folder → PDF; other programs’ PDFs are never overwritten',
'Вирівнювання перекосу й обрізання фону':'Deskew and background crop','Автопокращення, яскравість, контраст, різкість':'Auto enhance, brightness, contrast, sharpening','Відбілення фону, сірий і чорно-білий режим':'Background whitening, greyscale and black-and-white','Перегляд «Було / Стане»':'“Before / After” preview',
'Історія роботи й експорт в Excel':'Work history and Excel export','Налаштування запам\'ятовуються; файл налаштувань для колег':'Settings are remembered; a settings file for colleagues','Працює без інтернету, файли нікуди не надсилаються':'Works offline, files are never sent anywhere','Українська та англійська мова інтерфейсу':'Ukrainian and English interface',
'Гарячі клавіші':'Keyboard shortcuts','Обрати папку або додати файли':'Choose a folder or add files','Головна дія: знайти / конвертувати / створити PDF':'Main action: find / convert / create PDF','Зупинити обробку':'Stop processing','Перейти до розділу меню':'Go to a menu section',
'Що нового':'What’s new','— сторінки PDF перетягуються мишею або пальцем; скасування кожної зміни; двосторонній скан складається парами; пошук порожніх і перевернутих сторінок.':'— PDF pages can be dragged with a mouse or a finger; every change can be undone; two-sided scans are put in pairs; empty and turned pages are found.','Двосторонній скан парами; пошук порожніх і перевернутих сторінок; скасування змін':'Two-sided scans in pairs; finding empty and turned pages; undo','Скасувати / повернути зміну сторінок PDF':'Undo / redo a change to PDF pages','— обробка у фоні: сторінка не зависає навіть на сотнях аркушів і працює у прихованій вкладці; звірка сторінок після кожного запуску; одна пошкоджена сторінка не зупиняє решту файлу.':'— background processing: the page stays responsive even with hundreds of sheets and keeps working in a hidden tab; pages are counted after every run; one damaged page no longer stops the rest of the file.','— чіткіша темна тема й перемикач теми, зручніше на телефоні та з клавіатури, підтвердження перед очищенням, мережу заборонено в самій сторінці.':'— clearer dark theme and a theme switch, easier to use on phones and with a keyboard, confirmation before clearing, network access blocked by the page itself.','— нова назва Semekha Scan Converter в обох мовах, метаданих PDF, звітах Excel і назвах файлів.':'— renamed to Semekha Scan Converter in both languages, PDF metadata, Excel reports and file names.','— англійська мова інтерфейсу.':'— English interface.',
'— онлайн-версія на GitHub Pages, формат PNG і «Авто», автоповтор, звіт Excel, «було → стало», гарячі клавіші, компактний інтерфейс, шрифт IBM Plex Sans.':'— online version on GitHub Pages, PNG and “Auto” formats, auto-repeat, Excel report, “before → after”, keyboard shortcuts, compact interface, IBM Plex Sans font.',
'— інтерфейс із меню й панеллю параметрів, робота без інтернету, папка → PDF, вирівнювання й обрізання, шаблон назв, розділення PDF.':'— interface with a menu and a parameters panel, offline mode, folder → PDF, deskew and crop, name template, PDF splitting.',
'— розбиття TIFF і PDF на JPEG, цілі папки без дублів, збирання PDF зі стисненням, покращення зображення, історія.':'— split TIFF and PDF into JPEG, whole folders without duplicates, merge into compressed PDF, image enhancement, history.',
'Усі параметри й останній відкритий розділ запам\'ятовуються самі. Файлом налаштувань можна поділитися з колегами, щоб усі працювали однаково.':'All parameters and the last opened section are remembered automatically. Share a settings file with colleagues so everyone works the same way.',
'Зберегти у файл':'Save to file','Завантажити з файлу':'Load from file','Скинути до стандартних':'Reset to defaults',
'Про програму':'About','— зображення та PDF в обидва боки.':'— images and PDF, both ways.','Автор і розробник —':'Author and developer —','. Створено за допомогою ШІ.':'. Built with the help of AI.',
'Питання та помилки:':'Questions and bug reports:','Усі файли обробляються лише у вашому браузері й нікуди не надсилаються.':'All files are processed only in your browser and are never sent anywhere.',
'Ліцензії':'Licenses','Програма поширюється за':'The app is distributed under the','ліцензією Apache 2.0':'Apache License 2.0',
'Використані бібліотеки (повні тексти ліцензій — наприкінці HTML-файлу):':'Libraries used (full license texts are at the end of the HTML file):',
'JSZip © S. Knightley та ін. — MIT (обрано з MIT/GPLv3)':'JSZip © S. Knightley et al. — MIT (chosen from MIT/GPLv3)','шрифт IBM Plex Sans © IBM — SIL OFL 1.1':'IBM Plex Sans font © IBM — SIL OFL 1.1',
'Попередній перегляд':'Preview','Попередній перегляд покращення':'Enhancement preview','Закрити':'Close',
'Перейти до основного вмісту':'Skip to main content','Меню програми':'App menu','Розділи':'Sections','Параметри':'Parameters','Перебіг обробки':'Processing progress',
'Тема':'Theme','Як у системі':'System','Світла':'Light','Темна':'Dark'
};
/* перекладає текстові вузли й підказки; оригінал запам'ятовується, тож можна повернутися */
function i18nDom(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n=w.nextNode();n;n=w.nextNode()){
    const p=n.parentNode;if(p&&(p.nodeName==='SCRIPT'||p.nodeName==='STYLE'))continue;
    if(n.__uk===undefined){const k=n.nodeValue.trim();if(!k||!I18N[k])continue;n.__uk=n.nodeValue;n.__en=n.nodeValue.replace(k,I18N[k]);}
    if(n.nodeValue!==n.__uk&&n.nodeValue!==n.__en)continue; /* текст уже змінено програмою */
    n.nodeValue=lang==='en'?n.__en:n.__uk;
  }
  root.querySelectorAll('[title],[aria-label]').forEach(el=>{
    el.__ukA=el.__ukA||{};
    for(const a of ['title','aria-label']){
      const v=el.getAttribute(a);if(v==null)continue;
      if(el.__ukA[a]===undefined){if(!I18N[v])continue;el.__ukA[a]=v;}
      el.setAttribute(a,lang==='en'?I18N[el.__ukA[a]]:el.__ukA[a]);
    }
  });
}
const WHAT_UK={'Файли → JPEG':'Файли → сторінки','Папка → JPEG':'Папка → сторінки'};
const WHAT_EN={'Файли → JPEG':'Files → pages','Файли → сторінки':'Files → pages','Папка → JPEG':'Folder → pages','Папка → сторінки':'Folder → pages','Папка → PDF':'Folder → PDF','Зібрано PDF':'PDF created'};
const whatL=w=>lang==='en'?(WHAT_EN[w]||w):(WHAT_UK[w]||w);
$('ver').textContent=VER;$('ver2').textContent=VER;$('ver3').textContent=VER;$('rel3').textContent=REL;$('rel').textContent=REL;

