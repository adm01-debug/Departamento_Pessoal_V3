import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogTitle } from '../dialog';

// A janela é centrada com translate -50%: sem teto de altura, conteúdo mais
// alto que a viewport vaza pelos dois lados e leva junto o título e o rodapé
// (Salvar/Cancelar), sem scroll para alcançá-los.
function abrir(className?: string) {
  render(
    <Dialog open>
      <DialogContent className={className}>
        <DialogTitle>Nova admissão</DialogTitle>
      </DialogContent>
    </Dialog>
  );
  // O primitivo do Radix marca o painel com role="dialog".
  return screen.getByRole('dialog');
}

describe('DialogContent — a janela nunca passa da viewport', () => {
  it('traz teto de altura e scroll interno por padrão', () => {
    const painel = abrir();
    expect(painel.className).toContain('max-h-[calc(100vh-2rem)]');
    expect(painel.className).toContain('overflow-y-auto');
  });

  it('quem passa o próprio max-h continua mandando (48 telas dependem disso)', () => {
    const painel = abrir('max-h-[85vh]');
    expect(painel.className).toContain('max-h-[85vh]');
    expect(painel.className).not.toContain('max-h-[calc(100vh-2rem)]');
  });

  it('quem passa só max-h, sem overflow, ganha o scroll do primitivo', () => {
    const painel = abrir('max-h-[90vh]');
    expect(painel.className).toContain('max-h-[90vh]');
    expect(painel.className).toContain('overflow-y-auto');
  });

  it('largura e centragem seguem intactas', () => {
    const painel = abrir();
    for (const c of ['max-w-[460px]', 'translate-x-[-50%]', 'translate-y-[-50%]', 'fixed']) {
      expect(painel.className).toContain(c);
    }
  });
});
