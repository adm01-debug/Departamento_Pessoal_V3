import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

Deno.test("warmup: responde 410 a qualquer chamada", async () => {
  for (const method of ["GET", "POST"]) {
    const res = handler(new Request("http://localhost/warmup", { method }));
    assertEquals([res.status, (await res.json()).error.code], [410, "DESATIVADA"]);
  }
});
