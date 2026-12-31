import { chromium } from '@playwright/test';
const BASE = process.env.BASE || 'http://127.0.0.1:55173';
const out = [];
const log = (...a) => { console.log(...a); out.push(a.join(' ')); };

const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();

await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
await page.fill('input[type=email]', 'gestor@teste.local');
await page.fill('input[type=password]', 'Teste@123');
await page.click('button[type=submit]');
await page.waitForURL(/\/dashboard/, { timeout: 60000 }).catch(() => {});
log('URL_APOS_LOGIN=' + page.url());

await page.goto(BASE + '/ferias?aba=solicitacoes', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const abas = await page.locator('[role=tab]').allInnerTexts();
log('ABAS=' + JSON.stringify(abas));
// abre a aba solicitacoes pelo clique (URL pode nao refletir)
const tabSol = page.getByRole('tab', { name: /solicit/i });
if (await tabSol.count()) await tabSol.first().click();
await page.waitForTimeout(3500);
const txtSol = (await page.locator('body').innerText());
log('--- ABASOLICITACOES ---');
log(txtSol.split('\n').filter(Boolean).slice(0, 60).join(' | '));
log('TEM_TITULO_DECIDIR=' + /Férias da equipe para você decidir/i.test(txtSol));
log('TEM_CARLA=' + /Carla da Equipe/.test(txtSol));
log('TEM_CLAUDIO=' + /Claudio da Equipe/.test(txtSol));
log('TEM_OUTRA_EQUIPE=' + /Outra Equipe/.test(txtSol));

const tabCal = page.getByRole('tab', { name: /calend/i });
if (await tabCal.count()) await tabCal.first().click();
await page.waitForTimeout(3500);
const txtCal = await page.locator('body').innerText();
log('--- ABACALENDARIO ---');
log(txtCal.split('\n').filter(Boolean).slice(0, 60).join(' | '));
log('AUS_TEM_CARLA=' + /Carla da Equipe/.test(txtCal));
log('AUS_VAZA_MOTIVO=' + /depress|F32|doen[cç]a|CID|atestado|afastament/i.test(txtCal));
await page.screenshot({ path: '/tmp/tela-calendario.png', fullPage: true });
const tabSol2 = page.getByRole('tab', { name: /solicit/i });
if (await tabSol2.count()) await tabSol2.first().click();
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/tela-solicitacoes.png', fullPage: true });
await browser.close();
