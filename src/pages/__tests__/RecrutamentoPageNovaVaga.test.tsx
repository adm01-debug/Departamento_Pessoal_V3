import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Prova de INTEGRAÇÃO do assistente \"Anunciar nova vaga\": o diálogo existia
 * pronto em src/components/recrutamento/NovaVagaDialog.tsx (1.324 linhas) sem
 * nenhum consumidor — o botão \"Nova Vaga\" abria o formulário simples. Aqui a
 * página real é montada e o caminho até o service é conferido.
 */
const { criarVaga, atualizarVaga, toastSuccess, toastError } = vi.hoisted(() => ({
  criarVaga: vi.fn(),
  atualizarVaga: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/services/recrutamentoService', () => ({
  recrutamentoService: {
    listarVagas: vi.fn().mockResolvedValue([]),
    listarCandidaturas: vi.fn().mockResolvedValue([]),
    listarTodasCandidaturas: vi.fn().mockResolvedValue([]),
    listarCandidatos: vi.fn().mockResolvedValue([]),
    criarVaga,
    atualizarVaga,
    excluirVaga: vi.fn(),
    atualizarEtapa: vi.fn(),
    criarCandidato: vi.fn(),
    atualizarCandidato: vi.fn(),
    excluirCandidato: vi.fn(),
    criarCandidatura: vi.fn(),
  },
}));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));
vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1', nome: 'Empresa Teste' } }),
}));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children, actions }: { children?: unknown; actions?: unknown }) => (
    <div>
      <div>{actions as never}</div>
      <div>{children as never}</div>
    </div>
  ),
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/ui/entrada-cards', () => ({
  MotionConfig: ({ children }: { children?: unknown }) => <>{children as never}</>,
  EntradaPresenca: ({ children }: { children?: unknown }) => <>{children as never}</>,
}));
vi.mock('@/components/recrutamento/PipelineBoard', () => ({ PipelineBoard: () => null }));
vi.mock('@/components/recrutamento/VagasPainel', () => ({ VagasPainel: () => null }));
vi.mock('@/components/recrutamento/CandidatosPainel', () => ({ CandidatosPainel: () => null }));
// O assistente usa o Radix DIRETO para o Title; o formulário simples usa o
// wrapper `@/components/ui/dialog`. O mock do Radix é parcial para o wrapper
// continuar funcionando.
vi.mock('@radix-ui/react-dialog', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    Title: ({ children, className }: { children?: unknown; className?: string }) => (
      <h2 className={className}>{children as never}</h2>
    ),
    Description: ({ children, className }: { children?: unknown; className?: string }) => (
      <p className={className}>{children as never}</p>
    ),
  };
});
vi.mock('@/components/ui/cascade-dialog', () => ({
  CascadeDialogFrame: ({ open, children }: { open: boolean; children?: unknown }) =>
    open ? <div role="dialog">{children as never}</div> : null,
}));

import RecrutamentoPage from '../RecrutamentoPage';

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <RecrutamentoPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('RecrutamentoPage — assistente de nova vaga', () => {
  beforeEach(() => {
    criarVaga.mockReset();
    toastSuccess.mockReset();
    criarVaga.mockResolvedValue({ id: 'vaga-1' });
  });

  it('o botão \"Nova Vaga\" abre o assistente de três etapas (não o formulário simples)', async () => {
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: /Nova Vaga/i }));
    expect(await screen.findByText('Anunciar nova vaga')).toBeInTheDocument();
    expect(screen.getByText(/Etapa 1 de 3/)).toBeInTheDocument();
    expect(screen.queryByText('Anunciar Nova Vaga')).not.toBeInTheDocument();
  });

  it('\"Salvar rascunho\" grava a vaga com status rascunho e empresa do tenant', async () => {
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: /Nova Vaga/i }));
    fireEvent.change(await screen.findByLabelText(/Título da vaga/i), {
      target: { value: 'Analista de RH' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar rascunho/i }));

    await waitFor(() => expect(criarVaga).toHaveBeenCalledTimes(1));
    const payload = criarVaga.mock.calls[0][0];
    expect(payload).toMatchObject({
      empresa_id: 'empresa-1',
      titulo: 'Analista de RH',
      status: 'rascunho',
      data_abertura: null,
    });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Rascunho salvo!'));
  });
});
