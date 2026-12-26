const fs=require('fs');
const {parse}=require('@babel/parser');
for (const p of ['src/pages/AdminCatPage.tsx','src/pages/AdminExtintoresPage.tsx','src/pages/AdminRegimentoInternoPage.tsx']) {
  try{ parse(fs.readFileSync(p,'utf8'),{sourceType:'module',plugins:['jsx','typescript']}); console.log(p,'OK'); }
  catch(e){ console.log(p,'ERRO',e.message); }
}
