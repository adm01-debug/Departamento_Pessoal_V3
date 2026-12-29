import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * AÇÕES POR LINHA DA TELA DE BENEFÍCIOS (etapa 170 / UI-15)
 *
 * O plano de gestão exige duas ações no próprio domínio: ativar/inativar o
 * plano e excluir o que nunca teve adesão. Até aqui só existia o lápis, e a
 * inativação só era alcançável em `/configuracoes` — além de inativar sem
 * caminho de volta (o botão de lixeira sumia quando o plano ficava inativo).
 * Estes casos travam o contrato:
 *
 *   • plano com adesão: o interruptor inativa e a lixeira NÃO aparece (apagar
 *     levaria o histórico de quem recebe, guardado em `beneficios_colaborador`);
 *   • plano inativo: o mesmo interruptor reativa;
 *   • plano sem adesão: a lixeira aparece e confirma a exclusão.
 */

const MOCK_EMPRESA_ID = 'emp-1';
const MOCK_INVALIDATE = vi.fn();

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  // E130: a aba mora em ?tab=; dublê com estado para o clique na aba refletir na tela.
  useSearchParams: () => {
    const [busca, setBusca] = useState(() => new URLSearchParams());
    return [busca, setBusca] as const;
  },
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(() => ({ data: [], isLoading: false })),
  useMutation: vi.fn((opcoes: { mutationFn: (v: unknown) => unknown }) => ({
    mutate: (v: unknown) => opcoes.mutationFn(v),
    mutateAsync: (v: unknown) => opcoes.mutationFn(v),
    isPending: false,
  })),
  useQueryClient: vi.fn(() => ({ invalidateQueries: MOCK_INVALIDATE })),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: MOCK_EMPRESA_ID } }),
}));

vi.mock('@/services', () => ({
  beneficioService: {
    listComAdesao: vi.fn(),
    atualizar: vi.fn().mockResolvedValue({}),
    excluir: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));

vi.mock('@/components/layout', () => ({
  PageLayout: ({ children, actions }: { children?: ReactNode; actions?: ReactNode }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}));

vi.mock('@/components/beneficios/BeneficiosDashboard', () => ({ BeneficiosDashboard: () => null }));
vi.mock('@/components/beneficios/CustoBeneficiosPorTipo', () => ({ CustoBeneficiosPorTipo: () => null }));
vi.mock('@/components/beneficios/BeneficioHistorico', () => ({ BeneficioHistorico: () => null }));
vi.mock('@/components/beneficios/AdesoesBeneficioDialog', () => ({ AdesoesBeneficioDialog: () => null }));

vi.mock('@/components/ui/confirm-dialog', () => ({
  ConfirmDialog: ({
    trigger,
    titulo,
    descricao,
    onConfirm,
  }: {
    trigger?: ReactNode;
    titulo?: string;
    descricao?: ReactNode;
    onConfirm?: () => void | Promise<void>;
  }) => (
    <div>
      {trigger}
      <p>{descricao}</p>
      <button type="button" onClick={() => void onConfirm?.()}>
        {`confirmar:${titulo}`}
      </button>
    </div>
  ),
}));

import { useQuery } from '@tanstack/react-query';
import { beneficioService } from '@/services';
import BeneficiosPage from '../../pages/BeneficiosPage';

function plano(overrides: Record<string, unknown>) {
  return {
    id: 'b-1',
    nome: 'Vale Transporte',
    tipo: 'vale_transporte',
    valor: 100,
    ativo: true,
    obligatorio_por_lei: false,
    beneficios_colaboradores: [{ count: 0 }],
    ...overrides,
  };
}

async function abrirGestao() {
  render(<BeneficiosPage />);
  await userEvent.click(screen.getByRole('tab', { name: /Gestão de Planos/i }));
}

describe('BeneficiosPage — ações por linha (etapa 170)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('plano com adesão inativa pelo interruptor e a lixeira inativa avisando quantos recebem', async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: [plano({ beneficios_colaboradores: [{ count: 3 }] })],
      isLoading: false,
    } as never);
    await abrirGestao();

    expect(screen.queryByRole('button', { name: /Excluir Vale Transporte/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('acao-remover-b-1')).toHaveAttribute('aria-label', 'Inativar Vale Transporte');

    expect(await screen.findByText(/3 colaborador\(es\) recebem este benefício/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'confirmar:Inativar Vale Transporte?' }));

    expect(beneficioService.atualizar).toHaveBeenCalledWith('b-1', { ativo: false }, MOCK_EMPRESA_ID);
    expect(beneficioService.excluir).not.toHaveBeenCalled();
  });

  it('interruptor da linha continua inativando direto, sem diálogo', async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: [plano({ beneficios_colaboradores: [{ count: 3 }] })],
      isLoading: false,
    } as never);
    await abrirGestao();

    // O interruptor (sem testid) é o único botão "Inativar ..." fora da lixeira.
    const interruptor = screen
      .getAllByRole('button', { name: /Inativar Vale Transporte/i })
      .find((b) => b.getAttribute('data-testid') === null);
    await userEvent.click(interruptor!);

    expect(beneficioService.atualizar).toHaveBeenCalledWith('b-1', { ativo: false }, MOCK_EMPRESA_ID);
  });

  it('plano inativo volta a ser ativado pelo mesmo interruptor', async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: [plano({ ativo: false, beneficios_colaboradores: [{ count: 2 }] })],
      isLoading: false,
    } as never);
    await abrirGestao();

    await userEvent.click(screen.getByRole('button', { name: /Reativar Vale Transporte/i }));

    expect(beneficioService.atualizar).toHaveBeenCalledWith('b-1', { ativo: true }, MOCK_EMPRESA_ID);
  });

  it('plano sem adesão permite excluir depois da confirmação', async () => {
    vi.mocked(useQuery).mockReturnValue({
      data: [plano({ beneficios_colaboradores: [{ count: 0 }] })],
      isLoading: false,
    } as never);
    await abrirGestao();

    await userEvent.click(screen.getByRole('button', { name: 'confirmar:Excluir Vale Transporte?' }));

    expect(beneficioService.excluir).toHaveBeenCalledWith('b-1', MOCK_EMPRESA_ID);
  });
});
