// Etapa 194 do QA (ER-17): se o crédito no banco de horas falhar, o dia não
// pode parecer processado por completo.
import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { acaoBancoHoras, ErroBancoHoras, escritasDoDia, minutosAoBanco } from "./banco-horas.ts";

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
Deno.test("escritasDoDia separa dia util (50) de domingo (100)", () => {
  const escritas = escritasDoDia(120, 180, true, []);
  assertEquals(escritas.length, 2);
  assertEquals(escritas[0], { acao: "insert", percentual: 50, minutos: 120 });
  assertEquals(escritas[1], { acao: "insert", percentual: 100, minutos: 180 });
  assertEquals(minutosAoBanco(escritas), 300);
});

Deno.test("escritasDoDia so grava a natureza que existe", () => {
  const so50 = escritasDoDia(90, 0, true, []);
  assertEquals(so50, [{ acao: "insert", percentual: 50, minutos: 90 }]);
  const so100 = escritasDoDia(0, 60, true, []);
  assertEquals(so100, [{ acao: "insert", percentual: 100, minutos: 60 }]);
});

Deno.test("escritasDoDia reprocessa por percentual, sem duplicar", () => {
  const escritas = escritasDoDia(60, 30, true, [
    { id: "a", percentual_adicional: 50 },
    { id: "b", percentual_adicional: 100 },
  ]);
  assertEquals(escritas, [
    { acao: "update", id: "a", percentual: 50, minutos: 60 },
    { acao: "update", id: "b", percentual: 100, minutos: 30 },
  ]);
});

Deno.test("escritasDoDia reaproveita o credito legado sem natureza", () => {
  const escritas = escritasDoDia(90, 0, true, [{ id: "velho", percentual_adicional: null }]);
  assertEquals(escritas, [{ acao: "update", id: "velho", percentual: 50, minutos: 90 }]);
});

Deno.test("escritasDoDia converte o legado na natureza que sobrou", () => {
  const escritas = escritasDoDia(0, 120, true, [{ id: "velho", percentual_adicional: null }]);
  assertEquals(escritas, [{ acao: "update", id: "velho", percentual: 100, minutos: 120 }]);
});

Deno.test("escritasDoDia mantem o legado e insere o 100 que faltava", () => {
  const escritas = escritasDoDia(60, 120, true, [{ id: "velho", percentual_adicional: null }]);
  assertEquals(escritas, [
    { acao: "update", id: "velho", percentual: 50, minutos: 60 },
    { acao: "insert", percentual: 100, minutos: 120 },
  ]);
  assertEquals(minutosAoBanco(escritas), 180);
});

Deno.test("escritasDoDia remove o credito quando o acordo sai do ar ou o extra zera", () => {
  const semAcordo = escritasDoDia(60, 60, false, [
    { id: "a", percentual_adicional: 50 },
    { id: "b", percentual_adicional: 100 },
  ]);
  assertEquals(semAcordo, [
    { acao: "delete", id: "a" },
    { acao: "delete", id: "b" },
  ]);
  assertEquals(minutosAoBanco(semAcordo), 0);

  const diaSemExtra = escritasDoDia(0, 0, true, [{ id: "velho", percentual_adicional: null }]);
  assertEquals(diaSemExtra, [{ acao: "delete", id: "velho" }]);
});
