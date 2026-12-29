import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LARGURA_JANELA, type DialogSize } from '@/lib/larguraJanela';
import {
  CASCADE_SAIDA_PADRAO,
  cascadeContainerVariantsPara,
  cascadeOverlayVariants,
  cascadeShellVariants,
  type PerfilSaidaCascata,
} from './cascade-motion';

/**
 * ============================================================================
 * CASCADE DIALOG FRAME — a MOLDURA animada oficial das janelas do sistema.
 *
 * Extrai de `AnimatedCascadeDialog` (o popup compacto de Pendências/Próximos
 * Eventos) SÓ a mecânica de abertura/fechamento para que janelas com layout
 * PRÓPRIO — como "Ver detalhes" da Auditoria — tenham a MESMA animação sem
 * duplicar (e sem alterar) os números e variants de `cascade-motion.ts`.
 *
 * O que é reaproveitado ao pé da letra:
 *   • o véu (`cascadeOverlayVariants`) — fade + `backdrop-blur-sm`;
 *   • a caixa (`cascadeShellVariants`) — o "quadrado de dentro pra fora" que
 *     estica as laterais e depois a altura, e encolhe na ordem inversa;
 *   • o corpo (`cascadeContainerVariants`) + `cascadeItemVariants` — a cascata
 *     dos blocos, que fecha de trás para frente;
 *   • o `transformOrigin: 'top center'` e o `translate-x/y` (propriedade
 *     `translate`, que não briga com o `transform` do Framer).
 *
 * `blocks` é o número de blocos que cascateiam (título + seções): é dele que sai
 * o `delay` com que a caixa começa a encolher, para ela só fechar depois que o
 * último bloco já sumiu.
 *
 * `perfilSaida` é o único ajuste de ritmo admitido e ele só vale para o
 * FECHAMENTO: o padrão (`CASCADE_SAIDA_PADRAO`) reproduz exatamente os números
 * históricos (0,12 s entre blocos, caixa em 0,55 s) e é o que todas as janelas
 * usam sem passar nada. Janelas de LISTA — um bloco por linha — passam
 * `CASCADE_SAIDA_RAPIDA`, senão o fechamento cresce com o número de linhas
 * (1,67 s com 7 talentos, 3,2 s com 20) e o X parece não responder. A ABERTURA
 * é a mesma nos dois perfis: a cascata de entrada é a assinatura do sistema.
 *
 * O consumidor desenha os blocos: envolva cada filho em
 * `<motion.div variants={cascadeItemVariants}>` para ele participar da cascata.
 * ============================================================================
 */
export interface CascadeDialogFrameProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Quantos blocos cascateiam (título + seções). */
  blocks: number;
  /**
   * Faixa de largura. Omitida = `max-w-[460px]`, o literal hist?rico que o
   * teste `NineBoxTalentosDialog` protege; com `size`, a medida vem dos tokens
   * `--container-modal-*`.
   */
  size?: DialogSize;
  /** Classes da CAIXA (aplicadas depois da faixa, ent?o podem sobrep?r). */
  className?: string;
  /** Classes do corpo interno que orquestra a cascata. */
  contentClassName?: string;
  /**
   * Hook OPCIONAL de foco ao fechar (Radix `onCloseAutoFocus`). Existe para
   * telas cujo botão de origem não é um `Dialog.Trigger` controlado (ex.: o
   * "Ver detalhes" da timeline da Auditoria): sem isso o Radix devolveria o
   * foco ao `body`. Nenhum consumidor existente passa essa prop, então o
   * comportamento do popup "Pendências" permanece idêntico.
   */
  onCloseAutoFocus?: (event: Event) => void;
  /**
   * Perfil de SAÍDA (ver `PerfilSaidaCascata` em `./cascade-motion`). Opcional:
   * omitido = `CASCADE_SAIDA_PADRAO`, o comportamento histórico (0,12 s entre
   * blocos, sem teto). Janelas cujo conteúdo É uma lista — onde cada linha é um
   * bloco — passam `CASCADE_SAIDA_RAPIDA` para o fechamento não crescer com o
   * número de linhas (ex.: "Talentos em destaque": 1,67 s → 0,62 s).
   */
  perfilSaida?: PerfilSaidaCascata;
  children: ReactNode;
}

export function CascadeDialogFrame({
  open,
  onOpenChange,
  blocks,
  size,
  className,
  contentClassName = 'p-5 space-y-3',
  onCloseAutoFocus,
  perfilSaida = CASCADE_SAIDA_PADRAO,
  children,
}: CascadeDialogFrameProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
                variants={cascadeOverlayVariants(blocks, perfilSaida)}
                initial="closed"
                animate="open"
                exit="closed"
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content asChild forceMount onCloseAutoFocus={onCloseAutoFocus}>
              <motion.div
                className={cn(
                  'fixed left-1/2 top-1/2 z-50 w-full max-w-[460px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-border bg-background shadow-lg',
                  'fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-[460px] max-h-[90dvh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border/50 bg-background shadow-elevated',
                  'fixed left-1/2 top-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-border/50 bg-background shadow-lg',
                  size ? LARGURA_JANELA[size] : 'max-w-[460px]',
                  className
                )}
                style={{ transformOrigin: 'top center' }}
                variants={cascadeShellVariants(blocks, perfilSaida)}
                initial="closed"
                animate="open"
                exit="closed"
              >
                <DialogPrimitive.Close className="absolute right-3 top-3 z-10 flex w-7 items-center justify-center rounded-md opacity-70 transition-colors hover:bg-accent hover:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Fechar</span>
                </DialogPrimitive.Close>

                <motion.div
                  variants={cascadeContainerVariantsPara(blocks, perfilSaida)}
                  initial="closed"
                  animate="open"
                  exit="closed"
                  className={cn('min-h-0 overflow-y-auto', contentClassName)}
                >
                  {children}
                </motion.div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
