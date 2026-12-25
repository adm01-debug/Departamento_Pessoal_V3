/**
 * FeriasAlertasCriticosCard — painel Art. 137 CLT (dobra).
 *
 * Mostra ao RH os períodos aquisitivos que já venceram o limite legal de
 * concessão (férias em dobra) ou estão a ≤ 60 dias dele, e as férias pagas
 * com menos de 2 dias de antecedência (Art. 145). Até então a view
 * `v_ferias_alertas_criticos` existia no banco sem nenhuma tela: o passivo
 * de dobra não aparecia em lugar nenhum do sistema.
 */
import { AlertTriangle, CalendarClock, ShieldAlert, Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  useAlertasCriticosFerias,
  resumirAlertasCriticos,
  type AlertaCriticoFerias,
  type SeveridadeCriticaFerias,
} from '@/hooks/ferias/useAlertasCriticosFerias';

const severidadeMeta: Record<
  SeveridadeCriticaFerias,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  DOBRA_VENCIDA: { label: 'Em dobra — Art. 137', variant: 'destructive' },
  PAGAMENTO_ATRASADO_ART_145: { label: 'Pagamento fora do prazo — Art. 145', variant: 'destructive' },
  DOBRA_IMINENTE_30: { label: 'Dobra em ≤ 30 dias', variant: 'outline' },
  DOBRA_IMINENTE_60: { label: 'Dobra em ≤ 60 dias', variant: 'secondary' },
};

function formatarData(valor: string | null): string {
  if (!valor) return '—';
  const d = new Date(`${valor}T00:00:00`);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
}

function textoPrazo(linha: AlertaCriticoFerias): string {
  const dias = linha.dias_para_limite;
  if (dias === null || dias === undefined) return '—';
  if (linha.severidade === 'PAGAMENTO_ATRASADO_ART_145') {
    return `pago com ${dias} dia(s) de antecedência`;
  }
  if (dias < 0) return `${Math.abs(dias)} dia(s) vencido(s)`;
  return `faltam ${dias} dia(s)`;
}

function chaveLinha(linha: AlertaCriticoFerias, indice: number): string {
  return `${linha.periodo_aquisitivo_id ?? linha.colaborador_id ?? 'linha'}-${linha.severidade}-${indice}`;
}

export function FeriasAlertasCriticosCard() {
  const { data, isLoading, error } = useAlertasCriticosFerias();
  const linhas = data ?? [];
  const resumo = resumirAlertasCriticos(linhas);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-destructive" aria-hidden />
          Férias em Dobra — Art. 137 CLT
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : error ? (
          <p className="text-sm text-destructive">Falha ao carregar os alertas de dobra. Tente atualizar a página.</p>
        ) : linhas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum período aquisitivo em dobra ou próximo do limite legal de concessão.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* Vermelho só quando existe caso em dobra: com zero o cartão fica neutro. */}
              <div
                className={
                  resumo.emDobra > 0
                    ? 'rounded-lg border border-destructive/40 bg-destructive/5 p-3'
                    : 'rounded-lg border border-border bg-card p-3'
                }
              >
                <div
                  className={
                    resumo.emDobra > 0
                      ? 'flex items-center gap-2 text-destructive'
                      : 'flex items-center gap-2 text-muted-foreground'
                  }
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden />
                  <span className="text-xs font-medium">Em dobra</span>
                </div>
                <p className="text-2xl font-semibold mt-1">{resumo.emDobra}</p>
              </div>
              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalendarClock className="w-4 h-4" aria-hidden />
                  <span className="text-xs font-medium">Dobra iminente</span>
                </div>
                <p className="text-2xl font-semibold mt-1">{resumo.iminentes}</p>
              </div>
              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Timer className="w-4 h-4" aria-hidden />
                  <span className="text-xs font-medium">Pagamento fora do prazo</span>
                </div>
                <p className="text-2xl font-semibold mt-1">{resumo.pagamentoAtrasado}</p>
              </div>
            </div>

            <div className="max-h-80 overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Colaborador</TableHead>
                    <TableHead>Período aquisitivo</TableHead>
                    <TableHead>Limite de concessão</TableHead>
                    <TableHead>Dias</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.map((linha, indice) => {
                    const meta = severidadeMeta[linha.severidade];
                    return (
                      <TableRow key={chaveLinha(linha, indice)}>
                        <TableCell className="font-medium">
                          {linha.colaborador_id ? (
                            <Link to={`/colaboradores/${linha.colaborador_id}`} className="hover:underline">
                              {linha.colaborador ?? 'Colaborador'}
                            </Link>
                          ) : (
                            (linha.colaborador ?? '—')
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {linha.aquisitivo_inicio
                            ? `${formatarData(linha.aquisitivo_inicio)} – ${formatarData(linha.aquisitivo_fim)}`
                            : '—'}
                        </TableCell>
                        <TableCell className="text-sm">{formatarData(linha.data_limite_concessao)}</TableCell>
                        <TableCell className="text-sm whitespace-nowrap">{textoPrazo(linha)}</TableCell>
                        <TableCell>
                          <Badge variant={meta?.variant ?? 'secondary'}>{meta?.label ?? linha.severidade}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end">
              <Button asChild size="sm" variant="secondary">
                <Link to="/ferias/programacao">Programar férias</Link>
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
