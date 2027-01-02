// E028: competência 01/2027 sem portaria do INSS. O aviso aparece na conferência
// da folha e a vigência lançada na fonte também troca o salário-família.
// Os valores de 2027 abaixo são FICTÍCIOS e existem só neste teste.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FolhaValidationAlerts } from '@/components/folha/FolhaValidationAlerts';
import { buildFolhaResumo } from '@/pages/folhaResumo';
import { comMarcaProvisoria } from '@/utils/folha/folhaProvisoria';
import { conferirTabelas } from '@/calculators/tabelas';

const resumoDa = (competencia: string) =>
  buildFolhaResumo({
    id: 'folha-1',
    status: 'calculada',
    folha_itens: [
      {
        total_proventos: 3000,
        total_descontos: 300,
        detalhes: comMarcaProvisoria({}, conferirTabelas(competencia)),
      },
    ],
  } as unknown as Parameters<typeof buildFolhaResumo>[0]);

describe('E028: conferência da folha', () => {
  it('01/2027 mostra o aviso de PROVISÓRIO', () => {
    render(<FolhaValidationAlerts resumo={resumoDa('2027-01')} competencia="2027-01" />);
    expect(
      screen.getByText(/PROVISÓRIO: calculado com a última tabela publicada de INSS e salário-família/)
    ).toBeInTheDocument();
  });

  it('12/2026 não mostra o aviso', () => {
    render(<FolhaValidationAlerts resumo={resumoDa('2026-12')} competencia="2026-12" />);
    expect(screen.queryByText(/PROVISÓRIO/)).not.toBeInTheDocument();
  });
});

describe('E028: vigência de 2027 do salário-família lançada na fonte', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it('o cálculo de 01/2027 usa a cota e o limite novos, e 12/2026 não muda', async () => {
    vi.resetModules();
    const antes = await import('../../../supabase/functions/_shared/salarioFamilia.ts');
    const cotaDe2026 = antes.salarioFamilia(1, 1800, [], '2027-01');
    expect(cotaDe2026).toBe(antes.salarioFamilia(1, 1800, [], '2026-12'));

    vi.resetModules();
    const fonte = await import('../../../supabase/functions/_shared/tabelasLegais.ts');
    fonte.SALARIO_FAMILIA.splice(-1, 1, {
      de: '2027-01-01',
      ate: '2027-12-31',
      norma: 'Portaria fictícia (simulação, E028)',
      link: 'https://www.gov.br/previdencia/pt-br',
      valor: { cota: 99, limite: 2500 },
    });
    const depois = await import('../../../supabase/functions/_shared/salarioFamilia.ts');

    expect(depois.salarioFamilia(1, 1800, [], '2027-01')).toBe(99);
    expect(depois.salarioFamilia(1, 2400, [], '2027-01')).toBe(99);
    expect(depois.salarioFamilia(1, 1800, [], '2026-12')).toBe(cotaDe2026);
    expect(fonte.conferirTabelas('2027-01', ['salário-família'])).toEqual([]);
  });
});
