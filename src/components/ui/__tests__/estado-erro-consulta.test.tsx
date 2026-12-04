import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EstadoErroConsulta } from '../estado-erro-consulta';

describe('EstadoErroConsulta (etapa 072)', () => {
  it('diz que não foi possível carregar e não afirma dado vazio', () => {
    render(<EstadoErroConsulta />);
    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('Não foi possível carregar os dados');
    expect(alerta).not.toHaveTextContent('Nenhum');
    expect(alerta).not.toHaveTextContent('0');
  });

  it('expõe a ação de tentar novamente quando recebe o refetch', () => {
    const refetch = vi.fn();
    render(<EstadoErroConsulta onTentarNovamente={refetch} />);
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('sem refetch não oferece botão morto', () => {
    render(<EstadoErroConsulta />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('aceita título específico da tela', () => {
    render(<EstadoErroConsulta titulo="Não foi possível carregar a folha" data-testid="erro-folha" />);
    expect(screen.getByTestId('erro-folha')).toHaveTextContent('Não foi possível carregar a folha');
  });
});
