import { describe, it, expect } from 'vitest';
import {
  emprestimoParaForm,
  motivoBloqueioEdicaoEmprestimo,
  podeEditarEmprestimo,
} from '../descontos/emprestimoEdicao';

describe('podeEditarEmprestimo (QA 173)', () => {
  it('ativo e sem parcela paga é corrigível', () => {
    expect(podeEditarEmprestimo({ status: 'ativo', parcelas_pagas: 0 })).toBe(true);
    expect(podeEditarEmprestimo({ status: 'ativo', parcelas_pagas: null })).toBe(true);
  });

  it('depois da primeira parcela descontada não é mais', () => {
    expect(podeEditarEmprestimo({ status: 'ativo', parcelas_pagas: 1 })).toBe(false);
    expect(motivoBloqueioEdicaoEmprestimo({ status: 'ativo', parcelas_pagas: 1 })).toContain('parcela');
  });

  it('empréstimo encerrado não é corrigível', () => {
    expect(podeEditarEmprestimo({ status: 'quitado', parcelas_pagas: 0 })).toBe(false);
    expect(podeEditarEmprestimo({ status: 'cancelado', parcelas_pagas: 0 })).toBe(false);
  });
});

describe('emprestimoParaForm (QA 173)', () => {
  it('converte números em texto para os inputs', () => {
    const f = emprestimoParaForm({
      colaborador_id: 'c1',
      instituicao_financeira: 'BB',
      valor_total: 1200,
      numero_parcelas: 12,
      data_inicio: '2026-03-01',
    });
    expect(f).toEqual({
      colaborador_id: 'c1',
      instituicao_financeira: 'BB',
      valor_total: '1200',
      numero_parcelas: '12',
      data_inicio: '2026-03-01',
    });
  });

  it('tolera nulos sem imprimir "null"', () => {
    const f = emprestimoParaForm({ valor_total: null, numero_parcelas: null, instituicao_financeira: null });
    expect(f.valor_total).toBe('');
    expect(f.numero_parcelas).toBe('');
    expect(f.instituicao_financeira).toBe('');
  });
});
