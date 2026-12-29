import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { contamNoDia } from "./batidaQueConta.ts";

Deno.test("batida corrigida não conta; sem a coluna no banco, todas contam", () => {
  const nova = { hora: "08:00", desconsiderada_em: null }, antiga = { hora: "08:40", desconsiderada_em: "2026-12-27T10:00:00Z" };
  assertEquals(contamNoDia([antiga, nova]), [nova]);
  assertEquals(contamNoDia([{ hora: "08:40" }]), [{ hora: "08:40" }]);
  assertEquals(contamNoDia(null), []);
});
