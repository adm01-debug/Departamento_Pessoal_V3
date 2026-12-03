/**
 * @fileoverview Etapa 077 (docs/qa/04-PLANO.md) — Banco de Horas, Controle de
 * Acesso e Contratos Gerados não podem trocar falha de consulta por tela vazia.
 * Antes, `isLoading`/`isPending` era o único estado lido: erro virava lista vazia.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { PostgrestError } from '@supabase/supabase-js';

const erroConsulta = {
  message: 'permission denied for table banco_horas',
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

vi.mock('@/hooks', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

// Widgets de conteúdo: só o ramo de erro interessa aqui, e eles puxam
// serviços/gráficos que não fazem parte do comportamento sob teste.
vi.mock('@/components/banco-horas/AlertaSaldoNegativoCard', () => ({
  AlertaSaldoNegativoCard: () => null,
}));
vi.mock('@/components/banco-horas/BancoHorasKpis', () => ({ BancoHorasKpis: () => null }));
vi.mock('@/components/banco-horas/CabecalhoBancoHoras', () => ({ CabecalhoBancoHoras: () => null }));
vi.mock('@/components/banco-horas/EvolucaoSaldoCard', () => ({ EvolucaoSaldoCard: () => null }));
vi.mock('@/components/banco-horas/ExtratoBancoHoras', () => ({ ExtratoBancoHoras: () => null }));
vi.mock('@/components/banco-horas/SituacaoSaldosCard', () => ({ SituacaoSaldosCard: () => null }));
vi.mock('@/components/banco-horas/TotaisHorasCard', () => ({ TotaisHorasCard: () => null }));

vi.mock('@/services/piiAccessLogService', () => ({
  registrarAcessoPII: vi.fn().mockResolvedValue(undefined),
}));

import BancoHorasPage from '@/pages/BancoHorasPage';
import ControleAcessoPage from '@/pages/ControleAcessoPage';
import ContratosGeradosPage from '@/pages/ContratosGeradosPage';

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

describe('BancoHorasPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de extrato vazio', async () => {
    renderizar(<BancoHorasPage />);

    expect(await screen.findByTestId('estado-erro-consulta')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar o banco de horas')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeTruthy();
  });
});

describe('ControleAcessoPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de "nenhum registro de acesso"', async () => {
    renderizar(<ControleAcessoPage />);

    expect(await screen.findByTestId('estado-erro-consulta')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar os registros de acesso')).toBeTruthy();
    expect(screen.queryByText('Nenhum registro de acesso')).toBeNull();
  });
});

describe('ContratosGeradosPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de "nenhum contrato encontrado"', async () => {
    renderizar(<ContratosGeradosPage />);

    expect(await screen.findByTestId('estado-erro-consulta')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar os contratos gerados')).toBeTruthy();
    expect(screen.queryByText(/Nenhum contrato encontrado/i)).toBeNull();
  });
});
