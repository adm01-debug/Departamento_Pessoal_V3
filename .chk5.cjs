const fs=require('fs');
const src=fs.readFileSync('src/pages/AdminCatPage.tsx','utf8');
const i=src.indexOf('<Select\n');
const seg=src.slice(i, i+300);
console.log(JSON.stringify(seg));
console.log(/<Select[\s\S]*?>/.test(seg), JSON.stringify(seg.match(/<Select[\s\S]*?>/)));
