import { useMemo, useState } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Lock,
  Pencil,
  ServerCog,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { safeErrorMessage } from '@/utils/safeError';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useEnvironments, type AmbienteComRpo } from '@/hooks/useEnvironments';
import {
  fasesLiberadas,
  passoObrigatorio,
  passosObrigatoriosPendentes,
  useBackupRunbook,
  useEditarPassoRunbook,
  useEnsaioDr,
  type PassoRunbook,
} from '@/hooks/useBackupRunbook';

/** Minutos → texto curto em PT-BR ("sem objetivo", "45min", "4h"). */
function formatarMinutos(minutos: number | null): string {
  if (minutos === null || minutos <= 0) return 'não definido';
  if (minutos < 60) return `${minutos}min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto === 0 ? `${horas}h` : `${horas}h ${resto}min`;
}

function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? iso : data.toLocaleString('pt-BR');
}

function CartaoAmbiente({
  ambiente,
  selecionado,
  ensaioAtivo,
  onSelecionar,
}: {
  ambiente: AmbienteComRpo;
  selecionado: boolean;
  ensaioAtivo: boolean;
  onSelecionar: () => void;
}) {
  return (
    <Card
      className={cn(
        'rounded-2xl border border-border/40',
        ambiente.rpo.estourou && 'border-destructive/60 bg-destructive/5',
        selecionado && 'ring-2 ring-primary'
      )}
      data-testid={`ambiente-${ambiente.env_name}`}
    >
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center gap-2 font-display text-base">
          {ambiente.env_name}
          {ambiente.is_production && <Badge variant="destructive">Produção</Badge>}
          <Badge variant={ambiente.ci_allowed ? 'success' : 'outline'}>
            {ambiente.ci_allowed ? 'CI pode alterar' : 'CI bloqueado'}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-muted-foreground">
          <span className="flex items-center gap-1">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" /> RTO {formatarMinutos(ambiente.rto_minutes)}
          </span>
          <span>RPO {formatarMinutos(ambiente.rpo_minutes)}</span>
          {ambiente.supabase_ref && <span className="font-mono text-xs">{ambiente.supabase_ref}</span>}
        </p>

        {ambiente.description && <p className="font-body text-muted-foreground">{ambiente.description}</p>}
        {ambiente.notes && <p className="font-body text-xs text-muted-foreground">{ambiente.notes}</p>}

        {ambiente.rpo.estourou ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-2 text-xs font-medium text-destructive"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              RPO estourado —{' '}
              {ambiente.rpo.minutosSemBackup === null
                ? 'nenhum backup registrado'
                : `último backup há ${formatarMinutos(ambiente.rpo.minutosSemBackup)}`}
              , limite de {formatarMinutos(ambiente.rpo_minutes)}.
            </span>
          </p>
        ) : !ambiente.rpo.verificado ? (
          <p className="text-xs text-muted-foreground">RPO não verificado: não foi possível ler a última execução.</p>
        ) : ambiente.rpo.monitorado ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            RPO dentro do objetivo
            {ambiente.rpo.minutosSemBackup !== null
              ? ` (último backup há ${formatarMinutos(ambiente.rpo.minutosSemBackup)})`
              : ''}
            .
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Ambiente sem objetivo de RPO declarado.</p>
        )}

        {ensaioAtivo && (
          <Button
            type="button"
            size="sm"
            variant={selecionado ? 'default' : 'outline'}
            className="rounded-xl"
            onClick={onSelecionar}
          >
            {selecionado ? 'Ambiente do ensaio' : `Usar ${ambiente.env_name} no ensaio`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function AmbientesDrPage() {
  const { user, isAdmin } = useAuth();
  const { empresaAtual } = useEmpresas();
  const ambientesQuery = useEnvironments();
  const runbookQuery = useBackupRunbook();
  const ensaio = useEnsaioDr(empresaAtual?.id, { nome: user?.name, email: user?.email });
  const editarPasso = useEditarPassoRunbook(isAdmin);

  const [ensaioAtivo, setEnsaioAtivo] = useState(false);
  const [ambienteId, setAmbienteId] = useState<string | null>(null);
  const [passoEmConfirmacao, setPassoEmConfirmacao] = useState<{ passo: PassoRunbook; faseLiberada: boolean } | null>(
    null
  );
  const [textoConfirmacao, setTextoConfirmacao] = useState('');
  const [passoEmEdicao, setPassoEmEdicao] = useState<PassoRunbook | null>(null);
  const [edicaoTitulo, setEdicaoTitulo] = useState('');
  const [edicaoComando, setEdicaoComando] = useState('');
  const [edicaoNotas, setEdicaoNotas] = useState('');

  const { grupos } = runbookQuery;
  const { concluidos, marcacoes } = ensaio;
  const liberadas = useMemo(() => fasesLiberadas(grupos, concluidos), [grupos, concluidos]);
  const ambienteSelecionado = useMemo(
    () => ambientesQuery.ambientes.find((a) => a.id === ambienteId) ?? null,
    [ambientesQuery.ambientes, ambienteId]
  );

  const registrarPasso = async (passo: PassoRunbook, faseLiberada: boolean, confirmacao?: string) => {
    if (!ambienteSelecionado) {
      toast.error('Escolha o ambiente do ensaio antes de marcar um passo.');
      return;
    }
    try {
      await ensaio.marcarPasso.mutateAsync({
        passo,
        ambiente: ambienteSelecionado,
        confirmacaoAmbiente: confirmacao,
        ctx: { isAdmin, faseLiberada },
      });
      toast.success(`Passo ${passo.step_number} registrado como concluído no ensaio.`);
      setPassoEmConfirmacao(null);
      setTextoConfirmacao('');
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Não foi possível registrar o passo.'));
    }
  };

  const abrirEdicao = (passo: PassoRunbook) => {
    setPassoEmEdicao(passo);
    setEdicaoTitulo(passo.step_title);
    setEdicaoComando(passo.step_command ?? '');
    setEdicaoNotas(passo.step_notes ?? '');
  };

  const salvarEdicao = async () => {
    if (!passoEmEdicao) return;
    try {
      await editarPasso.mutateAsync({
        id: passoEmEdicao.id,
        step_title: edicaoTitulo,
        step_command: edicaoComando,
        step_notes: edicaoNotas,
      });
      toast.success('Passo do runbook atualizado.');
      setPassoEmEdicao(null);
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Não foi possível salvar o passo.'));
    }
  };

  const confirmacaoProducaoBloqueada =
    !!passoEmConfirmacao && !!ambienteSelecionado && ambienteSelecionado.is_production && !isAdmin;
  const confirmacaoValida =
    !!ambienteSelecionado && textoConfirmacao.trim() === ambienteSelecionado.env_name && !confirmacaoProducaoBloqueada;

  const renderPasso = (passo: PassoRunbook, faseLiberada: boolean) => {
    const marcacao = marcacoes.get(passo.id);
    const obrigatorio = passoObrigatorio(passo);
    const concluido = concluidos.has(passo.id);
    const bloqueioProducao = passo.is_destructive && !!ambienteSelecionado?.is_production && !isAdmin;

    return (
      <Collapsible key={passo.id} data-testid={`passo-${passo.step_number}`}>
        <div
          className={cn(
            'rounded-xl border p-3',
            passo.is_destructive ? 'border-destructive/60 bg-destructive/5' : 'border-border/50 bg-muted/10'
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="font-mono text-xs text-muted-foreground">#{passo.step_number}</span>
              <span className="font-body text-sm font-medium">{passo.step_title}</span>
            </CollapsibleTrigger>
            <div className="flex flex-wrap items-center gap-1.5">
              {passo.is_destructive && (
                <Badge variant="destructive" className="gap-1">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" /> Passo destrutivo
                </Badge>
              )}
              <Badge variant={obrigatorio ? 'warning' : 'outline'}>{obrigatorio ? 'Obrigatório' : 'Opcional'}</Badge>
              {concluido && (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Concluído
                </Badge>
              )}
            </div>
          </div>

          <CollapsibleContent className="mt-3 space-y-3">
            {passo.is_destructive && (
              <p className="rounded-lg border border-destructive/50 bg-destructive/10 p-2 text-xs font-medium text-destructive">
                Passo destrutivo: execute fora do sistema, com janela aprovada. Esta tela apenas registra o ensaio —
                nenhum comando é executado por ela.
              </p>
            )}

            <div>
              <p className="font-body text-xs font-semibold uppercase text-muted-foreground">Comando</p>
              {passo.step_command ? (
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-2 font-mono text-xs">
                  {passo.step_command}
                </pre>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">Passo sem comando: execução manual.</p>
              )}
            </div>

            <div>
              <p className="font-body text-xs font-semibold uppercase text-muted-foreground">
                Resultado esperado e observações
              </p>
              <p className="mt-1 font-body text-xs text-muted-foreground">
                {passo.step_notes ?? 'Sem observações registradas no runbook.'}
              </p>
            </div>

            <div>
              <p className="font-body text-xs font-semibold uppercase text-muted-foreground">Dono do registro</p>
              {marcacao ? (
                <p className="mt-1 font-body text-xs text-muted-foreground">
                  {marcacao.quem ?? marcacao.userId ?? 'usuário não identificado'} marcou em{' '}
                  {formatarDataHora(marcacao.quandoEm)}
                  {marcacao.ambiente ? ` · ambiente ${marcacao.ambiente}` : ''}
                </p>
              ) : (
                <p className="mt-1 font-body text-xs text-muted-foreground">Ninguém marcou este passo ainda.</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {ensaioAtivo && !concluido && (
                <Button
                  type="button"
                  size="sm"
                  variant={passo.is_destructive ? 'destructive' : 'outline'}
                  className="rounded-xl"
                  disabled={!faseLiberada || !ambienteSelecionado || bloqueioProducao || ensaio.marcarPasso.isPending}
                  onClick={() => {
                    if (passo.is_destructive) {
                      setPassoEmConfirmacao({ passo, faseLiberada });
                      setTextoConfirmacao('');
                      return;
                    }
                    void registrarPasso(passo, faseLiberada);
                  }}
                >
                  Marcar como concluído
                </Button>
              )}
              {ensaioAtivo && bloqueioProducao && (
                <p className="text-xs font-medium text-destructive">
                  Passo destrutivo em produção: só um administrador pode marcar.
                </p>
              )}
              {ensaioAtivo && !faseLiberada && (
                <p className="text-xs text-muted-foreground">
                  Fase bloqueada: conclua os passos obrigatórios das fases anteriores para marcar este passo.
                </p>
              )}
              {isAdmin && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-xl"
                  onClick={() => abrirEdicao(passo)}
                  aria-label={`Editar passo ${passo.step_number}`}
                >
                  <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Editar
                </Button>
              )}
            </div>
          </CollapsibleContent>
        </div>
      </Collapsible>
    );
  };

  return (
    <>
      <PageTitle title="Ambientes e DR" description="Ambientes, RTO/RPO e runbook de backup e recuperação" />
      <PageLayout
        title="Ambientes e DR"
        description="RTO/RPO por ambiente e o runbook de backup e recuperação, em ordem de execução"
        icon={<ServerCog className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary-glow to-primary"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="modo-ensaio" className="font-body text-sm">
              Executar ensaio de DR
            </Label>
            <Switch
              id="modo-ensaio"
              checked={ensaioAtivo}
              onCheckedChange={(valor) => {
                setEnsaioAtivo(valor);
                if (!valor) setAmbienteId(null);
              }}
            />
          </div>
        }
      >
        <Card className="mb-6 rounded-2xl border border-border/40">
          <CardContent className="flex items-start gap-2 p-4">
            <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="font-body text-sm text-muted-foreground">
              Esta tela <strong>registra</strong> o ensaio de DR: ela guarda quem marcou cada passo e quando, na trilha
              de auditoria. Nenhum comando do runbook é executado pelo sistema.
              {ensaioAtivo && !ambienteSelecionado && ' Escolha abaixo o ambiente do ensaio para liberar as marcações.'}
            </p>
          </CardContent>
        </Card>

        <section className="mb-8">
          <h2 className="mb-3 font-display text-lg font-semibold">Ambientes</h2>
          {ambientesQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </div>
          ) : ambientesQuery.isError ? (
            <EstadoErroConsulta
              titulo="Não foi possível carregar os ambientes"
              variante="compacto"
              onTentarNovamente={ambientesQuery.refetch}
            />
          ) : ambientesQuery.ambientes.length === 0 ? (
            <EmptyState
              icon={ServerCog}
              title="Nenhum ambiente cadastrado"
              description="A tabela dp_environments não devolveu nenhum ambiente para este usuário."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {ambientesQuery.ambientes.map((ambiente) => (
                <CartaoAmbiente
                  key={ambiente.id}
                  ambiente={ambiente}
                  selecionado={ambiente.id === ambienteId}
                  ensaioAtivo={ensaioAtivo}
                  onSelecionar={() => setAmbienteId(ambiente.id)}
                />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Runbook de backup e recuperação</h2>
          {runbookQuery.isLoading ? (
            <Skeleton className="h-64 rounded-2xl" />
          ) : runbookQuery.isError ? (
            <EstadoErroConsulta
              titulo="Não foi possível carregar o runbook"
              variante="compacto"
              onTentarNovamente={runbookQuery.refetch}
            />
          ) : grupos.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Runbook vazio"
              description="A tabela dp_backup_runbook não devolveu nenhum passo para este usuário."
            />
          ) : (
            <div className="space-y-4">
              {grupos.map((grupo) => {
                const faseLiberada = liberadas.has(grupo.fase.id);
                const obrigatorios = grupo.passos.filter(passoObrigatorio);
                const pendentes = passosObrigatoriosPendentes(grupo, concluidos);
                return (
                  <Card key={grupo.fase.id} className="rounded-2xl border border-border/40">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex flex-wrap items-center gap-2 font-display text-base">
                        {!faseLiberada && <Lock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                        {grupo.fase.titulo}
                        <Badge variant={pendentes.length === 0 ? 'success' : 'outline'}>
                          {obrigatorios.length - pendentes.length}/{obrigatorios.length} obrigatórios
                        </Badge>
                      </CardTitle>
                      <p className="font-body text-xs text-muted-foreground">{grupo.fase.descricao}</p>
                      {!faseLiberada && (
                        <p role="status" className="font-body text-xs font-medium text-warning">
                          Fase bloqueada: conclua os passos obrigatórios das fases anteriores.
                        </p>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {grupo.passos.map((passo) => renderPasso(passo, faseLiberada))}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </PageLayout>

      <AlertDialog
        open={!!passoEmConfirmacao}
        onOpenChange={(aberto) => {
          if (!aberto) {
            setPassoEmConfirmacao(null);
            setTextoConfirmacao('');
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar passo destrutivo do ensaio</AlertDialogTitle>
            <AlertDialogDescription>
              {passoEmConfirmacao
                ? `Passo ${passoEmConfirmacao.passo.step_number} — ${passoEmConfirmacao.passo.step_title}. O sistema não executa este comando: a marcação apenas registra, na trilha de auditoria, que você o conduziu fora da aplicação.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {confirmacaoProducaoBloqueada ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              Ambiente de produção: apenas administradores podem marcar passos destrutivos.
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="confirmacao-ambiente" className="font-body text-sm">
                Digite o nome do ambiente ({ambienteSelecionado?.env_name ?? '—'}) para confirmar
              </Label>
              <Input
                id="confirmacao-ambiente"
                value={textoConfirmacao}
                onChange={(e) => setTextoConfirmacao(e.target.value)}
                autoComplete="off"
                placeholder={ambienteSelecionado?.env_name ?? ''}
              />
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={!confirmacaoValida || ensaio.marcarPasso.isPending}
              onClick={() => {
                if (!passoEmConfirmacao) return;
                void registrarPasso(passoEmConfirmacao.passo, passoEmConfirmacao.faseLiberada, textoConfirmacao);
              }}
            >
              Registrar passo destrutivo
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!passoEmEdicao}
        onOpenChange={(aberto) => {
          if (!aberto) setPassoEmEdicao(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar passo do runbook</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="edicao-titulo">Título</Label>
              <Input id="edicao-titulo" value={edicaoTitulo} onChange={(e) => setEdicaoTitulo(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="edicao-comando">Comando</Label>
              <Textarea
                id="edicao-comando"
                rows={3}
                value={edicaoComando}
                onChange={(e) => setEdicaoComando(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="edicao-notas">Resultado esperado e observações</Label>
              <Textarea
                id="edicao-notas"
                rows={3}
                value={edicaoNotas}
                onChange={(e) => setEdicaoNotas(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPassoEmEdicao(null)}>
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => void salvarEdicao()}
                disabled={editarPasso.isPending || edicaoTitulo.trim() === ''}
              >
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
