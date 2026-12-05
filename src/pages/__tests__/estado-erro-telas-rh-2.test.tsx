import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import BancoHorasPage from '@/pages/BancoHorasPage';
import ControleAcessoPage from '@/pages/ControleAcessoPage';
import ContratosGeradosPage from '@/pages/ContratosGeradosPage';

const { listarBancoMock, listarAcessoMock, listarColabMock, listarGeradosMock, fromMock } = vi.hoisted(() => ({
  listarBancoMock: vi.fn(),
  listarAcessoMock: vi.fn(),
  listarColabMock: vi.fn(),
  listarGeradosMock: vi.fn(),
  fromMock: vi.fn(),
}));

const erroLeitura = { message: 'permission denied for table banco_horas', code: '42501' };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => fromMock(...a),
    rpc: vi.fn(),
    auth: { getUser: vi.fn() },
    channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
    removeChannel: vi.fn(),
    storage: { from: () => ({ createSignedUrl: vi.fn(), upload: vi.fn() }) },
  },
}));
vi.mock('@/contexts/EmpresaContext', () => ({ useEmpresa: () => ({ empresaAtualId: 'emp-1' }) }));
vi.mock('@/hooks', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' }, empresaAtualId: 'emp-1' }),
  // Acordo do banco de horas: sem config o prazo cai no padrão de 6 meses.
  useBancoHorasConfig: () => ({ data: null }),
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' }, empresaAtualId: 'emp-1' }),
}));
vi.mock('@/services/bancoHorasService', () => ({
  bancoHorasService: { listarDaEmpresa: (...a: unknown[]) => listarBancoMock(...a) },
}));
vi.mock('@/services/controleAcessoService', () => ({
  controleAcessoService: { listar: (...a: unknown[]) => listarAcessoMock(...a) },
}));
vi.mock('@/services', () => ({ colaboradorService: { list: (...a: unknown[]) => listarColabMock(...a) } }));
vi.mock('@/services/contratoTemplateService', () => ({
  contratoTemplateService: { listarGerados: (...a: unknown[]) => listarGeradosMock(...a) },
}));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => <div /> }));
vi.mock('@/components/banco-horas/exportarBancoHoras', () => ({ exportarExtratoBancoHoras: vi.fn() }));

function renderizar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  for (const m of [listarBancoMock, listarAcessoMock, listarColabMock, listarGeradosMock]) {
    m.mockReset();
    m.mockRejectedValue(erroLeitura);
  }
  fromMock.mockReset();
  fromMock.mockImplementation(() => {
    const resposta = Promise.resolve({ data: null, count: null, error: erroLeitura });
    const encadeavel: Record<string, unknown> = {
      then: resposta.then.bind(resposta),
      catch: resposta.catch.bind(resposta),
      finally: resposta.finally.bind(resposta),
    };
    for (const metodo of ['select', 'eq', 'in', 'order', 'limit', 'maybeSingle'])
      encadeavel[metodo] = vi.fn(() => encadeavel);
    return encadeavel;
  });
});

describe('telas de RH — falha de leitura, segundo bloco (etapa 077)', () => {
  it('Banco de Horas não publica saldo zerado quando a consulta falhou', async () => {
    renderizar(<BancoHorasPage />);
    const alerta = await screen.findByTestId('banco-horas-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/00:00/);
  });

  it('Controle de Acesso não afirma "Nenhum registro de acesso" quando a leitura falhou', async () => {
    renderizar(<ControleAcessoPage />);
    const alerta = await screen.findByTestId('controle-acesso-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum registro de acesso/i);
  });

  it('Contratos Gerados não afirma "Nenhum contrato encontrado" quando a leitura falhou', async () => {
    renderizar(<ContratosGeradosPage />);
    const alerta = await screen.findByTestId('contratos-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum contrato encontrado/i);
  });
});
