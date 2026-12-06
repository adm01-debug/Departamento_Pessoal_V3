import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi
        .fn()
        .mockResolvedValue({ data: { signed_url: 'https://example.com/doc.pdf', versao: 1 }, error: null }),
    },
  },
}));

vi.mock('@/utils/safeError', () => ({ safeErrorMessage: vi.fn((_e: unknown, f: string) => f) }));
vi.mock('@/utils/safeUrl', () => ({ safeHref: vi.fn((u: string) => u) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
    variant,
    ...p
  }: {
    children?: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    variant?: string;
    [key: string]: unknown;
  }) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...p}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTrigger: ({ children }: { children?: ReactNode }) => <div data-testid="trigger">{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.ComponentProps<'input'>) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children?: ReactNode }) => <label>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: React.ComponentProps<'textarea'>) => <textarea {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({
    children,
    onValueChange,
    value,
  }: {
    children?: ReactNode;
    onValueChange?: (value: string) => void;
    value?: string;
  }) => (
    <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>
      {children}
    </select>
  ),
  SelectTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
  SelectContent: ({ children }: { children?: ReactNode }) => <>{children}</>,
  SelectValue: () => null,
  SelectItem: ({ value, children }: { value?: string; children?: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

vi.mock('lucide-react', () => ({ FileText: () => <span />, Loader2: () => <span /> }));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GerarLtcatOsButton } from '../sst/GerarLtcatOsButton';

// O componente lê cargos/colaboradores/riscos/EPIs com useQuery e invalida o
// histórico de OS/LTCAT com useQueryClient: sem provider o render quebra.
const renderBotao = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GerarLtcatOsButton />
    </QueryClientProvider>
  );

describe('GerarLtcatOsButton', () => {
  it('renders trigger button with "Gerar LTCAT / OS" text', () => {
    renderBotao();
    expect(screen.getByText('Gerar LTCAT / OS')).toBeTruthy();
  });

  it('renders dialog title', () => {
    renderBotao();
    expect(screen.getByText('Gerar Documento Técnico SST')).toBeTruthy();
  });

  it('shows LTCAT description text', () => {
    renderBotao();
    // O termo aparece também na opção do select; ancoramos no texto descritivo.
    expect(
      screen.getByText(/Ordem de Serviço \(NR-01\) ou Laudo Técnico das Condições Ambientais do Trabalho/)
    ).toBeTruthy();
  });

  it('renders Gerar button initially not loading', () => {
    renderBotao();
    expect(screen.getByText('Gerar e assinar documento')).toBeTruthy();
  });

  it('shows toast error when titulo is empty on submit', async () => {
    const { toast } = await import('sonner');
    renderBotao();
    const btn = screen.getByText('Gerar e assinar documento').closest('button')!;
    fireEvent.click(btn);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Preencha título e responsável técnico'));
  });

  // Antes do fix a OS era emitida só com título e responsável, e o alvo ia
  // como `cargo_id: crypto.randomUUID()` — UUID inventado que quebrava a FK na
  // edge. Agora o envio é bloqueado até haver um cargo real da empresa. O
  // caminho de sucesso (cargo real, riscos, EPIs e toast) está em
  // src/components/sst/__tests__/GerarLtcatOsButton.test.tsx.
  it('não invoca a edge sem cargo escolhido', async () => {
    const { supabase } = await import('@/integrations/supabase/client');
    const { toast } = await import('sonner');
    renderBotao();

    const inputs = screen.getAllByTestId('input');
    fireEvent.change(inputs[0], { target: { value: 'OS Teste' } });
    fireEvent.change(inputs[1], { target: { value: 'Dr. João' } });

    fireEvent.click(screen.getByText('Gerar e assinar documento').closest('button')!);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Escolha o cargo da Ordem de Serviço'));
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
