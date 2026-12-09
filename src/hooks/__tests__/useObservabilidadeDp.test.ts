import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface Consulta {
  tabela: string;
  select: string;
  limite: number | null;
}

const { mockFrom, consultas, respostas } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  consultas: { value: [] as Consulta[] },
  respostas: {
    dp_security_advisors: { data: [] as unknown[], error: null as unknown },
    dp_slow_queries: { data: [] as unknown[], error: null as unknown },
  },
}));

vi.mock('@/integrations/supabase/client.base', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isReady: true, isAdmin: true }) }));

import { useObservabilidadeDp, LIMITE_QUERIES_LENTAS } from '../useObservabilidadeDp';

const ADVISORS = [
  { category: 'FUNCTION_NO_COMMENT', object_name: 'dp_run_retention', severity: 'LOW', fix_sql: 'COMMENT ...' },
  { category: 'RLS_DISABLED', object_name: 'dp_nova', severity: 'HIGH', fix_sql: 'ALTER TABLE ...' },
];

const LENTAS = [
  {
    query_snippet: 'select * from colaboradores',
    calls: 10,
    avg_ms: 180.5,
    total_ms: 1805,
    stddev_ms: 12,
    rows: 300,
    cache_hit_pct: 92.4,
  },
];

/** Construtor PostgREST de mentira: a resposta sai no `select` ou no `limit`. */
function construtor(tabela: 'dp_security_advisors' | 'dp_slow_queries'): Record<string, unknown> {
  const consulta: Consulta = { tabela, select: '', limite: null };
  consultas.value.push(consulta);
  const resolver = () => Promise.resolve(respostas[tabela]);
  const alvo: Record<string, unknown> = {
    select: (colunas: string) => {
      consulta.select = colunas;
      // `dp_security_advisors` não leva `limit`: o await cai no select.
      return tabela === 'dp_security_advisors' ? resolver() : alvo;
    },
    limit: (n: number) => {
      consulta.limite = n;
      return resolver();
    },
  };
  return alvo;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.clearAllMocks();
  consultas.value = [];
  respostas.dp_security_advisors = { data: ADVISORS, error: null };
  respostas.dp_slow_queries = { data: LENTAS, error: null };
  mockFrom.mockImplementation((tabela: string) => construtor(tabela as 'dp_security_advisors'));
});

describe('useObservabilidadeDp', () => {
  it('lê as duas views e ordena os advisors por risco', async () => {
    const { result } = renderHook(() => useObservabilidadeDp(), { wrapper });
    await waitFor(() => expect(result.current.advisors).toHaveLength(2));

    expect(consultas.value.map((c) => c.tabela).sort()).toEqual(['dp_security_advisors', 'dp_slow_queries']);
    expect(result.current.advisors[0].object_name).toBe('dp_nova');
    expect(result.current.advisorsAltos).toBe(1);
    expect(consultas.value.find((c) => c.tabela === 'dp_slow_queries')?.limite).toBe(LIMITE_QUERIES_LENTAS);
  });

  it('acusa o gatilho rls_auto_enable quando há tabela dp_* sem RLS', async () => {
    const { result } = renderHook(() => useObservabilidadeDp(), { wrapper });
    await waitFor(() => expect(result.current.advisors).toHaveLength(2));
    expect(result.current.gatilhoRls).toMatchObject({ tabelasSemRls: 1, coerente: false });
  });

  it('sem advisor de RLS o efeito do gatilho é coerente', async () => {
    respostas.dp_security_advisors = { data: [ADVISORS[0]], error: null };
    const { result } = renderHook(() => useObservabilidadeDp(), { wrapper });
    await waitFor(() => expect(result.current.advisors).toHaveLength(1));
    expect(result.current.gatilhoRls.coerente).toBe(true);
    expect(result.current.advisorsAltos).toBe(0);
  });

  it('traz as consultas lentas com média e cache', async () => {
    const { result } = renderHook(() => useObservabilidadeDp(), { wrapper });
    await waitFor(() => expect(result.current.queriesLentas).toHaveLength(1));
    expect(result.current.queriesLentas[0]).toMatchObject({ avg_ms: 180.5, cache_hit_pct: 92.4 });
  });

  it('falha de leitura de uma view não derruba nem falsifica a outra', async () => {
    respostas.dp_slow_queries = { data: [], error: { message: 'permission denied', code: '42501' } };
    const { result } = renderHook(() => useObservabilidadeDp(), { wrapper });
    await waitFor(() => expect(result.current.queriesLentasErro).toBeTruthy());
    expect(result.current.advisors).toHaveLength(2);
    expect(result.current.advisorsErro).toBeNull();
    expect(result.current.queriesLentas).toHaveLength(0);
  });

  it('não expõe caminho de escrita', () => {
    const { result } = renderHook(() => useObservabilidadeDp(), { wrapper });
    for (const chave of Object.keys(result.current)) {
      expect(chave).not.toMatch(/criar|editar|excluir|salvar|insert|update|delete|upsert|aplicar/i);
    }
  });
});
