import * as React from 'react';
import { Loader2 } from 'lucide-react';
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
import { Label } from './label';
import { Textarea } from './textarea';

/** O banco recusa motivo menor que isto (`arquivar_registro`). */
export const MOTIVO_MINIMO = 5;

export interface ConfirmDialogProps {
  /** Elemento que abre o diálogo (normalmente o botão de excluir). Recebe `asChild`. */
  trigger?: React.ReactNode;
  /** Pergunta direta: "Excluir o documento X?" */
  titulo: React.ReactNode;
  /** O que some junto e se há como desfazer. */
  descricao: React.ReactNode;
  /** Rótulo do botão que executa a ação. Padrão: "Excluir". */
  textoConfirmar?: string;
  /** Rótulo do botão que cancela. Padrão: "Cancelar". */
  textoCancelar?: string;
  /** Recebe o motivo digitado; vazio quando `pedirMotivo` não está ligado. */
  onConfirm: (motivo: string) => void | Promise<void>;
  /** Pede por que o registro sai. O botão só libera com o motivo escrito. */
  pedirMotivo?: boolean;
  /** Trava os botões enquanto a mutation está em andamento. */
  pendente?: boolean;
  /** `true` quando a ação é reversível (inativação, revogação): o botão não fica vermelho. */
  reversivel?: boolean;
  /** Abre por fora do trigger (ação que mora num menu). */
  abertoExterno?: boolean;
  onAbertoExternoChange?: (aberto: boolean) => void;
}

/**
 * Confirmação única de ação destrutiva (etapa 001 do docs/qa).
 * Substitui o `AlertDialog` copiado à mão em cada tela e o `window.confirm`.
 */
export function ConfirmDialog({
  trigger,
  titulo,
  descricao,
  textoConfirmar = 'Excluir',
  textoCancelar = 'Cancelar',
  onConfirm,
  pedirMotivo = false,
  pendente = false,
  reversivel = false,
  abertoExterno,
  onAbertoExternoChange,
}: ConfirmDialogProps) {
  const [abertoInterno, setAbertoInterno] = React.useState(false);
  const [motivo, setMotivo] = React.useState('');
  const campoMotivo = React.useId();
  // Com `onAbertoExternoChange` o estado é do chamador; sem ele, local.
  const controlado = onAbertoExternoChange !== undefined;
  const aberto = controlado ? !!abertoExterno : abertoInterno;
  // Continua visível enquanto a mutation está no ar: fechar no clique esconde
  // o carregamento e o erro.
  const visivel = aberto || pendente;
  const definirAberto = (valor: boolean) => {
    if (!valor) setMotivo('');
    if (controlado) onAbertoExternoChange?.(valor);
    else setAbertoInterno(valor);
  };

  return (
    <AlertDialog
      open={visivel}
      onOpenChange={(valor) => {
        if (valor) definirAberto(true);
        else if (!pendente) definirAberto(false);
      }}
    >
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descricao}</AlertDialogDescription>
        </AlertDialogHeader>
        {pedirMotivo ? (
          <div className="space-y-2">
            <Label htmlFor={campoMotivo}>Motivo</Label>
            <Textarea
              id={campoMotivo}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={500}
              disabled={pendente}
              placeholder="Por que este registro sai?"
            />
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pendente}>{textoCancelar}</AlertDialogCancel>
          <AlertDialogAction
            disabled={pendente || (pedirMotivo && motivo.trim().length < MOTIVO_MINIMO)}
            data-confirmacao-destrutiva=""
            className={reversivel ? undefined : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'}
            onClick={(event) => {
              // Sem isso o Radix fecha o diálogo antes de a mutation terminar,
              // escondendo o estado de carregamento e o erro.
              event.preventDefault();
              void Promise.resolve(onConfirm(motivo.trim())).then(
                () => definirAberto(false),
                /* erro já exibido por quem chama: mantém aberto para tentar de novo */
                () => undefined
              );
            }}
          >
            {pendente ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {textoConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
