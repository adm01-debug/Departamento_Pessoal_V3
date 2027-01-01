import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import CanalEticaPage from '@/pages/CanalEticaPage';
import { comunicacaoService } from '@/services/comunicacaoService';
import { makeChain } from '@/test/chain';

const auth: { isAdmin: boolean; hasRole: (r: string) => boolean } = { isAdmin: false, hasRole: (r) => r === 'rh' };

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
  useAuth: () => auth,
}));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/services/comunicacaoService', () => ({
  comunicacaoService: { atualizarDenuncia: vi.fn(), criarDenuncia: createSpy },
}));

const denuncia = {
  id: 'd1',
  protocolo: 'abc12345',
  categoria: 'assedio',
  descricao: 'Relato de teste',
  prioridade: 'alta',
  status: 'aberto',
  resposta: null,
  anonimo: true,
  empresa_id: 'emp-1',
  created_at: '2026-11-10T10:00:00Z',
  updated_at: null,
};

const createSpy = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((tabela: string) => {
      const chain = makeChain({ data: [denuncia], error: null });
      const registrar = (payload: unknown) => {
        (globalThis as unknown as Record<string, unknown>).__ULTIMO_INSERT__ = payload;
        return chain;
      };
      const insert = (payload: unknown) => {
        if (tabela === 'canal_etica') {
          (globalThis as unknown as Record<string, unknown>).__ULTIMO_INSERT__ = payload;
          return Promise.resolve({ data: null, error: null });
        }
        return registrar(payload);
      };
      return new Proxy(chain as unknown as Record<string, unknown>, {
        get(alvo, prop, rec) {
          if (prop === 'insert') return insert;
          return Reflect.get(alvo, prop, rec);
        },
      }) as typeof chain;
    }),
  },
}));
function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <CanalEticaPage />
    </QueryClientProvider>
  );
}

describe('CanalEticaPage — tratamento de denúncias', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.isAdmin = false;
    auth.hasRole = (r: string) => r === 'rh';
  });

  it('RH abre a denúncia e salva status + parecer via atualizarDenuncia', async () => {
    vi.mocked(comunicacaoService.atualizarDenuncia).mockResolvedValue({ ...denuncia } as never);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Tratar' }));
    expect(screen.getByText('Relato de teste')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Parecer / resposta'), { target: { value: '  Apurado e encerrado  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar tratamento' }));

    await waitFor(() =>
      expect(comunicacaoService.atualizarDenuncia).toHaveBeenCalledWith(
        'd1',
        { status: 'aberto', resposta: 'Apurado e encerrado' },
        'emp-1'
      )
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Denúncia atualizada'));
  });

  it('mostra erro quando a atualização não grava nenhuma linha', async () => {
    vi.mocked(comunicacaoService.atualizarDenuncia).mockRejectedValue(
      new Error('Nenhum registro de denúncia foi retornado.')
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Tratar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar tratamento' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('diálogo rola no mobile e salvar invalida as chaves das duas páginas', async () => {
    vi.mocked(comunicacaoService.atualizarDenuncia).mockResolvedValue({ ...denuncia } as never);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidate = vi.spyOn(qc, 'invalidateQueries');
    render(
      <QueryClientProvider client={qc}>
        <CanalEticaPage />
      </QueryClientProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Tratar' }));
    expect(screen.getByRole('dialog')).toHaveClass('max-h-[90vh]', 'overflow-y-auto');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar tratamento' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Denúncia atualizada'));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['canal-etica'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['canal_etica'] });
  });

  it('denúncia não anônima não é rotulada como identificada (o sistema não guarda o autor)', async () => {
    denuncia.anonimo = false;
    try {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: 'Tratar' }));
      expect(screen.getByText(/não anônima \(identidade não registrada\)/)).toBeInTheDocument();
      expect(screen.queryByText(/identificada/)).not.toBeInTheDocument();
    } finally {
      denuncia.anonimo = true;
    }
  });

  it('não promete denúncia anônima: diz que precisa de login e quem lê, e grava anonimo=false quando a caixa fica desmarcada', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Nova Denúncia/i }));
    const caixa = screen.getByRole('checkbox', { name: 'Não registrar meu nome' });
    expect(screen.queryByText(/Denúncia anônima/i)).not.toBeInTheDocument();
    expect(screen.getByText(/é preciso estar logado/i)).toBeInTheDocument();
    expect(screen.getByText(/Quem lê as denúncias/i)).toBeInTheDocument();
    // Marca e desmarca: o envio fica não anônimo mesmo (o registro carrega a conta).
    fireEvent.click(caixa);
    fireEvent.click(caixa);
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Relato do fato' } });
    if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
    fireEvent.keyDown(screen.getByLabelText('Categoria'), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: 'Assédio' }));
    const btn = screen.getByRole('button', { name: 'Registrar' });
    fireEvent.click(btn);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Denúncia registrada'));
    const inserido = (globalThis as unknown as { __ULTIMO_INSERT__?: Record<string, unknown> }).__ULTIMO_INSERT__;
    expect(inserido).toMatchObject({ anonimo: false, categoria: 'assedio', descricao: 'Relato do fato', empresa_id: 'emp-1' });
  });

  it('usuário sem papel RH/admin não vê a ação de tratar', async () => {
    auth.hasRole = () => false;
    renderPage();

    expect(await screen.findByText('abc12345')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tratar' })).not.toBeInTheDocument();
  });
});
