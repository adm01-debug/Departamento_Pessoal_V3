/**
 * Testes do dropdown de filtros salvos (etapa 237).
 *
 * O componente e o hook existiam (257f84a54 e 4b4e63d30) e foram apagados por
 * 784098567; a tabela `public.saved_filters` ficou viva e sem tela. Estes
 * testes cobrem o que a tela promete:
 *  1. lista os filtros salvos e aplica o escolhido na tela;
 *  2. "Salvar filtro atual" fica indisponivel quando a tela esta sem filtro —
 *     e `'all'`/`''` contam como sem filtro, nao como filtro;
 *  3. a estrela liga E desliga o padrao (sem o desligar, padrao posto por
 *     engano so sairia promovendo outro);
 *  4. sobrescrever manda os filtros atuais para o filtro existente;
 *  5. excluir chama a exclusao do filtro certo;
 *  6. estados de carregando e de lista vazia.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SavedFiltersDropdown } from '@/components/filtros/SavedFiltersDropdown';

const estado = {
  filtros: [] as Array<{ id: string; name: string; is_default: boolean; filters: Record<string, unknown> }>,
  isLoading: false,
};
const salvarFiltro = vi.fn();
const sobrescreverFiltro = vi.fn();
const excluirFiltro = vi.fn();
const definirPadrao = vi.fn();
const limparPadrao = vi.fn();

vi.mock('@/hooks/useSavedFilters', () => ({
  useSavedFilters: () => ({
    filtros: estado.filtros,
    filtroPadrao: estado.filtros.find((f) => f.is_default) ?? null,
    isLoading: estado.isLoading,
    error: null,
    salvarFiltro,
    sobrescreverFiltro,
    excluirFiltro,
    definirPadrao,
    limparPadrao,
    isSalvando: false,
    isExcluindo: false,
    isAtualizando: false,
  }),
}));

const FILTROS_ATIVOS = { search: '', status: 'ativo', departamento: 'all', cargo: 'all' };
const SEM_FILTRO = { search: '', status: 'all', departamento: 'all', cargo: 'all' };

function montar(currentFilters: Record<string, unknown>, onApplyFilter = vi.fn()) {
  const r = render(
    <SavedFiltersDropdown entityType="colaboradores" currentFilters={currentFilters} onApplyFilter={onApplyFilter} />
  );
  return { ...r, onApplyFilter };
}

beforeEach(() => {
  vi.clearAllMocks();
  estado.filtros = [];
  estado.isLoading = false;
});

describe('SavedFiltersDropdown', () => {
  it('lista os filtros salvos e aplica o escolhido', async () => {
    estado.filtros = [
      { id: 'f1', name: 'Ativos do RH', is_default: false, filters: { status: 'ativo', departamento: 'RH' } },
      { id: 'f2', name: 'Desligados', is_default: true, filters: { status: 'desligado' } },
    ];
    const { onApplyFilter } = montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));

    expect(await screen.findByText('Ativos do RH')).toBeInTheDocument();
    expect(screen.getByText('Desligados')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Ativos do RH'));
    expect(onApplyFilter).toHaveBeenCalledWith({ status: 'ativo', departamento: 'RH' });
  });

  it("trata 'all' e '' como ausencia de filtro e desabilita o salvar", async () => {
    montar(SEM_FILTRO);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    const item = await screen.findByText('Nenhum filtro ativo para salvar');
    expect(item.closest('[role="menuitem"]')).toHaveAttribute('aria-disabled', 'true');
  });

  it('abre o dialogo e salva o filtro atual com o nome digitado', async () => {
    montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    await userEvent.click(await screen.findByText('Salvar filtro atual'));

    const campo = await screen.findByLabelText('Nome do filtro');
    await userEvent.type(campo, 'Só ativos');
    await userEvent.click(screen.getByRole('button', { name: 'Filtro padrão' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar filtro' }));

    expect(salvarFiltro).toHaveBeenCalledWith({
      name: 'Só ativos',
      filters: FILTROS_ATIVOS,
      is_default: true,
    });
  });

  it('a estrela liga o padrao em quem nao e, e desliga em quem e', async () => {
    estado.filtros = [
      { id: 'f1', name: 'Sem padrao', is_default: false, filters: {} },
      { id: 'f2', name: 'Com padrao', is_default: true, filters: {} },
    ];
    montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Definir como padrão: Sem padrao' }));
    expect(definirPadrao).toHaveBeenCalledWith('f1');
    expect(limparPadrao).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Deixar de ser o padrão: Com padrao' }));
    expect(limparPadrao).toHaveBeenCalledWith('f2');
  });

  it('sobrescreve o filtro salvo com os filtros atuais da tela', async () => {
    estado.filtros = [{ id: 'f1', name: 'Antigo', is_default: false, filters: { status: 'desligado' } }];
    montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sobrescrever com os filtros atuais: Antigo' }));
    expect(sobrescreverFiltro).toHaveBeenCalledWith({ id: 'f1', filters: FILTROS_ATIVOS });
  });

  it('nao deixa sobrescrever quando a tela esta sem filtro', async () => {
    estado.filtros = [{ id: 'f1', name: 'Antigo', is_default: false, filters: {} }];
    montar(SEM_FILTRO);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    const botao = await screen.findByRole('button', { name: 'Sobrescrever com os filtros atuais: Antigo' });
    expect(botao).toBeDisabled();
  });

  it('exclui o filtro escolhido', async () => {
    estado.filtros = [{ id: 'f9', name: 'Para apagar', is_default: false, filters: {} }];
    montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Remover filtro: Para apagar' }));
    expect(excluirFiltro).toHaveBeenCalledWith('f9');
  });

  it('mostra carregando e, sem filtro salvo, o estado vazio', async () => {
    estado.isLoading = true;
    const { unmount } = montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    expect(await screen.findByLabelText('Carregando filtros')).toBeInTheDocument();
    unmount();

    estado.isLoading = false;
    montar(FILTROS_ATIVOS);
    await userEvent.click(screen.getByRole('button', { name: 'Filtros salvos' }));
    await waitFor(() => expect(screen.getByText('Nenhum filtro salvo')).toBeInTheDocument());
  });

  it('o contador no gatilho mostra quantos filtros existem', async () => {
    estado.filtros = [
      { id: 'a', name: 'A', is_default: false, filters: {} },
      { id: 'b', name: 'B', is_default: false, filters: {} },
      { id: 'c', name: 'C', is_default: false, filters: {} },
    ];
    montar(FILTROS_ATIVOS);
    expect(screen.getByRole('button', { name: 'Filtros salvos' })).toHaveTextContent('3');
  });
});
