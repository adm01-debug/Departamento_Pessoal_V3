import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const URL = 'http://127.0.0.1:55991';
const out = { ts: d.ts, contas: {} };
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });

async function rest(jwt, path) {
  const r = await fetch(process.env.SUPABASE_URL + '/rest/v1/' + path, { headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + jwt } });
  const t = await r.text();
  let n = null; try { const j = JSON.parse(t); n = Array.isArray(j) ? j.length : null; } catch {}
  return { status: r.status, n, body: t.slice(0, 160) };
}

async function conta(c) {
  const r = {};
  const { data: l, error: le } = await sb.auth.signInWithPassword({ email: c.email, password: d.pwd });
  if (le) { r.loginErro = le.message; return r; }
  r.jwt_ok = !!l.session;
  const rest1 = await rest(l.session.access_token, 'folhas_pagamento?select=id&limit=5');
  r.rest_folhas_pagamento = rest1;
  r.rest_folha_itens = await rest(l.session.access_token, 'folha_itens?select=id&limit=5');
  for (const [k, q] of [['comissao_pode_ver','rpc/comissao_pode_ver'],['pode_gerir_rh','rpc/pode_gerir_rh'],['comissao_por_colaborador','rpc/comissao_por_colaborador']]) {
    const rr = await fetch(process.env.SUPABASE_URL + '/rest/v1/' + q, { method: 'POST', headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + l.session.access_token, 'Content-Type': 'application/json' }, body: '{}' });
    const tt = await rr.text();
    let n = null; try { const j = JSON.parse(tt); n = Array.isArray(j) ? j.length : null; } catch {}
    r['rest_' + k] = { status: rr.status, n, body: tt.slice(0, 160) };
  }
  await sb.auth.signOut();
  return r;
}

const br = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
for (const c of d.contas) {
  const r = await conta(c);
  const ctx = await br.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await page.goto(URL + '/login', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(() => localStorage.setItem('dp-tour-completed', 'true'));
  await page.getByLabel(/e-?mail/i).first().fill(c.email);
  await page.getByLabel(/senha|password/i).first().fill(d.pwd);
  await page.getByRole('button', { name: /entrar|login|acessar/i }).first().click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 25000 }).catch(() => {});
  r.afterLogin = page.url().replace(URL, '');
  await page.waitForTimeout(1200);
  for (const rota of ['/comissoes', '/folha']) {
    await page.goto(URL + rota, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3500);
    const txt = (await page.locator('main, body').first().innerText()).replace(/\s+/g, ' ').trim();
    const shot = `${process.argv[3]}/captura-${c.papel}-${rota.replace(/\//g, '')}.png`;
    await page.screenshot({ path: shot, fullPage: false });
    r['tela' + rota] = { url: page.url().replace(URL, ''), titulo: await page.title(), texto: txt.slice(0, 1500), shot };
  }
  r.erros = errs;
  out.contas[c.papel] = r;
  await ctx.close();
}
await br.close();
writeFileSync(process.argv[3] + '/resultado.json', JSON.stringify(out, null, 1));
for (const [p, r] of Object.entries(out.contas)) {
  console.log('=== ', p, '=== afterLogin', r.afterLogin, 'jwt', r.jwt_ok);
  console.log('  /comissoes ->', r['tela/comissoes'].url, '|', r['tela/comissoes'].texto.slice(0, 420));
  console.log('  /folha ->', r['tela/folha'].url, '|', r['tela/folha'].texto.slice(0, 420));
  console.log('  REST folhas_pagamento', JSON.stringify(r.rest_folhas_pagamento));
  console.log('  REST folha_itens', JSON.stringify(r.rest_folha_itens));
  console.log('  REST comissao_pode_ver', JSON.stringify(r.rest_comissao_pode_ver));
  console.log('  REST pode_gerir_rh', JSON.stringify(r.rest_pode_gerir_rh));
  console.log('  REST comissao_por_colaborador', JSON.stringify(r.rest_comissao_por_colaborador));
  if (r.erros?.length) console.log('  erros', r.erros.join(' | ').slice(0, 200));
}
