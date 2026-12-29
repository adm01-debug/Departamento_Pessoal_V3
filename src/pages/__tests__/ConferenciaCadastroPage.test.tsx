import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import ConferenciaCadastroPage from '@/pages/ConferenciaCadastroPage';

// Pessoas e valores inventados.
const s = vi.hoisted(() => ({
  listarDiferencas: vi.fn(),
  listarSituacoes: vi.fn(),
  nomesDasListas: vi.fn(),
  resolver: vi.fn(),
  registrar: vi.fn(async () => undefined),
}));
vi.mock('@/services/conferenciaCadastroService', () => ({ conferenciaCadastroService: s }));
vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: s.registrar }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'e1' } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: ReactNode }) => <main>{children}</main>,
}));

const dif = (
  id: string,
  colaborador_id: string,
  campo: string,
  valores: Record<string, string | null>,
  extra = {}
) => ({
  id,
  colaborador_id,
  campo,
  valores,
  situacao: 'pendente',
  aberta_em: '2026-12-29T10:00:00Z',
  ...extra,
});
const pessoa = (colaborador_id: string, nome_completo: string, falta_para_ativar: string[] = []) => ({
  colaborador_id,
  nome_completo,
  status: 'pendente',
  cadastro_incompleto: falta_para_ativar.length > 0,
  falta_para_ativar,
  falta_completar: [],
  conferencias_pendentes: 0,
});

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ConferenciaCadastroPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => {
  vi.clearAllMocks();
  s.nomesDasListas.mockImplementation(async () => ({}));
  s.resolver.mockResolvedValue(true);
  s.listarSituacoes.mockResolvedValue([pessoa('p1', 'Ana Exemplo', ['cpf']), pessoa('p2', 'Bia Exemplo')]);
  s.listarDiferencas.mockResolvedValue([
    dif('c1', 'p1', 'celular', { dp: '64 90000-0001', carga: '64 90000-0002' }),
    dif('c2', 'p1', 'data_admissao', { bitrix: '2024-03-05', people_hub: '2024-05-03' }),
    dif('c3', 'p2', 'celular', { dp: null, bitrix: '64 90000-0003' }),
  ]);
});

describe('Conferência de Cadastro', () => {
  it('a rota pede a permissão do RH e o segundo fator', () => {
    const app = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const rota = app.slice(app.indexOf('path="conferencia-cadastro"')).split('</PermissionRoute>')[0];
    expect(rota).toContain('permission="colaboradores.create"');
    expect(rota).not.toContain('exigirMfa={false}');
  });

  it('mostra o valor de cada origem, por pessoa, e registra quem abriu', async () => {
    abrir();
    const ana = await screen.findByTestId('pessoa-p1');
    expect(within(ana).getByText('05/03/2024')).toBeInTheDocument();
    expect(within(ana).getByText('03/05/2024')).toBeInTheDocument();
    expect(within(ana).getByText('Banco antigo de pessoas')).toBeInTheDocument();
    expect(within(ana).getByRole('button', { name: 'Marque uma opção' })).toBeDisabled();
    await waitFor(() =>
      expect(s.registrar).toHaveBeenCalledWith('colaboradores', 'select', { empresaId: 'e1', registroCount: 2 })
    );
  });

  it('grava as escolhas da pessoa de uma vez, inclusive um valor digitado', async () => {
    const usuario = userEvent.setup();
    abrir();
    const ana = await screen.findByTestId('pessoa-p1');
    await usuario.type(within(ana).getByLabelText('Outro valor de Celular'), '64 90000-0009');
    await usuario.click(within(ana).getByRole('radio', { name: /Bitrix.*05\/03\/2024/ }));
    await usuario.click(within(ana).getByRole('button', { name: 'Confirmar 2 escolhas' }));

    await waitFor(() => expect(s.resolver).toHaveBeenCalledTimes(2));
    expect(s.resolver).toHaveBeenCalledWith({ id: 'c1', origem: 'outro', valor: '64 90000-0009' });
    expect(s.resolver).toHaveBeenCalledWith({ id: 'c2', origem: 'bitrix', valor: undefined });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('2 escolhas gravadas'));
    expect(s.listarDiferencas).toHaveBeenCalledTimes(2); // relê do banco
  });

  it('salário digitado vai em número: 2.750,50 não vira 2,75', async () => {
    s.listarDiferencas.mockResolvedValue([dif('s1', 'p2', 'salario_base', { dp: '2500', carga: '2700' })]);
    const usuario = userEvent.setup();
    abrir();
    const bia = await screen.findByTestId('pessoa-p2');
    await usuario.type(within(bia).getByLabelText('Outro valor de Salário'), '275050');
    await usuario.click(within(bia).getByRole('button', { name: 'Confirmar 1 escolha' }));
    await waitFor(() => expect(s.resolver).toHaveBeenCalledWith({ id: 's1', origem: 'outro', valor: '2750.5' }));
  });

  it('desligado: mostra a data da mesma origem e avisa quando ela não existe', async () => {
    s.listarDiferencas.mockResolvedValue([
      dif('t1', 'p1', 'status', { dp: 'ativo', bitrix: 'desligado', carga: 'desligado' }),
      dif('t2', 'p1', 'data_desligamento', { dp: null, bitrix: '2025-10-01' }),
    ]);
    const usuario = userEvent.setup();
    abrir();
    const ana = await screen.findByTestId('pessoa-p1');
    await usuario.click(within(ana).getByRole('radio', { name: /Bitrix.*Desligado/ }));
    expect(within(ana).getByText(/A saída em 01\/10\/2025 será gravada junto/)).toBeInTheDocument();
    expect(within(ana).getByRole('button', { name: 'Confirmar 1 escolha' })).toBeEnabled();
    await usuario.click(within(ana).getByRole('radio', { name: /Dado novo da carga.*Desligado/ }));
    expect(within(ana).getByRole('alert')).toHaveTextContent(/não informa a data de saída/);
    expect(within(ana).getByRole('button', { name: 'Marque uma opção' })).toBeDisabled();
  });

  it('origem sem valor não pode ser escolhida', async () => {
    abrir();
    const bia = await screen.findByTestId('pessoa-p2');
    expect(within(bia).getByRole('radio', { name: /Cadastro atual.*Sem informação/ })).toBeDisabled();
  });

  it('recusa do banco aparece com o nome do campo, e não vira sucesso', async () => {
    s.resolver.mockRejectedValue(new Error('valor invalido para este campo'));
    const usuario = userEvent.setup();
    abrir();
    const bia = await screen.findByTestId('pessoa-p2');
    await usuario.click(within(bia).getByRole('radio', { name: /Bitrix/ }));
    await usuario.click(within(bia).getByRole('button', { name: 'Confirmar 1 escolha' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Celular não foi gravado: valor invalido para este campo')
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('escolha que não muda o cadastro avisa onde acertar; manter o atual não avisa', async () => {
    s.resolver.mockResolvedValue(false);
    s.listarDiferencas.mockResolvedValue([
      dif('e1', 'p1', 'empregador_id', { dp: 'x', carga: 'y' }),
      dif('e2', 'p2', 'empregador_id', { dp: 'x', carga: 'y' }),
    ]);
    s.nomesDasListas.mockImplementation(async () => ({
      'empregador_id:x': 'Empresa X',
      'empregador_id:y': 'Empresa Y',
    }));
    const usuario = userEvent.setup();
    abrir();
    const bia = await screen.findByTestId('pessoa-p2');
    await usuario.click(within(bia).getByRole('radio', { name: /Empresa X/ }));
    await usuario.click(within(bia).getByRole('button', { name: 'Confirmar 1 escolha' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(toast.warning).not.toHaveBeenCalled();

    const ana = await screen.findByTestId('pessoa-p1');
    await usuario.click(within(ana).getByRole('radio', { name: /Empresa Y/ }));
    await usuario.click(within(ana).getByRole('button', { name: 'Confirmar 1 escolha' }));
    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(
        expect.stringMatching(/^Empresa que registra \(CNPJ\): a escolha ficou/)
      )
    );
  });

  it('cadastro sorteado pede só o "está certo"', async () => {
    s.listarDiferencas.mockResolvedValue([dif('a1', 'p2', 'amostra', { dp: 'sorteado' })]);
    const usuario = userEvent.setup();
    abrir();
    const bia = await screen.findByTestId('pessoa-p2');
    expect(within(bia).queryByText('Outro valor')).not.toBeInTheDocument();
    await usuario.click(within(bia).getByRole('radio', { name: /Conferi, está certo/ }));
    await usuario.click(within(bia).getByRole('button', { name: 'Confirmar 1 escolha' }));
    await waitFor(() => expect(s.resolver).toHaveBeenCalledWith({ id: 'a1', origem: 'dp', valor: undefined }));
  });

  it('cadastro incompleto diz o que falta e leva à ficha', async () => {
    const usuario = userEvent.setup();
    abrir();
    await screen.findByTestId('pessoa-p1');
    await usuario.click(screen.getByRole('tab', { name: 'Cadastro incompleto' }));
    expect(await screen.findByText('CPF')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Completar Ana Exemplo' })).toHaveAttribute(
      'href',
      '/colaboradores/editar/p1'
    );
    expect(screen.queryByText('Bia Exemplo')).not.toBeInTheDocument();
  });

  it('já resolvidas mostra o valor, quem escolheu e quando', async () => {
    s.listarDiferencas.mockResolvedValue([
      dif(
        'c9',
        'p1',
        'celular',
        { dp: '1' },
        {
          situacao: 'resolvida',
          origem_escolhida: 'outro',
          valor_escolhido: '64 90000-0009',
          escolhido_por_email: 'rh@exemplo.com.br',
          escolhido_em: '2026-12-29T15:30:00Z',
        }
      ),
    ]);
    const usuario = userEvent.setup();
    abrir();
    expect(await screen.findByText('Nenhuma diferença a resolver')).toBeInTheDocument();
    await usuario.click(screen.getByRole('tab', { name: 'Já resolvidas' }));
    const linha = (await screen.findByText('rh@exemplo.com.br')).closest('tr')!;
    expect(linha).toHaveTextContent('64 90000-0009');
    expect(linha).toHaveTextContent(/29\/12\/2026/);
  });

  it('falha de leitura mostra o erro, e não "nenhuma diferença"', async () => {
    s.listarDiferencas.mockRejectedValue(new Error('fora do ar'));
    abrir();
    expect(await screen.findByTestId('estado-erro-consulta')).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma diferença a resolver')).not.toBeInTheDocument();
  });
});
