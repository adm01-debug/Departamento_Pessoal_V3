import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LARGURA_JANELA, type DialogSize } from '@/lib/larguraJanela';

import { cascadeContainerVariants, cascadeOverlayVariants, cascadeShellVariants } from '@/components/ui/cascade-motion';

/**
 * Confirmações de Treinamentos com a MESMA coreografia de Pendências, mas
 * mantendo o primitivo `AlertDialog` (role="alertdialog", foco inicial seguro,
 * Escape/clique no véu bloqueados por padrão e ações Cancelar/Confirmar).
 *
 * A caixa repete exatamente as classes do `AlertDialogContent` atual; o wrapper
 * interno é `display: contents` para não alterar o grid/espaçamento.
 */
export interface TreinamentosCascadeAlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blocks: number;
  /** Faixa de largura (ver `DialogSize` em `@/lib/larguraJanela`). Omitida = `sm`. */
  size?: DialogSize;
  className?: string;
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
}

export function TreinamentosCascadeAlertDialog({
  open,
  onOpenChange,
  blocks,
  size = 'sm',
  className,
  onCloseAutoFocus,
  children,
}: TreinamentosCascadeAlertDialogProps) {
  const elementoDeOrigem = useRef<HTMLElement | null>(null);

  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <AlertDialogPrimitive.Portal forceMount>
            <AlertDialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
                variants={cascadeOverlayVariants(blocks)}
                initial="closed"
                animate="open"
                exit="closed"
              />
            </AlertDialogPrimitive.Overlay>
            <AlertDialogPrimitive.Content
              asChild
              forceMount
              aria-modal="true"
              onFocusOutside={(event) => event.preventDefault()}
              onOpenAutoFocus={() => {
                const ativo = document.activeElement;
                elementoDeOrigem.current = ativo instanceof HTMLElement && ativo !== document.body ? ativo : null;
              }}
              onCloseAutoFocus={(event) => {
                if (onCloseAutoFocus) {
                  onCloseAutoFocus(event);
                  return;
                }
                const alvo = elementoDeOrigem.current;
                if (alvo?.isConnected) {
                  event.preventDefault();
                  alvo.focus();
                }
              }}
            >
              <motion.div
                className={cn(
                  'fixed left-[50%] top-[50%] z-50 grid w-[calc(100%-2rem)] max-w-[460px] max-h-[90dvh] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto border bg-background [--espaco-janela:1rem] sm:[--espaco-janela:1.5rem] p-[var(--espaco-janela)] shadow-elevated rounded-2xl',
                  'fixed left-[50%] top-[50%] z-50 grid w-full translate-x-[-50%] translate-y-[-50%] gap-3 border bg-background p-5 shadow-lg sm:rounded-lg',
                  LARGURA_JANELA[size],
                  className
                )}
                style={{ transformOrigin: 'top center' }}
                variants={cascadeShellVariants(blocks)}
                initial="closed"
                animate="open"
                exit="closed"
              >
                <motion.div
                  className="contents"
                  variants={cascadeContainerVariants}
                  initial="closed"
                  animate="open"
                  exit="closed"
                >
                  {children}
                </motion.div>
              </motion.div>
            </AlertDialogPrimitive.Content>
          </AlertDialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </AlertDialogPrimitive.Root>
  );
}
