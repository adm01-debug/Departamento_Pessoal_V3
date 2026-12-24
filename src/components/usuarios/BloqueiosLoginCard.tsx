/**
 * Contas travadas por erro de senha — ver e liberar.
 *
 * Até aqui o contador de `login_lockouts` travava a conta por tempo crescente
 * (`record_login_attempt`, migration 20260912142506) e ninguém no sistema
 * conseguia soltar: a tabela só tem policy para `service_role`, então nem o
 * admin lê pelo front. O caminho é a Edge Function `admin-usuarios`, que confere
 * `is_admin` no banco antes de qualquer ação.
 */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LockKeyhole, LockKeyholeOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { edgeFunctionsService, type BloqueioLogin } from '@/services/edgeFunctionsService';
import { formatDateTime } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';

/**
 * Travado é só quem tem `lockout_until` no futuro: a função de login libera a
 * conta sozinha quando o prazo vence, então mostrar `is_locked` cru faria o
 * admin "desbloquear" contas que já entravam normalmente.
 */
function estaTravado(b: BloqueioLogin, agora: number): boolean {
  return b.is_locked && !!b.lockout_until && new Date(b.lockout_until).getTime() > agora;
}

export function BloqueiosLoginCard() {
  const qc = useQueryClient();
  const [liberando, setLiberando] = useState<BloqueioLogin | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['login-bloqueios'],
    queryFn: async () => (await edgeFunctionsService.listarBloqueiosLogin()).bloqueios,
  });

  const desbloquear = useMutation({
    mutationFn: (b: BloqueioLogin) =>
      edgeFunctionsService.desbloquearLogin({
        identifier: b.identifier,
        identifierType: b.identifier_type === 'ip' ? 'ip' : 'email',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['login-bloqueios'] });
      toast.success('Conta liberada');
      setLiberando(null);
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Não foi possível liberar a conta.')),
  });

  // Quem nunca errou a senha (attempts 0) não interessa aqui: a linha só existe
  // porque o contador foi zerado num login bem-sucedido.
  const linhas = useMemo(() => (data ?? []).filter((b) => b.attempts > 0 || b.is_locked), [data]);
  // Referência temporal única da tela, no padrão de GestaoCandidatos: memoizada
  // para não ler o relógio no meio do render.
  const agora = useMemo(() => new Date().getTime(), []);
  const travados = linhas.filter((b) => estaTravado(b, agora)).length;

  return (
    <Card className="rounded-2xl border-border/30 shadow-elevated" data-testid="bloqueios-login">
      <CardHeader>
        <CardTitle className="text-heading flex items-center gap-2 font-display">
          <LockKeyhole className="h-4 w-4 text-primary" />
          Contas travadas por erro de senha
        </CardTitle>
        <CardDescription>
          A conta trava sozinha depois de 5 erros de senha em 15 minutos. Liberar aqui zera o contador e deixa a pessoa
          entrar na hora.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner size="lg" />
          </div>
        ) : isError ? (
          <EstadoErroConsulta
            data-testid="bloqueios-erro"
            titulo="Não foi possível carregar os bloqueios"
            descricao="A lista não chegou. Isto não quer dizer que não haja conta travada."
            onTentarNovamente={() => void refetch()}
          />
        ) : !linhas.length ? (
          <p className="py-4 text-sm text-muted-foreground">Nenhuma conta com erro de senha registrado.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground" data-testid="bloqueios-resumo">
              {travados === 0
                ? 'Nenhuma conta travada agora.'
                : `${travados} conta(s) travada(s) agora, de ${linhas.length} com erro registrado.`}
            </p>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-display font-semibold">Identificador</TableHead>
                  <TableHead className="font-display font-semibold">Erros</TableHead>
                  <TableHead className="font-display font-semibold">Situação</TableHead>
                  <TableHead className="font-display font-semibold">Última tentativa</TableHead>
                  <TableHead className="font-display font-semibold text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((b) => {
                  const travado = estaTravado(b, agora);
                  return (
                    <TableRow key={b.id} className="hover:bg-accent/30 transition-colors">
                      <TableCell className="font-body font-medium break-all">{b.identifier}</TableCell>
                      <TableCell className="font-body">{b.attempts}</TableCell>
                      <TableCell>
                        {travado ? (
                          <Badge variant="outline" className="bg-destructive/10 text-destructive">
                            Travada até {formatDateTime(b.lockout_until)}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-muted text-muted-foreground">
                            Liberada
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-body">{formatDateTime(b.last_attempt)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 rounded-lg"
                          onClick={() => setLiberando(b)}
                          disabled={desbloquear.isPending || (!travado && b.attempts === 0)}
                          aria-label={`Liberar ${b.identifier}`}
                        >
                          <LockKeyholeOpen className="h-4 w-4" />
                          Liberar
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </>
        )}

        <ConfirmDialog
          abertoExterno={!!liberando}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setLiberando(null);
          }}
          titulo="Liberar acesso?"
          descricao={
            liberando
              ? `${liberando.identifier} volta a poder tentar entrar imediatamente e o contador de erros vai a zero. Se a senha foi perdida, a pessoa ainda precisa redefini-la.`
              : ''
          }
          textoConfirmar="Liberar"
          onConfirm={() => {
            if (liberando) desbloquear.mutate(liberando);
          }}
          pendente={desbloquear.isPending}
        />
      </CardContent>
    </Card>
  );
}
