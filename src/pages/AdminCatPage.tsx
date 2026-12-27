import { useId, useMemo, useState } from 'react';
import { rotulo } from '@/constants/rotulos';
import { useQuery } from '@tanstack/react-query';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { AlertTriangle, Clock, FileText, FileWarning, Pencil, Plus, Send, ShieldAlert, Skull } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { validateTablePayload } from '@/schemas/validate';
import { catParaForm, opcaoValida, podeEditarCat, prazoLimiteCat, vazioParaNull } from './adminCatEdicao';
import { PageLayout } from '@/components/layout';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const CAT_FORM_COLUMNS =
  'colaborador_id,data_acidente,hora_acidente,tipo_acidente,tipo_cat,cid_principal,parte_corpo_atingida,agente_causador,local_acidente,tipo_local,situacao_geradora,minutos_trabalhados_antes,houve_afastamento,dias_afastamento_estimado,houve_obito,houve_internacao,ultimo_dia_trabalhado,observacoes';

// Input numérico limpo ('') vira null: z.coerce mandaria 0 e o UPDATE gravaria 0 no lugar de vazio.
const numeroOpcional = z.preprocess((v) => (v === '' ? null : v), z.coerce.number().min(0).nullable().optional());

const catSchema = z.object({
  colaborador_id: z.string().uuid('Colaborador obrigatório'),
  data_acidente: z.string().min(1, 'Data obrigatória'),
  hora_acidente: z.string().optional(),
  tipo_acidente: z.enum(['tipico', 'trajeto', 'doenca_ocupacional'], { error: 'Tipo de acidente obrigatório' }),
  tipo_cat: z.enum(['inicial', 'reabertura', 'comunicacao_obito']),
  cid_principal: z.string().min(3, 'CID obrigatório').max(10),
  parte_corpo_atingida: z.string().optional(),
  agente_causador: z.string().optional(),
  local_acidente: z.string().optional(),
  tipo_local: z.enum(['estabelecimento_empregador', 'via_publica', 'area_rural', 'outros']).optional(),
  situacao_geradora: z.string().optional(),
  minutos_trabalhados_antes: numeroOpcional,
  houve_afastamento: z.boolean().default(false),
  dias_afastamento_estimado: numeroOpcional,
  houve_obito: z.boolean().default(false),
  houve_internacao: z.boolean().default(false),
  ultimo_dia_trabalhado: z.string().optional(),
  observacoes: z.string().optional(),
});

type CatForm = z.infer<typeof catSchema>;

const CAMPOS_DATA_HORA_OPCIONAIS = ['hora_acidente', 'ultimo_dia_trabalhado'] as const;

type CatRow = {
  id: string;
  numero_cat: string | null;
  data_acidente: string;
  tipo_acidente: string;
  tipo_cat: string;
  cid_principal: string | null;
  houve_obito: boolean;
  houve_afastamento: boolean;
  status_esocial: string | null;
  prazo_limite_envio: string | null;
  data_envio_esocial: string | null;
  protocolo_esocial: string | null;
  colaborador_id: string | null;
};

export default function AdminCatPage() {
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
  const idCampo13 = useId();
  const idCampo14 = useId();
  const idCampo15 = useId();
  const idCampo12 = useId();

  const { empresaAtual } = useEmpresas();
  const [open, setOpen] = useState(false);
  // CAT em correção (antes da transmissão); null = registrando nova.
  const [editingId, setEditingId] = useState<string | null>(null);

  const form = useForm<CatForm>({
    resolver: zodResolver(catSchema) as unknown as Resolver<CatForm>,
    defaultValues: {
      tipo_cat: 'inicial',
      tipo_acidente: 'tipico',
      houve_afastamento: false,
      houve_obito: false,
      houve_internacao: false,
    } as Partial<CatForm>,
  });

  // Selects controlados: exibem os valores carregados ao corrigir uma CAT.
  const [colaboradorSel, tipoCatSel, tipoAcidenteSel, tipoLocalSel] = useWatch({
    control: form.control,
    name: ['colaborador_id', 'tipo_cat', 'tipo_acidente', 'tipo_local'],
  });

  const empresaId = empresaAtual?.id;

  // Data fetching via React Query: cache por empresa (multi-tenant), sem efeitos manuais.
  const catsQuery = useQuery({
    queryKey: ['sst-cat', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const [{ data: cs, error: e1 }, { data: cols, error: e2 }, { data: dash, error: e3 }] = await Promise.all([
        supabase
          .from('sst_cat')
          .select(
            'id,numero_cat,data_acidente,tipo_acidente,tipo_cat,cid_principal,houve_obito,houve_afastamento,status_esocial,prazo_limite_envio,data_envio_esocial,protocolo_esocial,colaborador_id'
          )
          .eq('empresa_id', empresaId!)
          .order('data_acidente', { ascending: false })
          .limit(500),
        supabase
          .from('v_colaboradores_pii_projetada')
          .select('id,nome_completo')
          .eq('empresa_id', empresaId!)
          .limit(500),
        supabase.rpc('sst_cat_dashboard', { p_empresa_id: empresaId! }),
      ]);
      if (e1 || e2 || e3) throw e1 ?? e2 ?? e3;
      const colsData = (cols as { id: string; nome_completo: string }[] | null) ?? [];
      return {
        cats: (cs as CatRow[] | null) ?? [],
        colaboradores: colsData.map((c) => ({ id: c.id, nome: c.nome_completo })),
        dashboard: (dash as Record<string, unknown> | null) ?? {},
      };
    },
  });

  const EMPTY_CATS: CatRow[] = useMemo(() => [], []);
  const EMPTY_COLS: { id: string; nome: string }[] = useMemo(() => [], []);
  const EMPTY_DASH: Record<string, unknown> = useMemo(() => ({}), []);
  const cats = catsQuery.data?.cats ?? EMPTY_CATS;
  const colaboradores = catsQuery.data?.colaboradores ?? EMPTY_COLS;
  const dashboard = catsQuery.data?.dashboard ?? EMPTY_DASH;
  const loading = catsQuery.isPending && !!empresaId;

  const carregar = () => {
    void catsQuery.refetch();
  };

  const onSubmit = async (values: CatForm) => {
    if (!empresaId) return;
    try {
      if (editingId) {
        // Filtro por status 'pendente' evita sobrescrever CAT transmitida entre abrir e salvar.
        const dataAcidente = new Date(values.data_acidente).toISOString();
        const { data, error } = await supabase
          .from('sst_cat')
          .update(
            validateTablePayload(
              'sst_cat',
              {
                ...vazioParaNull(values, CAMPOS_DATA_HORA_OPCIONAIS),
                data_acidente: dataAcidente,
                prazo_limite_envio: prazoLimiteCat(dataAcidente, values.houve_obito),
              },
              'AdminCatPage:sst_cat:update'
            )
          )
          .eq('id', editingId)
          .eq('empresa_id', empresaId)
          .eq('status_esocial', 'pendente')
          .select('id');
        if (error) throw error;
        if (!data?.length) throw new Error('Esta CAT já foi transmitida ao eSocial e não pode mais ser corrigida.');
        toast.success('CAT corrigida.');
        setEditingId(null);
      } else {
        const { error } = await supabase.from('sst_cat').insert(
          validateTablePayload(
            'sst_cat',
            {
              ...vazioParaNull(values, CAMPOS_DATA_HORA_OPCIONAIS),
              empresa_id: empresaId,
              data_acidente: new Date(values.data_acidente).toISOString(),
            },
            'AdminCatPage:sst_cat'
          )
        );
        if (error) throw error;
        toast.success('CAT registrada. Prazo legal calculado automaticamente.');
      }
      setOpen(false);
      form.reset();
      carregar();
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Erro ao salvar CAT.'));
    }
  };

  const abrirEdicao = async (id: string) => {
    if (!empresaId) return;
    try {
      const { data, error } = await supabase
        .from('sst_cat')
        .select(CAT_FORM_COLUMNS)
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .single();
      if (error) throw error;
      // keepDefaultValues: o form.reset() ao salvar/fechar volta aos padrões de "Nova CAT", não a esta CAT.
      const valores = catParaForm(data);
      form.reset(
        {
          ...valores,
          tipo_acidente: opcaoValida(valores.tipo_acidente, catSchema.shape.tipo_acidente.options),
        } as Partial<CatForm>,
        { keepDefaultValues: true }
      );
      setEditingId(id);
      setOpen(true);
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Erro ao carregar CAT para edição.'));
    }
  };

  const onOpenChange = (v: boolean) => {
    setOpen(v);
    // Ao fechar uma correção, o formulário volta ao estado de "Nova CAT".
    if (!v && editingId) {
      setEditingId(null);
      form.reset();
    }
  };

  const nomeColab = useMemo(() => new Map(colaboradores.map((c) => [c.id, c.nome])), [colaboradores]);

  const kpi = (label: string, value: unknown, Icon: typeof AlertTriangle, tone: string) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">

        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className={`h-4 w-4 shrink-0 ${tone}`} />

      </CardHeader>
      <CardContent>
        <div className="text-data">{String(value ?? 0)}</div>
      </CardContent>
    </Card>
  );

  return (


    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">

            <ShieldAlert className="w-7 text-destructive" />

            CAT Eletrônica (S-2210)
          </h1>
          <p className="text-muted-foreground text-sm">
            Comunicação de Acidente de Trabalho — envio ao eSocial dentro do prazo legal.
          </p>
        </div>


        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Nova CAT
            </Button>
          </DialogTrigger>
          <DialogContent size="lg" className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? 'Corrigir CAT (antes da transmissão)' : 'Registrar CAT'}</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={form.handleSubmit(onSubmit, (erros) =>
                toast.error(Object.values(erros)[0]?.message ?? 'Revise os campos obrigatórios.')
              )}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor={idCampo1}>Colaborador *</Label>
                  <Select value={colaboradorSel ?? ''} onValueChange={(v) => form.setValue('colaborador_id', v)}>
                    <SelectTrigger id={idCampo1}>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {colaboradores.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {form.formState.errors.colaborador_id && (
                    <p className="text-xs text-destructive">{form.formState.errors.colaborador_id.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor={idCampo2}>Tipo de CAT *</Label>
                  <Select value={tipoCatSel} onValueChange={(v) => form.setValue('tipo_cat', v as CatForm['tipo_cat'])}>
                    <SelectTrigger id={idCampo2}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inicial">Inicial</SelectItem>
                      <SelectItem value="reabertura">Reabertura</SelectItem>
                      <SelectItem value="comunicacao_obito">Comunicação de Óbito</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor={idCampo3}>Data do acidente *</Label>
                  <Input type="datetime-local" {...form.register('data_acidente')} id={idCampo3} />
                </div>
                <div>
                  <Label htmlFor={idCampo4}>Tipo de acidente *</Label>
                  <Select
                    value={tipoAcidenteSel ?? ''}
                    onValueChange={(v) =>
                      form.setValue('tipo_acidente', v as CatForm['tipo_acidente'], { shouldValidate: true })
                    }
                  >
                    <SelectTrigger id={idCampo4}>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tipico">Típico</SelectItem>
                      <SelectItem value="trajeto">Trajeto</SelectItem>
                      <SelectItem value="doenca_ocupacional">Doença Ocupacional</SelectItem>
                    </SelectContent>
                  </Select>
                  {form.formState.errors.tipo_acidente && (
                    <p className="text-xs text-destructive">{form.formState.errors.tipo_acidente.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor={idCampo5}>CID Principal *</Label>
                  <Input placeholder="E: S60.9" {...form.register('cid_principal')} id={idCampo5} />
                  {form.formState.errors.cid_principal && (
                    <p className="text-xs text-destructive">{form.formState.errors.cid_principal.message}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor={idCampo6}>Parte do corpo atingida</Label>
                  <Input {...form.register('parte_corpo_atingida')} id={idCampo6} />
                </div>
                <div>
                  <Label htmlFor={idCampo7}>Agente causador</Label>
                  <Input {...form.register('agente_causador')} id={idCampo7} />
                </div>
                <div>
                  <Label htmlFor={idCampo8}>Tipo de local</Label>
                  <Select
                    value={tipoLocalSel ?? ''}
                    onValueChange={(v) => form.setValue('tipo_local', v as NonNullable<CatForm['tipo_local']>)}
                  >
                    <SelectTrigger id={idCampo8}>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="estabelecimento_empregador">Estabelecimento do empregador</SelectItem>
                      <SelectItem value="via_publica">Via pública</SelectItem>
                      <SelectItem value="area_rural">Área rural</SelectItem>
                      <SelectItem value="outros">Outros</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label htmlFor={idCampo9}>Local do acidente</Label>
                  <Input {...form.register('local_acidente')} id={idCampo9} />
                </div>
                <div className="col-span-2">
                  <Label htmlFor={idCampo10}>Situação geradora</Label>
                  <Textarea rows={2} {...form.register('situacao_geradora')} id={idCampo10} />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input type="checkbox" id={idCampo13} {...form.register('houve_afastamento')} />{' '}
                  <Label htmlFor={idCampo13}>Houve afastamento</Label>
                </div>
                <div>
                  <Label htmlFor={idCampo11}>Dias estimados</Label>
                  <Input type="number" min={0} {...form.register('dias_afastamento_estimado')} id={idCampo11} />
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" id={idCampo14} {...form.register('houve_obito')} />{' '}
                  <Label className="text-destructive" htmlFor={idCampo14}>
                    Óbito (prazo 24h)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" id={idCampo15} {...form.register('houve_internacao')} />{' '}
                  <Label htmlFor={idCampo15}>Houve internação</Label>
                </div>
                <div className="col-span-2">
                  <Label htmlFor={idCampo12}>Observações</Label>
                  <Textarea rows={2} {...form.register('observacoes')} id={idCampo12} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {editingId ? 'Salvar correção' : 'Registrar CAT'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      }
    >
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {kpi('Total', dashboard.total_cats, FileText, 'text-primary')}
        {kpi('Pendentes envio', dashboard.pendentes_envio, Clock, 'text-warning')}
        {kpi('Em atraso', dashboard.em_atraso, AlertTriangle, 'text-destructive')}
        {kpi('Transmitidas', dashboard.transmitidas, Send, 'text-success')}
        {kpi('Com afastamento', dashboard.com_afastamento, FileText, 'text-muted-foreground')}
        {kpi('Óbitos (ano)', dashboard.obitos_ano, Skull, 'text-destructive')}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CATs registradas</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : catsQuery.isError ? (
            <EstadoErroConsulta
              variante="compacto"
              titulo="Não foi possível carregar as CATs"
              onTentarNovamente={() => void catsQuery.refetch()}
            />
          ) : cats.length === 0 ? (
            <EmptyState className="py-12" icon={FileWarning} title="Nenhuma CAT registrada" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left border-b">
                  <tr>
                    <th className="py-2">Número</th>
                    <th>Colaborador</th>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>CID</th>
                    <th>Prazo</th>
                    <th>Status</th>
                    <th className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {cats.map((c) => {
                    const atrasada =
                      !c.data_envio_esocial && c.prazo_limite_envio && new Date(c.prazo_limite_envio) < new Date();
                    return (
                      <tr key={c.id} className="border-b hover:bg-muted/50">
                        <td className="py-2 font-mono text-xs">{c.numero_cat}</td>
                        <td>{c.colaborador_id ? (nomeColab.get(c.colaborador_id) ?? '—') : '—'}</td>
                        <td>{new Date(c.data_acidente).toLocaleString('pt-BR')}</td>
                        <td>
                          <Badge variant="outline">{rotulo(c.tipo_acidente)}</Badge>
                        </td>
                        <td className="font-mono text-xs">{c.cid_principal ?? '—'}</td>
                        <td className={atrasada ? 'text-destructive font-medium' : ''}>
                          {c.prazo_limite_envio ? new Date(c.prazo_limite_envio).toLocaleString('pt-BR') : '—'}
                        </td>
                        <td>
                          {c.data_envio_esocial ? (
                            <Badge className="bg-success text-success-foreground">Transmitida</Badge>
                          ) : atrasada ? (
                            <Badge variant="destructive">Em atraso</Badge>
                          ) : (
                            <Badge variant="secondary">Pendente</Badge>
                          )}
                        </td>
                        <td className="text-right">
                          {podeEditarCat(c) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Corrigir CAT ${c.numero_cat ?? ''}`.trim()}
                              onClick={() => void abrirEdicao(c.id)}
                            >
                              <Pencil className="h-4 w-4 mr-1" />
                              Corrigir
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}
