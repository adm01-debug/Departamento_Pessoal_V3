import { useState } from 'react';
import { ClipboardPen } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { usePontoMelhorado } from '@/hooks/usePontoMelhorado';
import { STATUS_AJUSTE, dataBR, horaAjuste, statusAjuste } from './centralAjustes';
import { PedirAjusteDialog } from './PedirAjusteDialog';

const RECENTES = 10;

interface MeusAjustesCardProps {
  colaboradorId?: string | null;
  empresaId?: string;
  /** Quem bate no relógio da unidade corrige por lá: o DP só recebe as batidas. */
  usaRelogio: boolean;
}

/** Pedidos de ajuste da própria pessoa: pedir, acompanhar e cancelar enquanto ninguém decidiu. */
export function MeusAjustesCard({ colaboradorId, empresaId, usaRelogio }: MeusAjustesCardProps) {
  const [aberta, setAberta] = useState(false);
  const [todos, setTodos] = useState(false);
  const [cancelar, setCancelar] = useState<string | null>(null);
  const { solicitacoes, isLoading, error, refetch, criarSolicitacao, cancelarSolicitacao } = usePontoMelhorado(
    colaboradorId ? empresaId : undefined,
    colaboradorId ?? undefined
  );
  if (!colaboradorId || !empresaId) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardPen className="h-4 w-4 text-primary" /> Meus pedidos de ajuste
        </CardTitle>
        {!usaRelogio && (
          <Button size="sm" onClick={() => setAberta(true)}>
            Pedir ajuste
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {usaRelogio && (
          <p className="mb-3 text-sm text-muted-foreground">
            Seu ponto vem do relógio da unidade. Se faltou uma batida, peça a correção ao RH.
          </p>
        )}
        {error ? (
          <SyncErrorState error={error} onRetry={() => void refetch()} entityName="os seus pedidos" />
        ) : isLoading ? (
          <Spinner />
        ) : solicitacoes.length === 0 ? (
          <EmptyState title="Nenhum pedido" description="Faltou uma batida? Peça o ajuste e acompanhe aqui." />
        ) : (
          <ul className="divide-y">
            {(todos ? solicitacoes : solicitacoes.slice(0, RECENTES)).map((s) => {
              const cancelada = s.status === 'cancelada';
              const situacao = STATUS_AJUSTE[statusAjuste(s.status)];
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
                  <span className="font-medium">
                    {dataBR(s.data_ponto)} · {horaAjuste(s.hora_sugerida)} ·{' '}
                    {s.tipo_ponto === 'saida' ? 'Saída' : 'Entrada'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground" title={s.motivo}>
                    {s.observacoes_gestor ? `Resposta: ${s.observacoes_gestor}` : s.motivo}
                  </span>
                  <Badge variant={cancelada ? 'outline' : situacao.badge}>
                    {cancelada ? 'Cancelado' : situacao.rotulo}
                  </Badge>
                  {s.status === 'pendente' && (
                    <Button size="sm" variant="ghost" onClick={() => setCancelar(s.id)}>
                      Cancelar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!error && !isLoading && !todos && solicitacoes.length > RECENTES && (
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setTodos(true)}>
            Ver todos ({solicitacoes.length})
          </Button>
        )}
      </CardContent>
      <PedirAjusteDialog
        open={aberta}
        onOpenChange={setAberta}
        onPedir={async (pedido) => {
          await criarSolicitacao.mutateAsync({
            ...pedido,
            colaborador_id: colaboradorId,
            empresa_id: empresaId,
            hora_original: null,
          });
        }}
      />
      <ConfirmDialog
        abertoExterno={cancelar !== null}
        onAbertoExternoChange={(aberto) => !aberto && setCancelar(null)}
        titulo="Cancelar o pedido?"
        descricao="Ele sai da fila de quem aprova. Se precisar, você pode pedir de novo."
        textoConfirmar="Cancelar pedido"
        textoCancelar="Voltar"
        pendente={cancelarSolicitacao.isPending}
        onConfirm={async () => {
          if (cancelar) await cancelarSolicitacao.mutateAsync(cancelar).catch(() => undefined);
          setCancelar(null);
        }}
      />
    </Card>
  );
}
