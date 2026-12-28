// Etapa 195 do QA (ER-15): delete recusado no banco precisa aparecer no
// resultado e virar 500, em vez de "0 limpos" com sucesso.
import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { houveFalhaNaLimpeza, registrarFalhaDeTabela } from "./triagem.ts";

Deno.test("tabela que falhou entra no resultado com sufixo _erro", () => {
  const results: Record<string, number> = { expired_sessions_cleaned: 0 };
  const reportados: string[] = [];
  const marcou = registrarFalhaDeTabela(
    results,
    "user_sessions",
    { message: "permission denied for table user_sessions" },
    (_e, fn) => reportados.push(fn),
  );
  assertEquals(marcou, true);
  assertEquals(results.user_sessions_erro, 1);
  assertEquals(results.expired_sessions_cleaned, 0);
  assertEquals(reportados, ["limpeza:user_sessions"]);
});

Deno.test("com erro em qualquer tabela a resposta precisa ser de falha", () => {
  assertEquals(houveFalhaNaLimpeza({ blocked_ips_cleaned: 3 }), false);
  assertEquals(houveFalhaNaLimpeza({ blocked_ips_cleaned: 3, blocked_ips_erro: 1 }), true);
  assertEquals(houveFalhaNaLimpeza({ lgpd_purge_erro: 1 }), true);
  assertEquals(houveFalhaNaLimpeza({}), false);
});

Deno.test("uma tabela que falha não impede as outras de serem limpas", () => {
  const results: Record<string, number> = {};
  const reportar = () => { throw new Error("sentry fora do ar"); };
  registrarFalhaDeTabela(results, "blocked_ips", { message: "x" }, reportar);
  results.rate_limit_logs_cleaned = 12;
  assertEquals(results.blocked_ips_erro, 1);
  assertEquals(results.rate_limit_logs_cleaned, 12);
  assertEquals(houveFalhaNaLimpeza(results), true);
});

Deno.test("a função usa o acumulador e responde 500 quando há falha", async () => {
  const fonte = await Deno.readTextFile(new URL("./rotina-desligada.ts", import.meta.url));
  for (const tabela of [
    "blocked_ips",
    "rate_limit_logs",
    "login_attempts",
    "verification_tokens",
    "user_sessions",
  ]) {
    assertStringIncludes(fonte, `registrarFalha(results, '${tabela}',`);
    assertStringIncludes(fonte, `error: `, `delete de ${tabela} sem leitura de error`);
  }
  assertStringIncludes(fonte, "houveFalhaNaLimpeza(results)");
  assertStringIncludes(fonte, "status: houveFalha ? 500 : 200");
});
