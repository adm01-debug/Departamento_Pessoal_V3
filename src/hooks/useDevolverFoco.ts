import { useCallback, useRef } from 'react';

type FocoEvento = { preventDefault: () => void };

interface UseDevolverFocoArgs {
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * E128: janela aberta pelo teclado devolve o foco ao botão que a abriu.
 * Mesmo comportamento já usado em TreinamentosCascadeDialog, agora compartilhado.
 */
export function useDevolverFoco({ onOpenAutoFocus, onCloseAutoFocus }: UseDevolverFocoArgs = {}) {
  const origem = useRef<HTMLElement | null>(null);

  const aoAbrir = useCallback(
    (event: FocoEvento) => {
      const ativo = document.activeElement;
      origem.current = ativo instanceof HTMLElement && ativo !== document.body ? ativo : null;
      onOpenAutoFocus?.(event);
    },
    [onOpenAutoFocus]
  );

  const aoFechar = useCallback(
    (event: FocoEvento) => {
      if (onCloseAutoFocus) {
        onCloseAutoFocus(event);
        return;
      }
      // outra janela já está de pé (ex.: confirmação aberta por cima): não roubar o foco dela
      const janelas = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');
      const focoAtual = document.activeElement;
      const dentroDeOutra = Array.from(janelas).some(
        (janela) => janela.contains(focoAtual) && !janela.contains(origem.current)
      );
      if (dentroDeOutra) {
        event.preventDefault();
        return;
      }
      if (origem.current?.isConnected) {
        event.preventDefault();
        origem.current.focus();
      }
    },
    [onCloseAutoFocus]
  );

  return { onOpenAutoFocus: aoAbrir, onCloseAutoFocus: aoFechar };
}
