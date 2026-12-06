import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { mockInvoke } = vi.hoisted(() => ({ mockInvoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));
vi.mock('@/lib/csrf', () => ({ csrfHeaders: () => ({ 'x-csrf-token': 'tok' }) }));

import { useExportacaoDados } from '../useExportacaoDados';

const EMPRESA = '11111111-1111-4111-8111-111111111111';

describe('useExportacaoDados (seguranca--0007)', () => {
  beforeEach(() => {
    mockInvoke.mockReset();
    // jsdom não implementa os métodos de download.
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
  });

  it('envia o contrato que a edge valida (action/format/empresaId)', async () => {
    const response = new Response('{"data":[]}', { status: 200 });
    mockInvoke.mockResolvedValue({ data: { data: [], total: 0 }, error: null, response });
    const { result } = renderHook(() => useExportacaoDados());

    await act(async () => {
      await result.current.exportar({ action: 'colaboradores', format: 'json', empresaId: EMPRESA });
    });

    expect(mockInvoke).toHaveBeenCalledWith(
      'exportacao',
      expect.objectContaining({
        body: { action: 'colaboradores', format: 'json', empresaId: EMPRESA },
        headers: { 'x-csrf-token': 'tok' },
      })
    );
    expect(result.current.exportando).toBe(false);
    expect(result.current.erro).toBeNull();
  });

  it('baixa o CSV como texto quando o formato é csv', async () => {
    const response = new Response('\uFEFFNome\r\n"Ana"', {
      status: 200,
      headers: { 'Content-Type': 'text/csv' },
    });
    mockInvoke.mockResolvedValue({ data: '\uFEFFNome', error: null, response });
    const { result } = renderHook(() => useExportacaoDados());

    await act(async () => {
      await result.current.exportar({ action: 'folha', format: 'csv', empresaId: EMPRESA });
    });

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = (URL.createObjectURL as unknown as { mock: { calls: Blob[][] } }).mock.calls[0][0];
    expect(blob.type).toContain('text/csv');
    expect(result.current.erro).toBeNull();
  });

  it('propaga a mensagem de erro da edge e registra em `erro`', async () => {
    const response = new Response(JSON.stringify({ error: { code: 'MFA_REQUIRED', message: 'AAL2 obrigatório' } }), {
      status: 403,
    });
    mockInvoke.mockResolvedValue({ data: null, error: new Error('Edge Function returned a non-2xx'), response });
    const { result } = renderHook(() => useExportacaoDados());

    await act(async () => {
      try {
        await result.current.exportar({ action: 'colaboradores', format: 'csv', empresaId: EMPRESA });
      } catch {
        /* esperado: verificado em result.current.erro abaixo */
      }
    });
    expect(result.current.erro).toBe('AAL2 obrigatório');
    expect(result.current.exportando).toBe(false);
  });
});
