import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';

export type StandardErrorResponse = {
  error: {
    code: string;
    message: string;
    fields?: Array<{
      field: string;
      message: string;
    }>;
  };
};

// EXTRA_ALLOWED_ORIGINS permite adicionar origens via env sem alterar código.
// Formato: lista separada por vírgulas, ex: "https://app.exemplo.com,https://staging.exemplo.com"
export type AmbienteCors = {
  supabaseUrl: string;
  supabaseEnv: string;
  dpEnv: string;
};

/**
 * QA 057: o modo local só pode ser reconhecido por sinal POSITIVO de ambiente.
 * Antes, o mero `isset` de EXTRA_ALLOWED_LOCAL_PORTS ligava `IS_LOCAL_DEV`
 * inteiro — definir essa variável no projeto de produção passava a aceitar
 * `http://localhost:<porta>` como origem válida.
 */
export function ehAmbienteLocal(env: AmbienteCors): boolean {
  if (env.supabaseEnv === 'local' || env.dpEnv === 'local') return true;
  return (
    env.supabaseUrl.includes('localhost') ||
    env.supabaseUrl.includes('127.0.0.1')
  );
}

/**
 * QA 057: EXTRA_ALLOWED_ORIGINS só vale quando o ambiente declara ser local,
 * staging ou test. Em produção (`DP_ENV=production` ou ausente) a variável é
 * ignorada, então um `set` acidental no painel não afrouxa o CORS.
 */
export function origensExtrasPermitidas(dpEnv: string): boolean {
  return dpEnv === 'local' || dpEnv === 'staging' || dpEnv === 'test';
}

const _supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const _ambiente: AmbienteCors = {
  supabaseUrl: _supabaseUrl,
  supabaseEnv: Deno.env.get('SUPABASE_ENV') ?? '',
  dpEnv: Deno.env.get('DP_ENV') ?? '',
};

const _extraOrigins = origensExtrasPermitidas(_ambiente.dpEnv)
  ? (Deno.env.get('EXTRA_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  : [];

const ALLOWED_ORIGINS = [
  // Origem canônica. Origens adicionais só entram por configuração explícita
  // porque módulos legados ainda consomem o objeto CORS estático.
  'https://departamento-pessoal-v3.vercel.app',
  ..._extraOrigins,
];

// Localhost only allowed when running Supabase locally
// Portas locais: EXTRA_ALLOWED_LOCAL_PORTS só escolhe QUAIS portas valem; não
// liga o modo local (QA 057).
const IS_LOCAL_DEV = ehAmbienteLocal(_ambiente);

const _extraLocalPorts = (Deno.env.get("EXTRA_ALLOWED_LOCAL_PORTS") ?? "")
  .split(",").map((p) => p.trim()).filter(Boolean);

function isLocalhostOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1") return false;
    return !url.port || _extraLocalPorts.includes(url.port);
  } catch { return false; }
}

function isOriginAllowed(origin: string): boolean {
  if (!origin) return false;
  if (origin !== origin.trim()) return false;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    return (
      ALLOWED_ORIGINS.includes(origin) ||
      IS_LOCAL_DEV && isLocalhostOrigin(origin)
    );
  } catch {
    return false;
  }
}

export const securityHeaders: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

const CORS_BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-hub-signature-256, idempotency-key, x-csrf-token',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Expose-Headers': 'idempotent-replay',
  Vary: 'Origin',
};

/**
 * Headers CORS por requisição. Ecoa exatamente o Origin quando ele está na
 * allowlist — obrigatório para que o browser aceite a resposta (a spec exige
 * match exato, não vale devolver "outra" origem permitida).
 *
 * Sem `req` (compatibilidade com módulos legados), usa a origem primária da
 * allowlist. Nunca devolve wildcard: isso mantém o contrato fail-closed mesmo
 * quando uma função ainda usa o objeto estático `corsHeaders`.
 */
export function getCorsHeaders(req?: Request): Record<string, string> {
  const origin = req?.headers.get('origin') || '';
  const allowedOrigin = origin && isOriginAllowed(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    ...CORS_BASE_HEADERS,
    ...securityHeaders,
  };
}

export const corsHeaders = getCorsHeaders();


/**
 * Strict origin gate. Retorna Response 403 quando o Origin é enviado
 * mas não está na allowlist. Use no início de toda edge function
 * (após handlePreflight). Requests sem header Origin (server-to-server,
 * curl, cron) passam livremente.
 */
export function enforceOrigin(req: Request): Response | null {
  const origin = req.headers.get('origin');
  if (!origin) return null;
  if (isOriginAllowed(origin)) return null;
  return new Response(
    JSON.stringify({ error: { code: 'FORBIDDEN_ORIGIN', message: 'Origin não autorizado' } }),
    { status: 403, headers: { 'Content-Type': 'application/json', ...securityHeaders } }
  );
}

/**
 * Handler padrão de preflight CORS. Retorna 204 com headers ecoados
 * apenas se o Origin for permitido; caso contrário 403.
 */
export function handlePreflight(req: Request): Response | null {
  if (req.method !== 'OPTIONS') return null;
  const origin = req.headers.get('origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return new Response(null, { status: 403, headers: securityHeaders });
  }
  return new Response(null, { status: 204, headers: getCorsHeaders(req) });
}

export function createErrorResponse(
  message: string,
  status: number = 400,
  code: string = 'BAD_REQUEST',
  fields?: Array<{ field: string; message: string }>,
  req?: Request,
): Response {
  return new Response(
    JSON.stringify({
      error: {
        code,
        message,
        fields,
      },
    }),
    {
      status,
      headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
    }
  );
}

/** Teto de campos devolvidos: lote grande e inválido não vira resposta gigante. */
const MAX_CAMPOS_DE_ERRO = 50;

/**
 * Formato ÚNICO das falhas de validação (422 `VALIDATION_ERROR`), com ao menos
 * um item em `fields`. Erro do corpo inteiro sai em `body`; campo desconhecido
 * de schema `.strict()` sai com o próprio nome.
 */
export function createValidationErrorResponse(
  zodError: { issues: z.ZodIssue[] },
  req?: Request,
): Response {
  const fields = zodError.issues.flatMap((issue) => {
    const base = issue.path.join('.');
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((chave) => ({
        field: base ? `${base}.${chave}` : chave,
        message: 'Campo não reconhecido',
      }));
    }
    return [{ field: base || 'body', message: issue.message }];
  });

  return createErrorResponse(
    'Erro de validação nos dados fornecidos',
    422,
    'VALIDATION_ERROR',
    fields.slice(0, MAX_CAMPOS_DE_ERRO),
    req,
  );
}

/** Mesma falha 422, para regra de campo que depende de algo fora do schema. */
export function createFieldErrorResponse(field: string, message: string, req?: Request): Response {
  return createErrorResponse(message, 422, 'VALIDATION_ERROR', [{ field, message }], req);
}

const DEFAULT_MAX_PAYLOAD_BYTES = 256 * 1024; // 256 KB

export async function parseJsonBody(
  req: Request,
  maxBytes: number = DEFAULT_MAX_PAYLOAD_BYTES
): Promise<{ body?: unknown; errorResponse?: Response }> {
  const contentLength = req.headers.get('content-length');
  const declaredLength = contentLength ? Number(contentLength) : null;
  if (declaredLength !== null && (!Number.isSafeInteger(declaredLength) || declaredLength < 0)) {
    return {
      errorResponse: createErrorResponse(
        'Content-Length inválido',
        400,
        'INVALID_CONTENT_LENGTH',
        undefined,
        req,
      ),
    };
  }
  if (declaredLength !== null && declaredLength > maxBytes) {
    return {
      errorResponse: createErrorResponse(
        `Payload excede o limite de ${Math.round(maxBytes / 1024)} KB`,
        413,
        'PAYLOAD_TOO_LARGE',
        undefined,
        req,
      ),
    };
  }

  try {
    if (!req.body) {
      return {
        errorResponse: createErrorResponse(
          'JSON inválido ou corpo da requisição ausente',
          400,
          'INVALID_JSON',
          undefined,
          req,
        ),
      };
    }

    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let receivedBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      receivedBytes += value.byteLength;
      if (receivedBytes > maxBytes) {
        // `cancel()` pode aguardar o cancelamento de todos os ramos de um
        // stream tee'd por Request.clone(). Um clone que ainda não foi lido
        // faria a resposta 413 esperar indefinidamente. O limite já foi
        // comprovado; sinalizamos o cancelamento sem bloquear a resposta.
        void reader.cancel().catch(() => undefined);
        return {
          errorResponse: createErrorResponse(
            `Payload excede o limite de ${Math.round(maxBytes / 1024)} KB`,
            413,
            'PAYLOAD_TOO_LARGE',
            undefined,
            req,
          ),
        };
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(receivedBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return { body: parsed };
  } catch {
    return {
      errorResponse: createErrorResponse(
        'JSON inválido ou corpo da requisição ausente',
        400,
        'INVALID_JSON',
        undefined,
        req,
      ),
    };
  }
}

export async function validateRequest<T>(
  req: Request,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  maxBytes: number = DEFAULT_MAX_PAYLOAD_BYTES
): Promise<{ data?: T; errorResponse?: Response }> {
  const { body, errorResponse } = await parseJsonBody(req, maxBytes);
  if (errorResponse) return { errorResponse };

  const result = schema.safeParse(body);
  if (!result.success) {
    return { errorResponse: createValidationErrorResponse(result.error, req) };
  }
  return { data: result.data };
}
