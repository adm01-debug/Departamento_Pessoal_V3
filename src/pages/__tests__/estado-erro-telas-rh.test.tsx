/**
 * @fileoverview Etapa 076 (docs/qa/04-PLANO.md) — Usuários, Auditoria e
 * Holerites não podem trocar falha de consulta por "nenhum registro".
 * Antes, `isLoading` era o único estado lido: erro virava lista vazia.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { PostgrestError } from '@supabase/supabase-js';

const erroConsulta = {
  message: 'permission denied for table folha_itens',
  code: '42501',
  details: null,
  hint: null,
} as unknown as PostgrestError;

const respostas = { data: null, error: erroConsulta as PostgrestError | null, count: null };

// Objeto encadeável: cada método devolve ele mesmo e o `await` resolve com
// `respostas`, reproduzindo o client Supabase devolvendo `{ data, error }`.
const cadeia: Record<string, unknown> = {};
for (const metodo of ['select', 'eq', 'in', 'order', 'limit', 'filter', 'maybeSingle', 'single', 'is', 'neq']) {
  cadeia[metodo] = vi.fn(() => cadeia);
}
cadeia.then = (resolve: (valor: unknown) => unknown) => resolve(respostas);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => cadeia),
    rpc: vi.fn(() => Promise.resolve({ data: null, error: erroConsulta })),
  },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('@/hooks/useExcelExport', () => ({
  useExcelExport: () => ({ exportarExcel: vi.fn() }),
}));

vi.mock('@/services/piiAccessLogService', () => ({
  registrarAcessoPII: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/components/folha/DistribuirHoleritesButton', () => ({
  DistribuirHoleritesButton: () => null,
}));

import UsuariosPage from '@/pages/UsuariosPage';
import AuditoriaPage from '@/pages/AuditoriaPage';
import HoleritesPage from '@/pages/HoleritesPage';

function renderizar(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('UsuariosPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de "nenhum usuário"', async () => {
    renderizar(<UsuariosPage />);

    expect(await screen.findByTestId('estado-erro-consulta')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar os usuários')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeTruthy();
  });

  it('não renderiza a lista vazia quando a consulta falha', async () => {
    renderizar(<UsuariosPage />);

    await screen.findByTestId('estado-erro-consulta');
    expect(screen.queryByText(/Nenhum usuário cadastrado/i)).toBeNull();
  });
});

describe('AuditoriaPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de "nenhum registro"', async () => {
    renderizar(<AuditoriaPage />);

    expect(await screen.findByTestId('estado-erro-consulta')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar o log de auditoria')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeTruthy();
  });
});

describe('HoleritesPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de "nenhum registro encontrado"', async () => {
    renderizar(<HoleritesPage />);

    expect(await screen.findByTestId('estado-erro-consulta')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar os holerites')).toBeTruthy();
    expect(screen.queryByText('Nenhum registro encontrado')).toBeNull();
  });
});
