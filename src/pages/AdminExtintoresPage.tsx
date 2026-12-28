import { StatusBadge } from '@/components/ui/status-badge';
import { PageLayout } from '@/components/layout';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useId, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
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
import { AlertCircle, Flame, ShieldCheck, Timer, Plus, ClipboardCheck, QrCode, Pencil, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { loggerService } from '@/services/loggerService';
import { z } from 'zod';
import { validateTablePayload } from '@/schemas/validate';
import { dataLocal } from '@/utils/dateLocal';

interface Dashboard {
  total: number;
  ativos: number;
  vencidos: number;
  em_manutencao: number;
  recarga_30d: number;
  hidro_90d: number;
  inspecoes_mes: number;
  nao_conformes_mes: number;
}

interface Extintor {
  id: string;
  codigo_patrimonio: string;
  tipo: string;
  capacidade_kg: number;
  localizacao: string;
  data_proxima_recarga: string;
  data_proximo_teste_hidrostatico: string;
  status: string;
  qr_code: string | null;
}

const extintorSchema = z.object({
  codigo_patrimonio: z.string().trim().min(1).max(50),
  tipo: z.enum(['AGUA', 'PO_QUIMICO_ABC', 'PO_QUIMICO_BC', 'CO2', 'ESPUMA', 'CLASSE_K']),
  capacidade_kg: z.number().positive().max(999),
  localizacao: z.string().trim().min(1).max(255),
  data_proxima_recarga: z.string().min(1),
  data_proximo_teste_hidrostatico: z.string().min(1),
});

const STATUS = [
  { value: 'ATIVO', label: 'Ativo' },
  { value: 'MANUTENCAO', label: 'Em manutenção' },
  { value: 'VENCIDO', label: 'Vencido' },
  { value: 'DESATIVADO', label: 'Desativado (inativo)' },
  { value: 'EXTRAVIADO', label: 'Extraviado' },
] as const;

const extintorEdicaoSchema = extintorSchema.extend({
  status: z.enum(['ATIVO', 'MANUTENCAO', 'VENCIDO', 'DESATIVADO', 'EXTRAVIADO']),
});

const FORM_VAZIO = {
  codigo_patrimonio: '',
  tipo: 'PO_QUIMICO_ABC',
  capacidade_kg: 6,
  localizacao: '',
  data_proxima_recarga: '',
  data_proximo_teste_hidrostatico: '',
  status: 'ATIVO',
};

const TIPOS = [
  { value: 'AGUA', label: 'Água' },
  { value: 'PO_QUIMICO_ABC', label: 'Pó Químico ABC' },
  { value: 'PO_QUIMICO_BC', label: 'Pó Químico BC' },
  { value: 'CO2', label: 'CO₂' },
  { value: 'ESPUMA', label: 'Espuma' },
  { value: 'CLASSE_K', label: 'Classe K' },
];

const statusVariant = (s: string) =>
  s === 'ATIVO' ? 'success' : s === 'VENCIDO' ? 'error' : s === 'MANUTENCAO' ? 'warning' : 'default';

export default function AdminExtintoresPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();

  const { empresaAtual } = useEmpresas();
  const [openNovo, setOpenNovo] = useState(false);
  const [openInsp, setOpenInsp] = useState<Extintor | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [excluir, setExcluir] = useState<Extintor | null>(null);

  const [form, setForm] = useState(FORM_VAZIO);

  const [insp, setInsp] = useState({
    lacre_ok: true,
    pressao_ok: true,
    mangueira_ok: true,
    sinalizacao_ok: true,
    acesso_desobstruido: true,
    altura_correta: true,
    corpo_integro: true,
    observacoes: '',
  });

  const empresaId = empresaAtual?.id;

  // Data fetching via React Query: cache por empresa, revalidação declarativa.
  const extintoresQuery = useQuery({
    queryKey: ['sst-extintores', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const [{ data: dash, error: e1 }, { data: exts, error: e2 }] = await Promise.all([
        supabase.rpc('sst_extintores_dashboard', { p_empresa_id: empresaId! }),
        supabase
          .from('sst_extintores')
          .select(
            'id,codigo_patrimonio,tipo,capacidade_kg,localizacao,data_proxima_recarga,data_proximo_teste_hidrostatico,status,qr_code'
          )
          .eq('empresa_id', empresaId!)
          .is('deleted_at', null)
          .order('codigo_patrimonio')
          .limit(500),
      ]);
      if (e1 || e2) throw e1 ?? e2;
      return {
        dashboard: dash as unknown as Dashboard,
        extintores: (exts as Extintor[] | null) ?? [],
      };
    },
  });

  if (extintoresQuery.error) {
    loggerService.error(
      'Erro ao carregar extintores',
      { empresaId },
      extintoresQuery.error instanceof Error ? extintoresQuery.error : new Error(String(extintoresQuery.error))
    );
  }

  const EMPTY_EXT: Extintor[] = useMemo(() => [], []);
  const dashboard = extintoresQuery.data?.dashboard ?? null;
  const extintores = extintoresQuery.data?.extintores ?? EMPTY_EXT;
  const loading = extintoresQuery.isPending && !!empresaId;

  const carregar = () => {
    void extintoresQuery.refetch();
  };

  const criarExtintor = async () => {
    if (!empresaAtual?.id) return;
    const parsed = extintorSchema.safeParse({ ...form, capacidade_kg: Number(form.capacidade_kg) });
    if (!parsed.success) {
      toast.error('Preencha todos os campos corretamente');
      return;
    }
    const { error } = await supabase.from('sst_extintores').insert(
      validateTablePayload(
        'sst_extintores',
        {
          ...parsed.data,
          empresa_id: empresaAtual.id,
        },
        'AdminExtintoresPage:sst_extintores'
      )
    );
    if (error) {
      toast.error(safeErrorMessage(error, 'Erro ao salvar extintor.'));
      return;
    }
    toast.success('Extintor cadastrado');
    setOpenNovo(false);
    setForm(FORM_VAZIO);
    carregar();
  };

  const abrirEdicao = (e: Extintor) => {
    setEditId(e.id);
    setForm({
      codigo_patrimonio: e.codigo_patrimonio,
      tipo: e.tipo,
      capacidade_kg: Number(e.capacidade_kg),
      localizacao: e.localizacao,
      data_proxima_recarga: e.data_proxima_recarga,
      data_proximo_teste_hidrostatico: e.data_proximo_teste_hidrostatico,
      status: e.status,
    });
    setOpenNovo(true);
  };

  const fecharDialogExtintor = (open: boolean) => {
    setOpenNovo(open);
    if (!open && editId) {
      setEditId(null);
      setForm(FORM_VAZIO);
    }
  };

  const atualizarMutation = useMutation({
    mutationFn: async (id: string) => {
      const parsed = extintorEdicaoSchema.safeParse({ ...form, capacidade_kg: Number(form.capacidade_kg) });
      if (!parsed.success) throw new Error('Preencha todos os campos corretamente');
      const { data, error } = await supabase
        .from('sst_extintores')
        .update(validateTablePayload('sst_extintores', parsed.data, 'AdminExtintoresPage:sst_extintores.update'))
        .eq('id', id)
        .eq('empresa_id', empresaId!)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Registro não encontrado ou sem permissão.');
    },
    onSuccess: () => {
      toast.success('Extintor atualizado');
      fecharDialogExtintor(false);
      carregar();
    },
    onError: (error) => toast.error(safeErrorMessage(error, 'Erro ao atualizar extintor.')),
  });

  const excluirMutation = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('sst_extintores')
        .update(
          validateTablePayload(
            'sst_extintores',
            { deleted_at: new Date().toISOString() },
            'AdminExtintoresPage:sst_extintores.delete'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaId!)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Registro não encontrado ou sem permissão.');
    },
    onSuccess: () => {
      toast.success('Extintor excluído');
      setExcluir(null);
      carregar();
    },
    onError: (error) => toast.error(safeErrorMessage(error, 'Erro ao excluir extintor.')),
  });

  const salvarExtintor = () => {
    if (editId) atualizarMutation.mutate(editId);
    else void criarExtintor();
  };

  const registrarInspecao = async () => {
    if (!openInsp || !empresaAtual?.id) return;
    const { data: userRes } = await supabase.auth.getUser();
    const conforme =
      insp.lacre_ok &&
      insp.pressao_ok &&
      insp.mangueira_ok &&
      insp.sinalizacao_ok &&
      insp.acesso_desobstruido &&
      insp.altura_correta &&
      insp.corpo_integro;
    const { error } = await supabase.from('sst_extintores_inspecoes').insert(
      validateTablePayload(
        'sst_extintores_inspecoes',
        {
          extintor_id: openInsp.id,
          empresa_id: empresaAtual.id,
          inspetor_id: userRes.user?.id,
          inspetor_nome: userRes.user?.email ?? 'Inspetor',
          ...insp,
          resultado: conforme ? 'CONFORME' : 'NAO_CONFORME',
        },
        'AdminExtintoresPage:sst_extintores_inspecoes'
      )
    );
    if (error) {
      toast.error(safeErrorMessage(error, 'Erro ao salvar extintor.'));
      return;
    }
    toast.success('Inspeção registrada');
    setOpenInsp(null);
    setInsp({
      lacre_ok: true,
      pressao_ok: true,
      mangueira_ok: true,
      sinalizacao_ok: true,
      acesso_desobstruido: true,
      altura_correta: true,
      corpo_integro: true,
      observacoes: '',
    });
    carregar();
  };

  const kpis = [
    { icon: Flame, label: 'Total', value: dashboard?.total ?? 0, color: 'text-primary' },
    { icon: ShieldCheck, label: 'Ativos', value: dashboard?.ativos ?? 0, color: 'text-green-500' },
    { icon: AlertCircle, label: 'Vencidos', value: dashboard?.vencidos ?? 0, color: 'text-destructive' },
    { icon: Timer, label: 'Recarga ≤30d', value: dashboard?.recarga_30d ?? 0, color: 'text-yellow-500' },
    { icon: Timer, label: 'Hidrostático ≤90d', value: dashboard?.hidro_90d ?? 0, color: 'text-orange-500' },
    { icon: ClipboardCheck, label: 'Inspeções (mês)', value: dashboard?.inspecoes_mes ?? 0, color: 'text-blue-500' },
  ];

  return (
    <PageLayout
      title="Gestão de Extintores (NR-23)"
      description="Inventário, inspeções periódicas e vencimentos."
      icon={<Flame className="h-5 w-5 text-primary-foreground" />}
      backTo="/sst"
      actions={
        <Dialog open={openNovo} onOpenChange={fecharDialogExtintor}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Novo Extintor
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editId ? 'Editar Extintor' : 'Cadastrar Extintor'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor={idCampo1}>Código de patrimônio</Label>
                <Input
                  value={form.codigo_patrimonio}
                  onChange={(e) => setForm({ ...form, codigo_patrimonio: e.target.value })}
                  id={idCampo1}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={idCampo2}>Tipo</Label>
                  <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                    <SelectTrigger id={idCampo2}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIPOS.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor={idCampo3}>Capacidade (kg)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={form.capacidade_kg}
                    onChange={(e) => setForm({ ...form, capacidade_kg: Number(e.target.value) })}
                    id={idCampo3}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor={idCampo4}>Localização</Label>
                <Input
                  value={form.localizacao}
                  onChange={(e) => setForm({ ...form, localizacao: e.target.value })}
                  id={idCampo4}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={idCampo5}>Próxima recarga</Label>
                  <Input
                    type="date"
                    value={form.data_proxima_recarga}
                    onChange={(e) => setForm({ ...form, data_proxima_recarga: e.target.value })}
                    id={idCampo5}
                  />
                </div>
                <div>
                  <Label htmlFor={idCampo6}>Próximo hidrostático</Label>
                  <Input
                    type="date"
                    value={form.data_proximo_teste_hidrostatico}
                    onChange={(e) => setForm({ ...form, data_proximo_teste_hidrostatico: e.target.value })}
                    id={idCampo6}
                  />
                </div>
              </div>
              {editId && (
                <div>
                  <Label htmlFor={idCampo7}>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger id={idCampo7}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => fecharDialogExtintor(false)}>
                Cancelar
              </Button>
              <Button onClick={salvarExtintor} disabled={atualizarMutation.isPending}>
                {editId ? 'Salvar' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <k.icon className={`h-5 w-5 shrink-0 ${k.color}`} />
                <span className="text-xs text-muted-foreground">{k.label}</span>
              </div>
              <p className="text-data mt-1">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Inventário</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : extintoresQuery.isError ? (
            <EstadoErroConsulta
              variante="compacto"
              titulo="Não foi possível carregar os extintores"
              onTentarNovamente={() => void extintoresQuery.refetch()}
            />
          ) : extintores.length === 0 ? (
            <EmptyState className="py-12" icon={Flame} title="Nenhum extintor cadastrado" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Cap.</TableHead>
                  <TableHead>Localização</TableHead>
                  <TableHead>Recarga</TableHead>
                  <TableHead>Hidrostático</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>QR</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {extintores.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono">{e.codigo_patrimonio}</TableCell>
                    <TableCell>{TIPOS.find((t) => t.value === e.tipo)?.label ?? e.tipo}</TableCell>
                    <TableCell>{e.capacidade_kg}kg</TableCell>
                    <TableCell>{e.localizacao}</TableCell>
                    <TableCell>{dataLocal(e.data_proxima_recarga).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell>{dataLocal(e.data_proximo_teste_hidrostatico).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell>
                      <StatusBadge status={e.status} tom={statusVariant(e.status)} />
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono text-muted-foreground flex items-center gap-1">
                        <QrCode className="h-3 w-3" />
                        {e.qr_code?.slice(-6)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => setOpenInsp(e)}>
                          <ClipboardCheck className="h-4 w-4 mr-1" />
                          Inspecionar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Editar ${e.codigo_patrimonio}`}
                          onClick={() => abrirEdicao(e)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Excluir ${e.codigo_patrimonio}`}
                          onClick={() => setExcluir(e)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!openInsp} onOpenChange={(v) => !v && setOpenInsp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Inspeção NR-23 — {openInsp?.codigo_patrimonio}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {[
              ['lacre_ok', 'Lacre íntegro'],
              ['pressao_ok', 'Pressão adequada (verde)'],
              ['mangueira_ok', 'Mangueira sem defeitos'],
              ['sinalizacao_ok', 'Sinalização visível'],
              ['acesso_desobstruido', 'Acesso desobstruído'],
              ['altura_correta', 'Altura correta (1,60m)'],
              ['corpo_integro', 'Corpo sem corrosão'],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={(insp as Record<string, boolean | string>)[k] as boolean}
                  onCheckedChange={(c) => setInsp({ ...insp, [k]: !!c })}
                />
                <span>{label}</span>
              </label>
            ))}
            <div>
              <Label htmlFor={idCampo8}>Observações</Label>
              <Textarea
                value={insp.observacoes}
                onChange={(e) => setInsp({ ...insp, observacoes: e.target.value })}
                id={idCampo8}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenInsp(null)}>
              Cancelar
            </Button>
            <Button onClick={registrarInspecao}>Registrar Inspeção</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluir} onOpenChange={(v) => !v && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir extintor {excluir?.codigo_patrimonio}?</AlertDialogTitle>
            <AlertDialogDescription>
              O extintor sai do inventário e dos indicadores. As inspeções já registradas são mantidas. Para apenas
              tirá-lo de uso, edite e mude o status para Desativado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={excluirMutation.isPending}
              onClick={(ev) => {
                ev.preventDefault();
                if (excluir) excluirMutation.mutate(excluir.id);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
}
