import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PontoJornadaEtapas } from '../PontoJornadaEtapas';

describe('PontoJornadaEtapas', () => {
  it('mostra as quatro etapas do dia na ordem das colunas', () => {
    render(<PontoJornadaEtapas entrada="08:00:00" />);

    const etapas = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(etapas[0]).toContain('Entrada');
    expect(etapas[1]).toContain('Saída Almoço');
    expect(etapas[2]).toContain('Retorno Almoço');
    expect(etapas[3]).toContain('Saída');
  });

  it('etapa com batida mostra a hora e etapa sem batida mostra --:--', () => {
    render(<PontoJornadaEtapas entrada="08:12:00" saidaIntervalo="12:03:00" />);

    expect(screen.getByText('08:12')).toBeInTheDocument();
    expect(screen.getByText('12:03')).toBeInTheDocument();
    expect(screen.getAllByText('--:--')).toHaveLength(2);
  });

  it('marca como registrada apenas a etapa que tem batida', () => {
    render(<PontoJornadaEtapas entrada="08:00:00" retornoIntervalo="13:00:00" />);

    const registradas = screen
      .getAllByRole('listitem')
      .map((item) => item.querySelector('[data-registrada]')?.getAttribute('data-registrada'));
    expect(registradas).toEqual(['sim', 'nao', 'sim', 'nao']);
  });

  it('hora fora do formato nao vira batida inventada', () => {
    render(<PontoJornadaEtapas entrada="invalido" />);

    expect(screen.getAllByText('--:--')).toHaveLength(4);
  });
});
