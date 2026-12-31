import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:55173';
const SUPA = 'http://127.0.0.1:55441';
const ANON = process.env.ANON;

async function login(page, email) {
  const r = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Teste@123' }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('login falhou: ' + JSON.stringify(j));
  await page.goto(URL + '/');
  await page.evaluate(([k, tok]) => {
    for (const pre of ['sb-', '']) {
      localStorage.setItem(`${pre}auth-token`, JSON.stringify({
        access_token: tok.access_token, refresh_token: tok.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        expires_in: 3600, token_type: 'bearer', user: tok.user,
      }));
    }
  }, ['sb-', j.access_token]);
  await page.goto(URL + '/');
  await page.waitForTimeout(3000);
  return j;
}

const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE_ERR:', m.text().slice(0, 200)); });

await login(page, 'gestor@teste.local');
console.log('URL apos login:', page.url());

// tenta achar o link de Férias
const links = await page.$$eval('a', as => as.map(a => `${a.getAttribute('href')} :: ${a.innerText.trim().split('\n')[0]}`));
console.log('LINKS:', JSON.stringify(links.slice(0, 40)));

await browser.close();
