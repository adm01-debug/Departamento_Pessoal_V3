// Upload de certificado digital A1 (.pfx) — item #8 do levantamento.
// Antes: a tela gravava a senha do .pfx em TEXTO CLARO na coluna
// `senha_encriptada` via bridge e inventava issuer/validade.
// Agora: a senha e o arquivo são cifrados server-side com
// `encrypt_dados_bancarios` (AES-256, chave no vault) via service_role —
// a credencial nunca trafega pela bridge nem repousa em claro no banco.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { extrairDadosCertificado } from './certParser.ts';
import {
  createErrorResponse,
  createValidationErrorResponse,
  enforceOrigin,
  getCorsHeaders,
  handlePreflight,
  parseJsonBody,
} from '../_shared/contract.ts';
import { linhaCertificado } from './certRow.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { captureException } from '../_shared/sentry.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';
import { buscarCertificadoDuplicado, CODIGO_DUPLICADO, mensagemDuplicado } from './duplicata.ts';

// Etapa 211: issuer/validFrom/validTo não são mais aceitos do cliente — quem
// manda são eles (ver extrairDadosCertificado) é o próprio arquivo .pfx/.p12,
// que ninguém pode forjar sem a senha correta. Campos continuam opcionais no
// schema só para não quebrar um chamador antigo que ainda os envie; são
// sempre ignorados.
const BodySchema = z.object({
  empresaId: z.string().uuid(),
  nome: z.string().min(1).max(200),
  cnpj: z.string().max(18).optional(),
  issuer: z.string().max(200).optional(),
  validFrom: z.string().optional(),
  validTo: z.string().optional(),
  arquivoBase64: z.string().min(64).max(8_000_000),
  senha: z.string().min(1).max(200),
});

// Etapa 201 do QA (ER-30): o id da reserva precisa chegar ao catch externo.
let idemId: string | null = null;
let clienteAdmin: SupabaseClient | null = null;

serve(async (req: Request): Promise<Response> => {
  idemId = null;
  clienteAdmin = null;
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  const forbiddenOrigin = enforceOrigin(req);
  if (forbiddenOrigin) return forbiddenOrigin;
  if (req.method !== 'POST') return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
    }
    // Upload de credencial sensível exige sessão elevada (MFA).
    const aal = requireAal2(req);
    if (!aal.ok) return aal.response!;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);

    const { body: rawBody, errorResponse } = await parseJsonBody(req);
    if (errorResponse) return errorResponse;
    const parsed = BodySchema.safeParse(rawBody);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const body = parsed.data;

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    clienteAdmin = admin;

    // QA-039: cada chamada cifra um .pfx inteiro (ate 8MB) e grava credencial.
    // Sem freio, uma sessao AAL2 comprometida vira amplificador de CPU do
    // AES-256 e de escrita.
    const rl = await checkRateLimit(admin, {
      key: `upload-certificado:${user.id}:${getClientIp(req)}`,
      limit: 10,
      windowSec: 60,
    });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const authz = await requireRh(admin, user.id, body.empresaId, req);
    if (authz.denied) return authz.denied;

    // Etapa 211: emissor e validade vêm do próprio arquivo, nunca do que o
    // cliente afirma. A tentativa de decifrar com a senha informada também
    // prova, antes de qualquer gravação, que a senha abre o arquivo.
    let dadosCertificado;
    try {
      dadosCertificado = extrairDadosCertificado(body.arquivoBase64, body.senha);
    } catch (erro) {
      const codigo = erro instanceof Error ? erro.message : 'ARQUIVO_INVALIDO';
      const mensagens: Record<string, string> = {
        SENHA_INVALIDA: 'Senha incorreta para este certificado.',
        CERTIFICADO_AUSENTE: 'Arquivo não contém um certificado (.pfx/.p12 válido).',
        ARQUIVO_INVALIDO: 'Arquivo não é um .pfx/.p12 válido.',
      };
      return createErrorResponse(
        mensagens[codigo] ?? mensagens.ARQUIVO_INVALIDO,
        400,
        codigo in mensagens ? codigo : 'ARQUIVO_INVALIDO',
        undefined,
        req,
      );
    }

    // Etapa 201 (ER-30): duplo clique gravava dois certificados para a mesma
    // empresa. Duplicata lógica e chave de idempotência são checadas antes de
    // cifrar o .pfx — recusa não deve queimar a chave nem gastar CPU.
    const duplicado = await buscarCertificadoDuplicado(admin, {
      empresaId: body.empresaId,
      subject: body.nome,
      validTo: dadosCertificado.validTo,
    });
    if (duplicado) {
      return createErrorResponse(mensagemDuplicado(duplicado), 409, CODIGO_DUPLICADO, undefined, req);
    }

    const idemKey = extractIdempotencyKey(req, body);
    const idem = await beginIdempotency(admin, {
      endpoint: 'upload-certificado',
      key: idemKey,
      requestBody: {
        empresaId: body.empresaId, nome: body.nome, issuer: dadosCertificado.issuer,
        validFrom: dadosCertificado.validFrom, validTo: dadosCertificado.validTo,
      },
      empresaId: body.empresaId,
      userId: user.id,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;
    idemId = idem.id ?? null;

    const { data: senhaEnc, error: encErr1 } = await admin.rpc('encrypt_dados_bancarios', { plaintext: body.senha });
    if (encErr1 || !senhaEnc) {
      captureException(encErr1, { fn: 'upload-certificado', step: 'encrypt_senha' });
      return createErrorResponse('Falha ao proteger credencial', 500, 'ENCRYPT_FAILED', undefined, req);
    }
    const { data: arquivoEnc, error: encErr2 } = await admin.rpc('encrypt_dados_bancarios', { plaintext: body.arquivoBase64 });
    if (encErr2 || !arquivoEnc) {
      captureException(encErr2, { fn: 'upload-certificado', step: 'encrypt_arquivo' });
      return createErrorResponse('Falha ao proteger arquivo', 500, 'ENCRYPT_FAILED', undefined, req);
    }

    const { data: cert, error: insErr } = await admin
      .from('certificados_digitais')
      .insert(
        linhaCertificado(
          { ...body, issuer: dadosCertificado.issuer, validFrom: dadosCertificado.validFrom, validTo: dadosCertificado.validTo },
          senhaEnc as string,
          arquivoEnc as string,
        ),
      )
      .select('id, empresa_id, subject, cnpj_cpf, issuer, valid_from, valid_to, ativo, created_at')
      .single();
    if (insErr || !cert) {
      captureException(insErr, { fn: 'upload-certificado', step: 'insert' });
      return createErrorResponse('Falha ao registrar certificado', 500, 'INSERT_FAILED', undefined, req);
    }

    const sucesso = { ok: true, certificado: cert };
    await completeIdempotency(admin, idem.id, 200, sucesso);
    return new Response(JSON.stringify(sucesso), {
      status: 200,
      headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    captureException(err, { fn: 'upload-certificado' });
    if (idemId && clienteAdmin) {
      try { await failIdempotency(clienteAdmin, idemId); } catch { /* preserva o erro original */ }
    }
    return createErrorResponse('Erro interno. Nenhum novo upload ficou bloqueado — verifique os certificados antes de repetir.', 500, 'INTERNAL_ERROR', undefined, req);
  }
});
