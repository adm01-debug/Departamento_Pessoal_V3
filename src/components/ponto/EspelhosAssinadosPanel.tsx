import { useId, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Fingerprint, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { AssinarEspelhoDialog } from '@/components/ponto/AssinarEspelhoDialog';
import { safeErrorMessage } from '@/utils/safeError';
import {
  competenciaBr,
  listarColaboradoresAtivos,
  listarEspelhosAssinados,
  listarRevogacoes,
  revogarEspelho,
  situacaoDoEspelho,
  verificarEspelho,
  MOTIVO_REVOGACAO_MIN,
  type EspelhoAssinado,
  type VerificacaoEspelho,
} from '@/services/ponto/espelhosAssinadosService';

const VARIANTE_SITUACAO = {
  assinado: 'success',
  revogado: 'destructive',
  pendente: 'secondary',
} as const;

const ROTULO_SITUACAO = {
  assinado: 'Assinado',
  revogado: 'Revogado',
  pendente: 'Sem hash',
} as const;

function dataHoraBr(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString('pt-BR') : '—';
}

interface Props {
  empresaId: string;
}

/**
 * ESPELHOS DE PONTO ASSINADOS DIGITALMENTE.
 *
 * O banco tinha o fluxo inteiro e a interface não tinha nada: a RPC
 * `assinar_espelho_ponto` grava o hash SHA-256 do espelho da competência,
 * `verificar_espelho_ponto` recalcula o hash e aponta se as batidas mudaram
 * depois da assinatura, e `revogar_espelho_ponto` registra quem revogou e por
 * quê em `ponto_espelhos_revogacoes`. O diálogo de assinatura existia mas era
 * código morto (`src/pages/PontoPage.tsx` importava e nunca renderizava), a RPC
 * de revogação não tinha nenhum chamador, e `ponto_espelhos_assinados` estava
 * com 0 linhas em produção — nenhum espelho jamais foi assinado.
 */
export function EspelhosAssinadosPanel({ empresaId }: Props) {
  const idEspelho = useId();
  const queryClient = useQueryClient();
  const [colaboradorId, setColaboradorId] = useState('');
  const [verificacoes, setVerificacoes] = useState<Record<string, VerificacaoEspelho>>({});
  const [verificando, setVerificando] = useState<string | null>(null);
  const [revogando, setRevogando] = useState<EspelhoAssinado | null>(null);
  const [motivo, setMotivo] = useState('');
  const [salvandoRevogacao, setSalvandoRevogacao] = useState(false);

  const espelhos = useQuery({
    queryKey: ['ponto-espelhos-assinados', empresaId],
    queryFn: () => listarEspelhosAssinados(empresaId),
  });
  const colaboradores = useQuery({
    queryKey: ['ponto-espelhos-colaboradores', empresaId],
    queryFn: () => listarColaboradoresAtivos(empresaId),
  });

  const ids = useMemo(() => (espelhos.data ?? []).map((e) => e.id), [espelhos.data]);
  const revogacoes = useQuery({
    queryKey: ['ponto-espelhos-revogacoes', ids],
    enabled: ids.length > 0,
    queryFn: () => listarRevogacoes(ids),
  });

  const motivoPorEspelho = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of revogacoes.data ?? []) if (!m.has(r.espelho_id)) m.set(r.espelho_id, r.motivo);
    return m;
  }, [revogacoes.data]);

  const nomePorColaborador = useMemo(
    () => new Map((colaboradores.data ?? []).map((c) => [c.id, c.nome_completo])),
    [colaboradores.data]
  );
  const nomeColaborador = (id: string | null) => (id ? (nomePorColaborador.get(id) ?? `${id.slice(0, 8)}…`) : '—');

  const recarregar = () => {
    void espelhos.refetch();
    void revogacoes.refetch();
  };

  const verificar = async (espelhoId: string) => {
    setVerificando(espelhoId);
    try {
      const v = await verificarEspelho(espelhoId);
      setVerificacoes((prev) => ({ ...prev, [espelhoId]: v }));
      if (v.integro) toast.success('Integridade confirmada: as batidas não mudaram desde a assinatura.');
      else
        toast.error(
          `Divergência: batidas na assinatura ${v.total_batidas_original ?? '?'}, agora ${v.total_batidas_atual ?? '?'}.`
        );
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Não foi possível verificar o espelho.'));
    } finally {
      setVerificando(null);
    }
  };

  const confirmarRevogacao = async () => {
    if (!revogando) return;
    setSalvandoRevogacao(true);
    try {
      await revogarEspelho(revogando.id, motivo);
      toast.success('Assinatura revogada.');
      setRevogando(null);
      setMotivo('');
      await queryClient.invalidateQueries({ queryKey: ['ponto-espelhos-assinados', empresaId] });
      await queryClient.invalidateQueries({ queryKey: ['ponto-espelhos-revogacoes', ids] });
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Não foi possível revogar a assinatura.'));
    } finally {
      setSalvandoRevogacao(false);
    }
  };

  const colaboradorSelecionado = (colaboradores.data ?? []).find((c) => c.id === colaboradorId);

  return (
    <Card className="rounded-2xl border">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 font-display">
            <ShieldCheck className="h-4 w-4 text-primary" /> Espelhos assinados digitalmente
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Hash SHA-256 do espelho da competência. Qualquer batida alterada depois da assinatura aparece na
            verificação.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor={idEspelho} className="text-xs">
              Assinar espelho de
            </Label>
            <Select value={colaboradorId} onValueChange={setColaboradorId}>
              <SelectTrigger id={idEspelho} className="min-w-[14rem]" aria-label="Colaborador">
                <SelectValue placeholder="Escolha o colaborador" />
              </SelectTrigger>
              <SelectContent>
                {(colaboradores.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome_completo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {colaboradorSelecionado ? (
            <AssinarEspelhoDialog
              colaboradorId={colaboradorSelecionado.id}
              colaboradorNome={colaboradorSelecionado.nome_completo}
            />
          ) : null}
          <Button variant="outline" size="sm" onClick={recarregar} disabled={espelhos.isFetching}>
            {espelhos.isFetching ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
            <span className="ml-2">Atualizar</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {espelhos.isError ? (
          <EstadoErroConsulta
            variante="compacto"
            titulo="Não foi possível carregar os espelhos assinados"
            onTentarNovamente={() => void espelhos.refetch()}
            data-testid="erro-espelhos-assinados"
          />
        ) : (
          <Table data-testid="tabela-espelhos-assinados">
            <TableHeader>
              <TableRow>
                <TableHead>Colaborador</TableHead>
                <TableHead>Competência</TableHead>
                <TableHead className="text-right">Batidas</TableHead>
                <TableHead>Assinado em</TableHead>
                <TableHead>Hash</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Integridade</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {espelhos.isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                    Carregando…
                  </TableCell>
                </TableRow>
              ) : (espelhos.data ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum espelho assinado nesta empresa. Escolha um colaborador acima para assinar o primeiro.
                  </TableCell>
                </TableRow>
              ) : (
                (espelhos.data ?? []).map((e) => {
                  const situacao = situacaoDoEspelho(e);
                  const v = verificacoes[e.id];
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="max-w-[14rem] truncate" title={e.colaborador_id ?? ''}>
                        {nomeColaborador(e.colaborador_id)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{competenciaBr(e.competencia)}</TableCell>
                      <TableCell className="text-right">{e.total_batidas ?? 0}</TableCell>
                      <TableCell className="whitespace-nowrap">{dataHoraBr(e.assinado_em)}</TableCell>
                      <TableCell>
                        {e.hash_sha256 ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs" title={e.hash_sha256}>
                            <Fingerprint className="h-3 w-3 text-muted-foreground" />
                            {e.hash_sha256.slice(0, 12)}…
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={VARIANTE_SITUACAO[situacao]}>{ROTULO_SITUACAO[situacao]}</Badge>
                        {situacao === 'revogado' && motivoPorEspelho.get(e.id) ? (
                          <p
                            className="mt-1 max-w-[12rem] truncate text-xs text-muted-foreground"
                            title={motivoPorEspelho.get(e.id)}
                          >
                            {motivoPorEspelho.get(e.id)}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {v ? (
                          <span
                            className={`inline-flex items-center gap-1 text-xs ${v.integro ? 'text-success' : 'text-[hsl(var(--destructive-vivid))]'}`}
                            data-testid={`integridade-${e.id}`}
                          >
                            {v.integro ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            )}
                            {v.integro
                              ? 'Hash confere'
                              : `${v.total_batidas_original ?? '?'} → ${v.total_batidas_atual ?? '?'} batidas`}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">não verificado</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void verificar(e.id)}
                            disabled={verificando === e.id}
                            data-testid={`verificar-${e.id}`}
                          >
                            {verificando === e.id ? <Spinner className="h-4 w-4" /> : 'Verificar'}
                          </Button>
                          {situacao !== 'revogado' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setRevogando(e);
                                setMotivo('');
                              }}
                              data-testid={`revogar-${e.id}`}
                            >
                              <Ban className="h-4 w-4" />
                              <span className="ml-1">Revogar</span>
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={!!revogando} onOpenChange={(aberto) => !aberto && setRevogando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revogar assinatura do espelho</DialogTitle>
            <DialogDescription>
              A assinatura de {nomeColaborador(revogando?.colaborador_id ?? null)} em{' '}
              {competenciaBr(revogando?.competencia ?? null)} deixa de valer. A revogação fica registrada com seu
              usuário e o motivo — não há como desfazer.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-revogacao">Motivo (mínimo {MOTIVO_REVOGACAO_MIN} caracteres)</Label>
            <Textarea
              id="motivo-revogacao"
              value={motivo}
              onChange={(ev) => setMotivo(ev.target.value)}
              placeholder="Ex.: batidas corrigidas após acordo com o colaborador"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRevogando(null)} disabled={salvandoRevogacao}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmarRevogacao()}
              disabled={salvandoRevogacao || motivo.trim().length < MOTIVO_REVOGACAO_MIN}
              data-testid="confirmar-revogacao"
            >
              {salvandoRevogacao ? <Spinner className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
              <span className="ml-2">Revogar assinatura</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
