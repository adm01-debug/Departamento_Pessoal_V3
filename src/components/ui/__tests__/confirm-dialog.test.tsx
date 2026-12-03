import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConfirmDialog } from '../confirm-dialog';
import { Button } from '../button';

function montar(onConfirm = vi.fn()) {
  render(
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon" aria-label="Excluir">
          X
        </Button>
      }
      titulo="Excluir a jornada?"
      descricao="Esta ação não pode ser desfeita e apaga os horários vinculados."
      onConfirm={onConfirm}
    />
  );
  return onConfirm;
}

describe('ConfirmDialog', () => {
  it('não chama onConfirm quando o usuário cancela', async () => {
    const onConfirm = montar();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('chama onConfirm uma única vez ao confirmar e fecha', async () => {
    const onConfirm = montar();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const botoes = await screen.findAllByRole('button', { name: 'Excluir' });
    fireEvent.click(botoes[botoes.length - 1]);

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('mantém o diálogo aberto enquanto a exclusão está pendente', async () => {
    let liberar: () => void = () => {};
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          liberar = resolve;
        })
    );
    montar(onConfirm);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const botoes = await screen.findAllByRole('button', { name: /Excluir/ });
    fireEvent.click(botoes[botoes.length - 1]);

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('alertdialog')).toBeTruthy();

    liberar();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });
});
