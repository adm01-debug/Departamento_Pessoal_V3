import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GerarLtcatOsButton } from '../GerarLtcatOsButton';

const { invoke, toastError, toastSuccess, RISCO } = vi.hoisted(() => ({
  invoke: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  RISCO: {
    id: 'risco-1',
    empresa_id: 'empresa-1',
    local_id: null,
    categoria: 'Químico',
    agente: 'Poeira de sílica',
    intensidade_concentracao: '0,8 mg/m³',
    limite_tolerancia: '1,0 mg/m³',
    tecnica_utilizada: 'NHO-08',
    created_at: '2026-11-01T00:00:00.000Z',
  },
}));

vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke } },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('@/services/sst/documentosTecnicosService', async () => {
  const real = await import('@/services/sst/documentosTecnicosService');
  return {
    ...real,
    listarCargosDaEmpresa: vi.fn().mockResolvedValue([{ id: 'cargo-7', nome: 'Operador de Empilhadeira' }]),
    listarColaboradoresDaEmpresa: vi.fn().mockResolvedValue([]),
    listarRiscosDaEmpresa: vi.fn().mockResolvedValue([RISCO]),
    listarEpisDaEmpresa: vi.fn().mockResolvedValue([{ id: 'epi-3', nome: 'Luva nitrílica', ca: '12345' }]),
  };
});

// Radix Select não abre no jsdom; o teste troca o combobox por um <select>.
vi.mock('@/components/ui/select', () => {
  const Select = ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select
      data-testid={`select-${value ?? 'vazio'}`}
      value={value ?? ''}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="" />
      {children}
    </select>
  );
  return {
    Select,
    SelectTrigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    SelectValue: () => null,
    SelectContent: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children?: React.ReactNode }) => (
      <option value={value}>{children}</option>
    ),
  };
});

function renderBotao() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GerarLtcatOsButton />
    </QueryClientProvider>
  );
}

async function abrirDialogo(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Gerar LTCAT \/ OS/i }));
  await waitFor(() => expect(screen.getByText('Gerar Documento Técnico SST')).toBeInTheDocument());
}

describe('GerarLtcatOsButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoke.mockResolvedValue({ data: { ok: true, versao: 1 }, error: null });
  });

  it('não emite OS sem cargo escolhido (antes ia um UUID aleatório que quebrava a FK)', async () => {
    const user = userEvent.setup();
    renderBotao();
    await abrirDialogo(user);

    await user.type(screen.getByLabelText('Título'), 'OS Empilhadeira');
    await user.type(screen.getByLabelText('Responsável técnico'), 'Eng. Ana');
    await user.click(screen.getByRole('button', { name: /Gerar e assinar documento/i }));

    expect(toastError).toHaveBeenCalledWith('Escolha o cargo da Ordem de Serviço');
    expect(invoke).not.toHaveBeenCalled();
  });

  it('envia cargo real, riscos do inventário e EPIs marcados', async () => {
    const user = userEvent.setup();
    renderBotao();
    await abrirDialogo(user);

    await user.type(screen.getByLabelText('Título'), 'OS Empilhadeira');

    // Cargo: o select mockado expõe as opções; acha o que tem o cargo real.
    const selects = screen.getAllByRole('combobox');
    const selectCargo = selects.find((s) => s.querySelector('option[value="cargo-7"]'));
    expect(selectCargo).toBeDefined();
    await user.selectOptions(selectCargo as HTMLSelectElement, 'cargo-7');

    await user.click(screen.getByRole('checkbox', { name: 'Poeira de sílica' }));
    await user.click(screen.getByRole('checkbox', { name: 'Luva nitrílica' }));

    await user.type(screen.getByLabelText('Responsável técnico'), 'Eng. Ana');

    await user.click(screen.getByRole('button', { name: /Gerar e assinar documento/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    const [nome, opcoes] = invoke.mock.calls[0];
    expect(nome).toBe('gerar-ltcat-os');
    expect(opcoes.body).toMatchObject({
      tipo: 'os',
      empresa_id: 'empresa-1',
      escopo: 'cargo',
      cargo_id: 'cargo-7',
      riscos: [{ tipo: 'Químico', descricao: 'Poeira de sílica', nivel: '0,8 mg/m³' }],
      epis_obrigatorios: ['Luva nitrílica (CA 12345)'],
    });
    expect(opcoes.body.cargo_id).toMatch(/^cargo-7$/);
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Ordem de Serviço gerado — v1'));
  });

  it('LTCAT leva os agentes nocivos com medição e técnica do cadastro', async () => {
    const user = userEvent.setup();
    renderBotao();
    await abrirDialogo(user);

    const selectTipo = screen.getAllByRole('combobox').find((s) => s.querySelector('option[value="ltcat"]'));
    await user.selectOptions(selectTipo as HTMLSelectElement, 'ltcat');

    await user.type(screen.getByLabelText('Título'), 'LTCAT 2026');
    await user.click(screen.getByRole('checkbox', { name: 'Poeira de sílica' }));

    await user.type(screen.getByLabelText('Responsável técnico'), 'Eng. Ana');
    await user.type(screen.getByLabelText('Registro profissional'), 'CREA-123');

    await user.click(screen.getByRole('button', { name: /Gerar e assinar documento/i }));

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(invoke.mock.calls[0][1].body).toMatchObject({
      tipo: 'ltcat',
      agentes_nocivos: [
        {
          agente: 'Poeira de sílica',
          tipo: 'quimico',
          limite_tolerancia: '1,0 mg/m³',
          medicao: '0,8 mg/m³',
          tecnica_medicao: 'NHO-08',
        },
      ],
    });
  });
});
