// Etapa 125 do plano / RN-23 (CLT art. 59 §3º). O teto `saldo_maximo_horas`
// era lido por ninguém: com acordo ativo, toda hora extra virava saldo e o
// restante da hora vencia sem pagamento. Estes casos travam a divisão entre
// saldo e pagamento.
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { dividirEntreBancoEPagamento, lerIntervaloMinutos, saldoEmMinutos } from './quotaBanco.ts';

Deno.test('sem acordo ativo, toda extra é paga e nada vai ao saldo', () => {
  assertEquals(
    dividirEntreBancoEPagamento({
      extra50Min: 120, extra100Min: 180, bancoAtivo: false, saldoAtualMin: 0, tetoHoras: 40,
    }),
    { banco50: 0, banco100: 0, pago50: 120, pago100: 180 },
  );
});

Deno.test('sem teto configurado, o saldo recebe tudo (comportamento anterior)', () => {
  assertEquals(
    dividirEntreBancoEPagamento({
      extra50Min: 120, extra100Min: 180, bancoAtivo: true, saldoAtualMin: 600, tetoHoras: null,
    }),
    { banco50: 120, banco100: 180, pago50: 0, pago100: 0 },
  );
});

Deno.test('saldo abaixo do teto: o que cabe vai ao banco e o excedente é pago na natureza de origem', () => {
  // teto 40h = 2400 min; saldo 39h = 2340 min → 60 min de folga.
  assertEquals(
    dividirEntreBancoEPagamento({
      extra50Min: 120, extra100Min: 180, bancoAtivo: true, saldoAtualMin: 2340, tetoHoras: 40,
    }),
    { banco50: 60, banco100: 0, pago50: 60, pago100: 180 },
  );
});

Deno.test('saldo no teto: nada entra, tudo é pago', () => {
  assertEquals(
    dividirEntreBancoEPagamento({
      extra50Min: 120, extra100Min: 180, bancoAtivo: true, saldoAtualMin: 2400, tetoHoras: 40,
    }),
    { banco50: 0, banco100: 0, pago50: 120, pago100: 180 },
  );
});

Deno.test('saldo negativo libera espaço e não vira crédito a favor', () => {
  assertEquals(
    dividirEntreBancoEPagamento({
      extra50Min: 600, extra100Min: 0, bancoAtivo: true, saldoAtualMin: -300, tetoHoras: 10,
    }),
    { banco50: 600, banco100: 0, pago50: 0, pago100: 0 },
  );
});

Deno.test('teto inválido (zero, negativo ou texto) não bloqueia o saldo', () => {
  for (const teto of [0, -5, Number.NaN, 'abc' as unknown as number]) {
    assertEquals(
      dividirEntreBancoEPagamento({
        extra50Min: 60, extra100Min: 0, bancoAtivo: true, saldoAtualMin: 0, tetoHoras: teto,
      }),
      { banco50: 60, banco100: 0, pago50: 0, pago100: 0 },
    );
  }
});

Deno.test('lerIntervaloMinutos entende os formatos que o Postgres devolve', () => {
  assertEquals(lerIntervaloMinutos('02:00:00'), 120);
  assertEquals(lerIntervaloMinutos('00:30'), 30);
  assertEquals(lerIntervaloMinutos('1 day 02:00:00'), 1560);
  assertEquals(lerIntervaloMinutos('-01:15:00'), -75);
  assertEquals(lerIntervaloMinutos('2 days'), 2880);
  assertEquals(lerIntervaloMinutos(null), 0);
  assertEquals(lerIntervaloMinutos('lixo'), 0);
});

Deno.test('saldoEmMinutos soma crédito e subtrai débito', () => {
  assertEquals(
    saldoEmMinutos([
      { tipo: 'credito', horas: '02:00:00' },
      { tipo: 'debito', horas: '00:45:00' },
      { tipo: 'credito', horas: '1 day 00:00:00' },
    ]),
    1515,
  );
});
