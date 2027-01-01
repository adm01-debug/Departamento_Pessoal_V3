import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

// E046: a busca global levava a /empresas/<id>/editar, rota que não existe — a
// rota real é /empresas/editar/:id. O clique na empresa precisa navegar para ela.
const navigate = vi.hoisted(() => vi.fn());
const EMPRESA = { id: 'emp-42', razao_social: 'ACME LTDA', nome_fantasia: 'Acme', cnpj: '12345678000199' };

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('@/contexts', () => ({
  useEmpresa: () => ({ empresaAtual: { id: 'emp-42' } }),
  useAuth: () => ({ isAdmin: true }),
}));
vi.mock('@/hooks/usePiiMask', () => ({ usePiiMask: () => (v: string) => v }));
vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (v: string) => v }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({
  Input: (props: Record<string, unknown>) => <input {...props} />,
}));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children?: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/layout/AppSidebar', () => ({ menuGroups: [] }));
vi.mock('@/components/ui/user-avatar', () => ({ UserAvatar: () => null }));
vi.mock('@/components/ui/status-badge', () => ({ ColaboradorStatus: () => null }));

const chamadas = vi.hoisted(() => ({ selects: [] as string[] }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const b: Record<string, unknown> = {};
      const enc = (fn: () => unknown) => () => fn();
      b.select = () => {
        chamadas.selects.push(tabela);
        return b;
      };
      b.eq = () => b;
      b.ilike = () => b;
      b.or = () => b;
      b.limit = () => b;
      b.order = () => b;
      b.in = () => b;
      b.then = (res: (v: unknown) => unknown) =>
        Promise.resolve({ data: tabela === 'empresas' ? [EMPRESA] : [], error: null }).then(res);
      return b;
    },
    rpc: async () => ({ data: null, error: null }),
  },
}));
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CommandPalette } from '@/components/ui/command-palette';
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('CommandPalette — empresa encontrada leva à rota real de edição (E046)', () => {
  beforeEach(() => {
    navigate.mockClear();
  });
  it('clique na empresa navega para /empresas/editar/:id', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <CommandPalette open onOpenChange={vi.fn()} />
      </QueryClientProvider>
    );
    const input = screen.getByRole('textbox') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'acme' } });
    const item = await screen.findByText('Acme');
    fireEvent.click(item);
    expect(navigate).toHaveBeenCalledWith('/empresas/editar/emp-42');
  });
});
