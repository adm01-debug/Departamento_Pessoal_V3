import { useEffect, useState, type ChangeEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Spinner } from '@/components/ui/spinner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { ExternalLink, RefreshCw, XCircle, Settings, History, Plus, Zap } from 'lucide-react';
import { bitrix24Service } from '@/services/tabelasComplementaresService';
import { cnabService, webhookService } from '@/services/integracaoService';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import type { WhatsAppConfig } from '@/services/whatsappService';
import type { Insertable } from '@/integrations/supabase/database.types';
import { whatsappService } from '@/services/whatsappService';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useAuth } from '@/contexts';

export function Bitrix24ConfigPanel() {
  const qc = useQueryClient();
  const { empresaAtual } = useEmpresas();
  const [tab, setTab] = useState('config');

  const { data: config, isLoading: loadConfig } = useQuery({
    queryKey: ['bitrix24_config'],
    queryFn: () => bitrix24Service.getConfig(),
  });

  const { data: logs = [], isLoading: loadLogs } = useQuery({
    queryKey: ['bitrix24_sync_logs'],
    queryFn: () => bitrix24Service.getLogs(),
  });

  const [form, setForm] = useState({
    webhook_url: '',
    habilitado: false,
    sync_colaboradores: true,
    sync_departamentos: true,
    sync_cargos: true,
    intervalo_minutos: 60,
  });

  const [initialized, setInitialized] = useState(false);
  if (config && !initialized) {
    setForm({
      webhook_url: config.webhook_url || '',
      habilitado: config.habilitado || false,
      sync_colaboradores: config.sync_colaboradores ?? true,
      sync_departamentos: config.sync_departamentos ?? true,
      sync_cargos: config.sync_cargos ?? true,
      intervalo_minutos: config.intervalo_minutos || 60,
    });
    setInitialized(true);
  }

  const salvar = useMutation({
    mutationFn: () => {
      // E50-37: checagem de forma só para feedback imediato — a validação
      // que importa (resolução de IP privado/loopback) roda no servidor a
      // cada sincronização, porque essa é a fronteira de segurança real.
      if (form.webhook_url) {
        let parsed: URL;
        try {
          parsed = new URL(form.webhook_url);
        } catch {
          throw new Error('URL do webhook inválida.');
        }
        if (parsed.protocol !== 'https:') {
          throw new Error('URL do webhook deve usar https.');
        }
        if (['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(parsed.hostname.toLowerCase())) {
          throw new Error('URL do webhook não pode apontar para host local.');
        }
      }
      return bitrix24Service.saveConfig({ ...form, id: config?.id || undefined });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bitrix24_config'] });
      toast.success('Configuração salva!');
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Erro ao salvar')),
  });

  const sincronizar = useMutation({
    mutationFn: async () => {
      // Etapa 213: a empresa vai explícita — sem ela a Edge recusa
      // (EMPRESA_OBRIGATORIA) em vez de sincronizar para uma empresa qualquer.
      if (!empresaAtual?.id) throw new Error('Selecione uma empresa para sincronizar.');
      const { data, error } = await supabase.functions.invoke('sincronizar-bitrix', {
        body: { action: 'sync_all', empresaId: empresaAtual.id },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['bitrix24_sync_logs'] });
      const { success: sucessos, errors: erros } = res.data.totals;
      // E50-36: a Edge agora reporta falha parcial de verdade (207/502) em
      // vez de sempre success:true — refletir isso na UI em vez do toast de
      // conclusão genérico.
      if (res.success === false || erros > 0) {
        toast.error(`Sincronização com falhas: ${sucessos} sucesso(s), ${erros} erro(s).`);
      } else {
        toast.success(`Sincronização concluída: ${sucessos} sucessos.`);
      }
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Falha no Sync.')),
  });

  if (loadConfig)
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="mb-4">
        <TabsTrigger value="config">
          <Settings className="h-3.5 w-3.5 mr-1" />
          Configuração
        </TabsTrigger>
        <TabsTrigger value="logs">
          <History className="h-3.5 w-3.5 mr-1" />
          Logs de Sincronização
        </TabsTrigger>
      </TabsList>

      <TabsContent value="config">
        <div className="grid gap-4 max-w-lg">
          <div>
            <Label htmlFor="integracoes-webhook-url">Webhook URL *</Label>
            <Input
              id="integracoes-webhook-url"
              value={form.webhook_url}
              onChange={(e) => setForm((p) => ({ ...p, webhook_url: e.target.value }))}
              placeholder="https://seu-bitrix.bitrix24.com.br/rest/..."
            />
          </div>
          <div className="flex items-center gap-3">
            <Switch
              id="integracoes-integracao-habilitada"
              checked={form.habilitado}
              onCheckedChange={(v) => setForm((p) => ({ ...p, habilitado: v }))}
            />
            <Label htmlFor="integracoes-integracao-habilitada">Integração Habilitada</Label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="flex items-center gap-2">
              <Switch
                id="integracoes-colaboradores"
                checked={form.sync_colaboradores}
                onCheckedChange={(v) => setForm((p) => ({ ...p, sync_colaboradores: v }))}
              />
              <Label htmlFor="integracoes-colaboradores" className="text-sm">
                Colaboradores
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="integracoes-departamentos"
                checked={form.sync_departamentos}
                onCheckedChange={(v) => setForm((p) => ({ ...p, sync_departamentos: v }))}
              />
              <Label htmlFor="integracoes-departamentos" className="text-sm">
                Departamentos
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="integracoes-cargos"
                checked={form.sync_cargos}
                onCheckedChange={(v) => setForm((p) => ({ ...p, sync_cargos: v }))}
              />
              <Label htmlFor="integracoes-cargos" className="text-sm">
                Cargos
              </Label>
            </div>
          </div>
          <div>
            <Label htmlFor="integracoes-intervalo-minutos">Intervalo de Sincronização (min)</Label>
            <Input
              id="integracoes-intervalo-minutos"
              type="number"
              value={form.intervalo_minutos}
              onChange={(e) => setForm((p) => ({ ...p, intervalo_minutos: Number(e.target.value) }))}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={() => salvar.mutate()} disabled={!form.webhook_url || salvar.isPending} className="flex-1">
              {salvar.isPending ? 'Salvando...' : 'Salvar Configuração'}
            </Button>
            <Button
              variant="outline"
              onClick={() => sincronizar.mutate()}
              disabled={!config?.habilitado || !empresaAtual?.id || sincronizar.isPending}
              title={!empresaAtual?.id ? 'Selecione uma empresa para sincronizar' : 'Sincronizar agora'}
            >
              {sincronizar.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Sync Agora
            </Button>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="logs">
        {loadLogs ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Direção</TableHead>
                    <TableHead>Processados</TableHead>
                    <TableHead>Sucesso</TableHead>
                    <TableHead>Erros</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        Nenhum log de sincronização
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="text-xs">
                          {l.created_at ? new Date(l.created_at).toLocaleString('pt-BR') : '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{l.tipo}</Badge>
                        </TableCell>
                        <TableCell>{l.direcao}</TableCell>
                        <TableCell>{l.registros_processados ?? 0}</TableCell>
                        <TableCell className="text-success">{l.registros_sucesso ?? l.sucesso ?? 0}</TableCell>
                        <TableCell className="text-destructive">{l.registros_erro ?? l.erros ?? 0}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}

type CnabRemessa = Awaited<ReturnType<typeof cnabService.getRemessas>>[number];

const nomeArquivoRemessa = (r: CnabRemessa) => `REMESSA_${r.sequencial_arquivo ?? r.id.slice(0, 8)}.txt`;

// Busca o conteúdo só no clique (a listagem não traz o arquivo). Retorna false se não há arquivo ou a busca falhou.
async function baixarRemessa(empresaId: string, r: CnabRemessa): Promise<boolean> {
  try {
    const conteudo = await cnabService.getArquivoRemessa(empresaId, r.id);
    if (!conteudo) {
      toast.error('Arquivo de remessa ainda não disponível');
      return false;
    }
    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nomeArquivoRemessa(r);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    toast.error(safeErrorMessage(err, 'Erro ao baixar o arquivo de remessa'));
    return false;
  }
}

export function CnabConfigPanel() {
  const [tab, setTab] = useState('remessas');
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id || '';
  // O arquivo de remessa traz CPF, conta e líquido de todos os funcionários: só RH/admin baixa.
  const { isAdmin, hasRole } = useAuth();
  const podeBaixarRemessa = isAdmin || hasRole('rh');
  const [remessasSemArquivo, setRemessasSemArquivo] = useState<Set<string>>(() => new Set());
  const {
    data: config,
    isLoading: carregandoConfig,
    isError: erroConfig,
  } = useQuery({
    queryKey: ['cnab_config', empresaId],
    queryFn: () => cnabService.getConfig(empresaId),
    enabled: !!empresaId,
  });
  const { data: remessas = [], isLoading } = useQuery({
    queryKey: ['cnab_remessas', empresaId],
    queryFn: () => cnabService.getRemessas(empresaId),
    enabled: !!empresaId,
  });

  const qc = useQueryClient();
  const [form, setForm] = useState({
    nome_empresa: '',
    banco_codigo: '',
    agencia: '',
    conta: '',
    conta_digito: '',
    codigo_empresa: '',
    convenio: '',
  });
  // Recarrega o formulário quando chega a config salva (ou a ausência dela) de outra empresa.
  const [carregadoDe, setCarregadoDe] = useState<string | null>(null);
  const chaveConfig = config ? config.id : config === null ? `nova:${empresaId}` : null;
  if (chaveConfig && carregadoDe !== chaveConfig) {
    setForm({
      nome_empresa: config?.nome_empresa ?? '',
      banco_codigo: config?.banco_codigo ?? '',
      agencia: config?.agencia ?? '',
      conta: config?.conta ?? '',
      conta_digito: config?.conta_digito ?? '',
      codigo_empresa: config?.codigo_empresa ?? '',
      convenio: config?.convenio ?? '',
    });
    setCarregadoDe(chaveConfig);
  }
  const setCampo = (campo: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [campo]: e.target.value }));

  const salvarConfig = useMutation({
    mutationFn: () => {
      const d = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as typeof form;
      if (!d.banco_codigo || !d.agencia || !d.conta || !d.conta_digito || !d.convenio) {
        throw new Error('Preencha código do banco, agência, conta, dígito da conta e convênio.');
      }
      return cnabService.saveConfig(empresaId, {
        ...d,
        nome_empresa: d.nome_empresa || null,
        codigo_empresa: d.codigo_empresa || null,
        id: config?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cnab_config', empresaId] });
      toast.success('Configuração bancária salva!');
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Erro ao salvar configuração bancária')),
  });

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col overflow-hidden">
      <div className="px-6 border-b border-border/20 bg-muted/20">
        <TabsList className="h-12 bg-transparent gap-4">
          <TabsTrigger
            value="remessas"
            className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
          >
            Remessas Geradas
          </TabsTrigger>
          <TabsTrigger
            value="config"
            className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
          >
            Configuração Bancária
          </TabsTrigger>
        </TabsList>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <TabsContent value="remessas" className="m-0">
          {isLoading ? (
            <Spinner />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Banco</TableHead>
                  <TableHead>Arquivo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {remessas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground italic">
                      Nenhuma remessa gerada
                    </TableCell>
                  </TableRow>
                ) : (
                  remessas.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-xs">
                        {r.created_at ? new Date(r.created_at).toLocaleString('pt-BR') : '—'}
                      </TableCell>
                      <TableCell className="font-medium text-sm">{r.banco_codigo || '—'}</TableCell>
                      <TableCell className="font-mono text-xs">{nomeArquivoRemessa(r)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-success/10 text-success border-0">
                          {r.status || 'Processado'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {podeBaixarRemessa ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 rounded-lg"
                            disabled={remessasSemArquivo.has(r.id)}
                            title={remessasSemArquivo.has(r.id) ? 'Arquivo de remessa ainda não disponível' : undefined}
                            onClick={async () => {
                              if (!(await baixarRemessa(empresaId, r)))
                                setRemessasSemArquivo((prev) => new Set(prev).add(r.id));
                            }}
                          >
                            <ExternalLink className="h-3 w-3 mr-2" />
                            Download
                          </Button>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="config" className="m-0">
          <div className="grid gap-6 max-w-2xl">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="integracoes-cnab-nome-empresa">Nome da Empresa</Label>
                <Input
                  id="integracoes-cnab-nome-empresa"
                  placeholder="Razão social no arquivo CNAB"
                  value={form.nome_empresa}
                  onChange={setCampo('nome_empresa')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="integracoes-codigo-do-banco">Código do Banco</Label>
                <Input
                  id="integracoes-codigo-do-banco"
                  placeholder="Ex: 341"
                  value={form.banco_codigo}
                  onChange={setCampo('banco_codigo')}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="integracoes-agencia">Agência</Label>
                <Input
                  id="integracoes-agencia"
                  placeholder="0000"
                  value={form.agencia}
                  onChange={setCampo('agencia')}
                />
              </div>
              <div className="grid grid-cols-[1fr_5rem] gap-2">
                <div className="space-y-2">
                  <Label htmlFor="integracoes-conta-corrente">Conta Corrente</Label>
                  <Input
                    id="integracoes-conta-corrente"
                    placeholder="00000"
                    value={form.conta}
                    onChange={setCampo('conta')}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="integracoes-digito">Dígito</Label>
                  <Input
                    id="integracoes-digito"
                    placeholder="0"
                    value={form.conta_digito}
                    onChange={setCampo('conta_digito')}
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="integracoes-codigo-da-empresa-cnab">Código da Empresa (CNAB)</Label>
                <Input
                  id="integracoes-codigo-da-empresa-cnab"
                  placeholder="Ex: 0001"
                  value={form.codigo_empresa}
                  onChange={setCampo('codigo_empresa')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="integracoes-convenio">Convênio</Label>
                <Input
                  id="integracoes-convenio"
                  placeholder="Código de convênio"
                  value={form.convenio}
                  onChange={setCampo('convenio')}
                />
              </div>
            </div>
            <Button
              className="w-fit px-8 rounded-xl shadow-lg shadow-primary/20"
              onClick={() => salvarConfig.mutate()}
              disabled={!empresaId || carregandoConfig || erroConfig || config === undefined || salvarConfig.isPending}
            >
              {salvarConfig.isPending ? 'Salvando...' : 'Salvar Configurações'}
            </Button>
          </div>
        </TabsContent>
      </div>
    </Tabs>
  );
}

export function WebhookConfigPanel() {
  const [tab, setTab] = useState('webhooks');
  const [formAberto, setFormAberto] = useState(false);
  const [url, setUrl] = useState('');
  const [eventos, setEventos] = useState('');
  const [secret, setSecret] = useState('');
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id || '';
  const { data: webhooks = [], isLoading: loadWebhooks } = useQuery({
    queryKey: ['webhooks', empresaId],
    queryFn: () => webhookService.listar(empresaId),
    enabled: !!empresaId,
  });
  const { data: logs = [], isLoading: loadLogs } = useQuery({
    queryKey: ['webhook_logs', empresaId],
    queryFn: () => webhookService.getLogs(empresaId),
    enabled: !!empresaId,
  });

  const qc = useQueryClient();
  const criarWebhook = useMutation({
    mutationFn: async () => {
      const listaEventos = eventos
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean);
      return webhookService.criar(empresaId, {
        url: url.trim(),
        eventos: listaEventos.length > 0 ? listaEventos : ['*'],
        secret: secret.trim() || null,
        ativo: true,
      } as Insertable<'webhooks_config'>);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['webhooks', empresaId] });
      qc.invalidateQueries({ queryKey: ['webhook_logs', empresaId] });
      toast.success('Webhook criado.');
      setFormAberto(false);
      setUrl('');
      setEventos('');
      setSecret('');
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Erro ao criar webhook')),
  });
  const removerWebhook = useMutation({
    mutationFn: (id: string) => webhookService.excluir(empresaId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['webhooks', empresaId] });
      qc.invalidateQueries({ queryKey: ['webhook_logs', empresaId] });
      toast.success('Webhook removido.');
    },
    onError: (err: unknown) => toast.error(safeErrorMessage(err, 'Erro ao remover webhook')),
  });

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex-1 flex flex-col overflow-hidden">
      <div className="px-6 border-b border-border/20 bg-muted/20">
        <TabsList className="h-12 bg-transparent gap-4">
          <TabsTrigger
            value="webhooks"
            className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
          >
            Webhooks Ativos
          </TabsTrigger>
          <TabsTrigger
            value="logs"
            className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
          >
            Logs de Entrega
          </TabsTrigger>
        </TabsList>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <TabsContent value="webhooks" className="m-0">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="font-semibold text-lg">Seus Webhooks</h3>
              <p className="text-sm text-muted-foreground">
                Configure URLs para receber eventos do sistema (assinados com HMAC-SHA256 no header{' '}
                <code className="text-xs">x-webhook-signature</code>)
              </p>
            </div>
            <Button
              size="sm"
              className="rounded-xl"
              onClick={() => setFormAberto((v) => !v)}
              disabled={!empresaId || criarWebhook.isPending}
            >
              <Plus className="h-4 w-4 mr-2" />
              Novo Webhook
            </Button>
          </div>
          {formAberto && (
            <Card className="mb-6 border-none bg-muted/30 rounded-2xl">
              <CardContent className="p-4 space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="webhook-url" className="text-xs">
                    URL de destino (https)
                  </Label>
                  <Input
                    id="webhook-url"
                    placeholder="https://seu-sistema.com/webhooks/rh"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="webhook-eventos" className="text-xs">
                    Eventos (separados por vírgula; vazio = todos)
                  </Label>
                  <Input
                    id="webhook-eventos"
                    placeholder="colaborador.criado, ferias.aprovada"
                    value={eventos}
                    onChange={(e) => setEventos(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="webhook-secret" className="text-xs">
                    Segredo para assinatura (opcional)
                  </Label>
                  <Input
                    id="webhook-secret"
                    type="password"
                    placeholder="usado no HMAC-SHA256 do payload"
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" className="rounded-xl" onClick={() => setFormAberto(false)}>
                    Cancelar
                  </Button>
                  <Button
                    size="sm"
                    className="rounded-xl"
                    disabled={!url.trim() || criarWebhook.isPending}
                    onClick={() => criarWebhook.mutate()}
                  >
                    {criarWebhook.isPending ? 'Salvando...' : 'Criar Webhook'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {loadWebhooks ? (
            <Spinner />
          ) : (
            <div className="grid gap-4">
              {webhooks.length === 0 ? (
                <div className="p-12 text-center border border-dashed rounded-2xl text-muted-foreground">
                  Nenhum webhook cadastrado
                </div>
              ) : (
                webhooks.map((w) => (
                  <Card key={w.id} className="border-border/30 overflow-hidden group">
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="p-2 bg-primary/10 rounded-xl">
                          <Zap className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h4 className="font-medium text-sm">
                            {(w.eventos as string[] | null)?.join(', ') || 'Webhook'}
                          </h4>
                          <p className="text-xs font-mono text-muted-foreground">{w.url}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {/* O selo lê o registro: entrega só é "Ativa" quando há
                            `ultimo_status` de sucesso; sem entrega registrada, diz isso. */}
                        <Badge
                          variant="outline"
                          data-testid="webhook-selo"
                          className={
                            w.ativo && w.ultimo_envio && w.ultimo_status && w.ultimo_status < 400
                              ? 'bg-success/10 text-success border-0'
                              : 'text-muted-foreground'
                          }
                        >
                          {!w.ativo
                            ? 'Inativa'
                            : !w.ultimo_envio
                              ? 'Sem entrega'
                              : w.ultimo_status && w.ultimo_status < 400
                                ? 'Ativa'
                                : `Falha ${w.ultimo_status ?? ''}`.trim()}
                        </Badge>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Remover"
                              className="text-destructive hover:bg-destructive/10"
                              disabled={removerWebhook.isPending}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remover webhook?</AlertDialogTitle>
                              <AlertDialogDescription>
                                {w.url} deixará de receber eventos e o histórico de entregas dele será apagado.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => removerWebhook.mutate(w.id)}>Remover</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="logs" className="m-0">
          {loadLogs ? (
            <Spinner />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Webhook</TableHead>
                  <TableHead>Evento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Resposta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground italic">
                      Nenhum log de entrega
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs">
                        {l.created_at ? new Date(l.created_at).toLocaleString('pt-BR') : '—'}
                      </TableCell>
                      <TableCell className="text-sm">{l.webhook_id ? l.webhook_id.slice(0, 8) : 'Webhook'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {l.evento || 'colaborador.criado'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {l.status_code === 200 ? (
                          <Badge className="bg-success text-white">200 OK</Badge>
                        ) : (
                          <Badge variant="destructive">{l.status_code || 'Erro'}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono max-w-[150px] truncate text-muted-foreground">
                        {typeof l.resposta === 'string' ? l.resposta : '—'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </div>
    </Tabs>
  );
}

export function WhatsAppConfigPanel() {
  const { empresaAtual } = useEmpresas();
  const { isAdmin, hasRole } = useAuth();
  // whatsapp_config guarda a api_key da Evolution API. A policy
  // whatsapp_config_admin_rh (migration 20261118223000) limita leitura e
  // escrita a admin/rh — o mesmo escopo que a edge whatsapp-send exige. Sem
  // este gate, quem não tem o papel via o formulário vazio e um erro mudo ao
  // salvar.
  const podeGerir = isAdmin || hasRole('rh');
  const [loading, setLoading] = useState(false);
  const [trocarApiKey, setTrocarApiKey] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [config, setConfig] = useState<Partial<WhatsAppConfig>>({
    instancia_url: '',
    api_key: '',
    instancia_nome: 'default',
    notificar_ponto: true,
    notificar_ferias: true,
    notificar_holerite: true,
    canal_mensagem: 'auto',
    permitir_whatsapp_pessoal: true,
  });

  const { data: existingConfig, isLoading } = useQuery({
    queryKey: ['whatsapp_config', empresaAtual?.id],
    queryFn: () => whatsappService.getConfig(empresaAtual!.id),
    enabled: !!empresaAtual?.id && podeGerir,
  });

  // Carrega a config existente. Precisa sincronizar com a query: no primeiro
  // render ela ainda não resolveu, então um `useState(() => ...)` nunca via os
  // dados. A api_key fica de fora: se entrasse no estado, o salvar reenviaria
  // (ou apagaria) a chave sem o usuário ter mexido nela. O `setTimeout(0)` tira
  // o setState do corpo do efeito (regra `react-hooks/set-state-in-effect`).
  useEffect(() => {
    if (!existingConfig) return;
    const timer = setTimeout(() => setConfig({ ...existingConfig, api_key: '' }), 0);
    return () => clearTimeout(timer);
  }, [existingConfig]);

  // A api_key nunca volta do banco para a tela: mostramos só um sinal de que
  // existe chave salva e enviamos outra apenas quando o usuário digitar uma nova.
  const temApiKeySalva = !!existingConfig?.chave_configurada && !trocarApiKey;

  const salvar = async () => {
    if (!empresaAtual?.id) return;
    setLoading(true);
    try {
      const payload = { ...config };
      if (!payload.api_key) delete payload.api_key;
      await whatsappService.saveConfig({ ...payload, empresa_id: empresaAtual.id, status: config?.status ?? 'active' });
      toast.success('Configuração de WhatsApp salva!');
      setTrocarApiKey(false);
      setConfig((p) => ({ ...p, api_key: '' }));
    } catch {
      toast.error('Erro ao salvar configuração');
    } finally {
      setLoading(false);
    }
  };

  // Sem o espelho no Zapp (colaborador por e-mail, grupo por chave) o envio
  // falha com "nenhum destinatario resolvido". O botao empurra o dado do DP
  // antes da primeira mensagem e sempre que colaborador ou time mudar.
  const sincronizar = async () => {
    if (!empresaAtual?.id) return;
    setSincronizando(true);
    try {
      const r = await whatsappService.sincronizarIdentidades(empresaAtual.id);
      if (r.ok) {
        toast.success(
          `Zapp sincronizado: ${r.colaboradores} colaborador(es) e ${r.grupos} grupo(s).` +
            (r.semEmail ? ` ${r.semEmail} sem e-mail ficaram de fora.` : '')
        );
      } else {
        toast.warning(`Sincronizacao parcial: ${r.falhas.slice(0, 2).join('; ') || 'veja os logs'}`);
      }
    } catch (e) {
      toast.error(safeErrorMessage(e, 'Falha ao sincronizar com o Zapp'));
    } finally {
      setSincronizando(false);
    }
  };

  if (!podeGerir) {
    return (
      <div className="p-6" data-testid="whatsapp-sem-permissao">
        <p className="text-sm text-muted-foreground">
          A configuração do WhatsApp guarda a chave da Evolution API e é restrita a administradores e ao RH.
        </p>
      </div>
    );
  }

  if (isLoading) return <Spinner />;

  return (
    <div className="p-6 space-y-6">
      <div className="grid gap-4 max-w-lg">
        <div className="space-y-2">
          <Label htmlFor="whatsapp-instancia-url">URL da Instância (Evolution API)</Label>
          <Input
            id="whatsapp-instancia-url"
            value={config.instancia_url || ''}
            onChange={(e) => setConfig((p) => ({ ...p, instancia_url: e.target.value }))}
            placeholder="https://sua-api.com"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="whatsapp-api-key">API Key</Label>
          {temApiKeySalva ? (
            <div className="flex items-center gap-2">
              <Input
                id="whatsapp-api-key"
                value="••••••••"
                readOnly
                disabled
                aria-label="Chave da Evolution API salva"
              />
              <Button type="button" variant="outline" onClick={() => setTrocarApiKey(true)}>
                Substituir chave
              </Button>
            </div>
          ) : (
            <Input
              id="whatsapp-api-key"
              type="password"
              autoComplete="off"
              value={config.api_key || ''}
              onChange={(e) => setConfig((p) => ({ ...p, api_key: e.target.value }))}
              placeholder={existingConfig?.chave_configurada ? 'Digite a nova chave' : 'Sua chave secreta'}
            />
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="whatsapp-instancia-nome">Nome da Instância</Label>
          <Input
            id="whatsapp-instancia-nome"
            value={config.instancia_nome || ''}
            onChange={(e) => setConfig((p) => ({ ...p, instancia_nome: e.target.value }))}
            placeholder="default"
          />
        </div>

        <div className="pt-4 space-y-4">
          <h4 className="text-sm font-semibold border-b pb-2">Canal de mensagem ao colaborador</h4>
          <p className="text-xs text-muted-foreground">
            Toda mensagem a colaborador sai pelo WhatsApp do Zapp Web V2 — contato e grupo de trabalho do time. O
            WhatsApp pessoal é usado só como reserva, e só quando liberado abaixo.
          </p>
          <div className="space-y-2">
            <Label htmlFor="whatsapp-canal-mensagem">Canal</Label>
            <select
              id="whatsapp-canal-mensagem"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={config.canal_mensagem ?? 'auto'}
              onChange={(e) =>
                setConfig((p) => ({ ...p, canal_mensagem: e.target.value as WhatsAppConfig['canal_mensagem'] }))
              }
            >
              <option value="auto">Zapp Web V2 (WhatsApp pessoal como reserva)</option>
              <option value="zapp">Somente Zapp Web V2 (falha se o Zapp recusar)</option>
              <option value="evolution">Somente WhatsApp pessoal (legado)</option>
            </select>
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-1 pr-4">
              <Label htmlFor="whatsapp-permitir-pessoal">Permitir WhatsApp pessoal como reserva</Label>
              <p className="text-xs text-muted-foreground">
                Desligue quando o colaborador não pode receber no número pessoal: aí a mensagem só sai pelo Zapp.
              </p>
            </div>
            <Switch
              id="whatsapp-permitir-pessoal"
              checked={config.permitir_whatsapp_pessoal !== false}
              onCheckedChange={(v) => setConfig((p) => ({ ...p, permitir_whatsapp_pessoal: v }))}
            />
          </div>
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-xl"
              onClick={sincronizar}
              disabled={sincronizando || !empresaAtual?.id}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${sincronizando ? 'animate-spin' : ''}`} />
              {sincronizando ? 'Sincronizando com o Zapp...' : 'Sincronizar colaboradores e grupos com o Zapp'}
            </Button>
            <p className="text-xs text-muted-foreground">
              Envia o cadastro de colaboradores e os grupos dos times para o Zapp. Faca isso antes da primeira mensagem
              e sempre que alguem entrar, sair ou trocar de time.
            </p>
          </div>
        </div>

        <div className="pt-4 space-y-4">
          <h4 className="text-sm font-semibold border-b pb-2">Notificações Automáticas</h4>
          <div className="flex items-center justify-between">
            <Label htmlFor="whatsapp-notificar-ponto">Notificar registro de ponto</Label>
            <Switch
              id="whatsapp-notificar-ponto"
              checked={!!config.notificar_ponto}
              onCheckedChange={(v) => setConfig((p) => ({ ...p, notificar_ponto: v }))}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="whatsapp-notificar-ferias">Notificar aviso de férias</Label>
            <Switch
              id="whatsapp-notificar-ferias"
              checked={!!config.notificar_ferias}
              onCheckedChange={(v) => setConfig((p) => ({ ...p, notificar_ferias: v }))}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="whatsapp-notificar-holerite">Notificar liberação de holerite</Label>
            <Switch
              id="whatsapp-notificar-holerite"
              checked={!!config.notificar_holerite}
              onCheckedChange={(v) => setConfig((p) => ({ ...p, notificar_holerite: v }))}
            />
          </div>
        </div>

        <Button onClick={salvar} disabled={loading} className="w-full rounded-xl mt-4">
          {loading ? 'Salvando...' : 'Salvar e Ativar Integração'}
        </Button>
      </div>
    </div>
  );
}
