import { describe, it, expect } from 'vitest';
import { sanitizeOrTerm, orIlike, LIMITE_TERMO_BUSCA } from '../postgrestSearch';

describe('sanitizeOrTerm', () => {
  it('remove os caracteres que têm significado na gramática do filtro .or()', () => {
    expect(sanitizeOrTerm('a%b_c.d,e(f)g')).toBe('abcdefg');
  });

  it.each([
    ['id.eq.1', 'ideq1'],
    ['x,razao_social.neq.', 'xrazaosocialneq'],
    ['%,(', ''],
    ['a),or(b', 'aorb'],
  ])('neutraliza o ataque %s', (entrada, esperado) => {
    expect(sanitizeOrTerm(entrada)).toBe(esperado);
    expect(sanitizeOrTerm(entrada)).not.toMatch(/[%_.,()]/);
  });

  it('preserva termos legítimos com acento, hífen, barra, espaço e apóstrofo', () => {
    expect(sanitizeOrTerm('João')).toBe('João');
    expect(sanitizeOrTerm('Ana-Cláudia')).toBe('Ana-Cláudia');
    expect(sanitizeOrTerm('D Ávila')).toBe('D Ávila');
    expect(sanitizeOrTerm("Cia D'Ávila")).toBe("Cia D'Ávila");
    expect(sanitizeOrTerm('CPF 123-45')).toBe('CPF 123-45');
    expect(sanitizeOrTerm('SOC ESP')).toBe('SOC ESP');
    expect(sanitizeOrTerm('a/b')).toBe('a/b');
  });

  it('apara espaço nas pontas', () => {
    expect(sanitizeOrTerm('  Maria  ')).toBe('Maria');
  });

  it('respeita o teto de comprimento e o padrão', () => {
    expect(sanitizeOrTerm('x'.repeat(500))).toHaveLength(LIMITE_TERMO_BUSCA);
    expect(sanitizeOrTerm('abcdef', 3)).toBe('abc');
  });
});

describe('orIlike', () => {
  it('monta uma cláusula por coluna', () => {
    expect(orIlike(['razao_social', 'nome_fantasia'], 'acme')).toBe(
      'razao_social.ilike.%acme%,nome_fantasia.ilike.%acme%'
    );
  });

  it('devolve vazio quando o termo so tem caracteres especiais — evita trazer a base inteira', () => {
    expect(orIlike(['razao_social'], '%,(')).toBe('');
    expect(orIlike(['razao_social'], '   ')).toBe('');
  });

  it('não deixa passar injeção de condição', () => {
    const expressao = orIlike(['razao_social'], 'x,id.neq.00000000');
    expect(expressao).toBe('razao_social.ilike.%xidneq00000000%');
    expect(expressao.split(',')).toHaveLength(1);
  });

  it('respeita o teto por coluna sem estourar o termo', () => {
    const expressao = orIlike(['a'], 'y'.repeat(500));
    expect(expressao).toBe(`a.ilike.%${'y'.repeat(LIMITE_TERMO_BUSCA)}%`);
  });
});
