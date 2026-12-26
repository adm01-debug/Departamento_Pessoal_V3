const fs=require('fs');
function show(p, range){
  const src=fs.readFileSync(p,'utf8');
  const i=src.indexOf('<PageLayout');
  const tags=[...src.matchAll(/<(\/?)([A-Za-z][\w.]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/?>/g)];
  let depth=0, started=false;
  for(const m of tags){ if(m.index<i) continue; const ln=src.slice(0,m.index).split('\n').length;
    if(!started && ln>range[1]) break;
    if(m[1]) depth--; else depth++;
    if(depth<=0 && Math.abs(depth)>3){ console.log('quebra perto da linha',ln, JSON.stringify(m[0]).slice(0,70)); break; }
  }
}
show('src/pages/AdminCatPage.tsx',[0,9999]);
