import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DicaFluxoEntradas } from '../PontoFluxoEntradasDica';

describe('DicaFluxoEntradas', () => {
  it('mostra o intervalo completo da hora e as entradas registradas', () => {
    render(<DicaFluxoEntradas hour="08:00" count={3} total={10} ehPico={false} reduzido />);

    expect(screen.getByText('08:00 – 08:59')).toBeInTheDocument();
    expect(screen.getByText('Entradas registradas')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('calcula a participação no total exibido, não um valor fixo', () => {
    const { unmount } = render(<DicaFluxoEntradas hour="08:00" count={3} total={10} ehPico={false} reduzido />);
    expect(screen.getByText('30%')).toBeInTheDocument();
    unmount();

    render(<DicaFluxoEntradas hour="08:00" count={3} total={12} ehPico={false} reduzido />);
    expect(screen.getByText('25%')).toBeInTheDocument();
  });

  it('sem total não divide por zero', () => {
    render(<DicaFluxoEntradas hour="09:00" count={0} total={0} ehPico={false} reduzido />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('marca o pico de movimentação só quando o horário é o de maior volume', () => {
    const { unmount } = render(<DicaFluxoEntradas hour="08:00" count={5} total={9} ehPico reduzido />);
    expect(screen.getByText('Pico de movimentação')).toBeInTheDocument();
    unmount();

    render(<DicaFluxoEntradas hour="08:00" count={5} total={9} ehPico={false} reduzido />);
    expect(screen.queryByText('Pico de movimentação')).not.toBeInTheDocument();
  });
});
