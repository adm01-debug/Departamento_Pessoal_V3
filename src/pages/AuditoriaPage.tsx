import { PageTitle } from '@/components/PageTitle';
import { useState, useMemo, useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyList } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { auditoriaService } from '@/services/auditoriaService';
import { AtividadeUsuarioPanel } from '@/components/auditoria/AtividadeUsuarioPanel';
import { usuariosDaTrilha } from '@/components/auditoria/atividadeUsuario';
import { Shield, Eye, Clock, User, Database, FileSpreadsheet } from 'lucide-react';
import { useExcelExport } from '@/hooks/useExcelExport';
import { useEmpresas } from '@/hooks/useEmpresas';
import { usePiiMask } from '@/hooks/usePiiMask';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { motion, AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
const acaoColors: Record<string, string> = {
  INSERT: 'bg-success/15 text-success border-0',
  UPDATE: 'bg-info/15 text-info border-0',
  DELETE: 'bg-destructive/15 text-destructive border-0',
};

/** Linha de log de auditoria exibida no drawer de detalhes */
interface AuditLogRow {
  id?: string | null;
  tabela?: string | null;
  registro_id?: string | null;
  acao?: string | null;
  created_at?: string | null;
  user_id?: string | null;
  user_email?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  dados_anteriores?: unknown;
  dados_novos?: unknown;
  [key: string]: unknown;
}

export default function AuditoriaPage() {
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const [search, setSearch] = useState('');
  const [tabelaFilter, setTabelaFilter] = useState('todos');
  const [acaoFilter, setAcaoFilter] = useState('todos');
  const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);

  const { exportarExcel } = useExcelExport();
  const { empresaAtual } = useEmpresas();
  const pii = usePiiMask();
  const empresaId = empresaAtual?.id || '';

  const {
    data: logs,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['auditoria', empresaId],
    queryFn: () => auditoriaService.listar(empresaId, { limite: 500 }),
    enabled: !!empresaId,
  });

  // O RPC `listar_auditoria` retorna colunas canônicas; campos do log de origem
  // (user_email, ip_address, dados_anteriores, dados_novos...) vivem em `payload`.
  const rows = useMemo<AuditLogRow[]>(() => (logs ?? []).map((l) => ({ ...l, ...(l.payload ?? {}) })), [logs]);

  // Quem aparece na trilha carregada — alimenta o seletor do painel por usuário
  // sem uma segunda consulta ao banco.
  const usuarios = useMemo(() => usuariosDaTrilha(rows), [rows]);

  const uniqueTables = useMemo((): string[] => {
    return Array.from(new Set(rows.map((l) => l.tabela).filter((t): t is string => typeof t === 'string'))).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((l) => {
      const matchSearch =
        !search ||
        String(l.user_email ?? '')
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        String(l.registro_id ?? '')
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchTabela = tabelaFilter === 'todos' || l.tabela === tabelaFilter;
      const matchAcao = acaoFilter === 'todos' || l.acao === acaoFilter;
      return matchSearch && matchTabela && matchAcao;
    });
  }, [rows, search, tabelaFilter, acaoFilter]);

  const handleExport = () => {
    if (!filtered.length) return;
    void registrarAcessoPII('auditoria', 'export', {
      empresaId,
      registroCount: filtered.length,
    });
    exportarExcel(
      'Log de Auditoria',
      filtered.map((l) => ({
        ...(pii.deep(l) as Record<string, unknown>),
        data: new Date(l.created_at ?? '').toLocaleString('pt-BR'),
        dados_anteriores: JSON.stringify(pii.deep(l.dados_anteriores)),
        dados_novos: JSON.stringify(pii.deep(l.dados_novos)),
        user_email: l.user_email ? pii.email(l.user_email) : l.user_email,
      })),
      ['data', 'tabela', 'acao', 'user_email', 'ip_address', 'dados_anteriores', 'dados_novos']
    );
  };
  const renderJson = (json: unknown) => {
    if (!json) return <span className="text-muted-foreground italic text-xs">Sem dados</span>;
    return (
      <pre className="text-[10px] p-2 bg-muted/50 rounded-lg overflow-x-auto font-mono text-foreground/80 border border-border max-h-[200px]">
        {JSON.stringify(json, null, 2)}
      </pre>
    );
  };

  return (
    <>
      <PageTitle title="Auditoria" description="Logs e trilha de auditoria do sistema" />
      <PageLayout
        title="Auditoria"
        description="Log de auditoria do sistema"
        icon={<Shield className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-info"
        actions={
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl gap-2 font-body"
            onClick={handleExport}
            disabled={!filtered?.length}
          >
            <FileSpreadsheet className="h-4 w-4 text-success" />
            Exportar Logs
          </Button>
        }
      >
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1">
            <DataTableToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Buscar por usuário ou ID do registro..."
            />
          </div>
          <div className="flex gap-2">
            <Select value={tabelaFilter} onValueChange={setTabelaFilter}>
              <SelectTrigger className="w-[180px] rounded-xl">
                <SelectValue placeholder="Tabela" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as Tabelas</SelectItem>
                {uniqueTables.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={acaoFilter} onValueChange={setAcaoFilter}>
              <SelectTrigger className="w-[150px] rounded-xl">
                <SelectValue placeholder="Ação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as Ações</SelectItem>
                <SelectItem value="INSERT">Inclusão</SelectItem>
                <SelectItem value="UPDATE">Alteração</SelectItem>
                <SelectItem value="DELETE">Exclusão</SelectItem>
                <SelectItem value="EXECUTE_CALC">Cálculo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <AtividadeUsuarioPanel usuarios={usuarios} />

        {isLoading ? (
          <div className="flex justify-center p-8">
            <Spinner size="lg" />
          </div>
        ) : isError ? (
          <EstadoErroConsulta
            data-testid="auditoria-erro"
            titulo="Não foi possível carregar a trilha de auditoria"
            descricao="Os registros de auditoria não chegaram. Em conformidade, este estado nunca pode ser lido como 'nenhuma alteração registrada'."
            onTentarNovamente={() => void refetch()}
          />
        ) : !filtered.length ? (
          <EmptyList entityName="registro de auditoria" />
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="rounded-2xl border border-border overflow-hidden shadow-elevated"
          >
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-display font-semibold w-[180px]">Data</TableHead>
                  <TableHead className="font-display font-semibold">Tabela</TableHead>
                  <TableHead className="font-display font-semibold">Ação</TableHead>
                  <TableHead className="font-display font-semibold">Usuário</TableHead>
                  <TableHead className="font-display font-semibold w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence>
                  {filtered.map((log, index) => (
                    <motion.tr
                      key={log.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.01 }}
                      className="hover:bg-accent/30 transition-colors group cursor-pointer"
                      onClick={() => setSelectedLog(log)}
                    >
                      <TableCell className="font-body text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3 w-3" />
                          {log.created_at ? new Date(log.created_at).toLocaleString('pt-BR') : '—'}
                        </div>
                      </TableCell>
                      <TableCell className="font-body font-medium">
                        <div className="flex items-center gap-2">
                          <Database className="h-3.5 w-3.5 text-primary/60" />
                          {log.tabela}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={acaoColors[log.acao ?? ''] || 'bg-muted text-muted-foreground border-0'}>
                          {log.acao}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-body text-sm">
                        <div className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5 text-muted-foreground" />
                          {log.user_email || 'Sistema'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="Ver detalhes"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </TableBody>
            </Table>
          </motion.div>
        )}

        <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0 border-border shadow-elevated rounded-2xl">
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0 border-border/30 shadow-elevated">
          <DialogContent
            size="lg"
            className="max-h-[90vh] overflow-hidden flex flex-col p-0 border-border/30 shadow-elevated rounded-2xl"
          >
            <DialogHeader className="p-6 pb-2">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-primary/10 rounded-xl">
                  <Shield className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <DialogTitle>Detalhes do Log</DialogTitle>
                  <DialogDescription className="font-body">
                    Registro de alteração na tabela{' '}
                    <span className="font-semibold text-foreground">{selectedLog?.tabela}</span>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <ScrollArea className="flex-1 p-6 pt-2">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <Card className="bg-muted/30 border-none shadow-none">
                  <CardContent className="p-4 flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Data e Hora
                    </span>
                    <span className="text-sm font-medium">
                      {selectedLog?.created_at ? new Date(selectedLog.created_at).toLocaleString('pt-BR') : '-'}
                    </span>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30 border-none shadow-none">
                  <CardContent className="p-4 flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Usuário
                    </span>
                    <span className="text-sm font-medium">
                      {selectedLog?.user_email || 'Automatizado pelo Sistema'}
                    </span>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30 border-none shadow-none">
                  <CardContent className="p-4 flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Ação
                    </span>
                    <Badge
                      className={cn(
                        'w-fit',
                        (selectedLog?.acao ? acaoColors[selectedLog.acao] : undefined) || 'bg-muted'
                      )}
                    >
                      {selectedLog?.acao}
                    </Badge>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30 border-none shadow-none">
                  <CardContent className="p-4 flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Endereço IP
                    </span>
                    <span className="text-sm font-medium font-mono">{selectedLog?.ip_address || 'N/A'}</span>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-1.5 block">
                    Dados Anteriores
                  </div>
                  {renderJson(selectedLog?.dados_anteriores)}
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-1.5 block">
                    Novos Dados
                  </div>
                  {renderJson(selectedLog?.dados_novos)}
                </div>
                {selectedLog?.user_agent && (
                  <div>
                    <Label
                      className="text-[11px] uppercase tracking-widest text-muted-foreground mb-1.5 block"
                      htmlFor={`user-agent-label-${uid}`}
                    >
                      User Agent
                    </Label>
                    <div
                      className="text-[10px] p-2 bg-muted/30 rounded-lg text-muted-foreground font-mono break-all border border-border"
                      id={`user-agent-label-${uid}`}
                    >
                      {selectedLog.user_agent}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            <div className="p-4 bg-muted/20 border-t border-border flex justify-end">
              <Button variant="outline" onClick={() => setSelectedLog(null)} className="rounded-xl">
                Fechar
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </PageLayout>
    </>
  );
}
