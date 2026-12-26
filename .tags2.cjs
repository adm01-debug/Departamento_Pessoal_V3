const fs=require('fs');
const src=fs.readFileSync('src/pages/AdminCatPage.tsx','utf8');
const i=src.indexOf('<PageLayout');
const seg=src.slice(i,i+200);
console.log(JSON.stringify(seg));
const re=/<(\/?)([A-Za-z][\w.]*)/g; let m;
while((m=re.exec(seg))) console.log(m.index, JSON.stringify(m[0]));
