import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Resposta = { data: unknown; error: unknown };

const { mockFrom, insertMock, updateMock, papeis, configs } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
  papeis: { value: [{ role: 'dpo' }] as Array<{ role: string }> },
  configs: { value: [] as unknown[] },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'dpo@promo.com' }, isAdmin: false, isReady: true }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useAuditConfig, ERRO_TABELA_INEXISTENTE } from '../useAuditConfig';
import { ERRO_SEM_PAPEL_DPO } from '../useDataCatalog';
import { ERRO_POLITICA_AUDITORIA_VAZIA } from '@/schemas/governancaDados';

function cadeia(resposta: Resposta): Record<string, unknown> {
  const alvo: Record<string, unknown> = {};
  for (const metodo of ['select', 'order', 'eq', 'or']) alvo[metodo] = vi.fn(() => alvo);
  alvo.then = (fn: (v: Resposta) => unknown) => Promise.resolve(resposta).then(fn);
  alvo.catch = (fn: (v: unknown) => unknown) => Promise.resolve(resposta).catch(fn);
  alvo.finally = (fn: () => unknown) => Promise.resolve(resposta).finally(fn);
  return alvo;
}

const CONFIG_CATALOGO = {
  id: 'ac-1',
  table_name: 'dp_data_catalog',
  audit_reads: true,
  audit_writes: true,
  audit_ddl: true,
  enabled: true,
  configured_at: '2026-01-01T00:00:00Z',
  configured_by: 'postgres',
  notes: 'Inventario PII',
};

const VALORES_BASE = {
  table_name: 'dp_data_catalog',
  audit_reads: true,
  audit_writes: true,
  audit_ddl: true,
  enabled: true,
  notes: null,
};

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

async function montar() {
  const { result } = renderHook(() => useAuditConfig(), { wrapper });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  return result;
}

/**
 * `expect(promessa).rejects.toThrow(<string>)` do vitest 5 nao compara a mensagem
 * (o recebido sai vazio) e por isso falhava aqui. Este helper espera a rejeicao e
 * confere a mensagem explicitamente, sem perder a forca da assercao.
 */
async function rejeitarCom(promessa: Promise<unknown>, esperado: string | RegExp): Promise<void> {
  let capturada = 'REJEICAO_NAO_OCORREU';
  try {
    await promessa;
  } catch (erro) {
    capturada = (erro as Error)?.message ?? String(erro);
  }
  const ok = esperado instanceof RegExp ? esperado.test(capturada) : capturada.includes(esperado);
  expect({ erro: capturada, ok }).toEqual({ erro: capturada, ok: true });
}

describe('useAuditConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    papeis.value = [{ role: 'dpo' }];
    configs.value = [CONFIG_CATALOGO];
    insertMock.mockImplementation(() => Promise.resolve({ error: null }));
    updateMock.mockImplementation(() => ({
      eq: () => ({ select: () => Promise.resolve({ data: [{ id: 'ac-1' }], error: null }) }),
    }));
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela === 'dp_user_roles') return cadeia({ data: papeis.value, error: null });
      if (tabela === 'dp_audit_config') {
        return { ...cadeia({ data: configs.value, error: null }), insert: insertMock, update: updateMock };
      }
      throw new Error(`tabela inesperada no teste: ${tabela}`);
    });
  });

  it('lê a política de auditoria do banco', async () => {
    const result = await montar();

    expect(result.current.configs).toHaveLength(1);
    expect(result.current.configs[0]?.table_name).toBe('dp_data_catalog');
  });

  it('só libera escrita para papel dpo ou admin', async () => {
    papeis.value = [{ role: 'auditoria' }];
    const result = await montar();

    expect(result.current.podeEscrever).toBe(false);
    await rejeitarCom(result.current.atualizar({ id: 'ac-1', valores: VALORES_BASE }), ERRO_SEM_PAPEL_DPO);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('desliga a auditoria de uma tabela e registra quem configurou', async () => {
    const result = await montar();

    await result.current.atualizar({ id: 'ac-1', valores: { ...VALORES_BASE, enabled: false } });
    expect(updateMock).toHaveBeenCalledTimes(1);
    const payload = updateMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.enabled).toBe(false);
    expect(payload.audit_writes).toBe(true);
    expect(payload.configured_by).toBe('dpo@promo.com');
    expect(typeof payload.configured_at).toBe('string');
    // `table_name` é a chave única da linha: um update não a reescreve.
    expect(payload).not.toHaveProperty('table_name');
  });

  it('recusa política ativa que não audita leitura, escrita nem DDL', async () => {
    const result = await montar();

    await rejeitarCom(
      result.current.atualizar({
        id: 'ac-1',
        valores: { ...VALORES_BASE, audit_reads: false, audit_writes: false, audit_ddl: false },
      }),
      ERRO_POLITICA_AUDITORIA_VAZIA
    );
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('inclui tabela existente na política e recusa tabela que não existe no banco', async () => {
    const result = await montar();

    await rejeitarCom(
      result.current.criar({ ...VALORES_BASE, table_name: 'test_trigger_table' }),
      ERRO_TABELA_INEXISTENTE
    );
    expect(insertMock).not.toHaveBeenCalled();

    await result.current.criar({ ...VALORES_BASE, table_name: 'colaboradores' });
    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock.mock.calls[0][0]).toMatchObject({
      table_name: 'colaboradores',
      audit_writes: true,
      enabled: true,
      configured_by: 'dpo@promo.com',
    });
  });

  it('expõe estado de erro quando a leitura da política falha', async () => {
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela === 'dp_user_roles') return cadeia({ data: papeis.value, error: null });
      return cadeia({ data: null, error: { message: 'permission denied for table dp_audit_config' } });
    });

    const { result } = renderHook(() => useAuditConfig(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.configs).toEqual([]);
    expect(result.current.erro).toBeTruthy();
  });
});
