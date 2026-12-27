import { useId, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { HorasSemPonto } from '@/services/reciboFeriasService';

const CAMPOS = [
  { chave: 'he50', rotulo: 'Horas extras a 50%', teto: 1000 },
  { chave: 'he100', rotulo: 'Horas extras a 100%', teto: 1000 },
  { chave: 'noturno', rotulo: 'Horas noturnas', teto: 2500 },
] as const;

interface Props {
  /** Texto do servidor: quantos e quais meses não têm ponto. */
  mensagem: string;
  isPending: boolean;
  onCancelar: () => void;
  onConfirmar: (horas: HorasSemPonto) => void;
}

/** Pede ao RH as horas dos meses do período sem ponto. Vazio não passa: se não houve, é 0. */
export function HorasSemPontoDialog({ mensagem, isPending, onCancelar, onConfirmar }: Props) {
  const id = useId();
  const [valores, setValores] = useState({ he50: '', he100: '', noturno: '' });
  const valido = CAMPOS.every(({ chave, teto }) => {
    const horas = Number(valores[chave]);
    return valores[chave].trim() !== '' && horas >= 0 && horas <= teto;
  });

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onCancelar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Faltam horas para a média das férias</DialogTitle>
          <DialogDescription>
            {mensagem} Some as horas desses meses, pelo controle da época. Mês sem hora extra, de férias ou de
            afastamento vale 0.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valido || isPending) return;
            onConfirmar({ he50: Number(valores.he50), he100: Number(valores.he100), noturno: Number(valores.noturno) });
          }}
        >
          {CAMPOS.map(({ chave, rotulo, teto }) => (
            <div key={chave} className="space-y-1">
              <Label htmlFor={`${id}-${chave}`}>{rotulo}</Label>
              <Input
                id={`${id}-${chave}`}
                type="number"
                inputMode="decimal"
                min={0}
                max={teto}
                step="0.01"
                value={valores[chave]}
                onChange={(e) => setValores((v) => ({ ...v, [chave]: e.target.value }))}
              />
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Uma hora e meia é 1,5. O que você informar fica registrado em seu nome.
          </p>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onCancelar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!valido || isPending}>
              Calcular e aprovar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
