import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFrom = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (t: string) => mockFrom(t) } }));

const { feriadoService } = await import('@/services/feriadoService');

function chain(result: { data?: unknown; error?: unknown }) {
  const c: Record<string, unknown> = {
    select: () => c,
    order: () => c,
    or: () => c,
    gte: () => c,
    lte: () => c,
    eq: () => c,
    insert: () => c,
    update: () => c,
    delete: () => c,
    then: (res: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null, ...result }).then(res),
  };
  return c;
}

describe('feriadoService', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockFrom.mockReturnValue(chain({ error: null }));
  });

  it('listar filtra no banco por próprios + nacionais e não devolve os de outra empresa', async () => {
    const c = chain({
      data: [
        { id: '1', data: '2026-01-01', empresa_id: null },
        { id: '2', data: '2026-02-17', empresa_id: 'emp-1' },
      ],
    });
    const orSpy = vi.fn(() => c);
    (c as Record<string, unknown>).or = orSpy;
    mockFrom.mockReturnValueOnce(c);
    const r = await feriadoService.listar('emp-1');
    expect(orSpy).toHaveBeenCalledWith('empresa_id.eq.emp-1,empresa_id.is.null');
    expect(r.map((f) => f.id)).toEqual(['1', '2']);
  });

  it('listar sem empresa falha em vez de vazar feriados de todos os tenants', async () => {
    await expect(feriadoService.listar(null)).rejects.toThrow();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('listarNoPeriodo devolve o lugar de cada feriado e só os nacionais sem empresa', async () => {
    mockFrom.mockReturnValueOnce(
      chain({
        data: [
          { data: '2026-01-01', uf: null, cidade: null, empresa_id: null },
          { data: '2026-01-20', uf: 'GO', cidade: 'Rio Verde', empresa_id: 'emp-1' },
          { data: '2026-01-25', empresa_id: 'emp-2' },
        ],
      })
    );
    expect(await feriadoService.listarNoPeriodo('emp-1', '2026-01-01', '2026-01-31')).toEqual([
      { data: '2026-01-01', uf: null, cidade: null },
      { data: '2026-01-20', uf: 'GO', cidade: 'Rio Verde' },
    ]);
    mockFrom.mockReturnValueOnce(
      chain({
        data: [
          { data: '2026-01-01', uf: null, cidade: null, empresa_id: null },
          { data: '2026-01-20', uf: 'GO', cidade: 'Rio Verde', empresa_id: 'emp-1' },
        ],
      })
    );
    expect(await feriadoService.listarNoPeriodo(null, '2026-01-01', '2026-01-31')).toEqual([
      { data: '2026-01-01', uf: null, cidade: null },
    ]);
  });

  it('excluir e atualizar sempre filtram pela empresa do usuário', async () => {
    const c = chain({ error: null });
    const eq = vi.fn(() => c);
    (c as { eq: unknown }).eq = eq;
    mockFrom.mockReturnValueOnce(c);
    await feriadoService.excluir('f-1', 'emp-1');
    expect(eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
    await expect(feriadoService.excluir('f-1', '')).rejects.toThrow();
    await expect(feriadoService.atualizar('f-1', { descricao: 'x' }, '')).rejects.toThrow();
  });
});
