import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BloqueiosLoginCard } from '@/components/usuarios/BloqueiosLoginCard';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  desbloquear: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: {
    listarBloqueiosLogin: mocks.listar,
    desbloquearLogin: mocks.desbloquear,
  },
}));

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

const DAQUI_10_MIN = new Date(Date.now() + 10 * 60 * 1000).toISOString();
const HA_1_HORA = new Date(Date.now() - 60 * 60 * 1000).toISOString();
const HA_2_HORAS = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

const TRAVADA = {
  id: 'b1',
  identifier: 'ana@empresa.com',
  identifier_type: 'email',
  attempts: 6,
  is_locked: true,
  lockout_until: DAQUI_10_MIN,
  last_attempt: HA_1_HORA,
};

/** Prazo já vencido: a função de login solta a conta sozinha no próximo acesso. */
const PRAZO_VENCIDO = {
  id: 'b2',
  identifier: 'bruno@empresa.com',
  identifier_type: 'email',
  attempts: 5,
  is_locked: true,
  lockout_until: HA_2_HORAS,
  last_attempt: HA_2_HORAS,
};

const SEM_ERRO = {
  id: 'b3',
  identifier: 'carla@empresa.com',
  identifier_type: 'email',
  attempts: 0,
  is_locked: false,
  lockout_until: null,
  last_attempt: HA_1_HORA,
};

const renderCard = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <BloqueiosLoginCard />
    </QueryClientProvider>
  );
};

describe('BloqueiosLoginCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listar.mockResolvedValue({ bloqueios: [TRAVADA, PRAZO_VENCIDO, SEM_ERRO] });
    mocks.desbloquear.mockResolvedValue({ identifier: 'ana@empresa.com', desbloqueado: true });
  });

  it('lista quem tem erro de senha e esconde quem nunca errou', async () => {
    renderCard();
    expect(await screen.findByText('ana@empresa.com')).toBeInTheDocument();
    expect(screen.getByText('bruno@empresa.com')).toBeInTheDocument();
    expect(screen.queryByText('carla@empresa.com')).not.toBeInTheDocument();
  });

  it('conta como travada só a conta com prazo no futuro', async () => {
    renderCard();
    expect(await screen.findByTestId('bloqueios-resumo')).toHaveTextContent(
      '1 conta(s) travada(s) agora, de 2 com erro registrado.'
    );
    // Prazo vencido aparece como liberada, para o admin não "desbloquear" quem já entra.
    expect(screen.getByText('Liberada')).toBeInTheDocument();
  });

  it('libera a conta pelo identificador e tipo da linha', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(await screen.findByRole('button', { name: 'Liberar ana@empresa.com' }));
    await user.click(await screen.findByRole('button', { name: 'Liberar' }));

    await waitFor(() =>
      expect(mocks.desbloquear).toHaveBeenCalledWith({ identifier: 'ana@empresa.com', identifierType: 'email' })
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Conta liberada');
  });

  it('não chama o serviço se a confirmação for cancelada', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(await screen.findByRole('button', { name: 'Liberar ana@empresa.com' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(mocks.desbloquear).not.toHaveBeenCalled();
  });

  it('avisa por toast quando o desbloqueio falha', async () => {
    mocks.desbloquear.mockRejectedValue(new Error('Nenhum bloqueio com este identificador'));
    const user = userEvent.setup();
    renderCard();
    await user.click(await screen.findByRole('button', { name: 'Liberar ana@empresa.com' }));
    await user.click(await screen.findByRole('button', { name: 'Liberar' }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('mostra estado de erro quando a listagem falha', async () => {
    mocks.listar.mockRejectedValue(new Error('403'));
    renderCard();
    expect(await screen.findByTestId('bloqueios-erro')).toBeInTheDocument();
  });

  it('mostra vazio quando ninguém errou a senha', async () => {
    mocks.listar.mockResolvedValue({ bloqueios: [SEM_ERRO] });
    renderCard();
    expect(await screen.findByText('Nenhuma conta com erro de senha registrado.')).toBeInTheDocument();
  });
});
