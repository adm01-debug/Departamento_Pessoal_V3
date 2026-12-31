import { assertEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { BASE_VAZIA, folhaEncerrada, FolhaSemBaseError, somarItens, valoresDaGps } from './baseDarf.ts';

// Duas pessoas fictícias, 12/2026: R$ 3.000,00 com hora extra (base 3.255,50) e
// R$ 1.900,00 com uma cota de salário-família (67,54, fora da base).
const ITENS = [
  { total_proventos: 3255.5, inss_mes: 279.24, irrf_mes: 0, fgts_mes: 260.44, detalhes: { baseInss: 3255.5 } },
  {
    total_proventos: 1967.54, inss_mes: 146.68, irrf_mes: 0, fgts_mes: 152,
    detalhes: { baseInss: 1900, detalheEventos: [{ codigo: '1010', valor: 67.54 }] },
  },
];

Deno.test('só folha encerrada ou paga serve de base', () => {
  assertEquals(['fechada', 'paga', 'calculada', 'aberta', null, undefined].map(folhaEncerrada), [true, true, false, false, false, false]);
});

Deno.test('soma o que a folha apurou, em lotes', () => {
  const tudo = somarItens(BASE_VAZIA, ITENS);
  assertEquals(tudo, {
    pessoas: 2, bruto: 522_304n, baseInss: 515_550n, inssEmpregado: 42_592n, irrf: 0n, fgts: 41_244n, salarioFamilia: 6_754n,
  });
  assertEquals(somarItens(somarItens(BASE_VAZIA, [ITENS[0]]), [ITENS[1]]), tudo);
});

Deno.test('GPS: empregado + empresa sobre a base sem teto, menos o salário-família', () => {
  const g = valoresDaGps(somarItens(BASE_VAZIA, ITENS), { inssPatronal: 2000n, rat: 200n, terceiros: 580n });
  // 5.155,50: 20% = 1.031,10; 2% = 103,11; 5,8% = 299,01 (corta a 3ª casa).
  // 425,92 + 1.031,10 + 103,11 + 299,01 − 67,54 = 1.791,60.
  assertEquals([g.empregado, g.patronal, g.rat, g.terceiros, g.total], [42_592n, 103_110n, 10_311n, 29_901n, 179_160n]);
});

Deno.test('item sem a base gravada para a guia, em vez de virar zero', () => {
  assertThrows(() => somarItens(BASE_VAZIA, [ITENS[0], { inss_mes: 100, detalhes: {} }]), FolhaSemBaseError, '1 pessoa(s)');
  assertThrows(() => somarItens(BASE_VAZIA, [{ inss_mes: 100, detalhes: null }]), FolhaSemBaseError);
  assertEquals(somarItens(BASE_VAZIA, [{ detalhes: { baseInss: 0 } }]).pessoas, 1);
});
