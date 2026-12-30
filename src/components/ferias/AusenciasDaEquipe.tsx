import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addMonths, endOfMonth, format, startOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Spinner } from '@/components/ui/spinner';
import { useEmpresas } from '@/hooks/useEmpresas';
import { supabase } from '@/integrations/supabase/client';
import { dataLocal } from '@/utils/dateLocal';

const dia = (data: string) => format(dataLocal(data), 'dd/MM/yyyy', { locale: ptBR });

/**
 * Quando cada pessoa da equipe está fora, para o gestor planejar o trabalho.
 * De propósito só nome e datas: o tipo e o motivo ficam com o RH.
 */
export function AusenciasDaEquipe() {
  const { empresaAtual } = useEmpresas();
  const [mes, setMes] = useState(() => startOfMonth(new Date()));
  const inicio = format(mes, 'yyyy-MM-dd');
  const fim = format(endOfMonth(mes), 'yyyy-MM-dd');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['ausencias-da-equipe', empresaAtual?.id, inicio],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data: linhas, error } = await supabase
        .from('ausencias_da_equipe')
        .select('colaborador_id, nome_completo, data_inicio, data_fim')
        .eq('empresa_id', empresaAtual!.id)
        .lte('data_inicio', fim)
        .or(`data_fim.gte.${inicio},data_fim.is.null`)
        .order('data_inicio');
      if (error) throw error;
      return linhas ?? [];
    },
  });

  return (
    <Card className="shadow-xs rounded-2xl overflow-hidden">
      <CardHeader className="bg-muted/30 pb-4 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-lg font-display flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            Ausências da equipe
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Mês anterior"
              className="h-8 w-8 rounded-full"
              onClick={() => setMes(subMonths(mes, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-display font-medium min-w-[120px] text-center capitalize">
              {format(mes, 'MMMM yyyy', { locale: ptBR })}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Próximo mês"
              className="h-8 w-8 rounded-full"
              onClick={() => setMes(addMonths(mes, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {isError ? (
          <EstadoErroConsulta
            titulo="Não foi possível carregar as ausências"
            descricao="A lista não chegou agora. Isto não quer dizer que ninguém vai estar fora."
            onTentarNovamente={() => void refetch()}
          />
        ) : isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner size="lg" />
          </div>
        ) : !data?.length ? (
          <p className="py-12 text-center text-muted-foreground font-body">Ninguém da equipe está fora neste mês.</p>
        ) : (
          <ul className="space-y-3">
            {data.map((a) => (
              <li
                key={`${a.colaborador_id}-${a.data_inicio}-${a.data_fim}`}
                className="flex items-center gap-4 rounded-xl border border-border p-4"
              >
                <User className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm">{a.nome_completo}</p>
                  <p className="text-xs font-body text-muted-foreground">
                    {a.data_fim ? `${dia(a.data_inicio!)} até ${dia(a.data_fim)}` : `Desde ${dia(a.data_inicio!)}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
