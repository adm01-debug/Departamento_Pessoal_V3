import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.112.4";
import { verifyCsrf } from "../_shared/csrf.ts";
import { captureException } from "../_shared/sentry.ts";
import { enforceOrigin, getCorsHeaders, handlePreflight } from "../_shared/contract.ts";
import { drenarFilaNotificacoes } from "./filaNotificacoes.ts";
import { processarFolhaAutomatica } from "./folhaAutomatica.ts";
import { alertarColetoresParados } from "./coletoresParados.ts";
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

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const agora = new Date();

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

    // A entrega de relatorio por e-mail foi desligada (nada sai do sistema):
    // processar-agendamentos continua como o unico dreno das rotinas internas.
    const resumo = { success: true, processados: 0, com_erro: 0 };
    return new Response(
      JSON.stringify({
        ...resumo,
        filas: filas ? { fila_notificacoes: filas } : { fila_notificacoes: "erro_no_dreno" },
        folha_automatica: folhaAutomatica ?? "erro",
        coletores_parados: coletores ?? "erro",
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
