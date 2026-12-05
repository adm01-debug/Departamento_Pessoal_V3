import { describe, expect, it } from 'vitest';
import { codigoDoErro, mensagemFechamento } from '../folha/mensagensFechamento';

// Etapa 304 (CEN-10/CEN-11): o fechamento da folha falhava com a mensagem
// genérica do HTTP, e o RH não sabia que recalcular destrava a competência.
describe('mensagensFechamento', () => {
  it.each(['FOLHA_EMPTY', 'ITENS_MISSING', 'INTEGRITY_MISMATCH_HEADER', 'INTEGRITY_MISMATCH_CROSS'])(
    '%s orienta recalcular e explica o motivo',
    (code) => {
      const orientacao = mensagemFechamento(code);
      expect(orientacao).not.toBeNull();
      expect(orientacao?.recalcular).toBe(true);
      expect(orientacao?.mensagem).toMatch(/recalcul/i);
    }
  );

  it('PAYROLL_ITEM_PAID manda reabrir, não recalcular', () => {
    const orientacao = mensagemFechamento('PAYROLL_ITEM_PAID');
    expect(orientacao?.recalcular).toBe(false);
    expect(orientacao?.mensagem).toMatch(/reabra/i);
  });

  it('código desconhecido devolve null (a tela cai na mensagem genérica)', () => {
    expect(mensagemFechamento('ALGO_NOVO')).toBeNull();
    expect(mensagemFechamento(undefined)).toBeNull();
    expect(mensagemFechamento({ code: 'FOLHA_EMPTY' })).toBeNull();
  });

  it('não aceita chaves herdadas de Object.prototype como código', () => {
    expect(mensagemFechamento('toString')).toBeNull();
    expect(mensagemFechamento('constructor')).toBeNull();
  });

  it('codigoDoErro lê o code de qualquer Error que o carregue', () => {
    const erro = Object.assign(new Error('Integridade financeira violada'), {
      code: 'INTEGRITY_MISMATCH_CROSS',
    });
    expect(codigoDoErro(erro)).toBe('INTEGRITY_MISMATCH_CROSS');
    expect(codigoDoErro(new Error('sem code'))).toBeUndefined();
    expect(codigoDoErro(null)).toBeUndefined();
  });
});
