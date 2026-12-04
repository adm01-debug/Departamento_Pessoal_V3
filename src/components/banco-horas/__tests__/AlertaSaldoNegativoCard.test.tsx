/**
 * Alerta de saldos negativos + crédito vencido (CLT art. 59 §3º — etapa 127).
 *
 * O card antes devolvia `null` sempre que ninguém estava no vermelho; com a
 * regra de vencimento ele também precisa aparecer quando o crédito de alguém
 * passou do prazo do acordo, porque isso virou dívida da empresa (hora extra).
 */
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { ApuracaoDoColaborador, SaldoDoColaborador } from '../bancoHorasComum';

vi.mock('@/lib/motionMode', () => ({ useMovimentoReduzido: () => true }));

import { AlertaSaldoNegativoCard } from '../AlertaSaldoNegativoCard';

const apuracao: ApuracaoDoColaborador = {
  id: 'colab-1',
  nome: 'Maria Silva',
  departamento: 'Operações',
  saldoDisponivel: 2,
  saldoVencido: 8,
  saldoAcimaDoTeto: 0,
  horasAPagar: 8,
  creditos: [{ data: '2025-01-10', horas: 8, venceEm: '2025-07-10', vencido: true }],
  prazoMeses: 6,
  teto: null,
};

const negativo: SaldoDoColaborador = {
  id: 'colab-2',
  nome: 'João Souza',
  departamento: 'Logística',
  saldo: -6,
  data: '2026-06-01',
  registros: 1,
};

describe('AlertaSaldoNegativoCard', () => {
  it('sem negativos e sem vencido não renderiza nada', () => {
    const { container } = render(<AlertaSaldoNegativoCard saldos={[]} apuracoes={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renderiza pelo crédito vencido mesmo sem ninguém negativo', () => {
    render(<AlertaSaldoNegativoCard saldos={[]} apuracoes={[apuracao]} />);
    expect(screen.getByText('Vencido ou acima do teto (a pagar)')).toBeInTheDocument();
    expect(screen.getByText('Maria Silva')).toBeInTheDocument();
    expect(screen.getByText('prazo vencido')).toBeInTheDocument();
    expect(screen.getByText(/a pagar \(prazo do acordo\)/)).toBeInTheDocument();
  });

  it('lista o negativo e o vencido juntos', () => {
    render(<AlertaSaldoNegativoCard saldos={[negativo]} apuracoes={[apuracao]} />);
    expect(screen.getByText('João Souza')).toBeInTheDocument();
    expect(screen.getByText('Maria Silva')).toBeInTheDocument();
  });

  it('distingue excedente de teto de prazo vencido', () => {
    render(
      <AlertaSaldoNegativoCard
        saldos={[]}
        apuracoes={[{ ...apuracao, saldoVencido: 0, saldoAcimaDoTeto: 8, horasAPagar: 8 }]}
      />
    );
    expect(screen.getByText('acima do teto')).toBeInTheDocument();
  });
});
