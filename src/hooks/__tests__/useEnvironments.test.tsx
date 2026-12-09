import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const { tabelas } = vi.hoisted(() => ({
  tabelas: {
    ambientes: { data: [] as unknown[], error: null as { message: string } | null },
    backups: { data: [] as unknown[], error: null as { message: string } | null },
  },
}));

// A tela lê pelo mesmo caminho do resto do front (proxy do external-db-bridge).
vi.mock('@/integrations/supabase/client', () => {
  const cadeia = (resultado: { data: unknown[]; error: { message: string } | null }) => {
    const chain = {
      select: () => chain,
      in: () => chain,
      order: () => chain,
      limit: () => Promise.resolve(resultado),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(resultado).then(resolve),
    };
    return chain;
  };
  return {
    supabase: {
      from: (tabela: string) => cadeia(tabela === 'dp_environments' ? tabelas.ambientes : tabelas.backups),
    },
  };
});

import { avaliarRpo, useEnvironments, STATUS_BACKUP_VALIDO } from '../useEnvironments';

const AMBIENTE_PRODUCAO = {
  id: 'env-prod',
  env_name: 'production',
  supabase_ref: 'frjbfeamybqsejlvmqbl',
  description: 'Ambiente de producao ativo.',
  is_production: true,
  ci_allowed: false,
  rto_minutes: 60,
  rpo_minutes: 15,
  notes: null,
  created_at: '2026-01-01T00:00:00Z',
};

const AMBIENTE_DEV = {
  ...AMBIENTE_PRODUCAO,
  id: 'env-dev',
  env_name: 'development',
  is_production: false,
  ci_allowed: true,
  rto_minutes: 0,
  rpo_minutes: 0,
  supabase_ref: null,
};

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const AGORA = new Date('2026-12-09T12:00:00Z');

describe('avaliarRpo', () => {
  it('estourou quando o último backup é mais velho que o RPO declarado', () => {
    const situacao = avaliarRpo(15, { status: 'ok', ultimoBackupEm: '2026-12-09T11:00:00Z' }, AGORA);
    expect(situacao).toEqual({ monitorado: true, verificado: true, minutosSemBackup: 60, estourou: true });
  });

  it('dentro do objetivo quando o backup é mais recente que o RPO', () => {
    const situacao = avaliarRpo(15, { status: 'ok', ultimoBackupEm: '2026-12-09T11:50:00Z' }, AGORA);
    expect(situacao.estourou).toBe(false);
    expect(situacao.minutosSemBackup).toBe(10);
  });

  it('sem nenhum backup registrado o ambiente monitorado entra em alerta', () => {
    const situacao = avaliarRpo(15, { status: 'ok', ultimoBackupEm: null }, AGORA);
    expect(situacao).toEqual({ monitorado: true, verificado: true, minutosSemBackup: null, estourou: true });
  });

  it('ambiente sem RPO declarado (null ou 0) não é monitorado e nunca alerta', () => {
    expect(avaliarRpo(null, { status: 'ok', ultimoBackupEm: null }, AGORA).estourou).toBe(false);
    expect(avaliarRpo(0, { status: 'ok', ultimoBackupEm: null }, AGORA).monitorado).toBe(false);
  });

  it('leitura indisponível não vira alarme nem "está tudo bem"', () => {
    const situacao = avaliarRpo(15, { status: 'indisponivel' }, AGORA);
    expect(situacao).toEqual({ monitorado: true, verificado: false, minutosSemBackup: null, estourou: false });
  });
});

describe('useEnvironments', () => {
  beforeEach(() => {
    tabelas.ambientes = { data: [AMBIENTE_PRODUCAO, AMBIENTE_DEV], error: null };
    tabelas.backups = { data: [{ started_at: new Date(Date.now() - 60 * 60_000).toISOString() }], error: null };
  });

  it('só considera ponto de recuperação execução concluída (success/partial)', () => {
    expect([...STATUS_BACKUP_VALIDO]).toEqual(['success', 'partial']);
  });

  it('devolve os ambientes com a situação de RPO calculada contra o último backup real', async () => {
    const { result } = renderHook(() => useEnvironments(), { wrapper });

    await waitFor(() => expect(result.current.ambientes).toHaveLength(2));
    const producao = result.current.ambientes.find((a) => a.env_name === 'production');
    expect(producao?.rpo.estourou).toBe(true);
    expect(producao?.rpo.verificado).toBe(true);
    // development declara RPO 0 → sem objetivo, não alerta.
    expect(result.current.ambientes.find((a) => a.env_name === 'development')?.rpo.estourou).toBe(false);
  });

  it('erro na leitura dos ambientes expõe isError, sem lista falsa', async () => {
    tabelas.ambientes = { data: [], error: { message: 'permission denied' } };
    const { result } = renderHook(() => useEnvironments(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.ambientes).toEqual([]);
  });

  it('falha ao ler o último backup não afirma RPO em dia', async () => {
    tabelas.backups = { data: [], error: { message: 'timeout' } };
    const { result } = renderHook(() => useEnvironments(), { wrapper });

    await waitFor(() => expect(result.current.ambientes).toHaveLength(2));
    await waitFor(() => expect(result.current.backupVerificado).toBe(false));
    const producao = result.current.ambientes.find((a) => a.env_name === 'production');
    expect(producao?.rpo.verificado).toBe(false);
    expect(producao?.rpo.estourou).toBe(false);
  });
});
