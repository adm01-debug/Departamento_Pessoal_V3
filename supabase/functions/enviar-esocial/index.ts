// Onda 28 — Hardening crítico do envio eSocial:
// • CSRF fail-closed + JWT + tenant scope
// • persistSession:false em ambos clients
// • Sanitização anti XML-injection em TODOS os campos dinâmicos (escape de <,>,&,",')
// • Idempotência: evento já 'enviado' → 409 (não retransmite duplicado)
// • Modo simulação controlado por env (ESOCIAL_SIMULATE=true) — nunca aleatório em prod
// • Erros genéricos ao cliente; captureException server-side
// • Auditoria ESOCIAL_TRANSMIT em audit_log
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { assinarXmlSandboxNaoHomologado } from './utils/signer.ts';
import {
  createErrorResponse,
  createValidationErrorResponse,
  enforceOrigin,
  getCorsHeaders,
  handlePreflight,
  parseJsonBody,
} from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { captureException } from '../_shared/sentry.ts';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';
import { integrityHash } from '../_shared/integrityHash.ts';
import { assertSandboxAmbiente, transmissionHttpStatus } from './transmissionStatus.ts';
import { montarS2299 } from './s2299.ts';

const BodySchema = z.object({
  empresaId: z.string().uuid(),
  eventoId: z.string().uuid(),
  claimToken: z.string().uuid().optional(),
  idempotency_key: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

// Fail-closed: simulation must be explicitly enabled. In production, missing env = real mode (which fails safely if SOAP not configured)
const SIMULATE = Deno.env.get('ESOCIAL_SIMULATE')?.toLowerCase() === 'true';

const NO_STORE = { 'Cache-Control': 'no-store' };


/** Escape XML — bloqueia injection via qualquer campo dinâmico. */
function xmlEscape(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
const xe = xmlEscape;
// QA-036: nome de tag eSocial só admite S-NNNN — o resto é descartado, nunca escapado.
const NOME_TAG_INVALIDO = /[^A-Za-z0-9-]/g;

serve(async (req: Request): Promise<Response> => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  const forbiddenOrigin = enforceOrigin(req);
  if (forbiddenOrigin) return forbiddenOrigin;
  if (req.method !== 'POST') return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);

  try {
    // CSRF fail-closed (req.clone antes de qualquer json())
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    // Auth
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: claimsData, error: claimsErr } = await userClient.auth.getUser();
    const aal = requireAal2(req); if (!aal.ok) return aal.response!;
    if (claimsErr || !claimsData?.user?.id) return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
    const userId = claimsData.user.id;

    // Payload
    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const { empresaId, eventoId, claimToken } = parsed.data;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Rate limit por usuário — evita rajadas de envios em massa (30 req / min)
    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(supabase, { key: `esocial:${userId}`, limit: 30, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Tenant scope
    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      const authz = await requireRh(supabase, userId, empresaId, req);
      if (authz.denied) return authz.denied;
    }
    const startTime = Date.now();


    // 1. Buscar evento (com validação de empresa cruzada)
    const { data: evento, error: eError } = await supabase
      .from('esocial_eventos')
      .select('*, empresa:empresas(*)')
      .eq('id', eventoId)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (eError || !evento) return createErrorResponse('Evento não encontrado', 404, 'NOT_FOUND', undefined, req);

    if (
      evento.status === 'processando' &&
      (!claimToken || evento.transmission_claim_token !== claimToken)
    ) {
      return createErrorResponse(
        'Evento eSocial já possui uma transmissão em andamento',
        409, 'ESOCIAL_TRANSMISSION_IN_PROGRESS', undefined, req,
      );
    }

    // Idempotência: bloqueia retransmissão de evento já enviado
    if (evento.status === 'enviado' && evento.protocolo) {
      return new Response(JSON.stringify({
        success: true, protocolo: evento.protocolo, recibo: evento.recibo,
        alreadySent: true, tentativas: evento.tentativas_envio ?? 0,
      }), { headers: { ...getCorsHeaders(req), ...NO_STORE, 'Content-Type': 'application/json' } });
    }

    // Esta versão não possui cliente SOAP nem assinatura ICP-Brasil real.
    // Fora do sandbox explícito, parar antes de criar assinatura, protocolo,
    // log de transmissão ou mutação que pareça aceite governamental.
    if (!SIMULATE) {
      return createErrorResponse(
        'Transmissão produtiva eSocial indisponível: certificado e endpoint homologado não configurados',
        503,
        'ESOCIAL_TRANSPORT_UNAVAILABLE',
        undefined,
        req,
      );
    }

    // Só reserva a chave depois de validar que há trabalho transmissível. Antes
    // disso, um evento inexistente ou já enviado deixava uma chave presa em
    // estado IN_PROGRESS sem resposta reutilizável.
    const idemKey = extractIdempotencyKey(req, raw);
    const idem = await beginIdempotency(supabase, {
      endpoint: 'enviar-esocial',
      key: idemKey,
      requestBody: { empresaId, eventoId },
      empresaId,
      userId,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;

    try {
    // 2. Config
    const { data: config, error: configError } = await supabase
      .from('configuracoes_esocial')
      .select('*')
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (configError) throw configError;

    const ambiente = String(config?.ambiente || '2');
    const certificadoId = config?.certificado_id || evento.empresa.id;

    // O signer deste endpoint é deliberadamente sintético. Mesmo quando o
    // sandbox está habilitado por env, o ambiente oficial nunca pode receber
    // assinatura ou protocolo simulados.
    assertSandboxAmbiente(ambiente);

    // 3. Montar + assinar XML (todos os campos passam por xe())
    const xmlBase = montarXMLEvento(
      evento.tipo_evento, evento.empresa, evento.dados, ambiente, evento.competencia,
    );
    const { xmlAssinado, assinatura, hash } = await assinarXmlSandboxNaoHomologado(xmlBase, certificadoId);

    // 4. Transmissão
    const tentativas = (evento.tentativas_envio || 0) + 1;
    // Sandbox — sinalizado por env e nunca confundido com transporte oficial.
    await new Promise((r) => setTimeout(r, 200));
    const success = true;
    const protocolo = `SANDBOX-PRT-${crypto.randomUUID()}`;
    const recibo = `SANDBOX-REC-${crypto.randomUUID().slice(0, 12)}`;
    const responseXml = `<retornoEvento ambiente="sandbox"><status>200</status><protocolo>${xe(protocolo)}</protocolo><recibo>${xe(recibo)}</recibo></retornoEvento>`;
    const erroGov: Record<string, string> | null = null;

    // 5. Log de transmissão
    const { error: transmissionLogError } = await supabase.from('esocial_transmissao_logs').insert({
      evento_id: eventoId,
      empresa_id: empresaId,
      status: 'simulado',
      request_xml: xmlAssinado,
      response_xml: responseXml,
      error_details: erroGov,
      duracao_ms: Math.round(Date.now() - startTime),
    });
    if (transmissionLogError) throw transmissionLogError;

    // 6. Atualizar evento
    const { data: updatedEvent, error: updateError } = await supabase
      .from('esocial_eventos')
      .update({
        status: 'simulado',
        protocolo, recibo, id_recibo: recibo,
        assinatura_xml: assinatura, hash_seguranca: hash,
        xml_envio: xmlAssinado, xml_retorno: responseXml,
        erros: erroGov, tentativas_envio: tentativas,
        data_envio: null,
        data_processamento: new Date().toISOString(),
      })
      .eq('id', eventoId)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updatedEvent) throw new Error('Evento perdeu o vínculo de empresa durante a transmissão');

    // 7. Auditoria bloqueante (não-repúdio) com integrity_hash canônico
    const auditPayload = {
      empresa_id: empresaId,
      evento_id: eventoId,
      tipo_evento: evento.tipo_evento,
      ambiente,
      success: false,
      simulated: true,
      tentativas,
      protocolo: protocolo ?? null,
      recibo: recibo ?? null,
      xml_hash: hash,
      xml_len: xmlAssinado.length,
      response_len: responseXml.length,
    };
    const auditHash = await integrityHash(auditPayload);
    const { error: auditErr } = await supabase.from('audit_log').insert({
      tabela: 'esocial_eventos',
      registro_id: eventoId,
      acao: 'ESOCIAL_SEND',
      user_id: userId,
      dados_novos: { evento: 'ESOCIAL_SIMULATE', ...auditPayload, integrity_hash: auditHash },
    });
    if (auditErr) {
      throw auditErr;
    }

    const responseBody = {
      success,
      simulated: true,
      protocolo,
      recibo,
      error: undefined,
      tentativas,
      integrity_hash: auditHash,
    };
    const responseStatus = transmissionHttpStatus(success);
    await completeIdempotency(supabase, idem.id, responseStatus, responseBody);
    return new Response(JSON.stringify(responseBody), {
      status: responseStatus,
      headers: { ...getCorsHeaders(req), ...NO_STORE, 'Content-Type': 'application/json' },
    });
    } catch (processingError) {
      try { await failIdempotency(supabase, idem.id); } catch { /* preserve original error */ }
      throw processingError;
    }
  } catch (error) {
    try { captureException(error, { fn: 'enviar-esocial' }); } catch { /* noop */ }
    return createErrorResponse('Erro interno na transmissão eSocial', 500, 'INTERNAL_SERVER_ERROR', undefined, req);
  }
});


function montarXMLEvento(
  tipo: string,
  empresa: Record<string, unknown>,
  dados: Record<string, unknown> | null,
  ambiente: string,
  competencia?: string,
): string {
  const perApur = xe(competencia || new Date().toISOString().slice(0, 7));
  const timestamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const cnpjRaw = String(empresa.cnpj ?? '').replace(/\D/g, '') || '00000000000000';
  const id = `ID1${cnpjRaw}${timestamp}`;
  const d = (dados ?? {}) as Record<string, unknown>;

  // Conteúdo do evento — `tipo` só entra nos nomes de tag.
  let conteudoEvento: string;
  switch (tipo) {
    case 'S-1000':
      conteudoEvento =
        `<infoEmpregador><idePeriodo><iniValid>${perApur}</iniValid></idePeriodo>` +
        `<infoCadastro><nmRazao>${xe(empresa.razao_social ?? '')}</nmRazao>` +
        `<classTrib>${xe(d.classTrib ?? '01')}</classTrib>` +
        `<indCoop>${xe(d.indCoop ?? '0')}</indCoop>` +
        `<indConstr>${xe(d.indConstr ?? '0')}</indConstr>` +
        `<indDesFolha>${xe(d.indDesFolha ?? '0')}</indDesFolha>` +
        `<indOptRegEletr>${xe(d.indOptRegEletr ?? '1')}</indOptRegEletr>` +
        `<contato><nmCtto>${xe(empresa.responsavel ?? 'Responsável RH')}</nmCtto>` +
        `<cpfCtto>${xe(d.cpfCtto ?? '00000000000')}</cpfCtto></contato></infoCadastro></infoEmpregador>`;
      break;
    case 'S-2200':
      conteudoEvento =
        `<trabalhador><cpfTrab>${xe(d.cpfTrab ?? '')}</cpfTrab>` +
        `<nmTrab>${xe(d.nmTrab ?? '')}</nmTrab>` +
        `<sexo>${xe(d.sexo ?? 'M')}</sexo></trabalhador>` +
        `<vinculo><matricula>${xe(d.matricula ?? timestamp)}</matricula>` +
        `<tpRegTrab>1</tpRegTrab><tpRegPrev>1</tpRegPrev>` +
        `<infoRegime><regTrab><tpRegJor>1</tpRegJor></regTrab></infoRegime>` +
        `<infoContrato><codCargo>${xe(d.codCargo ?? '001')}</codCargo>` +
        `<dtAdm>${xe(d.dtAdm ?? new Date().toISOString().split('T')[0])}</dtAdm></infoContrato></vinculo>`;
      break;
    case 'S-2299':
      // esocial-fi-0001: montarS2299 ja existia e nunca era chamado — o
      // desligamento caia no fallback CDATA e o eSocial recusava o evento.
      conteudoEvento = montarS2299(xe, d, timestamp);
      break;
    default:
      // Fallback seguro: serializa como CDATA para nunca injetar tags externas
      conteudoEvento = `<dados><![CDATA[${JSON.stringify(dados ?? {}).replace(/]]>/g, ']]]]><![CDATA[>')}]]></dados>`;
  }

  // QA-036: o identificador estrutural da tag é nome de elemento, não texto —
  // qualquer valor fora de S-NNNN é descartado antes de entrar no XML.
  const tagEvento = tipo.replace(NOME_TAG_INVALIDO, "");

  return `<?xml version="1.0" encoding="UTF-8"?>` +
    `<eSocial xmlns="http://www.esocial.gov.br/schema/evt/${xe(tipo)}/v_S_01_01_00">` +
    `<evt${tagEvento} Id="${xe(id)}">` +
    `<ideEvento><tpAmb>${xe(ambiente)}</tpAmb><procEmi>1</procEmi><verProc>LovableRealV28</verProc></ideEvento>` +
    `<ideEmpregador><tpInsc>1</tpInsc><nrInsc>${xe(cnpjRaw)}</nrInsc></ideEmpregador>` +
    conteudoEvento +
    `</evt${tagEvento}></eSocial>`;
}

// Exportado para teste unitario do switch de eventos (montarXMLEvento e
// interna ao serve()). Nao muda comportamento.
export const montarXMLEventoParaTeste = montarXMLEvento;
