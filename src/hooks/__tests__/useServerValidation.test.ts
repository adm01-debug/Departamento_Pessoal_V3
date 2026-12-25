import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { toast } from 'sonner';
import { useServerValidation } from '../useServerValidation';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

describe('useServerValidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ href: '' } as never);
  });

  it('returns handleServerError function', () => {
    const { result } = renderHook(() => useServerValidation());
    expect(typeof result.current.handleServerError).toBe('function');
  });

  it('shows generic toast for unknown error', () => {
    const { result } = renderHook(() => useServerValidation());
    result.current.handleServerError(new Error('Something went wrong'));
    expect(toast.error).toHaveBeenCalled();
  });

  it('handles VALIDATION_ERROR with field errors', () => {
    const { result } = renderHook(() => useServerValidation());
    const setError = vi.fn();

    const error = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Campos inválidos',
        fields: [
          { field: 'nome', message: 'Nome obrigatório' },
          { field: 'cpf', message: 'CPF inválido' },
        ],
      },
    };

    const handled = result.current.handleServerError({ data: error }, setError);

    expect(handled).toBe(true);
    expect(setError).toHaveBeenCalledTimes(2);
    expect(setError).toHaveBeenCalledWith('nome', { type: 'server', message: 'Nome obrigatório' });
    expect(setError).toHaveBeenCalledWith('cpf', { type: 'server', message: 'CPF inválido' });
    expect(toast.error).toHaveBeenCalledWith('Verifique os campos destacados no formulário.');
  });

  it('handles TIMEOUT_ERROR', () => {
    const { result } = renderHook(() => useServerValidation());

    const error = {
      error: { code: 'TIMEOUT_ERROR', message: 'Timeout' },
    };

    const handled = result.current.handleServerError({ data: error });

    expect(handled).toBe(true);
    expect(toast.error).toHaveBeenCalled();
  });

  it('handles HTTP 504 status', () => {
    const { result } = renderHook(() => useServerValidation());

    const handled = result.current.handleServerError({ status: 504 });

    expect(handled).toBe(true);
    expect(toast.error).toHaveBeenCalled();
  });

  it('timeout toast não oferece ação que leve a rota inexistente', () => {
    const { result } = renderHook(() => useServerValidation());

    result.current.handleServerError({ status: 504 });

    expect(toast.error).toHaveBeenCalledWith(
      'O servidor demorou muito para responder. Tente novamente em alguns instantes.'
    );
  });

  it('handles 401 status', () => {
    const { result } = renderHook(() => useServerValidation());

    const handled = result.current.handleServerError({ status: 401 });

    expect(handled).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Sessão expirada'));
  });

  it('handles 403 status', () => {
    const { result } = renderHook(() => useServerValidation());

    const handled = result.current.handleServerError({ status: 403 });

    expect(handled).toBe(true);
    expect(toast.error).toHaveBeenCalled();
  });

  it('falls back to error message from response data', () => {
    const { result } = renderHook(() => useServerValidation());

    const error = {
      response: { data: { error: { code: 'UNKNOWN', message: 'Erro específico' } } },
    };

    result.current.handleServerError(error);
    expect(toast.error).toHaveBeenCalledWith('Erro específico');
  });

  it('uses default message when error has no message', () => {
    const { result } = renderHook(() => useServerValidation());

    result.current.handleServerError({});
    expect(toast.error).toHaveBeenCalledWith('Ocorreu um erro inesperado.');
  });

  it('returns false for non-specifically-handled errors', () => {
    const { result } = renderHook(() => useServerValidation());

    const handled = result.current.handleServerError({ message: 'generic' });
    expect(handled).toBe(false);
  });
});

describe('useServerValidation — erro de edge function', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mapeia 422 de FunctionsHttpError para setError de cada campo', () => {
    const { result } = renderHook(() => useServerValidation());
    const setError = vi.fn();
    const err = new Error('Edge Function returned a non-2xx status code');
    Object.assign(err, {
      context: {
        status: 422,
        body: JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Dados inválidos',
            fields: [{ field: 'nome', message: 'obrigatório' }],
          },
        }),
      },
    });
    expect(result.current.handleServerError(err, setError as never)).toBe(true);
    expect(setError).toHaveBeenCalledWith('nome', { type: 'server', message: 'obrigatório' });
  });

  it('trata 504 pelo status do context', () => {
    const { result } = renderHook(() => useServerValidation());
    const err = Object.assign(new Error('x'), { context: { status: 504, body: '' } });
    expect(result.current.handleServerError(err)).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/demorou muito/i));
  });
});

describe('useServerValidation x EdgeFunctionInvokeError', () => {
  beforeEach(() => vi.clearAllMocks());

  /**
   * Regressão: `handleInvoke` abre o corpo do 422 e entrega `code`/`fields` na
   * própria instância do erro, não aninhados em `error`. Antes desta correção
   * esse formato caía no fallback e nenhum campo era destacado.
   */
  const erroDaEdge = (fields?: Array<{ field: string; message: string }>) =>
    Object.assign(new Error('Erro de validação nos dados fornecidos'), {
      name: 'EdgeFunctionInvokeError',
      status: 422,
      code: 'VALIDATION_ERROR',
      fields,
    });

  it('destaca os campos do 422 vindo de EdgeFunctionInvokeError', () => {
    const { result } = renderHook(() => useServerValidation());
    const setError = vi.fn();

    const handled = result.current.handleServerError(
      erroDaEdge([
        { field: 'empresa_id', message: 'empresa_id obrigatório' },
        { field: 'competencia', message: 'Formato esperado AAAA-MM' },
      ]),
      setError
    );

    expect(handled).toBe(true);
    expect(setError).toHaveBeenCalledTimes(2);
    expect(setError).toHaveBeenCalledWith('empresa_id', {
      type: 'server',
      message: 'empresa_id obrigatório',
    });
    expect(setError).toHaveBeenCalledWith('competencia', {
      type: 'server',
      message: 'Formato esperado AAAA-MM',
    });
    expect(toast.error).toHaveBeenCalledWith('Verifique os campos destacados no formulário.');
  });

  it('sem fields, mostra a mensagem do servidor em vez de fingir campo destacado', () => {
    const { result } = renderHook(() => useServerValidation());
    const setError = vi.fn();

    const handled = result.current.handleServerError(erroDaEdge(undefined), setError);

    expect(handled).toBe(false);
    expect(setError).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Erro de validação nos dados fornecidos');
  });

  it('o corpo aninhado continua tendo precedência sobre os campos da instância', () => {
    const { result } = renderHook(() => useServerValidation());
    const setError = vi.fn();

    result.current.handleServerError(
      {
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'da_instancia', message: 'nao deveria vencer' }],
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Campos inválidos',
            fields: [{ field: 'do_corpo', message: 'este vence' }],
          },
        },
      },
      setError
    );

    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith('do_corpo', { type: 'server', message: 'este vence' });
  });
});
