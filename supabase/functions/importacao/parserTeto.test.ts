// Item edge-funct-0108: o parser processava o CSV inteiro (até 5MB) e só
// depois comparava com MAX_ROWS (5000). Agora aborta assim que passa do teto.
// Roda com: deno test parserTeto.test.ts
import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseCSVStrict } from "./index.ts";

const csv = (linhas: number) =>
  "nome,cpf\n" +
  Array.from({ length: linhas }, (_, i) => `Pessoa ${i},${String(i).padStart(11, "0")}`).join("\n");

Deno.test("aborta ao passar de 5000 linhas (teto padrão)", () => {
  assertThrows(() => parseCSVStrict(csv(5001)), Error, "excede 5000 linhas");
});

Deno.test("aceita exatamente 5000 linhas", () => {
  assertEquals(parseCSVStrict(csv(5000)).length, 5000);
});

Deno.test("CSV dentro do teto continua sendo parseado normalmente", () => {
  const out = parseCSVStrict(csv(3));
  assertEquals(out.length, 3);
  assertEquals(out[0].nome, "Pessoa 0");
});

Deno.test("aspas e vírgulas em campo continuam respeitadas", () => {
  const out = parseCSVStrict('nome,obs\n"Silva, Ana","diz ""oi"""');
  assertEquals(out[0].nome, "Silva, Ana");
  assertEquals(out[0].obs, 'diz "oi"');
});
