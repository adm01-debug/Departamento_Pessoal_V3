import type { FieldValues, UseFormSetError, Path } from 'react-hook-form';
import { toast } from 'sonner';

interface ValidationErrorField {
  field: string;
  message: string;
}

interface ServerErrorResponse {
  error: {
    code: string;
    message: string;
    fields?: ValidationErrorField[];
  };
}

export function useServerValidation<T extends FieldValues>() {
  const handleServerError = (error: unknown, setError?: UseFormSetError<T>) => {
    // Check if it's a standard error response from our contract
    // ui-ux-desi-0004: FunctionsHttpError traz o corpo em `context` (Response) —
    // `context.json()` já resolvido no `body` de algumas versões. Considera também ali.
    const raw = error as {
      response?: { data?: unknown };
      data?: unknown;
      status?: number;
      context?: { status?: number; body?: unknown };
    };
    let contextBody = raw?.context?.body;
    if (typeof contextBody === 'string') {
      try {
        contextBody = JSON.parse(contextBody);
      } catch {
        contextBody = undefined;
      }
    }
    const serverError = (raw?.response?.data || raw?.data || contextBody || raw) as {
      error?: { code?: string; message?: string; fields?: ValidationErrorField[] };
      message?: string;
      status?: number;
    };

    // `EdgeFunctionInvokeError` (services/edgeFunctionsService.ts) já abriu o
    // corpo do 422 e expõe `code`/`fields` na própria instância, não aninhados
    // em `error`. Sem este ramo o erro caía no fallback e o formulário só via
    // um toast genérico, mesmo com a edge function devolvendo os campos.
    const planoCode =
      typeof (raw as { code?: unknown })?.code === 'string' ? (raw as { code: string }).code : undefined;
    const planoFields = Array.isArray((raw as { fields?: unknown })?.fields)
      ? (raw as { fields: ValidationErrorField[] }).fields
      : undefined;

    const errorCode = serverError?.error?.code ?? planoCode;
    const campos = serverError?.error?.fields ?? planoFields;
    const errorMessage = serverError?.error?.message || serverError?.message || 'Ocorreu um erro inesperado.';

    // 1. Validation Errors (422)
    if (errorCode === 'VALIDATION_ERROR' && campos && setError) {
      campos.forEach((err: ValidationErrorField) => {
        setError(err.field as Path<T>, {
          type: 'server',
          message: err.message,
        });
      });

      toast.error('Verifique os campos destacados no formulário.');
      return true;
    }

    // 2. Timeout Errors (504)
    if (errorCode === 'TIMEOUT_ERROR' || raw?.status === 504 || raw?.context?.status === 504) {
      toast.error('O servidor demorou muito para responder. Tente novamente em alguns instantes.');
      return true;
    }

    // 3. Security/Auth Errors (401/403)
    const status = raw?.status ?? raw?.context?.status;
    if (status === 401 || status === 403) {
      toast.error('Sessão expirada ou sem permissão. Por favor, faça login novamente.');
      return true;
    }

    // Fallback for other errors
    toast.error(errorMessage);
    return false;
  };

  return { handleServerError };
}
