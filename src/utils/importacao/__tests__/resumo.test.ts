import { describe, expect, it } from 'vitest';
import { resumirImportacao } from '../resumo';

describe('resumirImportacao (QA 144)', () => {
  it('importação completa', () => {
    const r = resumirImportacao(10, 10);
    expect(r.status).toBe('completo');
    expect(r.mensagem).toBe('10 de 10 colaboradores importados.');
  });

  it('importação parcial informa quantos ficaram de fora', () => {
    const r = resumirImportacao(10, 7);
    expect(r.status).toBe('parcial');
    expect(r.falhas).toBe(3);
    expect(r.mensagem).toContain('7 de 10');
    expect(r.mensagem).toContain('3 não entraram');
  });

  it('sem linhas não é sucesso', () => {
    expect(resumirImportacao(0, 0).status).toBe('vazio');
  });

  it('nunca reporta falhas negativas', () => {
    expect(resumirImportacao(3, 5).falhas).toBe(0);
  });
});
