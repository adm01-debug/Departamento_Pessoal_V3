import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegressoesRlsPanel } from '../RegressoesRlsPanel';
import { listarRegressoesRls, type RegressaoRls } from '@/services/seguranca/regressoesRlsService';

vi.mock('@/services/seguranca/regressoesRlsService', async () => {
  const real = await vi.importActual<typeof import('@/services/seguranca/regressoesRlsService')>(
    '@/services/seguranca/regressoesRlsService'
  );
  return { ...real, listarRegressoesRls: vi.fn() };
});

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

const HOJE = '2026-12-06T04:00:00.000Z';
const ONTEM = '2026-12-05T04:00:00.000Z';

function linha(over: Partial<RegressaoRls> & { id: string; scan_at: string }): RegressaoRls {
  return {
    cmd: 'SELECT',
    created_at: over.scan_at,
    motivo: 'USING (true) - unrestricted',
    policy_name: 'paises_read',
    tabela: 'paises',
    ...over,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RegressoesRlsPanel />
    </QueryClientProvider>
  );
}

describe('RegressoesRlsPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra o resumo da varredura e as políticas expostas', async () => {
    vi.mocked(listarRegressoesRls).mockResolvedValue([
      linha({ id: '1', scan_at: HOJE }),
      linha({ id: '2', scan_at: HOJE, tabela: 'cargos', policy_name: 'cargos_read' }),
      linha({ id: '3', scan_at: ONTEM }),
    ]);

    renderPanel();

    const resumo = await screen.findByTestId('resumo-regressoes-rls');
    expect(resumo.textContent).toContain('2 política(s) exposta(s) em 2 tabela(s)');
    expect(resumo.textContent).toContain('1 nova(s) e 0 corrigida(s)');
    expect(screen.getByTestId('tabela-regressoes-rls')).toBeInTheDocument();
    expect(screen.getByTestId('regressao-2')).toBeInTheDocument();
    expect(screen.queryByTestId('regressao-3')).not.toBeInTheDocument();
  });

  it('traduz o motivo técnico para linguagem de negócio', async () => {
    vi.mocked(listarRegressoesRls).mockResolvedValue([
      linha({ id: '1', scan_at: HOJE, motivo: 'authenticated role without tenant correlation' }),
    ]);

    renderPanel();

    expect(await screen.findByText('Política não separa os dados por empresa')).toBeInTheDocument();
  });

  it('filtra pela tabela digitada', async () => {
    vi.mocked(listarRegressoesRls).mockResolvedValue([
      linha({ id: '1', scan_at: HOJE, tabela: 'paises' }),
      linha({ id: '2', scan_at: HOJE, tabela: 'cargos', policy_name: 'cargos_read' }),
    ]);

    renderPanel();
    await screen.findByTestId('tabela-regressoes-rls');

    await userEvent.type(screen.getByTestId('filtro-regressoes-rls'), 'cargos');

    await waitFor(() => expect(screen.queryByTestId('regressao-1')).not.toBeInTheDocument());
    expect(screen.getByTestId('regressao-2')).toBeInTheDocument();
  });

  it('avisa quando nada corresponde ao filtro', async () => {
    vi.mocked(listarRegressoesRls).mockResolvedValue([linha({ id: '1', scan_at: HOJE })]);

    renderPanel();
    await screen.findByTestId('tabela-regressoes-rls');

    await userEvent.type(screen.getByTestId('filtro-regressoes-rls'), 'inexistente');

    expect(await screen.findByTestId('regressoes-rls-sem-filtro')).toBeInTheDocument();
  });

  it('não afirma "nenhuma regressão" quando a consulta falha', async () => {
    vi.mocked(listarRegressoesRls).mockRejectedValue(new Error('permission denied'));

    renderPanel();

    expect(await screen.findByTestId('erro-regressoes-rls')).toBeInTheDocument();
    expect(screen.queryByTestId('resumo-regressoes-rls')).not.toBeInTheDocument();
    expect(screen.queryByTestId('regressoes-rls-vazio')).not.toBeInTheDocument();
  });

  it('diz que não há varredura quando o banco está vazio', async () => {
    vi.mocked(listarRegressoesRls).mockResolvedValue([]);

    renderPanel();

    expect(await screen.findByTestId('regressoes-rls-vazio')).toBeInTheDocument();
  });

  it('exporta o CSV da varredura atual', async () => {
    vi.mocked(listarRegressoesRls).mockResolvedValue([linha({ id: '1', scan_at: HOJE })]);
    const criarUrl = vi.fn().mockReturnValue('blob:csv');
    const revogar = vi.fn();
    Object.assign(URL, { createObjectURL: criarUrl, revokeObjectURL: revogar });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderPanel();
    await screen.findByTestId('tabela-regressoes-rls');

    await userEvent.click(screen.getByTestId('exportar-regressoes-rls'));

    expect(criarUrl).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });
});
