// Roda a função de verdade contra um Supabase de mentira: a guia sai da folha
// encerrada; sem ela, recusa com o motivo e não grava nada.
import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA } from '../_shared/supabaseFalso.ts';

const funcao = await carregar(() => import('./index.ts'));
// A guia exige o segundo fator: a sessão de mentira ganha um token com `aal2`.
const parte = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const TOKEN = `${parte({ alg: 'HS256' })}.${parte({ sub: 'u', aal: 'aal2' })}.x`;
const handler = (req: Request) => {
  const headers = new Headers(req.headers);
  headers.set('Authorization', `Bearer ${TOKEN}`);
  return funcao(new Request(req, { headers }));
};

const item = { id: 'i1', total_proventos: 3255.5, inss_mes: 279.24, irrf_mes: 10.5, fgts_mes: 260.44, detalhes: { baseInss: 3255.5 } };
const gerar = (folha: unknown[], itens: unknown[] = [item]) =>
  chamar(handler, {
    papel: 'rh',
    corpo: { empresa_id: EMPRESA, competencia: '2026-12', tipo: 'TODAS' },
    linhas: (a: Acesso) => {
      if (a.tabela === 'folhas_pagamento') return folha;
      if (a.tabela === 'folha_itens') return itens;
      if (a.tabela === 'empresas') return [{ regime_tributario: 'lucro_presumido', rat: 0.02, fap: 1, terceiros: 0.058 }];
      return [];
    },
  });
const gravadas = (acessos: Acesso[]) => acessos.filter((a) => a.metodo === 'POST' && a.tabela.startsWith('guias_'));

Deno.test('gerar-guias: valores da folha encerrada, sem ler o cadastro', async () => {
  const { status, json, acessos } = await gerar([{ id: 'f1', status: 'fechada' }]);
  assertEquals([status, json.base_origem, json.total_colaboradores], [200, 'folha', 1]);
  const total = Object.fromEntries([...json.guias, ...json.nao_persistidas].map((g) => [g.tipo, g.valor_total]));
  // Base 3.255,50: 279,24 + 651,10 (20%) + 65,11 (2%) + 188,81 (5,8%) = 1.184,26.
  assertEquals(total, { GPS: 1184.26, FGTS_DIGITAL: 260.44, DARF: 10.5 });
  const inss = gravadas(acessos).find((a) => a.tabela === 'guias_inss')!.corpo as Record<string, number>;
  assertEquals([inss.valor_segurados, inss.valor_empresa, inss.valor_total], [279.24, 905.02, 1184.26]);
  assertEquals(acessos.filter((a) => a.tabela === 'colaboradores'), []);
});

for (const [nome, folha] of [['sem folha', []], ['calculada', [{ id: 'f1', status: 'calculada' }]]] as const) {
  Deno.test(`gerar-guias: folha ${nome} é recusada, com o motivo`, async () => {
    const { status, json, acessos } = await gerar([...folha]);
    assertEquals([status, json.error?.code], [422, 'FOLHA_NAO_ENCERRADA']);
    assertStringIncludes(json.error.message, '12/2026 ainda não foi encerrada');
    assertEquals(gravadas(acessos), []);
  });
}

Deno.test('gerar-guias: item sem a base de INSS para tudo', async () => {
  const { status, json, acessos } = await gerar([{ id: 'f1', status: 'paga' }], [item, { ...item, id: 'i2', detalhes: {} }]);
  assertEquals([status, json.error?.code], [422, 'FOLHA_SEM_BASE']);
  assertEquals(gravadas(acessos), []);
});
