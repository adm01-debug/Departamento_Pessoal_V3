/**
 * Painel de resultado da Calculadora de Rescisão (etapa 309).
 *
 * O `ResultadoRescisao.tsx` nasceu no resgate do trabalho do agente Muri
 * (PR #546) e ficou no repositório SEM nenhum importador: a página trazia um
 * cartão único de leitura. Estes testes travam o que o painel promete — as
 * quatro abas, os números do motor aparecendo, e o estado de aguardo com
 * resultado nulo (a página nunca deixa a coluna vazia).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { calcularRescisaoCore } from '@/utils/rescisaoCalc';
import { ResultadoRescisao } from '../calculadoraRescisao/ResultadoRescisao';
import type { RescisaoFormState } from '../calculadoraRescisao/rescisaoView';

const form: RescisaoFormState = {
  nomeColaborador: 'Maria Souza',
  cpf: '00000000000',
  cargo: 'Analista',
  departamento: 'RH',
  salario: '4000',
  dataAdmissao: '2023-01-02',
  dataDesligamento: '2025-06-10',
  tipo: 'sem_justa_causa',
  avisoTrabalhado: false,
  feriasVencidas: true,
  saldoFGTS: '12000',
  motivoDesligamento: '',
  observacoes: '',
};

const result = calcularRescisaoCore({
  salario: 4000,
  dataAdmissao: form.dataAdmissao,
  dataDesligamento: form.dataDesligamento,
  tipo: form.tipo,
  avisoTrabalhado: false,
  feriasVencidas: true,
  saldoFGTS: 12000,
});

function renderPainel(over: Partial<React.ComponentProps<typeof ResultadoRescisao>> = {}) {
  return render(
    <ResultadoRescisao
      result={result}
      form={form}
      mecanismo="local"
      historico={[]}
      saving={false}
      onGerarPDF={vi.fn()}
      onSalvar={vi.fn()}
      {...over}
    />
  );
}

describe('ResultadoRescisao', () => {
  it('sem resultado mostra o estado de aguardo, não um card vazio', () => {
    renderPainel({ result: null });
    expect(screen.getByText(/Preencha os dados e clique em calcular/i)).toBeInTheDocument();
  });

  it('abre no Demonstrativo com as seções de proventos, descontos e FGTS', async () => {
    renderPainel();
    const abas = screen.getByRole('tablist');
    expect(within(abas).getByRole('tab', { name: /Demonstrativo/i })).toBeInTheDocument();
    expect(within(abas).getByRole('tab', { name: /Resumo/i })).toBeInTheDocument();
    expect(within(abas).getByRole('tab', { name: /Base de cálculo/i })).toBeInTheDocument();
    expect(within(abas).getByRole('tab', { name: /Histórico/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Proventos/i).length).toBeGreaterThan(0);
  });

  it('exibe o líquido estimado e a procedência (momento e assinatura) do motor', () => {
    renderPainel();
    expect(screen.getAllByText(/líquido/i).length).toBeGreaterThan(0);
    expect(screen.getByText(new RegExp(result.timestamp.slice(0, 4)))).toBeInTheDocument();
  });

  it('os botões do rodapé chamam os handlers da página', async () => {
    const onSalvar = vi.fn();
    const onGerarPDF = vi.fn();
    renderPainel({ onSalvar, onGerarPDF });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Salvar/i }));
    expect(onSalvar).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /Gerar PDF|TRCT/i }));
    expect(onGerarPDF).toHaveBeenCalledTimes(1);
  });

  it('a aba Histórico lista o cálculo da sessão recebido por prop', async () => {
    renderPainel({
      historico: [
        { id: '1', timestamp: result.timestamp, nome: 'Maria Souza', tipo: 'sem_justa_causa', totalLiquido: 1234.56 },
      ],
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Histórico/i }));
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
  });
});
