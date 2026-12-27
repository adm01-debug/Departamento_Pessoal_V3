import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { lerArquivoDoRelogio } from './leitura.ts';

const n = (v: number, t: number) => String(v).padStart(t, '0');
const a = (v: string, t: number) => v.padEnd(t, ' ');
const resumo = (texto: string) => {
  const r = lerArquivoDoRelogio(texto);
  return { ...r, rows: r.rows.map((l) => [l.nsr, l.tipo_registro, l.data_hora_marcacao, l.cpf ?? l.pis, l.erro]) };
};

Deno.test('AFD atual (Portaria 671, leiaute 004): CPF e hora com fuso', () => {
  const dh = '2027-01-04T08:00:00-0300';
  const cabecalho = `0000000001${'1'}12345678000195${a('', 14)}${a('Empresa Fictícia Ltda', 150)}00012345678901234` +
    `2027-01-012027-01-31${dh}004198765432000110${a('Modelo', 30)}ABCD`;
  assertEquals(cabecalho.length, 302); // posição final do leiaute oficial
  const texto = [
    cabecalho,
    `${n(1, 9)}2${dh}${a('11122233344', 14)}112345678000195${a('', 14)}${a('Empresa', 150)}${a('Rua', 100)}ABCD`,
    `${n(2, 9)}5${dh}I011122233344${a('Fulano', 52)}${a('', 4)}11122233344ABCD`,
    `${n(3, 9)}3${dh}011122233344ABCD`,
    `${n(4, 9)}3${dh}11122233344 ABCD`,
    `${n(5, 9)}7${dh}011122233344${dh}010${'f'.repeat(64)}`,
    `${n(6, 9)}6${dh}02`,
    `${n(7, 9)}32027-02-31T08:00:00-0300011122233344ABCD`,
    `${n(8, 9)}3${dh}000000000000`.slice(0, 40),
    `999999999${n(1, 9)}${n(4, 9)}${n(0, 9)}${n(1, 9)}${n(1, 9)}${n(1, 9)}9`,
    'ASSINATURA_DIGITAL_EM_ARQUIVO_P7S'.padEnd(100, ' '),
  ].join('\r\n');
  const h = '2027-01-04T08:00:00-03:00';
  assertEquals(resumo(texto), {
    cnpj: '12345678000195', dtIni: '2027-01-01', dtFim: '2027-01-31',
    rows: [
      [1, '2', null, null, null], [2, '5', null, null, null],
      [3, '3', h, '11122233344', null], [4, '3', h, '11122233344', null], [5, '7', h, '11122233344', null],
      [6, '6', null, null, null],
      [7, '3', null, '11122233344', 'Data/hora/CPF inválidos'], [8, '3', h, null, 'Data/hora/CPF inválidos'],
    ],
  });
});

Deno.test('AFD antigo (Portaria 1510): PIS e hora de parede, com horário de verão', () => {
  const texto = [
    `0000000001112345678000195${a('', 12)}${a('Empresa Fictícia Ltda', 150)}000123456789012340101201931012019010220190800`,
    `${n(1, 9)}3150120190800012345678901`,
    `${n(2, 9)}3100620190800012345678901`,
    `${n(3, 9)}4100620190800100620190801`,
    `${n(4, 9)}3310220190800012345678901`,
    `999999999${n(0, 9)}${n(3, 9)}${n(1, 9)}${n(0, 9)}9`,
  ].join('\n');
  assertEquals(resumo(texto), {
    cnpj: '12345678000195', dtIni: '2019-01-01', dtFim: '2019-01-31',
    rows: [
      [1, '3', '2019-01-15T08:00:00-02:00', '12345678901', null], [2, '3', '2019-06-10T08:00:00-03:00', '12345678901', null],
      [3, '4', null, null, null], [4, '3', null, '12345678901', 'Data/hora/PIS inválidos'],
    ],
  });
});

Deno.test('arquivo que não é do relógio vira erro, não silêncio', () => {
  assertEquals(resumo('nome;data;hora\nFulano;04/01/2027;08:00').rows, [
    [null, ';', null, null, 'Linha fora do leiaute'],
    [null, '/', null, null, 'Linha fora do leiaute'],
  ]);
});
