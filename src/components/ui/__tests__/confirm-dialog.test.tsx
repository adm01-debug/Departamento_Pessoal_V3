import { describe, it, expect, vi } from 'vitest';
<<<<<<< ours
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../button';
import { ConfirmDialog } from '../confirm-dialog';

function renderDialog(onConfirm: () => void, props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
  return render(
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon" aria-label="Excluir">
          <span aria-hidden>lixeira</span>
        </Button>
      }
      titulo="Excluir o documento Contrato.pdf?"
      descricao="O arquivo também sai do cofre. Esta ação não pode ser desfeita."
      onConfirm={onConfirm}
      {...props}
    />
  );
}

describe('ConfirmDialog', () => {
  it('não chama onConfirm quando o usuário cancela', () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('chama onConfirm uma única vez ao confirmar', () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir', selector: '[role="alertdialog"] *' } as never));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('mostra o texto de confirmação informado e trava os botões enquanto pendente', () => {
    const onConfirm = vi.fn();
    // Estado controlado por fora (ação que mora num menu): quem manda é o chamador.
    const { rerender } = renderDialog(onConfirm, {
      textoConfirmar: 'Remover acesso',
      abertoExterno: true,
      onAbertoExternoChange: () => undefined,
    });
    rerender(
      <ConfirmDialog
        titulo="Excluir o documento Contrato.pdf?"
        descricao="O arquivo também sai do cofre. Esta ação não pode ser desfeita."
        textoConfirmar="Remover acesso"
        abertoExterno
        onAbertoExternoChange={() => undefined}
        onConfirm={onConfirm}
        pendente
      />
    );

    expect(screen.getByRole('button', { name: /Remover acesso/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });
=======
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '../confirm-dialog';

function setup(onConfirm = vi.fn()) {
  render(
    <ConfirmDialog
      trigger={<button type="button">Excluir</button>}
      titulo="Excluir a rubrica INSS?"
      descricao="Esta ação não pode ser desfeita."
      onConfirm={onConfirm}
    />
  );
  return { onConfirm };
}

describe('ConfirmDialog', () => {
  it('não mostra o diálogo antes do clique no gatilho', () => {
    setup();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('não chama onConfirm quando o usuário cancela', async () => {
    const { onConfirm } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('chama onConfirm uma única vez ao confirmar', async () => {
    const { onConfirm } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const confirmar = await screen.findAllByRole('button', { name: 'Excluir' });
    await userEvent.click(confirmar[confirmar.length - 1]);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
>>>>>>> theirs
});
