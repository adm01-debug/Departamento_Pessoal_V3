import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

// E046: as categorias do Gerador de Documentos precisam filtrar a lista de modelos.
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/contexts', () => ({ useEmpresa: () => ({ empresaAtual: { id: 'e1', nome: 'Empresa' } }) }));
vi.mock('@/hooks/usePiiMask', () => ({ usePiiMask: () => (v: string) => v }));
vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }) }),
    }),
  },
}));
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children?: ReactNode }) => <div>{children}</div> },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import GeradorDocumentosPage from '../GeradorDocumentosPage';

describe('GeradorDocumentosPage — filtro por categoria (E046)', () => {
  it('clicar numa categoria reduz a lista de modelos e marca o botão como pressionado', () => {
    render(<GeradorDocumentosPage />);

    const contratos = screen.getByText('Contrato de Trabalho');
    expect(contratos).toBeInTheDocument();

    const categoria = screen.getByRole('button', { name: 'Admissão' });
    expect(categoria).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(categoria);

    expect(categoria).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Contrato de Trabalho')).toBeInTheDocument();
    // Modelos de outra categoria saem de cena enquanto o filtro está ativo.
    expect(screen.queryByText('Termo de Rescisão')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.getByText('Termo de Rescisão')).toBeInTheDocument();
  });
});
