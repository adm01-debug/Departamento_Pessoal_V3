// E028: o aviso de PROVISÓRIO sai no documento que o colaborador recebe. Este
// teste lê o texto realmente entregue ao PDF (mock do jsPDF), não só o código.
import { describe, expect, it, vi } from 'vitest';

const { mockText } = vi.hoisted(() => ({ mockText: vi.fn() }));

vi.mock('jspdf', () => ({
  default: vi.fn().mockImplementation(function () {
    return {
      setFontSize: vi.fn(),
      setTextColor: vi.fn(),
      setFont: vi.fn(),
      setFillColor: vi.fn(),
      setDrawColor: vi.fn(),
      setLineWidth: vi.fn(),
      rect: vi.fn(),
      line: vi.fn(),
      text: mockText,
      save: vi.fn(),
      splitTextToSize: (t: string) => t,
      internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
      lastAutoTable: { finalY: 100 },
    };
  }),
}));

vi.mock('jspdf-autotable', () => ({ default: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));

import { gerarPDFHolerite } from '../holeritePDF';

const holerite = {
  colaborador_nome: 'Pessoa Teste',
  colaborador_cpf: '000.000.000-00',
  colaborador_cargo: 'Analista',
  competencia: '01/2027',
  salario_base: 1743,
  total_proventos: 1743,
  total_descontos: 130.72,
  liquido: 1612.28,
  inss: 130.72,
  irrf: 0,
  fgts: 139.44,
  proventos: [],
  descontos: [],
};

const textos = () =>
  mockText.mock.calls
    .flat()
    .filter((t): t is string => typeof t === 'string')
    .join(' \n ');

describe('PDF do holerite e o aviso de tabela provisória', () => {
  it('com tabela provisória, o documento mostra a frase PROVISÓRIO', () => {
    mockText.mockClear();
    gerarPDFHolerite({ ...holerite, tabelas_provisorias: ['INSS', 'salário-família'] });
    expect(textos()).toContain(
      'PROVISÓRIO: calculado com a última tabela publicada de INSS e salário-família. Será recalculado quando sair a tabela oficial.',
    );
  });

  it('sem tabela provisória, o documento não mostra PROVISÓRIO', () => {
    mockText.mockClear();
    gerarPDFHolerite({ ...holerite, competencia: '12/2026' });
    expect(textos()).not.toContain('PROVISÓRIO');
  });
});
