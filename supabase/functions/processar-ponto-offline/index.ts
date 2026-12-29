import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { integrityHash, sha256Hex } from '../_shared/integrityHash.ts';
import { hasValidServiceSecret, verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { corsHeaders, createErrorResponse, validateRequest } from '../_shared/contract.ts';
import { separarTimestampDataHora } from '../_shared/timestamp.ts';
import { podeGerirPessoas, type AdminClient } from '../_shared/authz.ts';
import { classificarConflitoInsert } from './conflitoBatida.ts';
import { schemaBatidaOffline, schemaLoteOffline } from './schemaBatida.ts';
import {
  classificarTimestampOffline,
  arredondarAtrasoHoras,
  LIMITE_ABSOLUTO_DIAS,
} from '../_shared/janelaPontoOffline.ts';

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

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);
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
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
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
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
    }
    const userId = userData.user.id;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: entrada, errorResponse: _pe } = await validateRequest(req, schemaLoteOffline);
    if (_pe) return _pe;
    const registros = entrada!.registros;

    // Cap batch size to prevent abuse
    if (registros.length > 100) {
      return createErrorResponse('Máximo 100 registros por lote', 413, 'PAYLOAD_TOO_LARGE', undefined, req);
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
        // Só UUID vai ao banco: um id malformado derrubaria a consulta do lote inteiro.
        registros.map((r: any) => r?.colaborador_id).filter((
          v: unknown,
        ): v is string => typeof v === "string" && UUID.test(v)),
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
    const ehAPropriaPessoa = new Set<string>();
    if (colaboradorIds.length > 0) {
      const { data: colabs, error: erroColabs } = await supabase
        .from("colaboradores")
        .select("id, empresa_id, user_id")
        .in("id", colaboradorIds);
      // Sem esta leitura não há como decidir: o lote volta inteiro para a fila.
      if (erroColabs) throw erroColabs;
      for (const c of colabs ?? []) {
        empresaPorColaborador.set(
          c.id as string,
          (c as any).empresa_id ?? null,
        );
        if ((c as any).user_id === userId) ehAPropriaPessoa.add(c.id as string);
      }
    }

    // O tenant confiável é derivado do colaborador no servidor. O valor do
    // cliente é obrigatório apenas como vínculo de integridade e deve casar.
    const derivedEmpresaIds = [
      ...new Set([...empresaPorColaborador.values()].filter(
        (v): v is string => typeof v === "string" && v.length > 0,
      )),
    ];
    const { data: memberships, error: erroVinculos } = derivedEmpresaIds.length > 0
      ? await supabase
        .from("user_empresas")
        .select("empresa_id")
        .eq("user_id", userId)
        .in("empresa_id", derivedEmpresaIds)
      : { data: [], error: null };
    if (erroVinculos) throw erroVinculos;
    const allowedEmpresas = new Set(
      (memberships ?? []).map((m: any) => String(m.empresa_id)),
    );
    const { data: isGlobalAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });

    // Horário do aparelho só vira batida direto quando quem envia pode decidir o ajuste desta pessoa
    // (RH, ou o gestor para a equipe). Nos demais casos vira pedido de ajuste, com aprovação.
    const decide = new Map<string, boolean>();
    const podeDecidir = async (colaboradorId: string, empresaId: string): Promise<boolean> => {
      if (!decide.has(colaboradorId)) {
        const { data, error } = await userClient.rpc("pode_decidir_ajuste_ponto", {
          _empresa_id: empresaId,
          _colaborador_id: colaboradorId,
        });
        if (error) throw error;
        decide.set(colaboradorId, data === true);
      }
      return decide.get(colaboradorId)!;
    };

    // Quem pode enviar: a própria pessoa, o RH ou o gestor.
    const gerePessoas = new Set<string>();
    for (const empresa of derivedEmpresaIds) {
      if (await podeGerirPessoas(supabase as unknown as AdminClient, userId, empresa)) gerePessoas.add(empresa);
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
      rejected_usa_relogio: Array<{ id?: string; error: string; code: string; status: number }>;
      // Recusas definitivas por janela temporal: fora de `details` para o app
      // tirar o item da fila em vez de reenfileirar para sempre (achado CEN-21).
      rejected_fora_da_janela: Array<{ id?: string; error: string; code: string }>;
      // QA 204: payload que não passa no schema é recusa definitiva — fica fora
      // de `details` para o app tirar o item da fila em vez de reenviar para sempre.
      rejected_invalid_payload: Array<{
        id?: string;
        error: string;
        code: string;
        status: number;
        campo: string;
      }>;
      marcadas_para_conferencia: Array<{ id?: string; atraso_horas: number }>;
      // Etapa 146 do QA: a batida já existia (dedupe prévio ou corrida entre
      // dois aparelhos sincronizando a mesma fila). Fica fora de `details`
      // porque não é erro: o app deve tirar o item da fila.
      duplicadas: Array<{ id?: string; batida_id?: string }>;
      // Viraram pedido de ajuste: saem da fila do aparelho e esperam aprovação.
      aguardando_aprovacao: Array<{ id?: string }>;
      batch_integrity_hash?: string;
    } = {
      success_count: 0,
      error_count: 0,
      rejected_invalid_hash: 0,
      details: [],
      rejected_usa_relogio: [],
      rejected_fora_da_janela: [],
      rejected_invalid_payload: [],
      marcadas_para_conferencia: [],
      duplicadas: [],
      aguardando_aprovacao: [],
    };

    const recusarRelogio = (id?: string) => {
      results.error_count++;
      results.rejected_usa_relogio.push({
        id,
        error: "Este colaborador registra o ponto no relógio da unidade.",
        code: "COLABORADOR_USA_RELOGIO",
        status: 409,
      });
    };

    const processedIds: string[] = [];
    const agoraMs = Date.now();

    for (const reg of registros) {
      try {
        // QA 204: validação do item inteiro. Campo presente com valor errado
        // antes passava e quebrava adiante (TypeError no fatiamento do
        // timestamp), voltando como "Falha ao processar registro" em `details`
        // — o app reenviava a batida para sempre.
        const parsed = schemaBatidaOffline.safeParse(reg);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const campo = issue.path.join('.') || '(corpo)';
          results.error_count++;
          results.rejected_invalid_payload.push({
            id: reg?.id,
            error: `Batida com payload inválido em "${campo}": ${issue.message}`,
            code: 'PAYLOAD_INVALIDO',
            status: 422,
            campo,
          });
          continue;
        }

        // Recusa só deste item, nunca do lote. Fica em `details` com o motivo: o app
        // guarda a batida, visível, até quem pode registrar entrar no aparelho.
        const empresaDaPessoa = empresaPorColaborador.get(reg.colaborador_id);
        const recusar = (error: string, code: string) => {
          results.error_count++;
          results.details.push({ id: reg.id, error, code });
        };
        if (!empresaDaPessoa || reg.empresa_id !== empresaDaPessoa) {
          recusar('Pessoa não encontrada nesta empresa', 'TENANT_MISMATCH');
          continue;
        }
        if (!allowedEmpresas.has(empresaDaPessoa) && !isGlobalAdmin) {
          recusar('Quem está neste aparelho não tem acesso a esta empresa', 'FORBIDDEN');
          continue;
        }
        if (!ehAPropriaPessoa.has(reg.colaborador_id) && !gerePessoas.has(empresaDaPessoa)) {
          recusar('Só a própria pessoa, o RH ou o gestor registra este ponto', 'FORBIDDEN');
          continue;
        }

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

        // QA 204: fatiar na mão quebra com timestamp sem "T" ("2026-11-20 08:00"),
        // o TypeError virava "Falha ao processar registro" e a batida era
        // reenviada para sempre. Formato inválido agora é recusa definitiva.
        const { data: timestampDate, hora: timestampTime, erro: erroTimestamp } = separarTimestampDataHora(reg.timestamp);
        if (erroTimestamp || !timestampDate || !timestampTime) {
          results.error_count++;
          results.rejected_invalid_payload.push({
            id: reg.id,
            error: erroTimestamp ?? 'Timestamp inválido',
            code: 'PAYLOAD_INVALIDO',
            status: 422,
            campo: 'timestamp',
          });
          continue;
        }

        // Janela temporal medida pelo relógio do SERVIDOR, nunca pelo do aparelho.
        const janela = classificarTimestampOffline(reg.timestamp);
        if (janela.tipo === 'futuro') {
          results.error_count++;
          results.rejected_fora_da_janela.push({
            id: reg.id,
            error: `Horário do aparelho está ${Math.round(
              janela.minutosFuturo
            )} min adiantado. Ajuste o relógio e registre novamente.`,
            code: 'TIMESTAMP_FUTURO',
          });
          continue;
        }
        if (janela.tipo === 'fora_da_janela') {
          results.error_count++;
          results.rejected_fora_da_janela.push({
            id: reg.id,
            error: `Batida de ${Math.round(
              janela.atrasoHoras / 24
            )} dias atrás está fora do limite de ${LIMITE_ABSOLUTO_DIAS} dias. Fale com o RH.`,
            code: 'TIMESTAMP_FORA_DA_JANELA',
          });
          continue;
        }
        const atrasoHoras = janela.atrasoHoras;
        const marcarAnomalia = janela.marcarAnomalia;
        const justificativaAnomalia = janela.marcarAnomalia ? janela.justificativaAnomalia : null;
        const janelaAplicada = janela.janelaAplicada;

        const tipoMapped = reg.tipo === 'entrada' || reg.tipo === 'retorno_almoco' ? 'entrada' : 'saida';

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
          results.duplicadas.push({ id: reg.id, batida_id: String(duplicate.id) });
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

        // Upload seguro de foto (opcional)
        let finalFotoUrl: string | null = null;
        const guardarFoto = async () => {
          if (!reg.foto_base64) return;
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
        };

        const pedirAjuste = async () => {
          const doPedido = {
            colaborador_id: reg.colaborador_id,
            data_ponto: timestampDate,
            hora_sugerida: timestampTime,
            tipo_ponto: tipoMapped,
          };
          // Reenvio da mesma fila não repete o pedido, nem o que já foi decidido.
          const { data: existente, error: erroExistente } = await supabase
            .from("solicitacoes_ajuste_ponto").select("id").match(doPedido).limit(1).maybeSingle();
          if (erroExistente) throw erroExistente;
          if (!existente) {
            await guardarFoto();
            const { error } = await supabase.from("solicitacoes_ajuste_ponto").insert({
              ...doPedido,
              empresa_id: empresaId,
              motivo: "Ponto batido sem internet, com o horário do aparelho.",
              status: "pendente",
              relatorio_conformidade: {
                origem: "offline",
                dispositivo_id: reg.dispositivoId,
                latitude: reg.latitude ?? null,
                longitude: reg.longitude ?? null,
                precisao_metros: reg.precisao ?? null,
                foto: finalFotoUrl,
                atraso_horas: arredondarAtrasoHoras(atrasoHoras),
                enviado_por: userId,
                device_hash: expected,
              },
            });
            if (error) throw error;
          }
          results.success_count++;
          results.aguardando_aprovacao.push({ id: reg.id });
        };

        if (!(await podeDecidir(reg.colaborador_id, empresaId))) {
          const { data: usaRelogio, error: erroRelogio } = await supabase
            .rpc("ponto_rep_colaborador_usa_relogio", { _colaborador_id: reg.colaborador_id });
          if (erroRelogio) throw erroRelogio;
          if (usaRelogio === true) {
            recusarRelogio(reg.id);
            continue;
          }
          await pedirAjuste();
          continue;
        }

        const ordemKey = `${reg.colaborador_id}|${timestampDate}`;
        const proximaOrdem = (ordemAtual.get(ordemKey) ?? 0) + 1;
        ordemAtual.set(ordemKey, proximaOrdem);
        await guardarFoto();

        const payload = {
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
              client_hash: reg.hash ?? null,
              device_hash: expected,
              hash_enforced: enforceHash,
              synced_by: userId,
              atraso_horas: arredondarAtrasoHoras(atrasoHoras),
              janela_aplicada: janelaAplicada,
            },
          };

        let insertedId: string | null = null;
        let corridaDuplicada = false;
        let erroInsert: unknown = null;
        // Etapa 146 do QA: o SELECT de dedupe acima é TOCTOU (dois aparelhos
        // sincronizando a mesma fila passam os dois). As constraints reais de
        // batidas_ponto são UNIQUE(colaborador_id,data,hora,tipo) e
        // UNIQUE(colaborador_id,data,ordem), então a corrida cai em 23505.
        // Corrida de batida = duplicata (sucesso, a fila pode esvaziar);
        // corrida de ordem = relê o MAX e regrava com a próxima ordem livre.
        for (let tentativa = 1; tentativa <= 3; tentativa++) {
          const resp = await supabase
            .from("batidas_ponto")
            .insert(payload)
            .select("id")
            .maybeSingle();
          if (!resp.error) {
            insertedId = resp.data?.id ? String(resp.data.id) : null;
            break;
          }
          const code = (resp.error as { code?: string }).code;
          const msg = String((resp.error as { message?: string }).message ?? "");
          erroInsert = resp.error;
          const acao = classificarConflitoInsert(code, msg);
          if (acao === "duplicada") {
            corridaDuplicada = true;
            break;
          }
          if (acao !== "reordenar") break;
          const { data: maxRow } = await supabase
            .from("batidas_ponto")
            .select("ordem")
            .eq("colaborador_id", reg.colaborador_id)
            .eq("data", timestampDate)
            .order("ordem", { ascending: false })
            .limit(1)
            .maybeSingle();
          const novaOrdem = Number(
            (maxRow as { ordem?: number } | null)?.ordem ?? 0,
          ) + 1;
          payload.ordem = novaOrdem;
          ordemAtual.set(ordemKey, novaOrdem);
        }

        if (corridaDuplicada) {
          results.success_count++;
          results.duplicadas.push({ id: reg.id });
          continue;
        }
        // Período fechado não recebe batida: o horário não se perde, fica no pedido para o RH.
        if ((erroInsert as { code?: string } | null)?.code === "23514" && /período de ponto fechado/i.test(String((erroInsert as { message?: string }).message))) {
          await pedirAjuste();
          continue;
        }
        if (erroInsert) throw erroInsert;
        if (insertedId) processedIds.push(insertedId);
        results.success_count++;
        if (marcarAnomalia) {
          results.marcadas_para_conferencia.push({
            id: reg.id,
            atraso_horas: arredondarAtrasoHoras(atrasoHoras),
          });
        }
      } catch (err) {
        // Colaborador do relógio: recusa definitiva (409), não erro interno.
        // Fica fora de `details` para o cliente não reenfileirar para sempre.
        if ((err as { code?: string })?.code === "PT409") {
          recusarRelogio(reg?.id);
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
      rejected_fora_da_janela: results.rejected_fora_da_janela.length,
      aguardando_aprovacao: results.aguardando_aprovacao.length,
      marcadas_para_conferencia: results.marcadas_para_conferencia.length,
    });

    return new Response(JSON.stringify({ success: true, ...results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    try { captureException(error, { function: 'processar-ponto-offline' }); } catch { /* noop */ }
    return createErrorResponse('Erro interno no processamento offline', 500, 'INTERNAL_SERVER_ERROR', undefined, req);
  }
}

if (import.meta.main) serve(handler);
