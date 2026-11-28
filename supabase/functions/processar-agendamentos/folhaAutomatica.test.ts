import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  competenciaDe,
  dataPagamentoDa,
  diaDoMes,
  lerParametrosFolha,
  normalizarDia,
  PARAMETROS_PADRAO,
  processarFolhaAutomatica,
} from "./folhaAutomatica.ts";

Deno.test("dia fora de 1..28 cai no padrao da tela", () => {
  assertEquals(normalizarDia("10", 25), 10);
  assertEquals(normalizarDia("0", 25), 25);
  assertEquals(normalizarDia("31", 25), 25);
  assertEquals(normalizarDia("abc", 25), 25);
  assertEquals(normalizarDia(null, 5), 5);
});

Deno.test("sem parametros gravados a folha usa os mesmos defaults da tela", () => {
  assertEquals(lerParametrosFolha([]), PARAMETROS_PADRAO);
});

Deno.test("calculo_automatico so desliga com o valor explicito false", () => {
  const com = (valor: string | null) =>
    lerParametrosFolha([{ nome: "folha.calculo_automatico", valor }]).calculoAutomatico;
  assertEquals(com("false"), false);
  assertEquals(com("FALSE"), false);
  assertEquals(com("true"), true);
  assertEquals(com(null), true);
});

Deno.test("competencia e dia saem no fuso de Brasilia, nao em UTC", () => {
  // 2026-12-01T01:30Z = 2026-11-30 22:30 em Brasilia
  const instante = new Date("2026-12-01T01:30:00Z");
  assertEquals(competenciaDe(instante), "2026-11");
  assertEquals(diaDoMes(instante), 30);
});

Deno.test("data de pagamento cai no mes seguinte a competencia", () => {
  assertEquals(dataPagamentoDa("2026-11", 5), "2026-12-05");
  assertEquals(dataPagamentoDa("2026-12", 5), "2027-01-05");
  // dia 28 e o teto do formulario; fevereiro nao tem 30
  assertEquals(dataPagamentoDa("2026-01", 28), "2026-02-28");
});

/** Dublê do client Supabase: registra inserts/updates e responde por tabela. */
function clienteFake(opcoes: {
  empresas: Record<string, unknown>[];
  existente?: Record<string, unknown> | null;
}) {
  const inserts: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  const from = (tabela: string) => {
    const q: Record<string, unknown> = {};
    const encadear = () => q;
    Object.assign(q, {
      select: encadear,
      eq: encadear,
      maybeSingle: async () =>
        tabela === "folhas_pagamento"
          ? { data: opcoes.existente ?? null, error: null }
          : { data: null, error: null },
      insert: (payload: Record<string, unknown>) => {
        inserts.push(payload);
        return { select: () => ({ single: async () => ({ data: { id: "nova-folha" }, error: null }) }) };
      },
      update: (payload: Record<string, unknown>) => {
        updates.push(payload);
        return { eq: () => ({ eq: async () => ({ error: null }) }) };
      },
    });
    return q;
  };
  return {
    supabase: {
      rpc: async () => ({ data: opcoes.empresas, error: null }),
      from,
    },
    inserts,
    updates,
  };
}

const empresaBase = {
  empresa_id: "11111111-1111-1111-1111-111111111111",
  empresa_nome: "ACME",
  dia_fechamento: "10",
  dia_pagamento: "5",
  calculo_automatico: "true",
};

Deno.test("no dia do fechamento com calculo ligado a folha do mes e criada e marcada", async () => {
  const fake = clienteFake({ empresas: [empresaBase], existente: null });
  // 2026-11-10 12:00 em Brasilia
  const resultado = await processarFolhaAutomatica(fake.supabase, new Date("2026-11-10T15:00:00Z"));

  assertEquals(resultado.length, 1);
  assertEquals(resultado[0].criada, true);
  assertEquals(resultado[0].marcada_para_calculo, true);
  assertEquals(resultado[0].data_pagamento, "2026-12-05");
  assertEquals(fake.inserts.length, 1);
  assertEquals(fake.inserts[0].competencia, "2026-11");
  assertEquals(fake.inserts[0].status, "aberta");
  assertEquals(fake.updates.length, 1);
  assertEquals(
    (fake.updates[0].alerta_calculo as { origem: string }).origem,
    "calculo_automatico",
  );
});

Deno.test("antes do dia configurado nada e criado", async () => {
  const fake = clienteFake({ empresas: [empresaBase], existente: null });
  const resultado = await processarFolhaAutomatica(fake.supabase, new Date("2026-11-05T15:00:00Z"));

  assertEquals(resultado[0].criada, false);
  assertEquals(resultado[0].motivo, "aguardando_dia_10");
  assertEquals(fake.inserts.length, 0);
});

Deno.test("com calculo automatico desligado a folha nao e tocada", async () => {
  const fake = clienteFake({
    empresas: [{ ...empresaBase, calculo_automatico: "false" }],
    existente: null,
  });
  const resultado = await processarFolhaAutomatica(fake.supabase, new Date("2026-11-20T15:00:00Z"));

  assertEquals(resultado[0].motivo, "calculo_automatico_desligado");
  assertEquals(fake.inserts.length, 0);
  assertEquals(fake.updates.length, 0);
});

Deno.test("folha ja calculada nao e reaberta nem recalculada", async () => {
  const fake = clienteFake({
    empresas: [empresaBase],
    existente: { id: "f1", status: "calculada", alerta_calculo: null },
  });
  const resultado = await processarFolhaAutomatica(fake.supabase, new Date("2026-11-20T15:00:00Z"));

  assertEquals(resultado[0].motivo, "status_calculada");
  assertEquals(resultado[0].criada, false);
  assertEquals(fake.updates.length, 0);
});

Deno.test("rodar duas vezes no mesmo dia nao repete o alerta", async () => {
  const fake = clienteFake({
    empresas: [empresaBase],
    existente: { id: "f1", status: "aberta", alerta_calculo: { origem: "calculo_automatico" } },
  });
  const resultado = await processarFolhaAutomatica(fake.supabase, new Date("2026-11-20T15:00:00Z"));

  assertEquals(resultado[0].marcada_para_calculo, false);
  assertEquals(fake.updates.length, 0);
  assertEquals(fake.inserts.length, 0);
});

