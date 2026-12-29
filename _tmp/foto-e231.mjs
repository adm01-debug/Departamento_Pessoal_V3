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

await ctx.addInitScript(([ref, s]) => {
  localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(s));
  localStorage.setItem('dp-dev-papeis', JSON.stringify(['admin', 'rh']));
}, [REF, sessao]);

const page = await ctx.newPage();
await page.route('**/rest/v1/**', (route) => {
  const tabela = route.request().url().split('/rest/v1/')[1].split('?')[0];
  if (tabela === 'colaboradores_conferencia') return route.fulfill(json(diferencas));
  if (tabela === 'vw_colaboradores_situacao_cadastro') return route.fulfill(json(situacoes));
  if (tabela === 'empresas') return route.fulfill(json([{ id: EMPRESA, razao_social: 'Empresa Exemplo Ltda', cnpj: '00000000000100' }]));
  if (listas[tabela]) return route.fulfill(json(listas[tabela]));
  console.log('REST_VAZIA', tabela);
  return route.fulfill(json([]));
});
await page.route('**/auth/v1/user*', (route) => route.fulfill(json(sessao.user)));
await page.route('**/auth/v1/token*', (route) => route.fulfill(json(sessao)));
await page.route('**/auth/v1/**', (route) => route.fulfill(json({})));
await page.route('**/functions/v1/**', (route) => route.fulfill(json({})));

await page.goto('http://localhost:4173/conferencia-cadastro', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000);

fs.mkdirSync('_tmp/fotos', { recursive: true });
await page.screenshot({ path: '_tmp/fotos/e231-conferencia.png', fullPage: true });
const texto = await page.locator('body').innerText();
fs.writeFileSync('_tmp/fotos/e231-conferencia.txt', texto);
console.log('URL:', page.url());
console.log(texto.slice(0, 1500));
await browser.close();
