import { assertEquals, assertThrows } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { calcIRRF } from './irrf.ts';
import { TabelaLegalAusenteError } from './tabelasLegais.ts';

// Referências calculadas pela implementação do front
// (src/calculators/impostos.ts — calcularIRRF, ano 2026, Lei 15.270/2025) —
// garante paridade exata edge × front nas fronteiras das faixas e em casos
// truncados. Brutos ≤ R$ 5.000 zeram o imposto (redução até R$ 312,89).
Deno.test('calcIRRF casa com o front nas fronteiras das faixas (dep=0)', () => {
  const casos: [number, number][] = [
    [1621, 0],
    [2259.20, 0],
    [2260, 0],
    [2826.65, 0],
    [2826.66, 0],
    [3000, 0],
    [3751.05, 0],
    [3751.06, 0],
    [4664.68, 0],
    [4664.69, 0],
    [5000, 0],
    [6000, 385.11],
    [7350, 884.13],
    [8000, 1037.86],
    [15000, 2944.55],
  ];
  for (const [bruto, esperado] of casos) {
    assertEquals(calcIRRF(bruto, 0, '2026-01'), esperado, `bruto=${bruto}`);
  }
});

Deno.test('calcIRRF casa com o front com dependentes (dep=2)', () => {
  const casos: [number, number][] = [
    [3000, 0],
    [3751.05, 0],
    [4664.68, 0],
    [5000, 0],
    [6000, 280.83],
    [8000, 933.58],
    [15000, 2840.27],
  ];
  for (const [bruto, esperado] of casos) {
    assertEquals(calcIRRF(bruto, 2, '2026-01'), esperado, `bruto=${bruto}`);
  }
});

Deno.test('calcIRRF devolve 0 para entradas inválidas', () => {
  assertEquals(calcIRRF(0, 0, '2026-01'), 0);
  assertEquals(calcIRRF(-500, 0, '2026-01'), 0);
  assertEquals(calcIRRF(NaN, 0, '2026-01'), 0);
});

// calcular-ferias, calcular-13-salario e gerar-guias usam esta função desde
// 2026-11-28 (antes tinham a tabela de 2024 copiada, sem a redução de 2026).
Deno.test('calcIRRF nos casos de férias e 13º de 2026', () => {
  // férias de 30 dias sobre R$ 4.000: base = 4.000 + 1/3 = 5.333,33
  assertEquals(calcIRRF(5333.33, 0, '2026-12'), 122.45);
  // 13º integral de R$ 4.000: isento pela redução (≤ R$ 5.000)
  assertEquals(calcIRRF(4000, 0, '2026-12'), 0);
  // 13º de R$ 10.000: desconto simplificado substitui o INSS, não soma com ele
  assertEquals(calcIRRF(10000, 0, '2026-12'), 1569.55);
});

// Exercício sem tabela homologada FALHA, não cai na tabela do ano vizinho.
// Antes `calcIRRF(5000, 0, '2027-01')` devolvia o imposto da tabela de 2026 em
// silêncio, enquanto `calcularINSS(5000, '2027-01')` recusava a mesma
<<<<<<< HEAD
// competência — front e edge agora erram juntos e para o mesmo lado.
Deno.test('calcIRRF recusa exercício sem tabela homologada', () => {
  assertThrows(
    () => calcIRRF(5000, 0, '2028-01'),
    Error,
    'Tabela IRRF não homologada para a referência 2028-01',
  );
  assertThrows(() => calcIRRF(5000, 0, '2024-12'), Error, 'Tabela IRRF não homologada');
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
// competência — front e edge agora erram juntos e para o mesmo lado.
Deno.test('calcIRRF recusa exercício sem tabela homologada', () => {
  assertThrows(
    () => calcIRRF(5000, 0, '2027-01'),
    Error,
    'Tabela IRRF não homologada para a referência 2027-01',
  );
  assertThrows(() => calcIRRF(5000, 0, '2024-12'), Error, 'Tabela IRRF não homologada');
=======
// competência. Em 01/2027 o IRRF já tem tabela, mas o INSS (que entra na base)
// ainda não: o cálculo para, e a mensagem diz qual tabela falta.
Deno.test('calcIRRF recusa competência sem tabela oficial', () => {
  assertThrows(() => calcIRRF(5000, 0, '2027-01'), TabelaLegalAusenteError, 'falta a tabela oficial de INSS para 01/2027');
  assertThrows(() => calcIRRF(5000, 0, '2024-12'), TabelaLegalAusenteError, 'falta a tabela oficial de IRRF para 12/2024');
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
});

Deno.test('calcIRRF de 2027 mantém a tabela em vigor (sem lei nova)', () => {
  assertEquals(calcIRRF(8000, 0, '2027-01'), calcIRRF(8000, 0, '2026-12'));
});
