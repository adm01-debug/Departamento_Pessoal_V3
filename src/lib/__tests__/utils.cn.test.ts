import { describe, it, expect } from 'vitest';
import { cn } from '../utils';

// Regressão: o cn() antigo apagava as classes de tamanho da escala do sistema
// (text-control e companhia) por tratá-las como cor, e o botão padrão saía com
// os 16px do navegador em vez dos 13px definidos em src/index.css.
describe('cn com a escala de texto do sistema', () => {
  it('mantém tamanho da escala e cor juntos', () => {
    expect(cn('text-control text-primary-foreground')).toBe('text-control text-primary-foreground');
  });

  it('mantém cor e estilo numérico juntos', () => {
    expect(cn('text-primary text-numeric')).toBe('text-primary text-numeric');
  });

  it('deixa o tamanho do Tailwind vencer o da escala', () => {
    expect(cn('text-control text-xs')).toBe('text-xs');
  });

  it('deixa a sombra do Tailwind vencer a do tema', () => {
    expect(cn('shadow-card shadow-xs')).toBe('shadow-xs');
  });

  it('deixa a sombra do tema vencer a do Tailwind', () => {
    expect(cn('shadow-xs shadow-glow')).toBe('shadow-glow');
  });
});
