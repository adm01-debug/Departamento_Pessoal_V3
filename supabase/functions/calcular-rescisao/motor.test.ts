import { assertEquals, assertAlmostEquals, assertThrows } from 'https://deno.land/std@0.208.0/assert/mod.ts';
<<<<<<< HEAD
import { calcularRescisaoMotor, normalizarTipoRescisao, round2, trunc2 } from './motor.ts';
import { calcularINSS } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
import { parcelaSeguroDesemprego } from '../_shared/seguroDesemprego.ts';
import { comPolitica, TabelaLegalAusenteError } from '../_shared/tabelasLegais.ts';
||||||| 451674af61
import { calcularRescisaoMotor, normalizarTipoRescisao, salarioMinimoDe, trunc2 } from './motor.ts';
=======
import { calcularRescisaoMotor, normalizarTipoRescisao, trunc2 } from './motor.ts';
import { parcelaSeguroDesemprego } from '../_shared/seguroDesemprego.ts';
import { comPolitica, TabelaLegalAusenteError } from '../_shared/tabelasLegais.ts';
>>>>>>> origin/claude/feat-lote3-261229-1055

// Espelho dos cenários novos de src/utils/__tests__/rescisaoCalc.test.ts —
// mesma entrada nos dois motores deve produzir a mesma saída (motor único).

const BASE = {
  salarioBase: 5000,
  dataAdmissao: '2020-03-15',
  dataDesligamento: '2026-03-22',
  tipo: 'sem_justa_causa',
  avisoTrabalhado: false,
  feriasVencidas: false,
  saldoFGTS: 15000,
};

Deno.test('sem justa causa: multa FGTS fora do líquido (GRRF)', () => {
  const r = calcularRescisaoMotor(BASE);
  assertAlmostEquals(r.totalLiquido, Math.max(0, r.totalProventos - r.totalDescontos), 0.01);
  assertEquals(r.multaFGTS > 0, true);
});

Deno.test('aviso proporcional Lei 12.506: 6 anos → 48 dias', () => {
  const r = calcularRescisaoMotor(BASE);
  assertEquals(r.diasAviso, 48);
  assertAlmostEquals(r.avisoIndenizado, (5000 / 30) * 48, 0.01);
});

Deno.test('termino_contrato empregador → indenização art. 479 (50% dos dias restantes)', () => {
  const r = calcularRescisaoMotor({
    ...BASE,
    tipo: 'termino_contrato',
    terminoIniciativa: 'empregador',
    dataFimContrato: '2026-07-01',
  });
  // 2026-03-22 → 2026-07-01 = 101 dias → 5000/30 × 101 × 0,5 = 8.416,67
  assertAlmostEquals(r.indenizacaoArt479, trunc2((5000 / 30) * 101 * 0.5), 0.01);
  assertEquals(r.indenizacaoArt480, 0);
  assertAlmostEquals(r.multaFGTS, (15000 + r.fgtsRescisao) * 0.4, 0.01);
});

Deno.test('termino_contrato empregado → indenização art. 480 nos descontos, sem multa', () => {
  const r = calcularRescisaoMotor({
    ...BASE,
    tipo: 'termino_contrato',
    terminoIniciativa: 'empregado',
    dataFimContrato: '2026-07-01',
  });
  assertAlmostEquals(r.indenizacaoArt480, trunc2((5000 / 30) * 101 * 0.5), 0.01);
  assertEquals(r.indenizacaoArt479, 0);
  assertEquals(r.multaFGTS, 0);
  assertEquals(r.fgtsSaquePercentual, 0);
  assertAlmostEquals(r.totalDescontos, r.inss + r.irrf + r.indenizacaoArt480, 0.01);
});

Deno.test('termino_contrato natural → sem indenização e sem multa', () => {
  const r = calcularRescisaoMotor({
    ...BASE,
    tipo: 'termino_contrato',
    terminoIniciativa: 'natural',
    dataFimContrato: '2026-07-01',
  });
  assertEquals(r.indenizacaoArt479, 0);
  assertEquals(r.indenizacaoArt480, 0);
  // Término no prazo não é dispensa: saque do FGTS sem multa de 40%.
  assertEquals(r.multaFGTS, 0);
});

Deno.test('termino_contrato sem data_fim_contrato + antecipação → erro', () => {
  assertThrows(
    () =>
      calcularRescisaoMotor({
        ...BASE,
        tipo: 'termino_contrato',
        terminoIniciativa: 'empregador',
      }),
    Error,
    'fim do contrato'
  );
});

Deno.test('art. 480 → indenização limitada às perdas apuradas (teto = 479)', () => {
  const base = {
    ...BASE,
    tipo: 'termino_contrato',
    terminoIniciativa: 'empregado' as const,
    dataFimContrato: '2026-07-01',
  };
  const r = calcularRescisaoMotor({ ...base, indenizacaoArt480Prejuizo: 2000 });
  assertEquals(r.indenizacaoArt480, 2000);
  const teto = calcularRescisaoMotor({ ...base, indenizacaoArt480Prejuizo: 99999 });
  assertAlmostEquals(teto.indenizacaoArt480, trunc2((5000 / 30) * 101 * 0.5), 0.01);
});

Deno.test('descontos > proventos → líquido 0 e saldoDevedor', () => {
  const r = calcularRescisaoMotor({
    salarioBase: 1200,
    dataAdmissao: '2025-06-01',
    dataDesligamento: '2026-01-05',
    tipo: 'termino_contrato',
    terminoIniciativa: 'empregado',
    dataFimContrato: '2027-01-01',
    avisoTrabalhado: true,
    feriasVencidas: false,
    saldoFGTS: 0,
  });
  assertEquals(r.totalDescontos > r.totalProventos, true);
  assertEquals(r.totalLiquido, 0);
  assertAlmostEquals(r.saldoDevedor, r.totalDescontos - r.totalProventos, 0.01);
});

Deno.test('pedido_demissao sem aviso → desconto art. 487 §2º (1 salário)', () => {
  const r = calcularRescisaoMotor({
    ...BASE,
    tipo: 'pedido_demissao',
  });
  assertEquals(r.diasAvisoNaoCumpridos, 30);
  assertAlmostEquals(r.descontoAvisoPrevio, 5000, 0.01);
  assertAlmostEquals(r.totalDescontos, r.inss + r.irrf + r.descontoAvisoPrevio, 0.01);
});

Deno.test('pedido_demissao com dias parciais → desconto proporcional', () => {
  const r = calcularRescisaoMotor({
    ...BASE,
    tipo: 'pedido_demissao',
    diasAvisoNaoCumpridos: 15,
  });
  assertAlmostEquals(r.descontoAvisoPrevio, 2500, 0.01);
});

Deno.test('pedido_demissao com aviso trabalhado → sem desconto', () => {
  const r = calcularRescisaoMotor({
    ...BASE,
    tipo: 'pedido_demissao',
    avisoTrabalhado: true,
  });
  assertEquals(r.descontoAvisoPrevio, 0);
});

Deno.test('culpa_reciproca completa: aviso/férias/13º a 50%, multa 20%', () => {
  const base = {
    salarioBase: 6000,
    dataAdmissao: '2022-05-01',
    dataDesligamento: '2026-06-01',
    tipo: 'culpa_reciproca',
    avisoTrabalhado: false,
    feriasVencidas: false,
    saldoFGTS: 20000,
  };
  const r = calcularRescisaoMotor(base);
  // 4 anos → 42 dias; metade indenizada = 21 dias → 4.200
  assertEquals(r.diasAviso, 42);
  assertAlmostEquals(r.avisoIndenizado, (6000 / 30) * 21, 0.01);
  const sem = calcularRescisaoMotor({ ...base, tipo: 'sem_justa_causa' });
  assertAlmostEquals(r.decimoTerceiro, sem.decimoTerceiro / 2, 0.02);
  assertAlmostEquals(r.multaFGTS, (20000 + r.fgtsRescisao) * 0.2, 0.01);
  assertEquals(r.seguroDesemprego.elegivel, true);
});

Deno.test('acordo_mutuo: aviso 50%, multa 20%, saque 80%, sem seguro', () => {
  const base = { ...BASE, tipo: 'acordo_mutuo' };
  const r = calcularRescisaoMotor(base);
  const sem = calcularRescisaoMotor({ ...BASE });
  assertAlmostEquals(r.avisoIndenizado, sem.avisoIndenizado * 0.5, 0.05);
  assertAlmostEquals(r.multaFGTS, (15000 + r.fgtsRescisao) * 0.2, 0.01);
  assertEquals(r.fgtsSaquePercentual, 0.8);
  assertEquals(r.seguroDesemprego.elegivel, false);
});

Deno.test('multa 477 §8º: pagamento >10 dias corridos → 1 salário', () => {
  const atrasado = calcularRescisaoMotor({ ...BASE, dataPagamento: '2026-04-15' });
  assertAlmostEquals(atrasado.multa477, 5000, 0.01);
  const emDia = calcularRescisaoMotor({ ...BASE, dataPagamento: '2026-04-01' });
  assertEquals(emDia.multa477, 0);
  const semData = calcularRescisaoMotor(BASE);
  assertEquals(semData.multa477, 0);
});

Deno.test('seguro-desemprego informativo: elegível só na dispensa involuntária com vínculo ≥12m', () => {
  const elegivel = calcularRescisaoMotor(BASE);
  assertEquals(elegivel.seguroDesemprego.elegivel, true);
  assertEquals(elegivel.seguroDesemprego.parcelas, 5);
  const curto = calcularRescisaoMotor({ ...BASE, dataAdmissao: '2026-01-01' });
  assertEquals(curto.seguroDesemprego.elegivel, false);
  const pedido = calcularRescisaoMotor({ ...BASE, tipo: 'pedido_demissao', avisoTrabalhado: true });
  assertEquals(pedido.seguroDesemprego.elegivel, false);
});

Deno.test('normalização: aliases legados e enum do banco', () => {
  assertEquals(normalizarTipoRescisao('com_justa_causa'), 'justa_causa');
  assertEquals(normalizarTipoRescisao('acordo'), 'acordo_mutuo');
  assertEquals(normalizarTipoRescisao('fim_contrato'), 'termino_contrato');
  const a = calcularRescisaoMotor({ ...BASE, tipo: 'acordo' });
  const b = calcularRescisaoMotor({ ...BASE, tipo: 'acordo_mutuo' });
  assertEquals(a.totalLiquido, b.totalLiquido);
});

Deno.test('validações: salário e datas inválidas lançam erro', () => {
  assertThrows(() => calcularRescisaoMotor({ ...BASE, salarioBase: 0 }));
  assertThrows(() => calcularRescisaoMotor({ ...BASE, dataAdmissao: '2027-01-01' }));
});

// Etapa 112 (ER-26/RN-30): o piso do seguro-desemprego é o salário mínimo do
// exercício da competência — não uma constante de 2026 aplicada a qualquer ano.
Deno.test('seguro-desemprego: piso do salário mínimo é o do ano do desligamento', () => {
  const r = calcularRescisaoMotor({ ...BASE, salarioBase: 900, dataDesligamento: '2025-06-30', dataAdmissao: '2019-01-01' });
  // 900 * 80% = 720, abaixo do piso de 2025 (1.518,00).
  assertEquals(r.seguroDesemprego.valorParcela, 1518.00);
  const r2026 = calcularRescisaoMotor({ ...BASE, salarioBase: 900, dataDesligamento: '2026-06-30', dataAdmissao: '2019-01-01' });
  assertEquals(r2026.seguroDesemprego.valorParcela, 1621.00);
});

<<<<<<< HEAD
// Tabela de 2026 (MTE, vale de 11/01/2026 a 10/01/2027). Antes o motor usava a
// tabela de 2024 com o rótulo de 2026.
Deno.test('seguro-desemprego 2026: valores à mão nas três faixas', () => {
  const parcela = (salarioBase: number, dataDesligamento = '2026-06-30') =>
    calcularRescisaoMotor({ ...BASE, salarioBase, dataDesligamento, dataAdmissao: '2019-01-01' }).seguroDesemprego.valorParcela;
  assertEquals(parcela(2222.17), 1777.74); // 2.222,17 × 0,8 = 1.777,736
  assertEquals(parcela(3000), 2166.66); // 1.777,74 + (3.000 − 2.222,17) × 0,5 = 2.166,655
  assertEquals(parcela(3703.99), 2518.65); // 1.777,74 + 1.481,82 × 0,5 = 2.518,65
  assertEquals(parcela(9000), 2518.65); // teto
  assertEquals(parcela(9000, '2026-01-10'), 2424.11); // até 10/01/2026 vale a de 2025
});

// Rescisão de exemplo, pessoa fictícia, toda conferida à mão. O mesmo caso está
// em src/utils/__tests__/rescisaoCalc.test.ts: tela e servidor dão o mesmo valor.
Deno.test('rescisão de exemplo em 08/2026: R$ 4.500, 3 anos e meio, sem justa causa', () => {
  const r = calcularRescisaoMotor({
    salarioBase: 4500,
    dataAdmissao: '2023-02-06',
    dataDesligamento: '2026-08-20',
    tipo: 'sem_justa_causa',
    avisoTrabalhado: false,
    feriasVencidas: false,
    saldoFGTS: 14000,
    dependentes: 1,
  });
  assertEquals(r.saldoSalario, 2903.23); // 4.500 ÷ 31 × 20
  assertEquals(r.diasAviso, 39); // 30 + 3 anos completos × 3
  assertEquals(r.avisoIndenizado, 5850); // 4.500 ÷ 30 × 39; projeta até 28/09/2026
  assertEquals(r.feriasProporcionais, 3000); // 8/12: 06/02 a 28/09
  assertEquals(r.tercoFerias, 1000);
  assertEquals(r.decimoTerceiro, 3375); // 9/12: setembro conta, com 28 dias
  assertEquals(r.totalProventos, 16128.23);
  // Saldo: 121,57 + 115,36 + 0,04. 13º, em separado: 121,57 + 115,36 + 56,65.
  assertEquals(r.inss, 530.55);
  assertEquals(r.irrf, 0); // os dois rendimentos ficam abaixo de R$ 5.000 (Lei 15.270/2025)
  assertEquals(r.totalLiquido, 15597.68);
  assertEquals(r.fgtsRescisao, 970.25); // 8% de 2.903,23 + 5.850 + 3.375
  assertEquals(r.multaFGTS, 5988.1); // 40% de 14.970,25, fora do líquido
  // Acima de R$ 3.703,99 vale o teto de 2026, e não o de 2024 (R$ 2.313,74).
  assertEquals(r.seguroDesemprego.valorParcela, 2518.65);
  assertEquals(r.seguroDesemprego.parcelas, 5);
  assertEquals('tabelasProvisorias' in r, false);
});

Deno.test('na opção de recusar, rescisão sem tabela de INSS publicada não é calculada', () => {
  comPolitica('recusar', () =>
    assertThrows(
      () => calcularRescisaoMotor({ ...BASE, dataDesligamento: '2027-01-15' }),
      TabelaLegalAusenteError,
      'falta a tabela oficial de INSS para 01/2027',
    ));
});

Deno.test('rescisão provisória sai marcada, e o seguro fica a confirmar', () => {
  const r = comPolitica('provisoria', () => calcularRescisaoMotor({ ...BASE, dataDesligamento: '2027-01-15' }));
  assertEquals(r.tabelasProvisorias, ['INSS']);
  assertEquals(comPolitica('provisoria', () => calcularRescisaoMotor(BASE)).tabelasProvisorias, undefined);
  // O seguro é informativo: sem tabela fica 'a confirmar' nas duas opções da chave.
  for (const p of ['recusar', 'provisoria'] as const) {
    assertEquals(comPolitica(p, () => parcelaSeguroDesemprego(3000, '2027-01-15')), null);
  }
});

// Caso do conferente, com a conta à mão. Pessoa fictícia; o mesmo está em
// src/utils/__tests__/rescisaoCalc.test.ts.
const DEZEMBRO = {
  salarioBase: 3600,
  dataAdmissao: '2022-03-01',
  dataDesligamento: '2026-12-29',
  tipo: 'sem_justa_causa',
  avisoTrabalhado: false,
  feriasVencidas: false,
  saldoFGTS: 0,
};
Deno.test('saída em 29/12 com o 13º já pago: não paga de novo, e conta janeiro pelo aviso', () => {
  const r = calcularRescisaoMotor({ ...DEZEMBRO, decimoTerceiroPago: { primeira: 1800, segunda: 1800 } });
  assertEquals([r.diasAviso, r.avisoIndenizado], [42, 5040]); // 30 + 4 × 3; vai até 09/02/2027
  assertEquals(r.saldoSalario, 3367.74); // 3.600 ÷ 31 × 29
  assertEquals([r.feriasProporcionais, r.tercoFerias], [3300, 1100]); // 11/12
  assertEquals([r.meses13, r.meses13AnoSeguinte, r.decimoTerceiroAnoSeguinte, r.decimoTerceiro], [12, 1, 300, 300]);
  assertEquals(r.totalProventos, 13107.74);
  // Tabela de 2026, a do mês da saída. Saldo: 121,57 + 115,36 + 55,78 = 292,71.
  // 13º: os 3.600 já pagaram 320,58; com mais 300, o total paga 356,58. Faltam 36,00.
  assertEquals([r.inss, r.irrf], [328.71, 0]);
  assertEquals('tabelasProvisorias' in r, false);
  assertEquals(r.totalLiquido, 12779.03);
  // 8% de 3.367,74 + 5.040 + 300 + 1.800: o FGTS da 2ª parcela venceria em 20/01 e a rescisão antecipa.
  assertEquals([r.fgtsRescisao, r.multaFGTS], [840.61, 336.24]);
});

Deno.test('saída em 29/12 só com a 1ª parcela paga: desconta os 1.800 e calcula o INSS sobre o 13º cheio', () => {
  const r = calcularRescisaoMotor({ ...DEZEMBRO, decimoTerceiroPago: { primeira: 1800, segunda: 0 } });
  assertEquals([r.decimoTerceiro, r.adiantamentoDecimoTerceiro], [3900, 1800]);
  // 13º: 121,57 + 115,36 + (3.900 − 2.902,84) × 12% = 119,65 → 356,58. Com o saldo: 649,29.
  assertEquals(r.inss, 649.29);
  assertEquals(r.totalLiquido, 14258.45); // 16.707,74 − 649,29 − 1.800
  assertEquals(r.fgtsRescisao, 840.61); // 8% de 3.367,74 + 5.040 + 3.900 − 1.800
});

Deno.test('receber a 2ª parcela antes ou na rescisão dá o mesmo INSS e o mesmo IRRF no total', () => {
  // R$ 10.000, para passar do teto do INSS e pegar a última faixa do IRRF.
  const base = { ...DEZEMBRO, salarioBase: 10000 };
  const inteiro = calcularRescisaoMotor({ ...base, decimoTerceiroPago: { primeira: 0, segunda: 0 } });
  const quitado = calcularRescisaoMotor({ ...base, decimoTerceiroPago: { primeira: 5000, segunda: 5000 } });
  assertEquals(quitado.decimoTerceiro, 833.33);
  assertEquals(round2(inteiro.inss - quitado.inss), calcularINSS(10000, '2026-12-29')); // o teto já foi atingido
  assertEquals(round2(inteiro.irrf - quitado.irrf), calcIRRF(10000, 0, '2026-12-29'));
});

Deno.test('somando o que já foi pago, a pessoa recebe o mesmo nas três situações', () => {
  const caso = (primeira: number, segunda: number) =>
    calcularRescisaoMotor({ ...DEZEMBRO, decimoTerceiroPago: { primeira, segunda } });
  const liquido = (primeira: number, segunda: number) => caso(primeira, segunda).totalLiquido;
  assertEquals(liquido(0, 0), 16058.45);
  assertEquals(round2(liquido(1800, 0) + 1800), 16058.45);
  assertEquals(round2(liquido(1800, 1800) + 3600 - calcularINSS(3600, '2026-12-29')), 16058.45);
  // O FGTS também fecha: só o da 1ª parcela (144) já estava depositado.
  assertEquals(caso(1800, 1800).fgtsRescisao, caso(1800, 0).fgtsRescisao);
  assertEquals(round2(caso(1800, 0).fgtsRescisao + 144), caso(0, 0).fgtsRescisao);
});

Deno.test('sem a resposta sobre o 13º pago, o resultado diz que ninguém informou', () => {
  assertEquals(calcularRescisaoMotor(DEZEMBRO).decimoTerceiroPago, null);
||||||| 451674af61
Deno.test('seguro-desemprego: exercício sem salário mínimo homologado falha fechado', () => {
  assertThrows(
    () => salarioMinimoDe('2028-03-22'),
    Error,
    'Salário mínimo não homologado para a referência 2028-03-22',
  );
  assertEquals(salarioMinimoDe('2024-12-31'), 1412.00);
  assertEquals(salarioMinimoDe('2025-01-01'), 1518.00);
  assertEquals(salarioMinimoDe('2026-05-10'), 1621.00);
  assertEquals(salarioMinimoDe('2027-01-04'), 1743.00);
=======
// Tabela de 2026 (MTE, vale de 11/01/2026 a 10/01/2027). Antes o motor usava a
// tabela de 2024 com o rótulo de 2026.
Deno.test('seguro-desemprego 2026: valores à mão nas três faixas', () => {
  const parcela = (salarioBase: number, dataDesligamento = '2026-06-30') =>
    calcularRescisaoMotor({ ...BASE, salarioBase, dataDesligamento, dataAdmissao: '2019-01-01' }).seguroDesemprego.valorParcela;
  assertEquals(parcela(2222.17), 1777.74); // 2.222,17 × 0,8 = 1.777,736
  assertEquals(parcela(3000), 2166.66); // 1.777,74 + (3.000 − 2.222,17) × 0,5 = 2.166,655
  assertEquals(parcela(3703.99), 2518.65); // 1.777,74 + 1.481,82 × 0,5 = 2.518,65
  assertEquals(parcela(9000), 2518.65); // teto
  assertEquals(parcela(9000, '2026-01-10'), 2424.11); // até 10/01/2026 vale a de 2025
});

// Rescisão de exemplo, pessoa fictícia, toda conferida à mão. O mesmo caso está
// em src/utils/__tests__/rescisaoCalc.test.ts: tela e servidor dão o mesmo valor.
Deno.test('rescisão de exemplo em 08/2026: R$ 4.500, 3 anos e meio, sem justa causa', () => {
  const r = calcularRescisaoMotor({
    salarioBase: 4500,
    dataAdmissao: '2023-02-06',
    dataDesligamento: '2026-08-20',
    tipo: 'sem_justa_causa',
    avisoTrabalhado: false,
    feriasVencidas: false,
    saldoFGTS: 14000,
    dependentes: 1,
  });
  assertEquals(r.saldoSalario, 2903.23); // 4.500 ÷ 31 × 20
  assertEquals(r.diasAviso, 39); // 30 + 3 anos completos × 3
  assertEquals(r.avisoIndenizado, 5850); // 4.500 ÷ 30 × 39; projeta até 28/09/2026
  assertEquals(r.feriasProporcionais, 3000); // 8/12: 06/02 a 28/09
  assertEquals(r.tercoFerias, 1000);
  assertEquals(r.decimoTerceiro, 3375); // 9/12: setembro conta, com 28 dias
  assertEquals(r.totalProventos, 16128.23);
  // Saldo: 121,57 + 115,36 + 0,04. 13º, em separado: 121,57 + 115,36 + 56,65.
  assertEquals(r.inss, 530.55);
  assertEquals(r.irrf, 0); // os dois rendimentos ficam abaixo de R$ 5.000 (Lei 15.270/2025)
  assertEquals(r.totalLiquido, 15597.68);
  assertEquals(r.fgtsRescisao, 970.25); // 8% de 2.903,23 + 5.850 + 3.375
  assertEquals(r.multaFGTS, 5988.1); // 40% de 14.970,25, fora do líquido
  // Acima de R$ 3.703,99 vale o teto de 2026, e não o de 2024 (R$ 2.313,74).
  assertEquals(r.seguroDesemprego.valorParcela, 2518.65);
  assertEquals(r.seguroDesemprego.parcelas, 5);
  assertEquals('tabelasProvisorias' in r, false);
});

Deno.test('na opção de recusar, rescisão sem tabela de INSS publicada não é calculada', () => {
  comPolitica('recusar', () =>
    assertThrows(
      () => calcularRescisaoMotor({ ...BASE, dataDesligamento: '2027-01-15' }),
      TabelaLegalAusenteError,
      'falta a tabela oficial de INSS para 01/2027',
    ));
});

Deno.test('rescisão provisória sai marcada, e o seguro fica a confirmar', () => {
  const r = comPolitica('provisoria', () => calcularRescisaoMotor({ ...BASE, dataDesligamento: '2027-01-15' }));
  assertEquals(r.tabelasProvisorias, ['INSS']);
  assertEquals(comPolitica('provisoria', () => calcularRescisaoMotor(BASE)).tabelasProvisorias, undefined);
  // O seguro é informativo: sem tabela fica 'a confirmar' nas duas opções da chave.
  for (const p of ['recusar', 'provisoria'] as const) {
    assertEquals(comPolitica(p, () => parcelaSeguroDesemprego(3000, '2027-01-15')), null);
  }
>>>>>>> origin/claude/feat-lote3-261229-1055
});
