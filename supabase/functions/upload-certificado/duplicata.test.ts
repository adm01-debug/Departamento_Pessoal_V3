import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { buscarCertificadoDuplicado, chaveCertificado, CODIGO_DUPLICADO, mensagemDuplicado } from './duplicata.ts';

const base = { empresaId: 'E1', subject: 'CN=Empresa', validTo: '2027-01-01' };

function fakeAdmin(resultado: { id?: string; error?: unknown }) {
  const filtros: Array<[string, unknown]> = [];
  const chain: any = {
    select: () => chain,
    eq: (col: string, val: unknown) => { filtros.push([col, val]); return chain; },
    limit: () => chain,
    maybeSingle: async () => ({ data: resultado.id ? { id: resultado.id } : null, error: resultado.error ?? null }),
  };
  return { admin: { from: (t: string) => { assertEquals(t, 'certificados_digitais'); return chain; } }, filtros };
}

Deno.test('duplicata é detectada por empresa + titular + validade e só entre ativos', async () => {
  const { admin, filtros } = fakeAdmin({ id: 'cert-existente' });
  const id = await buscarCertificadoDuplicado(admin, base);
  assertEquals(id, 'cert-existente');
  assertEquals(filtros, [['empresa_id', 'E1'], ['subject', 'CN=Empresa'], ['valid_to', '2027-01-01'], ['ativo', true]]);
});

Deno.test('certificado livre devolve null', async () => {
  const { admin } = fakeAdmin({});
  assertEquals(await buscarCertificadoDuplicado(admin, base), null);
});

Deno.test('falha da consulta lança (não deixa passar como livre)', async () => {
  const { admin } = fakeAdmin({ error: { message: 'permission denied' } });
  let lancou = false;
  try { await buscarCertificadoDuplicado(admin, base); } catch { lancou = true; }
  assert(lancou);
});

Deno.test('renovação com validade nova não é tratada como duplicata', () => {
  const a = chaveCertificado(base);
  const b = chaveCertificado({ ...base, validTo: '2028-01-01' });
  assert(a !== b);
});

Deno.test('chave normaliza caixa e espaços', () => {
  assertEquals(
    chaveCertificado({ empresaId: ' E1 ', subject: 'cn=empresa', validTo: '2027-01-01' }),
    chaveCertificado(base),
  );
});

Deno.test('mensagem de duplicado informa o id e que nada foi gravado', () => {
  const msg = mensagemDuplicado('abc');
  assertStringIncludes(msg, 'abc');
  assertStringIncludes(msg, 'Nada foi gravado');
  assertEquals(CODIGO_DUPLICADO, 'CERTIFICADO_DUPLICADO');
});

// Guarda de contrato do index: não pode voltar a ser insert puro sem
// idempotência (defeito do ER-30) — o `serve(...)` no topo impede importar.
Deno.test('upload-certificado adota idempotência e recusa duplicata antes de cifrar', () => {
  const src = Deno.readTextFileSync(new URL('./index.ts', import.meta.url));
  const posDuplicata = src.indexOf('buscarCertificadoDuplicado(admin');
  const posIdem = src.indexOf('beginIdempotency(admin, {');
  const posCifra = src.indexOf("encrypt_dados_bancarios', { plaintext: body.senha");
  assert(posDuplicata > 0 && posIdem > 0 && posCifra > 0);
  assert(posDuplicata < posCifra, 'duplicata precisa ser checada antes de cifrar o arquivo');
  assert(posIdem < posCifra, 'reserva de idempotência precisa vir antes de cifrar');
  assertStringIncludes(src, 'completeIdempotency(admin, idem.id, 200, sucesso)');
  assertStringIncludes(src, 'failIdempotency(clienteAdmin, idemId)');
  assertStringIncludes(src, 'CODIGO_DUPLICADO');
});
