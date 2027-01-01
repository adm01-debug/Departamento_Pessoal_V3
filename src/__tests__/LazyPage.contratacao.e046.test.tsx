import { lazy, type ReactElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// E046: /contratacao agora usa o mesmo LazyPage das outras rotas — se o módulo
// falhar ao carregar (chunk quebrado, deploy no meio), o usuário vê a tela de
// erro do RouteErrorBoundary, não uma página em branco.
vi.mock('@/services/loggerService', () => ({
  loggerService: { fatal: vi.fn(), error: vi.fn(), log: vi.fn() },
}));
vi.mock('@/hooks/useSessionTimeout', () => ({ useSessionTimeout: vi.fn() }));
vi.mock('@/hooks/useSecureVisibility', () => ({ useSecureVisibility: vi.fn() }));
vi.mock('@/hooks/useSecurityMonitor', () => ({ useSecurityMonitor: vi.fn() }));
vi.mock('@/hooks/useEmpresaTabSync', () => ({ useEmpresaTabSync: vi.fn() }));
vi.mock('@/hooks/use-stagger-cards', () => ({ useStaggerCards: vi.fn() }));

import { LazyPage } from '@/App';

const Explode = lazy(
  async (): Promise<{ default: () => ReactElement }> => {
    throw new Error('chunk da contratação falhou');
  }
);

describe('LazyPage — rota quebrada mostra a tela de erro (E046)', () => {
  it('erro ao carregar /contratacao cai no RouteErrorBoundary', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<LazyPage Component={Explode} />);
    expect(await screen.findByText('Instabilidade Detectada')).toBeInTheDocument();
  });
});
