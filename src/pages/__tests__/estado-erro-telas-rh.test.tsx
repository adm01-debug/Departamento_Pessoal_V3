import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import UsuariosPage from '@/pages/UsuariosPage';
import AuditoriaPage from '@/pages/AuditoriaPage';
import HoleritesPage from '@/pages/HoleritesPage';

const { fromMock, rpcMock, listarMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
  listarMock: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => fromMock(...a),
    rpc: (...a: unknown[]) => rpcMock(...a),
    auth: { getUser: vi.fn() },
    channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
    removeChannel: vi.fn(),
    storage: { from: () => ({ createSignedUrl: vi.fn(), upload: vi.fn() }) },
  },
}));

vi.mock('@/contexts/EmpresaContext', () => ({ useEmpresa: () => ({ empresaAtualId: 'emp-1' }) }));
vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' }, empresaAtualId: 'emp-1' }),
}));
vi.mock('@/hooks/usePiiMask', () => ({ usePiiMask: () => ({ maskPii: (v: string) => v, shouldMask: false }) }));
vi.mock('@/hooks/useExcelExport', () => ({ useExcelExport: () => ({ exportarExcel: vi.fn() }) }));
vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: vi.fn() }));
vi.mock('@/services/auditoriaService', () => ({ auditoriaService: { listar: (...a: unknown[]) => listarMock(...a) } }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => <div /> }));
vi.mock('@/components/folha/DistribuirHoleritesButton', () => ({ DistribuirHoleritesButton: () => <div /> }));
// O card de descontos disciplinares lê o usuário do AuthProvider (papel
// admin/rh). Aqui o objetivo é a leitura da tela falhando, não a sessão.
vi.mock('@/hooks', () => ({ useAuth: () => ({ user: { id: 'u-1' }, session: null, loading: false }) }));
vi.mock('@/utils/holeritePDF', () => ({ gerarPDFHolerite: vi.fn() }));
vi.mock('@/utils/dateLocal', () => ({
  currentCompetenciaLocal: () => '2026-11',
  formatDateLocalISO: (d: Date) => d.toISOString().slice(0, 10),
}));

function cadeiaComErro() {
  const erro = { message: 'permission denied for table folha_itens', code: '42501' };
  const resposta = Promise.resolve({ data: null, count: null, error: erro });
  const encadeavel: Record<string, unknown> = {
    then: resposta.then.bind(resposta),
    catch: resposta.catch.bind(resposta),
    finally: resposta.finally.bind(resposta),
  };
  for (const metodo of [
    'select',
    'eq',
    'neq',
    'in',
    'gte',
    'lte',
    'order',
    'limit',
    'maybeSingle',
    'filter',
    'single',
  ]) {
    encadeavel[metodo] = vi.fn(() => encadeavel);
  }
  return encadeavel;
}

beforeEach(() => {
  fromMock.mockReset();
  fromMock.mockImplementation(() => cadeiaComErro());
  rpcMock.mockReset();
  rpcMock.mockResolvedValue({
    data: null,
    error: { message: 'permission denied for function admin_list_profiles', code: '42501' },
  });
  listarMock.mockReset();
  listarMock.mockRejectedValue(new Error('permission denied for table audit_logs'));
});

function renderizar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('telas de RH — falha de leitura (etapa 076)', () => {
  it('Usuários diz que não conseguiu carregar, não que a empresa não tem usuários', async () => {
    renderizar(<UsuariosPage />);
    const alerta = await screen.findByTestId('usuarios-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum usuário/i);
  });

  it('Auditoria não confunde falha com "nenhuma alteração registrada"', async () => {
    renderizar(<AuditoriaPage />);
    const alerta = await screen.findByTestId('auditoria-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum registro de auditoria/i);
  });

  it('Holerites não afirma "Nenhum registro encontrado" quando a leitura falhou', async () => {
    renderizar(<HoleritesPage />);
    const alerta = await screen.findByTestId('holerites-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum registro encontrado/i);
  });
});
