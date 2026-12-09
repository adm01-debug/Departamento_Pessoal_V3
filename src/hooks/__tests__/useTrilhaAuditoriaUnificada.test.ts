import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * A trilha de auditoria é SOMENTE LEITURA pela interface. Isso é provado de
 * três formas independentes, porque é a regra que mais importa aqui:
 *  1. o cliente Supabase mockado EXPLODE se alguém chamar insert/update/
 *     delete/upsert/rpc — o teste falha na hora;
 *  2. a API devolvida pelo hook não tem nenhuma função de escrita;
 *  3. varredura estática do hook e da página: nenhum verbo de escrita aparece
 *     no código que serve a trilha (pega quem adicionar escrita depois).
 */

interface ConsultaRegistrada {
  tabela: string;
  select: string;
  filtros: string[];
  limite: number | null;
}

const { mockFrom, registro, resposta, metodosProibidos } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  registro: { value: [] as ConsultaRegistrada[] },
  resposta: { value: [] as unknown[], erro: null as unknown },
  metodosProibidos: { value: [] as string[] },
}));

/** Qualquer método de escrita tocado é registrado E derruba o teste. */
function proibir(nome: string): never {
  metodosProibidos.value.push(nome);
  throw new Error(`caminho de escrita na trilha de auditoria: ${nome}`);
}

vi.mock('@/integrations/supabase/client.base', () => ({
  supabase: {
    from: mockFrom,
    rpc: () => proibir('rpc'),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isReady: true, isAdmin: true }) }));

import { useTrilhaAuditoriaUnificada, LIMITE_TRILHA_UNIFICADA } from '../useTrilhaAuditoriaUnificada';
import { FILTRO_TODOS } from '@/schemas/manutencaoObservabilidade';

const HOJE = '2026-12-09';

function linhasExemplo(total: number) {
  return Array.from({ length: total }, (_, i) => ({
    source_table: i % 2 === 0 ? 'auditoria' : 'folha_auditoria',
    entidade: 'folha_pagamento',
    entidade_id: `ent-${i}`,
    acao: i % 2 === 0 ? 'UPDATE' : 'FECHAMENTO',
    user_id: i % 3 === 0 ? 'u1' : 'u2',
    created_at: `2026-12-0${(i % 9) + 1}T10:00:00Z`,
  }));
}

/** Construtor PostgREST de mentira: registra a consulta e proíbe escrita. */
function construtor(tabela: string): Record<string, unknown> {
  const consulta: ConsultaRegistrada = { tabela, select: '', filtros: [], limite: null };
  registro.value.push(consulta);
  const alvo: Record<string, unknown> = {
    select: (colunas: string) => {
      consulta.select = colunas;
      return alvo;
    },
    gte: (coluna: string, valor: string) => {
      consulta.filtros.push(`gte:${coluna}:${valor}`);
      return alvo;
    },
    lte: (coluna: string, valor: string) => {
      consulta.filtros.push(`lte:${coluna}:${valor}`);
      return alvo;
    },
    order: () => alvo,
    limit: (n: number) => {
      consulta.limite = n;
      return Promise.resolve({ data: resposta.value, error: resposta.erro });
    },
    insert: () => proibir('insert'),
    update: () => proibir('update'),
    delete: () => proibir('delete'),
    upsert: () => proibir('upsert'),
  };
  return alvo;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.clearAllMocks();
  registro.value = [];
  metodosProibidos.value = [];
  resposta.value = linhasExemplo(6);
  resposta.erro = null;
  mockFrom.mockImplementation((tabela: string) => construtor(tabela));
});

describe('useTrilhaAuditoriaUnificada — leitura', () => {
  it('lê a view v_audit_events_unified recortando o período no banco', async () => {
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.linhas.length).toBe(6));

    const consulta = registro.value[0];
    expect(consulta.tabela).toBe('v_audit_events_unified');
    expect(consulta.select).toContain('source_table');
    expect(consulta.filtros.some((f) => f.startsWith('gte:created_at'))).toBe(true);
    expect(consulta.filtros.some((f) => f.startsWith('lte:created_at'))).toBe(true);
    expect(consulta.limite).toBe(LIMITE_TRILHA_UNIFICADA);
  });

  it('período inválido não consulta e explica o problema', async () => {
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.linhas.length).toBe(6));
    const consultasAntes = registro.value.length;

    act(() => result.current.setJanela({ de: `${HOJE}`, ate: '2026-01-01' }));

    await waitFor(() => expect(result.current.problemaJanela).toMatch(/data inicial não pode ser depois/));
    expect(registro.value.length).toBe(consultasAntes);
  });

  it('filtra por ator e por tipo de evento sem reconsultar o banco', async () => {
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.linhas.length).toBe(6));
    const consultasAntes = registro.value.length;

    act(() => result.current.setAtor('u1'));
    await waitFor(() => expect(result.current.linhas.every((l) => l.user_id === 'u1')).toBe(true));

    act(() => result.current.setTipoEvento('UPDATE'));
    await waitFor(() => expect(result.current.linhas.every((l) => l.acao === 'UPDATE')).toBe(true));

    expect(registro.value.length).toBe(consultasAntes);
    expect(result.current.totalNoPeriodo).toBe(6);

    act(() => result.current.limparFiltros());
    await waitFor(() => expect(result.current.ator).toBe(FILTRO_TODOS));
    await waitFor(() => expect(result.current.linhas.length).toBe(6));
  });

  it('avisa quando o período encostou no teto em vez de parecer completo', async () => {
    resposta.value = linhasExemplo(LIMITE_TRILHA_UNIFICADA);
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.noTeto).toBe(true));
  });

  it('erro de leitura não vira trilha vazia', async () => {
    resposta.value = [];
    resposta.erro = { message: 'permission denied', code: '42501' };
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.erro).toBeTruthy();
    expect(result.current.linhas).toHaveLength(0);
  });
});

describe('useTrilhaAuditoriaUnificada — não existe caminho de escrita', () => {
  it('nenhum método de escrita é tocado durante o ciclo completo da tela', async () => {
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.linhas.length).toBe(6));

    act(() => result.current.setAtor('u1'));
    act(() => result.current.setTipoEvento('UPDATE'));
    act(() => result.current.refetch());
    act(() => result.current.limparFiltros());
    await waitFor(() => expect(result.current.linhas.length).toBe(6));

    expect(metodosProibidos.value).toEqual([]);
  });

  it('a API do hook não expõe nenhuma função de escrita', async () => {
    const { result } = renderHook(() => useTrilhaAuditoriaUnificada(), { wrapper });
    await waitFor(() => expect(result.current.linhas.length).toBe(6));

    const chaves = Object.keys(result.current);
    expect(chaves).not.toEqual(expect.arrayContaining(['criar', 'editar', 'excluir', 'salvar', 'atualizar']));
    for (const chave of chaves) {
      expect(chave).not.toMatch(/criar|editar|excluir|apagar|remover|salvar|gravar|insert|update|delete|upsert/i);
    }
  });

  it('o hook e a página não contêm verbo de escrita sobre a trilha', () => {
    const raiz = resolve(__dirname, '../..');
    const fontes = [
      readFileSync(resolve(raiz, 'hooks/useTrilhaAuditoriaUnificada.ts'), 'utf8'),
      readFileSync(resolve(raiz, 'pages/AdminManutencaoObservabilidadePage.tsx'), 'utf8'),
    ];
    for (const fonte of fontes) {
      // Só o que executa conta: comentário e texto de tela podem dizer
      // "não há excluir". Por isso a busca é por CHAMADA de método.
      const codigo = fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      expect(codigo).not.toMatch(/\.insert\s*\(/);
      expect(codigo).not.toMatch(/\.update\s*\(/);
      expect(codigo).not.toMatch(/\.upsert\s*\(/);
      expect(codigo).not.toMatch(/\.delete\s*\(/);
    }
  });
});
