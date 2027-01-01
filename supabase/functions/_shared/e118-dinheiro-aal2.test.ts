// E118: dinheiro exige segundo fator. Com aal1 (só senha), as operações de
// dinheiro recusam com 403 AAL2_REQUIRED antes de ler/gravar qualquer tabela.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { carregar, chamar } from './supabaseFalso.ts';

const DIR = new URL('../', import.meta.url);

Deno.test('E118: toda operação de dinheiro importa requireAal2 e chama o guard antes do corpo', async () => {
  const dinheiro = [
    'pagar-desligamento', 'adiantamento-salarial', 'emprestimo-consignado', 'calcular-rescisao',
    'calcular-13-salario', 'calcular-ferias', 'calcular-provisoes', 'distribuir-holerites',
  ];
  for (const fn of dinheiro) {
    const src = await Deno.readTextFile(new URL(`${fn}/index.ts`, DIR));
    assertEquals(src.includes("import { requireAal2 } from '../_shared/aal2.ts';"), true, `${fn}: import ausente`);
    assertEquals(src.includes('const aal = requireAal2(req); if (!aal.ok) return aal.response!;'), true, `${fn}: guard ausente`);
  }
});

// calcular-ferias exporta handler: roda o handler real contra o Supabase de mentira.
Deno.test('E118: calcular-ferias com aal1 recusa com 403 AAL2_REQUIRED sem tocar em tabela', async () => {
  const handler = await carregar(() => import(new URL('calcular-ferias/index.ts', DIR).href));
  const res = await chamar(handler, { papel: 'rh', aal: 'aal1', corpo: {} });
  assertEquals([res.status, res.json?.error?.code, res.acessos.length], [403, 'AAL2_REQUIRED', 0]);
});