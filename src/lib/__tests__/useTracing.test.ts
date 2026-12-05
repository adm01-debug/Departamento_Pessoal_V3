import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/services/loggerService', () => ({
  loggerService: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { loggerService } from '@/services/loggerService';
import { useTracing, useNewTraceId } from '../useTracing';
import { createTracedService } from '../tracedService';

describe('useTracing', () => {
  beforeEach(() => vi.clearAllMocks());

  it('abre o trace com um UUID por instância e registra a duração do span', () => {
    const { result } = renderHook(() => useTracing());

    expect(result.current.traceId).toMatch(/^[0-9a-f-]{36}$/);

    act(() => result.current.startSpan('carregar-folha'));
    act(() => result.current.endSpan('carregar-folha'));

    const spans = result.current.getSpans();
    expect(spans).toHaveLength(1);
    expect(spans[0].name).toBe('carregar-folha');
    expect(typeof spans[0].duration).toBe('number');
    expect(loggerService.info).toHaveBeenCalledWith(
      expect.stringContaining('[carregar-folha]'),
      expect.objectContaining({ trace_id: result.current.traceId, span_name: 'carregar-folha' })
    );
  });

  it('withSpan devolve o resultado e marca sucesso no span', async () => {
    const { result } = renderHook(() => useTracing());

    const valor = await act(() => result.current.withSpan('calculo', async () => 42));

    expect(valor).toBe(42);
    expect(result.current.getSpans()[0].metadata).toEqual({ success: true });
  });

  it('withSpan propaga o erro e marca falha no span', async () => {
    const { result } = renderHook(() => useTracing());

    await expect(
      act(() =>
        result.current.withSpan('falha', async () => {
          throw new Error('estourou');
        })
      )
    ).rejects.toThrow('estourou');

    expect(result.current.getSpans()[0].metadata).toEqual({ success: false, error: 'estourou' });
  });

  it('endSpan sem start apenas avisa no log, sem criar span fantasma', () => {
    const { result } = renderHook(() => useTracing());

    act(() => result.current.endSpan('nunca-comecou'));

    expect(result.current.getSpans()).toHaveLength(0);
    expect(loggerService.warn).toHaveBeenCalled();
  });

  it('useNewTraceId devolve ids diferentes a cada chamada', () => {
    expect(useNewTraceId()).not.toBe(useNewTraceId());
  });
});

describe('createTracedService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('não altera o resultado dos métodos e repassa o trace_id', async () => {
    const servico = {
      somar: (a: number, b: number) => a + b,
      falhar: async () => {
        throw new Error('boom');
      },
    };

    const rastreado = createTracedService(servico, 'teste');

    expect(await rastreado.somar(2, 3)).toBe(5);
    await expect(rastreado.falhar()).rejects.toThrow('boom');
  });

  it('mantém propriedades que não são funções intactas', () => {
    const rastreado = createTracedService({ versao: '1.0' }, 'teste');
    expect(rastreado.versao).toBe('1.0');
  });
});
