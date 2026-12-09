import { type ReactNode } from 'react';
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

export interface ConfirmDialogProps {
  /** Elemento que abre o diálogo (normalmente o <Button> de excluir). */
  trigger: ReactNode;
  /** Pergunta da ação, ex.: "Excluir a rubrica INSS?". */
  titulo: ReactNode;
  /** O que acontece ao confirmar (o que some junto, se dá para desfazer). */
  descricao: ReactNode;
  /** Rótulo do botão de confirmar. Padrão: "Excluir". */
  textoConfirmar?: string;
  onConfirm: () => void;
  /** Enquanto a mutation roda, o confirmar fica desabilitado. */
  pendente?: boolean;
}

/**
 * Diálogo único de confirmação de ação destrutiva, construído sobre o
 * primitivo AlertDialog. Evita que cada tela reescreva o JSX ou apague dado
 * no primeiro clique.
 */
export function ConfirmDialog({
  trigger,
  titulo,
  descricao,
  textoConfirmar = 'Excluir',
  onConfirm,
  pendente = false,
}: ConfirmDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendente}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={pendente}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            {textoConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
