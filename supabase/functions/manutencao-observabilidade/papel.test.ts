import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { carregar, chamar } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const executar = (rotina: string) => ({ acao: "executar_rotina", rotina });

Deno.test("manutencao: o expurgo do histórico de férias recusa até o administrador", async () => {
  const r = await chamar(handler, { papel: "admin", corpo: executar("purgar_ferias_reconciliacao_logs_antigos") });
  assertEquals([r.status, r.json.error.code, r.tabelas], [410, "DESATIVADA", []]);
});

Deno.test("manutencao: a limpeza técnica continua só para administrador", async () => {
  const corpo = executar("cleanup_ciencia_rate_limits");
  assertEquals((await chamar(handler, { papel: "rh", corpo })).status, 403);
  assertEquals((await chamar(handler, { papel: "admin", corpo })).status, 200);
});
