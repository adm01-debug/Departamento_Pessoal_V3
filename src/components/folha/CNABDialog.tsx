import { useState, useCallback, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { FileDown, Settings2, Loader2, Landmark, CheckCircle2, Zap, ShieldCheck, ThumbsUp } from 'lucide-react';
import type { CNABConfig, LotePixPendente } from '@/services/cnabService';
import { cnabService } from '@/services/cnabService';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { useEmpresas } from '@/hooks/useEmpresas';
import { todayLocalISO } from '@/utils/dateLocal';
import { loggerService } from '@/services/loggerService';

interface CNABDialogProps {
  folhaId: string;
}

const emptyConfig = (nomeEmpresa = ''): CNABConfig => ({
  banco_codigo: '001',
  agencia: '',
  agencia_digito: '',
  conta: '',
  conta_digito: '',
  convenio: '',
  nome_empresa: nomeEmpresa,
});

export function CNABDialog({ folhaId }: CNABDialogProps) {
  const { empresaAtual } = useEmpresas();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [configEmpresaId, setConfigEmpresaId] = useState<string | null>(null);
  const [config, setConfig] = useState<CNABConfig>(() => emptyConfig());
  // QA-070: com a flag ligada, o PIX não baixa mais sozinho — cria o lote e
  // espera a aprovação de outra pessoa.
  const pagamentoViaEdge = import.meta.env.VITE_PAGAMENTO_VIA_EDGE === 'true';
  const [lotePix, setLotePix] = useState<LotePixPendente | null>(null);
  const empresaAtualIdRef = useRef<string | undefined>(empresaAtual?.id);
  const openRef = useRef(false);
  const contextVersionRef = useRef(0);
  const operationVersionRef = useRef(0);

  useEffect(() => {
    if (empresaAtualIdRef.current !== empresaAtual?.id) {
      contextVersionRef.current += 1;
      operationVersionRef.current += 1;
    }
    empresaAtualIdRef.current = empresaAtual?.id;
  }, [empresaAtual?.id]);

  const loadConfig = useCallback(async (empresaId: string, razaoSocial?: string) => {
    const requestVersion = contextVersionRef.current;
    setLoadingConfig(true);
    setConfigEmpresaId(null);
    try {
      const data = await cnabService.getConfig(empresaId);
      // A troca de empresa ou o fechamento do modal invalida a resposta que
      // chegou atrasada. Nunca reutilizar dados bancários entre tenants.
      if (!openRef.current || empresaAtualIdRef.current !== empresaId || contextVersionRef.current !== requestVersion)
        return;
      if (data) {
        setConfig({
          banco_codigo: data.banco_codigo,
          agencia: data.agencia,
          agencia_digito: data.agencia_digito,
          conta: data.conta,
          conta_digito: data.conta_digito,
          convenio: data.convenio,
          nome_empresa: data.nome_empresa || razaoSocial || '',
        });
      } else {
        setConfig(emptyConfig(razaoSocial));
      }
      setConfigEmpresaId(empresaId);
    } catch (err) {
      loggerService.error(
        'Erro ao carregar config CNAB',
        { empresaId },
        err instanceof Error ? err : new Error(String(err))
      );
    } finally {
      if (openRef.current && empresaAtualIdRef.current === empresaId && contextVersionRef.current === requestVersion)
        setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (open && empresaAtual?.id) {
      const empresaId = empresaAtual.id;
      const razaoSocial = empresaAtual.razao_social;
      queueMicrotask(() => {
        if (!cancelled) void loadConfig(empresaId, razaoSocial);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [open, empresaAtual?.id, empresaAtual?.razao_social, loadConfig]);

  const handleOpenChange = (nextOpen: boolean) => {
    openRef.current = nextOpen;
    contextVersionRef.current += 1;
    operationVersionRef.current += 1;
    setOpen(nextOpen);
    if (!nextOpen) {
      setLoading(false);
      setSaving(false);
      setLoadingConfig(false);
      setConfigEmpresaId(null);
      setConfig(emptyConfig());
    }
  };

  const handleSaveConfig = async () => {
    if (!empresaAtual?.id) return;
    if (loadingConfig || configEmpresaId !== empresaAtual.id) {
      toast.error('A configuração da empresa atual ainda não foi carregada.');
      return;
    }
    const empresaId = empresaAtual.id;
    const requestVersion = contextVersionRef.current;
    const operationVersion = ++operationVersionRef.current;
    setSaving(true);
    try {
      await cnabService.saveConfig(empresaId, config);
      if (!openRef.current || empresaAtualIdRef.current !== empresaId || contextVersionRef.current !== requestVersion)
        return;
      toast.success('Configurações bancárias salvas!');
    } catch (err) {
      if (operationVersionRef.current === operationVersion) {
        toast.error(safeErrorMessage(err, 'Erro ao salvar configurações bancárias.'));
      }
    } finally {
      if (operationVersionRef.current === operationVersion) setSaving(false);
    }
  };

  /**
   * Remessa de salários nos dois layouts que os bancos aceitam.
   *
   * `240` é o FEBRABAN atual e, com `VITE_PAGAMENTO_VIA_EDGE`, passa pela edge
   * `cnab-remessa` (RH + AAL2, teto de valor/itens, sequencial atômico, hash de
   * auditoria). `400` é o layout legado (Bradesco/Itaú/Santander ainda exigem em
   * contratos antigos): `cnabService.generateCNAB400` existia desde sempre sem
   * nenhuma tela que o chamasse, e por isso quem tem contrato em 400 não tinha
   * como gerar a remessa pelo sistema.
   */
  const handleGenerate = async (layout: '240' | '400' = '240') => {
    if (!empresaAtual?.id) return;
    if (saving || loadingConfig || configEmpresaId !== empresaAtual.id) {
      toast.error('A configuração da empresa atual ainda não foi carregada.');
      return;
    }
    const empresaId = empresaAtual.id;
    const contextVersion = contextVersionRef.current;
    const operationVersion = ++operationVersionRef.current;
    setLoading(true);
    try {
      // QA-069: com a flag ligada, a remessa passa pela edge `cnab-remessa`
      // (MFA, teto de valor/itens, sequencial atômico, auditoria com hash) e
      // devolve o mesmo texto CNAB240 para download.
      const content =
        layout === '400'
          ? await cnabService.generateCNAB400(empresaId, folhaId)
          : import.meta.env.VITE_PAGAMENTO_VIA_EDGE === 'true'
            ? await cnabService.generateCNAB240ViaEdge(empresaId, folhaId)
            : await cnabService.generateCNAB240(empresaId, folhaId);
      if (
        !openRef.current ||
        empresaAtualIdRef.current !== empresaId ||
        contextVersionRef.current !== contextVersion ||
        operationVersionRef.current !== operationVersion
      )
        return;

      // `cnab_remessas` não guarda o layout e a idempotência do serviço é por
      // (empresa, folha, banco): uma remessa 240 já "enviada" volta do cache
      // mesmo quando o pedido é 400. Sem esta conferência de colunas, o banco
      // receberia um arquivo 240 com nome de 400.
      if (layout === '400') {
        const linhas = content.split(/\r?\n/).filter((linha) => linha.length > 0);
        if (linhas.length === 0 || linhas.some((linha) => linha.length !== 400)) {
          throw new Error(
            'Esta folha já tem remessa CNAB 240 enviada neste banco: o sistema devolveu aquele arquivo, não um 400. Gere o 400 antes do 240 ou use outro banco.'
          );
        }
      }

      const blob = new Blob([content], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CNAB${layout}_PAGTO_REM_${todayLocalISO()}.rem`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success(`Arquivo CNAB ${layout} (Remessa de Salários) gerado!`);
      handleOpenChange(false);
    } catch (err) {
      if (operationVersionRef.current === operationVersion) {
        toast.error(safeErrorMessage(err, 'Erro ao gerar arquivo CNAB.'));
      }
    } finally {
      if (operationVersionRef.current === operationVersion) setLoading(false);
    }
  };

  const baixarArquivo = (content: string, nome: string, tipo: string) => {
    const blob = new Blob([content], { type: tipo });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  /**
   * QA-070 — PIX pelo servidor: criar → aprovar (outra pessoa) → liberar o CSV.
   * Nunca baixa o arquivo antes da aprovação; sem isso o lote ficaria preso e
   * o usuário pensaria que o sistema quebrou.
   */
  const handlePixViaEdge = async (empresaId: string) => {
    const pendente = await cnabService.lotePixPendente(empresaId, folhaId);
    if (pendente) {
      setLotePix(pendente);
      if (pendente.status === 'finalizado') {
        const csv = await cnabService.liberarLotePixViaEdge(empresaId, pendente.id);
        if (csv) {
          baixarArquivo(csv, `LOTE_PIX_SALARIOS_${todayLocalISO()}.csv`, 'text/csv');
          toast.success('Lote PIX aprovado — arquivo baixado.');
        }
      }
      return;
    }
    const { loteId, exigeDuplaAprovacao } = await cnabService.criarLotePixViaEdge(empresaId, folhaId);
    setLotePix({
      id: loteId,
      status: 'pendente_aprovacao',
      valor_total: 0,
      quantidade_pagamentos: 0,
      exige_dupla_aprovacao: exigeDuplaAprovacao,
      criado_por_mim: true,
    });
    toast.success('Lote PIX criado e enviado para aprovação de outro responsável.');
  };

  const handleAprovarPix = async () => {
    if (!empresaAtual?.id || !lotePix) return;
    setLoading(true);
    try {
      const r = await cnabService.aprovarLotePixViaEdge(lotePix.id);
      if (r.status === 'aprovado_parcial') {
        toast.success(`Aprovação registrada (${r.aprovacoes}). O lote ainda aguarda outra aprovação.`);
        await carregarLotePix();
        return;
      }
      const csv = await cnabService.liberarLotePixViaEdge(empresaAtual.id, lotePix.id);
      if (csv) {
        baixarArquivo(csv, `LOTE_PIX_SALARIOS_${todayLocalISO()}.csv`, 'text/csv');
        toast.success('Lote aprovado — arquivo do lote PIX baixado.');
        setLotePix(null);
        handleOpenChange(false);
      }
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Não foi possível aprovar o lote PIX.'));
    } finally {
      setLoading(false);
    }
  };

  async function carregarLotePix() {
    if (!empresaAtual?.id || !pagamentoViaEdge) return;
    try {
      setLotePix(await cnabService.lotePixPendente(empresaAtual.id, folhaId));
    } catch {
      // A tela de conferência é informativa: falha de leitura não bloqueia o diálogo.
      setLotePix(null);
    }
  }

  const handleGeneratePIX = async () => {
    if (!empresaAtual?.id) return;
    if (saving || loadingConfig || configEmpresaId !== empresaAtual.id) {
      toast.error('A configuração da empresa atual ainda não foi carregada.');
      return;
    }
    const empresaId = empresaAtual.id;
    const contextVersion = contextVersionRef.current;
    const operationVersion = ++operationVersionRef.current;
    setLoading(true);
    try {
      if (pagamentoViaEdge) {
        await handlePixViaEdge(empresaId);
        if (contextVersionRef.current !== contextVersion || operationVersionRef.current !== operationVersion) return;
        return;
      }
      const content = await cnabService.generatePIXBatch(empresaId, folhaId);
      if (
        !openRef.current ||
        empresaAtualIdRef.current !== empresaId ||
        contextVersionRef.current !== contextVersion ||
        operationVersionRef.current !== operationVersion
      )
        return;
      baixarArquivo(content, `LOTE_PIX_SALARIOS_${todayLocalISO()}.csv`, 'text/csv');
      toast.success('Lote PIX analítico gerado com sucesso!');
      handleOpenChange(false);
    } catch (err) {
      if (operationVersionRef.current === operationVersion) {
        toast.error(safeErrorMessage(err, 'Erro ao gerar lote PIX.'));
      }
    } finally {
      if (operationVersionRef.current === operationVersion) setLoading(false);
    }
  };

  // `carregarLotePix` lê o estado atual; incluí-la recarregaria a cada render.
  useEffect(() => {
    if (open && pagamentoViaEdge) void carregarLotePix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pagamentoViaEdge, empresaAtual?.id, folhaId]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="rounded-xl gap-1.5 font-body border-primary/30 hover:bg-primary/5"
        >
          <FileDown className="h-4 w-4 text-primary" />
          <span className="hidden sm:inline">Exportar Bancário</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Landmark className="h-5 w-5 text-primary" />
            Pagamento de Salários (CNAB/PIX)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <Card className="border shadow-none bg-muted/10">
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary mb-2">
                <Settings2 className="h-4 w-4" />
                Convênio e Conta Origem (Empresa)
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cnab-codigo-do-banco" className="text-xs">
                    Código do Banco
                  </Label>
                  <Input
                    id="cnab-codigo-do-banco"
                    placeholder="001"
                    value={config.banco_codigo}
                    onChange={(e) => setConfig((p) => ({ ...p, banco_codigo: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cnab-numero-do-convenio" className="text-xs">
                    Número do Convênio
                  </Label>
                  <Input
                    id="cnab-numero-do-convenio"
                    placeholder="1234567"
                    value={config.convenio}
                    onChange={(e) => setConfig((p) => ({ ...p, convenio: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-4">
                <div className="col-span-3 space-y-2">
                  <Label htmlFor="cnab-agencia" className="text-xs">
                    Agência
                  </Label>
                  <Input
                    id="cnab-agencia"
                    placeholder="1234"
                    value={config.agencia}
                    onChange={(e) => setConfig((p) => ({ ...p, agencia: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cnab-dv" className="text-xs">
                    DV
                  </Label>
                  <Input
                    id="cnab-dv"
                    placeholder="X"
                    value={config.agencia_digito}
                    onChange={(e) => setConfig((p) => ({ ...p, agencia_digito: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-4">
                <div className="col-span-3 space-y-2">
                  <Label htmlFor="cnab-conta-corrente" className="text-xs">
                    Conta Corrente
                  </Label>
                  <Input
                    id="cnab-conta-corrente"
                    placeholder="12345678"
                    value={config.conta}
                    onChange={(e) => setConfig((p) => ({ ...p, conta: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cnab-dv-2" className="text-xs">
                    DV
                  </Label>
                  <Input
                    id="cnab-dv-2"
                    placeholder="0"
                    value={config.conta_digito}
                    onChange={(e) => setConfig((p) => ({ ...p, conta_digito: e.target.value }))}
                  />
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleSaveConfig}
                disabled={saving || loadingConfig || configEmpresaId !== empresaAtual?.id}
                className="w-full text-xs gap-1.5 h-8 border border-dashed border-primary/20 hover:bg-primary/5"
              >
                {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                Salvar Configurações de Remessa
              </Button>
            </CardContent>
          </Card>

          {pagamentoViaEdge && lotePix && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-1">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                Lote PIX aguardando aprovação
              </p>
              <p className="text-caption text-muted-foreground">
                {lotePix.criado_por_mim
                  ? 'Quem criou o lote não pode aprová-lo. Peça a aprovação a outro responsável de RH com verificação em duas etapas.'
                  : 'Você pode aprovar este lote. O arquivo só é liberado depois da aprovação.'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
            <Button
              onClick={() => handleGenerate('240')}
              className="rounded-xl gap-2  shadow-lg bg-gradient-to-r from-primary to-primary-glow"
              className="rounded-xl gap-2 h-12 shadow-lg "
              disabled={loading || saving || loadingConfig || configEmpresaId !== empresaAtual?.id}
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileDown className="h-5 w-5" />}
              <div className="flex flex-col items-start leading-tight">
                <span className="text-sm">CNAB 240</span>
                <span className="text-caption opacity-70">Remessa FEBRABAN</span>
              </div>
            </Button>
            <Button
              onClick={() => handleGenerate('400')}
              variant="outline"
              className="rounded-xl gap-2  border-primary/30 hover:bg-primary/5"
              data-testid="gerar-cnab-400"
              title={
                pagamentoViaEdge
                  ? 'Com o pagamento pelo servidor ligado, a remessa 400 ainda não passa pela aprovação com MFA da edge — gere o 240.'
                  : undefined
              }
              disabled={loading || saving || loadingConfig || configEmpresaId !== empresaAtual?.id || pagamentoViaEdge}
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileDown className="h-5 w-5 text-primary" />}
              <div className="flex flex-col items-start leading-tight">
                <span className="text-sm">CNAB 400</span>
                <span className="text-caption opacity-70 text-muted-foreground">
                  {pagamentoViaEdge ? 'Indisponível via servidor' : 'Layout legado'}
                </span>
              </div>
            </Button>
            <Button
              onClick={lotePix && !lotePix.criado_por_mim ? handleAprovarPix : handleGeneratePIX}
              variant="outline"
              className="rounded-xl gap-2  border-primary/30 hover:bg-primary/5"
              disabled={loading || saving || loadingConfig || configEmpresaId !== empresaAtual?.id}
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : lotePix && !lotePix.criado_por_mim ? (
                <ThumbsUp className="h-5 w-5 text-success" />
              ) : (
                <Zap className="h-5 w-5 text-amber-500" />
              )}
              <div className="flex flex-col items-start leading-tight">
                <span className="text-sm">{lotePix && !lotePix.criado_por_mim ? 'Aprovar lote' : 'PIX Analítico'}</span>
                <span className="text-caption opacity-70 text-muted-foreground">
                  {lotePix ? 'Aguardando aprovação' : 'Lote Instantâneo'}
                </span>
              </div>
            </Button>
          </div>

          <div className="flex items-center gap-2 justify-center p-2 bg-success/5 rounded-lg border border-success/20">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            <span className="text-overline text-success font-medium tracking-tighter">
              Arquivo gerado localmente — revise antes do envio ao banco
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
