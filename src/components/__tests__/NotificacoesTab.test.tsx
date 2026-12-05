import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const useQueryMock = vi.fn<(opts: unknown) => unknown>();
const mutateMock = vi.fn<(v: unknown) => void>();

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: { queryFn: () => Promise<unknown>; enabled?: boolean }) => useQueryMock(opts),
  useMutation: (opts: { mutationFn: (v: unknown) => Promise<unknown>; onSuccess?: () => void }) => ({
    mutate: (v: unknown) => {
      mutateMock(v);
      return opts.mutationFn(v).then(() => opts.onSuccess?.());
    },
    isPending: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1' } }),
}));

const upsertMock = vi.fn((_payload: unknown) => ({ error: null }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => ({ data: null, error: null }) }) }),
      upsert: (payload: unknown) => upsertMock(payload),
    }),
  },
}));

vi.mock('@/schemas/validate', () => ({ validateTablePayload: (_t: string, p: unknown) => p }));
vi.mock('@/utils/safeError', () => ({ safeErrorMessage: (_e: unknown, d: string) => d }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({
    checked,
    onCheckedChange,
    'aria-label': aria,
    disabled,
  }: {
    checked?: boolean;
    onCheckedChange?: (v: boolean) => void;
    'aria-label'?: string;
    disabled?: boolean;
  }) => (
    <button
      role="switch"
      aria-label={aria}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
    />
  ),
}));
vi.mock('@/components/ui/spinner', () => ({ Spinner: () => <span data-testid="spinner" /> }));
vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr />,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children?: ReactNode }) => <label>{children}</label>,
}));

import { PreferenciasNotificacao } from '@/components/settings/PreferenciasNotificacao';

describe('PreferenciasNotificacao (QA 177)', () => {
  beforeEach(() => {
    useQueryMock.mockReset();
    mutateMock.mockReset();
    upsertMock.mockClear();
  });

  it('mostra carregando enquanto a preferência não chega', () => {
    useQueryMock.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    render(<PreferenciasNotificacao />);
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('mostra as quatro preferências da tabela e nenhuma de WhatsApp', () => {
    useQueryMock.mockReturnValue({
      data: { email_alertas: true, push_alertas: true, alertar_ferias: true, alertar_holerite: true },
      isLoading: false,
      isError: false,
    });
    render(<PreferenciasNotificacao />);
    expect(screen.getByRole('switch', { name: 'Alertas por e-mail' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Notificações push' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Vencimento de férias' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Novos holerites' })).toBeTruthy();
    expect(screen.queryByText(/whatsapp/i)).toBeNull();
  });

  it('desligar um alerta grava a coluna correspondente no upsert', async () => {
    useQueryMock.mockReturnValue({
      data: { email_alertas: true, push_alertas: true, alertar_ferias: true, alertar_holerite: true },
      isLoading: false,
      isError: false,
    });
    render(<PreferenciasNotificacao />);
    fireEvent.click(screen.getByRole('switch', { name: 'Novos holerites' }));
    expect(mutateMock).toHaveBeenCalledWith({ alertar_holerite: false });
    await vi.waitFor(() => expect(upsertMock).toHaveBeenCalled());
    expect(upsertMock.mock.calls[0][0]).toMatchObject({ user_id: 'u-1', alertar_holerite: false });
  });

  it('erro na consulta oferece tentar de novo em vez de sumir com a tela', () => {
    useQueryMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('boom'),
      refetch: vi.fn(),
    });
    render(<PreferenciasNotificacao />);
    expect(screen.getByText(/Não foi possível carregar/i)).toBeTruthy();
    expect(screen.getByText('Tentar novamente')).toBeTruthy();
  });
});
