import { describe, expect, it } from 'vitest';
import { erroHorasSolicitadas, HORAS_MAXIMAS_POR_DIA } from '../NovaSolicitacaoDialog';

// Item ponto-jorn-0246: o formulário só exigia horas > 0 — dava para lançar
// 30h num único dia sem nenhum aviso.
describe('NovaSolicitacaoDialog — teto de horas extras', () => {
  it('rejeita acima de 24h com mensagem clara', () => {
    expect(erroHorasSolicitadas('30')).toBe('No máximo 24h por solicitação.');
    expect(erroHorasSolicitadas('24.5')).toBe('No máximo 24h por solicitação.');
  });

  it('aceita exatamente 24h', () => {
    expect(HORAS_MAXIMAS_POR_DIA).toBe(24);
    expect(erroHorasSolicitadas('24')).toBeNull();
  });

  it('rejeita zero e negativo', () => {
    expect(erroHorasSolicitadas('0')).toContain('maiores que zero');
    expect(erroHorasSolicitadas('-2')).toContain('maiores que zero');
  });

  it('aceita vírgula decimal e valor válido', () => {
    expect(erroHorasSolicitadas('2,5')).toBeNull();
  });

  it('campo vazio não acusa erro (usuário ainda digitando)', () => {
    expect(erroHorasSolicitadas('')).toBeNull();
  });

  it('texto que não é número acusa erro', () => {
    expect(erroHorasSolicitadas('abc')).toContain('número');
  });
});
