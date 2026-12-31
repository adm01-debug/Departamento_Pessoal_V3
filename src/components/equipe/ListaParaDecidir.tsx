import { useId, useState } from 'react';
import { Check, UserCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

const MOTIVO_MINIMO = 10;

export interface ItemParaDecidir {
  id: string;
  nome: string;
  /** O que a pessoa pede, no nome dos botões: "férias", "hora extra". */
  pedido: string;
  detalhe: string;
}

interface Props<T extends ItemParaDecidir> {
  titulo: string;
  itens: T[];
  consulta: { isError: boolean; isLoading: boolean; refetch: () => unknown };
  decidindo: boolean;
  onDecidir: (item: T, decisao: { aprovar: boolean; motivo?: string }, aoTerminar?: { onSuccess: () => void }) => void;
}

/** O que espera a decisão do gestor direto: aprova com um clique, recusa com motivo. */
export function ListaParaDecidir<T extends ItemParaDecidir>({
  titulo,
  itens,
  consulta,
  decidindo,
  onDecidir,
}: Props<T>) {
  const id = useId();
  const [recusando, setRecusando] = useState<T | null>(null);
  const [motivo, setMotivo] = useState('');
  const motivoValido = motivo.trim().length >= MOTIVO_MINIMO;

  const fechar = () => {
    setRecusando(null);
    setMotivo('');
  };

  return (
    <Card className="shadow-xs rounded-2xl overflow-hidden">
      <CardHeader className="bg-muted/30 pb-4 border-b border-border">
        <CardTitle className="text-lg font-display flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-primary" />
          {titulo}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {consulta.isError ? (
          <EstadoErroConsulta
            titulo="Não foi possível carregar os pedidos"
            descricao="A lista não chegou agora. Isto não quer dizer que não há pedido esperando você."
            onTentarNovamente={() => void consulta.refetch()}
          />
        ) : consulta.isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner size="lg" />
          </div>
        ) : !itens.length ? (
          <p className="py-8 text-center text-muted-foreground font-body">Nenhum pedido esperando a sua decisão.</p>
        ) : (
          <ul className="space-y-3">
            {itens.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
              >
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm">{p.nome}</p>
                  <p className="text-xs font-body text-muted-foreground">{p.detalhe}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Recusar ${p.pedido} de ${p.nome}`}
                    disabled={decidindo}
                    onClick={() => setRecusando(p)}
                  >
                    <X className="h-4 w-4" /> Recusar
                  </Button>
                  <Button
                    size="sm"
                    aria-label={`Aprovar ${p.pedido} de ${p.nome}`}
                    disabled={decidindo}
                    onClick={() => onDecidir(p, { aprovar: true })}
                  >
                    <Check className="h-4 w-4" /> Aprovar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={!!recusando} onOpenChange={(aberto) => !aberto && fechar()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Recusar {recusando?.pedido} de {recusando?.nome}
            </DialogTitle>
            <DialogDescription>A pessoa e o RH veem o motivo. A recusa fica em seu nome.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!recusando || !motivoValido || decidindo) return;
              onDecidir(recusando, { aprovar: false, motivo: motivo.trim() }, { onSuccess: fechar });
            }}
          >
            <div className="space-y-1">
              <Label htmlFor={`${id}-motivo`}>Motivo</Label>
              <Textarea
                id={`${id}-motivo`}
                value={motivo}
                maxLength={500}
                rows={4}
                onChange={(e) => setMotivo(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Pelo menos {MOTIVO_MINIMO} letras.</p>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={fechar}>
                Voltar
              </Button>
              <Button type="submit" variant="destructive" disabled={!motivoValido || decidindo}>
                Recusar pedido
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
