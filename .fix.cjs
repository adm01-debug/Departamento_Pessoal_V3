const fs=require('fs');
for (const p of ['src/pages/AdminCatPage.tsx','src/pages/AdminExtintoresPage.tsx','src/pages/AdminRegimentoInternoPage.tsx']){
  let s=fs.readFileSync(p,'utf8');
  const i=s.indexOf('<PageLayout');
  // find <Dialog after PageLayout
  const d=s.indexOf('<Dialog open=', i);
  // find matching </Dialog>
  const cd=s.indexOf('</Dialog>', d);
  // region between end of </Dialog> and next blank line
  let k=s.indexOf('\n', cd);
  const seg=s.slice(cd, k+200);
  s = s.slice(0, cd+9) + '\n      }' + s.slice(k);
  // remove the old stray '}' line that followed
  fs.writeFileSync(p,s);
  console.log(p, JSON.stringify(s.slice(cd-40, cd+260)));
}
