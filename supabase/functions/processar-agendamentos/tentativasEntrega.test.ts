import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.112.4";
import {
  BACKOFF_BASE_MS,
  BACKOFF_TETO_MS,
  MAX_FALHAS_CONSECUTIVAS,
  backoffMs,
  contarFalhasConsecutivas,
  decidirFalha,
  notificarAgendamentoDesativado,
} from "./tentativasEntrega.ts";

const AGORA = new Date("2026-12-12T12:00:00.000Z");

Deno.test("backoff dobra a cada falha e para no teto de 80 minutos", () => {
  assertEquals(backoffMs(1), 5 * 60_000);
  assertEquals(backoffMs(2), 10 * 60_000);
  assertEquals(backoffMs(3), 20 * 60_000);
  assertEquals(backoffMs(4), 40 * 60_000);
  assertEquals(backoffMs(5), 80 * 60_000);
  assertEquals(backoffMs(99), BACKOFF_TETO_MS);
  assertEquals(backoffMs(0), BACKOFF_BASE_MS);
});

Deno.test("a quinta falha consecutiva e terminal e nao reagenda", () => {
  const d = decidirFalha(MAX_FALHAS_CONSECUTIVAS - 1, AGORA, "e-mail invalido");
  assertEquals(d.terminal, true);
  assertEquals(d.reagendarEm, null);
  assertEquals(d.mensagem.includes("desativado"), true);
  assertEquals(d.mensagem.includes("e-mail invalido"), true);
});

Deno.test("falhas antes do teto reagendam com backoff e informam a tentativa", () => {
  const primeira = decidirFalha(0, AGORA, "timeout");
  assertEquals(primeira.terminal, false);
  assertEquals(primeira.reagendarEm?.toISOString(), "2026-12-12T12:05:00.000Z");
  assertEquals(primeira.mensagem, "timeout");

  const terceira = decidirFalha(2, AGORA, "timeout");
  assertEquals(terceira.terminal, false);
  assertEquals(terceira.reagendarEm?.toISOString(), "2026-12-12T12:20:00.000Z");
  assertEquals(terceira.mensagem.includes("tentativa 3 de 5"), true);
});

Deno.test("contador invalido nao desativa por engano", () => {
  const d = decidirFalha(Number.NaN, AGORA, "x");
  assertEquals(d.terminal, false);
  assertEquals(d.reagendarEm?.toISOString(), "2026-12-12T12:05:00.000Z");
});

type Linha = { status: string };

function clienteLog(linhas: Linha[] | null, erro: { message: string } | null = null): SupabaseClient {
  // deno-lint-ignore no-explicit-any
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => Promise.resolve({ data: linhas, error: erro }),
          }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

Deno.test("conta falhas ate o ultimo sucesso, sem atravessar para o ciclo anterior", async () => {
  const linhas = [
    { status: "erro" },
    { status: "erro" },
    { status: "pendente" },
    { status: "sucesso" },
    { status: "erro" },
    { status: "erro" },
    { status: "erro" },
  ];
  assertEquals(await contarFalhasConsecutivas(clienteLog(linhas), "id"), 2);
});

Deno.test("sem nenhum sucesso no historico todas as falhas contam", async () => {
  assertEquals(
    await contarFalhasConsecutivas(clienteLog([{ status: "erro" }, { status: "erro" }]), "id"),
    2,
  );
});

Deno.test("erro de leitura devolve zero para nao desativar agendamento do cliente", async () => {
  assertEquals(
    await contarFalhasConsecutivas(clienteLog(null, { message: "boom" }), "id"),
    0,
  );
});

Deno.test("notificacao sem empresa nao tenta nada e devolve zero", async () => {
  let chamou = false;
  const cliente = {
    from: () => {
      chamou = true;
      return {};
    },
  } as unknown as SupabaseClient;
  const n = await notificarAgendamentoDesativado(
    cliente,
    { empresaId: null, agendamentoId: "a", nome: "R", emailDestinatario: "x@y" },
    "erro",
  );
  assertEquals(n, 0);
  assertEquals(chamou, false);
});

Deno.test("notificacao nunca lanca, mesmo com cliente quebrado", async () => {
  const cliente = {
    from: () => {
      throw new Error("sem rede");
    },
  } as unknown as SupabaseClient;
  const n = await notificarAgendamentoDesativado(
    cliente,
    { empresaId: "e", agendamentoId: "a", nome: "R", emailDestinatario: "x@y" },
    "erro",
  );
  assertEquals(n, 0);
});
