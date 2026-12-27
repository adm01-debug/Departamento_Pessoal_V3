import { StatusBadge } from '@/components/ui/status-badge';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Landmark, FileDown, History, Settings, CheckCircle, Loader2, Download, Plus, Upload } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { useEmpresas } from '@/hooks/useEmpresas';
import type { CNABConfig } from '@/services';
import { cnabService, folhaService } from '@/services';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { loggerService } from '@/services/loggerService';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { todayLocalISO } from '@/utils/dateLocal';
import { competenciaTexto, formatDate } from '@/utils/format';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
/** Motivo dos botões de geração ficarem desabilitados antes de escolher a folha. */
const AVISO_SEM_FOLHA = 'Escolha a competência para gerar';

export default function FinanceiroBancarioPage() {
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idFolha = useId();

  const { empresaAtual } = useEmpresas();
  const [config, setConfig] = useState<CNABConfig | null>(null);
  /** Espelha `cnab_remessas` (campos opcionais = nem sempre selecionados) */
  interface Remessa {
    id: string;
    empresa_id?: string | null;
    banco_codigo?: string | null;
    sequencial_arquivo?: number | null;
    total_pagamentos?: number | null;
    valor_total?: number | null;
    arquivo_url?: string | null;
    hash_integridade?: string | null;
    data_geracao?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    status?: string | null;
  }
  /** Espelha `pix_lotes` */
  interface PixLote {
    id: string;
    empresa_id?: string | null;
    quantidade_pagamentos?: number | null;
    valor_total?: number | null;
    data_criacao?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    status?: string | null;
  }
  /** Resumo de folha usado apenas para seleção/exibição */
  interface FolhaResumo {
    id: string;
    competencia?: string;
    total?: number;
    tipo?: string;
  }

  const [remessas, setRemessas] = useState<Remessa[]>([]);
  const [pixLotes, setPixLotes] = useState<PixLote[]>([]);
  const [folhas, setFolhas] = useState<FolhaResumo[]>([]);
  const [erroCarregando, setErroCarregando] = useState(false);
  const [, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [processingRetorno, setProcessingRetorno] = useState(false);
  const [selectedFolha, setSelectedFolha] = useState('');
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [salvandoConfig, setSalvandoConfig] = useState(false);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const loadData = useCallback(async () => {
    if (!empresaAtual?.id) return;
    try {
      setLoading(true);
      setErroCarregando(false);
      const [conf, rem, pix, fls] = await Promise.all([
        cnabService.getConfig(empresaAtual.id),
        cnabService.listRemessas(empresaAtual.id),
        cnabService.listPixLotes(empresaAtual.id),
        folhaService.list(undefined, empresaAtual.id),
      ]);
      setConfig(conf);
      setRemessas(rem || []);
      setPixLotes(pix || []);
      setFolhas(fls || []);
    } catch (error) {
      loggerService.error(
        'Erro ao carregar dados bancários',
        { empresaId: empresaAtual?.id },
        error instanceof Error ? error : new Error(String(error))
      );
      setErroCarregando(true);
      toast.error('Erro ao carregar dados bancários');
    } finally {
      setLoading(false);
    }
  }, [empresaAtual?.id]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadData();
    });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const handleSaveConfig = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newConfig: CNABConfig = {
      banco_codigo: formData.get('banco_codigo') as string,
      agencia: formData.get('agencia') as string,
      agencia_digito: formData.get('agencia_digito') as string,
      conta: formData.get('conta') as string,
      conta_digito: formData.get('conta_digito') as string,
      convenio: formData.get('convenio') as string,
      nome_empresa: formData.get('nome_empresa') as string,
    };

    if (salvandoConfig) return;
    setSalvandoConfig(true);
    try {
      await cnabService.saveConfig(empresaAtual!.id, newConfig);
      setConfig(newConfig);
      toast.success('Configuração salva com sucesso');
      setConfigDialogOpen(false);
    } catch (error) {
      toast.error('Erro ao salvar configuração');
    } finally {
      setSalvandoConfig(false);
    }
  };

  const generateCNAB = async () => {
    if (!selectedFolha) {
      toast.warning('Selecione uma folha de pagamento');
      return;
    }
    if (!config) {
      toast.error('Configure os dados bancários primeiro');
      setConfigDialogOpen(true);
      return;
    }

    try {
      setGenerating(true);
      // Etapa 071: mesmo gate de PagamentoBancarioWizard.tsx — com a flag
      // ligada, a remessa passa pela edge (que não expõe dado bancário no
      // navegador). Download e trilha LGPD seguem iguais nos dois caminhos.
      const content =
        import.meta.env.VITE_PAGAMENTO_VIA_EDGE === 'true'
          ? await cnabService.generateCNAB240ViaEdge(empresaAtual!.id, selectedFolha)
          : await cnabService.generateCNAB240(empresaAtual!.id, selectedFolha);

      // Download file
      const blob = new Blob([content], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `REMESSA_${config.banco_codigo}_${todayLocalISO()}.rem`;
      a.click();

      // Trilha LGPD — a remessa carrega conta bancária de toda a folha.
      void registrarAcessoPII('folha_pagamentos', 'export', {
        empresaId: empresaAtual!.id,
        registroId: selectedFolha,
      });

      toast.success('Remessa CNAB gerada com sucesso');
      loadData();
    } catch (error) {
      toast.error(safeErrorMessage(error, 'Erro ao gerar CNAB.'));
    } finally {
      setGenerating(false);
    }
  };

  const generatePix = async () => {
    if (!selectedFolha) {
      toast.warning('Selecione uma folha de pagamento');
      return;
    }

    try {
      setGenerating(true);
      const content = await cnabService.generatePIXBatch(empresaAtual!.id, selectedFolha);

      // Download CSV
      const blob = new Blob([content], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PIX_LOTE_${todayLocalISO()}.csv`;
      a.click();

      // Trilha LGPD — o lote carrega chaves PIX de toda a folha.
      void registrarAcessoPII('folha_pagamentos', 'export', {
        empresaId: empresaAtual!.id,
        registroId: selectedFolha,
      });

      toast.success('Lote PIX gerado com sucesso');
      loadData();
    } catch (error) {
      toast.error(safeErrorMessage(error, 'Erro ao gerar lote PIX.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleImportRetorno = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setProcessingRetorno(true);
      const content = await file.text();
      const results = await cnabService.parseRetornoCNAB(empresaAtual!.id, content);

      const total =
        results.sucesso + results.erro + results.falhasTecnicas + results.semVinculoFolha + results.naoEncontrados;
      if (total === 0) {
        toast.warning('Nenhum registro de pagamento encontrado no arquivo — confira se o layout é CNAB 240 ou 400.');
      } else if (results.falhasTecnicas > 0 || results.semVinculoFolha > 0) {
        // Falha técnica (leitura/update) não é rejeição do banco — a linha
        // ficou pendente e pode ser reimportada. Item sem vínculo com a folha
        // já está pago mas precisa de conciliação manual.
        toast.warning(
          `Retorno parcial: ${results.sucesso} confirmados, ${results.erro} rejeitados pelo banco` +
            (results.semVinculoFolha > 0
              ? `, ${results.semVinculoFolha} pagos sem vínculo com a folha — concilie manualmente`
              : '') +
            (results.falhasTecnicas > 0 ? `, ${results.falhasTecnicas} com falha técnica — reimporte` : '') +
            (results.naoEncontrados > 0 ? `, ${results.naoEncontrados} sem remessa` : '') +
            '.'
        );
      } else {
        toast.success(
          `Retorno processado: ${results.sucesso} confirmados, ${results.erro} rejeitados` +
            (results.naoEncontrados > 0 ? `, ${results.naoEncontrados} sem remessa correspondente` : '') +
            '.'
        );
      }
      loadData();
    } catch (error) {
      toast.error(safeErrorMessage(error, 'Erro ao processar arquivo de retorno.'));
    } finally {
      setProcessingRetorno(false);
      // Reset input
      e.target.value = '';
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <>
      <PageTitle title="Bancário" description="Gestão de pagamentos bancários (CNAB/Pix)" />
      <PageLayout
        title="Gestão Bancária"
        description="Geração de remessas e pagamentos em lote"
        icon={<Landmark className="h-5 w-5 text-primary-foreground" />}
        gradient="from-info to-primary"
      >

        <div className="grid grid-cols-1 gap-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="space-y-1">
              <h3 className="text-lg font-display font-semibold">Nova Operação</h3>
              <p className="text-sm text-muted-foreground">Selecione uma folha para gerar os arquivos de pagamento</p>
            </div>

            <div className="flex items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor={idFolha} className="text-label text-muted-foreground">
                  Competência
                </Label>
                <Select value={selectedFolha} onValueChange={setSelectedFolha}>

                  <SelectTrigger id={idFolha} className="w-[250px] rounded-xl border-border">

                    <SelectValue placeholder="Selecione a competência" />
                  </SelectTrigger>
                  <SelectContent>
                    {folhas.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {competenciaTexto(f.competencia)} - {f.tipo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Dialog open={configDialogOpen} onOpenChange={setConfigDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="rounded-xl gap-2 font-body border-border">
                    <Settings className="h-4 w-4" /> Configurar Banco
                  </Button>
                </DialogTrigger>
                <DialogContent size="md">
                  <DialogHeader>
                    <DialogTitle>Configuração Bancária</DialogTitle>
                    <CardDescription>Informe os dados para geração do arquivo CNAB 240</CardDescription>
                  </DialogHeader>
                  <form onSubmit={handleSaveConfig} className="space-y-4 pt-4">
                    <div className="grid grid-cols-2 gap-4">

                      <div className="space-y-2">
                        <Label htmlFor={idCampo7}>Nome da Empresa (no Banco)</Label>
                        <Input
                          name="nome_empresa"
                          defaultValue={config?.nome_empresa}
                          placeholder="EMPRESA LTDA"
                          required
                          id={idCampo7}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={idCampo2}>Código Convênio</Label>
                        <Input
                          name="convenio"
                          defaultValue={config?.convenio}
                          placeholder="123456"
                          required
                          id={idCampo2}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor={idCampo3}>Agência</Label>
                        <Input
                          name="agencia"
                          defaultValue={config?.agencia}
                          placeholder="0001"
                          required
                          id={idCampo3}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={idCampo4}>DV</Label>
                        <Input
                          name="agencia_digito"
                          defaultValue={config?.agencia_digito}
                          placeholder="0"
                          id={idCampo4}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2 col-span-2">
                        <Label htmlFor={idCampo5}>Conta Corrente</Label>
                        <Input name="conta" defaultValue={config?.conta} placeholder="12345" required id={idCampo5} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={idCampo6}>DV</Label>
                        <Input
                          name="conta_digito"
                          defaultValue={config?.conta_digito}
                          placeholder="0"
                          required
                          id={idCampo6}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={idCampo7}>Nome da Empresa (no Banco)</Label>
                      <Input
                        name="nome_empresa"
                        defaultValue={config?.nome_empresa}
                        placeholder="EMPRESA LTDA"
                        required
                        id={idCampo7}
                      />
                    </div>
                    <DialogFooter>


                      <Button type="submit" className="w-full">

                        Salvar Configurações

                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>

            </div>


          <div className="grid md:grid-cols-3 gap-4">
            <Card className="border shadow-elevated rounded-2xl overflow-hidden group hover:shadow-glow transition-all">
              <div className="h-[2px] bg-gradient-to-r from-info to-primary" />
              <CardHeader className="p-4">
                <CardTitle className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-info/10 text-info">
                    <FileDown className="h-5 w-5" />
                  </div>
                  Remessa CNAB
                </CardTitle>
                <CardDescription>Gerar arquivo para pagamento de salários</CardDescription>
              </CardHeader>

              <CardContent className="p-4 pt-0">
                <Button onClick={generateCNAB} disabled={generating || !selectedFolha} className="w-full h-11 sm:h-9">

                  {generating ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" /> Gerar Arquivo
                    </>
                  )}
                </Button>
                {!selectedFolha && <p className="text-caption text-muted-foreground mt-1">{AVISO_SEM_FOLHA}</p>}
              </CardContent>
            </Card>

            <Card className="border shadow-elevated rounded-2xl overflow-hidden group hover:shadow-glow transition-all">
              <div className="h-[2px] bg-gradient-to-r from-success to-success/70" />
              <CardHeader className="p-4">
                <CardTitle className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-success/10 text-success">
                    <CheckCircle className="h-5 w-5" />
                  </div>
                  PIX em Lote
                </CardTitle>
                <CardDescription>Gere CSV para pagamento instantâneo</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <Button
                  onClick={generatePix}
                  variant="outline"
                  disabled={generating || !selectedFolha}
                  className="w-full h-11 sm:h-9"
                >
                  {generating ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" /> Gerar CSV PIX
                    </>
                  )}
                </Button>
                {!selectedFolha && <p className="text-caption text-muted-foreground mt-1">{AVISO_SEM_FOLHA}</p>}
              </CardContent>
            </Card>

            <Card className="border shadow-elevated rounded-2xl overflow-hidden group hover:shadow-glow transition-all">
              <div className="h-[2px] bg-gradient-to-r from-warning to-warning/70" />
              <CardHeader className="p-4">
                <CardTitle className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-warning/10 text-warning">
                    <Upload className="h-5 w-5" />
                  </div>
                  Retorno CNAB
                </CardTitle>
                <CardDescription>Importe o arquivo de retorno do banco</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="relative">
                  <Input
                    type="file"
                    accept=".ret,.txt"
                    onChange={handleImportRetorno}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                    disabled={processingRetorno}
                  />
                  <Button variant="outline" className="w-full h-11 sm:h-9 pointer-events-none">
                    {processingRetorno ? (

                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" /> Gerar Arquivo
                      </>
                    )}
                  </Button>
                  {!selectedFolha && <p className="text-caption text-muted-foreground mt-1">{AVISO_SEM_FOLHA}</p>}
                </CardContent>
              </Card>

              <Card className="border shadow-elevated rounded-2xl overflow-hidden group hover:shadow-glow transition-all">
                <div className="h-[2px] bg-gradient-to-r from-success to-success/70" />
                <CardHeader className="p-4">
                  <CardTitle className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-success/10 text-success">
                      <CheckCircle className="h-5 w-5" />
                    </div>
                    PIX em Lote
                  </CardTitle>
                  <CardDescription>Gere CSV para pagamento instantâneo</CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <Button
                    onClick={generatePix}
                    variant="outline"
                    disabled={generating || !selectedFolha}
                    className="w-full h-11 sm:h-9"
                  >
                    {generating ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" /> Gerar CSV PIX
                      </>
                    )}
                  </Button>
                  {!selectedFolha && <p className="text-caption text-muted-foreground mt-1">{AVISO_SEM_FOLHA}</p>}
                </CardContent>
              </Card>

              <Card className="border shadow-elevated rounded-2xl overflow-hidden group hover:shadow-glow transition-all">
                <div className="h-[2px] bg-gradient-to-r from-warning to-warning/70" />
                <CardHeader className="p-4">
                  <CardTitle className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-warning/10 text-warning">
                      <Upload className="h-5 w-5" />
                    </div>
                    Retorno CNAB
                  </CardTitle>
                  <CardDescription>Importe o arquivo de retorno do banco</CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <div className="relative">
                    <Input
                      type="file"
                      accept=".ret,.txt"
                      onChange={handleImportRetorno}
                      className="absolute inset-0 opacity-0 cursor-pointer z-10"
                      disabled={processingRetorno}
                    />
                    <Button variant="outline" className="w-full h-11 sm:h-9 pointer-events-none">
                      {processingRetorno ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" /> Importar Retorno
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="remessas" className="w-full">
              <TabsList className="grid w-full grid-cols-2 max-w-[400px] mb-4">
                <TabsTrigger value="remessas">Remessas CNAB</TabsTrigger>
                <TabsTrigger value="pix">Lotes PIX</TabsTrigger>
              </TabsList>
              <TabsContent value="remessas">
                <Card className="border rounded-2xl overflow-hidden">
                  <CardHeader>
                    <CardTitle className="text-heading font-display flex items-center gap-2">
                      <History className="h-4 w-4 text-muted-foreground" /> Histórico de Remessas
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Banco</TableHead>
                          <TableHead className="text-right tabular-nums">Seq.</TableHead>
                          <TableHead className="text-right tabular-nums">Pagamentos</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {remessas.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                              Nenhuma remessa gerada
                            </TableCell>
                          </TableRow>
                        ) : (
                          remessas.map((r) => (
                            <TableRow key={r.id}>
                              <TableCell>{formatDate(r.created_at)}</TableCell>
                              <TableCell>{r.banco_codigo}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.sequencial_arquivo}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.total_pagamentos}</TableCell>
                              <TableCell className="text-right font-medium">
                                {formatCurrency(r.valor_total ?? 0)}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={r.status ?? 'desconhecido'} />
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="pix">
                <Card className="border rounded-2xl overflow-hidden">
                  <CardHeader>
                    <CardTitle className="text-heading font-display flex items-center gap-2">
                      <History className="h-4 w-4 text-muted-foreground" /> Histórico de Lotes PIX
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Qtd. Pagamentos</TableHead>
                          <TableHead className="text-right">Valor Total</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pixLotes.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                              Nenhum lote PIX gerado
                            </TableCell>
                          </TableRow>
                        ) : (
                          pixLotes.map((l) => (
                            <TableRow key={l.id}>
                              <TableCell>{formatDate(l.created_at)}</TableCell>
                              <TableCell>{l.quantidade_pagamentos}</TableCell>
                              <TableCell className="text-right font-medium">
                                {formatCurrency(l.valor_total ?? 0)}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={l.status ?? 'desconhecido'} />
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </PageLayout>
    </>
  );
}
