import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Database, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { formatDateTime } from '@/utils/format';

/**
 * RETENÇÃO DO LOG DE AUDITORIA — a única tela sobre a política automática que
 * anonimiza/apaga o `dp_audit_log`.
 *
 * `dp_retention_policy` só tem policy de `service_role`: nem admin lia a
 * tabela pelo client. Dois jobs do pg_cron (`dp-retention-anonymize-90d` às
 * 3h, `dp-retention-delete-730d` às 4h) chamam `dp_run_retention` todo dia;
 * ninguém conseguia ver se estavam ligados nem quando rodaram pela última vez
 * sem consultar o banco direto.
 *
 * Só leitura: ligar/desligar a política ou disparar a execução manualmente
 * abre um caminho novo para apagar o próprio log de auditoria — fica para o
 * dono decidir, não é o escopo desta tela.
 */
export function RetencaoAuditoriaPanel() {
  const { isAdmin } = useAuth();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-retencao-auditoria'],
    queryFn: () => edgeFunctionsService.listarRetencaoAuditoria(),
    staleTime: 60_000,
    enabled: isAdmin,
  });

  if (!isAdmin) {
    return (
      <Card className="rounded-2xl" data-testid="retencao-auditoria-sem-permissao">
        <CardContent className="flex items-start gap-3 p-6">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <p className="text-sm font-body text-muted-foreground">
            Só o administrador vê a política de retenção automática do log de auditoria.
          </p>
        </CardContent>
      </Card>
    );
  }

  const politicas = data?.politicas ?? [];

  return (
    <div className="space-y-4" data-testid="painel-retencao-auditoria">
      <Card className="rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
          <CardTitle className="text-heading flex items-center gap-2 font-heading">
            <Database className="h-4 w-4" />
            Retenção do log de auditoria (dp_audit_log)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/5 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <p className="text-sm font-body text-muted-foreground" data-testid="aviso-retencao-auditoria">
              Executada todo dia às 3h e 4h pelo agendador do banco, fora desta tela. Mostrada aqui só para
              acompanhamento — ligar, desligar ou disparar na hora não está disponível.
            </p>
          </div>

          {isLoading && (
            <div
              className="flex items-center gap-2 py-6 text-sm text-muted-foreground"
              data-testid="retencao-auditoria-carregando"
            >
              <Spinner className="h-4 w-4" /> Carregando políticas…
            </div>
          )}

          {isError && (
            <EstadoErroConsulta
              variante="compacto"
              descricao="Não foi possível carregar a política de retenção."
              onTentarNovamente={() => refetch()}
            />
          )}

          {!isLoading && !isError && (
            <Table data-testid="tabela-retencao-auditoria">
              <TableHeader>
                <TableRow>
                  <TableHead>Tabela</TableHead>
                  <TableHead>Prazo</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Última execução</TableHead>
                  <TableHead>Notas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {politicas.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                      Nenhuma política cadastrada.
                    </TableCell>
                  </TableRow>
                )}
                {politicas.map((p) => (
                  <TableRow key={p.id} data-testid={`retencao-auditoria-linha-${p.id}`}>
                    <TableCell className="font-mono text-xs">{p.table_name}</TableCell>
                    <TableCell>{p.retention_days} dias</TableCell>
                    <TableCell>
                      <Badge variant={p.action === 'delete' ? 'destructive' : 'secondary'}>
                        {p.action === 'delete' ? 'Apagar' : 'Anonimizar'}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-1">
                      <Badge variant={p.enabled ? 'default' : 'outline'}>{p.enabled ? 'Ligada' : 'Desligada'}</Badge>
                      {p.dry_run && <Badge variant="outline">Simulação</Badge>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.last_run_at
                        ? `${formatDateTime(p.last_run_at)} · ${p.last_run_count ?? 0} registro(s)`
                        : 'Nunca executada'}
                    </TableCell>
                    <TableCell
                      className="max-w-[16rem] truncate text-xs text-muted-foreground"
                      title={p.notes ?? undefined}
                    >
                      {p.notes ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
