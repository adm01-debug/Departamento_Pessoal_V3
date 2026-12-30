import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { descansoDoMes } from './descansoRemunerado.ts';

const RV = { uf: 'GO', cidade: 'Rio Verde' };
const SP = { uf: 'SP', cidade: 'São Paulo' };
const TODOS = { uf: null, cidade: null };
const FERIADOS = [
  { data: '2027-01-01', uf: null, cidade: null }, { data: '2027-01-20', ...RV }, { data: '2027-01-25', ...SP },
  { data: '2027-05-01', uf: null, cidade: null }, { data: '2027-05-27', ...SP },
  { data: '2027-07-09', uf: 'SP', cidade: null }, { data: '2027-08-05', ...RV },
  { data: '2027-08-15', ...RV }, // domingo: conta uma vez so
];

Deno.test('descanso do mês por cidade, nas cinco datas', () => {
  const conta = (competencia: string) => [RV, SP, TODOS].map((l) => descansoDoMes(competencia, FERIADOS, l).domingosFeriados);
  // [Rio Verde, São Paulo, sem cidade cadastrada]
  assertEquals(conta('2027-01'), [7, 7, 8]); // 5 domingos + 01/01 + 20/01 ou 25/01
  assertEquals(conta('2027-05'), [6, 7, 7]); // 5 domingos + 01/05 (sábado) + 27/05 só em São Paulo
  assertEquals(conta('2027-07'), [4, 5, 5]);
  assertEquals(conta('2027-08'), [6, 5, 6]);
});

Deno.test('dias úteis e de descanso fecham o mês', () => {
  for (const c of ['2027-02', '2028-02', '2027-12']) {
    const { diasUteis, domingosFeriados } = descansoDoMes(c, [], RV);
    assertEquals([c, diasUteis + domingosFeriados], [c, { '2027-02': 28, '2028-02': 29, '2027-12': 31 }[c]!]);
  }
});
