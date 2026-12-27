import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const servico = vi.hoisted(() => ({ listar: vi.fn(), restaurar: vi.fn() }));
vi.mock('@/services/registrosExcluidosService', () => ({
  TAMANHO_PAGINA_EXCLUIDOS: 50,
  registrosExcluidosService: servico,
}));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));

import RegistrosExcluidosPage from '../RegistrosExcluidosPage';

const linha = {
  id: 7,
  tabela: 'epis_fichas',
  registro_id: 'x',
  rotulo: 'Ficha da Ana',
  excluido_em: '2026-12-26T12:00:00Z',
  excluido_por_nome: 'Bia',
  em_cascata: false,
  restauravel: true,
  restaurado_em: null,
  motivo: 'ficha repetida',
};

function abrir() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RegistrosExcluidosPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('RegistrosExcluidosPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra quem excluiu e restaura depois de confirmar', async () => {
    servico.listar.mockResolvedValue([linha]);
    servico.restaurar.mockResolvedValue(1);
    abrir();
    expect(await screen.findByText('Ficha da Ana')).toBeInTheDocument();
    expect(screen.getByText('Bia')).toBeInTheDocument();
    expect(screen.getByText('ficha repetida')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }));
    expect(servico.restaurar).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector('[data-confirmacao-destrutiva]') as HTMLElement);
    await waitFor(() => expect(servico.restaurar).toHaveBeenCalledWith(7));
  });

  it('estado vazio', async () => {
    servico.listar.mockResolvedValue([]);
    abrir();
    expect(await screen.findByText('Nenhum registro excluído')).toBeInTheDocument();
  });

  it('erro de carga não vira lista vazia', async () => {
    servico.listar.mockRejectedValue(new Error('x'));
    abrir();
    expect(await screen.findByText('Não foi possível carregar os registros excluídos')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum registro excluído')).not.toBeInTheDocument();
  });
});
