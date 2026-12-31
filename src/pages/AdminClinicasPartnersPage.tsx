import { StatusBadge } from '@/components/ui/status-badge';
import { useId, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/database.types';
import { useEmpresas } from '@/hooks/useEmpresas';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2, CalendarClock, MapPin, Plus, Search, Trash2, Pencil, Stethoscope } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { validateTablePayload } from '@/schemas/validate';
import { ClinicaServicosHorariosDialog, type ClinicaResumo } from '@/components/clinicas/ClinicaServicosHorariosDialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

type Clinica = Tables<'clinicas_partners'>;

type FormState = Partial<Clinica> & { especialidades_str?: string; tipos_exame_str?: string };

const EMPTY_FORM: FormState = {
  razao_social: '',
  cnpj: '',
  status: 'ativo',
  especialidades_str: '',
  tipos_exame_str: '',
  aceita_convenio: false,
};

export default function AdminClinicasPartnersPage() {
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
  const idCampo11 = useId();
  const idCampo12 = useId();
  const idCampo13 = useId();
  const idCampo14 = useId();
  const idCampo15 = useId();
  const idCampo16 = useId();
  const idCampo17 = useId();
  const idCampo18 = useId();
  const idCampo19 = useId();
  const idCampo20 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clinicaServicos, setClinicaServicos] = useState<ClinicaResumo | null>(null);

  const empresaId = empresaAtual?.id;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['clinicas-partners', empresaId, statusFilter],
    enabled: !!empresaId,
    staleTime: 60_000,
    queryFn: async () => {
      let q = supabase
        .from('clinicas_partners')
        .select('*')
        .eq('empresa_id', empresaId!)
        .order('razao_social', { ascending: true })
        .limit(500);
      if (statusFilter !== 'todos') q = q.eq('status', statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    const s = search.trim().toLowerCase();
    if (!s) return data;
    return data.filter(
      (c) =>
        c.razao_social.toLowerCase().includes(s) ||
        c.cnpj.includes(s) ||
        (c.cidade ?? '').toLowerCase().includes(s) ||
        (c.nome_fantasia ?? '').toLowerCase().includes(s)
    );
  }, [data, search]);

  const kpis = useMemo(() => {
    const total = data?.length ?? 0;
    const ativas = data?.filter((c) => c.status === 'ativo').length ?? 0;
    const cidades = new Set(data?.map((c) => c.cidade).filter(Boolean)).size;
    const comGeo = data?.filter((c) => c.geo_lat && c.geo_lng).length ?? 0;
    return { total, ativas, cidades, comGeo };
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async (payload: FormState) => {
      if (!empresaId) throw new Error('Empresa não selecionada');
      const especialidades = (payload.especialidades_str ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const tipos_exame = (payload.tipos_exame_str ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const row = {
        empresa_id: empresaId,
        razao_social: payload.razao_social!,
        nome_fantasia: payload.nome_fantasia || null,
        cnpj: payload.cnpj!,
        email: payload.email || null,
        telefone: payload.telefone || null,
        responsavel_tecnico: payload.responsavel_tecnico || null,
        crm_responsavel: payload.crm_responsavel || null,
        cep: payload.cep || null,
        logradouro: payload.logradouro || null,
        numero: payload.numero || null,
        bairro: payload.bairro || null,
        cidade: payload.cidade || null,
        uf: payload.uf ? payload.uf.toUpperCase() : null,
        geo_lat: payload.geo_lat ?? null,
        geo_lng: payload.geo_lng ?? null,
        especialidades,
        tipos_exame,
        sla_medio_min: payload.sla_medio_min ?? null,
        aceita_convenio: !!payload.aceita_convenio,
        status: payload.status ?? 'ativo',
        observacoes: payload.observacoes || null,
      };
      if (editingId) {
        const { error } = await supabase
          .from('clinicas_partners')
          .update(validateTablePayload('clinicas_partners', row, 'AdminClinicasPartnersPage:clinicas_partners'))
          .eq('id', editingId)
          .eq('empresa_id', empresaId!);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('clinicas_partners')
          .insert(validateTablePayload('clinicas_partners', row, 'AdminClinicasPartnersPage:clinicas_partners'));
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingId ? 'Clínica atualizada' : 'Clínica cadastrada');
      qc.invalidateQueries({ queryKey: ['clinicas-partners'] });
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      setEditingId(null);
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao salvar clínica.')),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('clinicas_partners').delete().eq('id', id).eq('empresa_id', empresaId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Clínica removida');
      qc.invalidateQueries({ queryKey: ['clinicas-partners'] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Erro ao remover clínica.')),
  });

  const openEdit = (c: Clinica) => {
    setEditingId(c.id);
    setForm({
      ...c,
      especialidades_str: c.especialidades?.join(', ') ?? '',
      tipos_exame_str: c.tipos_exame?.join(', ') ?? '',
    });
    setDialogOpen(true);
  };

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  return (
    <>
      <PageTitle title="Clínicas Parceiras" description="Rede de clínicas parceiras para exames ocupacionais" />
      <PageLayout
        backTo="/sst"
        title="Clínicas Parceiras"
        description="Rede de partners para saúde ocupacional (autoagendamento, ASO digital, SLA)"
        icon={<Stethoscope className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-success"
      >
        <div className="grid gap-4 md:grid-cols-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <p className="text-label text-muted-foreground">Total</p>
            </CardHeader>
            <CardContent>
              <p className="text-data">{kpis.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-label text-muted-foreground">Ativas</p>
            </CardHeader>
            <CardContent>
              <p className="text-data text-success">{kpis.ativas}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-label text-muted-foreground">Cidades cobertas</p>
            </CardHeader>
            <CardContent>
              <p className="text-data">{kpis.cidades}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-label text-muted-foreground">Com geolocalização</p>
            </CardHeader>
            <CardContent>
              <p className="text-data">{kpis.comGeo}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative w-full max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar por razão social, CNPJ ou cidade..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="ativo">Ativas</SelectItem>
                  <SelectItem value="inativo">Inativas</SelectItem>
                  <SelectItem value="suspenso">Suspensas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openNew}>
                  <Plus className="mr-2 h-4 w-4" /> Nova clínica
                </Button>
              </DialogTrigger>
              <DialogContent size="lg" className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingId ? 'Editar clínica' : 'Nova clínica credenciada'}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Label htmlFor={idCampo1}>Razão social *</Label>
                    <Input
                      value={form.razao_social ?? ''}
                      onChange={(e) => setForm({ ...form, razao_social: e.target.value })}
                      id={idCampo1}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo2}>Nome fantasia</Label>
                    <Input
                      value={form.nome_fantasia ?? ''}
                      onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })}
                      id={idCampo2}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo3}>CNPJ *</Label>
                    <Input
                      value={form.cnpj ?? ''}
                      onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                      id={idCampo3}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo4}>E-mail</Label>
                    <Input
                      type="email"
                      value={form.email ?? ''}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      id={idCampo4}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo5}>Telefone</Label>
                    <Input
                      value={form.telefone ?? ''}
                      onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                      id={idCampo5}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo6}>Responsável técnico</Label>
                    <Input
                      value={form.responsavel_tecnico ?? ''}
                      onChange={(e) => setForm({ ...form, responsavel_tecnico: e.target.value })}
                      id={idCampo6}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo7}>CRM responsável</Label>
                    <Input
                      value={form.crm_responsavel ?? ''}
                      onChange={(e) => setForm({ ...form, crm_responsavel: e.target.value })}
                      id={idCampo7}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo8}>CEP</Label>
                    <Input
                      value={form.cep ?? ''}
                      onChange={(e) => setForm({ ...form, cep: e.target.value })}
                      id={idCampo8}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={idCampo9}>Logradouro</Label>
                    <Input
                      value={form.logradouro ?? ''}
                      onChange={(e) => setForm({ ...form, logradouro: e.target.value })}
                      id={idCampo9}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo10}>Número</Label>
                    <Input
                      value={form.numero ?? ''}
                      onChange={(e) => setForm({ ...form, numero: e.target.value })}
                      id={idCampo10}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo11}>Bairro</Label>
                    <Input
                      value={form.bairro ?? ''}
                      onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                      id={idCampo11}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo12}>Cidade</Label>
                    <Input
                      value={form.cidade ?? ''}
                      onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                      id={idCampo12}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo13}>UF</Label>
                    <Input
                      maxLength={2}
                      value={form.uf ?? ''}
                      onChange={(e) => setForm({ ...form, uf: e.target.value })}
                      id={idCampo13}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo14}>Latitude</Label>
                    <Input
                      type="number"
                      step="0.0000001"
                      value={form.geo_lat ?? ''}
                      onChange={(e) => setForm({ ...form, geo_lat: e.target.value ? Number(e.target.value) : null })}
                      id={idCampo14}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo15}>Longitude</Label>
                    <Input
                      type="number"
                      step="0.0000001"
                      value={form.geo_lng ?? ''}
                      onChange={(e) => setForm({ ...form, geo_lng: e.target.value ? Number(e.target.value) : null })}
                      id={idCampo15}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo16}>SLA médio (min)</Label>
                    <Input
                      type="number"
                      value={form.sla_medio_min ?? ''}
                      onChange={(e) =>
                        setForm({ ...form, sla_medio_min: e.target.value ? Number(e.target.value) : null })
                      }
                      id={idCampo16}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo17}>Status</Label>
                    <Select value={form.status ?? 'ativo'} onValueChange={(v) => setForm({ ...form, status: v })}>
                      <SelectTrigger id={idCampo17}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ativo">Ativa</SelectItem>
                        <SelectItem value="inativo">Inativa</SelectItem>
                        <SelectItem value="suspenso">Suspensa</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={idCampo18}>Especialidades (separadas por vírgula)</Label>
                    <Input
                      placeholder="Cardiologia, Ortopedia, Oftalmologia"
                      value={form.especialidades_str ?? ''}
                      onChange={(e) => setForm({ ...form, especialidades_str: e.target.value })}
                      id={idCampo18}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={idCampo19}>Tipos de exame (separados por vírgula)</Label>
                    <Input
                      placeholder="Admissional, Periódico, Demissional, Mudança de função"
                      value={form.tipos_exame_str ?? ''}
                      onChange={(e) => setForm({ ...form, tipos_exame_str: e.target.value })}
                      id={idCampo19}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={idCampo20}>Observações</Label>
                    <Textarea
                      value={form.observacoes ?? ''}
                      onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                      id={idCampo20}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button
                    onClick={() => saveMutation.mutate(form)}
                    disabled={saveMutation.isPending || !form.razao_social || !form.cnpj}
                  >
                    {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2 py-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar as clínicas"
                onTentarNovamente={() => void refetch()}
              />
            ) : filtered.length === 0 ? (
              <EmptyState className="py-12" icon={Building2} title="Nenhuma clínica cadastrada" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clínica</TableHead>
                    <TableHead>CNPJ</TableHead>
                    <TableHead>Cidade/UF</TableHead>
                    <TableHead>Tipos de exame</TableHead>
                    <TableHead>SLA</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-36 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="py-2">
                        <div className="font-medium">{c.razao_social}</div>
                        {c.nome_fantasia && <div className="text-xs text-muted-foreground">{c.nome_fantasia}</div>}
                      </TableCell>
                      <TableCell className="font-mono text-xs py-2">{c.cnpj}</TableCell>
                      <TableCell className="py-2">
                        {c.cidade ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="max-w-[160px] truncate" title={`${c.cidade}/${c.uf}`}>
                              {c.cidade}/{c.uf}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {c.tipos_exame?.slice(0, 3).map((t) => (
                            <Badge key={t} variant="secondary" className="text-xs">
                              {t}
                            </Badge>
                          ))}
                          {c.tipos_exame?.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{c.tipos_exame.length - 3}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap py-2">
                        {c.sla_medio_min ? `${c.sla_medio_min} min` : '—'}
                      </TableCell>
                      <TableCell className="py-2">
                        <StatusBadge status={c.status} />{' '}
                      </TableCell>
                      <TableCell className="text-right py-2">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            aria-label={`Serviços e horários de ${c.razao_social}`}
                            onClick={() => setClinicaServicos({ id: c.id, razao_social: c.razao_social })}
                          >
                            <CalendarClock className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            aria-label="Editar"
                            onClick={() => openEdit(c)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <ConfirmDialog
                            trigger={
                              <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Excluir">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            }
                            titulo={`Remover ${c.razao_social}?`}
                            descricao="A clínica sai da lista de parceiras e deixa de receber encaminhamentos. O RH pode restaurar em Registros excluídos."
                            textoConfirmar="Remover"
                            onConfirm={() => deleteMutation.mutate(c.id)}
                            pendente={deleteMutation.isPending}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <ClinicaServicosHorariosDialog
          clinica={clinicaServicos}
          open={!!clinicaServicos}
          onOpenChange={(aberto) => {
            if (!aberto) setClinicaServicos(null);
          }}
        />
      </PageLayout>
    </>
  );
}
