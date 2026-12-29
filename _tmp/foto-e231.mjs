import { chromium } from '@playwright/test';
import fs from 'node:fs';

const EMPRESA = '11111111-1111-4111-8111-111111111111';
const P1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const P2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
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
    escolhido_por: '99999999-9999-4999-8999-999999999999', escolhido_por_email: 'rh@exemplo.test',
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

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();

const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

await page.route('**/rest/v1/**', async (route) => {
  const url = route.request().url();
  const tabela = url.split('/rest/v1/')[1].split('?')[0];
  if (tabela === 'colaboradores_conferencia') return route.fulfill(json(diferencas));
  if (tabela === 'vw_colaboradores_situacao_cadastro') return route.fulfill(json(situacoes));
  if (tabela === 'empresas') return route.fulfill(json([{ id: EMPRESA, razao_social: 'Empresa Exemplo Ltda', cnpj: '00000000000100' }]));
  if (listas[tabela]) return route.fulfill(json(listas[tabela]));
  return route.fulfill(json([]));
});
await page.route('**/auth/v1/**', (route) => route.fulfill(json({})));
await page.route('**/functions/v1/**', (route) => route.fulfill(json({})));

await page.goto('http://localhost:4173/conferencia-cadastro', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);

fs.mkdirSync('_tmp/fotos', { recursive: true });
await page.screenshot({ path: '_tmp/fotos/e231-conferencia.png', fullPage: true });
const texto = await page.locator('body').innerText();
fs.writeFileSync('_tmp/fotos/e231-conferencia.txt', texto);
console.log('TEXTO>>>');
console.log(texto.slice(0, 1200));
await browser.close();
