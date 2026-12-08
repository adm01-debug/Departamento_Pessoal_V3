import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
}));

// useQuery de verdade dispara a queryFn; o mock repassa as opções recebidas.
const { mockUseQuery } = vi.hoisted(() => ({
  mockUseQuery: vi.fn((opts: { enabled?: boolean; queryFn?: () => Promise<unknown> }) => {
    // O React Query real só executa a queryFn quando `enabled` não é false.
    if (opts.enabled !== false) void opts.queryFn?.().catch(() => undefined);
    return { data: [], isLoading: false };
  }),
}));
vi.mock('@tanstack/react-query', () => ({ useQuery: mockUseQuery }));

const { mockFrom, eq, order, limit, select } = vi.hoisted(() => {
  const eq = vi.fn();
  const order = vi.fn();
  const limit = vi.fn(async () => ({ data: [], error: null }));
  const select = vi.fn();
  const mockFrom = vi.fn();
  eq.mockReturnValue({ eq, order });
  order.mockReturnValue({ limit });
  select.mockReturnValue({ eq, order, limit });
  mockFrom.mockReturnValue({ select });
  return { mockFrom, eq, order, limit, select };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));

import { FolhaAuditTimeline } from '../folha/FolhaAuditTimeline';

beforeEach(() => {
  vi.clearAllMocks();
});

// Item folha-paga-0358: sem filtro a trilha mostrava eventos de qualquer folha
// do usuário, sob o título da competência atual.
describe('FolhaAuditTimeline — filtro por empresa e competência', () => {
  it('consulta só a folha da empresa e da competência exibidas', async () => {
    render(<FolhaAuditTimeline competencia="2026-10" empresaId="emp-1" />);
    await Promise.resolve();
    expect(mockFrom).toHaveBeenCalledWith('folha_auditoria');
    expect(eq).toHaveBeenCalledWith('folha.empresa_id', 'emp-1');
    expect(eq).toHaveBeenCalledWith('folha.competencia', '2026-10');
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('não consulta sem empresa selecionada', () => {
    render(<FolhaAuditTimeline competencia="2026-10" />);
    expect(mockUseQuery.mock.calls.at(-1)?.[0]).toMatchObject({ enabled: false });
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
