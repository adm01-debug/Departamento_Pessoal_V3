import { describe, it, expect, vi } from 'vitest';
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
});
