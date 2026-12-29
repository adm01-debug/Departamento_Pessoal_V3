<<<<<<< HEAD
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, { data: unknown; error: unknown }>,
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    order: () => Promise.resolve({ data: [{ id: 'cargo-1', nome: 'Vendedor' }], error: null }),
  };
  return {
    supabase: {
      from: () => consulta,
      rpc: (nome: string, args: unknown) => {
        estado.rpc(nome, args);
        return Promise.resolve(estado.respostas[nome] ?? { data: null, error: null });
      },
    },
  };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }) }));
vi.mock('@/components/MfaGate', () => ({
  MfaGate: ({ children }: { children: ReactNode }) => <>{children}</>,
  AcessoRestrito: () => <p>Acesso Restrito</p>,
}));
vi.mock('@/components/layout', () => ({ PageLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/settings/ComissaoConfigTab', () => ({ ComissaoConfigTab: () => null }));

import ComissoesPage from '../ComissoesPage';

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ComissoesPage />
    </QueryClientProvider>
  );

const regra = {
  id: 'regra-1',
  escopo: 'cargo',
  alvo_id: 'cargo-1',
  alvo_nome: 'Vendedor',
  percentual: 6,
  vigencia_inicio: '2020-01-01',
  vigencia_fim: null,
  situacao: 'vigente',
  motivo: null,
  criado_por_email: null,
  criado_em: '2020-01-01T00:00:00Z',
  encerrado_por_email: null,
  arquivado_por_email: null,
};

describe('ComissoesPage', () => {
  beforeEach(() => {
    estado.rpc.mockClear();
    estado.respostas = {
      comissao_pode_ver: { data: true, error: null },
      comissao_pode_ajustar: { data: true, error: null },
      comissao_por_colaborador: {
        data: [{ colaborador_id: 'c1', nome: 'Pessoa A', cargo: 'Vendedor', percentual: 8, origem: 'pessoa' }],
        error: null,
      },
      comissao_regras_listar: { data: [regra], error: null },
    };
  });

  it('nega quem o banco não autoriza e não pede os dados', async () => {
    estado.respostas.comissao_pode_ver = { data: false, error: null };
    abrir();
    expect(await screen.findByText('Acesso Restrito')).toBeInTheDocument();
    expect(estado.rpc).not.toHaveBeenCalledWith('comissao_por_colaborador', expect.anything());
  });

  it('RH vê taxas e regras, sem formulário nem ação', async () => {
    estado.respostas.comissao_pode_ajustar = { data: false, error: null };
    abrir();
    expect(await screen.findByText('Pessoa A')).toBeInTheDocument();
    expect(await screen.findByText('6%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar regra' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Encerrar' })).not.toBeInTheDocument();
  });

  it('mostra a taxa de cada pessoa com a origem', async () => {
    abrir();
    expect(await screen.findByText('Pessoa A')).toBeInTheDocument();
    expect(screen.getByText('8%')).toBeInTheDocument();
    expect(screen.getByText('Regra da pessoa')).toBeInTheDocument();
  });

  it('mostra o vazio quando não há exceção', async () => {
    estado.respostas.comissao_regras_listar = { data: [], error: null };
    abrir();
    expect(await screen.findByText('Nenhuma exceção')).toBeInTheDocument();
  });

  it('não salva sem escolher o alvo', async () => {
    const { toast } = await import('sonner');
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar regra' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(estado.rpc).not.toHaveBeenCalledWith('salvar_comissao_regra', expect.anything());
  });

  it('encerra regra vigente só depois de confirmar', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar' }));
    expect(estado.rpc).not.toHaveBeenCalledWith('encerrar_comissao_regra', expect.anything());
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar regra' }));
    await waitFor(() =>
      expect(estado.rpc).toHaveBeenCalledWith(
        'encerrar_comissao_regra',
        expect.objectContaining({ _regra_id: 'regra-1' })
      )
    );
  });
});
||||||| parent of 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
=======
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, { data: unknown; error: unknown }>,
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  const consulta = {
    select: () => consulta,
    eq: () => consulta,
    order: () => Promise.resolve({ data: [{ id: 'cargo-1', nome: 'Vendedor' }], error: null }),
  };
  return {
    supabase: {
      from: () => consulta,
      rpc: (nome: string, args: unknown) => {
        estado.rpc(nome, args);
        return Promise.resolve(estado.respostas[nome] ?? { data: null, error: null });
      },
    },
  };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }) }));
vi.mock('@/components/MfaGate', () => ({
  MfaGate: ({ children }: { children: ReactNode }) => <>{children}</>,
  AcessoRestrito: () => <p>Acesso Restrito</p>,
}));
vi.mock('@/components/layout', () => ({ PageLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/settings/ComissaoConfigTab', () => ({ ComissaoConfigTab: () => null }));

import ComissoesPage from '../ComissoesPage';

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ComissoesPage />
    </QueryClientProvider>
  );

const regra = {
  id: 'regra-1',
  escopo: 'cargo',
  alvo_id: 'cargo-1',
  alvo_nome: 'Vendedor',
  percentual: 6,
  vigencia_inicio: '2020-01-01',
  vigencia_fim: null,
  situacao: 'vigente',
  motivo: null,
  criado_por_email: null,
  criado_em: '2020-01-01T00:00:00Z',
  encerrado_por_email: null,
  arquivado_por_email: null,
};

describe('ComissoesPage', () => {
  beforeEach(() => {
    estado.rpc.mockClear();
    estado.respostas = {
      comissao_pode_ajustar: { data: true, error: null },
      comissao_por_colaborador: {
        data: [{ colaborador_id: 'c1', nome: 'Pessoa A', cargo: 'Vendedor', percentual: 8, origem: 'pessoa' }],
        error: null,
      },
      comissao_regras_listar: { data: [regra], error: null },
    };
  });

  it('nega quem o banco não autoriza e não pede os dados', async () => {
    estado.respostas.comissao_pode_ajustar = { data: false, error: null };
    abrir();
    expect(await screen.findByText('Acesso Restrito')).toBeInTheDocument();
    expect(estado.rpc).not.toHaveBeenCalledWith('comissao_por_colaborador', expect.anything());
  });

  it('mostra a taxa de cada pessoa com a origem', async () => {
    abrir();
    expect(await screen.findByText('Pessoa A')).toBeInTheDocument();
    expect(screen.getByText('8%')).toBeInTheDocument();
    expect(screen.getByText('Regra da pessoa')).toBeInTheDocument();
  });

  it('mostra o vazio quando não há exceção', async () => {
    estado.respostas.comissao_regras_listar = { data: [], error: null };
    abrir();
    expect(await screen.findByText('Nenhuma exceção')).toBeInTheDocument();
  });

  it('não salva sem escolher o alvo', async () => {
    const { toast } = await import('sonner');
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar regra' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(estado.rpc).not.toHaveBeenCalledWith('salvar_comissao_regra', expect.anything());
  });

  it('encerra regra vigente só depois de confirmar', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar' }));
    expect(estado.rpc).not.toHaveBeenCalledWith('encerrar_comissao_regra', expect.anything());
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar regra' }));
    await waitFor(() =>
      expect(estado.rpc).toHaveBeenCalledWith(
        'encerrar_comissao_regra',
        expect.objectContaining({ _regra_id: 'regra-1' })
      )
    );
  });
});
>>>>>>> 3a03288376 (feat(comissao): percentual por cargo e por pessoa, com vigencia e tela propria)
