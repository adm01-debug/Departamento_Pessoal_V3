const fs=require('fs');
const src=fs.readFileSync('src/pages/AdminCatPage.tsx','utf8');
const tags=[...src.matchAll(/<(\/?)([A-Za-z][\w.]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/?>/g)];
const i=src.indexOf('<PageLayout');
const st=[];
for(const m of tags){ if(m.index<i) continue; const ln=src.slice(0,m.index).split('\n').length;
  if(m[1]){ st.pop(); if(!st.length){console.log('fecha',ln);break;} }
  else st.push(m[2]+'@'+ln);
}
console.log('restou', JSON.stringify(st));
