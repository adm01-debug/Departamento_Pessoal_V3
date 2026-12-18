import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, CheckCircle2, Clock, Calendar } from 'lucide-react';
import { colaboradorService, feriasService } from '@/services';
import { useEmpresas } from '@/hooks/useEmpresas';
import { todayLocalISO } from '@/utils/dateLocal';

/** Dias corridos entre duas datas ISO (AAAA-MM-DD), sem depender de fuso. */
function diasEntre(ini: string, fim: string): number {
  const a = Date.parse(`${ini.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${fim.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

interface LinhaSaldo {
  id: string;
  nome: string;
  departamento: string | null;
  diasDisponiveis: number;
  diasDireito: number;
  dataLimite: string | null;
  diasParaLimite: number | null;
}

/**
 * Saldo de férias por colaborador, a partir dos períodos aquisitivos reais
 * (`periodos_aquisitivos`) e das férias já gozadas (`ferias`, mesmo critério de
 * `validar_split_ferias`: não canceladas, contando gozo + abono).
 *
 * Antes disto a tela somava os códigos do UUID para "inventar" o saldo — um
 * número estável, porém falso. Aqui todo valor vem do banco e, quando não há
 * período aquisitivo, a linha sai zerada em vez de estimada.
 */
export function FeriasSaldoReport() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const { data: colaboradores, isLoading: loadingColab } = useQuery({
    queryKey: ['ferias-saldo-colaboradores', empresaId],
    queryFn: () => colaboradorService.list(empresaId!),
    enabled: !!empresaId,
  });

  const { data: saldos, isLoading: loadingSaldos } = useQuery({
    queryKey: ['ferias-saldo', empresaId, (colaboradores ?? []).length],
    enabled: !!empresaId && !!colaboradores && colaboradores.length > 0,
    queryFn: async (): Promise<LinhaSaldo[]> => {
      const hoje = todayLocalISO();
      const umPorVez: LinhaSaldo[] = [];
      for (const c of colaboradores ?? []) {
        const [periodos, usos] = await Promise.all([
          feriasService.listPeriodosAquisitivos(c.id, empresaId!).catch(() => []),
          feriasService.listarUsoPorColaborador(c.id, empresaId!).catch(() => []),
        ]);
        const abertos = periodos.filter((p) => !p.perdeu_direito && p.status !== 'concluido');
        const diasDireito = abertos.reduce((acc, p) => acc + (p.dias_direito ?? 30), 0);
        const diasGozados = usos
          .filter((u) => abertos.some((p) => p.id === u.periodo_aquisitivo_id))
          .reduce((acc, u) => acc + (u.dias_gozo ?? 0) + (u.dias_abono ?? 0), 0);
        const limites = abertos
          .map((p) => p.data_limite_concessao)
          .filter((d): d is string => !!d)
          .sort();
        const dataLimite = limites[0] ?? null;
        umPorVez.push({
          id: c.id,
          nome: c.nome_completo,
          departamento: c.departamento ?? null,
          diasDisponiveis: Math.max(0, diasDireito - diasGozados),
          diasDireito,
          dataLimite,
          diasParaLimite: dataLimite ? diasEntre(hoje, dataLimite) : null,
        });
      }
      return umPorVez;
    },
  });

  const ordenadas = useMemo(
    () => [...(saldos ?? [])].sort((a, b) => b.diasDisponiveis - a.diasDisponiveis),
    [saldos]
  );

  if (loadingColab || loadingSaldos) return <Skeleton className="h-[400px] w-full rounded-2xl" />;

  return (
    <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden">
      <div className="h-[2px] bg-gradient-to-r from-primary to-primary-glow" />
      <CardHeader>
        <CardTitle className="text-sm font-display flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" /> Saldo de Férias por Colaborador
        </CardTitle>
      </CardHeader>
      <CardContent>
        {ordenadas.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Nenhum período aquisitivo aberto para a empresa selecionada.
          </p>
        ) : (
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-[10px] uppercase font-bold">Colaborador</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-center">Dias Disponíveis</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-center">Progresso</TableHead>
                  <TableHead className="text-[10px] uppercase font-bold text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordenadas.map((l) => {
                  const percent = l.diasDireito > 0 ? (l.diasDisponiveis / l.diasDireito) * 100 : 0;
                  const dias = l.diasParaLimite;
                  return (
                    <TableRow key={l.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{l.nome}</span>
                          <span className="text-[10px] text-muted-foreground">{l.departamento || 'Geral'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center font-display font-bold text-lg">{l.diasDisponiveis}</TableCell>
                      <TableCell className="w-[120px]">
                        <div className="flex flex-col gap-1">
                          <Progress value={percent} className="h-1.5" />
                          <span className="text-[9px] text-right text-muted-foreground">
                            {percent.toFixed(0)}% de {l.diasDireito} dias
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {dias !== null && dias <= 0 ? (
                          <Badge variant="destructive" className="text-[9px] gap-1">
                            <AlertCircle className="h-3 w-3" /> Vencido
                          </Badge>
                        ) : dias !== null && dias <= 60 ? (
                          <Badge variant="warning" className="text-[9px] gap-1">
                            <Clock className="h-3 w-3" /> Vence em {dias}d
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[9px] gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Em dia
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
