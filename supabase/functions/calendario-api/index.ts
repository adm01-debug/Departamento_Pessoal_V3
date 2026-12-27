/**
 * calendario-api — leitura assinada do calendário do DP V3 para os outros
 * sistemas (RB-005, DEC-02: o DP é a fonte única de feriados e horas úteis de
 * todos os prazos/SLA do ecossistema, RN-16).
 *
 * Chamada máquina-a-máquina, sem usuário nem JWT (verify_jwt = false no
 * config.toml). Autenticação própria:
 *   x-timestamp: segundos Unix (tolerância de ±300 s contra replay)
 *   x-signature: sha256=<hex de HMAC-SHA256(segredo, "<x-timestamp>.<corpo cru>")>
 * O segredo é um dos valores de CALENDARIO_API_SECRETS (um por sistema,
 * separados por vírgula, ≥ 32 caracteres). Sem segredo configurado → 503
 * (fail-closed). Só leitura: nada aqui grava no banco além do contador de
 * rate limit.
 *
 * POST /functions/v1/calendario-api, corpo JSON (contrato estrito em logica.ts):
 *   { "acao": "feriados",          "empresa_id", "de": "AAAA-MM-DD", "ate": "AAAA-MM-DD" }
 *   { "acao": "dia_util",          "empresa_id", "data": "AAAA-MM-DD" }
 *   { "acao": "somar_horas_uteis", "empresa_id", "inicio": "<ISO com fuso>", "horas": 8 }
 *   { "acao": "horas_uteis_entre", "empresa_id", "inicio": "<ISO com fuso>", "fim": "<ISO com fuso>" }
 * Todas aceitam "uf" e "cidade" (mesma grafia do cadastro de feriados): aí só contam os feriados
 * daquele lugar. Sem eles, contam os da cidade padrão dos prazos da empresa (hoje, São Paulo).
 * Toda resposta traz o expediente usado, para quem calcula localmente contar
 * igual ao DP. A lista de feriados traz `versao` (muda quando a lista muda).
 */
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { createErrorResponse, createValidationErrorResponse, securityHeaders } from '../_shared/contract.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { assinaturaConfere, EXPEDIENTE, pedidoSchema, segredosValidos, timestampValido, versaoDaLista } from './logica.ts';

const MAX_BYTES = 8 * 1024;

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...securityHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
const negar = () => createErrorResponse('Não autorizado', 401, 'UNAUTHORIZED');

serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED');

  const segredos = segredosValidos(Deno.env.get('CALENDARIO_API_SECRETS'));
  if (segredos.length === 0) {
    console.error('calendario-api: CALENDARIO_API_SECRETS ausente — recusando (fail-closed)');
    return createErrorResponse('Calendário não configurado no servidor', 503, 'NOT_CONFIGURED');
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  try {
    // Freio por IP antes de conferir a assinatura.
    const porIp = await checkRateLimit(admin, { key: `calendario-api:ip:${getClientIp(req)}`, limit: 120, windowSec: 60 });
    if (!porIp.allowed) return rateLimitResponse(porIp, req);

    const declarado = Number(req.headers.get('content-length') ?? '0');
    if (declarado > MAX_BYTES) return createErrorResponse('Payload muito grande', 413, 'PAYLOAD_TOO_LARGE');
    const texto = await req.text();
    if (new TextEncoder().encode(texto).byteLength > MAX_BYTES) {
      return createErrorResponse('Payload muito grande', 413, 'PAYLOAD_TOO_LARGE');
    }

    const timestamp = req.headers.get('x-timestamp');
    if (!timestampValido(timestamp, Date.now())) return negar();
    if (!(await assinaturaConfere(segredos, timestamp as string, texto, req.headers.get('x-signature')))) return negar();

    let corpo: unknown;
    try {
      corpo = JSON.parse(texto);
    } catch {
      return createErrorResponse('JSON inválido', 400, 'INVALID_JSON');
    }
    const validado = pedidoSchema.safeParse(corpo);
    if (!validado.success) return createValidationErrorResponse(validado.error);
    const pedido = validado.data;

    const expediente = {
      p_expediente_inicio: EXPEDIENTE.inicio,
      p_expediente_fim: EXPEDIENTE.fim,
      p_fuso: EXPEDIENTE.fuso,
    };
    const lugar = { ...(pedido.uf ? { p_uf: pedido.uf } : {}), ...(pedido.cidade ? { p_cidade: pedido.cidade } : {}) };
    const base = {
      acao: pedido.acao,
      empresa_id: pedido.empresa_id,
      uf: pedido.uf ?? null,
      cidade: pedido.cidade ?? null,
      expediente: EXPEDIENTE,
    };

    switch (pedido.acao) {
      case 'feriados': {
        const { data, error } = await admin.rpc('calendario_feriados', {
          p_empresa_id: pedido.empresa_id, p_de: pedido.de, p_ate: pedido.ate, ...lugar,
        });
        if (error) throw new Error(`calendario_feriados: ${error.code ?? 'erro'}`);
        const feriados = (data ?? []) as unknown[];
        return json({ ...base, de: pedido.de, ate: pedido.ate, versao: await versaoDaLista(feriados), feriados });
      }
      case 'dia_util': {
        const { data, error } = await admin.rpc('calendario_eh_dia_util', {
          p_empresa_id: pedido.empresa_id, p_data: pedido.data, ...lugar,
        });
        if (error) throw new Error(`calendario_eh_dia_util: ${error.code ?? 'erro'}`);
        return json({ ...base, data: pedido.data, dia_util: data === true });
      }
      case 'somar_horas_uteis': {
        const { data, error } = await admin.rpc('calendario_somar_horas_uteis', {
          p_empresa_id: pedido.empresa_id, p_inicio: pedido.inicio, p_horas: pedido.horas, ...expediente, ...lugar,
        });
        if (error) throw new Error(`calendario_somar_horas_uteis: ${error.code ?? 'erro'}`);
        return json({ ...base, inicio: pedido.inicio, horas: pedido.horas, prazo: data });
      }
      case 'horas_uteis_entre': {
        const { data, error } = await admin.rpc('calendario_horas_uteis_entre', {
          p_empresa_id: pedido.empresa_id, p_inicio: pedido.inicio, p_fim: pedido.fim, ...expediente, ...lugar,
        });
        if (error) throw new Error(`calendario_horas_uteis_entre: ${error.code ?? 'erro'}`);
        return json({ ...base, inicio: pedido.inicio, fim: pedido.fim, horas_uteis: Number(data) });
      }
    }
  } catch (e) {
    console.error('calendario-api:', e instanceof Error ? e.message : String(e));
    return createErrorResponse('Erro ao consultar o calendário', 500, 'INTERNAL_ERROR');
  }
});
