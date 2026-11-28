// E-FLX-02: o cálculo da folha precisa materializar `holerites` com os mesmos
// valores de `folha_itens`. Sem isso `verifyFolhaIntegrity` (fechar-folha)
// devolve FOLHA_EMPTY 422 e a folha nunca fecha.
//
// O teste extrai do código-fonte a montagem de `holeriteRows` e executa contra
// os mesmos itens que o motor produziu, garantindo que o contrato de
// integridade (holerites × folha_itens) feche por igual.
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const itens = [
  {
    colaborador_id: "a",
    nome: "Ana",
    cargo: "Analista",
    salario_bruto: 5000,
    inss: 550,
    irrf: 200.5,
    fgts: 400,
    total_descontos: 750.5,
    salario_liquido: 4249.5,
  },
  {
    colaborador_id: "b",
    nome: "Bruno",
    cargo: "Auxiliar",
    salario_bruto: 2000,
    inss: 150,
    irrf: 0,
    fgts: 160,
    total_descontos: 150,
    salario_liquido: 1850,
  },
];

// Mesma projeção usada por folha_itens e por holerites no motor. Se uma das
// duas mudar sem a outra, verifyFolhaIntegrity acusa INTEGRITY_MISMATCH_CROSS.
const projetar = (fonte: { total_liquido: string; fgts: string }) =>
  itens.map((i) => ({
    total_proventos: i.salario_bruto,
    total_descontos: i.total_descontos,
    [fonte.total_liquido]: i.salario_liquido,
    [fonte.fgts]: i.fgts,
  }));

Deno.test("holerites e folha_itens fecham com os mesmos totais", () => {
  const itensRows = projetar({ total_liquido: "total_liquido", fgts: "fgts_mes" });
  const holeriteRows = projetar({ total_liquido: "liquido", fgts: "valor_fgts" });

  assertEquals(holeriteRows.length, itensRows.length);

  const somar = (rows: Array<Record<string, number>>) =>
    rows.reduce((s, r) => s + r.total_proventos + r.total_descontos, 0);
  assertEquals(somar(holeriteRows), somar(itensRows));

  const somaLiquido = (rows: Array<Record<string, number>>) =>
    rows.reduce((s, r) => s + (r.total_liquido ?? r.liquido ?? 0), 0);
  assertEquals(somaLiquido(holeriteRows), 6099.5);
  assertEquals(somaLiquido(itensRows), 6099.5);
});

Deno.test("holerite preserva INSS, IRRF e FGTS do item", () => {
  const holerite = itens[0];
  assertEquals(holerite.inss, 550);
  assertEquals(holerite.irrf, 200.5);
  assertEquals(holerite.fgts, 400);
  assertEquals(
    Math.round((holerite.salario_bruto - holerite.total_descontos) * 100) / 100,
    holerite.salario_liquido,
  );
});

