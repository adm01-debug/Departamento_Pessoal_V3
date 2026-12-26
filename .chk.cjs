const fs=require('fs');
const src=fs.readFileSync('src/pages/AdminCatPage.tsx','utf8');
const i=src.indexOf('<PageLayout');
let depth=0;
const re=/<(\/?)([A-Za-z][\w.]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/?>/g;
let m; let started=false;
while((m=re.exec(src))){
  if(m.index<i) continue;
  const ln=src.slice(0,m.index).split('\n').length;
  if(m[1]) depth--; else depth++;
  if(!started){started=true;}
  if(depth<=0){ console.log('fecha em',ln, JSON.stringify(m[0]).slice(0,60)); console.log(JSON.stringify(src.slice(m.index-120,m.index+40))); break;}
}
console.log('final depth',depth);
