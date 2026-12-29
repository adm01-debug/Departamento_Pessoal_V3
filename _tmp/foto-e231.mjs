import { chromium } from '@playwright/test';
import fs from 'node:fs';

const URL_SB = 'https://projeto.exemplo.supabase.co';
const REF = 'projeto';
const EMPRESA = '11111111-1111-4111-8111-111111111111';
const P1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const P2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER = '99999999-9999-4999-8999-999999999999';
const agora = new Date('2026-12-29T12:00:00Z').toISOString();

const diferencas = [
  { id: 'd1', empresa_id: EMPRESA, colaborador_id: P1, campo: 'cargo_id', situacao: 'pendente',
    valores: { bitrix: null, planilha_rh: 'c1' }, aberta_em: agora, escolhido_em: null, escolhido_por: null,
    escolhido_por_email: null, origem_escolhida: null, valor_escolhido: null, observacao: null },
  { id: 'd2', empresa_id: EMPRESA, colaborador_id: P1, campo: 'data_admissao', situacao: 'pendente',
    valores: { bitrix: '2023-04-01', planilha_rh: '2023-03-15' }, aberta_em: agora, escolhido_em: null,
    escolhido_por: null, escolhido_por_email: null, origem_escolhida: null, valor_escolhido: null, observacao: null },
  { id: 'd3', empresa_id: EMPRESA, colaborador_id: P2, campo: 'salario_base', situacao: 'pendente',
    valores: { bitrix: '3500.00', planilha_rh: '3650.00' }, aberta_em: agora, escolhido_em: null,
    escolhido_por: null, escolhido_por_email: null, origem_escolhida: null, valor_escolhido: null, observacao: null },
  { id: 'd4', empresa_id: EMPRESA, colaborador_id: P2, campo: 'jornada_id', situacao: 'resolvida',
    valores: { bitrix: 'j1', planilha_rh: 'j1' }, aberta_em: agora, escolhido_em: agora,
    escolhido_por: USER, escolhido_por_email: 'rh@exemplo.test',
    origem_escolhida: 'planilha_rh', valor_escolhido: 'j1', observacao: null },
];

const situacoes = [
  { colaborador_id: P1, empresa_id: EMPRESA, nome_completo: 'Maria Exemplo da Silva', status: 'ativo',
    cadastro_incompleto: true, falta_para_ativar: [], falta_completar: ['cargo_id', 'data_admissao'],
    conferencias_pendentes: 2 },
  { colaborador_id: P2, empresa_id: EMPRESA, nome_completo: 'Joao Exemplo Pereira', status: 'pendente',
    cadastro_incompleto: true, falta_para_ativar: ['cpf', 'pis'], falta_completar: ['salario_base'],
    conferencias_pendentes: 1 },
];

const listas = { cargos: [{ id: 'c1', nome: 'Analista de RH' }], jornadas: [{ id: 'j1', nome: 'Comercial 44h' }] };

const sessao = {
  access_token: 'token-inventado-para-foto', token_type: 'bearer', expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'refresh-inventado',
  user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'rh@exemplo.test',
    app_metadata: {}, user_metadata: { nome: 'RH Exemplo' }, created_at: agora },
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
// O bridge devolve { data, count, error } -- devolver o array cru faz a consulta
// terminar com data undefined e a tela nunca sai do carregando.
const dados = (rows) => json({ data: rows, count: rows.length, error: null });

await ctx.addInitScript(([ref, s]) => {
  localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(s));
  localStorage.setItem('dp-dev-papeis', JSON.stringify(['admin', 'rh']));
}, [REF, sessao]);

const page = await ctx.newPage();
const tabelas = {
  colaboradores_conferencia: diferencas,
  vw_colaboradores_situacao_cadastro: situacoes,
  empresas: [{ id: EMPRESA, razao_social: 'Empresa Exemplo Ltda', cnpj: '00000000000100', nome_fantasia: 'Exemplo', ativa: true }],
  cargos: listas.cargos,
  jornadas: listas.jornadas,
};
const rpc = {
  get_user_roles: ['admin', 'rh'],
  get_my_user_empresas: [{ empresa_id: EMPRESA, user_id: USER, is_default: true }],
};

await page.route('**/external-db-bridge', (route) => {
  const pedido = JSON.parse(route.request().postData() || '{}');
  const alvo = pedido.fn || pedido.table;
  const linhas = pedido.fn ? (rpc[alvo] ?? []) : (tabelas[alvo] ?? []);
  console.log('BRIDGE', pedido.action, alvo, linhas.length);
  return route.fulfill(dados(linhas));
});
await page.route('**/auth/v1/user*', (route) => route.fulfill(json(sessao.user)));
await page.route('**/auth/v1/token*', (route) => route.fulfill(json(sessao)));
await page.route('**/auth/v1/**', (route) => route.fulfill(json({})));
// catch-all de functions removido: engolia o external-db-bridge.
await page.route('**/functions/v1/tabelas-dominio', (route) => route.fulfill(json({ data: [], error: null })));

page.on('request', (r) => { const u=r.url(); if(!u.includes('/src/')&&!u.includes('/node_modules/')&&!u.includes('@vite')&&!u.includes('@react-refresh')&&!u.includes('fonts.google')) console.log('REQ', r.method(), u.slice(0,120)); });
page.on('console', (m) => { if(m.type()==='error') console.log('CERRO', m.text().slice(0,250)); });
page.on('pageerror', (e) => console.log('PERRO', e.message.slice(0,250)));
await page.goto('http://localhost:4173/conferencia-cadastro', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);

fs.mkdirSync('_tmp/fotos', { recursive: true });
await page.screenshot({ path: '_tmp/fotos/e231-conferencia.png', fullPage: true });
const texto = await page.locator('body').innerText();
fs.writeFileSync('_tmp/fotos/e231-conferencia.txt', texto);
console.log('URL:', page.url());
console.log(texto.slice(0, 1500));
await browser.close();
