import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { descreverAlertaCalculo, parseAlertaCalculo } from '../alertaCalculoFolha';
import { FolhaValidationAlerts } from '../FolhaValidationAlerts';
import { buildFolhaResumo } from '@/pages/folhaResumo';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.ComponentProps<'div'>) => <div {...props}>{children}</div>,
  },
}));

const resumoBase = {
  colaboradores: 12,
  totalProventos: 74_200,
  totalDescontos: 14_000,
  liquido: 60_200,
  inss: 7_420,
  fgts: 5_936,
  irrf: 2_000,
};

describe('parseAlertaCalculo', () => {
  it('lê o jsonb gravado pelo gatilho trigger_alerta_divergencia', () => {
    expect(
      parseAlertaCalculo({
        tipo: 'VARIACAO_SALARIAL_ALTA',
        base_meses: 3,
        media_anterior: 6055.83,
        valor_atual: 9100.5,
        variacao_percentual: 50.28,
        mensagem: 'Variacao de proventos por colaborador superior a 30%.',
      })
    ).toEqual({
      tipo: 'VARIACAO_SALARIAL_ALTA',
      mensagem: 'Variacao de proventos por colaborador superior a 30%.',
      variacaoPercentual: 50.28,
      mediaAnterior: 6055.83,
      valorAtual: 9100.5,
      baseMeses: 3,
    });
  });

  it('aceita números em texto, como o jsonb de numeric costuma chegar', () => {
    const alerta = parseAlertaCalculo({ tipo: 'X', variacao_percentual: '-41.70', media_anterior: '100.00' });
    expect(alerta?.variacaoPercentual).toBe(-41.7);
    expect(alerta?.mediaAnterior).toBe(100);
  });

  it('devolve null para ausência de alerta, tipos errados e objeto sem tipo nem mensagem', () => {
    expect(parseAlertaCalculo(null)).toBeNull();
    expect(parseAlertaCalculo(undefined)).toBeNull();
    expect(parseAlertaCalculo('VARIACAO')).toBeNull();
    expect(parseAlertaCalculo([{ tipo: 'VARIACAO' }])).toBeNull();
    expect(parseAlertaCalculo({ base_meses: 3 })).toBeNull();
  });

  it('não inventa números quando o jsonb traz campos inválidos', () => {
    const alerta = parseAlertaCalculo({ tipo: 'VARIACAO', variacao_percentual: 'muito', base_meses: null });
    expect(alerta).toMatchObject({ variacaoPercentual: null, baseMeses: null, valorAtual: null });
  });
});

describe('descreverAlertaCalculo', () => {
  it('monta mensagem com variação, valores e base', () => {
    const texto = descreverAlertaCalculo({
      tipo: 'VARIACAO_SALARIAL_ALTA',
      mensagem: 'Variação alta.',
      variacaoPercentual: 50.28,
      mediaAnterior: 6055.83,
      valorAtual: 9100.5,
      baseMeses: 3,
    });
    expect(texto).toContain('Variação alta.');
    expect(texto).toContain('+50.28%');
    expect(texto).toContain('base: 3 folha(s) fechada(s)');
  });

  it('omite o que o banco não informou', () => {
    const texto = descreverAlertaCalculo({
      tipo: 'VARIACAO_SALARIAL_ALTA',
      mensagem: 'Variação alta.',
      variacaoPercentual: null,
      mediaAnterior: null,
      valorAtual: null,
      baseMeses: null,
    });
    expect(texto).toBe('Variação alta.');
  });
});

describe('buildFolhaResumo com alerta do banco', () => {
  it('propaga o alerta_calculo do cabeçalho da folha', () => {
    const resumo = buildFolhaResumo({
      id: 'folha-1',
      status: 'calculada',
      alerta_calculo: { tipo: 'VARIACAO_SALARIAL_ALTA', mensagem: 'Variação alta.' },
      folha_itens: [],
    });
    expect(resumo.alertaCalculo).toMatchObject({ tipo: 'VARIACAO_SALARIAL_ALTA' });
  });

  it('fica em null quando a folha não tem alerta', () => {
    expect(buildFolhaResumo({ id: 'folha-1', status: 'calculada', folha_itens: [] }).alertaCalculo).toBeNull();
  });
});

describe('FolhaValidationAlerts com alerta do banco', () => {
  it('mostra a divergência registrada pelo gatilho e derruba o score', () => {
    render(
      <FolhaValidationAlerts
        resumo={{
          ...resumoBase,
          alertaCalculo: {
            tipo: 'VARIACAO_SALARIAL_ALTA',
            mensagem: 'Variação de proventos por colaborador superior a 30%.',
            variacaoPercentual: 50.28,
            mediaAnterior: 6055.83,
            valorAtual: 9100.5,
            baseMeses: 3,
          },
        }}
        competencia="07/2026"
      />
    );

    expect(screen.getByText(/Variação de proventos por colaborador superior a 30%/)).toBeInTheDocument();
    expect(screen.getByText(/\+50\.28%/)).toBeInTheDocument();
    expect(screen.getByText('Score: 70/100')).toBeInTheDocument();
    // Divergência não bloqueia o encerramento: o selo de 'critical' não aparece.
    expect(screen.queryByText(/Bloqueia Encerramento/i)).not.toBeInTheDocument();
  });

  it('sem alerta do banco a folha permanece com score cheio', () => {
    render(<FolhaValidationAlerts resumo={{ ...resumoBase, alertaCalculo: null }} competencia="07/2026" />);
    expect(screen.getByText('Score: 100/100')).toBeInTheDocument();
    expect(screen.getByText(/Folha de Excelência/)).toBeInTheDocument();
  });
});
