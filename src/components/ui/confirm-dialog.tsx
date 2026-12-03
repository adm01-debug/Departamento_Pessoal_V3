import * as React from 'react';
import { Loader2 } from 'lucide-react';

import { Button } from './button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog';

export interface ConfirmDialogProps {
  /** Elemento que abre o diálogo (normalmente o botão de lixeira). Recebe `asChild`. */
  trigger?: React.ReactNode;
  titulo: React.ReactNode;
  /** O que exatamente some — sem isso o usuário confirma no escuro. */
  descricao: React.ReactNode;
  textoConfirmar?: string;
  textoCancelar?: string;
  onConfirm: () => void | Promise<void>;
  /** `true` enquanto a exclusão está no ar: mantém o diálogo aberto e travado. */
  pendente?: boolean;
  /** Abertura controlada por quem chama — para ações que moram num menu, sem botão para envolver. */
  abertoExterno?: boolean;
  onAbertoExternoChange?: (aberto: boolean) => void;
}

interface DialogoProps {
  titulo: React.ReactNode;
  descricao: React.ReactNode;
  textoConfirmar: string;
  textoCancelar: string;
  onConfirm: () => void | Promise<void>;
  pendente: boolean;
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
}

/** Marca o botão de confirmar: o clique nele não fecha o diálogo por conta própria. */
const MARCA_CONFIRMAR = 'data-confirmacao-destrutiva';

/**
 * Um único `AlertDialog` com `open` controlado. Quando a ação mora num menu,
 * sem botão próprio para envolver, não há trigger visível — o diálogo abre por
 * `abertoExterno`.
 *
 * Dois `AlertDialog` aninhados faziam o clique de confirmação se perder no
 * diálogo fantasma; um só elemento, montado apenas quando aberto, resolve.
 */
export function ConfirmDialog({
  trigger,
  titulo,
  descricao,
  textoConfirmar = 'Excluir',
  textoCancelar = 'Cancelar',
  onConfirm,
  pendente = false,
  abertoExterno,
  onAbertoExternoChange,
}: ConfirmDialogProps) {
  const [abertoInterno, setAbertoInterno] = React.useState(false);
  const controlado = onAbertoExternoChange !== undefined;
  const aberto = controlado ? !!abertoExterno : abertoInterno;
  // Ficar aberto também enquanto a exclusão está no ar evita que o diálogo
  // suma no clique e o usuário não saiba se a ação foi ou não disparada.
  const visivel = aberto || pendente;

  const definirAberto = (valor: boolean) => {
    if (controlado) onAbertoExternoChange?.(valor);
    else setAbertoInterno(valor);
  };

  const fechar = () => {
    if (pendente) return;
    definirAberto(false);
  };

  const confirmar = async () => {
    if (pendente) return;
    try {
      // `onConfirm` pode ser só o disparo de uma mutation (`mutate`) ou uma
      // promise; `await` cobre os dois casos e mantém o diálogo aberto.
      await onConfirm();
      definirAberto(false);
    } catch {
      // Quem chama já mostra o erro; manter o diálogo aberto deixa o usuário
      // tentar de novo sem perder o contexto da exclusão.
    }
  };

  return (
    <AlertDialog
      open={visivel}
      onOpenChange={(valor) => {
        if (valor) definirAberto(true);
        else fechar();
      }}
    >
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      {visivel && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{titulo}</AlertDialogTitle>
            <AlertDialogDescription>{descricao}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pendente}>{textoCancelar}</AlertDialogCancel>
            {/*
              Botão próprio no lugar do `AlertDialogAction`: aquele fecha o
              diálogo no clique, antes de a exclusão terminar, e o fechamento
              depende daqui — só fecha quando `onConfirm` resolver.
            */}
            <Button
              type="button"
              variant="destructive"
              disabled={pendente}
              aria-busy={pendente}
              className="mt-2 sm:mt-0"
              {...{ [MARCA_CONFIRMAR]: '' }}
              onClick={() => void confirmar()}
            >
              {pendente ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
              {textoConfirmar}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
