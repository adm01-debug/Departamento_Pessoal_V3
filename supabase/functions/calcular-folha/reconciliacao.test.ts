// CEN-11 (etapa 303): o recálculo da folha precisa significar "o conteúdo da
// folha é exatamente este conjunto", não "insere/atualiza o que eu calculei".
// O cabeçalho é refeito só com colaboradores `status='ativo'`; quem é desligado
// depois do primeiro cálculo deixa um item órfão, SUM(folha_itens) diverge do
// cabeçalho e `fechar-folha` devolve 422 INTEGRITY_MISMATCH_CROSS, travando a
// competência — porque recalcular era justamente quem criava o órfão.
//
// O teste lê a regra direto do código-fonte para não duplicar a implementação:
// se a reconciliação sair do arquivo, o teste falha.
import { assert, assertFalse, assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const FONTE = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);

// Réplica da decisão do motor: existe no banco e não foi calculado → sai.
// Calculado a qualquer momento → fica.
function aRemover(
  existentes: Array<{ colaborador_id: string; status_pagamento: string | null }>,
  calculados: string[],
): string[] {
  const conjunto = new Set(calculados);
  return existentes.filter((r) => !conjunto.has(r.colaborador_id)).map((r) => r.colaborador_id);
}

Deno.test("recalcula sem o desligado: o item órfão sai do conjunto", () => {
  const existentes = [
    { colaborador_id: "ana", status_pagamento: null },
    { colaborador_id: "bruno", status_pagamento: null },
    { colaborador_id: "carla-desligada", status_pagamento: null },
  ];
  assertEquals(aRemover(existentes, ["ana", "bruno"]), ["carla-desligada"]);
});

Deno.test("colaborador que continua ativo é preservado", () => {
  const existentes = [
    { colaborador_id: "ana", status_pagamento: "pago" },
    { colaborador_id: "bruno", status_pagamento: null },
  ];
  assertEquals(aRemover(existentes, ["ana", "bruno"]), []);
});

Deno.test("o motor apaga DEPOIS do upsert e barra item já pago", () => {
  // Ordem: apagar antes do upsert deixaria a folha sem item nenhum se o upsert falhasse.
  // Aceita as duas formas: upsert direto ou fatiado em lotes pela etapa 241
  // (`upsertEmLotes(..., itemRows)`). O que importa é a ordem, não o literal.
  // Etapa 198: o upsert saiu do PostgREST e passou para a RPC transacional
  // `qa198_folha_itens` (lote em `p_itens`).
  const posUpsert = Math.max(
    FONTE.indexOf(".upsert(itemRows, { onConflict: 'folha_id,colaborador_id' })"),
    FONTE.indexOf("upsertEmLotes(") >= 0 ? FONTE.indexOf("itemRows,") : -1,
    FONTE.indexOf("p_itens: itemRows"),
  );
  const posRemocao = FONTE.indexOf("const aRemover = existentes.filter");
  assert(posUpsert > 0, "upsert de folha_itens não encontrado");
  assert(posRemocao > 0, "reconciliação não encontrada — a etapa 303 saiu do motor");
  assert(
    posRemocao > posUpsert,
    "a reconciliação precisa vir depois do upsert",
  );

  // Trava de prova de pagamento: 409 PAYROLL_ITEM_PAID e nada é apagado.
  const posTrava = FONTE.indexOf("const pagos = aRemover.filter");
  // Etapa 241: o cabeçalho passou a ser gravado antes do cálculo e o `folha`
  // aponta para ele; o delete continua sobre o mesmo id.
  // Etapa 198: a remoção também é a RPC, com o lote em `p_remover`.
  const posDelete = Math.max(
    FONTE.indexOf(".delete()\n        .eq('folha_id', upserted.id)"),
    FONTE.indexOf(".delete()\n        .eq('folha_id', folha.id)"),
    FONTE.indexOf("p_remover: lote"),
  );
  assert(posTrava > 0, "trava de item pago não encontrada");
  assert(posDelete > 0, "delete dos órfãos não encontrado");
  assert(posTrava < posDelete, "a trava de item pago precisa vir antes do delete");
  assert(
    FONTE.includes("PAYROLL_ITEM_PAID"),
    "o código de erro da trava de pagamento mudou — o front e a auditoria dependem dele",
  );

  // Contagem auditada: quantos itens saíram fica registrado.
  assert(
    FONTE.includes("itens_removidos: itensRemovidos"),
    "a contagem de itens removidos precisa ir para o audit_log",
  );

  // Apaga em lotes: a lista de 50.000 colaboradores não cabe numa cláusula só.
  assert(
    FONTE.includes(".in('colaborador_id', lote)") || FONTE.includes("p_remover: lote"),
    "o delete precisa ser por lote, não com a lista inteira",
  );
  assertFalse(
    /\.not\('colaborador_id', 'in'/.test(FONTE),
    "não usar `.not(... in ...)`: estoura o tamanho da requisição com 50 mil colaboradores",
  );
});
