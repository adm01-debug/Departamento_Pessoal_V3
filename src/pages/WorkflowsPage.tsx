import { PageTitle } from '@/components/PageTitle';
import { rotulo } from '@/constants/rotulos';
import { useState, useId } from 'react';
import { useNow } from '@/hooks/useNow';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { workflowService } from '@/services/workflowService';
import { WorkflowDesigner } from '@/components/workflows/WorkflowDesigner';
import { ordenarNosPorConexoes } from '@/components/workflows/ordenarEtapas';
import { lerLogExecucao } from '@/components/workflows/logExecucao';
import { useEmpresas } from '@/hooks';
import { formatDateTime } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';
import { toast } from 'sonner';
import {
  Plus,
  GitBranch,
  Play,
  CheckCircle,
  XCircle,
  Clock,
  Trash2,
  Workflow,
  AlertTriangle,
  Timer,
  History,
  Zap,
  ArrowRight,
  Eye,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { LooseRow } from '@/types/db';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
const statusConfig: Record<string, { color: string; icon: LucideIcon; label: string }> = {
  pendente: { color: 'bg-warning/15 text-warning border-0', icon: Clock, label: 'Pendente' },
  em_andamento: { color: 'bg-info/15 text-info border-0', icon: Play, label: 'Em Andamento' },
  concluida: { color: 'bg-success/15 text-success border-0', icon: CheckCircle, label: 'Aprovado' },
  rejeitada: { color: 'bg-destructive/15 text-destructive border-0', icon: XCircle, label: 'Rejeitado' },
  cancelado: { color: 'bg-muted-foreground/15 text-muted-foreground border-0', icon: XCircle, label: 'Cancelado' },
};

const tipoIcons: Record<string, string> = {
  ferias: '🏖️',
  afastamento: '🏥',
  despesa: '💰',
  documento: '📄',
  admissao: '👋',
  desligamento: '📦',
  ajuste_ponto: '⏰',
  custom: '⚙️',
};

const ETAPAS_PADRAO = [
  { nivel: 1, nome: 'Gestor Direto', descricao: 'Primeira aprovação pelo gestor imediato', sla_horas: 24 },
  { nivel: 2, nome: 'RH / DP', descricao: 'Validação pelo Departamento Pessoal', sla_horas: 48 },
  { nivel: 3, nome: 'Diretoria / Financeiro', descricao: 'Aprovação final pela diretoria', sla_horas: 72 },
];

export default function WorkflowsPage() {
  const [aba, setAba] = useAbaNaUrl('definicoes', ['definicoes', 'execucoes', 'pipeline', 'designer']);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const now = useNow();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedExec, setSelectedExec] = useState<LooseRow<'workflows_execucoes'> | null>(null);
  const [showLog, setShowLog] = useState(false);
  /** Execução escolhida para rejeitar: o diálogo só abre com clique explícito. */
  const [rejeitarAlvo, setRejeitarAlvo] = useState<LooseRow<'workflows_execucoes'> | null>(null);
  const logEventos = lerLogExecucao(selectedExec?.log_execucao);
  const [form, setForm] = useState({ nome: '', descricao: '', tipo: 'ferias', etapas: ETAPAS_PADRAO.slice(0, 2) });
  const [numEtapas, setNumEtapas] = useState(2);

  const {
    data: definicoes = [],
    isLoading: loadDef,
    isError: erroDef,
    refetch: recarregarDef,
  } = useQuery({
    queryKey: ['workflows_def', empresaAtual?.id],
    queryFn: () => workflowService.listarDefinicoes(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const { data: execucoes = [], isLoading: loadExec } = useQuery({
    queryKey: ['workflows_exec', empresaAtual?.id],
    queryFn: () => workflowService.listarExecucoes(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async () => {
      const { etapas, ...definicao } = form;
      const def = await workflowService.criarDefinicao({ ...definicao, empresa_id: empresaAtual?.id });
      const definicaoId = (def as { id?: string } | null)?.id;
      if (!definicaoId) throw new Error('Definição criada sem id');
      for (const [i, etapa] of etapas.entries()) {
        await workflowService.criarEtapa({
          workflow_id: definicaoId,
          nome: etapa.nome,
          ordem: i + 1,
          aprovador_tipo: i === 0 ? 'gestor' : 'rh',
          config: { sla_horas: etapa.sla_horas },
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows_def'] });
      setOpen(false);
      toast.success('Workflow criado!');
    },
    onError: () => toast.error('Erro ao criar workflow'),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => workflowService.excluirDefinicao(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows_def'] });
      toast.success('Workflow excluído');
    },
  });

  const aprovar = useMutation({
    mutationFn: (id: string) =>
      workflowService.atualizarExecucao(
        id,
        { status: 'concluida', concluida_em: new Date().toISOString() },
        empresaAtual!.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows_exec'] });
      toast.success('Workflow aprovado!');
    },
    onError: () => toast.error('Erro ao aprovar'),
  });

  const rejeitar = useMutation({
    mutationFn: (id: string) =>
      workflowService.atualizarExecucao(
        id,
        { status: 'rejeitada', concluida_em: new Date().toISOString() },
        empresaAtual!.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows_exec'] });
      toast.success('Workflow rejeitado');
    },
    onError: () => toast.error('Erro ao rejeitar'),
  });

  const stats = {
    total: definicoes.length,
    andamento: execucoes.filter((e) => e.status === 'em_andamento').length,
    aprovados: execucoes.filter((e) => e.status === 'concluida').length,
    pendentes: execucoes.filter((e) => e.status === 'pendente').length,
    rejeitados: execucoes.filter((e) => e.status === 'rejeitada').length,
  };

  const slaAtrasados = execucoes.filter((e) => {
    if (e.status !== 'pendente' && e.status !== 'em_andamento') return false;
    const created = new Date(e.created_at);
    const diffHours = (now - created.getTime()) / (1000 * 60 * 60);
    return diffHours > 48;
  }).length;

  return (
    <>
      <PageTitle title="Workflows" description="Automação de processos" />
      <PageLayout
        title="Workflows"
        description="Cadeia de aprovações com SLA e notificações"
        icon={<Workflow className="h-5 w-5 text-primary-foreground" />}
        gradient="from-info to-primary"
      >
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[
            { label: 'Workflows', value: stats.total, icon: GitBranch, gradient: 'from-primary to-primary-glow' },
            { label: 'Em Andamento', value: stats.andamento, icon: Play, gradient: 'from-info to-info/70' },
            { label: 'Aprovados', value: stats.aprovados, icon: CheckCircle, gradient: 'from-success to-success/70' },
            { label: 'Pendentes', value: stats.pendentes, icon: Clock, gradient: 'from-warning to-warning/70' },
            {
              label: 'SLA Atrasado',
              value: slaAtrasados,
              icon: AlertTriangle,
              gradient: 'from-destructive to-destructive/70',
            },
          ].map(({ label, value, icon: Icon, gradient }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="rounded-2xl">
                <CardContent className="p-3 flex items-center gap-3">
                  <div className={cn('p-2 rounded-xl bg-gradient-to-br', gradient)}>
                    <Icon className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-lg font-bold font-display">{value}</p>
                    <p className="text-[10px] text-muted-foreground font-body">{label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs value={aba} onValueChange={setAba}>
          {' '}
          <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="rounded-xl">
              <TabsTrigger value="definicoes" className="rounded-lg font-body">
                Workflows
              </TabsTrigger>
              <TabsTrigger value="execucoes" className="font-body">
                Execuções
              </TabsTrigger>
              <TabsTrigger value="pipeline" className="font-body">
                Pipeline
              </TabsTrigger>
              <TabsTrigger value="designer" className="font-body">
                <GitBranch className="h-3 w-3 mr-1" />
                Designer
              </TabsTrigger>
            </TabsList>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="w-full rounded-xl bg-gradient-to-r from-primary to-primary-glow font-body sm:w-auto">
                  <Plus className="mr-2 h-4 w-4" />
                  Novo Workflow
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Novo Workflow de Aprovação</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label className="font-body" htmlFor={`nome-label-${uid}`}>
                      Nome
                    </Label>
                    <Input
                      value={form.nome}
                      onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                      placeholder="Ex: Aprovação de Férias"
                      className="rounded-xl"
                      id={`nome-label-${uid}`}
                    />
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`tipo-label-${uid}`}>
                      Tipo
                    </Label>
                    <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}>
                      <SelectTrigger className="rounded-xl" id={`tipo-label-${uid}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[
                          'ferias',
                          'afastamento',
                          'ajuste_ponto',
                          'despesa',
                          'documento',
                          'admissao',
                          'desligamento',
                          'custom',
                        ].map((t) => (
                          <SelectItem key={t} value={t}>
                            {tipoIcons[t]} {t.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`n-de-etapas-de-aprova-o-label-${uid}`}>
                      Nº de Etapas de Aprovação
                    </Label>
                    <Select
                      value={String(numEtapas)}
                      onValueChange={(v) => {
                        const n = Number(v);
                        setNumEtapas(n);
                        setForm((p) => ({ ...p, etapas: ETAPAS_PADRAO.slice(0, n) }));
                      }}
                    >
                      <SelectTrigger className="rounded-xl" id={`n-de-etapas-de-aprova-o-label-${uid}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 etapa</SelectItem>
                        <SelectItem value="2">2 etapas</SelectItem>
                        <SelectItem value="3">3 etapas</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Approval chain visualization */}
                  <div className="bg-muted/30 rounded-xl p-3">
                    <Label
                      className="font-body text-xs text-muted-foreground mb-2 block"
                      htmlFor={`cadeia-de-aprova-o-label-${uid}`}
                    >
                      Cadeia de Aprovação
                    </Label>
                    <div className="flex items-center gap-2 flex-wrap" id={`cadeia-de-aprova-o-label-${uid}`}>
                      {form.etapas.map((etapa, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div className="bg-background rounded-lg p-2 border border-border text-center min-w-[100px]">
                            <p className="text-xs font-display font-semibold">{etapa.nome}</p>
                            <p className="text-[10px] text-muted-foreground font-body flex items-center justify-center gap-1">
                              <Timer className="h-3 w-3" />
                              {etapa.sla_horas}h SLA
                            </p>
                          </div>
                          {i < form.etapas.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      ))}
                      <div className="bg-success/10 rounded-lg p-2 border border-success/30 text-center min-w-[80px]">
                        <CheckCircle className="h-4 w-4 text-success mx-auto" />
                        <p className="text-[10px] text-success font-body">Aprovado</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label className="font-body" htmlFor={`descri-o-label-${uid}`}>
                      Descrição
                    </Label>
                    <Textarea
                      value={form.descricao}
                      onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                      className="rounded-xl"
                      id={`descri-o-label-${uid}`}
                    />
                  </div>
                  <Button
                    className="w-full rounded-xl font-body"
                    onClick={() => criar.mutate()}
                    disabled={!form.nome || criar.isPending}
                  >
                    {criar.isPending ? 'Criando...' : 'Criar Workflow'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <TabsContent value="definicoes">
            {loadDef ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : erroDef ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar os workflows"
                onTentarNovamente={() => void recarregarDef()}
              />
            ) : definicoes.length === 0 ? (
              <Card className="rounded-2xl">
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Workflow className="mx-auto h-12 w-12 mb-4 opacity-30" />
                  <p className="font-body">Nenhum workflow configurado</p>
                  <p className="text-xs font-body mt-1">Crie workflows para automatizar aprovações</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {definicoes.map((w, i: number) => (
                  <motion.div
                    key={w.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Card className="rounded-2xl hover:shadow-elevated transition-all overflow-hidden">
                      <div className="h-[2px] bg-gradient-to-r from-info to-primary" />
                      <CardHeader className="pb-2">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{tipoIcons[w.tipo] || '⚙️'}</span>
                            <CardTitle className="text-heading font-display">{w.nome}</CardTitle>
                          </div>
                          <Badge
                            className={
                              w.ativo
                                ? 'bg-success/15 text-success border-0'
                                : 'bg-muted-foreground/15 text-muted-foreground border-0'
                            }
                          >
                            {w.ativo ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {w.descricao && <p className="text-xs text-muted-foreground mb-3 font-body">{w.descricao}</p>}
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-[10px] font-body">
                            {rotulo(w.tipo)}
                          </Badge>
                          <ConfirmDialog
                            trigger={
                              <Button size="sm" variant="ghost" className="text-destructive  text-xs rounded-lg">
                                <Trash2 className="h-3 w-3 mr-1" />
                                Excluir
                              </Button>
                            }
                            titulo={`Excluir o workflow ${w.nome}?`}
                            descricao="Novas movimentações deixam de seguir este fluxo. O RH pode restaurar em Registros excluídos."
                            onConfirm={() => excluir.mutateAsync(w.id)}
                            pendente={excluir.isPending}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="execucoes">
            {loadExec ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : (
              <Card className="rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="font-display">Workflow</TableHead>
                      <TableHead className="font-display">Tipo</TableHead>
                      <TableHead className="font-display">Status</TableHead>
                      <TableHead className="font-display">Progresso</TableHead>
                      <TableHead className="font-display">Data</TableHead>
                      <TableHead className="font-display">SLA</TableHead>
                      <TableHead className="font-display">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {execucoes.length === 0 ? (
                      <TableEmpty
                        colSpan={7}
                        titulo="Nenhuma execução registrada"
                        descricao="As execuções aparecem aqui quando um workflow rodar."
                      />
                    ) : (
                      execucoes.map((e) => {
                        const config = statusConfig[e.status] || statusConfig.pendente;
                        const StatusIcon = config.icon;
                        const horasDecorridas = Math.round((now - new Date(e.created_at).getTime()) / (1000 * 60 * 60));
                        const slaExcedido =
                          (e.status === 'pendente' || e.status === 'em_andamento') && horasDecorridas > 48;
                        const canAct = e.status === 'pendente' || e.status === 'em_andamento';

                        return (
                          <TableRow
                            key={e.id}
                            className="hover:bg-accent/30 transition-colors cursor-pointer"
                            onClick={() => {
                              setSelectedExec({ ...e } as LooseRow<'workflows_execucoes'>);
                              setShowLog(true);
                            }}
                          >
                            <TableCell className="font-body font-medium">{e.workflow?.nome || '—'}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-body text-xs">
                                {tipoIcons[e.entidade_tipo] || '📋'} {e.entidade_tipo}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={cn('font-body', config.color)}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {config.label}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="w-24">
                                <Progress
                                  value={
                                    e.status === 'concluida'
                                      ? 100
                                      : e.status === 'em_andamento'
                                        ? 50
                                        : e.status === 'rejeitada'
                                          ? 100
                                          : 0
                                  }
                                  className="h-1.5 rounded-full"
                                />
                              </div>
                            </TableCell>
                            <TableCell className="text-xs font-body">
                              {new Date(e.created_at).toLocaleDateString('pt-BR')}
                            </TableCell>
                            <TableCell>
                              {slaExcedido ? (
                                <Badge className="bg-destructive/15 text-destructive border-0 text-[10px]">
                                  <AlertTriangle className="h-3 w-3 mr-1" />
                                  {horasDecorridas}h
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground font-body">{horasDecorridas}h</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  title="Ver detalhes"
                                  aria-label={`Ver detalhes da execução de ${e.workflow?.nome || 'workflow'}`}
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    setSelectedExec({ ...e } as LooseRow<'workflows_execucoes'>);
                                    setShowLog(true);
                                  }}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {canAct && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-xs rounded-lg text-success border-success/30 hover:bg-success/10"
                                      onClick={(e_ev) => {
                                        e_ev.stopPropagation();
                                        aprovar.mutate(e.id);
                                      }}
                                      disabled={aprovar.isPending && aprovar.variables === e.id}
                                    >
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      Aprovar
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-xs rounded-lg text-destructive border-destructive/30 hover:bg-destructive/10"
                                      onClick={(e_ev) => {
                                        e_ev.stopPropagation();
                                        setRejeitarAlvo(e as LooseRow<'workflows_execucoes'>);
                                      }}
                                      disabled={rejeitar.isPending && rejeitar.variables === e.id}
                                    >
                                      <XCircle className="h-3 w-3 mr-1" />
                                      Rejeitar
                                    </Button>
                                  </>
                                )}
                              </div>{' '}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>
          <TabsContent value="pipeline">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                { status: 'pendente', title: 'Pendentes', color: 'from-warning to-warning/70' },
                { status: 'em_andamento', title: 'Em Andamento', color: 'from-info to-info/70' },
                { status: 'concluida', title: 'Aprovados', color: 'from-success to-success/70' },
                { status: 'rejeitada', title: 'Rejeitados', color: 'from-destructive to-destructive/70' },
              ].map(({ status, title, color }) => {
                const items = execucoes.filter((e) => e.status === status);
                return (
                  <div key={status}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className={cn('h-2 w-2 rounded-full bg-gradient-to-r', color)} />
                      <h3 className="text-sm font-display font-semibold">{title}</h3>
                      <Badge variant="outline" className="text-[10px]">
                        {items.length}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      {items.length === 0 ? (
                        <Card className="border-dashed rounded-xl">
                          <CardContent className="p-4 text-center text-xs text-muted-foreground font-body">
                            Vazio
                          </CardContent>
                        </Card>
                      ) : (
                        items.map((e) => (
                          <motion.div key={e.id} layout>
                            <Card className="rounded-xl hover:shadow-elevated transition-all">
                              <CardContent className="p-3">
                                <p className="text-xs font-body font-medium">{e.workflow?.nome || 'Workflow'}</p>
                                <div className="flex items-center justify-between mt-1">
                                  <Badge variant="outline" className="text-[10px] font-body">
                                    {e.entidade_tipo}
                                  </Badge>
                                  <span className="text-[10px] text-muted-foreground font-body">
                                    {new Date(e.created_at).toLocaleDateString('pt-BR')}
                                  </span>
                                </div>
                              </CardContent>
                            </Card>
                          </motion.div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>
          <TabsContent value="designer">
            <WorkflowDesigner
              onSave={(nodes, connections) => {
                const tipoMap: Record<string, string> = {
                  ferias: 'ferias',
                  afastamento: 'afastamento',
                  despesa: 'despesa',
                  documento: 'documento',
                  admissao: 'admissao',
                  desligamento: 'desligamento',
                };
                const tipo = tipoMap[form.tipo] ?? 'custom';
                let ordenados: typeof nodes;
                try {
                  ordenados = ordenarNosPorConexoes(nodes, connections);
                } catch (e: unknown) {
                  toast.error(safeErrorMessage(e, 'Fluxo inválido'));
                  return;
                }
                const etapas = ordenados
                  .filter((n) => n.type === 'aprovador')
                  .map((n, i) => ({
                    nome: n.label,
                    ordem: i + 1,
                    aprovador_tipo: (n.config.papel as string) ?? 'gestor',
                    config: { sla_horas: (n.config.sla_horas as number) ?? 48 },
                  }));
                if (etapas.length === 0) {
                  toast.error('Adicione pelo menos um nó de aprovação entre Início e Fim.');
                  return;
                }
                workflowService
                  .criarDefinicao({
                    empresa_id: empresaAtual?.id,
                    nome: nodes.find((n) => n.type === 'start')?.label ?? 'Workflow sem nome',
                    tipo,
                    descricao: `Workflow com ${nodes.length} nós e ${connections.length} conexões`,
                    // Inativa até todas as etapas gravarem: uma definição ativa sem
                    // etapas executaria aprovações incompletas.
                    ativo: false,
                  })
                  .then(async (definicao) => {
                    const definicaoId = (definicao as { id?: string } | null)?.id;
                    if (!definicaoId) throw new Error('Definição salva sem id');
                    for (const etapa of etapas) {
                      await workflowService.criarEtapa({ ...etapa, workflow_id: definicaoId });
                    }
                    if (empresaAtual?.id) {
                      await workflowService.atualizarDefinicao(definicaoId, { ativo: true }, empresaAtual.id);
                    }
                    qc.invalidateQueries({ queryKey: ['workflows_def'] });
                    toast.success('Workflow salvo!');
                  })
                  .catch(() => {
                    toast.error('Erro ao salvar workflow — definição mantida inativa');
                  });
              }}
            />
          </TabsContent>
        </Tabs>

        {/* Audit Log Modal */}
        <Dialog open={showLog} onOpenChange={setShowLog}>
          <DialogContent className="max-w-2xl rounded-2xl overflow-hidden p-0 gap-0 border-border">
            <div className="bg-muted/30 p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-display font-bold flex items-center gap-2">
                    <History className="h-5 w-5 text-primary" /> Rastro de Automação
                  </h3>
                  <p className="text-xs text-muted-foreground font-body">ID: {selectedExec?.id}</p>
                </div>
                <Badge className={cn('font-body', statusConfig[selectedExec?.status || 'pendente'].color)}>
                  {statusConfig[selectedExec?.status || 'pendente'].label}
                </Badge>
              </div>
            </div>

            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto bg-card">
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Zap className="h-3 w-3 text-warning fill-warning" /> Linha do Tempo de Execução
                </h4>

                <div className="space-y-4 relative before:absolute before:inset-0 before:left-2.5 before:w-0.5 before:bg-muted before:z-0">
                  {logEventos.length === 0 ? (
                    <p className="relative pl-8 z-10 text-xs text-muted-foreground font-body">
                      Nenhum evento registrado para esta execução.
                    </p>
                  ) : (
                    logEventos.map((ev, i) => (
                      <div key={`${ev.event}-${ev.timestamp ?? ''}-${i}`} className="relative pl-8 z-10">
                        <div className="absolute left-0 top-1 p-1 rounded-full bg-primary text-white shadow-xs ring-4 ring-background">
                          <Play className="h-3 w-3" />
                        </div>
                        <div className="bg-muted/10 p-3 rounded-xl border border-border">
                          <p className="text-xs font-bold font-display">{ev.titulo}</p>
                          {ev.message && (
                            <p className="text-[10px] text-muted-foreground font-body mt-1">{ev.message}</p>
                          )}
                          <span className="text-[9px] text-muted-foreground font-mono mt-2 block">
                            {formatDateTime(ev.timestamp ?? '')}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="p-6 bg-muted/30 border-t border-border">
              <Button variant="outline" className="rounded-xl font-body" onClick={() => setShowLog(false)}>
                Fechar Rastro
              </Button>
              {selectedExec?.status === 'pendente' && (
                <MutationButton
                  mutation={aprovar}
                  className="rounded-xl font-body"
                  onClick={() => {
                    aprovar.mutate(selectedExec.id!);
                    setShowLog(false);
                  }}
                  pendingLabel="Enviando…"
                >
                  Forçar Aprovação
                </MutationButton>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          trigger={<span className="hidden" aria-hidden="true" />}
          titulo={rejeitarAlvo ? `Rejeitar ${nomeDoProcesso(rejeitarAlvo)}?` : 'Rejeitar este processo?'}
          descricao="A execução muda de situação assim que você confirmar."
          textoConfirmar="Rejeitar processo"
          textoCancelar="Voltar"
          pendente={!!rejeitarAlvo && rejeitar.isPending}
          abertoExterno={!!rejeitarAlvo}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setRejeitarAlvo(null);
          }}
          onConfirm={async () => {
            if (!rejeitarAlvo?.id) return;
            try {
              await rejeitar.mutateAsync(rejeitarAlvo.id);
            } finally {
              setRejeitarAlvo(null);
            }
          }}
        />
      </PageLayout>
    </>
  );
}

/** Nome do processo da execução — `workflow` vem como objeto livre do banco. */
function nomeDoProcesso(execucao: LooseRow<'workflows_execucoes'>) {
  const nome = (execucao.workflow as { nome?: string | null } | null | undefined)?.nome;
  return nome?.trim() || 'este processo';
}
