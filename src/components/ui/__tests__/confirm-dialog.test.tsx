import { describe, it, expect, vi } from 'vitest';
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

  it('com motivo, só confirma depois de escrito e entrega o texto', () => {
    const onConfirm = vi.fn();
    renderDialog(onConfirm, { pedirMotivo: true, textoConfirmar: 'Arquivar' });
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    const confirmar = screen.getByRole('button', { name: 'Arquivar' });
    expect(confirmar).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: '  abc ' } });
    expect(confirmar).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: ' cadastro repetido ' } });
    fireEvent.click(confirmar);
    expect(onConfirm).toHaveBeenCalledWith('cadastro repetido');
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
});
