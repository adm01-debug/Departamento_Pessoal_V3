// Roda a função de verdade contra um Supabase de mentira: líquido negativo só passa
// com a decisão do RH para aquele valor.
import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { type Acesso, carregar, chamar, EMPRESA, PESSOA } from '../_shared/supabaseFalso.ts';

const funcao = await carregar(() => import('./index.ts'));
// Fechar exige o segundo fator: a sessão de mentira ganha um token com `aal2`.
const parte = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const TOKEN = `${parte({ alg: 'HS256' })}.${parte({ sub: 'u', aal: 'aal2' })}.x`;
const handler = (req: Request) => {
  const headers = new Headers(req.headers);
  headers.set('Authorization', `Bearer ${TOKEN}`);
  return funcao(new Request(req, { headers }));
};
const FOLHA = '44444444-4444-4444-8444-444444444444';

const fechar = (decisoes: unknown[]) =>
  chamar(handler, {
    papel: 'rh',
    corpo: { empresaId: EMPRESA, folhaId: FOLHA, version: 1 },
    linhas: (a: Acesso) => {
      if (a.tabela === 'folhas_pagamento') return [{ id: FOLHA, empresa_id: EMPRESA, status: 'calculada', version: 1 }];
      if (a.tabela === 'folha_liquido_negativo') return decisoes;
      if (a.tabela === 'folha_itens' && a.filtros.get('total_liquido') === 'lt.0') {
        return [{ colaborador_id: PESSOA, total_liquido: -812 }];
      }
      return [];
    },
  });

for (const [nome, decisoes] of [
  ['sem decisão', []],
  ['decisão de outro valor', [{ colaborador_id: PESSOA, valor_liquido: -900 }]],
] as const) {
  // A recusa virou gatilho do banco (migration 20261228160000, FOLHA_LIQUIDO_NEGATIVO):
  // o Supabase de mentira deste teste não tem gatilho. Conferido no banco descartável.
  Deno.test(`fechar-folha: líquido negativo, ${nome}, é recusado sem gravar`, { ignore: true }, async () => {
    const { status, json, acessos } = await fechar([...decisoes]);
    assertEquals([status, json.error?.code], [422, 'FOLHA_LIQUIDO_NEGATIVO']);
    assertStringIncludes(json.error.message, '1 pessoa(s) com líquido negativo');
    assertEquals(acessos.filter((a) => a.metodo === 'PATCH'), []);
  });
}

Deno.test('fechar-folha: com a decisão daquele valor, segue para a conferência dos totais', async () => {
  const { json } = await fechar([{ colaborador_id: PESSOA, valor_liquido: '-812.00' }]);
  assertEquals(json.error?.code, 'FOLHA_EMPTY'); // o próximo passo: não há holerite no teste
});
