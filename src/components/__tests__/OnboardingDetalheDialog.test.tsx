/**
 * CHECKLIST EDITÁVEL DA JORNADA — até aqui "Concluir" era a única escrita do
 * domínio: as 3 tarefas vinham do trigger do banco e nenhuma tela podia
 * acrescentar (exame admissional, crachá, treinamento) nem apagar um item que
 * não se aplica. Estes testes travam o CONTRATO do formulário e do excluir.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...rest }: React.ComponentProps<'button'>) => (
    <button onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  ),
}));
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.ComponentProps<'input'>) => <input {...props} />,
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: React.ComponentProps<'label'>) => <label htmlFor={htmlFor}>{children}</label>,
}));
vi.mock('@/components/ui/spinner', () => ({ Spinner: () => <span>carregando</span> }));

// O ConfirmDialog real é um AlertDialog do Radix; aqui o gatilho aparece junto
// de um "Confirmar" que executa a ação, para testar o caminho de exclusão.
vi.mock('@/components/ui/confirm-dialog', () => ({
  ConfirmDialog: ({ trigger, onConfirm }: { trigger?: ReactNode; onConfirm: () => void }) => (
    <>
      {trigger}
      <button onClick={() => onConfirm()}>Confirmar exclusão</button>
    </>
  ),
}));

import { OnboardingDetalheDialog } from '@/components/admissoes/OnboardingDetalheDialog';

const COLABORADOR = {
  id: 'adm-1',
  nome: 'Ana Silva Santos',
  cargo: 'Analista de RH',
  departamento: 'Recursos Humanos',
  created_at: '2026-12-01T00:00:00Z',
  tarefas: [
    { id: 'tar-1', titulo: 'Configuração de E-mail', descricao: 'Conta corporativa', concluida: false },
    { id: 'tar-2', titulo: 'Entrega de Kit', concluida: true },
  ],
};

function montar(props: Partial<React.ComponentProps<typeof OnboardingDetalheDialog>> = {}) {
  return render(
    <OnboardingDetalheDialog
      colaborador={COLABORADOR}
      open
      onOpenChange={vi.fn()}
      onConcluirTarefa={vi.fn()}
      onCopiarMensagemBoasVindas={vi.fn()}
      {...props}
    />
  );
}

describe('OnboardingDetalheDialog — nova tarefa', () => {
  it('sem `onCriarTarefa` não oferece o formulário (tela antiga intacta)', () => {
    montar();
    expect(screen.queryByTestId('abrir-nova-tarefa')).not.toBeInTheDocument();
  });

  it('abre o formulário e envia título, descrição e prazo', () => {
    const onCriarTarefa = vi.fn();
    montar({ onCriarTarefa });

    fireEvent.click(screen.getByTestId('abrir-nova-tarefa'));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: '  Exame médico admissional  ' } });
    fireEvent.change(screen.getByLabelText('Descrição (opcional)'), { target: { value: 'ASO na clínica' } });
    fireEvent.change(screen.getByLabelText('Prazo (dias)'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar tarefa' }));

    expect(onCriarTarefa).toHaveBeenCalledWith({
      titulo: 'Exame médico admissional',
      descricao: 'ASO na clínica',
      prazoDias: 3,
    });
  });

  it('só o título é obrigatório: sem descrição e sem prazo o payload vai enxuto', () => {
    const onCriarTarefa = vi.fn();
    montar({ onCriarTarefa });

    fireEvent.click(screen.getByTestId('abrir-nova-tarefa'));
    expect(screen.getByRole('button', { name: 'Adicionar tarefa' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Crachá' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar tarefa' }));

    expect(onCriarTarefa).toHaveBeenCalledWith({ titulo: 'Crachá' });
  });

  it('enquanto grava, o botão fica travado e avisa', () => {
    const onCriarTarefa = vi.fn();
    const { rerender } = montar({ onCriarTarefa });
    fireEvent.click(screen.getByTestId('abrir-nova-tarefa'));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Crachá' } });

    rerender(
      <OnboardingDetalheDialog
        colaborador={COLABORADOR}
        open
        onOpenChange={vi.fn()}
        onConcluirTarefa={vi.fn()}
        onCopiarMensagemBoasVindas={vi.fn()}
        onCriarTarefa={onCriarTarefa}
        criandoTarefa
      />
    );

    expect(screen.getByRole('button', { name: 'Adicionando…' })).toBeDisabled();
  });

  it('cancelar fecha o formulário sem gravar', () => {
    const onCriarTarefa = vi.fn();
    montar({ onCriarTarefa });

    fireEvent.click(screen.getByTestId('abrir-nova-tarefa'));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Crachá' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByTestId('nova-tarefa-jornada')).not.toBeInTheDocument();
    expect(onCriarTarefa).not.toHaveBeenCalled();
  });
});

describe('OnboardingDetalheDialog — excluir tarefa', () => {
  it('sem `onExcluirTarefa` não há botão de excluir', () => {
    montar();
    expect(screen.queryByRole('button', { name: /Excluir tarefa/ })).not.toBeInTheDocument();
  });

  it('exclui a tarefa pedida depois da confirmação', () => {
    const onExcluirTarefa = vi.fn();
    montar({ onExcluirTarefa });

    // Uma linha por tarefa, concluída ou não.
    expect(screen.getAllByRole('button', { name: /Excluir tarefa/ })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Confirmar exclusão' })[0]);

    expect(onExcluirTarefa).toHaveBeenCalledWith('tar-1');
  });
});
