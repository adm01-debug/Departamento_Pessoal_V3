import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lerDecimoTerceiroPago } from '../decimoTerceiroPagoService';

const h = vi.hoisted(() => ({
  tabelas: {} as Record<string, { data: unknown[] | null; error: unknown }>,
  lidas: [] as string[],
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      h.lidas.push(tabela);
      const consulta: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'gte', 'lte']) consulta[m] = () => consulta;
      consulta.then = (ok: (v: unknown) => unknown, erro: (e: unknown) => unknown) =>
        Promise.resolve(h.tabelas[tabela] ?? { data: [], error: null }).then(ok, erro);
      return consulta;
    },
  },
}));

const ler = () => lerDecimoTerceiroPago('p1', 'e1', 2026);
const semEspacoFixo = (v?: string[]) => v?.map((x) => x.replace(/\s/g, ' '));

describe('lerDecimoTerceiroPago', () => {
  beforeEach(() => {
    h.tabelas = {};
    h.lidas = [];
  });

  it('sem registro devolve nulo, e não zero', async () => {
    expect(await ler()).toBeNull();
    expect(h.lidas).not.toContain('holerites');
  });

  it('folha de 13º paga sem holerite da pessoa também é "sem registro"', async () => {
    h.tabelas.folhas_pagamento = { data: [{ id: 'f2', tipo: '13_segunda', competencia: '2026-12' }], error: null };
    expect(await ler()).toBeNull();
  });

  it('soma as duas parcelas pelo bruto: líquido mais INSS e IRRF', async () => {
    h.tabelas.folhas_pagamento = {
      data: [
        { id: 'f1', tipo: '13_primeira', competencia: '2026-11' },
        { id: 'f2', tipo: '13_segunda', competencia: '2026-12' },
      ],
      error: null,
    };
    h.tabelas.holerites = {
      data: [
        { folha_id: 'f1', liquido: 1800, valor_inss: 0, valor_irrf: 0 },
        { folha_id: 'f2', liquido: 1479.42, valor_inss: 320.58, valor_irrf: 0 },
      ],
      error: null,
    };
    const r = await ler();
    expect(r).toMatchObject({ valor: 3600, quitado: true });
    expect(semEspacoFixo(r?.origem)).toEqual([
      '1ª parcela, folha de 11/2026: R$ 1.800,00',
      '2ª parcela, folha de 12/2026: R$ 1.800,00',
    ]);
  });

  it('adiantamento pago com as férias é 1ª parcela; sem pagamento confirmado ou cancelada, não conta', async () => {
    const ferias = { data_inicio: '2026-07-01', valor_adiantamento_13: 1500, cancelado: false };
    h.tabelas.ferias = {
      data: [
        { ...ferias, pagamento_confirmado_em: '2026-06-29' },
        { ...ferias, pagamento_confirmado_em: null },
        { ...ferias, pagamento_confirmado_em: '2026-06-29', cancelado: true },
      ],
      error: null,
    };
    expect(await ler()).toMatchObject({ valor: 1500, quitado: false });
  });

  it('erro de leitura não vira "nada pago"', async () => {
    h.tabelas.folhas_pagamento = { data: null, error: new Error('fora do ar') };
    await expect(ler()).rejects.toThrow('fora do ar');
  });
});
