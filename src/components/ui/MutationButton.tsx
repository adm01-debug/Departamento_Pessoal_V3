import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { Button, type ButtonProps } from './button';

export interface MutationButtonProps extends Omit<ButtonProps, 'children'> {
  /** Mutação que o clique dispara — é dela que saem `isPending` e o rótulo. */
  mutation: { isPending: boolean };
  /** Rótulo no estado normal. */
  children: React.ReactNode;
  /** Rótulo enquanto a mutação está pendente. */
  pendingLabel?: React.ReactNode;
  /** Mostra o spinner antes do rótulo pendente. */
  showSpinner?: boolean;
}

/**
 * Botão de mutation com o padrão do projeto: desabilita e troca o rótulo
 * enquanto o envio está em andamento, para que o clique duplo não crie dois
 * registros (QA 203).
 */
export const MutationButton = React.forwardRef<HTMLButtonElement, MutationButtonProps>(
  ({ mutation, children, pendingLabel, showSpinner = true, disabled, ...props }, ref) => {
    const pendente = mutation.isPending;
    return (
      <Button ref={ref} disabled={disabled || pendente} aria-busy={pendente || undefined} {...props}>
        {pendente ? (
          <>
            {showSpinner ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {pendingLabel ?? children}
          </>
        ) : (
          children
        )}
      </Button>
    );
  }
);
MutationButton.displayName = 'MutationButton';
