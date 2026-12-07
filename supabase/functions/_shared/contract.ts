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

// QA-057: o modo "dev local" exige sinal POSITIVO de ambiente. Antes ele ligava
// com `!!Deno.env.get("EXTRA_ALLOWED_LOCAL_PORTS")` — bastava DEFINIR a variável
// no projeto de produção para o CORS inteiro passar a aceitar
// `http://localhost:<porta>`, porta de entrada para roubo de sessão. Agora só
// vale quando a URL do Supabase aponta para localhost/127.0.0.1 ou quando
// `DP_ENV=local`/`SUPABASE_ENV=local` está explícito.
/**
 * QA-057: regra pura, separada das constantes de módulo para poder ser testada
 * sem `--allow-read` e sem recarregar o módulo. Antes o modo local ligava com
 * `!!Deno.env.get("EXTRA_ALLOWED_LOCAL_PORTS")`; agora exige sinal POSITIVO.
 */
export function decidirAmbienteLocal(
  supabaseUrl: string,
  dpEnv?: string,
  supabaseEnv?: string,
): boolean {
  return (
    supabaseUrl.includes('localhost') ||
    supabaseUrl.includes('127.0.0.1') ||
    dpEnv === 'local' ||
    supabaseEnv === 'local'
  );
}

/**
 * QA-057: `EXTRA_ALLOWED_ORIGINS` só vale em ambiente local. Em produção a
 * allowlist é fechada — uma variável a mais não pode ampliar quem fala com as
 * 68 funções.
 */
export function decidirOrigensExtras(local: boolean, valor?: string): string[] {
  if (!local) return [];
  return (valor ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

const _supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const IS_LOCAL_DEV = decidirAmbienteLocal(
  _supabaseUrl,
  Deno.env.get('DP_ENV'),
  Deno.env.get('SUPABASE_ENV'),
);

// EXTRA_ALLOWED_ORIGINS permite adicionar origens via env sem alterar código.
// Formato: lista separada por vírgulas, ex: "https://app.exemplo.com,https://staging.exemplo.com"
const _extraOrigins = decidirOrigensExtras(IS_LOCAL_DEV, Deno.env.get('EXTRA_ALLOWED_ORIGINS'));

const ALLOWED_ORIGINS = [
  // Origem canônica. Origens adicionais só entram por configuração explícita
  // porque módulos legados ainda consomem o objeto CORS estático.
  'https://departamento-pessoal-v3.vercel.app',
  ..._extraOrigins,
];

// Localhost: permite qualquer porta via EXTRA_ALLOWED_LOCAL_PORTS env (ex: "8081,5173").
// A variável só escolhe QUAIS portas valem; ela não liga o modo local (QA-057).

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

export function createValidationErrorResponse(zodError: z.ZodError, req?: Request): Response {
  const fields = zodError.errors.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
  }));

  return createErrorResponse(
    'Erro de validação nos dados fornecidos',
    422,
    'VALIDATION_ERROR',
    fields,
    req,
  );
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
  schema: z.Schema<T>,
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
