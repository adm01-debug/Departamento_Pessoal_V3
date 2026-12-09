import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { decidirBiometria } from './decisaoBiometria.ts';

// Etapa 208 (IN-09): falha técnica do verificador não pode virar reprovação.
// Depois do QA-043 não existe chamada a provedor de IA; estes casos provam o
// invariante que a etapa exigia — qualquer ausência de resultado cai em
// `pendente`, nunca em `valido`/`invalido`.

Deno.test('sem foto de referencia: pendente com motivo de cadastro', () => {
  const d = decidirBiometria(false);
  assertEquals(d.status, 'pendente');
  assertEquals(d.validadoPor, 'System Guard');
  assertEquals(d.requerConferenciaHumana, true);
  assertEquals(d.analise.includes('Foto de referencia nao cadastrada'), true);
});

Deno.test('com foto de referencia: pendente para conferencia humana', () => {
  const d = decidirBiometria(true);
  assertEquals(d.status, 'pendente');
  assertEquals(d.validadoPor, 'Fila de conferencia humana (RH)');
  assertEquals(d.requerConferenciaHumana, true);
  assertEquals(d.analise.includes('Nao ha verificacao automatica de identidade'), true);
});

Deno.test('nenhum caminho produz veredito automatico (429/JSON invalido/excecao)', () => {
  // Antes da correção, queda do provedor (429/5xx), JSON fora do formato ou
  // exceção deixavam isMatch=false e gravavam 'invalido', poluindo
  // auditoria_logs com ALERTA_FALHA_BIOMETRICA. Hoje a decisão não depende de
  // resposta externa: o status é 'pendente' em todos os caminhos.
  const statuses = [decidirBiometria(true), decidirBiometria(false)].map((d) => d.status);
  assertEquals(statuses.every((s) => s === 'pendente'), true);
  assertEquals(statuses.includes('invalido'), false);
  assertEquals(statuses.includes('valido'), false);
});
