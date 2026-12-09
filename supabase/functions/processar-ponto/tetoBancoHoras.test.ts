// Teto `saldo_maximo_horas` no crédito do banco de horas (etapa 125 / RN-23).
// Testa o módulo puro `tetoBancoHoras.ts` — importar `index.ts` subiria o
// `serve()` do Deno e o runner da CI recusa abrir o listener.
// CLT art. 59 §2º e §3º: o que não foi compensado no prazo é hora extra.
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { dividirCreditoNoTeto, resolverExtraDoDia, somarMeses, type LancamentoBancoHoras } from "./tetoBancoHoras.ts";
import { escritasDoDia, minutosAoBanco } from "./banco-horas.ts";

const HOJE = "2026-12-10";

const credito = (data: string, horas: string): LancamentoBancoHoras => ({ tipo: "credito", horas, data });
const debito = (data: string, horas: string): LancamentoBancoHoras => ({ tipo: "debito", horas, data });

Deno.test("somarMeses respeita o último dia do mês", () => {
  assertEquals(somarMeses("2026-01-31", 1), "2026-02-28");
  assertEquals(somarMeses("2026-01-15", 6), "2026-07-15");
  assertEquals(somarMeses("2026-11-30", 3), "2027-02-28");
});

Deno.test("sem teto configurado, todo o extra vai para o banco", () => {
  const r = dividirCreditoNoTeto(300, 60, [], { prazo_meses: 6 }, HOJE);
  assertEquals(r.bancoTotalMin, 360);
  assertEquals(r.pago50Min, 0);
  assertEquals(r.pago100Min, 0);
  assertEquals(r.tetoMin, null);
});

Deno.test("teto 10h e nenhum saldo: 8h de extra cabem inteiras", () => {
  const r = dividirCreditoNoTeto(480, 0, [], { saldo_maximo_horas: 10 }, HOJE);
  assertEquals(r.tetoMin, 600);
  assertEquals(r.saldoVigenteMin, 0);
  assertEquals(r.bancoTotalMin, 480);
  assertEquals(r.pago50Min, 0);
});

Deno.test("teto 10h com 8h já acumuladas: só 2h entram, 4h são pagas", () => {
  const r = dividirCreditoNoTeto(360, 0, [credito("2026-12-09", "08:00:00")], { saldo_maximo_horas: 10 }, HOJE, "2026-12-10");
  assertEquals(r.saldoVigenteMin, 480);
  assertEquals(r.bancoTotalMin, 120);
  assertEquals(r.pago50Min, 240);
});

Deno.test("saldo já acima do teto: nada entra no banco e tudo é pago", () => {
  const r = dividirCreditoNoTeto(0, 120, [credito("2026-12-01", "12:00:00")], { saldo_maximo_horas: 10 }, HOJE);
  assertEquals(r.bancoTotalMin, 0);
  assertEquals(r.pago100Min, 120);
});

Deno.test("crédito vencido pelo prazo_meses não ocupa o teto", () => {
  const vencido = credito("2025-01-10", "12:00:00");
  const r = dividirCreditoNoTeto(480, 0, [vencido], { prazo_meses: 6, saldo_maximo_horas: 10 }, HOJE);
  assertEquals(r.saldoVigenteMin, 0);
  assertEquals(r.bancoTotalMin, 480);
});

Deno.test("débito consome o crédito MAIS ANTIGO (FIFO)", () => {
  const r = dividirCreditoNoTeto(60, 0, [credito("2026-11-01", "08:00:00"), credito("2026-12-01", "08:00:00"), debito("2026-12-05", "08:00:00")], { saldo_maximo_horas: 20 }, HOJE);
  assertEquals(r.saldoVigenteMin, 480);
});

Deno.test("o crédito do dia recalculado é ignorado (reprocesso idempotente)", () => {
  const historico = [credito("2026-12-10", "08:00:00")];
  const r = dividirCreditoNoTeto(360, 0, historico, { saldo_maximo_horas: 10 }, HOJE, "2026-12-10");
  assertEquals(r.saldoVigenteMin, 0);
  assertEquals(r.bancoTotalMin, 360);
});

Deno.test("corte do teto preserva a proporção entre 50% e 100%", () => {
  const r = dividirCreditoNoTeto(240, 120, [], { saldo_maximo_horas: 3 }, HOJE);
  assertEquals(r.banco50Min, 120);
  assertEquals(r.banco100Min, 60);
  assertEquals(r.pago50Min, 120);
  assertEquals(r.pago100Min, 60);
  assertEquals(r.bancoTotalMin + r.pago50Min + r.pago100Min, 360);
});

// Prova de que o teto da etapa 125 não muda nada sem `banco_horas_config`:
// `index.ts` calcula `bancoAtivo = !!(bhCfg && bhCfg.acordo_tipo && ...)`, então
// sem a linha de config o acordo está desligado e o teto nem é consultado.
Deno.test("sem banco_horas_config (acordo desligado): nada entra no banco e todo o extra segue a pagar", () => {
  // Histórico enorme e config com teto de 1h: se o teto fosse consultado, mudaria o resultado.
  const historico = [credito("2026-12-09", "100:00:00")];
  const d = resolverExtraDoDia(false, 300, 60, historico, { saldo_maximo_horas: 1, prazo_meses: 1 }, HOJE, "2026-12-10");
  assertEquals(d, { banco50Min: 300, banco100Min: 60, pago50Min: 300, pago100Min: 60 });
  // E o que index.ts grava: nenhuma escrita em banco_horas e he_banco_horas = 0.
  const escritas = escritasDoDia(d.banco50Min, d.banco100Min, false, []);
  assertEquals(escritas, []);
  assertEquals(minutosAoBanco(escritas), 0);
});

Deno.test("acordo ativo sem saldo_maximo_horas: comportamento da etapa 124 (todo o extra vai ao banco)", () => {
  const historico = [credito("2026-12-09", "100:00:00")];
  for (const cfg of [{}, { saldo_maximo_horas: null }, { saldo_maximo_horas: 0 }]) {
    const d = resolverExtraDoDia(true, 300, 60, historico, cfg, HOJE, "2026-12-10");
    assertEquals(d, { banco50Min: 300, banco100Min: 60, pago50Min: 0, pago100Min: 0 });
    assertEquals(minutosAoBanco(escritasDoDia(d.banco50Min, d.banco100Min, true, [])), 360);
  }
});
