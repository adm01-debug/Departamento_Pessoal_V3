import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { todayLocalISO } from '@/utils/dateLocal';
import { csvEscapeCell } from '@/utils/csv';
import { supabase } from '@/integrations/supabase/client';
import { RegimentoEmPapel } from '@/components/sst/RegimentoEmPapel';
import { useRegimentoEmPapel } from '@/hooks/useRegimentoEmPapel';
import { useEmpresas } from '@/hooks/useEmpresas';
import { usePiiMask } from '@/hooks/usePiiMask';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { SyncErrorState } from '@/components/ui/sync-error-state';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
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
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { loggerService } from '@/services/loggerService';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import {
  Loader2,
  FileText,
  ShieldCheck,
  Users,
  CheckCircle2,
  Plus,
  Send,
  Bell,
  UserX,
  Download,
  Pencil,
  Archive,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { validateTablePayload } from '@/schemas/validate';
import { StatusBadge } from '@/components/ui/status-badge';
import { PageLayout } from '@/components/layout';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

type Documento = {
  id: string;
  titulo: string;
  conteudo_html: string;
  versao: number;
  status: 'RASCUNHO' | 'PUBLICADO' | 'ARQUIVADO';
  hash_sha256: string | null;
  publicado_em: string | null;
  created_at: string;
};

type Dashboard = {
  documento: { id: string; titulo: string; versao: number; publicado_em: string; hash: string } | null;
  total_colaboradores: number;
  assinados: number;
  pendentes: number;
  adesao_pct: number;
};

type Pendente = {
  colaborador_id: string;
  nome: string;
  email: string | null;
  cargo: string | null;
  departamento: string | null;
  tem_usuario: boolean;
  ultima_notificacao: string | null;
};

const AdminRegimentoInternoPage = () => {
  const { empresaAtual } = useEmpresas();
  const pii = usePiiMask();
  const [showNew, setShowNew] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novoConteudo, setNovoConteudo] = useState('');
  const [saving, setSaving] = useState(false);
  const [notificando, setNotificando] = useState(false);
  const [editando, setEditando] = useState<Documento | null>(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editConteudo, setEditConteudo] = useState('');
  const [arquivando, setArquivando] = useState<Documento | null>(null);

  const empresaId = empresaAtual?.id;

  // Data fetching via React Query: chave por empresa (multi-tenant), sem efeito manual.
  const regimentoQuery = useQuery({
    queryKey: ['sst-regimento', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const [docsRes, dashRes, pendRes] = await Promise.all([
        supabase
          .from('sst_regimento_documentos')
          .select('*')
          .eq('empresa_id', empresaId!)
          .order('versao', { ascending: false })
          .limit(50),
        supabase.rpc('sst_regimento_dashboard', { p_empresa_id: empresaId! }),
        supabase.rpc('sst_regimento_pendentes_lista', { p_empresa_id: empresaId! }),
      ]);
      if (docsRes.error) throw docsRes.error;
      if (dashRes.error) throw dashRes.error;
      return {
        documentos: (docsRes.data ?? []) as Documento[],
        dash: dashRes.data as unknown as Dashboard,
        pendentes: (pendRes.data ?? []) as Pendente[],
        // Falha na lista não é "todos assinaram": a tela diz que não conseguiu carregar.
        erroPendentes: pendRes.error,
      };
    },
  });

  if (regimentoQuery.error) {
    loggerService.error(
      'Falha ao carregar Regimento Interno',
      { empresaId },
      regimentoQuery.error instanceof Error ? regimentoQuery.error : new Error(String(regimentoQuery.error))
    );
  }

  const EMPTY_DOCS: Documento[] = useMemo(() => [], []);
  const EMPTY_PEND: Pendente[] = useMemo(() => [], []);
  const documentos = regimentoQuery.data?.documentos ?? EMPTY_DOCS;
  const dash = regimentoQuery.data?.dash ?? null;
  const pendentes = regimentoQuery.data?.pendentes ?? EMPTY_PEND;
  const loading = regimentoQuery.isPending && !!empresaId;

  // A cópia assinada em papel acompanha o documento vigente: é dele que a pessoa está pendente.
  const documentoId = dash?.documento?.id;
  const papel = useRegimentoEmPapel(empresaId ?? undefined, documentoId);

  const carregar = () => {
    void regimentoQuery.refetch();
  };

  const proximaVersao = useMemo(
    () => (documentos.length ? Math.max(...documentos.map((d) => d.versao)) + 1 : 1),
    [documentos]
  );

  const criarDocumento = async () => {
    if (!empresaAtual?.id) return;
    if (!novoTitulo.trim() || !novoConteudo.trim()) {
      toast.error('Título e conteúdo são obrigatórios');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from('sst_regimento_documentos').insert(
        validateTablePayload(
          'sst_regimento_documentos',
          {
            empresa_id: empresaAtual.id,
            titulo: novoTitulo.trim(),
            conteudo_html: novoConteudo,
            versao: proximaVersao,
            status: 'RASCUNHO',
          },
          'AdminRegimentoInternoPage:sst_regimento_documentos'
        )
      );
      if (error) throw error;
      toast.success('Rascunho criado');
      setShowNew(false);
      setNovoTitulo('');
      setNovoConteudo('');
      carregar();
    } catch (err) {
      loggerService.error(
        'Falha ao criar documento',
        { empresaId: empresaAtual?.id },
        err instanceof Error ? err : new Error(String(err))
      );
      toast.error('Falha ao criar documento');
    } finally {
      setSaving(false);
    }
  };

  const publicar = async (id: string) => {
    try {
      const { error } = await supabase.rpc('sst_regimento_publicar', { p_documento_id: id });
      if (error) throw error;
      toast.success('Documento publicado e vigente');
      carregar();
    } catch (err) {
      loggerService.error(
        'Falha ao publicar documento',
        { documentoId: id },
        err instanceof Error ? err : new Error(String(err))
      );
      toast.error('Falha ao publicar');
    }
  };

  const abrirEdicao = (d: Documento) => {
    setEditando(d);
    setEditTitulo(d.titulo);
    setEditConteudo(d.conteudo_html);
  };

  // Só rascunhos são editáveis: o documento publicado tem hash SHA-256 que as assinaturas referenciam.
  const salvarEdicao = useMutation({
    mutationFn: async (doc: Documento) => {
      const { data, error } = await supabase
        .from('sst_regimento_documentos')
        .update(
          validateTablePayload(
            'sst_regimento_documentos',
            { titulo: editTitulo.trim(), conteudo_html: editConteudo },
            'AdminRegimentoInternoPage:sst_regimento_documentos:editar'
          )
        )
        .eq('id', doc.id)
        .eq('empresa_id', empresaId!)
        .eq('status', 'RASCUNHO')
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Rascunho não encontrado ou já publicado.');
    },
    onSuccess: () => {
      toast.success('Rascunho atualizado');
      setEditando(null);
      carregar();
    },
    onError: (err, doc) => {
      loggerService.error(
        'Falha ao editar rascunho',
        { documentoId: doc.id },
        err instanceof Error ? err : new Error(String(err))
      );
      toast.error(safeErrorMessage(err, 'Falha ao salvar o rascunho.'));
    },
  });

  const confirmarEdicao = () => {
    if (!editando || !empresaId) return;
    if (!editTitulo.trim() || !editConteudo.trim()) {
      toast.error('Título e conteúdo são obrigatórios');
      return;
    }
    salvarEdicao.mutate(editando);
  };

  // Arquivar o vigente encerra a coleta de assinaturas; o histórico e as assinaturas já feitas são mantidos.
  const arquivar = useMutation({
    mutationFn: async (doc: Documento) => {
      const { data, error } = await supabase
        .from('sst_regimento_documentos')
        .update(
          validateTablePayload(
            'sst_regimento_documentos',
            { status: 'ARQUIVADO' },
            'AdminRegimentoInternoPage:sst_regimento_documentos:arquivar'
          )
        )
        .eq('id', doc.id)
        .eq('empresa_id', empresaId!)
        .eq('status', 'PUBLICADO')
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Documento não encontrado ou já arquivado.');
    },
    onSuccess: () => {
      toast.success('Documento arquivado');
      setArquivando(null);
      carregar();
    },
    onError: (err, doc) => {
      loggerService.error(
        'Falha ao arquivar documento',
        { documentoId: doc.id },
        err instanceof Error ? err : new Error(String(err))
      );
      toast.error(safeErrorMessage(err, 'Falha ao arquivar o documento.'));
    },
  });

  const notificarPendentes = async () => {
    if (!empresaAtual?.id || notificando) return;
    setNotificando(true);
    try {
      const { data, error } = await supabase.rpc('sst_regimento_notificar_pendentes', {
        p_empresa_id: empresaAtual.id,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      const notif = row?.notificados ?? 0;
      const semUser = row?.sem_user ?? 0;
      if (notif === 0) {
        toast.info('Nenhum colaborador pendente para notificar agora (dedupe de 7 dias).');
      } else {
        toast.success(`${notif} colaborador(es) notificado(s)${semUser ? ` · ${semUser} sem usuário` : ''}`);
      }
    } catch (err) {
      loggerService.error(
        'Falha ao notificar pendentes',
        { empresaId: empresaAtual?.id },
        err instanceof Error ? err : new Error(String(err))
      );
      toast.error(safeErrorMessage(err, 'Falha ao notificar pendentes.'));
    } finally {
      setNotificando(false);
    }
  };

  return (
    <PageLayout
      title="Regimento Interno"
      description="Publique e colete assinaturas eletrônicas com cadeia de integridade SHA-256."
      icon={<ShieldCheck className="h-5 w-5 text-primary-foreground" />}
      backTo="/sst"
      actions={
        <Dialog open={showNew} onOpenChange={setShowNew}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Novo Documento
            </Button>
          </DialogTrigger>
          <DialogContent size="lg">
            <DialogHeader>
              <DialogTitle>Novo Rascunho — v{proximaVersao}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input
                placeholder="Título (ex.: Regimento Interno de SST 2026)"
                value={novoTitulo}
                onChange={(e) => setNovoTitulo(e.target.value)}
              />
              <Textarea
                placeholder="Conteúdo (HTML permitido)"
                value={novoConteudo}
                onChange={(e) => setNovoConteudo(e.target.value)}
                rows={16}
              />
              <div className="flex justify-end">
                <Button onClick={criarDocumento} disabled={saving} className="gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                  Salvar Rascunho
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <p className="text-label text-muted-foreground">Vigente</p>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold truncate">{dash?.documento?.titulo ?? '—'}</div>
            {dash?.documento && <Badge variant="secondary">v{dash.documento.versao}</Badge>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-label text-muted-foreground flex items-center gap-2">
              <Users className="h-4 w-4" /> Colaboradores Ativos
            </p>
          </CardHeader>
          <CardContent>
            <div className="text-data">{dash?.total_colaboradores ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-label text-muted-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" /> Assinaram
            </p>
          </CardHeader>
          <CardContent>
            <div className="text-data">{dash?.assinados ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-label text-muted-foreground">Adesão</p>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-data">{dash?.adesao_pct ?? 0}%</div>
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-1"
              onClick={notificarPendentes}
              disabled={notificando || !dash?.documento}
            >
              {notificando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3" />}
              Notificar pendentes
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <UserX className="h-4 w-4 text-destructive" /> Colaboradores Pendentes
            {regimentoQuery.data?.erroPendentes ? '' : ` (${pendentes.length})`}
          </CardTitle>
          <Button
            size="sm"
            variant="outline"
            className="gap-1"
            disabled={pendentes.length === 0}
            onClick={() => {
              const header = 'Nome;Email;Cargo;Departamento;Tem Usuário;Última Notificação\n';
              const rows = pendentes
                .map((p) =>
                  [
                    p.nome ?? '',
                    p.email ?? '',
                    p.cargo ?? '',
                    p.departamento ?? '',
                    p.tem_usuario ? 'Sim' : 'Não',
                    p.ultima_notificacao ? new Date(p.ultima_notificacao).toLocaleString('pt-BR') : '—',
                  ]
                    .map((celula) => csvEscapeCell(celula, ';'))
                    .join(';')
                )
                .join('\n');
              const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `regimento-pendentes-${todayLocalISO()}.csv`;
              a.click();
              URL.revokeObjectURL(url);
              // Trilha LGPD — o CSV carrega nome/e-mail dos colaboradores.
              void registrarAcessoPII('regimento_pendentes', 'export', {
                empresaId,
                registroCount: pendentes.length || 1,
              });
            }}
          >
            <Download className="h-3 w-3" /> Exportar CSV
          </Button>
        </CardHeader>
        <CardContent>
          {!dash?.documento ? (
            <div className="text-sm text-muted-foreground">Publique um documento para acompanhar as pendências.</div>
          ) : regimentoQuery.data?.erroPendentes ? (
            <SyncErrorState
              error={regimentoQuery.data.erroPendentes}
              onRetry={() => void regimentoQuery.refetch()}
              entityName="colaboradores pendentes"
            />
          ) : pendentes.length === 0 ? (
            <div className="text-sm text-muted-foreground">🎉 Todos os colaboradores ativos já assinaram.</div>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Colaborador</TableHead>
                    <TableHead>Cargo</TableHead>
                    <TableHead>Departamento</TableHead>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Última Notificação</TableHead>
                    <TableHead>Assinado em papel</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendentes.map((p) => (
                    <TableRow key={p.colaborador_id}>
                      <TableCell>
                        <div className="font-medium">{p.nome}</div>
                        <div className="text-xs text-muted-foreground">{p.email ? pii.email(p.email) : '—'}</div>
                      </TableCell>
                      <TableCell className="text-sm">{p.cargo ?? '—'}</TableCell>
                      <TableCell className="text-sm">{p.departamento ?? '—'}</TableCell>
                      <TableCell>
                        {p.tem_usuario ? (
                          <Badge variant="secondary">Vinculado</Badge>
                        ) : (
                          <Badge variant="outline" className="text-destructive border-destructive">
                            Sem acesso
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {p.ultima_notificacao ? new Date(p.ultima_notificacao).toLocaleString('pt-BR') : '—'}
                      </TableCell>
                      <TableCell>
                        {empresaId && documentoId ? (
                          <RegimentoEmPapel
                            empresaId={empresaId}
                            documentoId={documentoId}
                            colaboradorId={p.colaborador_id}
                            nome={p.nome}
                            registro={papel.data?.get(p.colaborador_id)}
                            falhou={papel.isError}
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">Publique o documento para registrar</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Versões</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : regimentoQuery.isError ? (
            <EstadoErroConsulta
              variante="compacto"
              titulo="Não foi possível carregar o regimento interno"
              onTentarNovamente={() => void regimentoQuery.refetch()}
            />
          ) : documentos.length === 0 ? (
            <EmptyState className="py-12" icon={FileText} title="Nenhum documento criado ainda" />
          ) : (
            <div className="space-y-2">
              {documentos.map((d) => (
                <div key={d.id} className="flex items-center justify-between border rounded-md p-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{d.titulo}</div>
                    <div className="text-xs text-muted-foreground">
                      v{d.versao} · {new Date(d.created_at).toLocaleDateString('pt-BR')}
                      {d.hash_sha256 && <> · hash {d.hash_sha256.slice(0, 12)}…</>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={d.status} />
                    {d.status === 'RASCUNHO' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => abrirEdicao(d)} className="gap-1">
                          <Pencil className="h-3 w-3" /> Editar
                        </Button>
                        <Button size="sm" onClick={() => publicar(d.id)} className="gap-1">
                          <Send className="h-3 w-3" /> Publicar
                        </Button>
                      </>
                    )}
                    {d.status === 'PUBLICADO' && (
                      <Button size="sm" variant="outline" onClick={() => setArquivando(d)} className="gap-1">
                        <Archive className="h-3 w-3" /> Arquivar
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editando} onOpenChange={(open) => !open && setEditando(null)}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>Editar Rascunho — v{editando?.versao}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Título"
              aria-label="Título do rascunho"
              value={editTitulo}
              onChange={(e) => setEditTitulo(e.target.value)}
            />
            <Textarea
              placeholder="Conteúdo (HTML permitido)"
              aria-label="Conteúdo do rascunho"
              value={editConteudo}
              onChange={(e) => setEditConteudo(e.target.value)}
              rows={16}
            />
            <div className="flex justify-end">
              <Button onClick={confirmarEdicao} disabled={salvarEdicao.isPending} className="gap-2">
                {salvarEdicao.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
                Salvar alterações
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!arquivando} onOpenChange={(open) => !open && setArquivando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Arquivar &quot;{arquivando?.titulo}&quot; (v{arquivando?.versao})?
            </AlertDialogTitle>
            <AlertDialogDescription>
              O documento deixa de ser o vigente e os colaboradores não poderão mais assiná-lo. As assinaturas já
              coletadas e o hash de integridade são mantidos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={arquivar.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={arquivar.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (arquivando) arquivar.mutate(arquivando);
              }}
            >
              {arquivar.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageLayout>
  );
};

export default AdminRegimentoInternoPage;
