import { StatusBadge } from '@/components/ui/status-badge';
import { useId, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { validateTablePayload } from '@/schemas/validate';
import { datetimeLocalToISO } from '@/utils/dateLocal';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

type Agend = {
  id: string;
  colaborador_id: string;
  clinica_id: string;
  tipo_exame: string;
  data_agendada: string;
  distancia_km: number | null;
  status: string;
  observacoes: string | null;
  clinicas_partners?: { razao_social: string; cidade: string | null; uf: string | null };
  colaboradores?: { nome_completo: string; matricula: string | null };
};

type ClinicaProxima = {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
  cidade: string | null;
  uf: string | null;
  telefone: string | null;
  sla_medio_min: number | null;
  tipos_exame: string[];
  distancia_km: number;
};

const TIPOS_EXAME = [
  { v: 'admissional', l: 'Admissional' },
  { v: 'periodico', l: 'Periódico' },
  { v: 'demissional', l: 'Demissional' },
  { v: 'mudanca_funcao', l: 'Mudança de função' },
  { v: 'retorno_trabalho', l: 'Retorno ao trabalho' },
];

// Status em aberto (CHECK exames_agendamentos_status_check): só estes aceitam ações na linha.
const STATUS_EM_ABERTO = ['agendado', 'confirmado', 'reagendado'];

type AcaoPatch = { status: 'realizado' | 'cancelado' | 'reagendado'; data_agendada?: string };

export default function AdminAgendamentoExamesPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [colaboradorId, setColaboradorId] = useState<string>('');
  const [tipoExame, setTipoExame] = useState<string>('periodico');
  const [dataAgendada, setDataAgendada] = useState<string>('');
  const [lat, setLat] = useState<string>('');
  const [lng, setLng] = useState<string>('');
  const [raio, setRaio] = useState<number>(50);
  const [clinicaEscolhida, setClinicaEscolhida] = useState<ClinicaProxima | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [obs, setObs] = useState('');
  const [acaoAlvo, setAcaoAlvo] = useState<{ ag: Agend; tipo: 'remarcar' | 'cancelar' } | null>(null);
  const [novaData, setNovaData] = useState('');

  const empresaId = empresaAtual?.id;

  const {
    data: agendamentos,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['exames-agendamentos', empresaId],
    enabled: !!empresaId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('exames_agendamentos')
        .select('*, clinicas_partners(razao_social,cidade,uf), colaboradores(nome_completo,matricula)')
        .eq('empresa_id', empresaId!)
        .order('data_agendada', { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Agend[];
    },
  });

  const { data: colaboradores } = useQuery({
    queryKey: ['colab-mini', empresaId],
    enabled: !!empresaId && dialogOpen,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('id, nome_completo, matricula, cep, cidade, uf')
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const [clinicasProximas, setClinicasProximas] = useState<ClinicaProxima[]>([]);

  const buscarClinicas = async () => {
    if (!empresaId || !lat || !lng) {
      toast.error('Informe latitude e longitude do colaborador');
      return;
    }
    setBuscando(true);
    setClinicaEscolhida(null);
    try {
      const { data, error } = await supabase.rpc('clinicas_proximas', {
        p_empresa_id: empresaId,
        p_lat: Number(lat),
        p_lng: Number(lng),
        p_tipo_exame: tipoExame || undefined,
        p_raio_km: raio,
        p_limit: 15,
      });
      if (error) throw error;
      setClinicasProximas((data ?? []) as ClinicaProxima[]);
      if (!data || data.length === 0) toast.info('Nenhuma clínica encontrada no raio informado');
    } catch (e: unknown) {
      toast.error(safeErrorMessage(e, 'Falha na busca de clínicas.'));
    } finally {
      setBuscando(false);
    }
  };

  const usarLocalizacaoAtual = () => {
    if (!navigator.geolocation) return toast.error('Geolocalização indisponível no navegador');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(String(pos.coords.latitude));
        setLng(String(pos.coords.longitude));
      },
      () => toast.error('Não foi possível obter localização')
    );
  };

  const agendar = useMutation({
    mutationFn: async () => {
      if (!empresaId || !colaboradorId || !clinicaEscolhida || !dataAgendada) {
        throw new Error('Preencha colaborador, clínica e data.');
      }
      const { data: userRes } = await supabase.auth.getUser();
      const { error } = await supabase.from('exames_agendamentos').insert(
        validateTablePayload(
          'exames_agendamentos',
          {
            empresa_id: empresaId,
            colaborador_id: colaboradorId,
            clinica_id: clinicaEscolhida.id,
            tipo_exame: tipoExame,
            data_agendada: datetimeLocalToISO(dataAgendada),
            distancia_km: clinicaEscolhida.distancia_km,
            colaborador_lat: Number(lat),
            colaborador_lng: Number(lng),
            observacoes: obs || null,
            criado_por: userRes.user?.id,
          },
          'AdminAgendamentoExamesPage:exames_agendamentos'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Exame agendado com sucesso');
      qc.invalidateQueries({ queryKey: ['exames-agendamentos'] });
      setDialogOpen(false);
      setColaboradorId('');
      setDataAgendada('');
      setLat('');
      setLng('');
      setClinicaEscolhida(null);
      setClinicasProximas([]);
      setObs('');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao agendar exame.')),
  });

  const atualizarAgendamento = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: AcaoPatch }) => {
      if (!empresaId) throw new Error('Selecione uma empresa.');
      const { data, error } = await supabase
        .from('exames_agendamentos')
        .update(validateTablePayload('exames_agendamentos', patch, 'AdminAgendamentoExamesPage:exames_agendamentos'))
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Agendamento não encontrado ou sem permissão para alterar.');
      return patch.status;
    },
    onSuccess: (status) => {
      toast.success(
        status === 'realizado'
          ? 'Exame marcado como realizado'
          : status === 'cancelado'
            ? 'Agendamento cancelado'
            : 'Exame remarcado'
      );
      qc.invalidateQueries({ queryKey: ['exames-agendamentos'] });
      setAcaoAlvo(null);
      setNovaData('');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao atualizar agendamento.')),
  });

  const kpis = useMemo(() => {
    const total = agendamentos?.length ?? 0;
    const agendados = agendamentos?.filter((a) => a.status === 'agendado').length ?? 0;
    const realizados = agendamentos?.filter((a) => a.status === 'realizado').length ?? 0;
    const proximos7d =
      agendamentos?.filter((a) => {
        const d = new Date(a.data_agendada);
        // eslint-disable-next-line react-hooks/purity
        const now = Date.now();
        return d.getTime() >= now && d.getTime() <= now + 7 * 24 * 3600 * 1000;
      }).length ?? 0;
    return { total, agendados, realizados, proximos7d };
  }, [agendamentos]);

  return (
    <>
      <PageTitle title="Autoagendamento de Exames" description="Agende exames ocupacionais pela clínica mais próxima" />
      <PageLayout
        backTo="/sst"
        title="Autoagendamento de Exames"
        description="Busca por geolocalização (Haversine) na rede credenciada"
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
              <p className="text-label text-muted-foreground">Agendados</p>
            </CardHeader>
            <CardContent>
              <p className="text-data text-primary">{kpis.agendados}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-label text-muted-foreground">Próximos 7 dias</p>
            </CardHeader>
            <CardContent>
              <p className="text-data text-warning">{kpis.proximos7d}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-label text-muted-foreground">Realizados</p>
            </CardHeader>
            <CardContent>
              <p className="text-data text-success">{kpis.realizados}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Agendamentos
            </CardTitle>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" /> Novo agendamento
                </Button>
              </DialogTrigger>
              <DialogContent size="lg" className="max-h-[92vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="pr-8">Novo agendamento por geolocalização</DialogTitle>
                </DialogHeader>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor={idCampo1}>Colaborador *</Label>
                    <Select value={colaboradorId} onValueChange={setColaboradorId}>
                      <SelectTrigger id={idCampo1}>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {colaboradores?.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nome_completo}
                            {c.matricula ? ` — ${c.matricula}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor={idCampo2}>Tipo de exame *</Label>
                    <Select value={tipoExame} onValueChange={setTipoExame}>
                      <SelectTrigger id={idCampo2}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIPOS_EXAME.map((t) => (
                          <SelectItem key={t.v} value={t.v}>
                            {t.l}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor={idCampo3}>Data / hora *</Label>
                    <Input
                      type="datetime-local"
                      value={dataAgendada}
                      onChange={(e) => setDataAgendada(e.target.value)}
                      id={idCampo3}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo4}>Raio de busca (km)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={500}
                      value={raio}
                      onChange={(e) => setRaio(Number(e.target.value))}
                      id={idCampo4}
                    />
                  </div>
                  <div>
                    <Label htmlFor={idCampo5}>Latitude *</Label>
                    <Input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="-23.5505" id={idCampo5} />
                  </div>
                  <div>
                    <Label htmlFor={idCampo6}>Longitude *</Label>
                    <Input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="-46.6333" id={idCampo6} />
                  </div>
                  <div className="md:col-span-2 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={usarLocalizacaoAtual}>
                      <Navigation className="mr-2 h-4 w-4" /> Usar minha localização
                    </Button>
                    <Button type="button" onClick={buscarClinicas} disabled={buscando || !lat || !lng}>
                      {buscando ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <MapPin className="mr-2 h-4 w-4" />
                      )}
                      Buscar clínicas próximas
                    </Button>
                  </div>

                  {clinicasProximas.length > 0 && (
                    <div className="md:col-span-2 border rounded-md">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-8"></TableHead>
                            <TableHead>Clínica</TableHead>
                            <TableHead>Cidade/UF</TableHead>
                            <TableHead>SLA</TableHead>
                            <TableHead className="text-right">Distância</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {clinicasProximas.map((c) => (
                            <TableRow
                              key={c.id}
                              className={`cursor-pointer ${clinicaEscolhida?.id === c.id ? 'bg-primary/10' : ''}`}
                              onClick={() => setClinicaEscolhida(c)}
                            >
                              <TableCell>
                                <input
                                  type="radio"
                                  checked={clinicaEscolhida?.id === c.id}
                                  onChange={() => setClinicaEscolhida(c)}
                                />
                              </TableCell>
                              <TableCell>
                                <div className="font-medium">{c.razao_social}</div>
                                {c.nome_fantasia && (
                                  <div className="text-xs text-muted-foreground">{c.nome_fantasia}</div>
                                )}
                              </TableCell>
                              <TableCell>
                                {c.cidade}/{c.uf}
                              </TableCell>
                              <TableCell>{c.sla_medio_min ? `${c.sla_medio_min} min` : '—'}</TableCell>
                              <TableCell className="text-right font-mono">{c.distancia_km} km</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <Label htmlFor={idCampo7}>Observações</Label>
                    <Input value={obs} onChange={(e) => setObs(e.target.value)} id={idCampo7} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button
                    onClick={() => agendar.mutate()}
                    disabled={agendar.isPending || !colaboradorId || !clinicaEscolhida || !dataAgendada}
                  >
                    {agendar.isPending ? 'Agendando...' : 'Confirmar agendamento'}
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
                titulo="Não foi possível carregar os agendamentos"
                onTentarNovamente={() => void refetch()}
              />
            ) : (agendamentos?.length ?? 0) === 0 ? (
              <EmptyState
                className="py-12"
                icon={CalendarCheck}
                title="Nenhum agendamento ainda"
                description="Os agendamentos de exame aparecem aqui depois de confirmados."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Colaborador</TableHead>
                    <TableHead>Clínica</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Distância</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agendamentos?.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div className="font-medium">{a.colaboradores?.nome_completo ?? '—'}</div>
                        {a.colaboradores?.matricula && (
                          <div className="text-xs text-muted-foreground">{a.colaboradores.matricula}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{a.clinicas_partners?.razao_social ?? '—'}</div>
                        <div className="text-xs text-muted-foreground">
                          {a.clinicas_partners?.cidade}/{a.clinicas_partners?.uf}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {TIPOS_EXAME.find((t) => t.v === a.tipo_exame)?.l ?? a.tipo_exame}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(a.data_agendada).toLocaleString('pt-BR')}</TableCell>
                      <TableCell className="font-mono">{a.distancia_km ? `${a.distancia_km} km` : '—'}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={a.status}
                          tom={a.status === 'cancelado' || a.status === 'faltou' ? 'error' : undefined}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {STATUS_EM_ABERTO.includes(a.status) ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={atualizarAgendamento.isPending}
                              onClick={() => atualizarAgendamento.mutate({ id: a.id, patch: { status: 'realizado' } })}
                            >
                              <CheckCircle2 className="mr-1 h-4 w-4" /> Realizado
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={atualizarAgendamento.isPending}
                              onClick={() => {
                                setNovaData('');
                                setAcaoAlvo({ ag: a, tipo: 'remarcar' });
                              }}
                            >
                              <CalendarClock className="mr-1 h-4 w-4" /> Remarcar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={atualizarAgendamento.isPending}
                              onClick={() => setAcaoAlvo({ ag: a, tipo: 'cancelar' })}
                            >
                              <XCircle className="mr-1 h-4 w-4" /> Cancelar
                            </Button>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!acaoAlvo} onOpenChange={(open) => !open && setAcaoAlvo(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{acaoAlvo?.tipo === 'remarcar' ? 'Remarcar exame' : 'Cancelar agendamento'}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {acaoAlvo?.ag.colaboradores?.nome_completo ?? '—'} —{' '}
              {acaoAlvo ? new Date(acaoAlvo.ag.data_agendada).toLocaleString('pt-BR') : ''}
            </p>
            {acaoAlvo?.tipo === 'remarcar' ? (
              <div>
                <Label htmlFor="nova-data-agendada">Nova data / hora *</Label>
                <Input
                  id="nova-data-agendada"
                  type="datetime-local"
                  value={novaData}
                  onChange={(e) => setNovaData(e.target.value)}
                />
              </div>
            ) : (
              <p className="text-sm">Confirma o cancelamento deste agendamento?</p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setAcaoAlvo(null)}>
                Voltar
              </Button>
              <Button
                variant={acaoAlvo?.tipo === 'cancelar' ? 'destructive' : 'default'}
                disabled={atualizarAgendamento.isPending || (acaoAlvo?.tipo === 'remarcar' && !novaData)}
                onClick={() => {
                  if (!acaoAlvo) return;
                  atualizarAgendamento.mutate({
                    id: acaoAlvo.ag.id,
                    patch:
                      acaoAlvo.tipo === 'remarcar'
                        ? { status: 'reagendado', data_agendada: datetimeLocalToISO(novaData) }
                        : { status: 'cancelado' },
                  });
                }}
              >
                {atualizarAgendamento.isPending
                  ? 'Salvando...'
                  : acaoAlvo?.tipo === 'remarcar'
                    ? 'Confirmar remarcação'
                    : 'Confirmar cancelamento'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageLayout>
    </>
  );
}
