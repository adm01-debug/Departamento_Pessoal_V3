import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GuiasTable, type GuiaLinha } from '../GuiasTable';

// Etapa 090 do QA: guia sem código de barras não pode ser paga em banco nenhum.
// A tela tem de dizer isso na linha, não só omitir o campo.

const base: GuiaLinha = {
  id: 'g-1',
  competencia: '2026-11',
  valor_total: 1234.56,
  data_vencimento: '2099-12-20',
  status: 'pendente',
};

describe('GuiasTable — estado de pagamento', () => {
  it('guia sem código de barras é marcada como não pagável', () => {
    render(
      <GuiasTable
        guias={[{ ...base, codigo_barras: null }]}
        tabela="guias_inss"
        emptyMessage="Nenhuma"
        onMarcarPaga={vi.fn()}
      />
    );
    expect(screen.getByText(/Sem código de barras — não pagável/i)).toBeInTheDocument();
  });

  it('guia com código de barras mostra o código, sem o aviso', () => {
    render(
      <GuiasTable
        guias={[{ ...base, codigo_barras: '85800000000123456789012345678901234567890123' }]}
        tabela="guias_inss"
        emptyMessage="Nenhuma"
        onMarcarPaga={vi.fn()}
      />
    );
    expect(screen.queryByText(/não pagável/i)).toBeNull();
    expect(screen.getByText(/^85800000/)).toBeInTheDocument();
  });
});
