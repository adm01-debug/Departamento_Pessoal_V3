import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { mockRpc, mockUpdate, mockEq, estado } = vi.hoisted(() => ({
  mockRpc: vi.fn(),
  mockUpdate: vi.fn(),
  mockEq: vi.fn(),
  estado: { passos: [] as unknown[], erroPassos: null as { message: string } | null },
}));

vi.mock('@/integrations/supabase/client', () => {
  const chain = {
    select: () => chain,
    order: () => chain,
    update: (payload: Record<string, unknown>) => {
      mockUpdate(payload);
      return chain;
    },
    eq: (coluna: string, valor: unknown) => {
      mockEq(coluna, valor);
      return chain;
    },
    then: (resolve: (v: unknown) => unknown) =>
      Promise.resolve({ data: estado.passos, error: estado.erroPassos }).then(resolve),
  };
  return { supabase: { from: () => chain, rpc: mockRpc } };
});

import {
  ACAO_ENSAIO,
  ENTIDADE_RUNBOOK,
  agruparPorFase,
  faseDoPasso,
  fasesLiberadas,
  passoObrigatorio,
  podeAvancarDeFase,
  useBackupRunbook,
  useEditarPassoRunbook,
  useEnsaioDr,
  validarMarcacao,
  type PassoRunbook,
} from '../useBackupRunbook';
import type { Ambiente } from '../useEnvironments';

function passo(step_number: number, extra: Partial<PassoRunbook> = {}): PassoRunbook {
  return {
    id: `p-${step_number}`,
    step_number,
    step_title: `Passo ${step_number}`,
    step_command: 'SELECT 1',
    step_notes: 'failed_count deve ser 0',
    is_destructive: false,
    created_at: '2026-01-01T00:00:00Z',
    ...extra,
  };
}

const PRODUCAO: Ambiente = {
  id: 'env-prod',
  env_name: 'production',
  supabase_ref: 'frjbfeamybqsejlvmqbl',
  description: null,
  is_production: true,
  ci_allowed: false,
  rto_minutes: 60,
  rpo_minutes: 15,
  notes: null,
  created_at: '2026-01-01T00:00:00Z',
};
const STAGING: Ambiente = { ...PRODUCAO, id: 'env-stg', env_name: 'staging', is_production: false, ci_allowed: true };

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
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

describe('fases do runbook', () => {
  it('a dezena do step_number define a fase', () => {
    expect(faseDoPasso(passo(1)).id).toBe('restauracao');
    expect(faseDoPasso(passo(12)).id).toBe('segredos');
    expect(faseDoPasso(passo(22)).id).toBe('dr');
    expect(faseDoPasso(passo(31)).id).toBe('staging');
  });

  it('passo em faixa desconhecida cai na fase de captura, sem desaparecer da tela', () => {
    expect(faseDoPasso(passo(99)).id).toBe('outros');
    const grupos = agruparPorFase([passo(99), passo(1)]);
    expect(grupos.map((g) => g.fase.id)).toEqual(['restauracao', 'outros']);
  });

  it('agrupa em ordem de execução e esconde fase vazia', () => {
    const grupos = agruparPorFase([passo(22), passo(2), passo(1)]);
    expect(grupos.map((g) => g.fase.id)).toEqual(['restauracao', 'dr']);
    expect(grupos[0].passos.map((p) => p.step_number)).toEqual([1, 2]);
  });
});

describe('gate de fase', () => {
  const grupos = agruparPorFase([passo(1), passo(2, { is_destructive: true }), passo(20), passo(30)]);

  it('passo destrutivo é opcional; os demais são obrigatórios', () => {
    expect(passoObrigatorio(passo(1))).toBe(true);
    expect(passoObrigatorio(passo(2, { is_destructive: true }))).toBe(false);
  });

  it('não se avança de fase com passo obrigatório pendente', () => {
    expect(podeAvancarDeFase(grupos[0], new Set())).toBe(false);
    expect(podeAvancarDeFase(grupos[0], new Set(['p-1']))).toBe(true);
  });

  it('fase seguinte só libera quando as anteriores podem avançar', () => {
    expect([...fasesLiberadas(grupos, new Set())]).toEqual(['restauracao']);
    expect([...fasesLiberadas(grupos, new Set(['p-1']))]).toEqual(['restauracao', 'dr']);
    expect([...fasesLiberadas(grupos, new Set(['p-1', 'p-20']))]).toEqual(['restauracao', 'dr', 'staging']);
  });
});

describe('validarMarcacao', () => {
  const ctx = { isAdmin: false, empresaId: 'emp-1', concluidos: new Set<string>(), faseLiberada: true };

  it('recusa sem empresa no escopo', () => {
    const v = validarMarcacao({ passo: passo(1), ambiente: STAGING }, { ...ctx, empresaId: undefined });
    expect(v).toMatchObject({ ok: false, motivo: 'sem-empresa' });
  });

  it('recusa em fase bloqueada', () => {
    const v = validarMarcacao({ passo: passo(1), ambiente: STAGING }, { ...ctx, faseLiberada: false });
    expect(v).toMatchObject({ ok: false, motivo: 'fase-bloqueada' });
  });

  it('recusa passo já concluído', () => {
    const v = validarMarcacao({ passo: passo(1), ambiente: STAGING }, { ...ctx, concluidos: new Set(['p-1']) });
    expect(v).toMatchObject({ ok: false, motivo: 'ja-concluido' });
  });

  it('passo destrutivo exige o nome exato do ambiente digitado', () => {
    const destrutivo = passo(3, { is_destructive: true });
    expect(validarMarcacao({ passo: destrutivo, ambiente: STAGING }, ctx)).toMatchObject({
      ok: false,
      motivo: 'confirmacao-invalida',
    });
    expect(
      validarMarcacao({ passo: destrutivo, ambiente: STAGING, confirmacaoAmbiente: 'Staging' }, ctx)
    ).toMatchObject({ ok: false, motivo: 'confirmacao-invalida' });
    expect(validarMarcacao({ passo: destrutivo, ambiente: STAGING, confirmacaoAmbiente: ' staging ' }, ctx)).toEqual({
      ok: true,
    });
  });

  it('passo destrutivo em produção só com papel admin', () => {
    const destrutivo = passo(22, { is_destructive: true });
    expect(
      validarMarcacao({ passo: destrutivo, ambiente: PRODUCAO, confirmacaoAmbiente: 'production' }, ctx)
    ).toMatchObject({ ok: false, motivo: 'producao-exige-admin' });
    expect(
      validarMarcacao(
        { passo: destrutivo, ambiente: PRODUCAO, confirmacaoAmbiente: 'production' },
        { ...ctx, isAdmin: true }
      )
    ).toEqual({ ok: true });
  });

  it('passo não destrutivo não pede confirmação', () => {
    expect(validarMarcacao({ passo: passo(1), ambiente: PRODUCAO }, ctx)).toEqual({ ok: true });
  });
});

describe('useBackupRunbook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estado.passos = [passo(1), passo(22, { is_destructive: true })];
    estado.erroPassos = null;
  });

  it('lê os passos reais e agrupa por fase', async () => {
    const { result } = renderHook(() => useBackupRunbook(), { wrapper });
    await waitFor(() => expect(result.current.passos).toHaveLength(2));
    expect(result.current.grupos.map((g) => g.fase.id)).toEqual(['restauracao', 'dr']);
  });

  it('erro de leitura não devolve runbook vazio como se estivesse tudo bem', async () => {
    estado.erroPassos = { message: 'permission denied' };
    const { result } = renderHook(() => useBackupRunbook(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.passos).toEqual([]);
  });
});

describe('useEnsaioDr', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'listar_auditoria') return Promise.resolve({ data: [], error: null });
      return Promise.resolve({ data: 'audit-1', error: null });
    });
  });

  it('registra quem marcou e quando pela RPC de auditoria, sem informar autor', async () => {
    const { result } = renderHook(() => useEnsaioDr('emp-1', { nome: 'Ana', email: 'ana@x.com' }), { wrapper });
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('listar_auditoria', expect.any(Object)));

    await result.current.marcarPasso.mutateAsync({
      passo: passo(1),
      ambiente: STAGING,
      ctx: { isAdmin: false, faseLiberada: true },
    });

    const chamada = mockRpc.mock.calls.find((c) => c[0] === 'registrar_auditoria');
    expect(chamada).toBeTruthy();
    const args = chamada![1] as Record<string, unknown>;
    expect(args.p_tabela).toBe(ENTIDADE_RUNBOOK);
    expect(args.p_acao).toBe(ACAO_ENSAIO);
    expect(args.p_registro_id).toBe('p-1');
    expect(args.p_empresa_id).toBe('emp-1');
    expect(args.p_dados_novos).toMatchObject({
      ambiente: 'staging',
      passo_numero: 1,
      marcado_por_nome: 'Ana',
      comando_executado: false,
    });
    // Autoria é derivada de auth.uid() no servidor.
    expect(Object.keys(args)).not.toContain('p_user_id');
  });

  it('não registra passo destrutivo sem a confirmação do nome do ambiente', async () => {
    const { result } = renderHook(() => useEnsaioDr('emp-1'), { wrapper });
    await waitFor(() => expect(mockRpc).toHaveBeenCalled());
    mockRpc.mockClear();

    await rejeitarCom(
      result.current.marcarPasso.mutateAsync({
        passo: passo(3, { is_destructive: true }),
        ambiente: STAGING,
        ctx: { isAdmin: true, faseLiberada: true },
      }),
      /Digite exatamente "staging"/
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('não registra passo destrutivo em produção para quem não é admin', async () => {
    const { result } = renderHook(() => useEnsaioDr('emp-1'), { wrapper });
    await waitFor(() => expect(mockRpc).toHaveBeenCalled());
    mockRpc.mockClear();

    await rejeitarCom(
      result.current.marcarPasso.mutateAsync({
        passo: passo(22, { is_destructive: true }),
        ambiente: PRODUCAO,
        confirmacaoAmbiente: 'production',
        ctx: { isAdmin: false, faseLiberada: true },
      }),
      /administrador/i
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('sem empresa no escopo nada é consultado nem registrado', async () => {
    const { result } = renderHook(() => useEnsaioDr(undefined), { wrapper });
    expect(mockRpc).not.toHaveBeenCalled();
    await rejeitarCom(
      result.current.marcarPasso.mutateAsync({
        passo: passo(1),
        ambiente: STAGING,
        ctx: { isAdmin: true, faseLiberada: true },
      }),
      /empresa/i
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('a marcação lida da trilha traz quem marcou, quando e em qual ambiente', async () => {
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'listar_auditoria') {
        return Promise.resolve({
          data: [
            {
              id: 'ev-2',
              registro_id: 'p-1',
              acao: 'SIGN',
              user_id: 'user-9',
              created_at: '2026-12-09T10:00:00Z',
              payload: { novos: { marcado_por_nome: 'Ana', marcado_em: '2026-12-09T09:59:00Z', ambiente: 'staging' } },
            },
            {
              id: 'ev-1',
              registro_id: 'p-1',
              acao: 'SIGN',
              user_id: 'user-1',
              created_at: '2026-12-01T10:00:00Z',
              payload: { novos: { marcado_por_nome: 'Bruno', ambiente: 'staging' } },
            },
          ],
          error: null,
        });
      }
      return Promise.resolve({ data: 'audit-1', error: null });
    });

    const { result } = renderHook(() => useEnsaioDr('emp-1'), { wrapper });
    await waitFor(() => expect(result.current.concluidos.has('p-1')).toBe(true));
    // Vale a marcação mais recente (a RPC devolve em ordem decrescente).
    expect(result.current.marcacoes.get('p-1')).toMatchObject({
      quem: 'Ana',
      quandoEm: '2026-12-09T09:59:00Z',
      ambiente: 'staging',
      userId: 'user-9',
    });
  });
});

describe('useEditarPassoRunbook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estado.erroPassos = null;
  });

  it('quem não é admin não edita o runbook e nada chega ao banco', async () => {
    const { result } = renderHook(() => useEditarPassoRunbook(false), { wrapper });
    await rejeitarCom(
      result.current.mutateAsync({ id: 'p-1', step_title: 'novo', step_command: null, step_notes: null }),
      /administradores/i
    );
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('admin edita título, comando e observações do passo', async () => {
    const { result } = renderHook(() => useEditarPassoRunbook(true), { wrapper });
    await result.current.mutateAsync({
      id: 'p-1',
      step_title: '  Verificar WAL  ',
      step_command: ' SELECT 1 ',
      step_notes: '',
    });
    expect(mockUpdate).toHaveBeenCalledWith({
      step_title: 'Verificar WAL',
      step_command: 'SELECT 1',
      step_notes: null,
    });
    expect(mockEq).toHaveBeenCalledWith('id', 'p-1');
  });
});
