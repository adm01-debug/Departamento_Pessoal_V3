import { formatCurrency } from '@/utils/format';
import { lerTodasAsPaginas } from '@/lib/paginacao';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { formatarCpfDigitacao } from '@/lib/masks';
import { Input } from '@/components/ui/input';
import { CPFInput } from '@/components/ui/cpf-input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { beneficiariosSeguroService, segurosColaboradoresService } from '@/services/tabelasComplementaresService';
import { useEmpresas } from '@/hooks';
import { useAuth } from '@/contexts';
import { usePiiMask } from '@/hooks/usePiiMask';
import { toast } from 'sonner';
import { Pencil, Plus, ShieldCheck, Trash2, Users, UserPlus } from 'lucide-react';
import { validateTablePayload } from '@/schemas/validate';
import { safeErrorMessage } from '@/utils/safeError';
import { StatusBadge } from '@/components/ui/status-badge';
import { rotulo } from '@/constants/rotulos';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

// ========== Beneficiários de um Seguro ==========
function BeneficiariosSeguroSection({ seguroId }: { seguroId: string }) {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();

  const qc = useQueryClient();
  const pii = usePiiMask();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: '', cpf: '', parentesco: '', percentual: '' });

  const { data: beneficiarios = [], isLoading } = useQuery({
    queryKey: ['beneficiarios-seguro', seguroId],
    queryFn: () => beneficiariosSeguroService.listar(seguroId),
    enabled: !!seguroId,
  });

  const criar = useMutation({
    mutationFn: () =>
      beneficiariosSeguroService.criar({
        seguro_vida_id: seguroId,
        nome: form.nome,
        cpf: form.cpf || null,
        parentesco: form.parentesco || null,
        percentual: form.percentual ? Number(form.percentual) : null,
        status: 'ativo',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['beneficiarios-seguro', seguroId] });
      setOpen(false);
      setForm({ nome: '', cpf: '', parentesco: '', percentual: '' });
      toast.success('Beneficiário incluído!');
    },
    onError: () => toast.error('Erro ao incluir'),
  });

  const ativos = beneficiarios.filter((b) => b.status !== 'inativo');

  return (
    <>
      <PageTitle title="Seguros de Vida" description="Gestão de seguros de vida" />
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
                <DialogTitle>Incluir Beneficiário do Seguro</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label htmlFor={idCampo1}>Nome *</Label>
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
                    id={idCampo3}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo4}>% do Capital</Label>
                  <Input
                    type="number"
                    value={form.percentual}
                    onChange={(e) => setForm((p) => ({ ...p, percentual: e.target.value }))}
                    id={idCampo4}
                  />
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
                  {b.parentesco || '—'}
                </Badge>
                {b.percentual && <span className="text-xs text-muted-foreground">{b.percentual}%</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function SegurosVidaPage() {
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
  const idCampo16 = useId();
  const idCampo17 = useId();

  const { empresaAtual } = useEmpresas();
  const { isAdmin, hasRole } = useAuth();
  const podeGerir = isAdmin || hasRole('rh');
  const qc = useQueryClient();
  const [tab, setTab] = useState('seguros');
  /** Vínculo escolhido para desvincular: o diálogo só abre com clique explícito. */
  const [vinculoParaRemover, setVinculoParaRemover] = useState<{
    id: string;
    seguro_vida_id: string | null;
    colaborador?: { nome_completo: string | null } | null;
  } | null>(null);
  const [excluirAlvo, setExcluirAlvo] = useState<{ id: string; seguradora: string | null } | null>(null);
  const [expandedSeguro, setExpandedSeguro] = useState<string | null>(null);

  // === Seguros ===
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const formVazio = {
    seguradora: '',
    numero_apolice: '',
    capital_segurado: '',
    premio_mensal: '',
    data_inicio: '',
    data_fim: '',
  };
  const [form, setForm] = useState(formVazio);

  const onOpenChangeSeguro = (v: boolean) => {
    setOpen(v);
    if (!v) {
      setEditId(null);
      setForm(formVazio);
    }
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['seguros-vida', empresaAtual?.id],
    queryFn: async () => {
      let q = supabase.from('seguros_vida').select('*').order('created_at', { ascending: false });
      if (empresaAtual?.id) q = q.eq('empresa_id', empresaAtual.id);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criar = useMutation({
    mutationFn: async (d: typeof form) => {
      const { error } = await supabase.from('seguros_vida').insert(
        validateTablePayload(
          'seguros_vida',
          {
            seguradora: d.seguradora,
            numero_apolice: d.numero_apolice || null,
            capital_segurado: d.capital_segurado ? Number(d.capital_segurado) : null,
            premio_mensal: d.premio_mensal ? Number(d.premio_mensal) : null,
            data_inicio: d.data_inicio || null,
            data_fim: d.data_fim || null,
            empresa_id: empresaAtual?.id,
          },
          'SegurosVidaPage:seguros_vida'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seguros-vida'] });
      setOpen(false);
      toast.success('Seguro cadastrado');
    },
    onError: (e: unknown) => toast.error(safeErrorMessage(e, 'Erro ao cadastrar seguro')),
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, d }: { id: string; d: typeof form }) => {
      const { data: rows, error } = await supabase
        .from('seguros_vida')
        .update(
          validateTablePayload(
            'seguros_vida',
            {
              seguradora: d.seguradora,
              numero_apolice: d.numero_apolice || null,
              capital_segurado: d.capital_segurado ? Number(d.capital_segurado) : null,
              premio_mensal: d.premio_mensal ? Number(d.premio_mensal) : null,
              data_inicio: d.data_inicio || null,
              data_fim: d.data_fim || null,
            },
            'SegurosVidaPage:seguros_vida:update'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id');
      if (error) throw error;
      if (!rows?.length) throw new Error('Apólice não encontrada ou sem permissão para editar');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seguros-vida'] });
      qc.invalidateQueries({ queryKey: ['sinistros-seguro'] });
      onOpenChangeSeguro(false);
      toast.success('Seguro atualizado');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao atualizar seguro')),
  });

  const abrirEdicao = (r: {
    id: string;
    seguradora: string | null;
    numero_apolice: string | null;
    capital_segurado: number | null;
    premio_mensal: number | null;
    data_inicio: string | null;
    data_fim: string | null;
  }) => {
    setEditId(r.id);
    setForm({
      seguradora: r.seguradora ?? '',
      numero_apolice: r.numero_apolice ?? '',
      capital_segurado: r.capital_segurado != null ? String(r.capital_segurado) : '',
      premio_mensal: r.premio_mensal != null ? String(r.premio_mensal) : '',
      data_inicio: r.data_inicio ?? '',
      data_fim: r.data_fim ?? '',
    });
    setOpen(true);
  };

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('seguros_vida').delete().eq('id', id).eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seguros-vida'] });
      qc.invalidateQueries({ queryKey: ['sinistros-seguro'] });
      qc.invalidateQueries({ queryKey: ['seguros-colaboradores'] });
      setExcluirAlvo(null);
      toast.success('Excluído');
    },
    onError: (e: unknown) => toast.error(safeErrorMessage(e, 'Erro ao excluir seguro')),
  });

  // === Sinistros ===
  const [openSin, setOpenSin] = useState(false);
  const [sinForm, setSinForm] = useState({
    seguro_vida_id: '',
    colaborador_id: '',
    tipo: '',
    data_sinistro: '',
    descricao: '',
  });

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores-seguro', empresaAtual?.id],
    queryFn: async () => {
      // Mesmo caso do convênio: seletor sem limite algum e sem filtro de
      // empresa explícito — o teto de 1000 cortava em silêncio (etapa 246).
      return lerTodasAsPaginas<{ id: string; nome_completo: string }>(
        (inicio, fim) =>
          supabase
            .from('v_colaboradores_pii_projetada')
            .select('id, nome_completo')
            .eq('status', 'ativo')
            .eq('empresa_id', empresaAtual!.id)
            .order('nome_completo')
            .range(inicio, fim),
        'colaboradores do seguro'
      );
    },
    enabled: !!empresaAtual?.id,
  });

  const { data: sinistros = [], isLoading: loadSin } = useQuery({
    queryKey: ['sinistros-seguro', empresaAtual?.id],
    queryFn: async () => {
      const { data: d, error } = await supabase
        .from('sinistros_seguro')
        .select('*, colaborador:colaboradores(nome_completo), seguro:seguros_vida(seguradora)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return d || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const criarSinistro = useMutation({
    mutationFn: async (d: typeof sinForm) => {
      const { error } = await supabase.from('sinistros_seguro').insert(
        validateTablePayload(
          'sinistros_seguro',
          {
            seguro_vida_id: d.seguro_vida_id || null,
            colaborador_id: d.colaborador_id || null,
            tipo: d.tipo || null,
            data_sinistro: d.data_sinistro || null,
            descricao: d.descricao || null,
            status: 'aberto',
          },
          'SegurosVidaPage:sinistros_seguro'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sinistros-seguro'] });
      setOpenSin(false);
      setSinForm({ seguro_vida_id: '', colaborador_id: '', tipo: '', data_sinistro: '', descricao: '' });
      toast.success('Sinistro registrado');
    },
    onError: () => toast.error('Erro ao registrar sinistro'),
  });

  // === Colaboradores Vinculados ===
  const [openVinc, setOpenVinc] = useState(false);
  const [vincForm, setVincForm] = useState({ seguro_vida_id: '', colaborador_id: '' });

  const { data: vinculados = [], isLoading: loadVinc } = useQuery({
    queryKey: ['seguros-colaboradores', empresaAtual?.id],
    queryFn: () => segurosColaboradoresService.listar(),
    enabled: !!empresaAtual?.id,
  });

  const vincular = useMutation({
    mutationFn: () =>
      segurosColaboradoresService.vincular({
        seguro_vida_id: vincForm.seguro_vida_id,
        colaborador_id: vincForm.colaborador_id,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seguros-colaboradores'] });
      setOpenVinc(false);
      setVincForm({ seguro_vida_id: '', colaborador_id: '' });
      toast.success('Colaborador vinculado!');
    },
    onError: () => toast.error('Erro ao vincular'),
  });

  const desvincular = useMutation({
    mutationFn: ({ id, seguroVidaId }: { id: string; seguroVidaId: string }) =>
      segurosColaboradoresService.desvincular(seguroVidaId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seguros-colaboradores'] });
      toast.success('Desvinculado');
    },
  });

  const fmt = (v: number | null) => (v ? formatCurrency(v) : '-');

  /** Seguradora e apólice no lugar do id interno do registro. */
  const nomeDoSeguro = (id: string | null): string => {
    if (!id) return '—';
    const s = data?.find((d) => d.id === id);
    if (!s) return '—';
    return `${s.seguradora} · ${s.numero_apolice ? `nº ${s.numero_apolice}` : 'sem número'}`;
  };

  return (
    <PageLayout
      title="Seguros de Vida"
      description="Apólices, coberturas, beneficiários e sinistros"
      icon={<ShieldCheck className="h-5 w-5 text-primary-foreground" />}
    >
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="seguros">Apólices</TabsTrigger>
          <TabsTrigger value="colaboradores">Colaboradores</TabsTrigger>
          <TabsTrigger value="sinistros">Sinistros</TabsTrigger>
        </TabsList>

        {/* ========= ABA APÓLICES ========= */}
        <TabsContent value="seguros">
          <div className="flex justify-end mb-4">
            <Dialog open={open} onOpenChange={onOpenChangeSeguro}>
              {podeGerir && (
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Novo Seguro
                  </Button>
                </DialogTrigger>
              )}
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editId ? 'Editar Seguro de Vida' : 'Novo Seguro de Vida'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor={idCampo5}>Seguradora</Label>
                    <Input
                      value={form.seguradora}
                      onChange={(e) => setForm((p) => ({ ...p, seguradora: e.target.value }))}
                      id={idCampo5}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo6}>Nº Apólice</Label>
                    <Input
                      value={form.numero_apolice}
                      onChange={(e) => setForm((p) => ({ ...p, numero_apolice: e.target.value }))}
                      id={idCampo6}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor={idCampo7}>Capital Segurado</Label>
                      <Input
                        type="number"
                        value={form.capital_segurado}
                        onChange={(e) => setForm((p) => ({ ...p, capital_segurado: e.target.value }))}
                        id={idCampo7}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo8}>Prêmio Mensal</Label>
                      <Input
                        type="number"
                        value={form.premio_mensal}
                        onChange={(e) => setForm((p) => ({ ...p, premio_mensal: e.target.value }))}
                        id={idCampo8}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor={idCampo9}>Início</Label>
                      <Input
                        type="date"
                        value={form.data_inicio}
                        onChange={(e) => setForm((p) => ({ ...p, data_inicio: e.target.value }))}
                        id={idCampo9}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo10}>Fim</Label>
                      <Input
                        type="date"
                        value={form.data_fim}
                        onChange={(e) => setForm((p) => ({ ...p, data_fim: e.target.value }))}
                        id={idCampo10}
                      />
                    </div>
                  </div>
                  <Button
                    onClick={() => (editId ? atualizar.mutate({ id: editId, d: form }) : criar.mutate(form))}
                    disabled={!form.seguradora || atualizar.isPending}
                    className="w-full"
                  >
                    {atualizar.isPending ? 'Salvando...' : 'Salvar'}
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
                    titulo="Não foi possível carregar os seguros de vida"
                    onTentarNovamente={() => void refetch()}
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Seguradora</TableHead>
                      <TableHead>Apólice</TableHead>
                      <TableHead>Capital</TableHead>
                      <TableHead>Prêmio</TableHead>
                      <TableHead>Vigência</TableHead>
                      <TableHead>Beneficiários</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.map((r) => (
                      <>
                        <TableRow
                          key={r.id}
                          className="cursor-pointer"
                          onClick={() => setExpandedSeguro(expandedSeguro === r.id ? null : r.id)}
                        >
                          <TableCell className="font-medium">{r.seguradora}</TableCell>
                          <TableCell>{r.numero_apolice || '-'}</TableCell>
                          <TableCell>{fmt(r.capital_segurado)}</TableCell>
                          <TableCell>{fmt(r.premio_mensal)}</TableCell>
                          <TableCell>
                            {r.data_inicio && r.data_fim
                              ? `${new Date(r.data_inicio).toLocaleDateString('pt-BR')} - ${new Date(r.data_fim).toLocaleDateString('pt-BR')}`
                              : '-'}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedSeguro(expandedSeguro === r.id ? null : r.id);
                              }}
                            >
                              <Users className="h-4 w-4 mr-1" /> {expandedSeguro === r.id ? 'Ocultar' : 'Ver'}
                            </Button>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {podeGerir && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Editar seguro"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    abrirEdicao(r);
                                  }}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Excluir seguro"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExcluirAlvo({ id: r.id, seguradora: r.seguradora });
                                  }}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                        {expandedSeguro === r.id && (
                          <TableRow key={`${r.id}-ben`}>
                            <TableCell colSpan={7} className="p-4">
                              <BeneficiariosSeguroSection seguroId={r.id} />
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    ))}
                    {!data?.length && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          Nenhum seguro cadastrado
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========= ABA COLABORADORES ========= */}
        <TabsContent value="colaboradores">
          <div className="flex justify-end mb-4">
            <Dialog open={openVinc} onOpenChange={setOpenVinc}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Vincular Colaborador
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Vincular ao Seguro</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor={idCampo11}>Seguro</Label>
                    <Select
                      value={vincForm.seguro_vida_id}
                      onValueChange={(v) => setVincForm((p) => ({ ...p, seguro_vida_id: v }))}
                    >
                      <SelectTrigger id={idCampo11}>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {data?.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.seguradora} - {s.numero_apolice || 'S/N'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor={idCampo12}>Colaborador</Label>
                    <Select
                      value={vincForm.colaborador_id}
                      onValueChange={(v) => setVincForm((p) => ({ ...p, colaborador_id: v }))}
                    >
                      <SelectTrigger id={idCampo12}>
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
                  <MutationButton
                    mutation={vincular}
                    onClick={() => vincular.mutate()}
                    disabled={!vincForm.seguro_vida_id || !vincForm.colaborador_id}
                    className="w-full"
                    pendingLabel="Vinculando…"
                  >
                    Vincular
                  </MutationButton>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <Card>
            <CardContent className="p-0">
              {loadVinc ? (
                <div className="p-8 flex justify-center">
                  <Spinner />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Colaborador</TableHead>
                      <TableHead>Seguro</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vinculados.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-medium">{v.colaborador?.nome_completo || '-'}</TableCell>
                        <TableCell>
                          <span className="block max-w-xs truncate" title={nomeDoSeguro(v.seguro_vida_id)}>
                            {nomeDoSeguro(v.seguro_vida_id)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Desvincular seguro de vida de ${v.colaborador?.nome_completo || 'colaborador'}`}
                            title="Desvincular seguro de vida"
                            onClick={() => setVinculoParaRemover(v)}
                            disabled={desvincular.isPending && desvincular.variables?.id === v.id}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {vinculados.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                          Nenhum colaborador vinculado
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========= ABA SINISTROS ========= */}
        <TabsContent value="sinistros">
          <div className="flex justify-end mb-4">
            <Dialog open={openSin} onOpenChange={setOpenSin}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Registrar Sinistro
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Registrar Sinistro</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor={idCampo13}>Seguro</Label>
                    <Select
                      value={sinForm.seguro_vida_id}
                      onValueChange={(v) => setSinForm((p) => ({ ...p, seguro_vida_id: v }))}
                    >
                      <SelectTrigger id={idCampo13}>
                        <SelectValue placeholder="Selecione a apólice" />
                      </SelectTrigger>
                      <SelectContent>
                        {data?.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.seguradora} - {s.numero_apolice || 'S/N'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor={idCampo14}>Colaborador</Label>
                    <Select
                      value={sinForm.colaborador_id}
                      onValueChange={(v) => setSinForm((p) => ({ ...p, colaborador_id: v }))}
                    >
                      <SelectTrigger id={idCampo14}>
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
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor={idCampo15}>Tipo</Label>
                      <Select value={sinForm.tipo} onValueChange={(v) => setSinForm((p) => ({ ...p, tipo: v }))}>
                        <SelectTrigger id={idCampo15}>
                          <SelectValue placeholder="Tipo" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="morte">Morte</SelectItem>
                          <SelectItem value="invalidez">Invalidez</SelectItem>
                          <SelectItem value="doenca_grave">Doença Grave</SelectItem>
                          <SelectItem value="acidente">Acidente</SelectItem>
                          <SelectItem value="outros">Outros</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor={idCampo16}>Data</Label>
                      <Input
                        type="date"
                        value={sinForm.data_sinistro}
                        onChange={(e) => setSinForm((p) => ({ ...p, data_sinistro: e.target.value }))}
                        id={idCampo16}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor={idCampo17}>Descrição</Label>
                    <Textarea
                      value={sinForm.descricao}
                      onChange={(e) => setSinForm((p) => ({ ...p, descricao: e.target.value }))}
                      id={idCampo17}
                    />
                  </div>
                  <Button
                    onClick={() => criarSinistro.mutate(sinForm)}
                    disabled={criarSinistro.isPending}
                    className="w-full"
                  >
                    {criarSinistro.isPending ? 'Salvando...' : 'Registrar'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <Card>
            <CardContent className="p-0">
              {loadSin ? (
                <div className="p-8 flex justify-center">
                  <Spinner />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Seguro</TableHead>
                      <TableHead>Colaborador</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sinistros.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.seguro?.seguradora || '-'}</TableCell>
                        <TableCell className="font-medium">{s.colaborador?.nome_completo || '-'}</TableCell>
                        <TableCell>{rotulo(s.tipo)}</TableCell>
                        <TableCell>
                          {s.data_sinistro ? new Date(s.data_sinistro).toLocaleDateString('pt-BR') : '-'}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={s.status || 'aberto'} />
                        </TableCell>
                      </TableRow>
                    ))}
                    {sinistros.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          Nenhum sinistro
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!excluirAlvo} onOpenChange={(v) => !v && !excluir.isPending && setExcluirAlvo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir seguro de vida?</AlertDialogTitle>
            <AlertDialogDescription>
              A apólice {excluirAlvo?.seguradora ? `"${excluirAlvo.seguradora}"` : ''} será excluída permanentemente,
              junto com todos os sinistros, beneficiários e colaboradores vinculados a ela. Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluir.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={excluir.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (excluirAlvo) excluir.mutate(excluirAlvo.id);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmDialog
        abertoExterno={!!vinculoParaRemover}
        onAbertoExternoChange={(aberto) => {
          if (!aberto) setVinculoParaRemover(null);
        }}
        titulo={`Desvincular ${vinculoParaRemover?.colaborador?.nome_completo ?? 'esta pessoa'} do seguro de vida?`}
        descricao="A pessoa sai deste seguro. Para voltar, será preciso vincular de novo."
        textoConfirmar="Desvincular"
        pendente={!!vinculoParaRemover && desvincular.isPending}
        onConfirm={async () => {
          if (!vinculoParaRemover?.seguro_vida_id) return;
          try {
            await desvincular.mutateAsync({
              id: vinculoParaRemover.id,
              seguroVidaId: vinculoParaRemover.seguro_vida_id,
            });
          } catch {
            /* toast no onError da mutation */
          } finally {
            setVinculoParaRemover(null);
          }
        }}
      />
    </PageLayout>
  );
}
