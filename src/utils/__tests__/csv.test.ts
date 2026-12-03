import { describe, expect, it } from 'vitest';
import { csvEscapeCell, csvSafeValue, toCsv } from '@/utils/csv';

describe('csvSafeValue', () => {
  it.each(['=1+1', '+CMD', '-2+3', '@SUM(A1:A2)', '  \t=HYPERLINK("x")', '\r@A1'])(
    'neutraliza a fórmula %s',
    (entrada) => {
      expect(csvSafeValue(entrada)).toBe(`'${entrada}`);
    }
  );

  it('não altera texto comum', () => {
    expect(csvSafeValue('Maria Oliveira')).toBe('Maria Oliveira');
    expect(csvSafeValue('conta - 1')).toBe('conta - 1');
  });

  it('trata nulos como célula vazia', () => {
    expect(csvSafeValue(null)).toBe('');
    expect(csvSafeValue(undefined)).toBe('');
  });
});

describe('csvEscapeCell', () => {
  it('neutraliza fórmula antes de aplicar as aspas', () => {
    expect(csvEscapeCell('=1+1')).toBe("'=1+1");
  });

  it('duplica aspas e envolve a célula', () => {
    expect(csvEscapeCell('diz "oi"')).toBe('"diz ""oi"""');
  });

  it('envolve a célula que contém o delimitador', () => {
    expect(csvEscapeCell('Silva; Maria', ';')).toBe('"Silva; Maria"');
    expect(csvEscapeCell('Silva, Maria')).toBe('"Silva, Maria"');
  });

  it('envolve a célula com quebra de linha', () => {
    expect(csvEscapeCell('linha1\nlinha2')).toBe('"linha1\nlinha2"');
  });
});

describe('toCsv', () => {
  it('monta cabeçalho e linhas respeitando a ordem das colunas', () => {
    const rows = [{ nome: 'Maria', cargo: 'Analista' }];
    expect(toCsv(rows, ['cargo', 'nome'], { delimiter: ';' })).toBe('cargo;nome\nAnalista;Maria');
  });

  it('escapa cada célula com o delimitador informado', () => {
    const rows = [{ nome: '=1+1', obs: 'a;b' }];
    expect(toCsv(rows, ['nome', 'obs'], { delimiter: ';' })).toBe('nome;obs\n\'=1+1;"a;b"');
  });

  it('devolve só o cabeçalho quando não há linhas', () => {
    expect(toCsv([], ['nome', 'valor'])).toBe('nome,valor');
  });
});
