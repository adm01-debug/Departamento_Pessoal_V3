import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  prorrogarMutate: vi.fn(),
  gerarLinkMutate: vi.fn(),
}));

// O Radix não abre portal no jsdom deste setup: padrão do repo é renderizar o
// conteúdo do diálogo direto (ver FeriadosPage.test.tsx).
vi.mock('@/components/ui/dialog', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/components/ui/dialog');
  return {
    ...actual,
    DialogContent: ({ children }: { children?: ReactNode }) => <div role="dialog">{children}</div>,
    DialogPortal: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

// `<Input type="date">` delega para o DatePicker (um botão com popover): no
// teste ele vira um input nativo, como nas outras suítes de formulário.
vi.mock('@/components/ui/date-picker', () => ({
  DatePicker: ({ value, onChange, id }: { value?: string | null; onChange: (v: string) => void; id?: string }) => (
    <input
      type="date"
      id={id}
      aria-label="Nova data de fim"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

const CONTRATO_EXPERIENCIA = {
  id: 'cg-1',
  empresa_id: 'emp-1',
  admissao_id: null,
  colaborador_id: 'col-1',
  data_inicio: '2026-01-01',
  data_fim: '2026-02-14',
  status: 'assinado',
  prorrogado: false,
  tipo_contrato: 'clt_experiencia',
  template_nome: 'Experiência 45 dias',
  dias_para_vencer: 2,
  severidade: 'critico' as const,
};

const retornoHook = (contratos: unknown[]) => ({
  contratos,
  resumo: { vencido: 0, critico: contratos.length, atencao: 0, ok: 0, total: contratos.length },
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
  gerarLink: { mutate: mocks.gerarLinkMutate, isPending: false },
  prorrogar: { mutate: mocks.prorrogarMutate, isPending: false },
});

vi.mock('@/hooks/useContratosVencendo', () => ({
  useContratosVencendo: vi.fn(() => retornoHook([CONTRATO_EXPERIENCIA])),
}));

import { useContratosVencendo } from '@/hooks/useContratosVencendo';
import { ContratosVencendoPanel } from '../ContratosVencendoPanel';

describe('Prorrogação de contrato com prazo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useContratosVencendo).mockReturnValue(retornoHook([CONTRATO_EXPERIENCIA]) as never);
  });

  it('oferece Prorrogar no contrato de experiência ainda não prorrogado', () => {
    render(<ContratosVencendoPanel />);
    expect(screen.getByRole('button', { name: 'Prorrogar Experiência 45 dias' })).toBeInTheDocument();
  });

  it('não oferece Prorrogar em contrato já prorrogado', () => {
    vi.mocked(useContratosVencendo).mockReturnValue(
      retornoHook([{ ...CONTRATO_EXPERIENCIA, prorrogado: true }]) as never
    );
    render(<ContratosVencendoPanel />);
    expect(screen.queryByRole('button', { name: /^Prorrogar Experiência/ })).not.toBeInTheDocument();
  });

  it('não oferece Prorrogar em contrato sem prazo legal', () => {
    vi.mocked(useContratosVencendo).mockReturnValue(
      retornoHook([{ ...CONTRATO_EXPERIENCIA, tipo_contrato: 'clt_indeterminado' }]) as never
    );
    render(<ContratosVencendoPanel />);
    expect(screen.queryByRole('button', { name: /^Prorrogar Experiência/ })).not.toBeInTheDocument();
  });

  it('mostra o fim atual e o limite legal ao abrir', async () => {
    const user = userEvent.setup();
    render(<ContratosVencendoPanel />);
    await user.click(screen.getByRole('button', { name: 'Prorrogar Experiência 45 dias' }));
    const contexto = await screen.findByTestId('prorrogar-contexto');
    expect(contexto).toHaveTextContent('14/02/2026');
    expect(contexto).toHaveTextContent('45 dias de contrato');
    expect(contexto).toHaveTextContent('90 dias no total');
  });

  it('grava a prorrogação dentro do limite', async () => {
    const user = userEvent.setup();
    render(<ContratosVencendoPanel />);
    await user.click(screen.getByRole('button', { name: 'Prorrogar Experiência 45 dias' }));
    const campo = await screen.findByLabelText('Nova data de fim');
    await user.type(campo, '2026-03-31');
    await user.click(screen.getByRole('button', { name: 'Prorrogar' }));

    await waitFor(() =>
      expect(mocks.prorrogarMutate).toHaveBeenCalledWith(
        { contratoId: 'cg-1', novaDataFim: '2026-03-31' },
        expect.anything()
      )
    );
  });

  it('recusa data que estoura os 90 dias da experiência', async () => {
    const user = userEvent.setup();
    render(<ContratosVencendoPanel />);
    await user.click(screen.getByRole('button', { name: 'Prorrogar Experiência 45 dias' }));
    const campo = await screen.findByLabelText('Nova data de fim');
    await user.type(campo, '2026-04-30');

    expect(await screen.findByTestId('prorrogar-erro')).toHaveTextContent('120 dias');
    expect(screen.getByRole('button', { name: 'Prorrogar' })).toBeDisabled();
    expect(mocks.prorrogarMutate).not.toHaveBeenCalled();
  });

  it('recusa data anterior ao fim atual', async () => {
    const user = userEvent.setup();
    render(<ContratosVencendoPanel />);
    await user.click(screen.getByRole('button', { name: 'Prorrogar Experiência 45 dias' }));
    const campo = await screen.findByLabelText('Nova data de fim');
    await user.type(campo, '2026-01-20');

    expect(await screen.findByTestId('prorrogar-erro')).toHaveTextContent('precisa ser depois');
    expect(screen.getByRole('button', { name: 'Prorrogar' })).toBeDisabled();
  });

  it('sem data escolhida o botão fica bloqueado', async () => {
    const user = userEvent.setup();
    render(<ContratosVencendoPanel />);
    await user.click(screen.getByRole('button', { name: 'Prorrogar Experiência 45 dias' }));
    expect(await screen.findByRole('button', { name: 'Prorrogar' })).toBeDisabled();
  });
});
