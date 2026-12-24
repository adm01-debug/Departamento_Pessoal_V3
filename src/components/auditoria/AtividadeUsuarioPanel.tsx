import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { UserSearch } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import {
  LIMITE_ATIVIDADE_USUARIO,
  dedupEventosAtividade,
  resumirAtividadeUsuario,
  rotuloAcao,
  type EventoAtividadeUsuario,
  type UsuarioDaTrilha,
} from './atividadeUsuario';

/**
 * ATIVIDADE POR USUÁRIO — "o que esta pessoa fez no sistema".
 *
 * A tabela da página de Auditoria responde "o que aconteceu na empresa" (últimos
 * 500 eventos, busca por texto). A pergunta de conformidade "tudo o que o
 * usuário X fez" não tinha tela: `get_audit_trail_by_user` existe no banco, é
 * `SECURITY DEFINER` liberada para `authenticated` e não tinha nenhum chamador.
 *
 * A RPC autoriza ADMIN ou A PRÓPRIA CONTA (`auth.uid() = _user_id`). Quem não
 * se encaixa recebe ERRO de permissão, não lista vazia — e o painel separa os
 * dois casos, porque "nenhuma atividade" e "você não pode ver isso" não podem
 * aparecer iguais numa trilha de auditoria.
 *
 * PII: só metadados (quando, entidade, registro, ação, fonte). Os payloads
 * `dados_anteriores`/`dados_novos` ficam no drawer da página, que já existe.
 */

const CONTADORES = 'grid grid-cols-2 gap-3 sm:grid-cols-4';

async function buscarAtividade(userId: string): Promise<EventoAtividadeUsuario[]> {
  const { data, error } = await supabase.rpc('get_audit_trail_by_user', {
    _user_id: userId,
    _limit: LIMITE_ATIVIDADE_USUARIO,
  });
  if (error) throw error;
  return (data ?? []) as EventoAtividadeUsuario[];
}

function Contador({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-xl border border-border/30 bg-muted/20 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{rotulo}</div>
      <div className="font-display text-xl font-semibold">{valor}</div>
    </div>
  );
}

export function AtividadeUsuarioPanel({ usuarios }: { usuarios: UsuarioDaTrilha[] }) {
  const [usuarioId, setUsuarioId] = useState('');

  const {
    data: brutos,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['auditoria', 'atividade-usuario', usuarioId],
    queryFn: () => buscarAtividade(usuarioId),
    enabled: !!usuarioId,
    staleTime: 60_000,
    retry: false,
  });

  const eventos = useMemo(() => dedupEventosAtividade(brutos ?? []), [brutos]);
  const resumo = useMemo(() => resumirAtividadeUsuario(eventos), [eventos]);
  const usuario = usuarios.find((u) => u.id === usuarioId);
  const noLimite = (brutos?.length ?? 0) >= LIMITE_ATIVIDADE_USUARIO;

  return (
    <Card className="mb-6 border-border/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-heading flex items-center gap-2 font-display">
          <UserSearch className="h-5 w-5 text-primary" />
          Atividade por usuário
        </CardTitle>
        <CardDescription className="font-body">
          Tudo o que uma conta fez, em todas as tabelas auditadas. Visível para administradores e para a própria conta.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <Select value={usuarioId} onValueChange={setUsuarioId}>
          <SelectTrigger className="w-full rounded-xl sm:w-[360px]" aria-label="Usuário da trilha de auditoria">
            <SelectValue placeholder="Selecione um usuário da trilha" />
          </SelectTrigger>
          <SelectContent>
            {usuarios.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.email} ({u.eventos})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {!usuarios.length && (
          <p className="font-body text-sm italic text-muted-foreground">
            Nenhum usuário identificado nos eventos carregados — a trilha atual só tem ações do sistema.
          </p>
        )}

        {!usuarioId ? null : isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : error ? (
          <p className="font-body text-sm italic text-muted-foreground" data-testid="atividade-usuario-sem-permissao">
            Trilha por usuário disponível apenas para administradores ou para a própria conta. Isto NÃO significa que o
            usuário não tenha atividade registrada.
          </p>
        ) : (
          <>
            <div className={CONTADORES}>
              <Contador rotulo="Eventos" valor={resumo.total} />
              <Contador rotulo="Inclusões" valor={resumo.inseridos} />
              <Contador rotulo="Alterações" valor={resumo.alterados} />
              <Contador rotulo="Exclusões" valor={resumo.excluidos} />
            </div>

            {resumo.total === 0 ? (
              <p className="font-body text-sm italic text-muted-foreground">
                Nenhuma alteração registrada para {usuario?.email ?? 'este usuário'}.
              </p>
            ) : (
              <>
                <div className="max-h-[420px] overflow-auto rounded-xl border border-border/30">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="w-[170px] font-display font-semibold">Data</TableHead>
                        <TableHead className="font-display font-semibold">Entidade</TableHead>
                        <TableHead className="font-display font-semibold">Registro</TableHead>
                        <TableHead className="w-[120px] font-display font-semibold">Ação</TableHead>
                        <TableHead className="w-[150px] font-display font-semibold">Fontes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {eventos.map((evento) => (
                        <TableRow key={evento.chave}>
                          <TableCell className="font-body text-xs text-muted-foreground">
                            {evento.created_at ? new Date(evento.created_at).toLocaleString('pt-BR') : '—'}
                          </TableCell>
                          <TableCell className="font-body text-sm font-medium">{evento.entidade}</TableCell>
                          <TableCell className="truncate font-mono text-[11px] text-muted-foreground">
                            {evento.entidade_id}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="border-0">
                              {rotuloAcao(evento.acao)}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-body text-xs text-muted-foreground">
                            {evento.fontes.join(', ')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <p className="font-body text-[11px] text-muted-foreground">
                  {resumo.total} evento(s) em {resumo.entidades} entidade(s), consolidados de {brutos?.length ?? 0}{' '}
                  registro(s) de auditoria (o mesmo fato é gravado em mais de uma tabela de log).
                  {noLimite
                    ? ` Limite de ${LIMITE_ATIVIDADE_USUARIO} registros atingido: há eventos mais antigos.`
                    : ''}
                </p>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
