/**
 * Testes da tela de prazos de expurgo de log.
 *
 * Cobre: formatação e validação do prazo; a lista com o aviso de que o expurgo
 * é definitivo; a edição que chega ao serviço; o interruptor que liga/desliga a
 * regra; erro de leitura que NÃO pode virar "nenhuma regra"; e a tela de quem
 * não é admin, que também não pode parecer lista vazia.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatarPrazo, validarRegraRetencao, type RegraRetencaoValores } from '../retencaoRegra';

const { mockIsAdmin } = vi.hoisted(() => ({ mockIsAdmin: { valor: true } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAdmin: mockIsAdmin.valor }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/services/lgpdService', () => ({
  lgpdService: {
    listarRegrasRetencao: vi.fn(),
    atualizarRegraRetencao: vi.fn(),
  },
}));

import { RetencaoLogsPanel } from '../RetencaoLogsPanel';
import { lgpdService } from '@/services/lgpdService';

const listar = lgpdService.listarRegrasRetencao as unknown as ReturnType<typeof vi.fn>;
const atualizar = lgpdService.atualizarRegraRetencao as unknown as ReturnType<typeof vi.fn>;

const BASE: RegraRetencaoValores = { dias: 730, ativo: true, observacao: null };

function regra(over: Record<string, unknown> = {}) {
  return {
    id: 'r-1',
    tabela: 'auditoria_logs',
    coluna_data: 'created_at',
    dias: 730,
    ativo: true,
    observacao: 'Auditoria legada',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...over,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <RetencaoLogsPanel />
    </QueryClientProvider>
  );
}

describe('formatarPrazo', () => {
  it('traduz o prazo para a unidade que o negócio usa', () => {
    expect(formatarPrazo(730)).toBe('2 anos');
    expect(formatarPrazo(365)).toBe('1 ano');
    expect(formatarPrazo(180)).toBe('6 meses');
    expect(formatarPrazo(30)).toBe('1 mês');
    expect(formatarPrazo(7)).toBe('7 dias');
    expect(formatarPrazo(1)).toBe('1 dia');
  });
});

describe('validarRegraRetencao', () => {
  it('recusa prazo zerado ou negativo', () => {
    expect(validarRegraRetencao({ ...BASE, dias: 0 })).toMatch(/pelo menos 1 dia/);
    expect(validarRegraRetencao({ ...BASE, dias: -5 })).toMatch(/pelo menos 1 dia/);
  });

  it('recusa prazo acima de 10 anos', () => {
    expect(validarRegraRetencao({ ...BASE, dias: 3651 })).toMatch(/3650/);
  });

  it('recusa prazo fracionado', () => {
    expect(validarRegraRetencao({ ...BASE, dias: 30.5 })).toMatch(/inteiro/);
  });

  it('recusa observação longa demais', () => {
    expect(validarRegraRetencao({ ...BASE, observacao: 'x'.repeat(501) })).toMatch(/500/);
  });

  it('aceita o caso comum', () => {
    expect(validarRegraRetencao(BASE)).toBeNull();
  });
});

describe('RetencaoLogsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAdmin.valor = true;
  });

  it('lista as regras com prazo legível e avisa que nada é apagado', async () => {
    listar.mockResolvedValue([regra(), regra({ id: 'r-2', tabela: 'login_attempts', dias: 30, ativo: false })]);
    renderPanel();

    expect(await screen.findByTestId('regra-retencao-r-1')).toHaveTextContent('auditoria_logs');
    expect(screen.getByTestId('regra-retencao-r-1')).toHaveTextContent('2 anos');
    expect(screen.getByTestId('regra-retencao-r-2')).toHaveTextContent('1 mês');
    expect(screen.getByTestId('resumo-retencao-logs')).toHaveTextContent('1 de 2 regras ligadas');
    expect(screen.getByTestId('aviso-retencao-logs')).toHaveTextContent(/guardados para sempre/i);
  });

  it('edita o prazo e manda prazo, situação e observação ao serviço', async () => {
    listar.mockResolvedValue([regra()]);
    atualizar.mockResolvedValue(regra({ dias: 1095 }));
    renderPanel();

    await userEvent.click(await screen.findByTestId('editar-regra-r-1'));
    const dias = screen.getByLabelText('Prazo em dias');
    await userEvent.clear(dias);
    await userEvent.type(dias, '1095');
    expect(screen.getByTestId('previa-prazo-regra')).toHaveTextContent('3 anos');
    await userEvent.click(screen.getByTestId('confirmar-regra-retencao'));

    await waitFor(() =>
      expect(atualizar).toHaveBeenCalledWith('r-1', {
        dias: 1095,
        ativo: true,
        observacao: 'Auditoria legada',
      })
    );
  });

  it('não envia prazo inválido e diz o motivo', async () => {
    listar.mockResolvedValue([regra()]);
    renderPanel();

    await userEvent.click(await screen.findByTestId('editar-regra-r-1'));
    const dias = screen.getByLabelText('Prazo em dias');
    await userEvent.clear(dias);
    await userEvent.click(screen.getByTestId('confirmar-regra-retencao'));

    expect(screen.getByTestId('erro-regra-retencao')).toHaveTextContent(/pelo menos 1 dia/);
    expect(atualizar).not.toHaveBeenCalled();
  });

  it('desliga a regra pelo interruptor preservando o prazo configurado', async () => {
    listar.mockResolvedValue([regra()]);
    atualizar.mockResolvedValue(regra({ ativo: false }));
    renderPanel();

    await userEvent.click(await screen.findByTestId('alternar-regra-r-1'));

    await waitFor(() =>
      expect(atualizar).toHaveBeenCalledWith('r-1', {
        dias: 730,
        ativo: false,
        observacao: 'Auditoria legada',
      })
    );
  });

  it('leitura que falhou aparece como erro, nunca como "nenhuma regra"', async () => {
    listar.mockRejectedValue(new Error('permission denied'));
    renderPanel();

    expect(await screen.findByTestId('erro-retencao-logs')).toBeInTheDocument();
    expect(screen.queryByTestId('retencao-logs-vazio')).not.toBeInTheDocument();
  });

  it('sem nenhuma regra, diz que nada é apagado por prazo', async () => {
    listar.mockResolvedValue([]);
    renderPanel();

    expect(await screen.findByTestId('retencao-logs-vazio')).toHaveTextContent(/não apaga log nenhum/i);
  });

  it('quem não é admin vê o motivo e nenhuma consulta é disparada', async () => {
    mockIsAdmin.valor = false;
    renderPanel();

    expect(await screen.findByTestId('retencao-logs-sem-permissao')).toHaveTextContent(/administrador/i);
    expect(listar).not.toHaveBeenCalled();
  });
});
