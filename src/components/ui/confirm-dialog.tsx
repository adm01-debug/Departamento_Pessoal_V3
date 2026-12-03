import * as React from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog';
import { Loader2 } from 'lucide-react';

export interface ConfirmDialogProps {
  /** Elemento que abre o diálogo (normalmente o botão de lixeira). Recebe `asChild`. */
  trigger: React.ReactNode;
  titulo: React.ReactNode;
  /** O que exatamente some — sem isso o usuário confirma no escuro. */
  descricao: React.ReactNode;
  textoConfirmar?: string;
  textoCancelar?: string;
  onConfirm: () => void | Promise<void>;
  /** `true` enquanto a exclusão está no ar: mantém o diálogo aberto e travado. */
  pendente?: boolean;
}

/**
 * Confirmação única de ação destrutiva do sistema.
 *
 * Envolve o `trigger` inteiro, então adotar em uma tela é trocar o botão de
 * lixeira por `<ConfirmDialog trigger={<Button .../>} ... />`. Fechado por
 * padrão: não existe caminho em que `onConfirm` dispare no primeiro clique.
 */
export function ConfirmDialog({
  trigger,
  titulo,
  descricao,
  textoConfirmar = 'Excluir',
  textoCancelar = 'Cancelar',
  onConfirm,
  pendente = false,
}: ConfirmDialogProps) {
  const [aberto, setAberto] = React.useState(false);

  const confirmar = async () => {
    if (pendente) return;
    try {
      await onConfirm();
      setAberto(false);
    } catch {
      // Quem chama já mostra o erro; manter o diálogo aberto deixa o usuário
      // tentar de novo sem o ícone de lixeira sumir no meio da falha.
    }
  };

  return (
    <AlertDialog open={aberto} onOpenChange={(valor) => !pendente && setAberto(valor)}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendente}>{textoCancelar}</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={pendente}
            onClick={(event) => {
              // O AlertDialogAction fecha sozinho; o fechamento é responsabilidade
              // deste componente, que só fecha quando a exclusão termina.
              event.preventDefault();
              void confirmar();
            }}
          >
            {pendente ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {textoConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}