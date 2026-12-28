// Nenhuma chamada apaga: 410 para qualquer pessoa, e nenhum caminho até o banco.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

Deno.test("limpeza: sem sessão, com sessão e com GET respondem 410", async () => {
  const chamadas: RequestInit[] = [
    { method: "POST" },
    { method: "POST", headers: { Authorization: "Bearer qualquer" }, body: "{}" },
    { method: "GET" },
  ];
  for (const init of chamadas) {
    const res = handler(new Request("http://localhost/limpeza", init));
    assertEquals(res.status, 410);
    assertEquals((await res.json()).error.code, "DESATIVADA");
  }
});

Deno.test("limpeza: a função publicada não abre conexão nem importa a rotina antiga", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(/createClient|\.delete\(|\.rpc\(|from ['"]\.\/rotina-desligada/.test(fonte), false);
});
