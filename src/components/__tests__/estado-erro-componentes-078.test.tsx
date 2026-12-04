import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SSTRiscosTab } from '@/components/sst/SSTRiscosTab';
import { GlobalAuditLogTab } from '@/components/settings/GlobalAuditLogTab';

const { estado } = vi.hoisted(() => ({ estado: { erro: true } }));

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/contexts', () => ({ useEmpresa: () => ({ empresaAtual: { id: 'emp-001' } }) }));
vi.mock('@/hooks/usePiiMask', () => ({ usePiiMask: () => ({ maskPii: (v: string) => v, shouldMask: false }) }));

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: undefined,
    isLoading: false,
    isError: estado.erro,
    refetch: vi.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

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
