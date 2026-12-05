/**
 * Regra do banco de horas — CLT art. 59 §2º e §3º (etapa 127 do docs/qa/04-PLANO.md).
 *
 * Estes testes existem porque `prazo_meses` e `saldo_maximo_horas` era lidos e
 * IGNORADOS: não havia trigger, RPC nem cálculo que aplicasse os dois campos, então
 * o crédito podia ficar eterno e o teto nunca mordia. NÃO "simplifique" a regra
 * para 1:1 sem prazo: se um teste abaixo ficar vermelho, a regra regrediu.
 */
import { describe, it, expect } from 'vitest';
import {
  PRAZO_PADRAO_MESES,
  apurarBancoHoras,
  rotuloPrazoBancoHoras,
  somarMeses,
  type RegistroBancoHoras,
} from '../bancoHorasComum';

/** Data fixa de referência — teste nunca usa `new Date()` real (apodrece). */
const HOJE = '2026-06-15';

function credito(data: string, horas: string, id = `c-${data}-${horas}`): RegistroBancoHoras {
  return { id, data, tipo: 'credito', horas };
}
function debito(data: string, horas: string, id = `d-${data}-${horas}`): RegistroBancoHoras {
  return { id, data, tipo: 'debito', horas };
}

describe('somarMeses', () => {
  it('soma meses simples', () => {
    expect(somarMeses('2026-01-10', 6)).toBe('2026-07-10');
  });

  it('vira o ano', () => {
    expect(somarMeses('2026-10-05', 6)).toBe('2027-04-05');
  });

  it('usa o último dia do mês quando o dia não existe (31/01 + 1 mês = 28/02)', () => {
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28');
  });

  it('ano bissexto: 31/01 + 1 mês = 29/02', () => {
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('data vazia devolve vazio sem quebrar', () => {
    expect(somarMeses('', 6)).toBe('');
  });
});

describe('apurarBancoHoras — vencimento por prazo_meses (CLT art. 59 §3º)', () => {
  it('crédito dentro do prazo fica disponível', () => {
    const r = apurarBancoHoras([credito('2026-03-01', '08:00:00')], { prazo_meses: 6 }, HOJE);
    expect(r.saldoDisponivel).toBe(8);
    expect(r.saldoVencido).toBe(0);
    expect(r.horasAPagar).toBe(0);
  });

  it('crédito além do prazo vence e passa a ser devido, não compensável', () => {
    // 20/11/2025 + 6 meses = 20/05/2026, anterior a 15/06/2026.
    const r = apurarBancoHoras([credito('2025-11-20', '08:00:00')], { prazo_meses: 6 }, HOJE);
    expect(r.saldoVencido).toBe(8);
    expect(r.saldoDisponivel).toBe(0);
    expect(r.horasAPagar).toBe(8);
    expect(r.creditos[0].vencido).toBe(true);
    expect(r.creditos[0].venceEm).toBe('2026-05-20');
  });

  it('prazo de 12 meses (acordo coletivo) mantém vivo o mesmo crédito', () => {
    // 20/11/2025 + 12 meses = 20/11/2026, posterior a 15/06/2026.
    const r = apurarBancoHoras([credito('2025-11-20', '08:00:00')], { prazo_meses: 12 }, HOJE);
    expect(r.saldoDisponivel).toBe(8);
    expect(r.saldoVencido).toBe(0);
    expect(r.prazoMeses).toBe(12);
  });

  it('config ausente aplica o prazo legal de 6 meses', () => {
    const r = apurarBancoHoras([credito('2025-11-20', '08:00:00')], null, HOJE);
    expect(r.prazoMeses).toBe(PRAZO_PADRAO_MESES);
    expect(r.saldoVencido).toBe(8);
  });

  it('prazo inválido (zero ou negativo) cai no padrão, não gera crédito eterno', () => {
    const r = apurarBancoHoras([credito('2025-01-01', '05:00:00')], { prazo_meses: 0 }, HOJE);
    expect(r.prazoMeses).toBe(PRAZO_PADRAO_MESES);
    expect(r.saldoVencido).toBe(5);
  });
});

describe('apurarBancoHoras — compensação FIFO', () => {
  it('o débito consome o crédito MAIS ANTIGO primeiro', () => {
    const r = apurarBancoHoras(
      [
        credito('2026-05-01', '10:00:00', 'novo'),
        credito('2026-01-10', '10:00:00', 'antigo'),
        debito('2026-05-20', '04:00:00'),
      ],
      { prazo_meses: 12 },
      HOJE
    );
    const antigo = r.creditos.find((c) => c.data === '2026-01-10');
    const novo = r.creditos.find((c) => c.data === '2026-05-01');
    expect(antigo?.horas).toBe(6);
    expect(novo?.horas).toBe(10);
    expect(r.saldoDisponivel).toBe(16);
  });

  it('compensar antes do vencimento impede que o crédito vença', () => {
    const r = apurarBancoHoras(
      [credito('2025-11-20', '08:00:00'), debito('2026-01-05', '08:00:00')],
      { prazo_meses: 6 },
      HOJE
    );
    expect(r.saldoVencido).toBe(0);
    expect(r.creditos).toHaveLength(0);
  });

  it('débito maior que o crédito não vira crédito negativo nem vencido', () => {
    const r = apurarBancoHoras(
      [credito('2026-05-01', '02:00:00'), debito('2026-05-02', '05:00:00')],
      { prazo_meses: 6 },
      HOJE
    );
    expect(r.saldoDisponivel).toBe(0);
    expect(r.saldoVencido).toBe(0);
    expect(r.horasAPagar).toBe(0);
  });

  it('crédito zerado pela compensação não aparece em aberto', () => {
    const r = apurarBancoHoras(
      [credito('2026-05-01', '08:00:00'), debito('2026-05-02', '08:00:00')],
      { prazo_meses: 6 },
      HOJE
    );
    expect(r.creditos).toHaveLength(0);
  });
});

describe('apurarBancoHoras — teto saldo_maximo_horas', () => {
  it('excedente acima do teto é marcado para pagamento', () => {
    const r = apurarBancoHoras([credito('2026-06-01', '20:00:00')], { saldo_maximo_horas: 10 }, HOJE);
    expect(r.saldoDisponivel).toBe(10);
    expect(r.saldoAcimaDoTeto).toBe(10);
    expect(r.horasAPagar).toBe(10);
    expect(r.teto).toBe(10);
  });

  it('sem teto configurado não há excedente', () => {
    const r = apurarBancoHoras([credito('2026-06-01', '20:00:00')], { prazo_meses: 6 }, HOJE);
    expect(r.teto).toBeNull();
    expect(r.saldoAcimaDoTeto).toBe(0);
    expect(r.horasAPagar).toBe(0);
  });

  it('vencido e acima do teto não são contados duas vezes no total a pagar', () => {
    // 12h vencidas + 30h vivas com teto 10 => 12 vencidas + 20 excedentes = 32.
    const r = apurarBancoHoras(
      [credito('2025-01-10', '12:00:00'), credito('2026-06-01', '30:00:00')],
      { prazo_meses: 6, saldo_maximo_horas: 10 },
      HOJE
    );
    expect(r.saldoVencido).toBe(12);
    expect(r.saldoDisponivel).toBe(10);
    expect(r.saldoAcimaDoTeto).toBe(20);
    expect(r.horasAPagar).toBe(32);
  });
});

describe('rotuloPrazoBancoHoras', () => {
  it('singular e plural', () => {
    expect(rotuloPrazoBancoHoras(1)).toBe('1 mês');
    expect(rotuloPrazoBancoHoras(6)).toBe('6 meses');
  });
});
