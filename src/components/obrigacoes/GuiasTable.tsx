import { competenciaTexto } from '@/utils/format';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { dataLocal, todayLocalISO } from '@/utils/dateLocal';

export type GuiaTabela = 'guias_fgts' | 'guias_inss';

export type GuiaLinha = {
  id: string;
  competencia: string | null;
  valor_total: number | null;
  data_vencimento: string | null;
  status: string | null;
  /** Nulo = guia ainda não tem código de barras FEBRABAN, logo não é pagável. */
  codigo_barras?: string | null;
};

const statusColors: Record<string, string> = {
  pendente: 'bg-warning/15 text-warning border-0',
  gerada: 'bg-info/15 text-info border-0',
  paga: 'bg-success/15 text-success border-0',
  vencida: 'bg-destructive/15 text-destructive border-0',
};

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

interface GuiasTableProps {
  guias: GuiaLinha[];
  tabela: GuiaTabela;
  emptyMessage: string;
  onMarcarPaga: (id: string, tabela: GuiaTabela) => void;
}

export function GuiasTable({ guias, tabela, emptyMessage, onMarcarPaga }: GuiasTableProps) {
  const hoje = todayLocalISO();

  return (
    <Card className="rounded-2xl overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30">
            <TableHead className="font-display">Competência</TableHead>
            <TableHead className="font-display">Valor</TableHead>
            <TableHead className="font-display">Vencimento</TableHead>
            <TableHead className="font-display">Status</TableHead>
            <TableHead className="font-display">Pagamento</TableHead>
            <TableHead className="font-display">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {guias.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground py-8 font-body">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            guias.map((g) => {
              const vencida = g.status !== 'paga' && g.data_vencimento && g.data_vencimento < hoje;
              return (
                <TableRow key={g.id} className="hover:bg-accent/30 transition-colors">
                  <TableCell className="font-body font-medium">{competenciaTexto(g.competencia)}</TableCell>
                  <TableCell className="font-body font-semibold">
                    {g.valor_total ? formatCurrency(Number(g.valor_total)) : '—'}
                  </TableCell>
                  <TableCell className="font-body text-sm">
                    {g.data_vencimento ? (
                      <span className={cn(vencida && 'text-destructive font-semibold')}>
                        {dataLocal(g.data_vencimento).toLocaleDateString('pt-BR')}
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={cn(
                        'font-body text-xs',
                        (vencida ? statusColors.vencida : g.status && statusColors[g.status]) || statusColors.pendente
                      )}
                    >
                      {vencida ? 'Vencida' : g.status ? g.status.charAt(0).toUpperCase() + g.status.slice(1) : '—'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs font-body" data-testid={`guia-pagamento-${g.id}`}>
                    {g.codigo_barras ? (
                      <span className="text-muted-foreground font-mono">{g.codigo_barras}</span>
                    ) : (
                      // Etapa 090 do QA: sem código de barras a guia não pode ser
                      // paga em banco nenhum — dizer isso evita imprimir e ir ao banco.
                      <span className="text-warning inline-flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Sem código de barras — não pagável
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {g.status !== 'paga' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg text-xs "
                          aria-label={`Marcar a guia de ${competenciaTexto(g.competencia)} como paga`}
                          onClick={() => onMarcarPaga(g.id, tabela)}
                        >
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Marcar como paga
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
