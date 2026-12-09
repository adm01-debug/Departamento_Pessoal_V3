import { describe, expect, it } from 'vitest';
import { buildFolhaResumo } from '../folhaResumo';

describe('buildFolhaResumo', () => {
  it('aggregates only the item rows attached to the selected payroll header', () => {
    const resumo = buildFolhaResumo({
      id: 'folha-mensal-empresa-a',
      status: 'calculada',
      folha_itens: [
        {
          folha_id: 'folha-mensal-empresa-a',
          total_proventos: 3_000,
          total_descontos: 500,
          inss_mes: 300,
          irrf_mes: 200,
          fgts_mes: 240,
        },
        {
          folha_id: 'folha-mensal-empresa-a',
          total_proventos: 2_000,
          total_descontos: 200,
          inss_mes: 180,
          irrf_mes: 20,
          fgts_mes: 160,
        },
      ],
    });

    expect(resumo).toMatchObject({
      id: 'folha-mensal-empresa-a',
      colaboradores: 2,
      totalProventos: 5_000,
      totalDescontos: 700,
      liquido: 4_300,
      inss: 480,
      irrf: 220,
      fgts: 400,
      status: expect.objectContaining({ calculo: 'executado', fechamento: 'calculada' }),
    });
  });

  it('keeps the selected header identity and state when it has no item rows', () => {
    const resumo = buildFolhaResumo({
      id: 'folha-vazia',
      status: 'aberta',
      folha_itens: null,
    });

    expect(resumo).toMatchObject({
      id: 'folha-vazia',
      colaboradores: 0,
      totalProventos: 0,
      totalDescontos: 0,
      status: expect.objectContaining({ calculo: 'pendente', fechamento: 'aberta' }),
    });
  });
});

describe('buildFolhaResumo — custo patronal pelo cadastro da empresa', () => {
  const folha = {
    id: 'f1',
    status: 'calculada',
    folha_itens: [
      { folha_id: 'f1', total_proventos: 10_000, total_descontos: 0, inss_mes: 0, irrf_mes: 0, fgts_mes: 800 },
    ],
  };

  it('usa 20% + RAT*FAP + terceiros do cadastro em vez dos 27,8% fixos', () => {
    const resumo = buildFolhaResumo(folha, { regime_tributario: 'lucro_real', rat: 0.03, fap: 2, terceiros: 0.058 });
    // 10.000 + 10.000 * (0,20 + 0,06 + 0,058) + 800 = 13.980
    expect(resumo.custoTotalEmpresa).toBeCloseTo(13_980, 2);
  });

  it('zera o patronal no Simples Nacional e no MEI (está no DAS)', () => {
    expect(buildFolhaResumo(folha, { regime_tributario: 'simples_nacional' }).custoTotalEmpresa).toBeCloseTo(10_800, 2);
    expect(buildFolhaResumo(folha, { regime_tributario: 'mei' }).custoTotalEmpresa).toBeCloseTo(10_800, 2);
  });

  it('respeita a alíquota efetiva revisada quando informada', () => {
    const resumo = buildFolhaResumo(folha, { regime_tributario: 'lucro_presumido', aliquota_encargos_folha: 0.1 });
    expect(resumo.custoTotalEmpresa).toBeCloseTo(11_800, 2);
  });
});
