import { useFeriasCursor } from '@/hooks/useFeriasCursor';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Loader2,
  User,
  Info,
  FileText,
} from 'lucide-react';
import { useState } from 'react';
import { format, startOfMonth, endOfMonth, addMonths, subMonths, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/ui/status-badge';
import { Separator } from '@/components/ui/separator';
import type { Ferias } from '@/types/entities';
import { dataLocal } from '@/utils/dateLocal';

// P2-051 (batch 2026-07-26): tipo concreto do tipo Ferias (já definido em entities.ts)
// é usado em vez de um novo local. Mantém o componente em sync com o schema.
// Substitui `useState` sem tipo — props acessadas sem checagem geravam
// vulnerabilidade silenciosa (typos não eram detectados).
export type FeriasItem = Ferias & {
  dias_ferias?: number;
  abono_pecuniario?: boolean;
  adiantamento_13?: boolean;
  colaborador?: {
    nome_completo?: string;
    cargo?: { nome?: string };
  };
};

// Quantos registros buscar por lote ao expandir a agenda. O servi?o usa keyset
// (`id > cursor`), ent?o a leitura de uma p?gina inteira custa o mesmo com 1 mil
// ou 100 mil solicita??es na empresa.
const LOTE_CALENDARIO = 200;
/** Teto de seguran?a para uma agenda carregada no navegador (10 mil solicita??es). */
const LIMITE_CALENDARIO = 10_000;

export function CalendarioFerias() {
  const {
    data: ferias,
    hasMore,
    isLoadingMore,
    loadMore,
    error: erroAgenda,
  } = useFeriasCursor({ limit: LOTE_CALENDARIO });
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState<FeriasItem | null>(null);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));

  const feriasNoMes = (ferias as FeriasItem[])
    .filter((f) => {
      if (f.status === 'cancelada' || f.status === 'rejeitada') return false;
      const start = dataLocal(f.data_inicio);
      const end = dataLocal(f.data_fim);
      return (
        isWithinInterval(start, { start: monthStart, end: monthEnd }) ||
        isWithinInterval(end, { start: monthStart, end: monthEnd }) ||
        (start < monthStart && end > monthEnd)
      );
    })
    .sort((a, b) => dataLocal(a.data_inicio).getTime() - dataLocal(b.data_inicio).getTime());

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'aprovada':
        return 'bg-success/10 border-success/30 text-success';
      case 'em_gozo':
        return 'bg-info/10 border-info/30 text-info';
      case 'solicitada':
      case 'em_analise':
      case 'pendente_aprovacao':
        return 'bg-warning/10 border-warning/30 text-warning';
      case 'concluida':
        return 'bg-muted/50 border-border text-muted-foreground';
      default:
        return 'bg-muted/10 border-border';
    }
  };

  return (
    <Card className="shadow-xs rounded-2xl overflow-hidden">
      <CardHeader className="bg-muted/30 pb-4 border-b border-border">
        <div className="flex items-center justify-between">
          <CardTitle className="text-heading font-display flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            Calendário de Férias
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Mês anterior"
              onClick={prevMonth}
              className="h-8 w-8 rounded-full"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-display font-medium min-w-[120px] text-center capitalize">
              {format(currentDate, 'MMMM yyyy', { locale: ptBR })}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Próximo mês"
              onClick={nextMonth}
              className="h-8 w-8 rounded-full"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-4">
          {erroAgenda ? (
            <div role="alert" className="text-center py-12 text-destructive font-body">
              N?o foi poss?vel carregar a agenda de f?rias.
            </div>
          ) : !feriasNoMes.length ? (
            <div className="text-center py-12 text-muted-foreground font-body">
              Nenhuma férias programada para este mês.
            </div>
          ) : (
            feriasNoMes.map((f: FeriasItem) => {
              const start = dataLocal(f.data_inicio);
              const end = dataLocal(f.data_fim);
              return (
                <div
                  key={f.id}
                  className={cn(
                    'flex items-start gap-4 p-4 rounded-xl border transition-all hover:shadow-md cursor-pointer',
                    getStatusColor(f.status)
                  )}
                  onClick={() => setSelectedEvent(f)}
                >
                  <div className="h-10 w-10 rounded-full bg-background/50 flex items-center justify-center shrink-0 border border-current/20">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display font-bold text-sm">{f.colaborador?.nome_completo}</h4>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={f.status} />
                      </div>
                    </div>
                    <p className="text-xs font-body opacity-80">
                      {format(start, 'dd/MM/yyyy', { locale: ptBR })} até {format(end, 'dd/MM/yyyy', { locale: ptBR })}
                      <span className="mx-2">•</span>
                      {f.dias_ferias} dias
                    </p>
                  </div>
                  <Info className="h-4 w-4 opacity-40" />
                </div>
              );
            })
          )}
          {hasMore && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isLoadingMore || ferias.length >= LIMITE_CALENDARIO}
                onClick={() => void loadMore()}
              >
                {isLoadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className="h-4 w-4" />}
                {ferias.length >= LIMITE_CALENDARIO ? 'Limite da agenda atingido' : 'Carregar mais per\u00edodos'}
              </Button>
              <p className="text-xs text-muted-foreground">J? carregamos {ferias.length} solicita??es nesta agenda.</p>
            </div>
          )}
        </div>

        <Dialog open={!!selectedEvent} onOpenChange={(open) => !open && setSelectedEvent(null)}>
          <DialogContent className="max-w-md">
          <DialogContent size="sm" className="rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Detalhes das Férias
              </DialogTitle>
            </DialogHeader>
            {selectedEvent && (
              <div className="space-y-6 pt-4">
                <div className="flex items-center gap-4 bg-muted/30 p-4 rounded-2xl border border-border">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base">{selectedEvent.colaborador?.nome_completo}</h3>
                    <p className="text-sm text-muted-foreground font-body">
                      {selectedEvent.colaborador?.cargo?.nome || 'Cargo não definido'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground font-body">Data Início</p>
                    <p className="font-display font-semibold">
                      {format(dataLocal(selectedEvent.data_inicio), 'dd/MM/yyyy')}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground font-body">Data Fim</p>
                    <p className="font-display font-semibold">
                      {format(dataLocal(selectedEvent.data_fim), 'dd/MM/yyyy')}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground font-body">Total de Dias</p>
                    <p className="font-display font-semibold">{selectedEvent.dias_ferias} dias</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground font-body">Status</p>
                    <StatusBadge status={selectedEvent.status} />
                  </div>
                </div>

                <Separator className="bg-border/40" />

                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Abono Pecuniário</span>
                    <Badge variant={selectedEvent.abono_pecuniario ? 'default' : 'secondary'}>
                      {selectedEvent.abono_pecuniario ? 'Sim' : 'Não'}
                    </Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Adiantamento 13º</span>
                    <Badge variant={selectedEvent.adiantamento_13 ? 'default' : 'secondary'}>
                      {selectedEvent.adiantamento_13 ? 'Sim' : 'Não'}
                    </Badge>
                  </div>
                </div>

                <Button
                  className="w-full rounded-xl font-body"
                  variant="outline"
                  onClick={() => setSelectedEvent(null)}
                >
                  Fechar
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
