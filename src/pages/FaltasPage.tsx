import { PageTitle } from '@/components/PageTitle';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { faltasService } from '@/services';
import { formatDate } from '@/utils/format';
import type { Insertable } from '@/integrations/supabase/database.types';
import type { FaltaComColaborador } from '@/services/faltasService';
import { colaboradorService } from '@/services';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, UserX, Trash2, Check, X, FileText, Stethoscope } from 'lucide-react';
import { motion } from 'framer-motion';
import { dataLocal } from '@/utils/dateLocal';
import { formatDate } from '@/utils/format';

const tipoLabels: Record<string, string> = {
  justificada: 'Justificada',
  injustificada: 'Injustificada',
  abonada: 'Abonada',
  parcial: 'Parcial',
  atestado_medico: 'Atestado Médico',
  licenca_maternidade: 'Lic. Maternidade',
  licenca_paternidade: 'Lic. Paternidade',
  licenca_casamento: 'Lic. Casamento',
  licenca_obito: 'Lic. Óbito',
  acidente_trabalho: 'Acidente Trabalho',
  doacao_sangue: 'Doação Sangue',
  servico_militar: 'Serviço Militar',
  comparecimento_juizo: 'Comp. Juízo',
  alistamento_eleitoral: 'Alistamento Eleitoral',
  vestibular: 'Vestibular',
  consulta_prenatal: 'Consulta Pré-natal',
  acompanhamento_filho: 'Acomp. Filho Médico',
};

// Item ponto-jorn-0317: a tela usava 'registrada', 'aprovada' e 'descontada',
// que não existem no CHECK de `faltas` (pendente, justificada, abonada,
// injustificada, em_analise, rejeitada). O filtro ficava vazio e "Aprovar"
// gravava status recusado pelo banco.
const STATUS_PENDENTE = 'pendente';
const statusLabels: Record<string, string> = {
  pendente: 'Registrada',
  em_analise: 'Em análise',
  justificada: 'Justificada',
  abonada: 'Abonada',
  injustificada: 'Injustificada',
  rejeitada: 'Rejeitada',
};

const statusVariant: Record<string, 'secondary' | 'default' | 'destructive' | 'outline'> = {
  pendente: 'outline',
  em_analise: 'secondary',
  justificada: 'secondary',
  abonada: 'secondary',
  injustificada: 'destructive',
  rejeitada: 'destructive',
};

const initialForm = {
  colaborador_id: '',
  data: '',
  data_fim: '',
  tipo: 'injustificada',
  motivo: '',
  horas_falta: '',
  cid: '',
  medico_nome: '',
  medico_crm: '',
  documento_anexo: '',
};

export default function FaltasPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();
  const idCampo9 = useId();
  const idCampo10 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [statusFilter, setStatusFilter] = useAbaNaUrl('todos', ['todos', 'justificada', 'injustificada']);
  /** Falta escolhida para rejeitar: o diálogo só abre com clique explícito. */
  const [rejeitarAlvo, setRejeitarAlvo] = useState<FaltaComColaborador | null>(null);
  const {
    data: faltas = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<FaltaComColaborador[]>({
    queryKey: ['faltas', empresaAtual?.id],
    queryFn: () => faltasService.listar(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: (d: typeof initialForm) => {
      const payload: Insertable<'faltas'> = {
        ...d,
        empresa_id: empresaAtual?.id,
        horas_falta: d.horas_falta ? `${d.horas_falta} hours` : null,
        status: STATUS_PENDENTE,
        data_fim: d.data_fim || null,
        cid: d.cid || null,
        medico_nome: d.medico_nome || null,
        medico_crm: d.medico_crm || null,
        documento_anexo: d.documento_anexo || null,
      };
      if (d.data_fim && d.data) {
        const start = dataLocal(d.data);
        const end = dataLocal(d.data_fim);
        payload.dias_total = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1);
      }
      return faltasService.criar(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faltas'] });
      setOpen(false);
      setForm(initialForm);
      toast.success('Falta registrada!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao registrar falta.')),
  });

  const aprovar = useMutation({
    mutationFn: (id: string) =>
      // CLT: aprovar uma falta é aceitá-la como justificada (não desconta).
      faltasService.atualizar(id, { status: 'justificada', aprovado_em: new Date().toISOString() }, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faltas'] });
      toast.success('Falta aprovada!');
    },
  });

  const rejeitar = useMutation({
    mutationFn: (id: string) => faltasService.atualizar(id, { status: 'rejeitada' }, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faltas'] });
      toast.success('Falta rejeitada!');
    },
  });

  const marcarDesconto = useMutation({
    mutationFn: (id: string) =>
      // O desconto mora em `desconto_aplicado`; não há status equivalente no CHECK.
      faltasService.atualizar(id, { desconto_aplicado: true }, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faltas'] });
      toast.success('Desconto aplicado!');
    },
  });

  const excluir = useMutation({
    mutationFn: (id: string) => faltasService.excluir(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faltas'] });
      toast.success('Falta excluída!');
    },
  });

  if (isLoading)
    return (
      <PageLayout title="Faltas">
        <Spinner />
      </PageLayout>
    );

  if (isError)
    return (
      <PageLayout title="Faltas">
        <Spinner />
      </PageLayout>
    );

  const filtered = statusFilter === 'todos' ? faltas : faltas.filter((f) => f.status === statusFilter);

  const stats = {
    total: faltas.length,
    justificadas: faltas.filter((f) => f.tipo === 'justificada' || f.tipo === 'atestado_medico').length,
    injustificadas: faltas.filter((f) => f.tipo === 'injustificada').length,
    pendentes: faltas.filter((f) => !f.status || f.status === STATUS_PENDENTE).length,
    descontadas: faltas.filter((f) => f.desconto_aplicado).length,
  };

  const needsMedicalInfo = [
    'atestado_medico',
    'acidente_trabalho',
    'consulta_prenatal',
    'acompanhamento_filho',
  ].includes(form.tipo);

  return (
    <>
      <PageTitle title="Faltas" description="Controle de faltas e ausências" />
      <PageLayout
        title="Faltas"
        description="Controle completo de ausências com workflow de aprovação"
        icon={<UserX className="h-5 w-5 text-destructive-foreground" />}
        gradient="from-destructive to-destructive/70"
      >
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="border shadow-elevated rounded-2xl">
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-display font-bold">{stats.total}</p>
                <p className="text-sm text-muted-foreground font-body">Total</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <Card className="border shadow-elevated rounded-2xl">
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-display font-bold text-success">{stats.justificadas}</p>
                <p className="text-sm text-muted-foreground font-body">Justificadas</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card className="border shadow-elevated rounded-2xl">
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-display font-bold text-destructive">{stats.injustificadas}</p>
                <p className="text-sm text-muted-foreground font-body">Injustificadas</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <Card className="border shadow-elevated rounded-2xl">
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-display font-bold text-warning">{stats.pendentes}</p>
                <p className="text-sm text-muted-foreground font-body">Pendentes</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card className="border shadow-elevated rounded-2xl">
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-display font-bold text-info">{stats.descontadas}</p>
                <p className="text-sm text-muted-foreground font-body">Descontadas</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <Card className="border border-border shadow-elevated rounded-2xl overflow-hidden">
          <div className="h-[2px] bg-gradient-to-r from-destructive to-destructive/70" />
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row justify-between gap-3 mb-4">
              <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center">
                <h3 className="text-lg font-display font-semibold">Faltas Registradas</h3>
                <Tabs value={statusFilter} onValueChange={setStatusFilter} className="max-w-full">
                  <TabsList>
                    <TabsTrigger value="todos" className="text-xs px-2">
                      Todos
                    </TabsTrigger>
                    <TabsTrigger value={STATUS_PENDENTE} className="text-xs px-2">
                      Pendentes
                    </TabsTrigger>
                    <TabsTrigger value="justificada" className="text-xs px-2">
                      Aprovadas
                    </TabsTrigger>
                    <TabsTrigger value="injustificada" className="text-xs px-2">
                      Injustificadas
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="rounded-xl">
                    <Plus className="h-4 w-4 mr-1" />
                    Registrar Falta
                  </Button>
                </DialogTrigger>
                <DialogContent size="md" className="max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Registrar Falta</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor={idCampo1}>Colaborador *</Label>
                      <Select
                        value={form.colaborador_id}
                        onValueChange={(v) => setForm((p) => ({ ...p, colaborador_id: v }))}
                      >
                        <SelectTrigger id={idCampo1}>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          {colaboradores.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nome_completo}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={idCampo2}>Data Início *</Label>
                        <Input
                          type="date"
                          value={form.data}
                          onChange={(e) => setForm((p) => ({ ...p, data: e.target.value }))}
                          id={idCampo2}
                        />
                      </div>
                      <div>
                        <Label htmlFor={idCampo3}>Data Fim</Label>
                        <Input
                          type="date"
                          value={form.data_fim}
                          onChange={(e) => setForm((p) => ({ ...p, data_fim: e.target.value }))}
                          id={idCampo3}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor={idCampo4}>Tipo *</Label>
                      <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}>
                        <SelectTrigger id={idCampo4}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(tipoLabels).map(([k, v]) => (
                            <SelectItem key={k} value={k}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor={idCampo5}>Horas Falta (parcial)</Label>
                      <Input
                        type="number"
                        value={form.horas_falta}
                        onChange={(e) => setForm((p) => ({ ...p, horas_falta: e.target.value }))}
                        placeholder="Ex: 4"
                        id={idCampo5}
                      />
                    </div>

                    {needsMedicalInfo && (
                      <div className="space-y-3 p-3 rounded-xl bg-muted/50 border border-border">
                        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                          <Stethoscope className="h-4 w-4" /> Dados Médicos
                        </div>
                        <div>
                          <Label htmlFor={idCampo6}>CID</Label>
                          <Input
                            value={form.cid}
                            onChange={(e) => setForm((p) => ({ ...p, cid: e.target.value }))}
                            placeholder="Ex: J06.9"
                            id={idCampo6}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor={idCampo7}>Médico</Label>
                            <Input
                              value={form.medico_nome}
                              onChange={(e) => setForm((p) => ({ ...p, medico_nome: e.target.value }))}
                              id={idCampo7}
                            />
                          </div>
                          <div>
                            <Label htmlFor={idCampo8}>CRM</Label>
                            <Input
                              value={form.medico_crm}
                              onChange={(e) => setForm((p) => ({ ...p, medico_crm: e.target.value }))}
                              id={idCampo8}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <Label htmlFor={idCampo9}>URL Documento/Atestado</Label>
                      <Input
                        value={form.documento_anexo}
                        onChange={(e) => setForm((p) => ({ ...p, documento_anexo: e.target.value }))}
                        placeholder="https://..."
                        id={idCampo9}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo10}>Motivo</Label>
                      <Textarea
                        value={form.motivo}
                        onChange={(e) => setForm((p) => ({ ...p, motivo: e.target.value }))}
                        id={idCampo10}
                      />
                    </div>
                    <MutationButton
                      mutation={criar}
                      className="w-full rounded-xl"
                      onClick={() => criar.mutate(form)}
                      disabled={!form.colaborador_id || !form.data}
                      pendingLabel="Salvando…"
                    >
                      Salvar
                    </MutationButton>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <Table cabecalhoFixo>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-display font-semibold">Colaborador</TableHead>
                  <TableHead className="font-display font-semibold">Período</TableHead>
                  <TableHead className="font-display font-semibold text-right">Dias</TableHead>
                  <TableHead className="font-display font-semibold">Tipo</TableHead>
                  <TableHead className="font-display font-semibold">Status</TableHead>
                  <TableHead className="font-display font-semibold">CID</TableHead>
                  <TableHead className="font-display font-semibold">Motivo</TableHead>
                  <TableHead className="font-display font-semibold w-[140px] text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((f) => (
                  <TableRow key={f.id} className="hover:bg-accent/30 transition-colors">
                    <TableCell
                      className="font-body font-medium max-w-[160px] truncate"
                      title={f.colaborador?.nome_completo}
                    >
                      {f.colaborador?.nome_completo || '—'}
                    </TableCell>
                    <TableCell className="font-body text-sm whitespace-nowrap tabular-nums">
                      {formatDate(f.data)}
                      {f.data_fim && f.data_fim !== f.data ? ` a ${formatDate(f.data_fim)}` : ''}
                    </TableCell>
                    <TableCell className="font-body text-right tabular-nums">{f.dias_total || 1}</TableCell>
                    <TableCell>
                      <Badge variant={f.tipo === 'injustificada' ? 'destructive' : 'secondary'} className="text-xs">
                        {tipoLabels[f.tipo] || f.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={(f.status && statusVariant[f.status]) || 'outline'} className="text-xs">
                        {(f.status && statusLabels[f.status]) || f.status || 'Registrada'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-body text-sm whitespace-nowrap">{f.cid || '—'}</TableCell>
                    <TableCell className="max-w-[120px] truncate font-body text-sm" title={f.motivo || undefined}>
                      {f.motivo || '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {(!f.status || f.status === STATUS_PENDENTE) && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Aprovar"
                              className="w-7 rounded-lg hover:bg-success/10 text-success"
                              onClick={() => aprovar.mutate(f.id)}
                              disabled={aprovar.isPending && aprovar.variables === f.id}
                              title="Aprovar"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Rejeitar"
                              className="w-7 rounded-lg hover:bg-destructive/10 text-destructive"
                              onClick={() => setRejeitarAlvo(f)}
                              disabled={rejeitar.isPending && rejeitar.variables === f.id}
                              title="Rejeitar"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {f.tipo === 'injustificada' && !f.desconto_aplicado && f.status !== 'rejeitada' && (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Aplicar desconto"
                            className="w-7 rounded-lg hover:bg-warning/10 text-warning"
                            onClick={() => marcarDesconto.mutate(f.id)}
                            disabled={marcarDesconto.isPending && marcarDesconto.variables === f.id}
                            title="Aplicar desconto"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <ConfirmDialog
                          trigger={
                            <Button size="icon" variant="ghost" aria-label="Excluir" className="w-7 rounded-lg">
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          }
                          titulo="Excluir esta falta?"
                          descricao="Sai do desconto e do espelho de ponto. Sem volta."
                          onConfirm={() => excluir.mutateAsync(f.id)}
                          pendente={excluir.isPending}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableEmpty
                    colSpan={8}
                    titulo="Nenhuma falta registrada"
                    filtrado={statusFilter !== 'todos'}
                    onLimpar={() => setStatusFilter('todos')}
                  />
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </PageLayout>

      <ConfirmDialog
        trigger={<span className="hidden" aria-hidden="true" />}
        titulo={
          rejeitarAlvo
            ? `Rejeitar a falta de ${rejeitarAlvo.colaborador?.nome_completo?.trim() || 'colaborador sem nome'} em ${formatDate(rejeitarAlvo.data)}?`
            : 'Rejeitar esta falta?'
        }
        descricao="A falta muda de situação e deixa de entrar no desconto assim que você confirmar."
        textoConfirmar="Rejeitar falta"
        textoCancelar="Voltar"
        pendente={!!rejeitarAlvo && rejeitar.isPending}
        abertoExterno={!!rejeitarAlvo}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setRejeitarAlvo(null);
        }}
        onConfirm={async () => {
          if (!rejeitarAlvo) return;
          try {
            await rejeitar.mutateAsync(rejeitarAlvo.id);
          } finally {
            setRejeitarAlvo(null);
          }
        }}
      />
    </>
  );
}
