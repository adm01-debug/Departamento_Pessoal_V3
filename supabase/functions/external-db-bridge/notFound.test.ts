// Item edge-funct-0468: .single() em select vazio.
// Roda com: deno test notFound.test.ts
import { assert, assertEquals, assertFalse } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isNotFoundError, NOT_FOUND_CODE } from "./validation.ts";

Deno.test("isNotFoundError reconhece PGRST116 (single com 0 linhas)", () => {
  assert(isNotFoundError({ code: "PGRST116" }));
  assertEquals(NOT_FOUND_CODE, "PGRST116");
});

Deno.test("isNotFoundError ignora erro de banco real", () => {
  assertFalse(isNotFoundError({ code: "42P01" }));   // tabela inexistente
  assertFalse(isNotFoundError({ code: "42501" }));   // permissão
  assertFalse(isNotFoundError({ code: undefined }));
  assertFalse(isNotFoundError(null));
  assertFalse(isNotFoundError(undefined));
});
