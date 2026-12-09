import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useLocalStorage } from '../useLocalStorage';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/services/loggerService', () => ({ loggerService: { error: vi.fn() } }));

beforeEach(() => {
  window.localStorage.clear();
});

describe('useLocalStorage', () => {
  // Item outros-0434: dois setters funcionais no mesmo tick partiam do mesmo
  // valor do closure e o segundo apagava o incremento do primeiro.
  it('acumula setters funcionais disparados no mesmo tick', async () => {
    const { result } = renderHook(() => useLocalStorage<number>('teste-contador', 0));

    act(() => {
      result.current[1]((v) => v + 1);
      result.current[1]((v) => v + 1);
    });

    await waitFor(() => expect(result.current[0]).toBe(2));
    expect(window.localStorage.getItem('teste-contador')).toBe('2');
  });

  it('grava valor direto e persiste', async () => {
    const { result } = renderHook(() => useLocalStorage<string>('teste-valor', ''));
    act(() => result.current[1]('abc'));
    await waitFor(() => expect(result.current[0]).toBe('abc'));
    expect(window.localStorage.getItem('teste-valor')).toBe('"abc"');
  });

  // Contrato de leitura/gravação/remoção/sincronização do hook. Resgatado da
  // PR #1090 (fechada sem merge): a implementação atual já cobre tudo isto, mas
  // só os dois casos acima estavam provados na main.
  it('devolve o valor inicial quando a chave não existe', () => {
    const { result } = renderHook(() => useLocalStorage('test-key', 'default'));
    expect(result.current[0]).toBe('default');
  });

  it('devolve o valor gravado quando a chave existe', () => {
    window.localStorage.setItem('test-key', JSON.stringify('stored'));
    const { result } = renderHook(() => useLocalStorage('test-key', 'default'));
    expect(result.current[0]).toBe('stored');
  });

  it('grava e atualiza o estado', async () => {
    const { result } = renderHook(() => useLocalStorage('test-key', 0));
    act(() => result.current[1](42));
    await waitFor(() => expect(result.current[0]).toBe(42));
    expect(JSON.parse(window.localStorage.getItem('test-key')!)).toBe(42);
  });

  it('aceita updater funcional', async () => {
    const { result } = renderHook(() => useLocalStorage('count', 0));
    act(() => result.current[1]((prev) => prev + 10));
    await waitFor(() => expect(result.current[0]).toBe(10));
    expect(window.localStorage.getItem('count')).toBe('10');
  });

  it('remove o valor e volta ao inicial', async () => {
    window.localStorage.setItem('test-key', JSON.stringify('stored'));
    const { result } = renderHook(() => useLocalStorage('test-key', 'initial'));

    act(() => result.current[2]());

    await waitFor(() => expect(result.current[0]).toBe('initial'));
    expect(window.localStorage.getItem('test-key')).toBeNull();
  });

  it('grava objeto complexo e lê de volta igual', async () => {
    const obj = { name: 'João', age: 30 };
    const { result } = renderHook(() => useLocalStorage<typeof obj | null>('obj-key', null));

    act(() => result.current[1](obj));

    await waitFor(() => expect(result.current[0]).toEqual(obj));
  });

  it('grava array e lê de volta igual', async () => {
    const { result } = renderHook(() => useLocalStorage<number[]>('arr-key', []));

    act(() => result.current[1]([1, 2, 3]));

    await waitFor(() => expect(result.current[0]).toEqual([1, 2, 3]));
  });

  it('sincroniza com outra aba pelo evento de storage', async () => {
    const { result } = renderHook(() => useLocalStorage('shared-key', 'original'));

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'shared-key', newValue: JSON.stringify('from-other-tab') })
      );
    });

    await waitFor(() => expect(result.current[0]).toBe('from-other-tab'));
  });

  it('ignora evento de storage de outra chave', async () => {
    const { result } = renderHook(() => useLocalStorage('my-key', 'original'));

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'other-key', newValue: JSON.stringify('should-not-update') })
      );
    });

    expect(result.current[0]).toBe('original');
  });

  it('cai no valor inicial quando o JSON gravado é inválido', () => {
    window.localStorage.setItem('bad-json', '{not valid json}');
    const { result } = renderHook(() => useLocalStorage('bad-json', 'fallback'));
    expect(result.current[0]).toBe('fallback');
  });

  it('dispara evento de storage ao gravar, para irmãos sincronizarem', async () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    const { result } = renderHook(() => useLocalStorage('event-key', ''));

    act(() => result.current[1]('new-value'));

    await waitFor(() =>
      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'storage', key: 'event-key' })
      )
    );
    dispatchSpy.mockRestore();
  });
});
