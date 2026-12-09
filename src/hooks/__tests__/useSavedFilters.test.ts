/**
 * Testes do hook de filtros salvos (etapa 237).
 *
 * Cobre o que o hook garante acima do servico:
 *  1. sem usuario logado nao consulta nada (a tabela e por user_id);
 *  2. filtra por `entity_type` — o servico lista todos os filtros do usuario,
 *     de todas as telas;
 *  3. `filtroPadrao` e o unico com is_default, e `filters` nulo vira {};
 *  4. 23505 (nome repetido, unique_filter_name_per_user_entity) vira mensagem
 *     de tela, nao o texto cru do Postgres;
 *  5. definirPadrao manda UM update — a exclusividade e do banco.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { wrapper } from '@/test/queryWrapper';
import { useSavedFilters } from '@/hooks/useSavedFilters';

const auth = { user: { id: 'user-1' } as { id: string } | null };
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

const { listar, criar, atualizar, excluir, definirPadrao } = vi.hoisted(() => ({
  listar: vi.fn(),
  criar: vi.fn(),
  atualizar: vi.fn(),
  excluir: vi.fn(),
  definirPadrao: vi.fn(),
}));
vi.mock('@/services/tabelas/adminService', () => ({
  savedFiltersService: { listar, criar, atualizar, excluir, definirPadrao },
}));

const erros: string[] = [];
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: (m: string) => erros.push(m) },
}));

const LINHAS = [
  {
    id: 'f1',
    user_id: 'user-1',
    entity_type: 'colaboradores',
    name: 'Ativos',
    filters: { status: 'ativo' },
    is_default: false,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'f2',
    user_id: 'user-1',
    entity_type: 'colaboradores',
    name: 'Padrao',
    filters: null,
    is_default: true,
    created_at: '2026-12-02T00:00:00Z',
    updated_at: '2026-12-02T00:00:00Z',
  },
  {
    id: 'f3',
    user_id: 'user-1',
    entity_type: 'ferias',
    name: 'De outra tela',
    filters: { vencendo: true },
    is_default: true,
    created_at: '2026-12-03T00:00:00Z',
    updated_at: '2026-12-03T00:00:00Z',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  erros.length = 0;
  auth.user = { id: 'user-1' };
  listar.mockResolvedValue(LINHAS);
});

describe('useSavedFilters', () => {
  it('sem usuario logado nao chama o servico', async () => {
    auth.user = null;
    const { result } = renderHook(() => useSavedFilters('colaboradores'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(listar).not.toHaveBeenCalled();
    expect(result.current.filtros).toEqual([]);
    expect(result.current.filtroPadrao).toBeNull();
  });

  it('filtra pela entidade da tela e normaliza filters nulo', async () => {
    const { result } = renderHook(() => useSavedFilters('colaboradores'), { wrapper });
    await waitFor(() => expect(result.current.filtros).toHaveLength(2));
    expect(listar).toHaveBeenCalledWith('user-1');
    expect(result.current.filtros.map((f) => f.id)).toEqual(['f1', 'f2']);
    expect(result.current.filtroPadrao?.id).toBe('f2');
    expect(result.current.filtroPadrao?.filters).toEqual({});
  });

  it('a outra tela ve o padrao dela, nao o de colaboradores', async () => {
    const { result } = renderHook(() => useSavedFilters('ferias'), { wrapper });
    await waitFor(() => expect(result.current.filtros).toHaveLength(1));
    expect(result.current.filtroPadrao?.id).toBe('f3');
  });

  it('traduz 23505 (nome repetido) em mensagem de tela', async () => {
    const e = Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
    criar.mockRejectedValue(e);
    const { result } = renderHook(() => useSavedFilters('colaboradores'), { wrapper });
    await waitFor(() => expect(result.current.filtros).toHaveLength(2));

    await act(async () => {
      result.current.salvarFiltro({ name: 'Ativos', filters: { status: 'ativo' } });
    });
    await waitFor(() => expect(erros).toContain('Já existe um filtro com esse nome nesta tela'));
  });

  it('definirPadrao delega ao servico com id e usuario', async () => {
    definirPadrao.mockResolvedValue(undefined);
    const { result } = renderHook(() => useSavedFilters('colaboradores'), { wrapper });
    await waitFor(() => expect(result.current.filtros).toHaveLength(2));

    await act(async () => {
      result.current.definirPadrao('f1');
    });
    await waitFor(() => expect(definirPadrao).toHaveBeenCalledWith('f1', 'user-1'));
    expect(definirPadrao).toHaveBeenCalledTimes(1);
  });

  it('salvar manda user_id e entity_type da tela', async () => {
    criar.mockResolvedValue(undefined);
    const { result } = renderHook(() => useSavedFilters('colaboradores'), { wrapper });
    await waitFor(() => expect(result.current.filtros).toHaveLength(2));

    await act(async () => {
      result.current.salvarFiltro({ name: 'Novo', filters: { status: 'ferias' }, is_default: true });
    });
    await waitFor(() =>
      expect(criar).toHaveBeenCalledWith({
        user_id: 'user-1',
        entity_type: 'colaboradores',
        name: 'Novo',
        filters: { status: 'ferias' },
        is_default: true,
      })
    );
  });
});
