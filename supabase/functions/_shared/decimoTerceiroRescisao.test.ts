import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { decimoTerceiroNaRescisao } from './decimoTerceiroRescisao.ts';

const d = (s: string) => new Date(`${s}T00:00:00`);
const caso = (e: Partial<Parameters<typeof decimoTerceiroNaRescisao>[0]> = {}) =>
  decimoTerceiroNaRescisao({
    salario: 3600,
    admissao: d('2022-03-01'),
    desligamento: d('2026-12-29'),
    fimProjetado: d('2027-02-09'),
    parte: 1,
    ...e,
  });

Deno.test('13º do ano já quitado: entra só o avo que o aviso gera no ano seguinte', () => {
  const r = caso({ pago: { valor: 3600, quitado: true } });
  assertEquals([r.avosAno, r.avosAnoSeguinte, r.devidoAno, r.valorAnoSeguinte, r.provento, r.adiantamento], [12, 1, 3600, 300, 300, 0]);
});

Deno.test('só a 1ª parcela paga: 13º cheio nos proventos e a parcela nos descontos', () => {
  const r = caso({ pago: { valor: 1800, quitado: false } });
  assertEquals([r.provento, r.adiantamento, r.provento - r.adiantamento], [3900, 1800, 2100]); // 1.800 de 2026 + 300 de 2027
});

Deno.test('avo do ano seguinte: 14 de janeiro não gera, 15 gera, 14 e 15 de fevereiro também', () => {
  const avos = (fim: string) => caso({ fimProjetado: d(fim) }).avosAnoSeguinte;
  assertEquals([avos('2026-12-31'), avos('2027-01-14'), avos('2027-01-15'), avos('2027-02-14'), avos('2027-02-15')], [0, 0, 1, 1, 2]);
});

Deno.test('quem entrou no fim do ano não perde nem ganha avo na virada', () => {
  // 01/11/2026 a 19/01/2027: novembro, dezembro e janeiro (19 dias).
  const r = caso({ admissao: d('2026-11-01'), desligamento: d('2026-12-20'), fimProjetado: d('2027-01-19') });
  assertEquals([r.avosAno, r.avosAnoSeguinte, r.provento], [2, 1, 900]);
});

Deno.test('quitado por menos que o devido: entra a diferença; por mais, não desconta', () => {
  assertEquals(caso({ pago: { valor: 3300, quitado: true } }).provento, 600); // 300 de diferença + 300 de 2027
  assertEquals(caso({ fimProjetado: d('2026-12-29'), pago: { valor: 3700, quitado: true } }).provento, 0);
  assertEquals(caso({ fimProjetado: d('2026-12-29'), pago: { valor: 3700, quitado: true } }).adiantamento, 0);
});

Deno.test('1ª parcela maior que o devido compensa com o resto, até um salário', () => {
  // Saída em 20/02: 2/12 = 600. Adiantou 1.800: desconta os 1.800.
  const fev = { desligamento: d('2026-02-20'), fimProjetado: d('2026-02-20') };
  assertEquals([caso({ ...fev, pago: { valor: 1800, quitado: false } }).provento, caso({ ...fev, pago: { valor: 1800, quitado: false } }).adiantamento], [600, 1800]);
  assertEquals(caso({ ...fev, pago: { valor: 9000, quitado: false } }).adiantamento, 4200); // 600 + um salário
});

Deno.test('justa causa não dá 13º, e culpa recíproca dá metade, nos dois anos', () => {
  assertEquals([caso({ parte: 0 }).provento, caso({ parte: 0.5 }).provento], [0, 1950]);
});
