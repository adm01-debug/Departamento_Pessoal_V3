import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const e = vi.hoisted(() => ({
  tabelas: {} as Record<string, { data: unknown; error: unknown }>,
  rpc: vi.fn(),
  upsert: vi.fn(),
  atualizarCargo: vi.fn(),
  atualizarDepto: vi.fn(),
  erro: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const resposta = () => Promise.resolve(e.tabelas[tabela] ?? { data: [], error: null });
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        maybeSingle: () => q,
        upsert: (...a: unknown[]) => e.upsert(...a),
        then: (ok: (v: unknown) => unknown, falha: (v: unknown) => unknown) => resposta().then(ok, falha),
      };
      return q;
    },
    rpc: (...a: unknown[]) => e.rpc(...a),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: e.erro } }));
// Select nativo: o que se testa é a regra da tela, não o componente de lista.
vi.mock('@/components/forms/FormSelect', () => ({
  FormSelect: ({
    label,
    value,
    options,
    onChange,
    disabled,
  }: {
    label: string;
    value?: string;
    options: { value: string; label: string; disabled?: boolean }[];
    onChange: (v: string) => void;
    disabled?: boolean;
  }) => (
    <label>
      {label}
      <select value={value} disabled={disabled} onChange={(ev) => onChange(ev.target.value)}>
        <option value="" />
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  ),
}));
vi.mock('@/components/ui/catalogo-combobox', () => ({ CatalogoCombobox: () => null }));

const CARGOS = [
  { id: 'dir', nome: 'Direção', ativo: true, substituicao: 'juntos', tipo_contrato_padrao: null },
  { id: 'ana', nome: 'Analista', ativo: true },
  { id: 'tec', nome: 'Tecnologia', ativo: true },
];
vi.mock('@/hooks/useCargos', () => ({
  useCargos: () => ({
    cargos: CARGOS,
    total: 3,
    atualizar: e.atualizarCargo,
    criar: vi.fn(),
    setSearch: vi.fn(),
    setPage: vi.fn(),
  }),
}));
vi.mock('@/hooks/useDepartamentos', () => ({
  useDepartamentos: () => ({ criar: vi.fn(), atualizar: e.atualizarDepto, empresaId: 'emp' }),
}));
vi.mock('@/components/layout/EntityPageContainer', () => ({
  EntityPageContainer: ({ items, renderRow }: { items: unknown[]; renderRow: (i: unknown) => ReactNode }) => (
    <table>
      <tbody>{items.map(renderRow)}</tbody>
    </table>
  ),
}));

import CargosPage from '../CargosPage';
import { NovoDepartamentoDialog } from '@/components/departamentos/NovoDepartamentoDialog';
import { ComissaoDestinosCard } from '@/components/comissoes/ComissaoDestinosCard';
import { CadastrosPendentesCard } from '@/components/colaboradores/CadastrosPendentesCard';
import { colaboradorFormSchema } from '../colaboradorFormSchema';

const abrir = (tela: ReactNode) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        {tela}
      </QueryClientProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  e.tabelas = {
    cargos: { data: { substituicao: 'juntos' }, error: null },
    cargos_substitutos: {
      data: [
        { substituto_id: 'ana', ordem: 1 },
        { substituto_id: 'tec', ordem: 2 },
      ],
      error: null,
    },
  };
  e.rpc.mockResolvedValue({ data: null, error: null });
  e.upsert.mockResolvedValue({ error: null });
  e.atualizarCargo.mockResolvedValue({});
  e.atualizarDepto.mockResolvedValue({});
});

describe('cargo: vínculo esperado e substitutos', () => {
  const editar = async () => {
    abrir(<CargosPage />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Editar cargo' })[0]);
    return screen.findByLabelText('Primeiro substituto');
  };

  it('abre com a dupla gravada e salva o vínculo sem mexer nos substitutos', async () => {
    expect(await editar()).toHaveValue('ana');
    expect(screen.getByLabelText('Segundo substituto')).toHaveValue('tec');
    expect(screen.getByRole('switch', { name: 'Só vale com os dois juntos' })).toBeChecked();
    await userEvent.selectOptions(screen.getByLabelText('Vínculo esperado'), 'representante');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(e.atualizarCargo).toHaveBeenCalledWith({
        id: 'dir',
        data: expect.objectContaining({ tipo_contrato_padrao: 'representante' }),
      })
    );
    expect(e.rpc).not.toHaveBeenCalled();
  });

  it('tirar um dos dois desfaz o "juntos" e troca a lista de uma vez', async () => {
    await editar();
    await userEvent.selectOptions(screen.getByLabelText('Segundo substituto'), 'ninguem');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(e.rpc).toHaveBeenCalledWith('definir_substitutos_do_cargo', {
        _cargo_id: 'dir',
        _substitutos: ['ana'],
        _juntos: false,
      })
    );
  });

  it('se os substitutos forem recusados, avisa e não grava o cargo', async () => {
    e.rpc.mockResolvedValue({ data: null, error: { message: 'recusado' } });
    await editar();
    await userEvent.selectOptions(screen.getByLabelText('Segundo substituto'), 'ninguem');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(e.erro).toHaveBeenCalled());
    expect(e.atualizarCargo).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('departamento: cargo que chefia e cidade', () => {
  it('grava o cargo e exige cidade com estado', async () => {
    abrir(<NovoDepartamentoDialog open onOpenChange={vi.fn()} departamento={{ id: 'd1', nome: 'Vendas' }} />);
    await userEvent.selectOptions(screen.getByLabelText('Cargo que chefia'), 'dir');
    await userEvent.type(screen.getByLabelText('Cidade'), 'Rio Verde');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(e.atualizarDepto).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByLabelText('Estado'), 'GO');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(e.atualizarDepto).toHaveBeenCalledWith({
        id: 'd1',
        data: {
          nome: 'Vendas',
          ativo: true,
          cargo_chefe_id: 'dir',
          cidade: 'Rio Verde',
          uf: 'GO',
          expediente_dias: null,
          expediente_entrada: null,
          expediente_saida: null,
          expediente_intervalo_minutos: null,
        },
      })
    );
  });
});

describe('departamento: horário', () => {
  it('sem o almoço fica a confirmar; completo, grava em minutos', async () => {
    abrir(
      <NovoDepartamentoDialog
        open
        onOpenChange={vi.fn()}
        departamento={{
          id: 'd1',
          nome: 'Gravação',
          expediente_dias: [1, 2, 3, 4],
          expediente_entrada: '08:00:00',
          expediente_saida: '18:00:00',
        }}
      />
    );
    expect(screen.getByText(/A confirmar: enquanto faltar algum campo/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sex' }));
    await userEvent.type(screen.getByLabelText('Almoço (min)'), '72');
    expect(screen.queryByText(/A confirmar/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(e.atualizarDepto).toHaveBeenCalledWith({
        id: 'd1',
        data: expect.objectContaining({
          expediente_dias: [1, 2, 3, 4, 5],
          expediente_entrada: '08:00',
          expediente_saida: '18:00',
          expediente_intervalo_minutos: 72,
        }),
      })
    );
  });
});

describe('comissão: como é paga', () => {
  it('representante só por conta a pagar, e sem definição fica vazio', async () => {
    e.tabelas.comissao_destinos = { data: [{ tipo_contrato: 'clt', destino: 'folha' }], error: null };
    abrir(<ComissaoDestinosCard empresaId="emp" />);
    expect(await screen.findByLabelText('CLT (Efetivo)')).toHaveValue('folha');
    const rep = screen.getByLabelText('Representante comercial');
    expect(rep).toHaveValue('');
    expect(rep.querySelector('option[value="folha"]')).toBeDisabled();
    await userEvent.selectOptions(rep, 'conta_a_pagar');
    expect(e.upsert).toHaveBeenCalledWith(
      { empresa_id: 'emp', tipo_contrato: 'representante', destino: 'conta_a_pagar' },
      { onConflict: 'empresa_id,tipo_contrato' }
    );
  });
});

describe('cadastros para completar', () => {
  it('mostra quem é e o que falta, sem quem já saiu', async () => {
    const p = (id: string, nome: string, status: string, falta: string[]) => ({
      colaborador_id: id,
      nome_completo: nome,
      status,
      falta_para_ativar: [],
      falta_completar: falta,
    });
    e.tabelas.vw_colaboradores_situacao_cadastro = {
      data: [
        p('1', 'Fulano', 'ativo', ['empregador_id']),
        p('2', 'Beltrano', 'desligado', ['unidade']),
        p('3', 'Sicrano', 'ativo', []),
      ],
      error: null,
    };
    abrir(<CadastrosPendentesCard empresaId="emp" />);
    expect(await screen.findByText('1 cadastro para completar')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ver quem' }));
    expect(screen.getByRole('link', { name: 'Fulano' })).toHaveAttribute('href', '/colaboradores/editar/1');
    expect(screen.getByText('Falta ver: CNPJ de registro')).toBeInTheDocument();
  });
});

describe('ficha: quem usa sistema precisa de e-mail corporativo', () => {
  const base = {
    nome_completo: 'Fulano de Tal',
    cpf: '52998224725',
    data_nascimento: '1990-01-01',
    nome_mae: 'Mãe',
    data_admissao: '2027-01-04',
    cargo: 'Analista',
    departamento: 'Compras',
    salario_base: 3000,
  };
  it.each([
    [{ usa_sistema: true }, false],
    [{ usa_sistema: true, email_corporativo: '' }, false],
    [{ usa_sistema: true, email_corporativo: 'fulano@promobrindes.com.br' }, true],
    [{ usa_sistema: false }, true],
    [{ usa_sistema: null, email_corporativo: null }, true],
    [{ email_corporativo: 'sem arroba' }, false],
  ])('%j aceita = %s', (extra, aceita) => {
    expect(colaboradorFormSchema.safeParse({ ...base, ...extra }).success).toBe(aceita);
  });
});

describe('ficha: representante não tem salário fixo', () => {
  const ficha = {
    nome_completo: 'Fulano de Tal',
    cpf: '52998224725',
    data_nascimento: '1990-01-01',
    nome_mae: 'Mãe',
    data_admissao: '2027-01-04',
    cargo: 'Vendedor',
    departamento: 'Vendas',
    salario_base: 0,
  };
  it.each([
    ['representante', true],
    ['clt', false],
  ] as const)('%s com salário zero: aceita = %s', (tipo_contrato, aceita) => {
    expect(colaboradorFormSchema.safeParse({ ...ficha, tipo_contrato }).success).toBe(aceita);
  });
});
