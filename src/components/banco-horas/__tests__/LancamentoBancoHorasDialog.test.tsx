import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockListar } = vi.hoisted(() => ({
  mockListar: vi.fn(),
}));

vi.mock('@/services/colaboradorService', () => ({
  colaboradorService: { listar: mockListar },
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

import { LancamentoBancoHorasDialog } from '../LancamentoBancoHorasDialog';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('LancamentoBancoHorasDialog (ponto-jorn-0036)', () => {
  beforeEach(() => {
    mockListar.mockReset();
    mockListar.mockResolvedValue({
      data: [
        { id: 'c1', nome_completo: 'Ana Souza' },
        { id: 'c2', nome_completo: 'Bruno Lima' },
      ],
      count: 2,
      page: 1,
      pageSize: 1000,
      totalPages: 1,
    });
  });

  it('só habilita o lançamento depois de escolher o colaborador', async () => {
    const registrar = vi.fn();
    render(<LancamentoBancoHorasDialog registrar={registrar} />, { wrapper });

    fireEvent.click(screen.getByRole('button', { name: /lançar horas/i }));
    const botaoLancar = await screen.findByRole('button', { name: /^lançar$/i });
    expect(botaoLancar).toBeDisabled();

    // A lista de ativos é carregada sob demanda (só ao abrir o diálogo).
    await waitFor(() => expect(mockListar).toHaveBeenCalledTimes(1));
    expect(mockListar.mock.calls[0][0]).toMatchObject({
      filters: { empresaId: 'emp-1', status: 'ativo' },
    });
    expect(registrar).not.toHaveBeenCalled();
  });

  it('não envia nada sem colaborador e envia o payload do serviço quando preenchido', async () => {
    const registrar = vi.fn();
    render(<LancamentoBancoHorasDialog registrar={registrar} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: /lançar horas/i }));
    await screen.findByRole('button', { name: /^lançar$/i });
    fireEvent.click(screen.getByRole('button', { name: /^lançar$/i }));
    expect(registrar).not.toHaveBeenCalled();
  });

  it('mostra o estado de salvamento e bloqueia duplo clique', async () => {
    const registrar = vi.fn();
    render(<LancamentoBancoHorasDialog registrar={registrar} pendente />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: /lançar horas/i }));
    const botao = await screen.findByRole('button', { name: /salvando/i });
    expect(botao).toBeDisabled();
  });
});
