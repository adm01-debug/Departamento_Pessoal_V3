import { StatusBadge } from '@/components/ui/status-badge';
import { rotulo } from '@/constants/rotulos';
import { PageTitle } from '@/components/PageTitle';
import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { despesaService, type DespesaStatus, type DespesaTipo } from '@/services/despesaService';
import { colaboradorService, folhaService } from '@/services';
import { EnviarParaFolhaDialog, type DespesaParaFolha } from '@/components/despesas/EnviarParaFolhaDialog';
import { useEmpresas } from '@/hooks';
import { useColaboradorVinculo } from '@/hooks/useColaboradorVinculo';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { safeHref } from '@/utils/safeUrl';
import {
  Plus,
  Receipt,
  DollarSign,
  CheckCircle,
  Clock,
  XCircle,
  Undo2,
  Trash2,
  Eye,
  DollarSign as DollarIcon,
  Send,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/utils/format';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const statusLabels: Record<DespesaStatus, string> = {
  rascunho: 'Rascunho',
  pendente: 'Pendente',
  aprovado: 'Aprovado',
  rejeitado: 'Rejeitado',
  integrado_folha: 'Na folha',
  pago: 'Pago',
  cancelado: 'Cancelado',
};

const tipoLabels: Record<DespesaTipo, string> = {
  reembolso: 'Reembolso',
  adiantamento: 'Adiantamento',
  despesa_viagem: 'Viagem',
  material: 'Material',
  alimentacao: 'Alimentação',
  transporte: 'Transporte',
  outro: 'Outro',
};

const emptyForm = {
  colaborador_id: '',
  tipo: 'reembolso' as DespesaTipo,
  categoria: 'transporte',
  descricao: '',
  valor: '',
  data_despesa: '',
};

export default function DespesasPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();

  const { empresaAtual } = useEmpresas();
  const { colaboradorId } = useColaboradorVinculo();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectMotivo, setRejectMotivo] = useState('');
  const [integrando, setIntegrando] = useState<DespesaParaFolha | null>(null);

  const {
    data: despesas = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['despesas', empresaAtual?.id],
    queryFn: () => despesaService.listar(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  // Serve ao diálogo de integração e também a mostrar, na linha, em qual folha
  // o reembolso já integrado vai ser pago.
  const { data: folhas = [], isLoading: carregandoFolhas } = useQuery({
    queryKey: ['folhas-despesas', empresaAtual?.id],
    queryFn: () => folhaService.list(undefined, empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  const competenciaPorFolha = new Map(folhas.map((f) => [f.id, f.competencia]));

  const criar = useMutation({
    mutationFn: async () => {
      const created = await despesaService.criar({ ...form, valor: Number(form.valor), empresa_id: empresaAtual!.id });
      if (file && created?.id && empresaAtual?.id) {
        await despesaService.uploadComprovante(empresaAtual.id, created.id, file);
      }
      return created;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      setOpen(false);
      setForm(emptyForm);
      setFile(null);
      toast.success('Despesa registrada com sucesso!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar despesa.')),
  });

  const aprovar = useMutation({
    mutationFn: (id: string) => despesaService.aprovar(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Despesa aprovada');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar despesa.')),
  });

  const rejeitar = useMutation({
    mutationFn: () => despesaService.rejeitar(rejectTarget!, empresaAtual!.id, rejectMotivo),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Despesa rejeitada');
      setRejectTarget(null);
      setRejectMotivo('');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar despesa.')),
  });

  const cancelar = useMutation({
    mutationFn: (id: string) => despesaService.cancelarPropria(id),
    onSuccess: () => toast.success('Despesa cancelada'),
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao cancelar a despesa.')),
    onSettled: () => qc.invalidateQueries({ queryKey: ['despesas'] }),
  });

  const marcarPago = useMutation({
    mutationFn: (id: string) => despesaService.marcarPago(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Marcada como paga');
    },
    // Sem este tratamento um clique duplo ou outra aba exibiam "Erro ao
    // processar" — o serviço recusa quando a despesa já não está aprovada.
    onError: (e: Error) => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      toast.error(safeErrorMessage(e, 'Erro ao marcar a despesa como paga.'));
    },
  });

  const integrarFolha = useMutation({
    mutationFn: (p: { id: string; folhaId: string }) => despesaService.integrarFolha(p.id, p.folhaId, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Despesa enviada para a folha', {
        description: 'Ela sai do pendente de pagamento e fica registrada na competência escolhida.',
      });
      setIntegrando(null);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao enviar a despesa para a folha.')),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => despesaService.excluir(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Excluída');
    },
  });

  const abrirComprovante = async (path: string) => {
    const url = await despesaService.getComprovanteUrl(path);
    if (url) window.open(safeHref(url), '_blank', 'noopener');
    else toast.error('Não foi possível gerar link do comprovante');
  };

  const totalPendente = despesas
    .filter((d) => d.status === 'pendente')
    .reduce((s: number, d) => s + Number(d.valor), 0);
  const totalAprovado = despesas
    .filter((d) => ['aprovado', 'integrado_folha', 'pago'].includes(d.status ?? ''))
    .reduce((s: number, d) => s + Number(d.valor), 0);

  return (
    <>
      <PageTitle title="Despesas" description="Controle de despesas e reembolsos" />
      <PageLayout title="Despesas">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <Receipt className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{despesas.length}</p>
                <p className="text-xs text-muted-foreground">Total</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <Clock className="h-8 w-8 text-warning" />
              <div>
                <p className="text-2xl font-bold">{despesas.filter((d) => d.status === 'pendente').length}</p>
                <p className="text-xs text-muted-foreground">Pendentes</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <DollarSign className="h-8 w-8 text-destructive" />
              <div>
                <p className="text-2xl font-bold">{formatCurrency(totalPendente)}</p>
                <p className="text-xs text-muted-foreground">Valor pendente</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-success" />
              <div>
                <p className="text-2xl font-bold">{formatCurrency(totalAprovado)}</p>
                <p className="text-xs text-muted-foreground">Aprovado + folha + pago</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end mb-4">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nova Despesa
              </Button>
            </DialogTrigger>
            <DialogContent size="md">
              <DialogHeader>
                <DialogTitle>Registrar despesa</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor={idCampo1}>Colaborador</Label>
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
                    <Label htmlFor={idCampo2}>Tipo</Label>
                    <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v as DespesaTipo }))}>
                      <SelectTrigger id={idCampo2}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(tipoLabels).map(([v, l]) => (
                          <SelectItem key={v} value={v}>
                            {l}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor={idCampo3}>Categoria</Label>
                    <Select value={form.categoria} onValueChange={(v) => setForm((p) => ({ ...p, categoria: v }))}>
                      <SelectTrigger id={idCampo3}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="transporte">Transporte</SelectItem>
                        <SelectItem value="alimentacao">Alimentação</SelectItem>
                        <SelectItem value="hospedagem">Hospedagem</SelectItem>
                        <SelectItem value="material">Material</SelectItem>
                        <SelectItem value="outro">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor={idCampo4}>Descrição</Label>
                  <Textarea
                    value={form.descricao}
                    onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                    id={idCampo4}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor={idCampo5}>Valor (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={form.valor}
                      onChange={(e) => setForm((p) => ({ ...p, valor: e.target.value }))}
                      id={idCampo5}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo6}>Data</Label>
                    <Input
                      type="date"
                      value={form.data_despesa}
                      onChange={(e) => setForm((p) => ({ ...p, data_despesa: e.target.value }))}
                      id={idCampo6}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor={idCampo7}>Comprovante (opcional)</Label>
                  <Input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    id={idCampo7}
                  />
                  {file && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {file.name} ({(file.size / 1024).toFixed(0)} KB)
                    </p>
                  )}
                </div>
                <Button
                  className="w-full"
                  onClick={() => criar.mutate()}
                  disabled={
                    !form.colaborador_id || !form.valor || !form.descricao || !form.data_despesa || criar.isPending
                  }
                >
                  {criar.isPending ? 'Registrando…' : 'Registrar despesa'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <Spinner />
        ) : isError ? (
          <EstadoErroConsulta titulo="Não foi possível carregar as despesas" onTentarNovamente={() => void refetch()} />
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Colaborador</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {despesas.length === 0 ? (
                  <TableEmpty colSpan={8} titulo="Nenhuma despesa registrada" />
                ) : (
                  despesas.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium max-w-[160px] truncate" title={d.colaborador?.nome_completo}>
                        {d.colaborador?.nome_completo || '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{tipoLabels[d.tipo as DespesaTipo] || rotulo(d.tipo)}</Badge>
                      </TableCell>
                      <TableCell className="font-body text-sm">{rotulo(d.categoria)}</TableCell>{' '}
                      <TableCell className="max-w-[120px] truncate" title={d.descricao}>
                        {d.descricao}
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">{formatCurrency(Number(d.valor))}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{d.data_despesa}</TableCell>{' '}
                      <TableCell>
                        <StatusBadge
                          status={d.status ?? 'pendente'}
                          label={statusLabels[d.status as DespesaStatus] || undefined}
                        />
                        {d.status === 'integrado_folha' && d.folha_id && competenciaPorFolha.get(d.folha_id) ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {competenciaPorFolha.get(d.folha_id)}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 justify-end">
                          {d.comprovante_url && (
                            <Button
                              aria-label={`Ver comprovante de ${d.descricao}`}
                              size="icon"
                              className="h-8 w-8"
                              variant="ghost"
                              title="Ver comprovante"
                              onClick={() => d.comprovante_url && abrirComprovante(d.comprovante_url)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                          {d.status === 'pendente' && (
                            <>
                              <Button
                                aria-label={`Aprovar despesa ${d.descricao}`}
                                size="icon"
                                variant="ghost"
                                className="text-success h-8 w-8"
                                title="Aprovar"
                                onClick={() => aprovar.mutate(d.id)}
                                disabled={aprovar.isPending && aprovar.variables === d.id}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                aria-label={`Rejeitar despesa ${d.descricao}`}
                                size="icon"
                                variant="ghost"
                                className="text-destructive h-8 w-8"
                                title="Rejeitar"
                                onClick={() => setRejectTarget(d.id)}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {d.status === 'aprovado' && (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-primary h-8 w-8"
                                aria-label={`Enviar ${d.descricao} para a folha`}
                                title="Enviar para a folha"
                                onClick={() => setIntegrando(d)}
                              >
                                <Send className="h-4 w-4" />
                              </Button>
                              <Button
                                aria-label={`Marcar despesa ${d.descricao} como paga`}
                                size="icon"
                                variant="ghost"
                                className="text-primary h-8 w-8"
                                title="Marcar como pago"
                                disabled={marcarPago.isPending}
                                onClick={() => marcarPago.mutate(d.id)}
                              >
                                <DollarIcon className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {d.status === 'pendente' && !!colaboradorId && d.colaborador_id === colaboradorId && (
                            <ConfirmDialog
                              trigger={
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  aria-label={`Cancelar minha despesa ${d.descricao}`}
                                  title="Cancelar minha despesa"
                                >
                                  <Undo2 className="h-4 w-4" />
                                </Button>
                              }
                              titulo="Cancelar a sua despesa?"
                              descricao="Ela sai da fila de aprovação e fica guardada como cancelada. Para corrigir, lance outra."
                              textoConfirmar="Cancelar despesa"
                              textoCancelar="Voltar"
                              onConfirm={async () => {
                                await cancelar.mutateAsync(d.id);
                              }}
                              pendente={cancelar.isPending}
                            />
                          )}
                          <ConfirmDialog
                            trigger={
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive h-8 w-8"
                                aria-label={`Excluir despesa ${d.descricao}`}
                                title={`Excluir despesa ${d.descricao}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            }
                            titulo="Excluir esta despesa?"
                            descricao="Sai do total do período e do reembolso. Sem volta."
                            onConfirm={() => excluir.mutateAsync(d.id)}
                            pendente={excluir.isPending}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        )}

        <Dialog
          open={!!rejectTarget}
          onOpenChange={(o) => {
            if (!o) {
              setRejectTarget(null);
              setRejectMotivo('');
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rejeitar despesa</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Label htmlFor={idCampo8}>Motivo da rejeição *</Label>
              <Textarea
                rows={4}
                placeholder="Descreva o motivo (mínimo 3 caracteres)"
                value={rejectMotivo}
                onChange={(e) => setRejectMotivo(e.target.value)}
                id={idCampo8}
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectMotivo('');
                }}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                onClick={() => rejeitar.mutate()}
                disabled={rejectMotivo.trim().length < 3 || rejeitar.isPending}
              >
                {rejeitar.isPending ? 'Rejeitando…' : 'Confirmar rejeição'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <EnviarParaFolhaDialog
          key={integrando?.id ?? 'sem-despesa'}
          despesa={integrando}
          folhas={folhas}
          carregandoFolhas={carregandoFolhas}
          pendente={integrarFolha.isPending}
          onFechar={() => setIntegrando(null)}
          onConfirmar={(folhaId) => {
            if (!integrando) return;
            integrarFolha.mutate({ id: integrando.id, folhaId });
          }}
        />
      </PageLayout>
    </>
  );
}
