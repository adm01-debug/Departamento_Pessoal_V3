import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Resposta = { data: unknown; error: unknown };

const { mockFrom, insertMock, updateMock, deleteMock, papeis, entradas } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
  deleteMock: vi.fn(),
  papeis: { value: [{ role: 'dpo' }] as Array<{ role: string }> },
  entradas: { value: [] as unknown[] },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'dpo@promo.com' }, isAdmin: false, isReady: true }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useDataCatalog, ERRO_SEM_PAPEL_DPO } from '../useDataCatalog';
import {
  ERRO_BASE_LEGAL_OBRIGATORIA,
  ERRO_JUSTIFICATIVA_REDUCAO,
  ERRO_RETENCAO_POSITIVA,
} from '@/schemas/governancaDados';

/** Cadeia encadeável e thenable: `.select().order().order()` resolve na resposta. */
function cadeia(resposta: Resposta): Record<string, unknown> {
  const alvo: Record<string, unknown> = {};
  for (const metodo of ['select', 'order', 'eq', 'or']) alvo[metodo] = vi.fn(() => alvo);
  alvo.then = (fn: (v: Resposta) => unknown) => Promise.resolve(resposta).then(fn);
  alvo.catch = (fn: (v: unknown) => unknown) => Promise.resolve(resposta).catch(fn);
  alvo.finally = (fn: () => unknown) => Promise.resolve(resposta).finally(fn);
  return alvo;
}

/** `dp_audit_log` existe no schema gerado; `test_trigger_table` é resíduo de teste. */
const ENTRADA_TABELA_VIVA = {
  id: 'cat-1',
  table_name: 'dp_audit_log',
  column_name: 'ip_address',
  sensitivity: 'confidencial',
  lgpd_category: 'identificacao',
  legal_basis: 'legitimo_interesse',
  data_subject: 'colaborador',
  retention_days: 90,
  encrypted: false,
  masking_rule: '*.*.*.X',
  notes: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const ENTRADA_RESIDUO = {
  ...ENTRADA_TABELA_VIVA,
  id: 'cat-2',
  table_name: 'test_trigger_table',
  column_name: 'col1',
  retention_days: null,
  masking_rule: null,
};

const VALORES_BASE = {
  table_name: 'dp_audit_log',
  column_name: 'actor_user_id',
  sensitivity: 'interno' as const,
  lgpd_category: 'identificacao',
  legal_basis: 'execucao_contrato',
  data_subject: 'colaborador' as const,
  retention_days: 730,
  encrypted: false,
  mascarada: false,
  masking_rule: null,
  notes: null,
};

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

async function montar() {
  const { result } = renderHook(() => useDataCatalog(), { wrapper });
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

describe('useDataCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    papeis.value = [{ role: 'dpo' }];
    entradas.value = [ENTRADA_TABELA_VIVA, ENTRADA_RESIDUO];
    insertMock.mockImplementation(() => Promise.resolve({ error: null }));
    updateMock.mockImplementation(() => ({
      eq: () => ({ select: () => Promise.resolve({ data: [{ id: 'cat-1' }], error: null }) }),
    }));
    deleteMock.mockImplementation(() => ({
      eq: () => ({ select: () => Promise.resolve({ data: [{ id: 'cat-2' }], error: null }) }),
    }));
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela === 'dp_user_roles') return cadeia({ data: papeis.value, error: null });
      if (tabela === 'dp_data_catalog') {
        return {
          ...cadeia({ data: entradas.value, error: null }),
          insert: insertMock,
          update: updateMock,
          delete: deleteMock,
        };
      }
      throw new Error(`tabela inesperada no teste: ${tabela}`);
    });
  });

  it('lê o catálogo do banco e marca a entrada cuja tabela não existe mais', async () => {
    const result = await montar();

    expect(result.current.entradas.map((e) => e.id)).toEqual(['cat-1', 'cat-2']);
    expect(result.current.entradas[0]?.tabelaExiste).toBe(true);
    expect(result.current.entradas[1]?.tabelaExiste).toBe(false);
  });

  it('só libera escrita para papel dpo ou admin', async () => {
    papeis.value = [{ role: 'rh' }];
    const result = await montar();

    expect(result.current.podeEscrever).toBe(false);
    await rejeitarCom(result.current.criar(VALORES_BASE), ERRO_SEM_PAPEL_DPO);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('reconhece o papel dpo e grava a entrada', async () => {
    const result = await montar();

    expect(result.current.podeEscrever).toBe(true);
    await result.current.criar(VALORES_BASE);
    expect(insertMock).toHaveBeenCalledTimes(1);
    // `mascarada` é estado de formulário, não coluna: não pode vazar no payload.
    expect(insertMock.mock.calls[0][0]).toEqual({
      table_name: 'dp_audit_log',
      column_name: 'actor_user_id',
      sensitivity: 'interno',
      lgpd_category: 'identificacao',
      legal_basis: 'execucao_contrato',
      data_subject: 'colaborador',
      retention_days: 730,
      encrypted: false,
      masking_rule: null,
      notes: null,
    });
  });

  it('recusa dado sensível ou crítico sem base legal', async () => {
    const result = await montar();

    await rejeitarCom(
      result.current.criar({ ...VALORES_BASE, sensitivity: 'sensivel', legal_basis: '' }),
      ERRO_BASE_LEGAL_OBRIGATORIA
    );
    await rejeitarCom(
      result.current.criar({ ...VALORES_BASE, sensitivity: 'critico', legal_basis: '' }),
      ERRO_BASE_LEGAL_OBRIGATORIA
    );
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('recusa retenção zero ou negativa e aceita entrada sem prazo', async () => {
    const result = await montar();

    await rejeitarCom(result.current.criar({ ...VALORES_BASE, retention_days: 0 }), ERRO_RETENCAO_POSITIVA);
    await rejeitarCom(result.current.criar({ ...VALORES_BASE, retention_days: -30 }), ERRO_RETENCAO_POSITIVA);
    expect(insertMock).not.toHaveBeenCalled();

    await result.current.criar({ ...VALORES_BASE, retention_days: null });
    expect(insertMock).toHaveBeenCalledTimes(1);
  });

  it('não reduz a retenção sem justificativa e registra a justificativa em notes', async () => {
    const result = await montar();
    const edicao = { ...VALORES_BASE, retention_days: 90, retention_days_anterior: 730, justificativa: '' };

    await rejeitarCom(result.current.atualizar({ id: 'cat-1', valores: edicao }), ERRO_JUSTIFICATIVA_REDUCAO);
    await rejeitarCom(
      result.current.atualizar({ id: 'cat-1', valores: { ...edicao, justificativa: 'curta' } }),
      ERRO_JUSTIFICATIVA_REDUCAO
    );
    expect(updateMock).not.toHaveBeenCalled();

    await result.current.atualizar({
      id: 'cat-1',
      valores: { ...edicao, justificativa: 'Prazo legal revisto pelo jurídico em 09/12/2026.' },
    });
    expect(updateMock).toHaveBeenCalledTimes(1);
    const payload = updateMock.mock.calls[0][0] as { retention_days: number; notes: string };
    expect(payload.retention_days).toBe(90);
    expect(payload.notes).toContain('Retenção reduzida de 730 para 90 dias');
    expect(payload.notes).toContain('Prazo legal revisto pelo jurídico');
  });

  it('aumentar a retenção não exige justificativa', async () => {
    const result = await montar();

    await result.current.atualizar({
      id: 'cat-1',
      valores: { ...VALORES_BASE, retention_days: 1095, retention_days_anterior: 730, justificativa: '' },
    });
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect((updateMock.mock.calls[0][0] as { notes: string | null }).notes).toBeNull();
  });

  it('não apaga entrada cuja tabela ainda existe no banco', async () => {
    const result = await montar();

    await rejeitarCom(result.current.excluir({ id: 'cat-1', tableName: 'dp_audit_log' }), /ainda existe no banco/);
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('apaga resíduo de catálogo cuja tabela não existe mais', async () => {
    const result = await montar();

    await result.current.excluir({ id: 'cat-2', tableName: 'test_trigger_table' });
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  it('expõe estado de erro quando a leitura do catálogo falha', async () => {
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela === 'dp_user_roles') return cadeia({ data: papeis.value, error: null });
      return cadeia({ data: null, error: { message: 'permission denied for table dp_data_catalog' } });
    });

    const { result } = renderHook(() => useDataCatalog(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.entradas).toEqual([]);
    expect(result.current.erro).toBeTruthy();
  });
});
