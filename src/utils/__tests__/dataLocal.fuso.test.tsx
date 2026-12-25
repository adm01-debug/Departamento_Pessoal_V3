import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { dataLocal } from '@/utils/dateLocal';
import { faixaIdade, idadeNaAdmissao } from '@/lib/regrasTrabalhistas';
import { formatarPeriodo } from '@/components/avaliacao/desempenhoComum';
import { GuiasTable } from '@/components/obrigacoes/GuiasTable';
import { FgtsDigitalTable } from '@/components/obrigacoes/FgtsDigitalTable';

const texto = vi.hoisted(() => [] as string[]);
vi.mock('jspdf-autotable', () => ({
  default: (doc: { lastAutoTable?: { finalY: number } }, opcoes: { body?: unknown[][] }) => {
    texto.push(JSON.stringify(opcoes.body ?? []));
    doc.lastAutoTable = { finalY: 50 };
  },
}));

const TZ_ORIGINAL = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'America/Sao_Paulo';
});
afterAll(() => {
  if (TZ_ORIGINAL === undefined) delete process.env.TZ;
  else process.env.TZ = TZ_ORIGINAL;
});

describe('datas DATE no fuso de São Paulo', () => {
  it('o fuso do teste reproduz o defeito original', () => {
    expect(new Date('2027-01-04').getDate()).toBe(3);
  });

  it('dataLocal mantém o dia, o mês de YYYY-MM e o instante de timestamps', () => {
    expect(dataLocal('2027-01-04').toLocaleDateString('pt-BR')).toBe('04/01/2027');
    expect(dataLocal('2027-01').getMonth()).toBe(0);
    expect(dataLocal('2027-01-04T02:00:00Z').getTime()).toBe(Date.parse('2027-01-04T02:00:00Z'));
    expect(Number.isNaN(dataLocal('').getTime())).toBe(true);
    expect(Number.isNaN(dataLocal('2027-13-40').getTime())).toBe(true);
  });

  it('período do ciclo de avaliação mostra o dia gravado', () => {
    expect(formatarPeriodo('2027-01-04', '2027-01-23')).toBe('04/01/2027 - 23/01/2027');
  });

  it('PDF de férias sai com o período gravado', async () => {
    const { gerarAvisoFeriasPDF } = await import('@/utils/avisoFeriasPDF');
    await gerarAvisoFeriasPDF({
      ferias: { id: 'f1', data_inicio: '2027-01-04', data_fim: '2027-01-23' },
      colaborador: { nome_completo: 'Pessoa Teste', data_admissao: '2020-03-02' },
      empresa: { razao_social: 'Empresa Teste' },
    } as unknown as Parameters<typeof gerarAvisoFeriasPDF>[0]);
    const tudo = texto.join(' ');
    expect(tudo).toContain('04/01/2027 a 23/01/2027');
    expect(tudo).toContain('02/03/2020');
    expect(tudo).toContain('02/01/2027'); // pagamento: 2 dias antes do início
  });
});

describe('guia que vence hoje', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-25T15:00:00-03:00'), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const guia = (data_vencimento: string) => ({
    id: data_vencimento,
    competencia: '2026-11',
    valor_total: 10,
    data_vencimento,
    status: 'pendente',
  });

  it('só fica vermelha no dia seguinte ao vencimento', () => {
    render(
      <GuiasTable
        guias={[guia('2026-12-24'), guia('2026-12-25')]}
        tabela="guias_fgts"
        emptyMessage=""
        onMarcarPaga={vi.fn()}
      />
    );
    expect(screen.getByText('24/12/2026').className).toContain('text-destructive');
    expect(screen.getByText('25/12/2026').className).not.toContain('text-destructive');
  });

  it('FGTS Digital segue a mesma regra', () => {
    const linha = (vencimento: string) =>
      ({ ...guia(vencimento), vencimento, tipo: 'mensal', protocolo: null }) as unknown as Parameters<
        typeof FgtsDigitalTable
      >[0]['guias'][number];
    render(
      <FgtsDigitalTable guias={[linha('2026-12-24'), linha('2026-12-25')]} emptyMessage="" onMarcarPaga={vi.fn()} />
    );
    expect(screen.getByText('24/12/2026').className).toContain('text-destructive');
    expect(screen.getByText('25/12/2026').className).not.toContain('text-destructive');
  });
});

describe('idade na admissão', () => {
  it('conta anos completos no próprio aniversário', () => {
    expect(idadeNaAdmissao('2012-12-26', '2026-12-25')).toBe(13);
    expect(idadeNaAdmissao('2012-12-25', '2026-12-25')).toBe(14);
    expect(faixaIdade(idadeNaAdmissao('2012-12-25', '2026-12-25'))).toBe('aprendiz');
    expect(faixaIdade(idadeNaAdmissao('2010-12-25', '2026-12-25'))).toBe('livre');
    expect(idadeNaAdmissao('2026-12-26', '2026-12-25')).toBe(-1);
  });
});
