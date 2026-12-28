import { useId, useState } from 'react';
import { format } from 'date-fns';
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
import { useFeriasDaEquipe } from '@/hooks/ferias/useFeriasDaEquipe';
import { dataLocal } from '@/utils/dateLocal';

const dia = (data: string) => format(dataLocal(data), 'dd/MM/yyyy');
const emDias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const MOTIVO_MINIMO = 10;

/** Primeira etapa das férias: o gestor aprova ou recusa, com motivo, o pedido de quem responde a ele. */
export function FeriasParaDecidir() {
  const id = useId();
  const { pedidos, decidir } = useFeriasDaEquipe();
  const [recusando, setRecusando] = useState<{ id: string; nome: string } | null>(null);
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
          Férias da equipe para você decidir
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {pedidos.isError ? (
          <EstadoErroConsulta
            titulo="Não foi possível carregar os pedidos"
            descricao="A lista não chegou agora. Isto não quer dizer que não há pedido esperando você."
            onTentarNovamente={() => void pedidos.refetch()}
          />
        ) : pedidos.isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner size="lg" />
          </div>
        ) : !pedidos.data?.length ? (
          <p className="py-8 text-center text-muted-foreground font-body">Nenhum pedido esperando a sua decisão.</p>
        ) : (
          <ul className="space-y-3">
            {pedidos.data.map((p) => (
              <li
                key={p.ferias_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
              >
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm">{p.nome_completo}</p>
                  <p className="text-xs font-body text-muted-foreground">
                    {dia(p.data_inicio)} até {dia(p.data_fim)}, {emDias(p.dias)}
                    {p.saldo_basta != null &&
                      (p.saldo_basta ? '. O saldo cobre o pedido' : '. O saldo não cobre o pedido')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Recusar férias de ${p.nome_completo}`}
                    disabled={decidir.isPending}
                    onClick={() => setRecusando({ id: p.ferias_id, nome: p.nome_completo })}
                  >
                    <X className="h-4 w-4" /> Recusar
                  </Button>
                  <Button
                    size="sm"
                    aria-label={`Aprovar férias de ${p.nome_completo}`}
                    disabled={decidir.isPending}
                    onClick={() => decidir.mutate({ id: p.ferias_id, aprovar: true })}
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
            <DialogTitle>Recusar as férias de {recusando?.nome}</DialogTitle>
            <DialogDescription>A pessoa e o RH veem o motivo. A recusa fica em seu nome.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!recusando || !motivoValido || decidir.isPending) return;
              decidir.mutate({ id: recusando.id, aprovar: false, motivo: motivo.trim() }, { onSuccess: fechar });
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
              <Button type="submit" variant="destructive" disabled={!motivoValido || decidir.isPending}>
                Recusar pedido
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
