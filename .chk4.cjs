const fs=require('fs');
const p='src/pages/AdminCatPage.tsx';
const src=fs.readFileSync(p,'utf8');
// fix Select: value=... \n onValueChange=...\n >  ->  value=...\n onValueChange=...\n>
const out=src.replace(/(\{[^}]*\})\n(\s+)>\n/g, '$1\n$2>\n');
fs.writeFileSync(p,out);
console.log(out===src?'nada mudou':'corrigido');
