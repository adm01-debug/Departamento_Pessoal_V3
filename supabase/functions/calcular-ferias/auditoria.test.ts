// Etapa 197 do QA (ER-14): a auditoria de FERIAS_CALC / RESCISAO_CALC era uma
// promessa solta com handler vazio — podia nem chegar ao banco quando o isolate
// encerrava, e o cálculo que define dinheiro pago ficava sem rastro.
import { assert, assertStringIncludes } from 'jsr:@std/assert@1';
import { tryWrite } from '../_shared/db-write.ts';

const ler = (rel: string) => Deno.readTextFileSync(new URL(rel, import.meta.url));

function fakeInsert(resultado: { error?: unknown } | 'throw') {
  const chain: Record<string, unknown> = {};
  const thenable = {
    then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => {
      if (resultado === 'throw') return Promise.reject(new Error('isolate caiu')).then(ok, fail);
      return Promise.resolve({ data: null, error: resultado.error ?? null }).then(ok, fail);
    },
  };
  return thenable as unknown as Parameters<typeof tryWrite>[1];
}

Deno.test('auditoria gravada devolve ok=true (vira auditoria_registrada: true)', async () => {
  const r = await tryWrite('audit_log:FERIAS_CALC', fakeInsert({}));
  assert(r.ok);
  assert(r.error === null);
});

Deno.test('falha do insert não derruba o cálculo, mas é reportada', async () => {
  const r = await tryWrite('audit_log:FERIAS_CALC', fakeInsert({ error: { message: 'rls' } }));
  assert(!r.ok);
  assertStringIncludes(String(r.error), 'rls');
});

Deno.test('exceção do insert vira ok=false em vez de rejeição solta', async () => {
  const r = await tryWrite('audit_log:RESCISAO_CALC', fakeInsert('throw'));
  assert(!r.ok);
});

for (const [fn, arquivo, acao] of [
  ['calcular-ferias', './index.ts', 'FERIAS_CALC'],
  ['calcular-rescisao', '../calcular-rescisao/index.ts', 'RESCISAO_CALC'],
] as const) {
  Deno.test(`${fn}: insert de ${acao} é aguardado e reportado na resposta`, () => {
    const src = ler(arquivo);
    assert(
      !/\.then\(\(\) => \{\}, \(\) => \{\}\)/.test(src),
      'promessa solta com handler vazio (defeito do ER-14) não pode voltar',
    );
    assertStringIncludes(src, `await tryWrite('audit_log:${acao}'`);
    assertStringIncludes(src, 'auditoria_registrada: auditoria.ok');
  });
}
