import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";
import { verifyCsrf } from "../_shared/csrf.ts";
import { captureException } from "../_shared/sentry.ts";
import { enforceOrigin, getCorsHeaders, handlePreflight } from "../_shared/contract.ts";
import { safeFetch } from "../_shared/safe-fetch.ts";
import {
  claimedScheduleOccurrence,
  nextScheduleOccurrence,
  summarizeScheduleResults,
  type ScheduleResult,
} from "./scheduleContract.ts";
import { drenarFilaNotificacoes } from "./filaNotificacoes.ts";
import { processarFolhaAutomatica } from "./folhaAutomatica.ts";
import { alertarColetoresParados } from "./coletoresParados.ts";
import {
  contarFalhasConsecutivas,
  decidirFalha,
  notificarAgendamentoDesativado,
} from "./tentativasEntrega.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rateLimit.ts";

serve(async (req: Request): Promise<Response> => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  const forbiddenOrigin = enforceOrigin(req);
  if (forbiddenOrigin) return forbiddenOrigin;
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ success: false, error: "Method not allowed" }),
      {
        status: 405,
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
      },
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

    // Auth: either a valid cron secret OR an admin JWT
    const authHeader = req.headers.get("Authorization") ?? "";
    const cronHeader = req.headers.get("X-Cron-Secret") ?? "";

    let authorized = false;

    // Path 1: Cron secret (for pg_cron / external scheduler)
    // Constant-time comparison: HMAC both values with a fixed key, compare HMACs
    if (cronSecret && cronHeader) {
      const enc = new TextEncoder();
      const fixedKey = await crypto.subtle.importKey(
        "raw",
        enc.encode("dp-cron-comparison-key"),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const sigHeader = new Uint8Array(
        await crypto.subtle.sign("HMAC", fixedKey, enc.encode(cronHeader)),
      );
      const sigSecret = new Uint8Array(
        await crypto.subtle.sign("HMAC", fixedKey, enc.encode(cronSecret)),
      );
      // XOR accumulation — always runs all 32 iterations regardless of content
      let diff = 0;
      for (let i = 0; i < sigHeader.length; i++) {
        diff |= sigHeader[i] ^ sigSecret[i];
      }
      if (diff === 0) {
        authorized = true;
      }
    }

    // Path 2: Admin JWT (for manual trigger via UI) — CSRF required
    if (!authorized && authHeader.startsWith("Bearer ")) {
      const csrf = await verifyCsrf(req.clone());
      if (!csrf.ok) return csrf.response!;

      const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${jwt}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: userData, error: userErr } = await userClient.auth
        .getUser();
      if (!userErr && userData?.user) {
        const admin = createClient(supabaseUrl, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const rl = await checkRateLimit(admin, {
          key: `agendamentos:${userData.user.id}`,
          limit: 5,
          windowSec: 60,
        });
        if (!rl.allowed) return rateLimitResponse(rl, req);

        const { data: isAdmin } = await admin.rpc("is_admin", {
          _user_id: userData.user.id,
        });
        if (isAdmin) {
          authorized = true;
        }
      }
    }

    if (!authorized) {
      return new Response(
        JSON.stringify({ success: false, error: "Não autorizado" }),
        {
          status: 401,
          headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
        },
      );
    }

    // O salto serviço-a-serviço usa um segredo exclusivo, diferente do segredo
    // que libera o cron. Sem ele não há como provar para enviar-relatorio que a
    // chamada veio deste processador; falhar aqui evita "processar" agendas que
    // jamais serão entregues.
    const reportSchedulerSecret = Deno.env.get("REPORT_SCHEDULER_SECRET") ?? "";
    if (!reportSchedulerSecret) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Configuração de entrega agendada indisponível",
        }),
        {
          status: 503,
          headers: {
            ...getCorsHeaders(req),
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        },
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const agora = new Date();
    const CONCURRENCY = 5;

    // Claim atômico: duas invocações de cron nunca recebem a mesma agenda.
    // O lease expira no banco após cinco minutos para recuperar workers que
    // morreram sem liberar a linha. Claim somente o que começa imediatamente;
    // uma fila local maior que o lease permitiria outro cron roubar as últimas
    // ocorrências antes do início do envio.
    const { data: agendamentos, error } = await supabase.rpc(
      "claim_due_report_schedules",
      { p_now: agora.toISOString(), p_limit: CONCURRENCY },
    );

    if (error) throw error;

    const lista = agendamentos ?? [];
    type ProcessResult = ScheduleResult & {
      id: unknown;
      nome?: unknown;
      resultado?: unknown;
      proximo_envio?: Date;
      erro?: string;
    };
    const resultados: ProcessResult[] = [];

    const processarUm = async (agendamento: Record<string, unknown>): Promise<ProcessResult> => {
      const claimToken = typeof agendamento.dispatch_claim_token === "string"
        ? agendamento.dispatch_claim_token
        : null;
      const releaseClaim = async (next: Date | null = null) => {
        if (!claimToken || typeof agendamento.id !== "string") return false;
        const { data, error: releaseError } = await supabase.rpc(
          "finish_report_schedule_claim",
          {
            p_schedule_id: agendamento.id,
            p_claim_token: claimToken,
            p_next: next?.toISOString() ?? null,
          },
        );
        if (releaseError) throw releaseError;
        return data === true;
      };
      try {
        if (!claimToken) throw new Error("Agendamento recebido sem lease válido");
        const occurrence = claimedScheduleOccurrence(
          agendamento as Parameters<typeof claimedScheduleOccurrence>[0],
          agora,
        );
        if (!occurrence) {
          const proximoEnvio = nextScheduleOccurrence(
            agendamento as Parameters<typeof nextScheduleOccurrence>[0],
            agora,
          );
          if (!await releaseClaim(proximoEnvio)) {
            throw new Error("Lease do agendamento expirou ao avançar ocorrência ignorada");
          }
          const skipMessage = agendamento.proximo_envio
            ? "Ocorrência expirada não enviada; cursor avançado"
            : "Agenda inicializada fora da janela; cursor avançado";
          const { error: skipLogError } = await supabase.from("log_envio_relatorios").insert({
            agendamento_id: agendamento.id,
            status: "pendente",
            mensagem: skipMessage,
          });
          if (skipLogError) {
            console.error(`Erro ao registrar ocorrência ignorada ${agendamento.id}:`, skipLogError.message);
          }
          return { id: agendamento.id, status: "skipped", proximo_envio: proximoEnvio };
        }
        const dispatchKey = `${String(agendamento.id)}:${occurrence.toISOString()}`;

        const response = await safeFetch(
          `${supabaseUrl}/functions/v1/enviar-relatorio`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${serviceKey}`,
              "X-Report-Dispatch-Secret": reportSchedulerSecret,
            },
            body: JSON.stringify({
              agendamentoId: agendamento.id,
              claimToken,
              tipoRelatorio: agendamento.tipo_relatorio,
              formato: agendamento.formato,
              emailDestinatario: agendamento.email_destinatario,
              parametros: agendamento.parametros,
              dispatchKey,
            }),
            timeoutMs: 30_000,
            tag: "dbbridge",
          },
        );

        if (!response.ok) {
          throw new Error(`Falha ao enviar relatório (${response.status})`);
        }
        const resultado = await response.json().catch(() => null) as { success?: unknown } | null;
        if (resultado?.success !== true) {
          throw new Error("A entrega do relatório não foi confirmada");
        }
        const proximoEnvio = nextScheduleOccurrence(agendamento as Parameters<typeof nextScheduleOccurrence>[0], agora);
        if (!await releaseClaim(proximoEnvio)) {
          throw new Error("Lease do agendamento expirou antes da confirmação");
        }

        return {
          id: agendamento.id,
          nome: agendamento.nome,
          status: "processado",
          resultado,
          proximo_envio: proximoEnvio,
        };
      } catch (agendamentoError) {
        const msg = agendamentoError instanceof Error
          ? agendamentoError.message
          : "Erro desconhecido";
        console.error(`Erro no agendamento ${agendamento.id}:`, msg);

        // Etapa 209: teto de tentativas e backoff crescente. Sem isto um
        // agendamento com e-mail errado era retentado a cada 5 minutos para
        // sempre e ninguém ficava sabendo que o relatório nunca chegava.
        const falhas = typeof agendamento.id === "string"
          ? await contarFalhasConsecutivas(supabase, agendamento.id)
          : 0;
        const decisao = decidirFalha(falhas, new Date(), msg);
        try {
          // No caso terminal não há próxima ocorrência (`null` mantém o cursor
          // no banco); o agendamento é desativado logo abaixo, então o claim
          // não volta a ser reivindicado.
          await releaseClaim(decisao.reagendarEm);
        } catch (releaseError) {
          console.error(`Erro ao liberar lease do agendamento ${agendamento.id}:`,
            releaseError instanceof Error ? releaseError.message : "erro desconhecido");
        }
        await supabase.from("log_envio_relatorios").insert({
          agendamento_id: agendamento.id,
          status: "erro",
          mensagem: decisao.mensagem,
        });

        if (decisao.terminal && typeof agendamento.id === "string") {
          const { error: desativarError } = await supabase
            .from("relatorios_agendados")
            .update({ ativo: false })
            .eq("id", agendamento.id);
          if (desativarError) {
            console.error(`Erro ao desativar o agendamento ${agendamento.id}:`, desativarError.message);
          } else {
            const avisados = await notificarAgendamentoDesativado(
              supabase,
              {
                empresaId: typeof agendamento.empresa_id === "string" ? agendamento.empresa_id : null,
                agendamentoId: agendamento.id,
                nome: typeof agendamento.nome === "string" ? agendamento.nome : "relatório agendado",
                emailDestinatario: typeof agendamento.email_destinatario === "string"
                  ? agendamento.email_destinatario
                  : "destinatário configurado",
              },
              msg,
            );
            if (avisados === 0) {
              console.error(`Agendamento ${agendamento.id} desativado sem notificação ao RH (sem admin/rh na empresa)`);
            }
          }
        }

        return {
          id: agendamento.id,
          nome: agendamento.nome,
          status: decisao.terminal ? "erro_permanente" : "erro",
          erro: decisao.mensagem,
        };
      }
    };

    for (let i = 0; i < lista.length; i += CONCURRENCY) {
      const batch = lista.slice(i, i + CONCURRENCY);
      const results = await Promise.all(batch.map(processarUm));
      resultados.push(...results);
    }

    // Dreno das filas de comunicação (e-mail/push). Best-effort: uma falha
    // aqui não invalida o processamento dos agendamentos de relatório.
    const filas = await drenarFilaNotificacoes(supabase).catch((e) => {
      console.error("[processar-agendamentos] dreno de fila_notificacoes falhou:", e);
      try {
        captureException(e, { fn: "processar-agendamentos:filas" });
      } catch { /* noop */ }
      return null;
    });

    // E-FLX-26b: a folha automatica configurada em Parametros de Folha. Best-effort
    // como o dreno das filas: uma falha aqui nao invalida os relatorios agendados.
    const folhaAutomatica = await processarFolhaAutomatica(supabase, agora).catch((e) => {
      console.error("[processar-agendamentos] folha automatica falhou:", e);
      try {
        captureException(e, { fn: "processar-agendamentos:folha-automatica" });
      } catch { /* noop */ }
      return null;
    });

    // Etapa 095: alerta de coletor de ponto parado. Best-effort como as
    // anteriores — a funcao no banco ja limita horario comercial e evita
    // duplicar o mesmo dispositivo no mesmo dia.
    const coletores = await alertarColetoresParados(supabase).catch((e) => {
      console.error("[processar-agendamentos] alerta de coletor parado falhou:", e);
      try {
        captureException(e, { fn: "processar-agendamentos:coletores-parados" });
      } catch { /* noop */ }
      return null;
    });

    const resumo = summarizeScheduleResults(resultados);
    return new Response(
      JSON.stringify({
        ...resumo,
        filas: filas ? { fila_notificacoes: filas } : { fila_notificacoes: "erro_no_dreno" },
        folha_automatica: folhaAutomatica ?? "erro",
        coletores_parados: coletores ?? "erro",
        resultados,
      }),
      {
        status: resumo.success ? 200 : 502,
        headers: {
          ...getCorsHeaders(req),
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error: unknown) {
    try {
      captureException(error, { fn: "processar-agendamentos" });
    } catch { /* noop */ }
    return new Response(
      JSON.stringify({ success: false, error: "Erro interno" }),
      {
        status: 500,
        headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
      },
    );
  }
});
