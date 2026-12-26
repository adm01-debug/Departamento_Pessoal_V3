const fs=require('fs');
const src=fs.readFileSync('src/pages/AdminCatPage.tsx','utf8');
const tags=[...src.matchAll(/<(\/?)([A-Za-z][\w.]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/?>/g)];
for(const m of tags){ const ln=src.slice(0,m.index).split('\n').length; if(ln>=254&&ln<=258) console.log(ln, JSON.stringify(m[0]).slice(0,80)); }
console.log('total tags',tags.length);
