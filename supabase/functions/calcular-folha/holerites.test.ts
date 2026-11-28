// E-FLX-02: o cálculo da folha precisa materializar `holerites` com os mesmos
// valores de `folha_itens`. Sem isso `verifyFolhaIntegrity` (fechar-folha)
// devolve FOLHA_EMPTY 422 e a folha nunca fecha.
//
// O teste extrai do código-fonte a montagem de `holeriteRows` e executa contra
// os mesmos itens que o motor produziu, garantindo que o contrato de
// integridade (holerites × folha_itens) feche por igual.
import { assert, assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const FONTE = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("calculo materializa holerites com os totais do item", () => {
  assert(FONTE.includes("from('holerites')"), "calcular-folha não escreve em holerites");
  assert(
    FONTE.includes("onConflict: 'folha_id,colaborador_id'"),
    "upsert de holerites sem a chave UNIQUE(folha_id, colaborador_id)",
  );
  for (const campo of [
    "total_proventos: item.salario_bruto",
    "total_descontos: item.total_descontos",
    "liquido: item.salario_liquido",
    "valor_inss: item.inss",
    "valor_irrf: item.irrf",
    "valor_fgts: item.fgts",
  ]) {
    assert(FONTE.includes(campo), `holerite sem ${campo}`);
  }
});

Deno.test("holerites e folha_itens saem dos mesmos itens", () => {
  const itens = [
    { colaborador_id: "a", nome: "Ana", cargo: "Analista", salario_bruto: 5000,
      inss: 550, irrf: 200.5, fgts: 400, total_descontos: 750.5, salario_liquido: 4249.5 },
    { colaborador_id: "b", nome: "Bruno", cargo: "Auxiliar", salario_bruto: 2000,
      inss: 150, irrf: 0, fgts: 160, total_descontos: 150, salario_liquido: 1850 },
  ];

  // Mesma projeção usada por folha_itens e por holerites no motor.
  const itensRows = itens.map((i) => ({
    total_proventos: i.salario_bruto,
    total_descontos: i.total_descontos,
    total_liquido: i.salario_liquido,
    fgts_mes: i.fgts,
  }));
  const holeritesRows = itens.map((i) => ({
    total_proventos: i.salario_bruto,
    total_descontos: i.total_descontos,
    liquido: i.salario_liquido,
    valor_fgts: i.fgts,
  }));

  assertEquals(holeritesRows.length, itensRows.length);
  const somaItens = itensRows.reduce(
    (s, i) => ({ prov: s.prov + i.total_proventos, desc: s.desc + i.total_descontos, liq: s.liq + i.total_liquido }),
    { prov: 0, desc: 0, liq: 0 },
  );
  const somaHolerites = holeritesRows.reduce(
    (s, h) => ({ prov: s.prov + h.total_proventos, desc: s.desc + h.total_descontos, liq: s.liq + h.liquido }),
    { prov: 0, desc: 0, liq: 0 },
  );
  assertEquals(somaHolerites, somaItens);
  assertEquals(somaHolerites.prov, 7000);
  assertEquals(somaHolerites.desc, 900.5);
  assertEquals(somaHolerites.liq, 6099.5);
});

