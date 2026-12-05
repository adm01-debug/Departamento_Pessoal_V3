import { describe, it, expect, vi } from 'vitest';

const useGenericCrud = vi.fn(() => ({ items: [], isLoading: false }));
vi.mock('../useGenericCrud', () => ({ useGenericCrud: (o: unknown) => useGenericCrud(o) }));
vi.mock('../useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/services/departamentoService', () => ({ departamentoService: {} }));

import { useDepartamentos } from '../useDepartamentos';

function filtrosDaUltimaChamada(): Record<string, unknown> {
  const chamada = useGenericCrud.mock.calls.at(-1) as unknown as [{ filters: Record<string, unknown> }];
  return chamada[0].filters;
}

describe('useDepartamentos (QA 169)', () => {
  it('sem `apenasAtivos` a tela administrativa continua vendo os inativos', () => {
    useDepartamentos();
    expect(filtrosDaUltimaChamada()).toEqual({ empresa_id: 'emp-1' });
  });

  it('`apenasAtivos: true` acrescenta `ativo: true` aos filtros', () => {
    useDepartamentos({ pageSize: 100, apenasAtivos: true });
    expect(filtrosDaUltimaChamada()).toEqual({ empresa_id: 'emp-1', ativo: true });
  });
});
