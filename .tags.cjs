const fs=require('fs');
const src=fs.readFileSync(process.argv[2],'utf8');
const re=/<(\/?)([A-Za-z][\w.]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
let m; while((m=re.exec(src))){ const ln=src.slice(0,m.index).split('\n').length; if(ln>=250&&ln<=262||ln>=400&&ln<=412) console.log(ln, JSON.stringify(m[0]).slice(0,90)); }
