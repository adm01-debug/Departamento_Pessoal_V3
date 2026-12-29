import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { createErrorResponse, createValidationErrorResponse, getCorsHeaders, handlePreflight, enforceOrigin } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { checkRateLimit, rateLimitResponse, exigirBancoDePie } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { isOcrDocType, OCR_FALLBACK_ERROR, runDocumentOcr, type OcrDocType } from '../_shared/ocr.ts';
import { sha256Hex } from '../_shared/integrityHash.ts';

/**
 * admissao-publica — upload de documentos do portal público /contratacao.
 *
 * Desde o P0-004, todo INSERT/UPDATE em admissao_tokens/documentos_admissao
 * foi revogado de anon e authenticated: o único caminho sancionado é
 * service_role. Esta função valida o token de admissão (entropia >= 16,
 * não expirado — mesma guarda da RPC get_admissao_por_token) e faz o
 * upload no bucket `documentos` com escopo de path por admissão.
 *
 * Com `ocr=true` no formulário ela também roda o OCR do documento
 * (`_shared/ocr.ts`) e devolve o resultado em `ocr` — o candidato é anônimo e
 * não tem como ler o próprio arquivo depois do upload.
 *
 * As escritas JSON do portal vão pelas RPCs admissao_* (migration
 * 20261002103000); esta função existe só porque Storage exige service_role
 * para uploads de candidatos não autenticados.
 */
const BUCKET = 'documentos';
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_EXT = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);
const ALLOWED_TIPO = /^[a-z0-9_]{1,40}$/;

const extensao = (file: File) => (file.name.split('.').pop() ?? '').toLowerCase();

const FormSchema = z
  .object({
    tipo: z.string().regex(ALLOWED_TIPO, 'Tipo de documento inválido'),
    file: z
      .instanceof(File, { message: 'Arquivo ausente' })
      .refine((f) => f.size > 0, 'Arquivo ausente')
      .refine((f) => ALLOWED_EXT.has(extensao(f)), 'Extensão não permitida (pdf, jpg, png, webp)'),
    ocr: z.string().optional(),
    doc_type: z.string().optional(),
  })
  .refine((f) => f.ocr !== 'true' || isOcrDocType(f.doc_type ?? ''), {
    message: 'Tipo de documento inválido para OCR',
    path: ['doc_type'],
  });

export async function handler(req: Request): Promise<Response> {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  const originDenied = enforceOrigin(req);
  if (originDenied) return originDenied;
  const csrf = await verifyCsrf(req.clone());
  if (!csrf.ok) return csrf.response!;
  if (req.method !== 'POST') return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const ip = getClientIp(req);
    const rl = await checkRateLimit(supabase, { key: `admissao-publica:${ip}`, limit: 30, windowSec: 60 });
    // Fail-closed: rota anonima, sem banco nao ha freio compartilhado.
    const indisponivel = exigirBancoDePie(rl, req);
    if (indisponivel) return indisponivel;
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const form = await req.formData().catch(() => null);
    if (!form) return createErrorResponse('Payload inválido (esperado multipart/form-data)', 400, 'BAD_REQUEST', undefined, req);

    const token = String(form.get('token') ?? '');

    if (token.length < 16) {
      return createErrorResponse('Token inválido', 401, 'INVALID_TOKEN', undefined, req);
    }
    const entrada = FormSchema.safeParse({
      tipo: form.get('tipo') ?? undefined,
      file: form.get('file') ?? undefined,
      ocr: form.get('ocr') ?? undefined,
      doc_type: form.get('doc_type') ?? undefined,
    });
    if (!entrada.success) return createValidationErrorResponse(entrada.error, req);
    const { tipo, file } = entrada.data;
    if (file.size > MAX_FILE_BYTES) {
      return createErrorResponse('Arquivo excede 10MB', 413, 'PAYLOAD_TOO_LARGE', undefined, req);
    }

    const ext = extensao(file);

    // OCR opcional, pedido junto do upload: o candidato não tem sessão e não
    // conseguiria ler o próprio arquivo depois (nenhuma policy concede SELECT a
    // `anon`). Só os tipos que a UI mapeia entram aqui.
    const ocrDocType = entrada.data.ocr === 'true' ? (entrada.data.doc_type as OcrDocType) : null;

    // Valida o token pelo hash (QA-038): a coluna em claro só existe nas linhas
    // legadas, que o backfill da migration 20261203280000 já cobriu. Consultar
    // por token_hash usa o índice único e mantém o valor fora dos planos/logs.
    // `admissoes(empresa_id)` entra aqui porque o path do objeto precisa
    // começar pelo empresa_id: as policies do bucket `documentos` só liberam
    // leitura quando o primeiro segmento é o uuid da empresa
    // (public.storage_path_empresa_id em 20261117193000). Com o prefixo
    // `admissao_<uuid>`, o RH não conseguia abrir nada do que o candidato
    // enviava — o upload passava só porque esta função usa service_role.
    const { data: tokenRow, error: tokenErr } = await supabase
      .from('admissao_tokens')
      .select('id, admissao_id, data_expiracao, token_hash, admissoes(empresa_id)')
      .eq('token_hash', await sha256Hex(token))
      .maybeSingle();

    // Sem token_hash o índice único não casa nada: trata como token inválido em
    // vez de cair numa varredura em claro.
    if (tokenErr || !tokenRow || !tokenRow.token_hash) {
      return createErrorResponse('Token inválido ou expirado', 401, 'INVALID_TOKEN', undefined, req);
    }
    if (tokenRow.data_expiracao && new Date(tokenRow.data_expiracao).getTime() <= Date.now()) {
      return createErrorResponse('Token inválido ou expirado', 401, 'INVALID_TOKEN', undefined, req);
    }

    const empresaId = (tokenRow.admissoes as { empresa_id: string }[] | null)?.[0]?.empresa_id;
    if (!empresaId) {
      return createErrorResponse('Admissão sem empresa vinculada', 409, 'ADMISSAO_SEM_EMPRESA', undefined, req);
    }
    const storagePath = `${empresaId}/admissao/${tokenRow.admissao_id}/${tipo}_${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, file, { contentType: file.type || 'application/octet-stream', upsert: false });

    if (uploadErr) {
      await captureException(uploadErr, { fn: 'admissao-publica', step: 'storage.upload' });
      return createErrorResponse('Falha no upload', 500, 'UPLOAD_FAILED', undefined, req);
    }

    // Registro vai pela RPC token-scoped — mantém um único caminho de escrita.
    const { error: rpcErr } = await supabase.rpc('admissao_registrar_documento', {
      _token: token,
      _tipo: tipo,
      _nome_arquivo: file.name,
      _url: storagePath,
      _tamanho_bytes: file.size,
    });

    if (rpcErr) {
      await captureException(rpcErr, { fn: 'admissao-publica', step: 'registrar_documento' });
      // Não deixa arquivo órfão no bucket: se o registro falhou, o objeto
      // fica sem referência e cada retry criaria outro.
      const { error: cleanupErr } = await supabase.storage.from(BUCKET).remove([storagePath]);
      if (cleanupErr) {
        await captureException(cleanupErr, { fn: 'admissao-publica', step: 'cleanup_orphan', path: storagePath });
      }
      return createErrorResponse('Documento enviado, mas falhou ao registrar', 500, 'REGISTER_FAILED', undefined, req);
    }

    // OCR é best-effort: o documento já está salvo e registrado, então uma
    // falha de OCR (provedor fora do ar, arquivo ilegível) não pode derrubar o
    // envio — o RH confere manualmente. Por isso o try/catch local: sem ele uma
    // exceção de rede do provedor (safeFetchWithRetry relança ao esgotar as
    // tentativas) cairia no catch geral e devolveria 500 para um documento já
    // gravado, fazendo o candidato reenviar e duplicar o registro.
    // PDF não é imagem: o provedor recebe a URL como `image_url`, então só
    // imagem é enviada ao OCR. O envio do PDF continua valendo.
    let ocr: unknown = null;
    if (ocrDocType && file.type.startsWith('image/')) {
      try {
        const { data: signed, error: signErr } = await supabase.storage
          .from(BUCKET)
          .createSignedUrl(storagePath, 300);
        if (signErr || !signed?.signedUrl) {
          await captureException(signErr ?? new Error('signed url indisponível'), {
            fn: 'admissao-publica',
            step: 'createSignedUrl',
          });
          ocr = { valid: false, confidence: 0, error: OCR_FALLBACK_ERROR };
        } else {
          // QA-044: portal anonimo — a trilha grava o envio sem usuario, mas
          // nunca o conteudo (nome, CPF, base64 ou URL assinada).
          const run = await runDocumentOcr(signed.signedUrl, ocrDocType, {
            admin: supabase,
            envio: {},
          });
          ocr = run.ok ? run.result : { valid: false, confidence: 0, error: run.error };
        }
      } catch (ocrErr) {
        await captureException(ocrErr, { fn: 'admissao-publica', step: 'ocr' });
        ocr = { valid: false, confidence: 0, error: OCR_FALLBACK_ERROR };
      }
    }

    return new Response(
      JSON.stringify({ ok: true, path: storagePath, ocr }),
      { status: 200, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    await captureException(err, { fn: 'admissao-publica' });
    return createErrorResponse('Erro interno', 500, 'INTERNAL_ERROR', undefined, req);
  }
}

// Só sobe o servidor quando executado como entrypoint (Edge Runtime); importar
// o módulo num teste não deve abrir porta. Mesmo padrão de metabase-embed.
if (import.meta.main) serve(handler);
