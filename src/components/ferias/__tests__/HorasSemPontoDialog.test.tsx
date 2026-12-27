import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HorasSemPontoDialog } from '../HorasSemPontoDialog';

function abrir() {
  const onConfirmar = vi.fn();
  render(
    <HorasSemPontoDialog
      mensagem="Não há ponto desta pessoa em 6 mês(es) do período das férias: de 10/01/2026 a 09/07/2026."
      isPending={false}
      onCancelar={vi.fn()}
      onConfirmar={onConfirmar}
    />
  );
  return { onConfirmar, botao: screen.getByRole('button', { name: 'Calcular e aprovar' }) };
}
const escrever = (rotulo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });

describe('HorasSemPontoDialog', () => {
  it('explica o que falta e não aceita campo vazio', () => {
    const { botao } = abrir();
    expect(screen.getByText(/de 10\/01\/2026 a 09\/07\/2026/)).toBeInTheDocument();
    escrever('Horas extras a 50%', '12.5');
    escrever('Horas extras a 100%', '0');
    expect(botao).toBeDisabled();
  });

  it('zero vale como resposta e as horas seguem como número', () => {
    const { botao, onConfirmar } = abrir();
    escrever('Horas extras a 50%', '12.5');
    escrever('Horas extras a 100%', '0');
    escrever('Horas noturnas', '0');
    fireEvent.click(botao);
    expect(onConfirmar).toHaveBeenCalledWith({ he50: 12.5, he100: 0, noturno: 0 });
  });

  it('recusa hora negativa ou acima do limite', () => {
    const { botao } = abrir();
    escrever('Horas extras a 100%', '0');
    escrever('Horas noturnas', '0');
    escrever('Horas extras a 50%', '-1');
    expect(botao).toBeDisabled();
    escrever('Horas extras a 50%', '1001');
    expect(botao).toBeDisabled();
  });
});
