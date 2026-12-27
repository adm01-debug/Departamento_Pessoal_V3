import { StatusBadge } from '@/components/ui/status-badge';
import { rotulo } from '@/constants/rotulos';
import { formatCurrency } from '@/utils/format';
import { PageTitle } from '@/components/PageTitle';
import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { formatarCpfDigitacao } from '@/lib/masks';
import { Input } from '@/components/ui/input';
import { CPFInput } from '@/components/ui/cpf-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { colaboradorService } from '@/services';
import { useEmpresas } from '@/hooks';
import { useAuth } from '@/contexts';
import { usePiiMask } from '@/hooks/usePiiMask';
import { toast } from 'sonner';
import { Pencil, Plus, Scale, Trash2 } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { safeErrorMessage } from '@/utils/safeError';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const FORM_VAZIO = {
  colaborador_id: '',
  beneficiario: '',
  cpf_beneficiario: '',
  tipo: 'alimenticia',
  percentual: '',
  valor_fixo: '',
  banco: '',
  agencia: '',
  conta: '',
};

function toPayload(d: typeof FORM_VAZIO) {
  return validateTablePayload(
    'pensoes',
    {
      colaborador_id: d.colaborador_id,
      beneficiario: d.beneficiario,
      cpf_beneficiario: d.cpf_beneficiario || null,
      tipo: d.tipo,
      // Item beneficios-0156: o banco não tem CHECK em `percentual`; a tela
      // limitava nada e dava para gravar 1100%.
      percentual: d.percentual ? Math.min(Math.max(Number(d.percentual), 0), 100) : null,
      valor_fixo: d.valor_fixo ? Number(d.valor_fixo) : null,
      banco: d.banco || null,
      agencia: d.agencia || null,
      conta: d.conta || null,
    },
    'PensoesPage:pensoes'
  );
}

export default function PensoesPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();
  const idCampo9 = useId();

  const { empresaAtual } = useEmpresas();
  const pii = usePiiMask();
  // Editar/excluir só para RH/admin (mesmo critério do usePiiMask): o form de
  // edição traz CPF e dados bancários sem máscara.
  const { isAdmin, hasRole } = useAuth();
  const podeGerir = isAdmin || hasRole('rh');
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(FORM_VAZIO);

  const empresaId = empresaAtual?.id;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['pensoes', empresaId],
    queryFn: async () => {
      // O banco ao vivo não tem `pensoes.empresa_id` (drift da migration
      // 20260728172359): filtra pela empresa do colaborador via inner join.
      const { data, error } = await supabase
        .from('pensoes')
        .select('*, colaboradores!pensoes_colaborador_id_fkey!inner(id, nome_completo, empresa_id)')
        .eq('colaboradores.empresa_id', empresaId!)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },

    enabled: !!empresaId,
  });

  const { data: colaboradores } = useQuery({
    queryKey: ['colaboradores', empresaId],
    queryFn: () => colaboradorService.list(empresaId!),
    enabled: !!empresaId,
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const { error } = await supabase.from('pensoes').insert(toPayload(d));
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pensoes', empresaId] });
      setOpen(false);
      toast.success('Pensão cadastrada');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao cadastrar pensão.')),
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, d }: { id: string; d: typeof form }) => {
      // Escopo de empresa garantido pela RLS tenant_pensoes (via colaborador).
      const { data, error } = await supabase.from('pensoes').update(toPayload(d)).eq('id', id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Pensão não encontrada ou sem permissão para alterar.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pensoes', empresaId] });
      setOpen(false);
      setEditId(null);
      toast.success('Pensão atualizada');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao atualizar pensão.')),
  });

  type PensaoRow = NonNullable<typeof data>[number];
  const abrirNova = () => {
    setEditId(null);
    setForm(FORM_VAZIO);
  };
  const abrirEdicao = (r: PensaoRow) => {
    setEditId(r.id);
    setForm({
      colaborador_id: r.colaborador_id ?? '',
      beneficiario: r.beneficiario ?? '',
      cpf_beneficiario: r.cpf_beneficiario ?? '',
      tipo: r.tipo ?? 'alimenticia',
      percentual: r.percentual != null ? String(r.percentual) : '',
      valor_fixo: r.valor_fixo != null ? String(r.valor_fixo) : '',
      banco: r.banco ?? '',
      agencia: r.agencia ?? '',
      conta: r.conta ?? '',
    });
    setOpen(true);
  };

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('pensoes').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Pensão não encontrada ou sem permissão para excluir.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pensoes', empresaId] });
      toast.success('Excluída');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao excluir pensão.')),
  });

  return (
    <>
      <PageTitle title="Pensões" description="Gestão de pensões alimentícias" />
      <PageLayout
        title="Pensões"
        description="Pensões alimentícias e judiciais"
        icon={<Scale className="h-5 w-5 text-primary-foreground" />}
      >
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            {podeGerir && (
              <DialogTrigger asChild>
                <Button onClick={abrirNova}>
                  <Plus className="mr-2 h-4 w-4" />
                  Nova Pensão
                </Button>
              </DialogTrigger>
            )}
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editId ? 'Editar Pensão' : 'Nova Pensão'}</DialogTitle>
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
                      {colaboradores?.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome_completo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor={idCampo2}>Beneficiário</Label>
                  <Input
                    value={form.beneficiario}
                    onChange={(e) => setForm((p) => ({ ...p, beneficiario: e.target.value }))}
                    id={idCampo2}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo3}>CPF Beneficiário</Label>
                  <CPFInput
                    value={form.cpf_beneficiario}
                    onChange={(v) => setForm((p) => ({ ...p, cpf_beneficiario: v }))}
                    id={idCampo3}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo4}>Tipo</Label>
                  <Select value={form.tipo} onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}>
                    <SelectTrigger id={idCampo4}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alimenticia">Alimentícia</SelectItem>
                      <SelectItem value="judicial">Judicial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor={idCampo5}>Percentual (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={form.percentual}
                      onChange={(e) => setForm((p) => ({ ...p, percentual: e.target.value }))}
                      id={idCampo5}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo6}>Valor Fixo (R$)</Label>
                    <Input
                      type="number"
                      value={form.valor_fixo}
                      onChange={(e) => setForm((p) => ({ ...p, valor_fixo: e.target.value }))}
                      id={idCampo6}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor={idCampo7}>Banco</Label>
                    <Input
                      value={form.banco}
                      onChange={(e) => setForm((p) => ({ ...p, banco: e.target.value }))}
                      id={idCampo7}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo8}>Agência</Label>
                    <Input
                      value={form.agencia}
                      onChange={(e) => setForm((p) => ({ ...p, agencia: e.target.value }))}
                      id={idCampo8}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo9}>Conta</Label>
                    <Input
                      value={form.conta}
                      onChange={(e) => setForm((p) => ({ ...p, conta: e.target.value }))}
                      id={idCampo9}
                    />
                  </div>
                </div>
                <Button
                  onClick={() => (editId ? atualizar.mutate({ id: editId, d: form }) : criar.mutate(form))}
                  disabled={!form.colaborador_id || !form.beneficiario || criar.isPending || atualizar.isPending}
                  className="w-full"
                >
                  Salvar
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 flex justify-center">
                <Spinner />
              </div>
            ) : isError ? (
              <div className="p-4">
                <EstadoErroConsulta
                  variante="compacto"
                  titulo="Não foi possível carregar as pensões"
                  onTentarNovamente={() => void refetch()}
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Colaborador</TableHead>
                    <TableHead>Beneficiário</TableHead>
                    <TableHead>CPF</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>% / Valor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.colaboradores?.nome_completo || '-'}</TableCell>
                      <TableCell>{r.beneficiario}</TableCell>
                      <TableCell>
                        {r.cpf_beneficiario
                          ? pii.canViewPii
                            ? formatarCpfDigitacao(r.cpf_beneficiario)
                            : pii.cpf(r.cpf_beneficiario)
                          : '-'}
                      </TableCell>
                      <TableCell>{rotulo(r.tipo)}</TableCell>
                      <TableCell>
                        {r.percentual ? `${r.percentual}%` : r.valor_fixo ? formatCurrency(r.valor_fixo) : '-'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={r.ativo ? 'ativa' : 'inativa'} />
                      </TableCell>
                      <TableCell>
                        {podeGerir && (
                          <>
                            <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => abrirEdicao(r)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <ConfirmDialog
                              trigger={
                                <Button variant="ghost" size="icon" aria-label="Excluir">
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              }
                              titulo="Excluir esta pensão?"
                              descricao="Deixa de ser descontada nas próximas folhas. Sem volta."
                              onConfirm={() => excluir.mutateAsync(r.id)}
                              pendente={excluir.isPending}
                            />
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {!data?.length && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        Nenhuma pensão cadastrada
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </PageLayout>
    </>
  );
}
