const INTERNAL_PATTERNS = [
  /violates? (row.level|check|foreign key|unique) constraint/i,
  /relation ".*" does not exist/i,
  /column ".*" (does not exist|of relation)/i,
  /permission denied for (table|schema|function)/i,
  /new row violates row-level security/i,
  /duplicate key value violates unique constraint/i,
  /function .* does not exist/i,
  /at character \d+/i,
  /DETAIL:|HINT:|CONTEXT:/i,
  /supabase/i,
  /postgresql?/i,
  /syntax error at or near/i,
];

const USER_FRIENDLY_MESSAGES: Record<string, string> = {
  duplicate: 'Este registro já existe no sistema.',
  permission: 'Você não tem permissão para esta operação.',
  not_found: 'Registro não encontrado.',
  rls: 'Acesso negado pela política de segurança.',
};

/**
 * Extrai uma mensagem legível de qualquer formato de erro.
 *
 * Erros vindos do PostgREST/Edge Functions chegam como objetos simples
 * (`{ message, details, hint, code }`), não como instâncias de `Error`.
 * Usar `String(obj)` nesses casos produzia o inútil "[object Object]".
 */
function extractMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error !== null && typeof error === 'object') {
    const candidate = error as Record<string, unknown>;
    // ui-ux-desi-0004: `supabase.functions.invoke` rejeita com FunctionsHttpError,
    // cuja `message` é sempre "Edge Function returned a non-2xx status code" — o
    // corpo real ({ error: { code, message, fields } }) fica em `context`. Sem isto
    // toda edge que retorna 400/422/504 vira mensagem genérica. Por isso `context`
    // é lido antes da `message` do próprio Error.
    const ctx = candidate.context;
    if (ctx && typeof ctx === 'object') {
      const body = (ctx as { body?: unknown }).body;
      if (typeof body === 'string' && body.trim()) {
        try {
          const parsed = extractMessage(JSON.parse(body));
          if (parsed) return parsed;
        } catch {
          // corpo não-JSON: tratado como texto plano abaixo
        }
        return body;
      }
      if (body && typeof body === 'object') {
        const fromBody = extractMessage(body);
        if (fromBody) return fromBody;
      }
    }
    if (error instanceof Error) return error.message;
    for (const key of ['message', 'error_description', 'error', 'details', 'hint'] as const) {
      const value = candidate[key];
      if (typeof value === 'string' && value.trim()) return value;
      // `error` pode ser aninhado (ex.: `{ error: { message } }`).
      if (value && typeof value === 'object') {
        const nested = (value as Record<string, unknown>).message;
        if (typeof nested === 'string' && nested.trim()) return nested;
      }
    }
    return '';
  }
  return String(error);
}

export function safeErrorMessage(error: unknown, fallback = 'Ocorreu um erro. Tente novamente.'): string {
  if (!error) return fallback;

  const msg = extractMessage(error);
  if (!msg) return fallback;

  if (/duplicate key/i.test(msg)) return USER_FRIENDLY_MESSAGES.duplicate;
  if (/permission denied/i.test(msg)) return USER_FRIENDLY_MESSAGES.permission;
  if (/row-level security/i.test(msg)) return USER_FRIENDLY_MESSAGES.rls;

  if (INTERNAL_PATTERNS.some((p) => p.test(msg))) {
    return fallback;
  }

  if (msg.length > 200) return msg.slice(0, 200) + '…';

  return msg;
}
