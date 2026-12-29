import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getRecusadas = vi.hoisted(() => vi.fn());
vi.mock('@/services/pontoOfflineService', () => ({ pontoOfflineService: { getRecusadas } }));

import { BatidasRecusadas } from '../ponto/BatidasRecusadas';

const recusada = {
  id: 'b1',
  tipo: 'entrada',
  timestamp: '2026-12-01T11:00:00Z',
  recusa: { motivo: 'Só a própria pessoa, o RH ou o gestor registra este ponto', em: '2026-12-01T12:00:00Z' },
};

describe('BatidasRecusadas', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sem recusa não ocupa a tela', async () => {
    getRecusadas.mockResolvedValue([]);
    render(<BatidasRecusadas />);
    await act(async () => {});
    expect(screen.queryByTestId('batidas-recusadas')).not.toBeInTheDocument();
  });

  it('mostra o motivo e some quando a fila é enviada', async () => {
    getRecusadas.mockResolvedValue([recusada]);
    render(<BatidasRecusadas />);
    expect(await screen.findByTestId('batidas-recusadas')).toHaveTextContent(/Entrada de .*Só a própria pessoa/);
    getRecusadas.mockResolvedValue([]);
    await act(async () => {
      window.dispatchEvent(new Event('ponto-offline-updated'));
    });
    expect(screen.queryByTestId('batidas-recusadas')).not.toBeInTheDocument();
  });
});
