import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createSupabaseMock } from '@/test/supabaseMock';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => <div {...rest}>{children}</div>,
  },
}));

const captured = vi.hoisted(() => ({
  queryData: new Map<string, unknown>(),
  mutations: [] as Array<{
    mutationFn: (vars: never) => Promise<unknown>;
    onSuccess?: (data: unknown, vars: unknown, ctx: unknown) => unknown;
    onError?: (err: unknown, vars: unknown, ctx: unknown) => unknown;
  }>,
  isPending: false,
  invalidateQueries: vi.fn(),
  isAdmin: true,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn((opts: { queryKey: string[] }) => ({
    data: captured.queryData.has(opts.queryKey[0]) ? captured.queryData.get(opts.queryKey[0]) : [],
    isLoading: false,
  })),
  useMutation: vi.fn((opts: (typeof captured.mutations)[number]) => {
    captured.mutations.push(opts);
    return {
      isPending: captured.isPending,
      mutate: (vars: unknown) => {
        Promise.resolve()
          .then(() => opts.mutationFn(vars as never))
          .then((data) => opts.onSuccess?.(data, vars, undefined))
          .catch((err) => opts.onError?.(err, vars, undefined));
      },
    };
  }),
  useQueryClient: () => ({ invalidateQueries: captured.invalidateQueries }),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAdmin: captured.isAdmin }),
}));

vi.mock('@/utils/safeError', () => ({
  safeErrorMessage: vi.fn((_e: unknown, d: string) => d),
}));

vi.mock('@/integrations/supabase/client', async () => {
  const mock = createSupabaseMock({
    rpcs: { comissao_pode_ajustar: { data: true, error: null } },
  });
  return { supabase: mock, default: mock };
});

import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { ComissaoConfigTab } from '../settings/ComissaoConfigTab';

const rpcMock = supabase.rpc as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  captured.mutations.length = 0;
  captured.queryData.clear();
  captured.isAdmin = true;
  captured.queryData.set('comissao-pode-ajustar', true);
  captured.queryData.set('parametros-comissao', [
    { nome: 'comissao.percentual_padrao', valor: '4' },
    { nome: 'comissao.percentual.closer', valor: '4' },
    { nome: 'comissao.percentual.sdr', valor: '5' },
  ]);
});

const campo = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

describe('ComissaoConfigTab', () => {
  it('mostra o percentual vigente de cada papel', () => {
    render(<ComissaoConfigTab />);
    expect(screen.getByText('Percentual de Comissão')).toBeInTheDocument();
    expect(campo('Percentual padrão').value).toBe('4');
    expect(campo('Closer').value).toBe('4');
    expect(campo('SDR').value).toBe('5');
  });

  it('fica em modo leitura para quem não é a Diretora Financeira', () => {
    captured.queryData.set('comissao-pode-ajustar', false);
    render(<ComissaoConfigTab />);
    expect(campo('Closer')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Salvar percentuais/i })).not.toBeInTheDocument();
    expect(screen.getByText(/modo leitura/i)).toBeInTheDocument();
  });

  it('salva só o papel alterado pela RPC auditável', async () => {
    render(<ComissaoConfigTab />);
    fireEvent.change(campo('Closer'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar percentuais/i }));

    await waitFor(() =>
      expect(rpcMock).toHaveBeenCalledWith('salvar_comissao_percentual', {
        _empresa_id: 'empresa-1',
        _papel: 'closer',
        _percentual: 5,
      })
    );
    expect(rpcMock).not.toHaveBeenCalledWith('salvar_comissao_percentual', expect.objectContaining({ _papel: 'sdr' }));
    expect(toast.success).toHaveBeenCalled();
  });

  it('recusa percentual fora de 0–100 sem chamar a RPC', async () => {
    render(<ComissaoConfigTab />);
    fireEvent.change(campo('Closer'), { target: { value: '120' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar percentuais/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(rpcMock).not.toHaveBeenCalledWith('salvar_comissao_percentual', expect.anything());
  });

  it('lista o histórico de alterações, que é só de acréscimo', () => {
    captured.queryData.set('comissao-historico', [
      {
        id: 'h1',
        papel: 'closer',
        percentual_anterior: 4,
        percentual_novo: 5,
        usuario_email: 'financeiro@promo.test',
        alterado_em: '2026-12-15T12:00:00Z',
      },
    ]);
    render(<ComissaoConfigTab />);
    expect(screen.getByText('Histórico de alterações')).toBeInTheDocument();
    expect(screen.getByText('financeiro@promo.test')).toBeInTheDocument();
    expect(screen.getByText('5%')).toBeInTheDocument();
  });

  it('admin autoriza a Diretora Financeira pelo e-mail', async () => {
    render(<ComissaoConfigTab />);
    fireEvent.change(campo('E-mail'), { target: { value: 'financeiro@promo.test' } });
    fireEvent.click(screen.getByRole('button', { name: /^Autorizar$/i }));

    await waitFor(() =>
      expect(rpcMock).toHaveBeenCalledWith('autorizar_comissao_percentual', {
        _empresa_id: 'empresa-1',
        _email: 'financeiro@promo.test',
        _autorizar: true,
      })
    );
  });
});
