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
});
