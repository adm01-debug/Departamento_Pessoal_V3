import { PageTitle } from '@/components/PageTitle';
import { useState, useMemo, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth, useEmpresa } from '@/contexts';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { formatDateLocalISO, dataLocal } from '@/utils/dateLocal';
import { validateTablePayload } from '@/schemas/validate';
import { Shield, Plus } from 'lucide-react';
import {
  SSTKPIs,
  SSTExamesTab,
  SSTEPIsTab,
  SSTProgramasTab,
  SSTRiscosTab,
  SSTNRsTab,
  SSTIncidentesTab,
  SSTDocumentosTecnicosTab,
} from '@/components/sst';
import { GerarPgrButton } from '@/components/sst/GerarPgrButton';
import { GerarLtcatOsButton } from '@/components/sst/GerarLtcatOsButton';
import type { AsoComColaborador } from '@/types/entities';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';

const RISCO_LEVELS = [
  { label: 'Trivial', value: 1 },
  { label: 'Tolerável', value: 2 },
  { label: 'Moderado', value: 3 },
  { label: 'Substancial', value: 4 },
  { label: 'Intolerável', value: 5 },
];

export default function SSTPage() {
  const [aba, setAba] = useAbaNaUrl('exames', [
    'exames',
    'epis',
    'programas',
    'riscos',
    'nrs',
    'documentos',
    'incidentes',
  ]);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresa();
  // PGR e OS/LTCAT passam a ser gravados só por RH/admin no servidor
  // (supabase/functions/_shared/authz.ts); esconder de quem levaria 403.
  const { isAdmin, hasRole } = useAuth();
  const podeGerirSst = isAdmin || hasRole('rh');
  const qc = useQueryClient();
  const [openIncidente, setOpenIncidente] = useState(false);
  const [incidenteForm, setIncidenteForm] = useState({
    tipo: 'quase_acidente',
    descricao: '',
    local: '',
    gravidade: '3',
  });

  const registrarIncidente = useMutation({
    mutationFn: async () => {
      if (!empresaAtual?.id) throw new Error('Selecione uma empresa.');
      if (!incidenteForm.local.trim() || !incidenteForm.descricao.trim()) {
        throw new Error('Informe o local e a descrição do incidente.');
      }
      const { error } = await supabase.from('sst_incidentes').insert(
        validateTablePayload(
          'sst_incidentes',
          {
            empresa_id: empresaAtual.id,
            tipo: incidenteForm.tipo,
            local: incidenteForm.local.trim(),
            gravidade: Number(incidenteForm.gravidade),
            descricao: incidenteForm.descricao.trim(),
          },
          'SSTPage:sst_incidentes'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Incidente registrado!');
      qc.invalidateQueries({ queryKey: ['sst_incidentes'] });
      qc.invalidateQueries({ queryKey: ['sst_kpi_incidentes'] });
      setOpenIncidente(false);
      setIncidenteForm({ tipo: 'quase_acidente', descricao: '', local: '', gravidade: '3' });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao registrar incidente.')),
  });

  const {
    data: asos = [],
    isLoading: loadAsos,
    isError: erroAsos,
    refetch: refazerAsos,
  } = useQuery({
    queryKey: ['sst_asos', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('asos')
        .select('*, colaborador:colaboradores(nome_completo, departamento)')
        .eq('empresa_id', empresaAtual!.id)
        .order('data_validade', { ascending: true });
      if (error) throw error;
      return (data ?? []) as AsoComColaborador[];
    },
  });

  const {
    data: epis = [],
    isError: erroEpis,
    refetch: refazerEpis,
  } = useQuery({
    queryKey: ['sst_epis', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from('epis').select('*').eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: entregas = [] } = useQuery({
    queryKey: ['sst_entregas', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('epis_entregas')
        .select('*, colaborador:colaboradores_publicos(nome_completo), epi:epis(nome, ca)')
        .order('data_entrega', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
  });

  // testes-qua-1285: `new Date()` dentro do useMemo com deps [asos] congelava o
  // "hoje" na primeira renderização — com a aba aberta, um ASO que vencia no dia
  // continuava "válido" e um que venceu não aparecia em "vencidos". O dia entra
  // nas dependências para o cálculo reagir à meia-noite.
  const diaDeHoje = formatDateLocalISO(new Date());
  const stats = useMemo(() => {
    const hoje = new Date(`${diaDeHoje}T00:00:00`);
    const em30dias = new Date(hoje.getTime() + 30 * 24 * 60 * 60 * 1000);
    const vencidos = asos.filter((a) => a.data_validade && dataLocal(a.data_validade) < hoje).length;
    const vencendo = asos.filter((a) => {
      if (!a.data_validade) return false;
      const dv = dataLocal(a.data_validade);
      return dv >= hoje && dv <= em30dias;
    }).length;
    const validos = asos.filter((a) => a.data_validade && dataLocal(a.data_validade) > em30dias).length;
    const tipoMap = new Map<string, number>();
    asos.forEach((a) => tipoMap.set(a.tipo, (tipoMap.get(a.tipo) || 0) + 1));
    const porTipo = Array.from(tipoMap.entries()).map(([name, value]) => ({ name, value }));
    const deptMap = new Map<string, number>();
    asos.forEach((a) => {
      const dept = a.colaborador?.departamento || 'Sem Depto';
      deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
    });
    const porDepartamento = Array.from(deptMap.entries()).map(([name, value]) => ({ name, value }));
    return { vencidos, vencendo, validos, porTipo, porDepartamento };
  }, [asos, diaDeHoje]);

  return (
    <>
      <PageTitle title="SST" description="Saúde e Segurança do Trabalho" />
      <PageLayout
        title="Saúde e Segurança do Trabalho"
        description="Exames, EPIs, riscos, NRs, programas e incidentes"
        icon={<Shield className="h-5 w-5 text-primary-foreground" />}
        gradient="from-success to-info"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {podeGerirSst && (
              <>
                <GerarPgrButton />
                <GerarLtcatOsButton />
              </>
            )}
            <Dialog open={openIncidente} onOpenChange={setOpenIncidente}>
              <DialogTrigger asChild>
                <Button className="rounded-xl font-body">
                  <Plus className="mr-2 h-4 w-4" />
                  Registrar Incidente
                </Button>
              </DialogTrigger>
              <DialogContent className="rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Registrar Incidente / Quase Acidente</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label className="font-body" htmlFor={`tipo-label-${uid}`}>
                      Tipo
                    </Label>
                    <Select
                      value={incidenteForm.tipo}
                      onValueChange={(v) => setIncidenteForm((p) => ({ ...p, tipo: v }))}
                    >
                      <SelectTrigger className="rounded-xl" id={`tipo-label-${uid}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="quase_acidente">Quase Acidente</SelectItem>
                        <SelectItem value="acidente_leve">Acidente Leve</SelectItem>
                        <SelectItem value="acidente_grave">Acidente Grave</SelectItem>
                        <SelectItem value="doenca_ocupacional">Doença Ocupacional</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`local-label-${uid}`}>
                      Local
                    </Label>
                    <Input
                      value={incidenteForm.local}
                      onChange={(e) => setIncidenteForm((p) => ({ ...p, local: e.target.value }))}
                      placeholder="Ex: Galpão 2, Setor B"
                      className="rounded-xl"
                      id={`local-label-${uid}`}
                    />
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`gravidade-1-5-label-${uid}`}>
                      Gravidade (1-5)
                    </Label>
                    <Select
                      value={incidenteForm.gravidade}
                      onValueChange={(v) => setIncidenteForm((p) => ({ ...p, gravidade: v }))}
                    >
                      <SelectTrigger className="rounded-xl" id={`gravidade-1-5-label-${uid}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RISCO_LEVELS.map((r) => (
                          <SelectItem key={r.value} value={String(r.value)}>
                            {r.value} — {r.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`descri-o-detalhada-label-${uid}`}>
                      Descrição detalhada
                    </Label>
                    <Textarea
                      value={incidenteForm.descricao}
                      onChange={(e) => setIncidenteForm((p) => ({ ...p, descricao: e.target.value }))}
                      className="rounded-xl"
                      rows={4}
                      id={`descri-o-detalhada-label-${uid}`}
                    />
                  </div>
                  <Button
                    className="w-full rounded-xl"
                    disabled={registrarIncidente.isPending}
                    onClick={() => registrarIncidente.mutate()}
                  >
                    {registrarIncidente.isPending ? 'Registrando...' : 'Registrar Incidente'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        }
      >
        <SSTKPIs
          validos={stats.validos}
          vencendo={stats.vencendo}
          vencidos={stats.vencidos}
          totalEpis={epis.length}
          totalEntregas={entregas.length}
        />

        <Tabs value={aba} onValueChange={setAba}>
          <TabsList className="mb-4">
            <TabsTrigger value="exames" className="font-body">
              🩺 Exames
            </TabsTrigger>
            <TabsTrigger value="epis" className="font-body">
              🦺 EPIs
            </TabsTrigger>
            <TabsTrigger value="programas" className="font-body">
              📋 Programas
            </TabsTrigger>
            <TabsTrigger value="riscos" className="font-body">
              ⚠️ Riscos
            </TabsTrigger>
            <TabsTrigger value="nrs" className="font-body">
              📑 NRs
            </TabsTrigger>
            <TabsTrigger value="documentos" className="font-body">
              📄 OS e LTCAT
            </TabsTrigger>
            <TabsTrigger value="incidentes" className="font-body">
              🚨 Incidentes
            </TabsTrigger>
          </TabsList>
          <TabsContent value="exames">
            <SSTExamesTab
              asos={asos}
              porTipo={stats.porTipo}
              porDepartamento={stats.porDepartamento}
              isLoading={loadAsos}
              isError={erroAsos}
              onTentarNovamente={() => void refazerAsos()}
            />
          </TabsContent>
          <TabsContent value="epis">
            {erroEpis ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar os EPIs"
                onTentarNovamente={() => void refazerEpis()}
              />
            ) : (
              <SSTEPIsTab epis={epis} entregas={entregas} />
            )}
          </TabsContent>
          <TabsContent value="programas">
            <SSTProgramasTab />
          </TabsContent>
          <TabsContent value="riscos">
            <SSTRiscosTab />
          </TabsContent>
          <TabsContent value="nrs">
            <SSTNRsTab />
          </TabsContent>
          <TabsContent value="documentos">
            <SSTDocumentosTecnicosTab />
          </TabsContent>
          <TabsContent value="incidentes">
            <SSTIncidentesTab />
          </TabsContent>
        </Tabs>
      </PageLayout>
    </>
  );
}
