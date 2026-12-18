import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { campoLivre, dvMod10, dvMod11, gerarArrecadacao } from "./arrecadacao.ts";

Deno.test("dvMod11 — casos classicos FEBRABAN", () => {
  // 0000000000 -> resto 0 -> DV 0
  assertEquals(dvMod11("0000000000"), "0");
  // 123456789 (pesos 2..9, da direita p/ a esquerda):
  // 9*2+8*3+7*4+6*5+5*6+4*7+3*8+2*9+1*2 = 18+24+28+30+30+28+24+18+2 = 202
  // 202 % 11 = 4  ->  DV = 11 - 4 = 7
  assertEquals(dvMod11("123456789"), "7");
  // 1234567890: +0*2 = 202... somando o 0 e reescalonando pesos -> 231, resto 0 -> DV 0
  assertEquals(dvMod11("1234567890"), "0");
});

Deno.test("dvMod10 — casos classicos FEBRABAN", () => {
  // 1212121212: 2*2+1*1+2*2+1*1+2*2+1*1+2*2+1*1+2*2+1*1 = 4+1+4+1+4+1+4+1+4+1 = 25
  // 25 % 10 = 5  ->  DV = 10 - 5 = 5
  assertEquals(dvMod10("1212121212"), "5");
  assertEquals(dvMod10("0000000000"), "0");
  // 9 em todo digito: cada 9*2=18 -> 18-9=9; soma 90 -> DV 0
  assertEquals(dvMod10("9999999999"), "0");
});

Deno.test("campoLivre — 25 digitos e estavel para a mesma entrada", () => {
  const seed = { empresaId: "emp-1", competencia: "2026-11", tipo: "GPS", protocolo: "LOCAL-GUIA-GPS-1-abcdef12" };
  const a = campoLivre(seed);
  assertEquals(a.length, 25);
  assertEquals(/^\d{25}$/.test(a), true);
  assertEquals(campoLivre(seed), a);
  assertNotEquals(campoLivre({ ...seed, tipo: "DARF" }), a);
});

Deno.test("gerarArrecadacao — 44/48 digitos, DVs consistentes e identidade por tipo", () => {
  const base = {
    empresaId: "11111111-2222-3333-4444-555555555555",
    competencia: "2026-11",
    tipo: "GPS",
    valorTotal: 1234.56,
    protocolo: "LOCAL-GUIA-GPS-1-abcdef12",
  };
  const r = gerarArrecadacao(base)!;
  assertEquals(r.codigoBarras.length, 44);
  assertEquals(r.linhaDigitavel.length, 48);
  // produto/segmento/valor real
  assertEquals(r.codigoBarras.slice(0, 3), "826");
  // valor em centavos nas posicoes 5..15
  assertEquals(r.codigoBarras.slice(4, 15), "0000123456".padStart(11, "0"));
  // DV geral confere
  const semDv = r.codigoBarras.slice(0, 3) + r.codigoBarras.slice(4);
  assertEquals(dvMod11(semDv), r.codigoBarras[3]);
  // os 4 DVs internos da linha digitavel conferem
  assertEquals(r.linhaDigitavel.slice(11, 12), dvMod10(r.codigoBarras.slice(0, 11)));
  assertEquals(r.linhaDigitavel.slice(23, 24), dvMod10(r.codigoBarras.slice(11, 22)));
  assertEquals(r.linhaDigitavel.slice(35, 36), dvMod10(r.codigoBarras.slice(22, 33)));
  assertEquals(r.linhaDigitavel.slice(36, 37), dvMod11(r.codigoBarras.slice(33, 44)));
  // tipos diferentes geram codigos diferentes; mesma guia gera o mesmo
  assertNotEquals(gerarArrecadacao({ ...base, tipo: "DARF" })!.codigoBarras, r.codigoBarras);
  assertEquals(gerarArrecadacao({ ...base })!.codigoBarras, r.codigoBarras);
});

Deno.test("gerarArrecadacao — recusa valor zero/negativo e acima do limite", () => {
  const base = { empresaId: "e", competencia: "2026-11", tipo: "GPS", protocolo: "p" };
  assertEquals(gerarArrecadacao({ ...base, valorTotal: 0 }), null);
  assertEquals(gerarArrecadacao({ ...base, valorTotal: -1 }), null);
  assertEquals(gerarArrecadacao({ ...base, valorTotal: 10 ** 11 / 100 }), null);
});
