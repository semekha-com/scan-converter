const $=id=>document.getElementById(id);
const VER='1.8',REL='22.12.2026';
const direct=('showDirectoryPicker' in window)&&window.self===window.top;
const inClaude=!!(window.claude&&window.claude.use);
let dl=null;
if(inClaude){window.claude.use('downloads').then(d=>{dl=d;}).catch(()=>{});}

