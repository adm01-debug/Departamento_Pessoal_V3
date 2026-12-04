// Etapa 194 do QA (ER-17): se o crédito no banco de horas falhar, o dia não
// pode parecer processado por completo.
import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { acaoBancoHoras, ErroBancoHoras } from "./banco-horas.ts";

Deno.test("primeira vez com extra cria o crédito", () => {
  assertEquals(acaoBancoHoras(90, false), "insert");
});

Deno.test("reprocesso com extra atualiza em vez de duplicar", () => {
  assertEquals(acaoBancoHoras(120, true), "update");
});

Deno.test("reprocesso que zerou o extra remove o crédito anterior", () => {
  assertEquals(acaoBancoHoras(0, true), "delete");
});

Deno.test("sem extra e sem crédito anterior não escreve nada", () => {
  assertEquals(acaoBancoHoras(0, false), "none");
});

Deno.test("o erro de banco de horas tem código próprio", () => {
  const erro = new ErroBancoHoras("nada gravado");
  assertEquals(erro.codigo, "BANCO_HORAS_WRITE_FAILED");
  assertEquals(erro instanceof Error, true);
});

Deno.test("as três escritas de banco_horas passam por mustWrite", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  for (const rotulo of ["banco_horas:update", "banco_horas:insert", "banco_horas:delete"]) {
    assertStringIncludes(fonte, `mustWrite('${rotulo}'`);
  }
});
