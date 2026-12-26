import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import ContabilidadePage from '../ContabilidadePage';

const { listFolhas } = vi.hoisted(() => ({
  // Mesmo contrato do serviço real: sem empresa, recusa a leitura.
  listFolhas: vi.fn(async (_competencia?: string, empresaId?: string) => {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    return [];
  }),
}));

vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/components/contabilidade/ProvisoesTab', () => ({ ProvisoesTab: () => null }));
vi.mock('@/services/loggerService', () => ({ loggerService: { error: vi.fn() } }));
vi.mock('@/services', () => ({
  contabilidadeService: {
    listLancamentos: vi.fn(async () => [{ id: 'l1', descricao: 'Provisão de salários', valor: 100 }]),
    listPlanoContas: vi.fn(async () => []),
  },
  folhaService: { list: listFolhas },
}));

it('carrega os lançamentos pedindo as folhas da empresa atual', async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ContabilidadePage />
      </MemoryRouter>
    </QueryClientProvider>
  );

  expect(await screen.findByText('Provisão de salários')).toBeInTheDocument();
  expect(listFolhas).toHaveBeenCalledWith(undefined, 'emp-1');
});
