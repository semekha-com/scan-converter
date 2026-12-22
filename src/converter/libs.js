Object.assign(GLB,{jsqr:'jsQR',qrgen:'qrcode'}); /* лише в конвертері */
function netTexts(){
  $('netb').textContent=offline?T('● працює без інтернету','● works offline'):T('● оновіть браузер','● update your browser');
  $('netInfo').textContent=offline?T('Усі бібліотеки вбудовані — інтернет не потрібен.','All libraries are built in — no internet needed.'):T('Цей браузер застарілий: він не може розпакувати вбудовані бібліотеки. Оновіть його.','This browser is too old to unpack the built-in libraries. Please update it.');
}
netTexts();
