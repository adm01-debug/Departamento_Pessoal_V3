// Etapa 196 e 200 do QA (ER-29).
// 196: toda compensação (desfazer o fechamento/reabertura, delete do lote PIX e
// da remessa CNAB) precisa conferir LINHAS AFETADAS, não só `error` — um
// PostgREST que responde 200 sem tocar nada devolvia "desfeito" falso.
// 200: o catch externo precisa liberar a reserva de idempotência, senão a
// mesma tentativa fica presa em 'in_progress'.
// O comportamento é testado com o helper real (`tryWrite`) e o contrato é
// garantido lendo a fonte de cada função (elas não podem ser importadas aqui
// porque o `serve(...)` no topo sobe um servidor HTTP).
import { assert, assertStringIncludes } from 'jsr:@std/assert@1';
import { tryWrite } from '../_shared/db-write.ts';

const ler = (rel: string) =>
  Deno.readTextFileSync(new URL(rel, import.meta.url));

/** Emula o client Supabase: `error` vem do banco, `data` é o que o `.select('id')` devolve. */
function fakeClient(opts: { error?: unknown; data?: unknown[] | null }) {
  const chain = {
    update: () => chain,
    insert: () => chain,
    delete: () => chain,
    eq: () => chain,
    in: () => chain,
    select: () => chain,
    then: (onOk: (v: unknown) => unknown) =>
      Promise.resolve({ data: opts.data ?? null, error: opts.error ?? null }).then(onOk),
  };
  return chain as unknown as Parameters<typeof tryWrite>[1];
}

Deno.test('tryWrite devolve ok=false quando o banco responde error', async () => {
  const r = await tryWrite('t', fakeClient({ error: { message: 'boom' }, data: null }));
  assert(!r.ok);
  assertStringIncludes(String(r.error), 'boom');
});

/** Mesma regra usada no desfazer: `.select('id')` precisa devolver exatamente a linha. */
const afetou = (r: { ok: boolean; data: unknown }) =>
  r.ok && Array.isArray(r.data) && r.data.length === 1;

Deno.test('tryWrite + select: lista vazia NÃO conta como desfeito', async () => {
  const r = await tryWrite('t', fakeClient({ data: [] }));
  assert(r.ok, 'o banco respondeu 200');
  assert(!afetou(r), 'sem linha afetada a compensação mentiria que desfez');
});

Deno.test('tryWrite + select: erro do banco NÃO conta como desfeito', async () => {
  const r = await tryWrite('t', fakeClient({ error: { message: 'rls' }, data: null }));
  assert(!afetou(r));
});

Deno.test('tryWrite + select: exatamente uma linha conta como desfeito', async () => {
  const r = await tryWrite('t', fakeClient({ data: [{ id: 'a' }] }));
  assert(afetou(r));
});

for (const [nome, arquivo] of [
  ['fechar-folha', './index.ts'],
  ['reabrir-folha', '../reabrir-folha/index.ts'],
  ['pix-lote', '../pix-lote/index.ts'],
  ['cnab-remessa', '../cnab-remessa/index.ts'],
] as const) {
  Deno.test(`${nome}: compensações conferem linhas e reportam ROLLBACK_FAILED`, () => {
    const src = ler(arquivo);
    assertStringIncludes(src, "select('id')", `${nome} precisa ler as linhas afetadas`);
    assertStringIncludes(src, 'tryWrite(', `${nome} precisa usar tryWrite nas compensações`);
    assertStringIncludes(src, 'ROLLBACK_FAILED', `${nome} precisa ter código de falha de desfazer`);
  });
}

for (const [nome, arquivo] of [
  ['fechar-folha', './index.ts'],
  ['reabrir-folha', '../reabrir-folha/index.ts'],
  ['distribuir-holerites', '../distribuir-holerites/index.ts'],
] as const) {
  Deno.test(`${nome}: catch externo libera a chave de idempotência`, () => {
    const src = ler(arquivo);
    const corpo = src.slice(src.indexOf('} catch (e)'));
    assertStringIncludes(corpo, 'failIdempotency(', `${nome} deixa a tentativa presa em in_progress`);
  });
}
