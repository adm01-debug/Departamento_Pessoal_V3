import { StatusBadge } from '@/components/ui/status-badge';
import { useId, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  canalContabilidadeService,
  type ThreadCategoria,
  type ThreadPrioridade,
  type ThreadStatus,
} from '@/services/canalContabilidadeService';
import type { Json } from '@/integrations/supabase/types';
import { useEmpresas } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { safeHref } from '@/utils/safeUrl';
import {
  Archive,
  CheckCircle2,
  ExternalLink,
  Inbox,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  UserPlus,
  Users,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDateTime } from '@/utils/format';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';

const categoriaLabels: Record<ThreadCategoria, string> = {
  folha: 'Folha',
  esocial: 'eSocial',
  admissao: 'Admissão',
  rescisao: 'Rescisão',
  tributos: 'Tributos',
  ferias: 'Férias',
  outro: 'Outro',
};
const prioridadeLabels: Record<ThreadPrioridade, string> = {
  baixa: 'Baixa',
  normal: 'Normal',
  alta: 'Alta',
  urgente: 'Urgente',
};
const statusLabels: Record<ThreadStatus, string> = {
  aberto: 'Aberto',
  respondido: 'Respondido',
  resolvido: 'Resolvido',
  arquivado: 'Arquivado',
};

export default function CanalContabilidadePage() {
  const [aba, setAba] = useAbaNaUrl('mensagens', ['mensagens', 'contatos']);
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();
  const idCampo9 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [newThreadOpen, setNewThreadOpen] = useState(false);
  const [newContatoOpen, setNewContatoOpen] = useState(false);
  const [filtroStatus, setFiltroStatus] = useState<ThreadStatus | 'todos'>('todos');
  const [novaMensagem, setNovaMensagem] = useState('');
  const [anexoFile, setAnexoFile] = useState<File | null>(null);
  const [threadForm, setThreadForm] = useState({
    assunto: '',
    categoria: 'outro' as ThreadCategoria,
    prioridade: 'normal' as ThreadPrioridade,
    contato_id: '',
    mensagemInicial: '',
  });
  const [contatoForm, setContatoForm] = useState({ nome: '', email: '', telefone: '', escritorio: '' });

  const {
    data: threads = [],
    isLoading: loadingThreads,
    isError: erroThreads,
    refetch: recarregarThreads,
  } = useQuery({
    queryKey: ['contab-threads', empresaAtual?.id, filtroStatus],
    queryFn: () =>
      canalContabilidadeService.listThreads(empresaAtual!.id, filtroStatus === 'todos' ? undefined : filtroStatus),
    enabled: !!empresaAtual?.id,
  });
  const { data: contatos = [] } = useQuery({
    queryKey: ['contab-contatos', empresaAtual?.id],
    queryFn: () => canalContabilidadeService.listContatos(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
  const { data: mensagens = [] } = useQuery({
    queryKey: ['contab-msgs', empresaAtual?.id, activeThread],
    queryFn: () => canalContabilidadeService.listMensagens(activeThread!),
    enabled: !!activeThread,
    refetchInterval: 15000,
  });

  const criarThread = useMutation({
    mutationFn: () =>
      canalContabilidadeService.criarThread(empresaAtual!.id, {
        ...threadForm,
        contato_id: threadForm.contato_id || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contab-threads', empresaAtual?.id] });
      setNewThreadOpen(false);
      setThreadForm({ assunto: '', categoria: 'outro', prioridade: 'normal', contato_id: '', mensagemInicial: '' });
      toast.success('Solicitação registrada no canal');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar solicitação.')),
  });

  const criarContato = useMutation({
    mutationFn: () => canalContabilidadeService.criarContato(empresaAtual!.id, contatoForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contab-contatos', empresaAtual?.id] });
      setNewContatoOpen(false);
      setContatoForm({ nome: '', email: '', telefone: '', escritorio: '' });
      toast.success('Contato adicionado');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar solicitação.')),
  });

  const enviarMsg = useMutation({
    mutationFn: async () => {
      let anexos: Json[] = [];
      if (anexoFile) {
        const meta = await canalContabilidadeService.uploadAnexo(empresaAtual!.id, activeThread!, anexoFile);
        anexos = [meta];
      }
      return canalContabilidadeService.enviarMensagem(activeThread!, empresaAtual!.id, novaMensagem, 'rh', anexos);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contab-msgs', empresaAtual?.id, activeThread] });
      qc.invalidateQueries({ queryKey: ['contab-threads', empresaAtual?.id] });
      setNovaMensagem('');
      setAnexoFile(null);
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar solicitação.')),
  });

  const mudarStatus = useMutation({
    mutationFn: (s: ThreadStatus) => canalContabilidadeService.atualizarStatus(empresaAtual!.id, activeThread!, s),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['contab-threads', empresaAtual?.id] });
      toast.success('Status atualizado');
    },
  });

  const abrirAnexo = async (path: string) => {
    const url = await canalContabilidadeService.getAnexoUrl(path);
    if (url) window.open(safeHref(url), '_blank', 'noopener');
    else toast.error('Não foi possível abrir anexo');
  };

  const threadAtiva = threads.find((t) => t.id === activeThread);

  return (
    <>
      <PageTitle title="Canal Contabilidade" description="Registro interno das solicitações à contabilidade" />
      <PageLayout
        title="Canal Contabilidade"
        description="Registro interno das solicitações e dos arquivos separados para o escritório de contabilidade."
      >
        <div className="rounded-md border bg-muted/40 p-3 text-sm">
          <p>
            Este canal é um registro interno do RH: guarda o histórico das solicitações e dos arquivos. A contabilidade{' '}
            <strong>não é notificada</strong> e não tem acesso ao sistema. Para cobrar prazo ou resposta, o RH precisa
            avisar o contador pelo e-mail cadastrado nos contatos.
          </p>
          {contatos.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {contatos.map((c) => (
                <li key={c.id}>
                  <span className="font-medium">{c.nome}</span>
                  {c.escritorio ? <span> ({c.escritorio})</span> : null}:{' '}
                  <span className="font-mono">{c.email}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted-foreground">
              Nenhum contato cadastrado ainda. Cadastre o e-mail do contador na aba Contatos para o RH avisar.
            </p>
          )}
        </div>
        <Tabs value={aba} onValueChange={setAba}>
          <TabsList>
            <TabsTrigger value="mensagens">
              <MessageSquare className="h-4 w-4 mr-2" />
              Mensagens
            </TabsTrigger>
            <TabsTrigger value="contatos">
              <UserPlus className="h-4 w-4 mr-2" />
              Contatos ({contatos.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mensagens" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-260px)]">
              {/* Lista de threads */}
              <Card className="lg:col-span-1 flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-heading">Conversas</CardTitle>
                    <Dialog open={newThreadOpen} onOpenChange={setNewThreadOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm">
                          <Plus className="h-4 w-4 mr-1" />
                          Nova
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Nova solicitação à contabilidade</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                          <div>
                            <Label htmlFor={idCampo1}>Assunto</Label>
                            <Input
                              value={threadForm.assunto}
                              onChange={(e) => setThreadForm((p) => ({ ...p, assunto: e.target.value }))}
                              id={idCampo1}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label htmlFor={idCampo2}>Categoria</Label>
                              <Select
                                value={threadForm.categoria}
                                onValueChange={(v) => setThreadForm((p) => ({ ...p, categoria: v as ThreadCategoria }))}
                              >
                                <SelectTrigger id={idCampo2}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {Object.entries(categoriaLabels).map(([v, l]) => (
                                    <SelectItem key={v} value={v}>
                                      {l}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label htmlFor={idCampo3}>Prioridade</Label>
                              <Select
                                value={threadForm.prioridade}
                                onValueChange={(v) =>
                                  setThreadForm((p) => ({ ...p, prioridade: v as ThreadPrioridade }))
                                }
                              >
                                <SelectTrigger id={idCampo3}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {Object.entries(prioridadeLabels).map(([v, l]) => (
                                    <SelectItem key={v} value={v}>
                                      {l}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div>
                            <Label htmlFor={idCampo4}>Contato (opcional)</Label>
                            <Select
                              value={threadForm.contato_id}
                              onValueChange={(v) => setThreadForm((p) => ({ ...p, contato_id: v }))}
                            >
                              <SelectTrigger id={idCampo4}>
                                <SelectValue placeholder="Nenhum" />
                              </SelectTrigger>
                              <SelectContent>
                                {contatos.map((c) => (
                                  <SelectItem key={c.id} value={c.id}>
                                    {c.nome} — {c.email}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label htmlFor={idCampo5}>Mensagem</Label>
                            <Textarea
                              rows={5}
                              value={threadForm.mensagemInicial}
                              onChange={(e) => setThreadForm((p) => ({ ...p, mensagemInicial: e.target.value }))}
                              id={idCampo5}
                            />
                          </div>
                          <Button
                            className="w-full"
                            onClick={() => criarThread.mutate()}
                            disabled={!threadForm.assunto || !threadForm.mensagemInicial || criarThread.isPending}
                          >
                            {criarThread.isPending ? 'Enviando…' : 'Enviar solicitação'}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                  <Select value={filtroStatus} onValueChange={(v) => setFiltroStatus(v as ThreadStatus | 'todos')}>
                    <SelectTrigger className="h-8 mt-2">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos os status</SelectItem>
                      {Object.entries(statusLabels).map(([v, l]) => (
                        <SelectItem key={v} value={v}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto p-0">
                  {loadingThreads ? (
                    <div className="p-4">
                      <Spinner />
                    </div>
                  ) : erroThreads ? (
                    <div className="p-4">
                      <EstadoErroConsulta
                        variante="compacto"
                        titulo="Não foi possível carregar as conversas"
                        onTentarNovamente={() => void recarregarThreads()}
                      />
                    </div>
                  ) : threads.length === 0 ? (
                    <EmptyState className="py-12" icon={Inbox} title="Nenhuma conversa" />
                  ) : (
                    threads.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setActiveThread(t.id)}
                        className={`w-full text-left px-4 py-3 border-b hover:bg-accent transition ${activeThread === t.id ? 'bg-accent' : ''}`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <p className="font-medium text-sm truncate flex-1">{t.assunto}</p>
                          <StatusBadge status={t.status} label={statusLabels[t.status as ThreadStatus] || undefined} />
                        </div>
                        <div className="flex justify-between items-center mt-1 text-xs text-muted-foreground">
                          <span>
                            {categoriaLabels[t.categoria as ThreadCategoria]} ·{' '}
                            {prioridadeLabels[t.prioridade as ThreadPrioridade]}
                          </span>
                          <span>{formatDateTime(t.ultima_atividade_em)}</span>
                        </div>
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Thread ativa */}
              <Card className="lg:col-span-2 flex flex-col">
                {!activeThread ? (
                  <div className="flex-1 flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-40" />
                      <p>Selecione uma conversa</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <CardHeader className="border-b pb-3">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <CardTitle className="text-heading">{threadAtiva?.assunto}</CardTitle>
                          <p className="text-xs text-muted-foreground mt-1">
                            {threadAtiva?.contato?.nome
                              ? `Com ${threadAtiva.contato.nome} (${threadAtiva.contato.email})`
                              : 'Sem contato específico'}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          {threadAtiva?.status !== 'resolvido' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => mudarStatus.mutate('resolvido')}
                              disabled={mudarStatus.isPending}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              Resolver
                            </Button>
                          )}
                          {threadAtiva?.status !== 'arquivado' && (
                            <Button
                              aria-label="Arquivar conversa"
                              title="Arquivar conversa"
                              size="sm"
                              variant="ghost"
                              onClick={() => mudarStatus.mutate('arquivado')}
                              disabled={mudarStatus.isPending}
                            >
                              <Archive className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 overflow-y-auto space-y-3 py-4">
                      {mensagens.map((m) => (
                        <div key={m.id} className={`flex ${m.autor_tipo === 'rh' ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[75%] rounded-lg px-3 py-2 ${m.autor_tipo === 'rh' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
                          >
                            <p className="text-xs opacity-70 mb-1">
                              {m.autor_nome || m.autor_tipo} · {formatDateTime(m.created_at)}
                            </p>
                            <p className="whitespace-pre-wrap text-sm">{m.corpo}</p>
                            {Array.isArray(m.anexos) &&
                              (m.anexos as { path?: string; nome?: string }[]).map((a, i) => (
                                <button
                                  key={i}
                                  onClick={() => a.path && abrirAnexo(a.path)}
                                  className="mt-2 flex items-center gap-1 text-xs underline"
                                >
                                  <Paperclip className="h-3 w-3" />
                                  {a.nome}
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              ))}
                          </div>
                        </div>
                      ))}
                    </CardContent>
                    <div className="border-t p-3 space-y-2">
                      <Textarea
                        placeholder="Escreva uma resposta…"
                        rows={2}
                        value={novaMensagem}
                        onChange={(e) => setNovaMensagem(e.target.value)}
                      />
                      <div className="flex items-center gap-2">
                        <Input
                          type="file"
                          className="flex-1 text-xs"
                          onChange={(e) => setAnexoFile(e.target.files?.[0] ?? null)}
                        />
                        <Button
                          onClick={() => enviarMsg.mutate()}
                          disabled={!novaMensagem.trim() || enviarMsg.isPending}
                        >
                          <Send className="h-4 w-4 mr-1" />
                          Enviar
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="contatos" className="mt-4">
            <div className="flex justify-end mb-3">
              <Dialog open={newContatoOpen} onOpenChange={setNewContatoOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-1" />
                    Novo contato
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Novo contato</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor={idCampo6}>Nome *</Label>
                      <Input
                        value={contatoForm.nome}
                        onChange={(e) => setContatoForm((p) => ({ ...p, nome: e.target.value }))}
                        id={idCampo6}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo7}>Email *</Label>
                      <Input
                        type="email"
                        value={contatoForm.email}
                        onChange={(e) => setContatoForm((p) => ({ ...p, email: e.target.value }))}
                        id={idCampo7}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo8}>Telefone</Label>
                      <Input
                        value={contatoForm.telefone}
                        onChange={(e) => setContatoForm((p) => ({ ...p, telefone: e.target.value }))}
                        id={idCampo8}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo9}>Escritório</Label>
                      <Input
                        value={contatoForm.escritorio}
                        onChange={(e) => setContatoForm((p) => ({ ...p, escritorio: e.target.value }))}
                        id={idCampo9}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={() => criarContato.mutate()}
                      disabled={!contatoForm.nome || !contatoForm.email || criarContato.isPending}
                    >
                      {criarContato.isPending ? 'Salvando…' : 'Salvar'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {contatos.map((c) => (
                <Card key={c.id}>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">{c.nome}</p>
                        <p className="text-sm text-muted-foreground">{c.email}</p>
                        {c.telefone && <p className="text-xs text-muted-foreground">{c.telefone}</p>}
                        {c.escritorio && <p className="text-xs mt-1 italic">{c.escritorio}</p>}
                      </div>
                      <Badge variant={c.ativo ? 'default' : 'outline'}>{c.ativo ? 'Ativo' : 'Inativo'}</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {contatos.length === 0 && (
                <div className="col-span-full">
                  <EmptyState className="py-12" icon={Users} title="Nenhum contato cadastrado" />
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </PageLayout>
    </>
  );
}
