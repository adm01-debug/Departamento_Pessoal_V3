import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RecrutamentoPage from '@/pages/RecrutamentoPage';

const { criarVaga } = vi.hoisted(() => ({ criarVaga: vi.fn() }));

// Radix (Select/Dialog) depende de APIs de ponteiro que o jsdom não implementa.
beforeAll(() => {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => undefined,
  });
});

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1', nome: 'Empresa 1' } }),
}));

vi.mock('@/services/recrutamentoService', () => ({
  recrutamentoService: {
    listarVagas: vi.fn().mockResolvedValue([]),
    listarCandidaturas: vi.fn().mockResolvedValue([]),
    listarCandidatos: vi.fn().mockResolvedValue([]),
    criarVaga,
    atualizarVaga: vi.fn().mockResolvedValue({}),
    excluirVaga: vi.fn().mockResolvedValue(undefined),
    criarCandidatura: vi.fn(),
    atualizarCandidatura: vi.fn(),
  },
}));

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <RecrutamentoPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function abrirFormulario() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /Nova Vaga/i }));
  const dialog = await screen.findByRole('dialog');
  return { user, dialog };
}

type Usuario = ReturnType<typeof userEvent.setup>;

/**
 * Preenche um campo de texto em UM evento. O `user.type` digita tecla por tecla
 * e, com a suíte inteira rodando em paralelo, o jsdom reagia entre as teclas e
 * embaralhava o valor — o teste falhava só no run completo.
 */
function preencher(elemento: HTMLElement, texto: string) {
  fireEvent.change(elemento, { target: { value: texto } });
}

async function escolher(user: Usuario, dialog: HTMLElement, rotulo: RegExp, opcao: string) {
  await user.click(within(dialog).getByRole('combobox', { name: rotulo }));
  await user.click(await screen.findByRole('option', { name: opcao }));
}

/** Adiciona um item num campo de pílulas do assistente (Enter confirma). */
function adicionar(dialog: HTMLElement, rotulo: string, item: string) {
  const campo = within(dialog).getByRole('textbox', { name: rotulo });
  preencher(campo, item);
  fireEvent.keyDown(campo, { key: 'Enter' });
}

/** Etapa 1 do assistente, com a faixa salarial divulgada. */
async function preencherBasico(user: Usuario, dialog: HTMLElement, min: string, max: string) {
  preencher(within(dialog).getByLabelText(/Título da vaga/i), 'Pessoa Desenvolvedora Sênior');
  preencher(within(dialog).getByPlaceholderText('Ex.: Tecnologia'), 'Tecnologia');
  await escolher(user, dialog, /Tipo de contratação/i, 'CLT');
  await escolher(user, dialog, /Senioridade/i, 'Sênior');
  await user.click(within(dialog).getByRole('radio', { name: /Remoto/i }));
  await user.click(within(dialog).getByRole('switch', { name: /Divulgar faixa salarial/i }));
  // O campo é mascarado em centavos: "450000" = R$ 4.500,00.
  preencher(within(dialog).getByRole('textbox', { name: 'Faixa salarial mínima' }), min);
  preencher(within(dialog).getByRole('textbox', { name: 'Faixa salarial máxima' }), max);
}

describe('RecrutamentoPage — formulário de vaga completo', () => {
  beforeEach(() => {
    criarVaga.mockReset();
    criarVaga.mockResolvedValue({ id: 'vaga-nova' });
  });

  it('envia cargo, tipo de contrato, faixa, descrição e benefícios ao criar a vaga', async () => {
    renderizar();
    const { user, dialog } = await abrirFormulario();

    await preencherBasico(user, dialog, '450000', '600000');
    await user.click(within(dialog).getByRole('button', { name: /Continuar/i }));

    preencher(
      await within(dialog).findByLabelText(/^Descrição/i, { selector: 'textarea' }),
      'Time de produto, escopo de ponta a ponta do sistema.'
    );
    adicionar(dialog, 'Requisitos da vaga', 'React');
    adicionar(dialog, 'Requisitos da vaga', 'TypeScript');
    adicionar(dialog, 'Benefícios da vaga', 'Plano de saúde');
    adicionar(dialog, 'Benefícios da vaga', 'Vale-refeição');
    await user.click(within(dialog).getByRole('button', { name: /Continuar/i }));

    await user.click(await within(dialog).findByRole('button', { name: /Publicar vaga/i }));

    await waitFor(() => expect(criarVaga).toHaveBeenCalledTimes(1));
    expect(criarVaga).toHaveBeenCalledWith({
      empresa_id: 'emp-1',
      titulo: 'Pessoa Desenvolvedora Sênior',
      cargo: 'Pessoa Desenvolvedora Sênior',
      departamento: 'Tecnologia',
      modalidade: 'Remoto',
      tipo_contrato: 'CLT',
      quantidade: 1,
      faixa_salarial_min: 4500,
      faixa_salarial_max: 6000,
      descricao: 'Time de produto, escopo de ponta a ponta do sistema.',
      beneficios_oferecidos: 'Plano de saúde, Vale-refeição',
      requisitos: 'React, TypeScript',
      status: 'aberta',
    });
  });

  it('bloqueia a publicação quando a faixa máxima é menor que a mínima', async () => {
    renderizar();
    const { user, dialog } = await abrirFormulario();

    await preencherBasico(user, dialog, '600000', '450000');
    await user.click(within(dialog).getByRole('button', { name: /Continuar/i }));

    expect(await within(dialog).findByText(/O máximo não pode ser menor que o mínimo/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Publicar vaga/i })).not.toBeInTheDocument();
    expect(criarVaga).not.toHaveBeenCalled();
  });
});
