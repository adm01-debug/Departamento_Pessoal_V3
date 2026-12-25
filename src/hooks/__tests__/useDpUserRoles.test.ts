import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Resposta = { data: unknown; error: unknown };

const { mockFrom, mockRpc, insertMock, updateMock, deleteMock, atribuicoes, legados, auth } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
  deleteMock: vi.fn(),
  atribuicoes: { value: [] as unknown[] },
  legados: { value: [] as unknown[] },
  auth: { isAdmin: false },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom, rpc: mockRpc } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u-admin', email: 'admin@promo.com' }, isAdmin: auth.isAdmin, isReady: true }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useDpUserRoles } from '../useDpUserRoles';
import {
  ERRO_CONCEDER_EXIGE_ADMIN,
  ERRO_PAPEL_JA_ATIVO,
  ERRO_PAPEL_JA_VIGENTE,
  ERRO_REVOGAR_EXIGE_ADMIN,
  ERRO_REVOGAR_PROPRIO_ADMIN,
  ERRO_ULTIMO_ADMIN,
} from '@/schemas/papeisAcesso';

function cadeia(resposta: Resposta): Record<string, unknown> {
  const alvo: Record<string, unknown> = {};
  for (const metodo of ['select', 'order', 'eq', 'or']) alvo[metodo] = vi.fn(() => alvo);
  alvo.then = (fn: (v: Resposta) => unknown) => Promise.resolve(resposta).then(fn);
  alvo.catch = (fn: (v: unknown) => unknown) => Promise.resolve(resposta).catch(fn);
  alvo.finally = (fn: () => unknown) => Promise.resolve(resposta).finally(fn);
  return alvo;
}

const ADMIN_VIGENTE = {
  id: 'r-admin',
  user_id: 'u-admin',
  role: 'admin',
  granted_by: 'u-admin',
  granted_at: '2026-12-01T10:00:00Z',
  expires_at: null,
  active: true,
  notes: null,
};

const OUTRO_ADMIN = {
  ...ADMIN_VIGENTE,
  id: 'r-admin-2',
  user_id: 'u-outro',
};

const RH_VIGENTE = {
  ...ADMIN_VIGENTE,
  id: 'r-rh',
  user_id: 'u-rh',
  role: 'rh',
  granted_at: '2026-12-02T10:00:00Z',
};

const DPO_VENCIDO = {
  ...ADMIN_VIGENTE,
  id: 'r-dpo',
  user_id: 'u-admin',
  role: 'dpo',
  expires_at: '2026-01-01T00:00:00Z',
  granted_at: '2025-12-01T10:00:00Z',
};

const AUDITORIA_REVOGADA = {
  ...ADMIN_VIGENTE,
  id: 'r-aud',
  user_id: 'u-rh',
  role: 'auditoria',
  active: false,
  notes: '[2026-12-05] revogado por admin@promo.com',
};

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

async function montar() {
  const { result } = renderHook(() => useDpUserRoles(), { wrapper });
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

describe('useDpUserRoles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.isAdmin = false;
    atribuicoes.value = [ADMIN_VIGENTE, OUTRO_ADMIN, RH_VIGENTE, DPO_VENCIDO, AUDITORIA_REVOGADA];
    legados.value = [{ id: 'l-1', user_id: 'u-sem-papel', role: 'gestor', created_at: '2026-01-01T00:00:00Z' }];
    insertMock.mockImplementation(() => Promise.resolve({ error: null }));
    updateMock.mockImplementation(() => ({
      eq: () => ({ select: () => Promise.resolve({ data: [{ id: 'r-1' }], error: null }) }),
    }));
    deleteMock.mockImplementation(() => ({
      eq: () => ({ select: () => Promise.resolve({ data: [], error: null }) }),
    }));
    mockRpc.mockImplementation(() => Promise.resolve({ data: legados.value, error: null }));
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela !== 'dp_user_roles') throw new Error(`tabela inesperada no teste: ${tabela}`);
      return {
        ...cadeia({ data: atribuicoes.value, error: null }),
        insert: insertMock,
        update: updateMock,
        delete: deleteMock,
      };
    });
  });

  it('lista usuários com os papéis vigentes e ignora papel vencido ou revogado', async () => {
    const result = await montar();

    const eu = result.current.usuarios.find((u) => u.userId === 'u-admin');
    expect(eu?.papeis).toEqual(['admin']); // dpo venceu em 01/01/2026
    expect(eu?.euMesmo).toBe(true);
    const rh = result.current.usuarios.find((u) => u.userId === 'u-rh');
    expect(rh?.papeis).toEqual(['rh']); // auditoria está revogada
    // Usuário que só existe no sistema antigo aparece para poder receber papel.
    const semPapel = result.current.usuarios.find((u) => u.userId === 'u-sem-papel');
    expect(semPapel?.papeis).toEqual([]);
    expect(semPapel?.papeisLegados).toEqual(['gestor']);
    expect(result.current.tabelaVazia).toBe(false);
  });

  it('avisa quando a tabela de papéis está vazia', async () => {
    atribuicoes.value = [];
    const result = await montar();

    expect(result.current.tabelaVazia).toBe(true);
    expect(result.current.administradoresVigentes).toEqual([]);
    expect(result.current.ehAdmin).toBe(false);
  });

  it('seletor de papel do usuário corrente: vigente sim, vencido não', async () => {
    const result = await montar();

    expect(result.current.temPapel('admin')).toBe(true);
    expect(result.current.temPapel('dpo')).toBe(false);
    expect(result.current.papeisDoUsuarioCorrente).toEqual(['admin']);
  });

  it('só o papel dpo escreve no catálogo LGPD — admin não basta', async () => {
    const result = await montar();
    expect(result.current.ehAdmin).toBe(true);
    expect(result.current.podeEscreverCatalogoLgpd).toBe(false);

    atribuicoes.value = [ADMIN_VIGENTE, OUTRO_ADMIN, { ...DPO_VENCIDO, expires_at: null }];
    const comDpo = await montar();
    expect(comDpo.current.podeEscreverCatalogoLgpd).toBe(true);
  });

  it('conceder exige papel admin', async () => {
    atribuicoes.value = [RH_VIGENTE];
    const result = await montar();

    expect(result.current.podeConceder).toBe(false);
    await rejeitarCom(
      result.current.conceder({ userId: 'u-rh', papel: 'auditoria', expiresAt: null, notes: null }),
      ERRO_CONCEDER_EXIGE_ADMIN
    );
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('concede papel novo registrando quem concedeu e quando', async () => {
    const result = await montar();

    await result.current.conceder({ userId: 'u-rh', papel: 'dpo', expiresAt: null, notes: 'Encarregado LGPD' });
    expect(insertMock).toHaveBeenCalledTimes(1);
    const payload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toMatchObject({ user_id: 'u-rh', role: 'dpo', active: true, granted_by: 'u-admin' });
    expect(String(payload.notes)).toContain('Encarregado LGPD');
    expect(String(payload.notes)).toContain('concedido por admin@promo.com');
  });

  it('recusa conceder papel que o usuário já tem ativo', async () => {
    const result = await montar();

    await rejeitarCom(
      result.current.conceder({ userId: 'u-rh', papel: 'rh', expiresAt: null, notes: null }),
      ERRO_PAPEL_JA_ATIVO
    );
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('reativa a linha existente em vez de inserir outra (UNIQUE user_id+role)', async () => {
    const result = await montar();

    await result.current.conceder({ userId: 'u-rh', papel: 'auditoria', expiresAt: null, notes: null });
    expect(insertMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledTimes(1);
    const payload = updateMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toMatchObject({ active: true, granted_by: 'u-admin' });
    expect(String(payload.notes)).toContain('[2026-12-05] revogado por admin@promo.com');
    expect(String(payload.notes)).toContain('reativado por admin@promo.com');
  });

  it('revoga por desativação lógica, nunca por DELETE', async () => {
    const result = await montar();

    await result.current.revogar({ id: 'r-rh' });
    expect(deleteMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledTimes(1);
    const payload = updateMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.active).toBe(false);
    expect(String(payload.notes)).toContain('revogado por admin@promo.com');
    // Revogação não reescreve a autoria da concessão original.
    expect(payload).not.toHaveProperty('granted_by');
    expect(payload).not.toHaveProperty('granted_at');
  });

  it('não deixa revogar o próprio papel de admin', async () => {
    const result = await montar();

    await rejeitarCom(result.current.revogar({ id: 'r-admin' }), ERRO_REVOGAR_PROPRIO_ADMIN);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('não deixa revogar o último admin ativo', async () => {
    // Só sobra um admin, e de outro usuário: a regra do próprio admin não se
    // aplica, a do último admin sim.
    atribuicoes.value = [OUTRO_ADMIN, RH_VIGENTE];
    auth.isAdmin = true; // admin pelo sistema antigo, sem linha própria em dp_user_roles
    const result = await montar();

    expect(result.current.administradoresVigentes).toEqual(['u-outro']);
    await rejeitarCom(result.current.revogar({ id: 'r-admin-2' }), ERRO_ULTIMO_ADMIN);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('revoga admin quando ainda resta outro admin ativo', async () => {
    const result = await montar();

    await result.current.revogar({ id: 'r-admin-2' });
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect((updateMock.mock.calls[0][0] as Record<string, unknown>).active).toBe(false);
  });

  it('revogar exige papel admin', async () => {
    atribuicoes.value = [RH_VIGENTE, ADMIN_VIGENTE, OUTRO_ADMIN].map((a) =>
      a.user_id === 'u-admin' ? { ...a, user_id: 'u-terceiro' } : a
    );
    const result = await montar();

    expect(result.current.podeConceder).toBe(false);
    await rejeitarCom(result.current.revogar({ id: 'r-rh' }), ERRO_REVOGAR_EXIGE_ADMIN);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('reativa papel revogado e tira o vencimento vencido', async () => {
    const result = await montar();

    await result.current.reativar({ id: 'r-dpo' });
    const payload = updateMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toMatchObject({ active: true, expires_at: null, granted_by: 'u-admin' });
    expect(String(payload.notes)).toContain('reativado por admin@promo.com');
  });

  it('recusa reativar papel que já está vigente', async () => {
    const result = await montar();

    await rejeitarCom(result.current.reativar({ id: 'r-rh' }), ERRO_PAPEL_JA_VIGENTE);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('expõe estado de erro quando a leitura dos papéis falha', async () => {
    mockFrom.mockImplementation(() =>
      cadeia({ data: null, error: { message: 'permission denied for table dp_user_roles' } })
    );

    const { result } = renderHook(() => useDpUserRoles(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.atribuicoes).toEqual([]);
    expect(result.current.erro).toBeTruthy();
    expect(result.current.tabelaVazia).toBe(false);
  });
});
