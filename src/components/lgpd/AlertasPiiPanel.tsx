import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { formatDateTime, formatNumber } from '@/utils/format';

/**
 * ALERTAS DE ACESSO A DADO PESSOAL (LGPD art. 37) — a tela que faltava.
 *
 * `fn_alert_pii_access_anomaly` já grava em `pii_access_alerts` quando alguém
 * lê dado pessoal em massa (>200 leituras/h ou >50 exports/h, ver
 * `src/services/piiAccessLogService.ts:1-12`), e a tabela tem 7 registros reais
 * em produção. Só que ela está com **RLS ligada e ZERO políticas**: nem o
 * administrador lê a tabela pelo front — o alerta era gravado e morria ali.
 *
 * A leitura passa pela edge function `auditoria` (service_role, depois de
 * `requireRh`, que amarra papel E empresa), ação `alertas_pii`.
 */
interface AlertasPiiPanelProps {
  empresaId?: string | null;
}

/** Tradução do verbo gravado por `record_pii_access`. */
const ACOES: Record<string, string> = {
  select: 'Leitura',
  export: 'Exportação',
  print: 'Impressão',
  download: 'Download',
};

export function AlertasPiiPanel({ empresaId }: AlertasPiiPanelProps) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['alertas-pii', empresaId],
    enabled: !!empresaId,
    queryFn: async () => (await edgeFunctionsService.listarAlertasPii({ empresaId: empresaId! })).alertas,
  });

  const alertas = useMemo(() => data ?? [], [data]);
  const exportacoes = alertas.filter((a) => a.acao === 'export').length;

  return (
    <Card className="rounded-2xl border-border/30 shadow-elevated" data-testid="alertas-pii">
      <CardHeader>
        <CardTitle className="text-heading flex items-center gap-2 font-display">
          <ShieldAlert className="h-4 w-4 text-destructive" />
          Alertas de acesso a dado pessoal
        </CardTitle>
        <CardDescription>
          O sistema registra quem lê dado pessoal em volume fora do normal (mais de 200 leituras ou 50 exportações na
          mesma hora). Cada linha é uma hora de um usuário — é o que a LGPD exige poder mostrar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!empresaId ? (
          <p className="py-4 text-sm text-muted-foreground">Sem empresa ativa para buscar os alertas.</p>
        ) : isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner size="lg" />
          </div>
        ) : isError ? (
          <EstadoErroConsulta
            data-testid="alertas-pii-erro"
            titulo="Não foi possível carregar os alertas"
            descricao="A lista não chegou agora. Isto não quer dizer que não haja alerta registrado."
            onTentarNovamente={() => void refetch()}
          />
        ) : !alertas.length ? (
          <p className="py-4 text-sm text-muted-foreground">
            Nenhum acesso em volume anormal registrado nesta empresa.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground" data-testid="alertas-pii-resumo">
              {alertas.length} alerta(s) registrado(s)
              {exportacoes > 0 ? `, ${exportacoes} de exportação de dados` : ''}.
            </p>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-display font-semibold">Quem</TableHead>
                  <TableHead className="font-display font-semibold">O que fez</TableHead>
                  <TableHead className="font-display font-semibold">Tabela</TableHead>
                  <TableHead className="font-display font-semibold text-right">Registros</TableHead>
                  <TableHead className="font-display font-semibold">Hora</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alertas.map((alerta) => (
                  <TableRow key={alerta.id} className="hover:bg-accent/30 transition-colors">
                    {/* Sem nome no profile, o id ainda identifica a pessoa na trilha. */}
                    <TableCell className="font-body font-medium break-all">
                      {alerta.usuario_nome || alerta.user_id}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          alerta.acao === 'export' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'
                        }
                      >
                        {ACOES[alerta.acao] ?? alerta.acao}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-body">{alerta.tabela}</TableCell>
                    <TableCell className="font-body text-right">{formatNumber(alerta.total_registros)}</TableCell>
                    <TableCell className="font-body">{formatDateTime(alerta.janela)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}
