import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Gavel, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks';
import { safeErrorMessage } from '@/utils/safeError';
import { formatCurrency } from '@/utils/format';
import {
  consolidarPendencias,
  mensagemConsumo,
  resumirPendencias,
  TIPO_PENDENCIA_FOLHA,
  type HoleriteDaCompetencia,
  type PendenciaDescontoRow,
} from './descontosDisciplinares';

interface Props {
  empresaId?: string | null;
  /** Competência no formato 'YYYY-MM', a mesma do filtro da tela. */
  competencia: string;
}

/**
 * DESCONTO DISCIPLINAR PENDENTE → HOLERITE.
 *
 * O banco enfileira o desconto quando a medida passa a `aplicada`, mas nada
 * consumia a fila: `consumir_pendencias_medida_no_holerite` não tinha chamador
 * em lugar nenhum (front, edge, função ou gatilho), então o desconto decidido
 * pelo RH nunca chegava ao holerite. Esta é a porta que faltava.
 *
 * O holerite escolhido é o da folha MENSAL da competência: desconto por
 * suspensão é verba do mês, não do 13º. Sem holerite calculado, a linha mostra
 * o motivo em vez de um botão morto.
 *
 * A autorização de verdade é do banco (`pode_gerir_rh(empresa_id)` dentro da
 * RPC, SECURITY DEFINER); a checagem de papel aqui só evita oferecer uma ação
 * que seria recusada.
 */
export function DescontosDisciplinaresPendentesCard({ empresaId, competencia }: Props) {
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data: userRoles = [] } = useQuery({
    queryKey: ['user-roles-current', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_user_roles', { _user_id: user!.id });
      if (error) throw error;
      return (data ?? []) as string[];
    },
    enabled: !!user?.id,
  });
  const podeAplicar = (userRoles as string[]).some((r) => r === 'admin' || r === 'rh');

  const pendenciasQuery = useQuery({
    queryKey: ['medidas-desconto-pendente', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('medidas_disciplinares_integracao')
        .select('id, medida_id, colaborador_id, competencia, valor, dias, status, tipo_integracao')
        .eq('empresa_id', empresaId!)
        .eq('tipo_integracao', TIPO_PENDENCIA_FOLHA)
        .eq('status', 'pendente')
        .order('competencia', { ascending: true });
      if (error) throw error;
      return (data ?? []) as PendenciaDescontoRow[];
    },
    enabled: !!empresaId,
    retry: false,
  });

  const holeritesQuery = useQuery({
    queryKey: ['holerites-mensais-competencia', empresaId, competencia],
    queryFn: async () => {
      // `!inner` é obrigatório: sem ele o filtro na relação embutida não recorta
      // as linhas raiz no PostgREST e viriam holerites de outras competências.
      const { data, error } = await supabase
        .from('holerites')
        .select('id, colaborador_id, colaborador_nome, folha:folhas_pagamento!inner(competencia, tipo)')
        .eq('folha.competencia', competencia)
        .eq('folha.tipo', 'mensal');
      if (error) throw error;
      return (data ?? []) as unknown as HoleriteDaCompetencia[];
    },
    enabled: !!empresaId,
    retry: false,
  });

  const pendencias = useMemo(
    () => consolidarPendencias(pendenciasQuery.data ?? [], holeritesQuery.data ?? [], competencia, podeAplicar),
    [pendenciasQuery.data, holeritesQuery.data, competencia, podeAplicar]
  );
  const resumo = useMemo(() => resumirPendencias(pendencias), [pendencias]);

  const aplicar = useMutation({
    mutationFn: async (vars: { holeriteId: string; colaboradorId: string }) => {
      const { data, error } = await supabase.rpc('consumir_pendencias_medida_no_holerite', {
        p_holerite_id: vars.holeriteId,
        p_colaborador_id: vars.colaboradorId,
        p_competencia: competencia,
      });
      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: (aplicados) => {
      toast.success(mensagemConsumo(aplicados));
      void qc.invalidateQueries({ queryKey: ['medidas-desconto-pendente', empresaId] });
      void qc.invalidateQueries({ queryKey: ['holerites'] });
      void qc.invalidateQueries({ queryKey: ['folha-resumo'] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao lançar o desconto disciplinar no holerite.')),
  });

  const erro = pendenciasQuery.error ?? holeritesQuery.error;
  const carregando = pendenciasQuery.isLoading || holeritesQuery.isLoading;

  if (!empresaId) return null;

  return (
    <Card className="border border-border/30 rounded-2xl" data-testid="descontos-disciplinares-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-heading flex items-center gap-2">
          <Gavel className="h-4 w-4 text-warning" />
          Descontos disciplinares pendentes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {carregando && <Spinner />}

        {!carregando && erro && (
          <p className="text-xs text-destructive" data-testid="descontos-disciplinares-erro">
            {safeErrorMessage(erro, 'Falha ao ler a fila de descontos disciplinares.')} Isto NÃO significa que não haja
            desconto pendente.
          </p>
        )}

        {!carregando && !erro && resumo.total === 0 && (
          <p className="text-xs text-muted-foreground">
            Nenhum desconto disciplinar na fila para {competencia} ou competências anteriores.
          </p>
        )}

        {!carregando && !erro && resumo.total > 0 && (
          <>
            <p className="text-xs text-muted-foreground">
              {resumo.total} pendência(s), {formatCurrency(resumo.valorTotal)} no total · {resumo.aplicaveis}{' '}
              aplicável(is) · {resumo.bloqueadas} bloqueada(s).
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Colaborador</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead>Dias</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendencias.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs">{p.colaboradorNome}</TableCell>
                    <TableCell className="text-xs">{p.competencia ?? '—'}</TableCell>
                    <TableCell className="text-xs">{p.dias || '—'}</TableCell>
                    <TableCell className="text-xs">{formatCurrency(p.valor)}</TableCell>
                    <TableCell className="text-right">
                      {p.bloqueio ? (
                        <Badge variant="outline" className="text-[10px] font-normal">
                          {p.bloqueio}
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 rounded-lg text-xs"
                          disabled={aplicar.isPending}
                          onClick={() =>
                            aplicar.mutate({ holeriteId: p.holeriteId as string, colaboradorId: p.colaboradorId })
                          }
                        >
                          {aplicar.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                          Aplicar no holerite
                        </Button>
                      )}
                    </TableCell>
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
