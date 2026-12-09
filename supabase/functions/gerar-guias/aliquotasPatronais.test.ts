import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { aliquotasPatronaisBp } from './aliquotasPatronais.ts';

Deno.test('lucro real: 20% de INSS, RAT*FAP e terceiros do cadastro', () => {
  assertEquals(
    aliquotasPatronaisBp({ regime_tributario: 'lucro_real', rat: 0.03, fap: 2, terceiros: 0.058 }),
    { inssPatronal: 2000n, rat: 600n, terceiros: 580n },
  );
});

Deno.test('sem valores no cadastro usa RAT 2% e terceiros 5,8%', () => {
  assertEquals(aliquotasPatronaisBp({ regime_tributario: 'lucro_presumido' }), {
    inssPatronal: 2000n,
    rat: 200n,
    terceiros: 580n,
  });
});

Deno.test('Simples Nacional e MEI zeram o patronal (está no DAS)', () => {
  for (const regime of ['simples_nacional', 'mei']) {
    assertEquals(aliquotasPatronaisBp({ regime_tributario: regime, rat: 0.03, terceiros: 0.058 }), {
      inssPatronal: 0n,
      rat: 0n,
      terceiros: 0n,
    });
  }
});

Deno.test('alíquota efetiva revisada substitui INSS + RAT + terceiros', () => {
  assertEquals(aliquotasPatronaisBp({ regime_tributario: 'lucro_real', aliquota_encargos_folha: 0.1 }), {
    inssPatronal: 1000n,
    rat: 0n,
    terceiros: 0n,
  });
});

Deno.test('empresa ausente não quebra e mantém o padrão legal', () => {
  assertEquals(aliquotasPatronaisBp(null), { inssPatronal: 2000n, rat: 200n, terceiros: 580n });
});
