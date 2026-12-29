import { PageTitle } from '@/components/PageTitle';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useState, useMemo, useId } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { competenciaTexto, formatDate } from '@/utils/format';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { Receipt, DollarSign, Building2, Plus, FileText, Shield, Loader2, Zap, Calculator, Key } from 'lucide-react';
import { ObrigacoesKPIs } from '@/components/obrigacoes/ObrigacoesKPIs';
import { GuiasTable, type GuiaTabela } from '@/components/obrigacoes/GuiasTable';
import { FgtsDigitalTable, type FgtsDigitalLinha } from '@/components/obrigacoes/FgtsDigitalTable';
import { FGTSDigitalDashboard } from '@/components/folha/FGTSDigitalDashboard';
import { DctfTable, SefipTable } from '@/components/obrigacoes/DeclaracoesTable';
import { GerarDctfWebDialog } from '@/components/obrigacoes/GerarDctfWebDialog';
import { DarfTab, type DarfIrrfSituacao } from '@/components/obrigacoes/DarfTab';
import { SimuladorWhatIf } from '@/components/folha/SimuladorWhatIf';
import { resumoSimulacao } from '@/components/obrigacoes/simulacaoResumo';
import { validateTablePayload } from '@/schemas/validate';
import { formatDateLocalISO, todayLocalISO } from '@/utils/dateLocal';

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

function gerarCompetencias(): string[] {
  const items: string[] = [];
  const hoje = new Date();
  for (let i = -6; i <= 1; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1);
    items.push(`${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`);
  }
  return items.reverse();
}

export default function ObrigacoesFiscaisPage() {
  const [aba, setAba] = useAbaNaUrl('fgts', [
    'fgts',
    'fgts_digital',
    'inss',
    'dctf',
    'sefip',
    'darf',
    'certificados',
    'simulacoes',
  ]);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const competencias = useMemo(() => gerarCompetencias(), []);
  const [competencia, setCompetencia] = useState(competencias[0]);
  const [openGuia, setOpenGuia] = useState(false);
  const [guiaForm, setGuiaForm] = useState({ tipo: 'fgts', valor: '', vencimento: '' });
  const [gerandoServidor, setGerandoServidor] = useState(false);
  const [openFgtsDigital, setOpenFgtsDigital] = useState(false);
  const [openDctf, setOpenDctf] = useState(false);
  const [gerandoFgtsDigital, setGerandoFgtsDigital] = useState(false);
  const [fgtsDigitalValor, setFgtsDigitalValor] = useState('');

  const {
    data: dctf = [],
    isLoading: l1,
    isError: erroDctf,
    refetch: refazerDctf,
  } = useQuery({
    queryKey: ['dctfweb', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dctfweb_declaracoes')
        .select('*')
        .eq('empresa_id', empresaAtual!.id)
        .order('competencia', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });
  const {
    data: sefip = [],
    isLoading: l2,
    isError: erroSefip,
    refetch: refazerSefip,
  } = useQuery({
    queryKey: ['sefip', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sefip_arquivos')
        .select('*')
        .eq('empresa_id', empresaAtual!.id)
        .order('competencia', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });
  const {
    data: guiasFgts = [],
    isLoading: l3,
    isError: erroGuiasFgts,
    refetch: refazerGuiasFgts,
  } = useQuery({
    queryKey: ['guias-fgts', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('guias_fgts')
        .select('*')
        .eq('empresa_id', empresaAtual!.id)
        .order('competencia', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });
  const {
    data: guiasFgtsDigital = [],
    isLoading: l3b,
    error: erroFgtsDigital,
    refetch: refetchFgtsDigital,
  } = useQuery({
    queryKey: ['guias-fgts-digital', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('guias_fgts_digital')
        .select('id,competencia,tipo,valor_total,vencimento,status,gfd_protocolo,gfd_data_geracao')
        .eq('empresa_id', empresaAtual!.id)
        .order('competencia', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as FgtsDigitalLinha[];
    },
    enabled: !!empresaAtual?.id,
  });
  const {
    data: guiasInss = [],
    isLoading: l4,
    isError: erroGuiasInss,
    refetch: refazerGuiasInss,
  } = useQuery({
    queryKey: ['guias-inss', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('guias_inss')
        .select('*')
        .eq('empresa_id', empresaAtual!.id)
        .order('competencia', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const {
    data: certificados = [],
    isLoading: l5,
    isError: erroCertificados,
    refetch: refazerCertificados,
  } = useQuery({
    queryKey: ['certificados', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('certificados_digitais')
        .select('*')
        .eq('empresa_id', empresaAtual!.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });
  const {
    data: simulacoes = [],
    isLoading: l6,
    isError: erroSimulacoes,
    refetch: refazerSimulacoes,
  } = useQuery({
    queryKey: ['simulacoes-fiscais', empresaAtual?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('simulacoes_fiscais')
        .select('*')
        .eq('empresa_id', empresaAtual!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaAtual?.id,
  });

  const {
    data: darfIrrf,
    isLoading: loadingIrrf,
    isError: erroIrrf,
  } = useQuery({
    queryKey: ['darf-irrf', empresaAtual?.id, competencia],
    queryFn: async (): Promise<{ total: number | null; situacao?: DarfIrrfSituacao }> => {
      const [mes, ano] = competencia.split('/');
      const { data, error } = await supabase
        .from('folhas_pagamento')
        .select('id, status, data_calculo, folha_itens(irrf_mes)')
        .eq('empresa_id', empresaAtual!.id)
        .eq('competencia', `${ano}-${mes}`)
        .eq('tipo', 'mensal')
        .maybeSingle();
      if (error) throw error;
      if (!data) return { total: null, situacao: 'sem_folha' };
      if (data.status === 'aberta' || !data.data_calculo) return { total: null, situacao: 'nao_calculada' };
      // RLS: folha_itens só é legível com pode_gerir_rh; gestor vê o cabeçalho com itens vazios.
      const itens = data.folha_itens ?? [];
      if (itens.length === 0) return { total: null, situacao: 'sem_itens' };
      if (itens.every((i) => i.irrf_mes === null)) return { total: null, situacao: 'nao_calculada' };
      return { total: itens.reduce((acc, i) => acc + Number(i.irrf_mes || 0), 0) };
    },
    enabled: !!empresaAtual?.id,
  });

  const gerarGuia = useMutation({
    mutationFn: async () => {
      const [mes, ano] = competencia.split('/');
      const table: GuiaTabela = guiaForm.tipo === 'fgts' ? 'guias_fgts' : 'guias_inss';
      const { error } = await supabase.from(table).insert(
        validateTablePayload(
          table,
          {
            empresa_id: empresaAtual?.id,
            competencia: `${ano}-${mes}`,
            valor_total: parseFloat(guiaForm.valor) || 0,
            data_vencimento: guiaForm.vencimento || null,
            status: 'gerada',
          },
          'ObrigacoesFiscaisPage:table'
        )
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guias-fgts'] });
      qc.invalidateQueries({ queryKey: ['guias-inss'] });
      setOpenGuia(false);
      setGuiaForm({ tipo: 'fgts', valor: '', vencimento: '' });
      toast.success('Guia gerada com sucesso!');
    },
    onError: () => toast.error('Erro ao gerar guia'),
  });

  /**
   * Guia escolhida para baixa (E118) — guarda a ORIGEM, o id e o que o resumo
   * do diálogo mostra. A baixa só é gravada depois da confirmação.
   */
  const [baixaAlvo, setBaixaAlvo] = useState<BaixaAlvo | null>(null);

  const escolherBaixaFgtsOuInss = (id: string, tabela: GuiaTabela) => {
    const guia = (tabela === 'guias_fgts' ? guiasFgts : guiasInss).find((g) => g.id === id);
    setBaixaAlvo({
      origem: tabela,
      id,
      competencia: guia?.competencia ?? null,
      valor: guia?.valor_total ?? null,
      vencimento: guia?.data_vencimento ?? null,
    });
  };

  const escolherBaixaFgtsDigital = (id: string) => {
    const guia = guiasFgtsDigital.find((g) => g.id === id);
    setBaixaAlvo({
      origem: 'guias_fgts_digital',
      id,
      competencia: guia?.competencia ?? null,
      valor: guia?.valor_total ?? null,
      vencimento: guia?.vencimento ?? null,
    });
  };

  const marcarPaga = useMutation({
    mutationFn: async ({ id, tabela }: { id: string; tabela: GuiaTabela }) => {
      // `.select('id')` devolve as linhas efetivamente alteradas: sem isso a
      // confirmação de baixa aparecia mesmo quando o RLS não deixava nenhuma
      // linha elegível (0 linhas alteradas, `error` nulo).
      const { data, error } = await supabase
        .from(tabela)
        .update(
          validateTablePayload(
            tabela,
            { status: 'paga', data_pagamento: new Date().toISOString() },
            'ObrigacoesFiscaisPage:tabela'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(
          'Nenhuma guia foi atualizada: sem permissão de escrita nesta guia ou ela já não pertence a esta empresa.'
        );
      }
      return data[0];
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guias-fgts'] });
      qc.invalidateQueries({ queryKey: ['guias-inss'] });
      toast.success('Guia marcada como paga!');
    },
    // Mesmo aviso de `marcarPagaFgtsDigital`: sem ele a falha de baixa era muda.
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao marcar guia como paga.')),
  });

  const marcarPagaFgtsDigital = useMutation({
    mutationFn: async (id: string) => {
      // `.select('id')` devolve as linhas efetivamente alteradas. Sem isso a
      // confirmação de baixa aparecia mesmo quando o RLS não deixava nenhuma
      // linha elegível (0 linhas alteradas, `error` nulo).
      const { data, error } = await supabase
        .from('guias_fgts_digital')
        .update({ status: 'paga' })
        .eq('id', id)
        .eq('empresa_id', empresaAtual!.id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(
          'Nenhuma guia foi atualizada: sem permissão de escrita nesta guia ou ela já não pertence a esta empresa.'
        );
      }
      return data[0];
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guias-fgts-digital'] });
      toast.success('Guia FGTS Digital marcada como paga!');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao marcar guia como paga.')),
  });

  /**
   * Emite uma guia FGTS Digital de verdade pela edge `fgts-digital` (tabela
   * `guias_fgts_digital` + `fgts_digital_logs`, com protocolo GFD e hash
   * SHA-256 para auditoria). Distinto de `gerarGuiasServidor`, que calcula
   * guias em `guias_fgts`/`guias_inss` — aquela rota não grava a guia GFD.
   *
   * O valor vem do total de FGTS apurado na competência selecionada; se não
   * houver apuração, o usuário informa o valor no diálogo.
   */
  const gerarFgtsDigital = async (valorCentavos: number) => {
    if (!empresaAtual?.id) return;
    const [mes, ano] = competencia.split('/');
    // Vencimento do FGTS Digital: dia 20 do mês seguinte à competência; se cair
    // em fim de semana/prorrogação legal, o próprio usuário ajusta no diálogo.
    const venc = new Date(Number(ano), Number(mes), 20);
    if (venc < new Date()) {
      toast.error('Vencimento já passou para esta competência. Selecione uma competência em aberto.');
      return;
    }
    setGerandoFgtsDigital(true);
    try {
      const { data: r } = await edgeFunctionsService.gerarGuiaFgtsDigital({
        empresaId: empresaAtual.id,
        competencia: `${ano}-${mes}`,
        tipo: 'mensal',
        valorTotalCentavos: valorCentavos,
        vencimento: formatDateLocalISO(venc),
      });
      qc.invalidateQueries({ queryKey: ['guias-fgts-digital'] });
      toast.success(
        `Guia FGTS Digital registrada — identificador interno ${r?.protocolo ?? 'registrado'}. Este é o lançamento interno de RH; a guia pagável é emitida por você no portal FGTS Digital.`
      );
      setOpenFgtsDigital(false);
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Erro ao gerar guia FGTS Digital.'));
    } finally {
      setGerandoFgtsDigital(false);
    }
  };

  const gerarGuiasServidor = async () => {
    if (!empresaAtual?.id) return;
    setGerandoServidor(true);
    try {
      const [mes, ano] = competencia.split('/');
      // gerarGuias devolve o RetryResult de retryWithIdempotency: o corpo da edge vem em `.data`.
      const { data: r } = (await edgeFunctionsService.gerarGuias({
        empresaId: empresaAtual.id,
        competencia: `${ano}-${mes}`,
        tipo: 'todos',
      })) as {
        data?: {
          guias?: unknown[];
          duplicatas_bloqueadas?: string[];
          nao_persistidas?: { tipo: string }[];
        } | null;
      };
      qc.invalidateQueries({ queryKey: ['guias-fgts'] });
      qc.invalidateQueries({ queryKey: ['guias-inss'] });
      const geradas = r?.guias?.length ?? 0;
      const duplicadas = r?.duplicatas_bloqueadas ?? [];
      if (geradas > 0) {
        toast.success(
          `${geradas} guia(s) calculada(s) — lançamento interno de RH, sem código de barras; a guia pagável é emitida por você no portal do órgão.` +
            (duplicadas.length ? ` Já existiam: ${duplicadas.join(', ')}` : '')
        );
      } else {
        toast.info(
          duplicadas.length
            ? `Nenhuma guia nova; já existentes nesta competência: ${duplicadas.join(', ')}`
            : 'Nenhuma guia nova gerada.'
        );
      }
      // A edge só calcula (não grava) tipos sem tabela no banco, hoje o DARF.
      const naoSalvas = r?.nao_persistidas ?? [];
      if (naoSalvas.length) {
        toast.warning(
          `${naoSalvas.map((g) => g.tipo).join(', ')} calculado, mas não salvo: sem tabela de DARF no banco.`
        );
      }
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Erro ao gerar guias.'));
    } finally {
      setGerandoServidor(false);
    }
  };

  const totalFgts = guiasFgts.reduce((acc, g) => acc + (g.valor_total || 0), 0);
  // O diálogo da guia mensal precisa do total DA COMPETÊNCIA, não do histórico:
  // somar todas as guias sugeria a um mês o valor de vários.
  const totalFgtsCompetencia = useMemo(() => {
    // O seletor usa MM/AAAA; as guias gravam AAAA-MM (gerar-guias e a edge
    // fgts-digital). Comparar direto excluía todas as guias do mês.
    const [mes, ano] = competencia.split('/');
    const competenciaIso = `${ano}-${mes}`;
    return guiasFgts.filter((g) => g.competencia === competenciaIso).reduce((acc, g) => acc + (g.valor_total || 0), 0);
  }, [guiasFgts, competencia]);
  const totalInss = guiasInss.reduce((acc, g) => acc + (g.valor_total || 0), 0);
  const hoje = todayLocalISO();
  const guiasVencidas = [...guiasFgts, ...guiasInss].filter(
    (g) => g.status !== 'paga' && g.data_vencimento && g.data_vencimento < hoje
  ).length;

  return (
    <>
      <PageTitle title="Obrigações Fiscais" description="Gestão de obrigações fiscais trabalhistas" />
      <PageLayout
        title="Obrigações Fiscais"
        description="DCTFWeb, SEFIP, Guias FGTS, INSS e DARF"
        icon={<Receipt className="h-5 w-5 text-primary-foreground" />}
        gradient="from-warning to-primary"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={competencia} onValueChange={setCompetencia}>
              <SelectTrigger className="w-[130px] rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {competencias.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              className="rounded-xl font-body gap-1.5"
              onClick={gerarGuiasServidor}
              disabled={gerandoServidor}
            >
              {gerandoServidor ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              <span className="hidden sm:inline">Auto</span>
            </Button>
            <Dialog open={openGuia} onOpenChange={setOpenGuia}>
              <DialogTrigger asChild>
                <Button className="rounded-xl font-body">
                  <Plus className="mr-2 h-4 w-4" />
                  Gerar Guia
                </Button>
              </DialogTrigger>
              <DialogContent className="rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Gerar Guia de Recolhimento</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label className="font-body" htmlFor={`tipo-label-${uid}`}>
                      Tipo
                    </Label>
                    <Select value={guiaForm.tipo} onValueChange={(v) => setGuiaForm((p) => ({ ...p, tipo: v }))}>
                      <SelectTrigger className="rounded-xl" id={`tipo-label-${uid}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fgts">FGTS (GRF)</SelectItem>
                        <SelectItem value="inss">GPS / INSS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`compet-ncia-label-${uid}`}>
                      Competência
                    </Label>
                    <Input value={competencia} disabled className="rounded-xl" id={`compet-ncia-label-${uid}`} />
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`valor-r-label-${uid}`}>
                      Valor (R$)
                    </Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={guiaForm.valor}
                      onChange={(e) => setGuiaForm((p) => ({ ...p, valor: e.target.value }))}
                      placeholder="0,00"
                      className="rounded-xl"
                      id={`valor-r-label-${uid}`}
                    />
                  </div>
                  <div>
                    <Label className="font-body" htmlFor={`data-de-vencimento-label-${uid}`}>
                      Data de Vencimento
                    </Label>
                    <Input
                      type="date"
                      value={guiaForm.vencimento}
                      onChange={(e) => setGuiaForm((p) => ({ ...p, vencimento: e.target.value }))}
                      className="rounded-xl"
                      id={`data-de-vencimento-label-${uid}`}
                    />
                  </div>
                  <Button
                    className="w-full rounded-xl "
                    onClick={() => gerarGuia.mutate()}
                    disabled={!guiaForm.valor || gerarGuia.isPending}
                  >
                    {gerarGuia.isPending ? 'Gerando...' : 'Gerar Guia'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        }
      >
        <ObrigacoesKPIs
          dctfCount={dctf.length}
          sefipCount={sefip.length}
          totalFgts={formatCurrency(totalFgts)}
          totalInss={formatCurrency(totalInss)}
          guiasVencidas={guiasVencidas}
        />

        {l1 || l2 || l3 || l4 || l5 || l6 ? (
          <div className="flex justify-center p-12">
            <Spinner size="lg" />
          </div>
        ) : erroDctf && erroSefip && erroGuiasFgts && erroGuiasInss && erroCertificados && erroSimulacoes ? (
          <EstadoErroConsulta
            titulo="Não foi possível carregar as obrigações fiscais"
            onTentarNovamente={() => {
              void refazerDctf();
              void refazerSefip();
              void refazerGuiasFgts();
              void refazerGuiasInss();
              void refazerCertificados();
              void refazerSimulacoes();
            }}
          />
        ) : (
          <Tabs value={aba} onValueChange={setAba}>
            {' '}
            <TabsList className="mb-4">
              <TabsTrigger value="fgts" className="font-body">
                <DollarSign className="h-4 w-4 mr-1" />
                FGTS
              </TabsTrigger>
              <TabsTrigger value="fgts_digital" className="font-body">
                <Zap className="h-4 w-4 mr-1" />
                FGTS Digital
              </TabsTrigger>
              <TabsTrigger value="inss" className="font-body">
                <Building2 className="h-4 w-4 mr-1" />
                INSS / GPS
              </TabsTrigger>
              <TabsTrigger value="dctf" className="font-body">
                <FileText className="h-4 w-4 mr-1" />
                DCTFWeb
              </TabsTrigger>
              <TabsTrigger value="sefip" className="font-body">
                <Receipt className="h-4 w-4 mr-1" />
                SEFIP
              </TabsTrigger>
              <TabsTrigger value="darf" className="font-body">
                <Shield className="h-4 w-4 mr-1" />
                DARF / IRRF
              </TabsTrigger>
              <TabsTrigger value="certificados" className="font-body">
                <Key className="h-4 w-4 mr-1" />
                Certificados
              </TabsTrigger>
              <TabsTrigger value="simulacoes" className="font-body">
                <Calculator className="h-4 w-4 mr-1" />
                Simulações
              </TabsTrigger>
            </TabsList>
            <TabsContent value="fgts">
              <GuiasTable
                guias={guiasFgts}
                tabela="guias_fgts"
                emptyMessage="Nenhuma guia FGTS gerada"
                onMarcarPaga={escolherBaixaFgtsOuInss}
              />
            </TabsContent>
            <TabsContent value="fgts_digital">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <p className="text-sm font-body text-muted-foreground">
                    Guia FGTS Digital (GFD) emitida pela edge <code className="font-mono">fgts-digital</code>, com
                    protocolo e hash SHA-256 para auditoria.
                  </p>
                  <Dialog open={openFgtsDigital} onOpenChange={setOpenFgtsDigital}>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="rounded-xl">
                        <Plus className="h-4 w-4 mr-1" />
                        Registrar guia GFD
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="rounded-2xl">
                      <DialogHeader>
                        <DialogTitle>Registrar guia FGTS Digital</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor={`compet-ncia-label-2-${uid}`}>Competência</Label>
                          <p className="font-body text-sm text-muted-foreground" id={`compet-ncia-label-2-${uid}`}>
                            {competencia}
                          </p>
                        </div>
                        <div>
                          <Label htmlFor="fgd-valor">Valor total (R$)</Label>
                          <Input
                            id="fgd-valor"
                            inputMode="decimal"
                            placeholder="0,00"
                            value={fgtsDigitalValor}
                            onChange={(e) => setFgtsDigitalValor(e.target.value)}
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            {totalFgtsCompetencia > 0
                              ? `Total de FGTS apurado em ${competencia}: ${formatCurrency(totalFgtsCompetencia)} em guias FGTS.`
                              : `Sem guias FGTS apuradas para ${competencia}. Informe o valor manualmente.`}
                          </p>
                        </div>
                        <Button
                          className="w-full rounded-xl"
                          disabled={gerandoFgtsDigital || !(Number(fgtsDigitalValor.replace(',', '.')) > 0)}
                          onClick={() => {
                            const reais = Number(fgtsDigitalValor.replace(',', '.'));
                            void gerarFgtsDigital(Math.round(reais * 100));
                          }}
                        >
                          {gerandoFgtsDigital ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Emitindo…
                            </>
                          ) : (
                            'Registrar guia'
                          )}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
                {l3b ? (
                  <div className="flex justify-center p-8">
                    <Spinner />
                  </div>
                ) : erroFgtsDigital ? (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4">
                    <p className="font-body text-sm text-destructive">
                      Falha ao carregar as guias FGTS Digital desta empresa. Isso não significa que não existam guias.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 rounded-xl"
                      onClick={() => void refetchFgtsDigital()}
                    >
                      Tentar novamente
                    </Button>
                  </div>
                ) : (
                  <>
                    <FGTSDigitalDashboard
                      empresaId={empresaAtual?.id ?? ''}
                      competencia={competencia}
                      guias={guiasFgtsDigital}
                      totalApurado={totalFgtsCompetencia}
                      onSync={() => {
                        void refetchFgtsDigital();
                        qc.invalidateQueries({ queryKey: ['guias-fgts'] });
                      }}
                    />
                    <FgtsDigitalTable
                      guias={guiasFgtsDigital}
                      emptyMessage="Nenhuma guia FGTS Digital emitida nesta empresa"
                      onMarcarPaga={escolherBaixaFgtsDigital}
                    />
                  </>
                )}
              </div>
            </TabsContent>
            <TabsContent value="inss">
              <GuiasTable
                guias={guiasInss}
                tabela="guias_inss"
                emptyMessage="Nenhuma guia INSS gerada"
                onMarcarPaga={escolherBaixaFgtsOuInss}
              />
            </TabsContent>
            <TabsContent value="dctf">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <p className="text-sm text-muted-foreground font-body">
                    Declaração da competência com os débitos de INSS/IRRF. Lançamento interno de RH — a transmissão à
                    Receita continua no portal.
                  </p>
                  <Button
                    variant="outline"
                    className="rounded-xl font-body gap-1.5"
                    data-testid="abrir-gerar-dctf"
                    onClick={() => setOpenDctf(true)}
                    disabled={!empresaAtual?.id}
                  >
                    <FileText className="h-4 w-4" />
                    Gerar DCTFWeb
                  </Button>
                </div>
                <DctfTable data={dctf} />
              </div>
            </TabsContent>
            <TabsContent value="sefip">
              <SefipTable data={sefip} />
            </TabsContent>
            <TabsContent value="darf">
              <DarfTab
                totalIrrf={darfIrrf?.total ?? null}
                situacao={darfIrrf?.situacao}
                competencia={competencia}
                isLoading={loadingIrrf}
                isError={erroIrrf}
              />
            </TabsContent>
            <TabsContent value="certificados">
              <div className="grid gap-4 md:grid-cols-2">
                {certificados.length === 0 ? (
                  <div className="col-span-2 p-12 text-center border border-dashed rounded-2xl text-muted-foreground italic">
                    Nenhum certificado digital cadastrado
                  </div>
                ) : (
                  certificados.map((c) => (
                    <Card key={c.id} className="overflow-hidden">
                      <CardContent className="p-4 flex items-center justify-between">
                        <div className="flex gap-4">
                          <div
                            className={`p-2 rounded-xl ${c.ativo ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}
                          >
                            <Key className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-sm">{c.subject}</h4>
                            <p className="text-xs text-muted-foreground">
                              Vencimento: {c.valid_to ? new Date(c.valid_to).toLocaleDateString('pt-BR') : '—'}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={c.ativo ? 'outline' : 'secondary'}
                          className={c.ativo ? 'text-success border-success/30' : ''}
                        >
                          {c.ativo ? 'Ativo' : 'Inativo'}
                        </Badge>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>
            <TabsContent value="simulacoes">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="font-semibold text-lg">Simulações Fiscais</h3>
                  <p className="text-sm text-muted-foreground">
                    Análise de impacto "What-If" para cenários tributários
                  </p>
                </div>
                <SimuladorWhatIf onSaved={() => qc.invalidateQueries({ queryKey: ['simulacoes-fiscais'] })} />
              </div>
              <div className="space-y-4">
                {simulacoes.length === 0 ? (
                  <div className="p-12 text-center border border-dashed rounded-2xl text-muted-foreground italic">
                    Nenhuma simulação realizada
                  </div>
                ) : (
                  simulacoes.map((s) => {
                    const resumo = resumoSimulacao(s.resultado);
                    return (
                      <Card key={s.id} className="hover:border-primary/30 transition-colors">
                        <CardContent className="p-4 flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold">{s.titulo}</h4>
                            <p className="text-sm text-muted-foreground">{s.descricao}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground mb-1">{resumo.rotulo}</p>
                            <p className="text-lg font-bold text-primary font-display">
                              {formatCurrency(resumo.valor)}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </TabsContent>
          </Tabs>
        )}
        <GerarDctfWebDialog
          open={openDctf}
          onOpenChange={setOpenDctf}
          competencia={competencia}
          empresaId={empresaAtual?.id}
          totalFgtsCompetencia={totalFgtsCompetencia}
          onGerada={() => qc.invalidateQueries({ queryKey: ['dctfweb'] })}
        />

        <ConfirmDialog
          trigger={<span className="hidden" aria-hidden="true" />}
          titulo={
            baixaAlvo
              ? `Marcar a guia de ${competenciaTexto(baixaAlvo.competencia)} como paga?`
              : 'Marcar a guia como paga?'
          }
          descricao={
            baixaAlvo
              ? `Valor ${baixaAlvo.valor === null || baixaAlvo.valor === undefined ? '—' : formatCurrency(Number(baixaAlvo.valor))} · vencimento ${
                  baixaAlvo.vencimento ? formatDate(baixaAlvo.vencimento) : '—'
                }. A baixa não pode ser desfeita por esta tela.${
                  baixaAlvo.origem === 'guias_fgts_digital' ? '' : ' O pagamento fica com a data de hoje.'
                }`
              : ''
          }
          textoConfirmar="Marcar como paga"
          textoCancelar="Voltar"
          reversivel
          pendente={!!baixaAlvo && (marcarPaga.isPending || marcarPagaFgtsDigital.isPending)}
          abertoExterno={!!baixaAlvo}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setBaixaAlvo(null);
          }}
          onConfirm={async () => {
            if (!baixaAlvo) return;
            if (baixaAlvo.origem === 'guias_fgts_digital') {
              await marcarPagaFgtsDigital.mutateAsync(baixaAlvo.id);
            } else {
              await marcarPaga.mutateAsync({ id: baixaAlvo.id, tabela: baixaAlvo.origem });
            }
            setBaixaAlvo(null);
          }}
        />
      </PageLayout>
    </>
  );
}

/** Guia escolhida para baixa: origem (tabela), id e o resumo lido do diálogo. */
type BaixaAlvo = {
  origem: GuiaTabela | 'guias_fgts_digital';
  id: string;
  competencia: string | null;
  valor: number | string | null;
  vencimento: string | null;
};
