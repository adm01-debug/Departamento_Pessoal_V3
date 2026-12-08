// deno test supabase/functions/calendario-api/logica.test.ts
import { assert, assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { assinar, assinaturaConfere, EXPEDIENTE, pedidoSchema, segredosValidos, timestampValido, versaoDaLista } from './logica.ts';

const EMPRESA = '66104399-aba8-4105-bbd3-9bf67820c1d0';
const SEGREDO = 'a'.repeat(40);

Deno.test('segredos: separa por vírgula e ignora os curtos', () => {
  assertEquals(segredosValidos(undefined), []);
  assertEquals(segredosValidos(` ${SEGREDO} , curto,${'b'.repeat(32)}`), [SEGREDO, 'b'.repeat(32)]);
});

Deno.test('timestamp: aceita dentro de ±300 s e recusa fora ou malformado', () => {
  const agora = 1_765_000_000_000;
  assert(timestampValido(String(agora / 1000 - 299), agora));
  assert(!timestampValido(String(agora / 1000 - 301), agora));
  assert(!timestampValido(String(agora / 1000 + 301), agora));
  assert(!timestampValido('abc', agora));
  assert(!timestampValido(null, agora));
});

Deno.test('assinatura: confere com qualquer segredo válido e recusa corpo alterado', async () => {
  const corpo = JSON.stringify({ acao: 'dia_util', empresa_id: EMPRESA, data: '2026-09-07' });
  const sig = await assinar(SEGREDO, '1765000000', corpo);
  assert(sig.startsWith('sha256='));
  assert(await assinaturaConfere(['c'.repeat(40), SEGREDO], '1765000000', corpo, sig));
  assert(!(await assinaturaConfere([SEGREDO], '1765000001', corpo, sig)), 'timestamp diferente');
  assert(!(await assinaturaConfere([SEGREDO], '1765000000', corpo.replace('09-07', '09-08'), sig)), 'corpo alterado');
  assert(!(await assinaturaConfere(['d'.repeat(40)], '1765000000', corpo, sig)), 'segredo errado');
  assert(!(await assinaturaConfere([SEGREDO], '1765000000', corpo, null)));
  assert(!(await assinaturaConfere([SEGREDO], '1765000000', corpo, 'sha256=zz')));
});

Deno.test('contrato: aceita as 4 ações', () => {
  assert(pedidoSchema.safeParse({ acao: 'feriados', empresa_id: EMPRESA, de: '2026-01-01', ate: '2027-12-31' }).success);
  assert(pedidoSchema.safeParse({ acao: 'dia_util', empresa_id: EMPRESA, data: '2026-09-07' }).success);
  assert(pedidoSchema.safeParse({ acao: 'somar_horas_uteis', empresa_id: EMPRESA, inicio: '2026-09-04T17:00:00-03:00', horas: 8 }).success);
  assert(pedidoSchema.safeParse({ acao: 'horas_uteis_entre', empresa_id: EMPRESA, inicio: '2026-09-04T17:00:00Z', fim: '2026-09-08T18:00:00Z' }).success);
});

Deno.test('contrato: recusa o que mudaria o resultado sem o chamador perceber', () => {
  const recusa = (p: unknown) => assert(!pedidoSchema.safeParse(p).success, JSON.stringify(p));
  recusa({ acao: 'somar_horas_uteis', empresa_id: EMPRESA, inicio: '2026-09-04T17:00:00', horas: 8 }); // sem fuso
  recusa({ acao: 'somar_horas_uteis', empresa_id: EMPRESA, inicio: '2026-09-04T17:00:00Z', horas: -1 });
  recusa({ acao: 'somar_horas_uteis', empresa_id: EMPRESA, inicio: '2026-09-04T17:00:00Z', horas: 8, p_expediente_fim: '23:00' }); // expediente é do DP
  recusa({ acao: 'dia_util', empresa_id: EMPRESA, data: '2026-02-30' });
  recusa({ acao: 'dia_util', empresa_id: 'x', data: '2026-09-07' });
  recusa({ acao: 'feriados', empresa_id: EMPRESA, de: '2026-12-31', ate: '2026-01-01' });
  recusa({ acao: 'feriados', empresa_id: EMPRESA, de: '2026-01-01', ate: '2030-01-01' });
  recusa({ acao: 'outra', empresa_id: EMPRESA });
});

Deno.test('versão da lista muda quando um feriado muda', async () => {
  const a = await versaoDaLista([{ data: '2026-09-07', descricao: 'Independência' }]);
  const b = await versaoDaLista([{ data: '2026-09-07', descricao: 'Independência do Brasil' }]);
  assertEquals(a.length, 64);
  assert(a !== b);
  assertEquals(a, await versaoDaLista([{ data: '2026-09-07', descricao: 'Independência' }]));
});

Deno.test('expediente único: 08:00–18:00 seg–sex em São Paulo', () => {
  assertEquals(EXPEDIENTE, { inicio: '08:00', fim: '18:00', dias: 'seg-sex', fuso: 'America/Sao_Paulo' });
});
