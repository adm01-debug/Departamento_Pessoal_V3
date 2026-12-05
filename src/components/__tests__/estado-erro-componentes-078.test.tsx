import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SSTRiscosTab } from '@/components/sst/SSTRiscosTab';
import { GlobalAuditLogTab } from '@/components/settings/GlobalAuditLogTab';

const { estado } = vi.hoisted(() => ({ estado: { erro: true } }));

// `useGenericCrud` usa `useMutation` REAL (só a leitura foi mockada acima), então
// o provider é obrigatório. `retry: false` para o erro aparecer na 1ª tentativa.
const render = (ui: ReactNode) =>
  rtlRender(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>
  );

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/contexts', () => ({ useEmpresa: () => ({ empresaAtual: { id: 'emp-001' } }) }));
// `useGenericCrud` -> `useSstRiscos`/`useLocaisTrabalho` -> `useEmpresas` -> AuthProvider:
// o contexto nao existe neste render isolado, entao a lista de empresas e fixa.
vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresas: [{ id: 'emp-001' }], isLoading: false }),
}));
vi.mock('@/hooks/usePiiMask', () => ({ usePiiMask: () => ({ maskPii: (v: string) => v, shouldMask: false }) }));

// Parcial: `queryClient.ts` precisa de `MutationCache`/`QueryClient` REAIS no import;
// só os hooks de leitura são substituídos.
vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return {
    ...actual,
    useQuery: () => ({
      data: undefined,
      isLoading: false,
      // `useGenericCrud` expoe o `error` da query e o consumidor testa `error ?`
      isError: estado.erro,
      error: estado.erro ? new Error('falha simulada de leitura') : null,
      refetch: vi.fn(),
    }),
    useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn(), auth: { getUser: vi.fn() } },
}));

vi.mock('@/services/auditoriaService', () => ({
  auditoriaService: { listarTrilha: vi.fn(), listar: vi.fn() },
}));
vi.mock('@/services/exportService', () => ({ exportPontoCSV: vi.fn() }));

describe('componentes com estado vazio — falha de leitura (etapa 078)', () => {
  it('Riscos ambientais (SST) não exibe categorias vazias quando a consulta falhou', async () => {
    estado.erro = true;
    render(<SSTRiscosTab />);
    const alerta = await screen.findByTestId('sst-riscos-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum agente mapeado/i);
  });

  it('Log global de auditoria não exibe "Nenhum registro" quando a consulta falhou', async () => {
    estado.erro = true;
    render(<GlobalAuditLogTab />);
    const alerta = await screen.findByTestId('auditoria-global-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(document.body.textContent).not.toMatch(/Nenhum registro encontrado/i);
  });
});
