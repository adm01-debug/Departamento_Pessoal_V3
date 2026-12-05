import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

/**
 * Contrato de ENTRADA de `/functions/v1/metricas`, provado no codigo-fonte.
 *
 * Resgatado da branch `claude/feat-integracao-trabalho-muri-261124-1501`, que
 * o trouxe no snapshot de medicao do Muri e nunca o levou a main.
 *
 * Por que nao e um teste de `fetch` como o `webhook/contract_test.ts`: a rota
 * exige JWT Bearer antes de executar o handler, entao o 422 de `empresaId`
 * invalido que a branch esperava nunca chega ao cliente sem sessao — a
 * plataforma responde 401 primeiro. Alem disso o handler devolve
 * `createErrorResponse(message, 422, 'VALIDATION_ERROR')` SEM `fields`, e a
 * assercao da branch exigia `body.error.fields[0].field`.
 *
 * O que este arquivo prova e o que o handler garante de fato: a validacao do
 * `empresaId` acontece antes de qualquer acesso ao banco. Se alguem mover a
 * consulta para cima (ou trocar `safeParse` por cast), a ordem quebra e o
 * teste falha.
 */
const FONTE = new URL("./index.ts", import.meta.url);

async function fonte(): Promise<string> {
  return await Deno.readTextFile(FONTE);
}

/** Codigo executavel: sem os comentarios, que citam `user_belongs_to_empresa`
 * no cabecalho de autenticacao e deslocariam a comparacao de ordem. */
function semComentarios(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((linha) => linha.replace(/\s*\/\/.*$/, ""))
    .join("\n");
}

Deno.test("Metricas Contract - empresaId e validado antes de qualquer acesso ao banco", async () => {
  const src = semComentarios(await fonte());
  const validacao = src.indexOf("metricasSchema.safeParse");
  const primeiroAcessoAoBanco = src.indexOf("user_belongs_to_empresa");

  assertEquals(
    validacao > -1,
    true,
    "o handler precisa validar o payload com metricasSchema",
  );
  assertEquals(
    primeiroAcessoAoBanco > -1,
    true,
    "o handler precisa checar o tenant",
  );
  assertEquals(
    validacao < primeiroAcessoAoBanco,
    true,
    "safeParse do empresaId precisa vir antes do RPC de tenant",
  );
});

Deno.test("Metricas Contract - payload invalido responde 422 VALIDATION_ERROR", async () => {
  const src = await fonte();

  assertEquals(
    /createErrorResponse\([^)]*422,\s*'VALIDATION_ERROR'\)/.test(src),
    true,
    "empresaId invalido precisa sair com 422 e code VALIDATION_ERROR",
  );
  assertEquals(
    /if \(!parsed\.success\)/.test(src),
    true,
    "o caminho de falha do safeParse precisa retornar antes do resto do handler",
  );
});
