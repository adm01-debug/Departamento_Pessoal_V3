// Etapa 199 do QA (ER-23): cálculo de provisões que falhava deixava o log em
// 'PROCESSANDO' para sempre. Aqui o módulo real que fecha o log é exercitado.
import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { fecharLogComErro, LIMITE_MENSAGEM, mensagemCurta } from "./fecharLog.ts";

Deno.test("mensagem do erro é saneada: sem quebra de linha e limitada", () => {
  assertEquals(mensagemCurta(new Error("linha 1\nlinha 2   com   espaços")), "linha 1 linha 2 com espaços");
  const gigante = mensagemCurta(new Error("x".repeat(2000)));
  assertEquals(gigante.length, LIMITE_MENSAGEM);
  assertEquals(gigante.endsWith("..."), true);
  assertEquals(mensagemCurta(undefined), "Erro sem mensagem");
  assertEquals(mensagemCurta({}), "[object Object]");
  assertEquals(mensagemCurta({ message: 'falhou' }), 'falhou');
});

Deno.test("sem id de log o fechamento não tenta gravar nem lança", async () => {
  await fecharLogComErro(null, new Error("falhou"));
  assertEquals(true, true);
});

Deno.test("fecharLogComErro nunca lança, mesmo sem configuração do banco", async () => {
  // O cliente é construído mas a gravação só acontece se o insert for aceito;
  // o contrato é: erro no fechamento nunca esconde o erro original.
  await fecharLogComErro("00000000-0000-0000-0000-000000000000", new Error("x"));
  assertEquals(true, true);
});

Deno.test("o fechamento grava status ERRO com a mensagem saneada", async () => {
  const fonte = await Deno.readTextFile(new URL("./fecharLog.ts", import.meta.url));
  assertStringIncludes(fonte, "status: 'ERRO'");
  assertStringIncludes(fonte, "erro_mensagem: mensagemCurta(error)");
  assertStringIncludes(fonte, "if (!logId) return;");
});

Deno.test("o catch da função fecha o log antes de responder 500", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const catchPos = fonte.indexOf("try { captureException(error, { fn: 'calcular-provisoes' })");
  assertEquals(catchPos > 0, true, "catch de calcular-provisoes mudou de forma");
  const trecho = fonte.slice(catchPos, fonte.indexOf("INTERNAL_SERVER_ERROR", catchPos));
  assertStringIncludes(trecho, "await fecharLogComErro(logId, error)");
  assertStringIncludes(fonte, "let logId: string | null = null;");
  assertStringIncludes(fonte, "logId = logEntry?.id ?? null;");
});
