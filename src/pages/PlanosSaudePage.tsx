import { formatCurrency } from '@/utils/format';
import { rotulo } from '@/constants/rotulos';
import { todayLocalISO } from '@/utils/dateLocal';
import { PageTitle } from '@/components/PageTitle';
import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { formatarCpfDigitacao } from '@/lib/masks';
import { Input } from '@/components/ui/input';
import { CPFInput } from '@/components/ui/cpf-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { beneficiariosPlanoService } from '@/services/tabelasComplementaresService';
import { useEmpresas } from '@/hooks';
import { usePiiMask } from '@/hooks/usePiiMask';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, Heart, Shield, Trash2, Users, Pencil } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

// ========== Beneficiários de um Plano ==========
function BeneficiariosPlanoSection({ planoId }: { planoId: string }) {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();

  const qc = useQueryClient();
  const pii = usePiiMask();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: '', cpf: '', parentesco: '', tipo: 'dependente' });

  const { data: beneficiarios = [], isLoading } = useQuery({
    queryKey: ['beneficiarios-plano', planoId],
    queryFn: () => beneficiariosPlanoService.listar(planoId),
    enabled: !!planoId,
  });

  const criar = useMutation({
    mutationFn: () =>
      beneficiariosPlanoService.criar({
        ...form,
        plano_saude_id: planoId,
        status: 'ativo',
        data_inclusao: todayLocalISO(),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['beneficiarios-plano', planoId] });
      setOpen(false);
      setForm({ nome: '', cpf: '', parentesco: '', tipo: 'dependente' });
      toast.success('Beneficiário incluído!');
    },
    onError: () => toast.error('Erro ao incluir beneficiário'),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => beneficiariosPlanoService.excluir(planoId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['beneficiarios-plano', planoId] });
      toast.success('Beneficiário excluído do plano');
    },
  });

  const ativos = beneficiarios.filter((b) => b.status !== 'excluido');

  return (
    <>
      <PageTitle title="Planos de Saúde" description="Gestão de planos de saúde" />
      <div className="border rounded-lg p-3 bg-muted/20 space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium flex items-center gap-1">
            <Users className="h-3 w-3" /> Beneficiários ({ativos.length})
          </p>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="h-3 w-3 mr-1" /> Beneficiário
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Incluir Beneficiário</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label htmlFor={idCampo1}>Nome</Label>
                  <Input
                    value={form.nome}
                    onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                    id={idCampo1}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo2}>CPF</Label>
                  <CPFInput value={form.cpf} onChange={(v) => setForm((p) => ({ ...p, cpf: v }))} id={idCampo2} />
                </div>
                <div>
                  <Label htmlFor={idCampo3}>Parentesco</Label>
                  <Input
                    value={form.parentesco}
                    onChange={(e) => setForm((p) => ({ ...p, parentesco: e.target.value }))}
                    placeholder="E: Cônjuge, Filho(a)"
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
                      <SelectItem value="titular">Titular</SelectItem>
                      <SelectItem value="dependente">Dependente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <MutationButton
                  mutation={criar}
                  onClick={() => criar.mutate()}
                  disabled={!form.nome}
                  pendingLabel="Incluindo…"
                >
                  Incluir
                </MutationButton>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        {isLoading ? (
          <Spinner size="sm" />
        ) : ativos.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum beneficiário</p>
        ) : (
          <div className="space-y-1">
            {ativos.map((b) => (
              <div key={b.id} className="flex items-center gap-2 text-sm p-1.5 rounded bg-background">
                <span className="flex-1">
                  {b.nome} {b.cpf ? `(${pii.canViewPii ? formatarCpfDigitacao(b.cpf) : pii.cpf(b.cpf)})` : ''}
                </span>
                <Badge variant="outline" className="text-xs">
                  {b.tipo || b.parentesco || '—'}
                </Badge>
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="icon" aria-label="Excluir" className="w-6">
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  }
                  titulo="Remover este beneficiário do plano?"
                  descricao="Sai do plano de saúde e do desconto em folha. Sem volta."
                  textoConfirmar="Remover"
                  onConfirm={() => excluir.mutateAsync(b.id)}
                  pendente={excluir.isPending}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function PlanosSaudePage() {
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();
  const idCampo9 = useId();
  const idCampo10 = useId();
  const idCampo11 = useId();
  const idCampo12 = useId();
  const idCampo13 = useId();
  const idCampo14 = useId();
  const idCampo15 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [openPlano, setOpenPlano] = useState(false);
  const [openSeguro, setOpenSeguro] = useState(false);
  const [expandedPlano, setExpandedPlano] = useState<string | null>(null);
  const [editingPlanoId, setEditingPlanoId] = useState<string | null>(null);
  const [formPlano, setFormPlano] = useState({
    operadora: '',
    tipo: 'saude',
    valor_mensal: '',
    coparticipacao: '',
    ans_registro: '',
    numero_carteirinha: '',
  });
  const [formSeguro, setFormSeguro] = useState({
    seguradora: '',
    valor_mensal: '',
    capital_segurado: '',
    apolice_numero: '',
    data_vencimento_apolice: '',
  });

  const {
    data: planos = [],
    isLoading: l1,
    isError: erroPlanos,
    refetch: recarregarPlanos,
  } = useQuery({
    queryKey: ['planos-saude', empresaAtual?.id],
    queryFn: async () => {
      let q = supabase.from('planos_saude').select('*').order('operadora');
      if (empresaAtual?.id) q = q.eq('empresa_id', empresaAtual.id);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const {
    data: seguros = [],
    isLoading: l2,
    isError: erroSeguros,
    refetch: recarregarSeguros,
  } = useQuery({
    queryKey: ['seguros-vida', empresaAtual?.id],
    queryFn: async () => {
      let q = supabase.from('seguros_vida').select('*').order('seguradora');
      if (empresaAtual?.id) q = q.eq('empresa_id', empresaAtual.id);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criarPlano = useMutation({
    mutationFn: async (d: typeof formPlano) => {
      const { data, error } = await supabase
        .from('planos_saude')
        .insert(
          validateTablePayload(
            'planos_saude',
            {
              operadora: d.operadora || null,
              tipo_plano: d.tipo || null,
              ans_registro: d.ans_registro || null,
              numero_carteirinha: d.numero_carteirinha || null,
              empresa_id: empresaAtual?.id,
              valor_mensal: d.valor_mensal ? Number(d.valor_mensal) : null,
              percentual_colaborador: d.coparticipacao ? Number(d.coparticipacao) : null,
            },
            'PlanosSaudePage:planos_saude'
          )
        )
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['planos-saude'] });
      setOpenPlano(false);
      setFormPlano(novoPlanoForm());
      toast.success('Plano cadastrado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar plano de saúde.')),
  });

  const atualizarPlano = useMutation({
    mutationFn: async ({ id, d }: { id: string; d: typeof formPlano }) => {
      const { error } = await supabase
        .from('planos_saude')
        .update(
          validateTablePayload(
            'planos_saude',
            {
              operadora: d.operadora || null,
              tipo_plano: d.tipo || null,
              ans_registro: d.ans_registro || null,
              numero_carteirinha: d.numero_carteirinha || null,
              valor_mensal: d.valor_mensal ? Number(d.valor_mensal) : null,
              percentual_colaborador: d.coparticipacao ? Number(d.coparticipacao) : null,
            },
            'PlanosSaudePage:planos_saude:update'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['planos-saude'] });
      setOpenPlano(false);
      setEditingPlanoId(null);
      setFormPlano(novoPlanoForm());
      toast.success('Plano atualizado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar plano de saúde.')),
  });

  const excluirPlano = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('planos_saude').delete().eq('id', id).eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['planos-saude'] });
      toast.success('Plano excluído');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir plano de saúde.')),
  });

  const novoPlanoForm = () => ({
    operadora: '',
    tipo: 'saude',
    valor_mensal: '',
    coparticipacao: '',
    ans_registro: '',
    numero_carteirinha: '',
  });

  const abrirEdicaoPlano = (p: (typeof planos)[number]) => {
    setEditingPlanoId(p.id);
    setFormPlano({
      operadora: p.operadora ?? '',
      tipo: p.tipo_plano ?? 'saude',
      valor_mensal: p.valor_mensal != null ? String(p.valor_mensal) : '',
      coparticipacao: p.percentual_colaborador != null ? String(p.percentual_colaborador) : '',
      ans_registro: p.ans_registro ?? '',
      numero_carteirinha: p.numero_carteirinha ?? '',
    });
    setOpenPlano(true);
  };

  const criarSeguro = useMutation({
    mutationFn: async (d: typeof formSeguro) => {
      const { data, error } = await supabase
        .from('seguros_vida')
        .insert(
          validateTablePayload(
            'seguros_vida',
            {
              seguradora: d.seguradora || null,
              numero_apolice: d.apolice_numero || null,
              data_vencimento_apolice: d.data_vencimento_apolice || null,
              empresa_id: empresaAtual?.id,
              premio_mensal: d.valor_mensal ? Number(d.valor_mensal) : null,
              capital_segurado: d.capital_segurado ? Number(d.capital_segurado) : null,
            },
            'PlanosSaudePage:seguros_vida'
          )
        )
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seguros-vida'] });
      setOpenSeguro(false);
      toast.success('Seguro cadastrado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar plano de saúde.')),
  });

  const isLoading = l1 || l2;
  if (isLoading)
    return (
      <PageLayout title="Planos e Seguros">
        <Spinner />
      </PageLayout>
    );

  if (erroPlanos || erroSeguros)
    return (
      <EstadoErroConsulta
        titulo="Não foi possível carregar os planos de saúde"
        onTentarNovamente={() => {
          void recarregarPlanos();
          void recarregarSeguros();
        }}
      />
    );

  return (
    <PageLayout title="Planos de Saúde e Seguros" description="Gerencie planos de saúde e seguros de vida">
      <Tabs defaultValue="planos">
        <TabsList>
          <TabsTrigger value="planos">
            <Heart className="h-4 w-4 mr-1" />
            Planos de Saúde ({planos.length})
          </TabsTrigger>
          <TabsTrigger value="seguros">
            <Shield className="h-4 w-4 mr-1" />
            Seguros de Vida ({seguros.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="planos">
          <Card>
            <CardContent className="pt-6">
              <div className="flex justify-between mb-4">
                <h3 className="text-lg font-semibold">Planos</h3>
                <Dialog
                  open={openPlano}
                  onOpenChange={(o) => {
                    setOpenPlano(o);
                    // Aberto pelo botão "Novo Plano" (a edição abre via setOpenPlano direto): sempre formulário limpo.
                    if (o || editingPlanoId) {
                      setEditingPlanoId(null);
                      setFormPlano(novoPlanoForm());
                    }
                  }}
                >
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-1" />
                      Novo Plano
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingPlanoId ? 'Editar Plano' : 'Cadastrar Plano'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor={idCampo5}>Operadora *</Label>
                          <Input
                            value={formPlano.operadora}
                            onChange={(e) => setFormPlano((p) => ({ ...p, operadora: e.target.value }))}
                            id={idCampo5}
                          />
                        </div>
                        <div>
                          <Label htmlFor={idCampo6}>Nº Carteirinha</Label>
                          <Input
                            value={formPlano.numero_carteirinha}
                            onChange={(e) => setFormPlano((p) => ({ ...p, numero_carteirinha: e.target.value }))}
                            id={idCampo6}
                          />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor={idCampo7}>Registro ANS</Label>
                        <Input
                          value={formPlano.ans_registro}
                          onChange={(e) => setFormPlano((p) => ({ ...p, ans_registro: e.target.value }))}
                          id={idCampo7}
                        />
                      </div>
                      <div>
                        <Label htmlFor={idCampo8}>Tipo</Label>
                        <Select value={formPlano.tipo} onValueChange={(v) => setFormPlano((p) => ({ ...p, tipo: v }))}>
                          <SelectTrigger id={idCampo8}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="saude">Saúde</SelectItem>
                            <SelectItem value="odontologico">Odontológico</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor={idCampo9}>Valor Mensal</Label>
                          <Input
                            type="number"
                            value={formPlano.valor_mensal}
                            onChange={(e) => setFormPlano((p) => ({ ...p, valor_mensal: e.target.value }))}
                            id={idCampo9}
                          />
                        </div>
                        <div>
                          <Label htmlFor={idCampo10}>Coparticipação %</Label>
                          <Input
                            type="number"
                            value={formPlano.coparticipacao}
                            onChange={(e) => setFormPlano((p) => ({ ...p, coparticipacao: e.target.value }))}
                            id={idCampo10}
                          />
                        </div>
                      </div>
                      <Button
                        className="w-full"
                        onClick={() =>
                          editingPlanoId
                            ? atualizarPlano.mutate({ id: editingPlanoId, d: formPlano })
                            : criarPlano.mutate(formPlano)
                        }
                        disabled={!formPlano.operadora || criarPlano.isPending || atualizarPlano.isPending}
                      >
                        Salvar
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Operadora</TableHead>
                    <TableHead>Carteirinha</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Beneficiários</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {planos.map((p) => (
                    <>
                      <TableRow
                        key={p.id}
                        className="cursor-pointer hover:bg-accent/30"
                        onClick={() => setExpandedPlano(expandedPlano === p.id ? null : p.id)}
                      >
                        <TableCell className="font-medium">{p.operadora || '—'}</TableCell>
                        <TableCell>{p.numero_carteirinha || '—'}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{rotulo(p.tipo_plano)}</Badge>
                        </TableCell>
                        <TableCell>{formatCurrency(p.valor_mensal)}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedPlano(expandedPlano === p.id ? null : p.id);
                            }}
                          >
                            <Users className="h-4 w-4 mr-1" /> {expandedPlano === p.id ? 'Ocultar' : 'Ver'}
                          </Button>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Editar plano"
                            title="Editar"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrirEdicaoPlano(p);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <ConfirmDialog
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Excluir plano"
                                title="Excluir"
                                disabled={excluirPlano.isPending}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            }
                            titulo={`Excluir o plano ${p.operadora}?`}
                            descricao="Os beneficiários vinculados a este plano também são removidos. Não há como desfazer."
                            onConfirm={() => excluirPlano.mutate(p.id)}
                            pendente={excluirPlano.isPending}
                          />
                        </TableCell>
                      </TableRow>
                      {expandedPlano === p.id && (
                        <TableRow key={`${p.id}-ben`}>
                          <TableCell colSpan={6} className="p-4">
                            <BeneficiariosPlanoSection planoId={p.id} />
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  ))}
                  {planos.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        Nenhum plano
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="seguros">
          <Card>
            <CardContent className="pt-6">
              <div className="flex justify-between mb-4">
                <h3 className="text-lg font-semibold">Seguros</h3>
                <Dialog open={openSeguro} onOpenChange={setOpenSeguro}>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="h-4 w-4 mr-1" />
                      Novo Seguro
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Cadastrar Seguro</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor={idCampo11}>Seguradora *</Label>
                          <Input
                            value={formSeguro.seguradora}
                            onChange={(e) => setFormSeguro((p) => ({ ...p, seguradora: e.target.value }))}
                            id={idCampo11}
                          />
                        </div>
                        <div>
                          <Label htmlFor={idCampo12}>Nº Apólice</Label>
                          <Input
                            value={formSeguro.apolice_numero}
                            onChange={(e) => setFormSeguro((p) => ({ ...p, apolice_numero: e.target.value }))}
                            id={idCampo12}
                          />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor={idCampo13}>Vencimento Apólice</Label>
                        <Input
                          type="date"
                          value={formSeguro.data_vencimento_apolice}
                          onChange={(e) => setFormSeguro((p) => ({ ...p, data_vencimento_apolice: e.target.value }))}
                          id={idCampo13}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor={idCampo14}>Valor Mensal</Label>
                          <Input
                            type="number"
                            value={formSeguro.valor_mensal}
                            onChange={(e) => setFormSeguro((p) => ({ ...p, valor_mensal: e.target.value }))}
                            id={idCampo14}
                          />
                        </div>
                        <div>
                          <Label htmlFor={idCampo15}>Capital Segurado</Label>
                          <Input
                            type="number"
                            value={formSeguro.capital_segurado}
                            onChange={(e) => setFormSeguro((p) => ({ ...p, capital_segurado: e.target.value }))}
                            id={idCampo15}
                          />
                        </div>
                      </div>
                      <MutationButton
                        mutation={criarSeguro}
                        className="w-full"
                        onClick={() => criarSeguro.mutate(formSeguro)}
                        disabled={!formSeguro.seguradora}
                        pendingLabel="Salvando…"
                      >
                        Salvar
                      </MutationButton>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Seguradora</TableHead>
                    <TableHead>Apólice</TableHead>
                    <TableHead>Prêmio</TableHead>
                    <TableHead>Capital</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {seguros.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.seguradora || '—'}</TableCell>
                      <TableCell>{s.numero_apolice || s.apolice_numero || '—'}</TableCell>
                      <TableCell>{formatCurrency(s.premio_mensal)}</TableCell>
                      <TableCell>{formatCurrency(s.capital_segurado)}</TableCell>
                    </TableRow>
                  ))}
                  {seguros.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        Nenhum seguro
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </PageLayout>
  );
}
