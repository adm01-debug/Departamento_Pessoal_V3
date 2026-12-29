import { StatusBadge } from '@/components/ui/status-badge';
import { rotulo } from '@/constants/rotulos';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookOpen, History, Download, Zap, RefreshCcw, Table as TableIcon, Loader2 } from 'lucide-react';
import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { contabilidadeService, folhaService } from '@/services';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { competenciaTexto, formatDate } from '@/utils/format';
import { ProvisoesTab } from '@/components/contabilidade/ProvisoesTab';
import { loggerService } from '@/services/loggerService';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
export default function ContabilidadePage() {
  const [aba, setAba] = useAbaNaUrl('lancamentos', ['lancamentos', 'plano', 'provisoes']);
  const { empresaAtual } = useEmpresas();
  /** Espelha `contabil_lancamentos` (campos opcionais = nem sempre projetados) */
  interface Lancamento {
    id: string;
    data?: string;
    data_lancamento?: string;
    descricao?: string;
    valor?: number;
    tipo?: string;
    status?: string;
    /** join com plano de contas */
    conta_debito?: { codigo?: string; nome?: string } | null;
    conta_credito?: { codigo?: string; nome?: string } | null;
  }
  /** Espelha `contabil_plano_contas` */
  interface PlanoConta {
    id: string;
    codigo?: string;
    descricao?: string;
    nome?: string;
    tipo?: string;
    natureza?: string;
  }
  /** Resumo de folha para seleção */
  interface FolhaResumo {
    id: string;
    competencia?: string;
    total?: number;
    status?: string;
  }

  const [processing, setProcessing] = useState(false);
  const [selectedFolha, setSelectedFolha] = useState('');

  const empresaId = empresaAtual?.id;

  // Data fetching declarativo: cache por empresa (tenant-scoped), sem efeitos manuais.
  const contabilQuery = useQuery({
    queryKey: ['contabilidade', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const [lan, pla, fls] = await Promise.all([
        contabilidadeService.listLancamentos(empresaId!),
        contabilidadeService.listPlanoContas(empresaId!),
        folhaService.list(),
      ]);
      return {
        lancamentos: (lan ?? []) as Lancamento[],
        planoContas: (pla ?? []) as PlanoConta[],
        folhas: (fls ?? []) as FolhaResumo[],
      };
    },
  });

  if (contabilQuery.error) {
    loggerService.error(
      'Erro ao carregar dados contábeis',
      { empresaId },
      contabilQuery.error instanceof Error ? contabilQuery.error : new Error(String(contabilQuery.error))
    );
  }

  const EMPTY_LAN: Lancamento[] = useMemo(() => [], []);
  const EMPTY_PLA: PlanoConta[] = useMemo(() => [], []);
  const EMPTY_FLS: FolhaResumo[] = useMemo(() => [], []);
  const lancamentos = contabilQuery.data?.lancamentos ?? EMPTY_LAN;
  const planoContas = contabilQuery.data?.planoContas ?? EMPTY_PLA;
  const folhas = contabilQuery.data?.folhas ?? EMPTY_FLS;
  const loading = contabilQuery.isPending && !!empresaId;
  const statusSped =
    loading || contabilQuery.isError || !empresaId
      ? '—'
      : lancamentos.length === 0
        ? 'Sem lançamentos'
        : lancamentos.length === 1
          ? '1 lançamento para exportar'
          : `${lancamentos.length} lançamentos para exportar`;

  const loadData = () => {
    void contabilQuery.refetch();
  };

  const gerarLancamentos = async () => {
    if (!selectedFolha) {
      toast.warning('Selecione uma folha de pagamento');
      return;
    }

    try {
      setProcessing(true);
      await contabilidadeService.gerarLancamentosFolha(empresaAtual!.id, selectedFolha);
      toast.success('Lançamentos contábeis gerados com sucesso');
      loadData();
    } catch (error) {
      toast.error(safeErrorMessage(error, 'Erro ao gerar lançamentos contábeis.'));
    } finally {
      setProcessing(false);
    }
  };

  const exportarSPED = async () => {
    try {
      const content = await contabilidadeService.exportarSPED(empresaAtual!.id);
      const blob = new Blob([content], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SPED_CONTABIL_${new Date().getFullYear()}.txt`;
      a.click();
      // Trilha LGPD — o SPED carrega lançamentos de folha com dados de colaboradores.
      void registrarAcessoPII('lancamentos_contabeis', 'export', {
        empresaId: empresaAtual!.id,
        registroId: selectedFolha || null,
      });
      toast.success('Arquivo SPED exportado com sucesso');
    } catch (error) {
      toast.error('Erro ao exportar SPED');
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <>
      <PageTitle title="Contabilidade" description="Integração Contábil e SPED" />
      <PageLayout
        title="Contabilidade"
        description="Conciliação, Plano de Contas e SPED ECD"
        icon={<BookOpen className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-primary-glow"
      >
        <div className="grid grid-cols-1 gap-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="space-y-1">
              <h3 className="text-lg font-display font-semibold">Conciliação Automática</h3>
              <p className="text-sm text-muted-foreground">Converta sua folha em lançamentos contábeis</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={selectedFolha} onValueChange={setSelectedFolha}>
                <SelectTrigger className="w-[200px] rounded-xl border-border">
                  <SelectValue placeholder="Selecionar Folha" />
                </SelectTrigger>
                <SelectContent>
                  {folhas.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {competenciaTexto(f.competencia)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                onClick={gerarLancamentos}
                disabled={processing || !selectedFolha}
                className="rounded-xl gap-2 font-body shadow-lg hover:opacity-90"
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary-foreground" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                Gerar Lançamentos
              </Button>
              <Button
                variant="outline"
                onClick={exportarSPED}
                className="rounded-xl gap-2 font-body border-border hover:bg-muted/30"
              >
                <Download className="h-4 w-4" /> Exportar SPED
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card className="border rounded-2xl overflow-hidden bg-card/50">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-body">Contas Ativas</p>
                  <p className="text-xl font-display font-bold">{planoContas.length}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border rounded-2xl overflow-hidden bg-card/50">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 rounded-xl bg-success/10 text-success">
                  <History className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-body">Total Lançamentos</p>
                  <p className="text-xl font-display font-bold">{lancamentos.length}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border rounded-2xl overflow-hidden bg-card/50">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 rounded-xl bg-primary/10 text-primary">
                  <Zap className="h-6 w-6" />
                </div>
                <div>
<<<<<<< HEAD
                  <p className="text-xs text-muted-foreground font-body">SPED</p>
                  <p className="text-heading tabular-nums">{statusSped}</p>
=======
                  <p className="text-xs text-muted-foreground font-body">Status SPED</p>
                  <p className="text-xl font-display font-bold">Pronto para Envio</p>
>>>>>>> 2eed6b0e1d (feat(design): consolida lote de design pendente (#1943 #1946 #1940 #2019))
                </div>
              </CardContent>
            </Card>
          </div>

          <Tabs value={aba} onValueChange={setAba} className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-[560px] mb-4">
              <TabsTrigger value="lancamentos">Lançamentos</TabsTrigger>
              <TabsTrigger value="plano">Plano de Contas</TabsTrigger>
              <TabsTrigger value="provisoes">Provisões</TabsTrigger>
            </TabsList>

            <TabsContent value="lancamentos">
              <Card className="border rounded-2xl overflow-hidden shadow-elevated">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-heading font-display flex items-center gap-2">
                      <History className="h-4 w-4 text-primary" /> Diário de Lançamentos
                    </CardTitle>
                    <CardDescription>Visualização em tempo real das partidas dobradas</CardDescription>
                  </div>
                  <Button
                    aria-label="Recarregar lançamentos"
                    title="Recarregar lançamentos"
                    variant="ghost"
                    size="sm"
                    onClick={loadData}
                    className="rounded-xl h-8 w-8 p-0"
                  >
                    <RefreshCcw className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent>
                  {contabilQuery.isError ? (
                    <EstadoErroConsulta
                      variante="compacto"
                      titulo="Não foi possível carregar os lançamentos"
                      onTentarNovamente={loadData}
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead>Data</TableHead>
                          <TableHead>Descrição</TableHead>
                          <TableHead>Débito / Crédito</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loading ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-12">
                              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                            </TableCell>
                          </TableRow>
                        ) : lancamentos.length === 0 ? (
                          <TableEmpty
                            colSpan={5}
                            titulo="Nenhum lançamento contábil encontrado"
                            descricao="Os lançamentos são gerados a partir da folha e das guias."
                          />
                        ) : (
                          lancamentos.map((l) => (
                            <TableRow key={l.id} className="hover:bg-accent/30 transition-colors">
                              <TableCell className="font-body">{formatDate(l.data_lancamento)}</TableCell>
                              <TableCell className="font-body max-w-[200px] truncate" title={l.descricao}>
                                {l.descricao}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-1.5 text-xs">
                                    <span className="text-success font-bold uppercase w-4">D:</span>
                                    <span className="text-muted-foreground">
                                      {l.conta_debito?.codigo} - {l.conta_debito?.nome}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-xs">
                                    <span className="text-destructive font-bold uppercase w-4">C:</span>
                                    <span className="text-muted-foreground">
                                      {l.conta_credito?.codigo} - {l.conta_credito?.nome}
                                    </span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-right font-display font-bold">
                                {formatCurrency(l.valor ?? 0)}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={l.status ?? 'desconhecido'} />
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="plano">
              <Card className="border rounded-2xl overflow-hidden shadow-elevated">
                <CardHeader>
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    <TableIcon className="h-4 w-4 text-primary" /> Estrutura do Plano de Contas
                  </CardTitle>
                  <CardDescription>Capa contábil integrada ao DP</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead>Código</TableHead>
                        <TableHead>Descrição da Conta</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Natureza</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {planoContas.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-mono font-semibold">{p.codigo}</TableCell>
                          <TableCell className="font-body">{p.nome}</TableCell>
                          <TableCell className="font-body text-xs">{rotulo(p.tipo)}</TableCell>
                          <TableCell className="font-body text-xs">{rotulo(p.natureza)}</TableCell>
                        </TableRow>
                      ))}
                      {planoContas.length === 0 && (
                        <TableEmpty
                          colSpan={4}
                          titulo="Nenhuma conta cadastrada"
                          descricao="Peça o plano de contas à contabilidade."
                        />
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="provisoes">
              <Card className="border rounded-2xl overflow-hidden shadow-elevated">
                <CardHeader>
                  <CardTitle className="text-heading font-display flex items-center gap-2">
                    Provisões de 13º e Férias
                  </CardTitle>
                  <CardDescription>
                    1/12 do salário base por mês (13º) e 1/12 acrescido do terço constitucional (férias), com encargos
                    patronais de 34,8%.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ProvisoesTab empresaId={empresaId} />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </PageLayout>
    </>
  );
}
