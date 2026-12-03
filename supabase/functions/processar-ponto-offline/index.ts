import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { integrityHash, sha256Hex } from "../_shared/integrityHash.ts";
import { verifyCsrf } from "../_shared/csrf.ts";
import { captureException } from "../_shared/sentry.ts";
import { corsHeaders, parseJsonBody } from "../_shared/contract.ts";
import {
  atrasoEmHoras,
  JANELA_RETROATIVA_HORAS,
  LIMITE_ABSOLUTO_DIAS,
  partirTimestamp,
  precisaConferencia,
  TOLERANCIA_FUTURO_MIN,
} from "./janelaRetroativa.ts";

async function computeExpectedHash(payload: {
  colaborador_id: string;
  empresa_id: string;
  timestamp: string;
  tipo: string;
  dispositivoId: string;
}): Promise<string> {
  const secret = Deno.env.get("PONTO_HASH_SECRET") ?? "";
  const canonical =
    `${payload.empresa_id}|${payload.colaborador_id}|${payload.timestamp}|${payload.tipo}|${payload.dispositivoId}`;
  if (!secret) return sha256Hex(canonical);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(canonical),
  );
  return Array.from(new Uint8Array(sig)).map((b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 405,
    });
  }

  try {
    // Etapa 306: rota de serviço (coletor de ponto, sem navegador e sem
    // cookie) entra por segredo dedicado; o ramo de navegador mantém CSRF.
    const serviceCall = hasValidServiceSecret(
      req.headers.get('x-point-service-secret') ?? '',
      Deno.env.get('POINT_COLLECTOR_SECRET') ?? '',
    );
    if (!serviceCall) {
      const csrf = await verifyCsrf(req.clone());
      if (!csrf.ok) return csrf.response!;
    }

    // JWT auth obrigatória
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({
          error: "Autenticação obrigatória",
          code: "UNAUTHORIZED",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 401,
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(
        JSON.stringify({ error: "Sessão inválida", code: "UNAUTHORIZED" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 401,
        },
      );
    }
    const userId = userData.user.id;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const rawBody = _pb as any;

    const { registros } = rawBody ?? {};
    if (!registros || !Array.isArray(registros) || registros.length === 0) {
      return new Response(
        JSON.stringify({
          error: "Nenhum registro fornecido",
          code: "VALIDATION_ERROR",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 422,
        },
      );
    }

    // Cap batch size to prevent abuse
    if (registros.length > 100) {
      return new Response(
        JSON.stringify({
          error: "Máximo 100 registros por lote",
          code: "PAYLOAD_TOO_LARGE",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 413,
        },
      );
    }

    const { checkRateLimit, rateLimitResponse } = await import(
      "../_shared/rateLimit.ts"
    );
    const rl = await checkRateLimit(supabase, {
      key: `ponto-offline:${userId}`,
      limit: 30,
      windowSec: 60,
    });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Achado N7 da auditoria: o INSERT abaixo omitia `ordem` (NOT NULL, sem
    // default, parte de UNIQUE(colaborador_id, data, ordem)) — toda batida
    // offline falhava a constraint e ficava presa na fila para sempre.
    // `empresa_id` também nunca era gravado; embora a coluna seja nullable,
    // uma linha com empresa_id NULL fica invisível às policies de RLS.
    const colaboradorIds: string[] = [
      ...new Set(
        registros.map((r: any) => r?.colaborador_id).filter((
          v: unknown,
        ): v is string => typeof v === "string" && v.length > 0),
      ),
    ];
    const datasEnvolvidas: string[] = [
      ...new Set(
        registros
          .map((
            r: any,
          ) => (typeof r?.timestamp === "string"
            ? r.timestamp.split("T")[0]
            : null)
          )
          .filter((v: unknown): v is string =>
            typeof v === "string" && v.length > 0
          ),
      ),
    ];

    const empresaPorColaborador = new Map<string, string | null>();
    if (colaboradorIds.length > 0) {
      const { data: colabs } = await supabase
        .from("colaboradores")
        .select("id, empresa_id")
        .in("id", colaboradorIds);
      for (const c of colabs ?? []) {
        empresaPorColaborador.set(
          c.id as string,
          (c as any).empresa_id ?? null,
        );
      }
    }

    // O tenant confiável é derivado do colaborador no servidor. O valor do
    // cliente é obrigatório apenas como vínculo de integridade e deve casar.
    const derivedEmpresaIds = [
      ...new Set([...empresaPorColaborador.values()].filter(
        (v): v is string => typeof v === "string" && v.length > 0,
      )),
    ];
    const { data: memberships } = derivedEmpresaIds.length > 0
      ? await supabase
        .from("user_empresas")
        .select("empresa_id")
        .eq("user_id", userId)
        .in("empresa_id", derivedEmpresaIds)
      : { data: [] };
    const allowedEmpresas = new Set(
      (memberships ?? []).map((m: any) => String(m.empresa_id)),
    );
    const { data: isGlobalAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });

    for (const reg of registros) {
      const derivedEmpresa = empresaPorColaborador.get(reg?.colaborador_id);
      if (!derivedEmpresa || reg?.empresa_id !== derivedEmpresa) {
        return new Response(
          JSON.stringify({
            error: "Tenant do registro divergente",
            code: "TENANT_MISMATCH",
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 403,
          },
        );
      }
      if (!allowedEmpresas.has(derivedEmpresa) && !isGlobalAdmin) {
        return new Response(
          JSON.stringify({
            error: "Sem acesso a esta empresa",
            code: "FORBIDDEN",
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 403,
          },
        );
      }
    }

    // Semente do contador de ordem = MAX(ordem) já existente por (colaborador_id, data)
    const ordemAtual = new Map<string, number>();
    if (colaboradorIds.length > 0 && datasEnvolvidas.length > 0) {
      const { data: existentes } = await supabase
        .from("batidas_ponto")
        .select("colaborador_id, data, ordem")
        .in("colaborador_id", colaboradorIds)
        .in("data", datasEnvolvidas);
      for (const b of existentes ?? []) {
        const key = `${b.colaborador_id}|${b.data}`;
        const atual = ordemAtual.get(key) ?? 0;
        if ((b.ordem as number) > atual) ordemAtual.set(key, b.ordem as number);
      }
    }

    // Enforcement de assinatura só é obrigatório quando o segredo está configurado
    const enforceHash = !!Deno.env.get("PONTO_HASH_SECRET");

    const results: {
      success_count: number;
      error_count: number;
      rejected_invalid_hash: number;
      details: Array<{ id?: string; error: string; code?: string }>;
      rejected_usa_relogio: Array<
        { id?: string; error: string; code: string; status: number }
      >;
      rejected_fora_da_janela: Array<
        { id?: string; error: string; code: string; atraso_horas?: number }
      >;
      marcadas_para_conferencia: Array<{ id?: string; atraso_horas: number }>;
      batch_integrity_hash?: string;
    } = {
      success_count: 0,
      error_count: 0,
      rejected_invalid_hash: 0,
      details: [],
      rejected_usa_relogio: [],
      rejected_fora_da_janela: [],
      marcadas_para_conferencia: [],
    };

    const processedIds: string[] = [];
    const agoraMs = Date.now();

    for (const reg of registros) {
      try {
        if (
          !reg?.empresa_id || !reg?.colaborador_id || !reg?.timestamp ||
          !reg?.tipo || !reg?.dispositivoId
        ) {
          throw new Error(
            "Campos obrigatórios ausentes (empresa_id, colaborador_id, timestamp, tipo, dispositivoId)",
          );
        }

        // Janela de retroatividade (relógio do servidor). Recusas aqui são
        // definitivas e por isso ficam FORA de `details`: o cliente reenfileira
        // tudo o que volta em `details`, e uma recusa definitiva nunca passaria.
        const partes = partirTimestamp(String(reg.timestamp));
        const atrasoHoras = Number.isFinite(Date.parse(reg.timestamp))
          ? atrasoEmHoras(reg.timestamp, agoraMs)
          : NaN;
        if (!partes || !Number.isFinite(atrasoHoras)) {
          results.rejected_fora_da_janela.push({
            id: reg.id,
            error: "Data e hora da batida em formato inválido",
            code: "TIMESTAMP_INVALIDO",
          });
          results.error_count++;
          continue;
        }
        if (atrasoHoras < -TOLERANCIA_FUTURO_MIN / 60) {
          results.rejected_fora_da_janela.push({
            id: reg.id,
            error:
              "O relógio do aparelho está adiantado — ajuste a data e a hora e registre novamente.",
            code: "TIMESTAMP_FUTURO",
            atraso_horas: Math.round(atrasoHoras * 10) / 10,
          });
          results.error_count++;
          continue;
        }
        if (atrasoHoras > LIMITE_ABSOLUTO_DIAS * 24) {
          results.rejected_fora_da_janela.push({
            id: reg.id,
            error: `Batida de ${
              Math.round(atrasoHoras / 24)
            } dia(s) atrás fora do limite de ${LIMITE_ABSOLUTO_DIAS} dias.`,
            code: "TIMESTAMP_FORA_DA_JANELA",
            atraso_horas: Math.round(atrasoHoras * 10) / 10,
          });
          results.error_count++;
          continue;
        }
        // Faixa intermediária: grava, mas marcada para o RH conferir.
        const marcarAnomalia = precisaConferencia(atrasoHoras);
        const justificativaAnomalia = marcarAnomalia
          ? `Batida offline retroativa (${
            Math.round(atrasoHoras)
          }h) sincronizada em ${new Date(agoraMs).toISOString()}`
          : null;

        const expected = await computeExpectedHash({
          colaborador_id: reg.colaborador_id,
          empresa_id: reg.empresa_id,
          timestamp: reg.timestamp,
          tipo: reg.tipo,
          dispositivoId: reg.dispositivoId,
        });

        if (enforceHash) {
          if (!reg.hash || !safeEqual(String(reg.hash), expected)) {
            results.rejected_invalid_hash++;
            results.error_count++;
            results.details.push({
              id: reg.id,
              error: "Assinatura de integridade inválida",
              code: "INVALID_SIGNATURE",
            });
            continue;
          }
        }

        const timestampDate = partes.data;
        const timestampTime = partes.hora;
        const tipoMapped =
          reg.tipo === "entrada" || reg.tipo === "retorno_almoco"
            ? "entrada"
            : "saida";

        // Deduplicação
        const { data: duplicate } = await supabase
          .from("batidas_ponto")
          .select("id")
          .eq("colaborador_id", reg.colaborador_id)
          .eq("data", timestampDate)
          .eq("hora", timestampTime)
          .eq("tipo", tipoMapped)
          .maybeSingle();

        if (duplicate) {
          results.success_count++;
          processedIds.push(String(duplicate.id));
          continue;
        }

        // Tenant (empresa_id) + próxima ordem sequencial (N7 fix)
        const empresaId = empresaPorColaborador.get(reg.colaborador_id);
        if (!empresaId) {
          throw new Error(
            "Colaborador sem empresa associada — batida rejeitada",
          );
        }
        const ordemKey = `${reg.colaborador_id}|${timestampDate}`;
        const proximaOrdem = (ordemAtual.get(ordemKey) ?? 0) + 1;
        ordemAtual.set(ordemKey, proximaOrdem);

        // Upload seguro de foto (opcional)
        let finalFotoUrl: string | null = null;
        if (reg.foto_base64 && reg.colaborador_id) {
          const fileName =
            `${empresaId}/${reg.colaborador_id}/offline-${Date.now()}.jpg`;
          const parts = String(reg.foto_base64).split(",");
          const b64 = parts.length > 1 ? parts[1] : parts[0];
          try {
            const binary = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
            const { error: storageError } = await supabase.storage
              .from("ponto-biometria")
              .upload(fileName, binary, { contentType: "image/jpeg" });
            if (!storageError) finalFotoUrl = fileName;
          } catch {
            // foto inválida não bloqueia a batida
          }
        }

        const { data: inserted, error } = await supabase
          .from("batidas_ponto")
          .insert({
            colaborador_id: reg.colaborador_id,
            empresa_id: empresaId,
            tipo: tipoMapped,
            data: timestampDate,
            hora: timestampTime,
            ordem: proximaOrdem,
            latitude: reg.latitude,
            longitude: reg.longitude,
            precisao_metros: reg.precisao,
            dispositivo_id: reg.dispositivoId,
            is_offline: true,
            // Origem de autoatendimento: o gatilho trg_batida_relogio_autoatendimento
            // recusa (PT409) quem bate no relógio da unidade.
            origem: "offline",
            sync_at: new Date().toISOString(),
            // O selo de integridade (hash_integridade) é calculado pelo banco,
            // no gatilho enforce_batida_ponto_hash. Não enviamos daqui: o hash
            // desta função é o do DISPOSITIVO — canonicaliza `timestamp` (e usa
            // HMAC quando há PONTO_HASH_SECRET), enquanto o selo do banco
            // canonicaliza `data|hora`. São propósitos diferentes: este prova
            // que o registro offline não foi adulterado no aparelho; o do banco
            // sela a linha gravada. Enviá-lo aqui faria o banco recusar a
            // sincronização por selo divergente.
            foto_biometria_url: finalFotoUrl,
            anomalia_detectada: marcarAnomalia,
            justificativa_anomalia: justificativaAnomalia,
            // A coluna em batidas_ponto chama-se device_metadata (não metadata).
            device_metadata: {
              offline_original_type: reg.tipo,
              offline_timestamp: reg.timestamp,
              atraso_horas: Math.round(atrasoHoras * 10) / 10,
              janela_aplicada: marcarAnomalia ? "conferencia" : "normal",
              client_hash: reg.hash ?? null,
              device_hash: expected,
              hash_enforced: enforceHash,
              synced_by: userId,
            },
          })
          .select("id")
          .maybeSingle();

        if (error) throw error;
        if (inserted?.id) processedIds.push(String(inserted.id));
        results.success_count++;
        if (marcarAnomalia) {
          results.marcadas_para_conferencia.push({
            id: reg.id,
            atraso_horas: Math.round(atrasoHoras * 10) / 10,
          });
        }
      } catch (err) {
        // Colaborador do relógio: recusa definitiva (409), não erro interno.
        // Fica fora de `details` para o cliente não reenfileirar para sempre.
        if ((err as { code?: string })?.code === "PT409") {
          results.error_count++;
          results.rejected_usa_relogio.push({
            id: reg?.id,
            error: "Este colaborador registra o ponto no relógio da unidade.",
            code: "COLABORADOR_USA_RELOGIO",
            status: 409,
          });
          continue;
        }
        console.error(
          "[processar-ponto-offline] item error:",
          err instanceof Error ? err.message : err,
        );
        results.error_count++;
        results.details.push({
          id: reg?.id,
          error: "Falha ao processar registro",
        });
      }
    }

    results.batch_integrity_hash = await integrityHash({
      total: registros.length,
      success: results.success_count,
      errors: results.error_count,
      rejected_invalid_hash: results.rejected_invalid_hash,
      processed_ids: processedIds.sort(),
      enforce_hash: enforceHash,
      user_id: userId,
    });

    return new Response(JSON.stringify({ success: true, ...results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    try {
      captureException(error, { function: "processar-ponto-offline" });
    } catch { /* noop */ }
    return new Response(
      JSON.stringify({
        success: false,
        error: "Erro interno no processamento offline",
        code: "INTERNAL_SERVER_ERROR",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }
});
