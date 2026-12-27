/**
 * PAINEL DE MANUTENÇÃO E OBSERVABILIDADE — porta de entrada única das rotinas
 * e views que existiam no banco sem nada que as alcançasse.
 *
 * Rota sugerida: `/admin/manutencao` (registrada pelo orquestrador).
 *
 * POR QUE PÁGINA NOVA, E NÃO EXTENSÃO DE UMA DAS QUATRO EXISTENTES
 *  • `AdminOperacaoPage` já consolida 7 consultas de RPC mais duas seções
 *    extraídas; as cinco seções daqui dobrariam o arquivo, contra a regra de
 *    diff mínimo do AGENTS.md §2.4.
 *  • `AdminSecurityPage` é o fluxo de resolver alerta de `security_alerts`
 *    (tem escrita); `AdminTelemetriaPage` é `query_telemetry` (tabela própria,
 *    com gráficos e export); `AuditoriaPage` é a trilha por empresa via RPC
 *    `listar_auditoria`.
 *  • O que une esta tela é outra coisa: objetos que só a chave de serviço
 *    alcança, e a regra de que a trilha de auditoria não tem caminho de
 *    escrita pela interface. Essa garantia é da PÁGINA (nenhum formulário,
 *    nenhum botão de excluir), e seria perdida ao misturar com uma tela que
 *    escreve.
 */
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { EmptyState } from '@/components/ui/empty-state';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Activity,
  BadgeCheck,
  Banknote,
  Eye,
  Gauge,
  Play,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useManutencaoRotinas } from '@/hooks/useManutencaoRotinas';
import { useObservabilidadeDp } from '@/hooks/useObservabilidadeDp';
import { useTrilhaAuditoriaUnificada } from '@/hooks/useTrilhaAuditoriaUnificada';
import { useAcessoBancarioAuditoria } from '@/hooks/useAcessoBancarioAuditoria';
import { useNineboxHomologacao } from '@/hooks/useNineboxHomologacao';
import {
  FILTRO_TODOS,
  VAZIO_ACESSO_BANCARIO_DESCRICAO,
  VAZIO_ACESSO_BANCARIO_TITULO,
  recomendacaoAdvisor,
  rotuloSeveridade,
} from '@/schemas/manutencaoObservabilidade';

function dataHora(valor: string | null | undefined): string {
  if (!valor) return '—';
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleString('pt-BR');
}

function numero(valor: number | null | undefined, casas = 0): string {
  if (valor === null || valor === undefined) return '—';
  const n = Number(valor);
  return Number.isFinite(n) ? n.toFixed(casas) : '—';
}

function varianteSeveridade(severity: string | null): 'destructive' | 'default' | 'secondary' | 'outline' {
  const s = (severity ?? '').toUpperCase();
  if (s === 'HIGH') return 'destructive';
  if (s === 'MEDIUM') return 'default';
  if (s === 'LOW') return 'secondary';
  return 'outline';
}

export default function AdminManutencaoObservabilidadePage() {
  const rotinas = useManutencaoRotinas();
  const observabilidade = useObservabilidadeDp();
  const trilha = useTrilhaAuditoriaUnificada();
  const bancario = useAcessoBancarioAuditoria();
  const ninebox = useNineboxHomologacao();

  const atualizarTudo = () => {
    rotinas.refetch();
    observabilidade.refetch();
    trilha.refetch();
    ninebox.refetch();
    if (bancario.aberta) bancario.refetch();
  };

  return (
    <>
      <PageTitle
        title="Manutenção e Observabilidade"
        description="Advisors de segurança, consultas lentas, trilha unificada de auditoria e rotinas de manutenção"
      />
      <PageLayout
        backTo="/configuracoes"
        title="Manutenção e Observabilidade"
        description="Advisors de segurança, consultas lentas, trilhas de auditoria e as rotinas de manutenção do banco"
        icon={<Wrench className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-info"
        actions={
          <Button variant="outline" size="sm" className="gap-2 rounded-xl" onClick={atualizarTudo}>
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </Button>
        }
      >
        <div className="space-y-6">
          {/* (a) Advisors de segurança + efeito do gatilho rls_auto_enable */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-heading flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-primary" />
                Advisors de segurança (dp_security_advisors)
              </CardTitle>
              <Badge variant={observabilidade.advisorsAltos > 0 ? 'destructive' : 'outline'}>
                {observabilidade.advisorsAltos > 0
                  ? `${observabilidade.advisorsAltos} de severidade alta`
                  : 'nenhum de severidade alta'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md border border-border p-3 text-sm" data-testid="gatilho-rls-auto-enable">
                <p className="font-medium">Gatilho de evento rls_auto_enable</p>
                <p className="text-muted-foreground mt-1">
                  Não se executa: é gatilho de DDL, dispara a cada criação de tabela em <code>public</code> e liga a RLS
                  nela. O estado dele em <code>pg_event_trigger</code> não é legível pelo aplicativo — o que se observa
                  aqui é o efeito.
                </p>
                <p
                  className={`mt-2 ${observabilidade.gatilhoRls.coerente ? 'text-muted-foreground' : 'text-destructive'}`}
                >
                  {observabilidade.gatilhoRls.texto}
                </p>
              </div>

              {observabilidade.advisorsLoading ? (
                <TableSkeleton rows={3} />
              ) : observabilidade.advisorsErro ? (
                <EstadoErroConsulta
                  variante="compacto"
                  data-testid="advisors-erro"
                  titulo="Não foi possível carregar os advisors"
                  descricao="Sem esta leitura, a tela não pode afirmar que não há problema de segurança pendente."
                  onTentarNovamente={observabilidade.refetch}
                />
              ) : observabilidade.advisors.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhum advisor aberto: toda tabela dp_* tem RLS e toda função dp_* está documentada.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Severidade</TableHead>
                      <TableHead>Objeto</TableHead>
                      <TableHead>Categoria</TableHead>
                      <TableHead>O que fazer</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {observabilidade.advisors.map((a) => (
                      <TableRow key={`${a.category}:${a.object_name}`}>
                        <TableCell>
                          <Badge variant={varianteSeveridade(a.severity)}>{rotuloSeveridade(a.severity)}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{a.object_name ?? '—'}</TableCell>
                        <TableCell className="font-mono text-xs">{a.category ?? '—'}</TableCell>
                        <TableCell className="text-sm">
                          <p>{recomendacaoAdvisor(a.category)}</p>
                          {a.fix_sql && (
                            <code className="mt-1 block rounded bg-muted p-1.5 text-[11px] break-all">{a.fix_sql}</code>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* (b) Consultas lentas */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-heading flex items-center gap-2">
                <Gauge className="h-4 w-4 text-primary" />
                Consultas lentas (dp_slow_queries)
              </CardTitle>
              <Badge variant="outline">média acima de 100 ms</Badge>
            </CardHeader>
            <CardContent>
              {observabilidade.queriesLentasLoading ? (
                <TableSkeleton rows={3} />
              ) : observabilidade.queriesLentasErro ? (
                <EstadoErroConsulta
                  variante="compacto"
                  data-testid="queries-lentas-erro"
                  titulo="Não foi possível carregar as consultas lentas"
                  descricao="Lista vazia por falha de leitura não significa banco rápido."
                  onTentarNovamente={observabilidade.refetch}
                />
              ) : observabilidade.queriesLentas.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhuma consulta com média acima de 100 ms no período acumulado por pg_stat_statements.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[110px]">Média</TableHead>
                      <TableHead className="w-[90px]">Chamadas</TableHead>
                      <TableHead className="w-[110px]">Cache</TableHead>
                      <TableHead>Consulta</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {observabilidade.queriesLentas.map((q, indice) => (
                      <TableRow key={`${indice}:${q.query_snippet ?? ''}`}>
                        <TableCell className="font-mono text-xs">{numero(q.avg_ms, 1)} ms</TableCell>
                        <TableCell className="font-mono text-xs">{numero(q.calls)}</TableCell>
                        <TableCell className="font-mono text-xs">{numero(q.cache_hit_pct, 0)}%</TableCell>
                        <TableCell>
                          <code className="block text-[11px] break-all text-muted-foreground">
                            {q.query_snippet ?? '—'}
                          </code>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* (c) Trilha unificada de auditoria — somente leitura */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-heading flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-primary" />
                Trilha unificada de auditoria (v_audit_events_unified)
              </CardTitle>
              <Badge variant="outline">somente leitura</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Oito tabelas de auditoria do banco em uma só lista. A trilha não pode ser alterada por esta tela: não há
                editar nem excluir aqui, e o banco só concede leitura ao usuário.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <Label htmlFor="trilha-de">De</Label>
                  <Input
                    id="trilha-de"
                    type="date"
                    className="w-auto"
                    value={trilha.janela.de}
                    onChange={(e) => trilha.setJanela({ ...trilha.janela, de: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="trilha-ate">Até</Label>
                  <Input
                    id="trilha-ate"
                    type="date"
                    className="w-auto"
                    value={trilha.janela.ate}
                    onChange={(e) => trilha.setJanela({ ...trilha.janela, ate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="trilha-ator">Ator</Label>
                  <Select value={trilha.ator} onValueChange={trilha.setAtor}>
                    <SelectTrigger id="trilha-ator" className="w-[220px]">
                      <SelectValue placeholder="Todos os atores" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={FILTRO_TODOS}>Todos os atores</SelectItem>
                      {trilha.atores.map((a) => (
                        <SelectItem key={a} value={a}>
                          {a.slice(0, 8)}…
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="trilha-tipo">Tipo de evento</Label>
                  <Select value={trilha.tipoEvento} onValueChange={trilha.setTipoEvento}>
                    <SelectTrigger id="trilha-tipo" className="w-[220px]">
                      <SelectValue placeholder="Todos os tipos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={FILTRO_TODOS}>Todos os tipos</SelectItem>
                      {trilha.tiposEvento.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="ghost" size="sm" onClick={trilha.limparFiltros}>
                  Limpar filtros
                </Button>
              </div>

              {trilha.problemaJanela && (
                <p role="alert" className="text-sm text-destructive" data-testid="erro-janela-trilha">
                  {trilha.problemaJanela}
                </p>
              )}
              {trilha.noTeto && (
                <p className="text-xs text-muted-foreground" data-testid="aviso-teto-trilha">
                  Mostrando só os eventos mais recentes do período — há outros antes deles. Encurte o período para ver o
                  resto.
                </p>
              )}

              {trilha.isLoading ? (
                <TableSkeleton rows={4} />
              ) : trilha.isError ? (
                <EstadoErroConsulta
                  variante="compacto"
                  data-testid="trilha-erro"
                  titulo="Não foi possível carregar a trilha de auditoria"
                  descricao="Este estado nunca pode ser lido como 'nenhuma alteração registrada'."
                  onTentarNovamente={trilha.refetch}
                />
              ) : trilha.linhas.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhum evento no período e nos filtros escolhidos.
                </p>
              ) : (
                <Table data-testid="trilha-unificada">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[170px]">Data</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead>Evento</TableHead>
                      <TableHead>Entidade</TableHead>
                      <TableHead>Ator</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trilha.linhas.map((l) => (
                      <TableRow key={l.chave}>
                        <TableCell className="text-xs text-muted-foreground">{dataHora(l.created_at)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {l.source_table ?? '—'}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{l.acao ?? '—'}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {l.entidade ?? '—'}
                          {l.entidade_id ? `#${l.entidade_id.slice(0, 8)}` : ''}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {l.user_id ? `${l.user_id.slice(0, 8)}…` : 'sistema'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* (d) Trilha de acesso a dado bancário */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-heading flex items-center gap-2">
                <Banknote className="h-4 w-4 text-primary" />
                Acesso a dado bancário (auditoria_acesso_bancario)
              </CardTitle>
              <Badge variant="outline">
                {rotinas.acessoBancarioTotal === null
                  ? 'total indisponível'
                  : `${rotinas.acessoBancarioTotal} registro(s)`}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Identificador de registro e endereço de IP aparecem sempre mascarados, para qualquer papel — inclusive
                administrador. Abrir esta trilha é, ele mesmo, um acesso registrado na auditoria do sistema.
              </p>
              {!bancario.aberta ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={bancario.abrir}
                  disabled={!bancario.podeAbrir}
                  data-testid="abrir-trilha-bancaria"
                >
                  <Eye className="h-4 w-4" />
                  Abrir trilha (o acesso será registrado)
                </Button>
              ) : bancario.isLoading ? (
                <TableSkeleton rows={3} />
              ) : bancario.isError ? (
                <EstadoErroConsulta
                  variante="compacto"
                  data-testid="bancario-erro"
                  titulo="Não foi possível ler a trilha de acesso bancário"
                  descricao="Como o registro do acesso e a leitura andam juntos, uma falha aqui não pode ser lida como trilha vazia."
                  onTentarNovamente={bancario.refetch}
                />
              ) : bancario.vazia ? (
                <EmptyState
                  icon={BadgeCheck}
                  title={VAZIO_ACESSO_BANCARIO_TITULO}
                  description={VAZIO_ACESSO_BANCARIO_DESCRICAO}
                />
              ) : (
                <Table data-testid="trilha-bancaria">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[170px]">Data</TableHead>
                      <TableHead>Ação</TableHead>
                      <TableHead>Tabela</TableHead>
                      <TableHead>Registro</TableHead>
                      <TableHead>Campos</TableHead>
                      <TableHead>Quem</TableHead>
                      <TableHead>IP</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bancario.linhas.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="text-xs text-muted-foreground">{dataHora(l.created_at)}</TableCell>
                        <TableCell className="font-mono text-xs">{l.action}</TableCell>
                        <TableCell className="font-mono text-xs">{l.table_name}</TableCell>
                        <TableCell className="font-mono text-xs">{l.record_id_mascarado}</TableCell>
                        <TableCell className="font-mono text-xs">{(l.campos ?? []).join(', ') || '—'}</TableCell>
                        <TableCell className="font-mono text-xs">{l.autor_mascarado}</TableCell>
                        <TableCell className="font-mono text-xs">{l.ip_mascarado}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* (d.2) Homologação do Nine Box */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-heading flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-primary" />
                Homologação do Nine Box (ninebox_permissoes_homologacao)
              </CardTitle>
              <Badge variant="outline">
                {`${ninebox.vigentes} vigente(s)${ninebox.vencidas > 0 ? ` · ${ninebox.vencidas} vencida(s)` : ''}`}
              </Badge>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">
                Liberações temporárias da prévia do Nine Box. Somente leitura: conceder e revogar exigem policy e trilha
                próprias, que a tabela ainda não tem.
              </p>
              {ninebox.isLoading ? (
                <TableSkeleton rows={2} />
              ) : ninebox.isError ? (
                <EstadoErroConsulta
                  variante="compacto"
                  data-testid="ninebox-erro"
                  titulo="Não foi possível ler as permissões de homologação"
                  descricao="Sem a leitura, a tela não pode afirmar que ninguém está com a prévia liberada."
                  onTentarNovamente={ninebox.refetch}
                />
              ) : ninebox.permissoes.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Nenhuma liberação de homologação cadastrada.
                </p>
              ) : (
                <Table data-testid="tabela-ninebox">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Situação</TableHead>
                      <TableHead>Criada em</TableHead>
                      <TableHead>Expira em</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ninebox.permissoes.map((p) => (
                      <TableRow key={p.user_id}>
                        <TableCell className="font-mono text-xs">{`${p.user_id.slice(0, 8)}…`}</TableCell>
                        <TableCell>
                          <Badge variant={p.vigente ? 'secondary' : p.vencida ? 'destructive' : 'outline'}>
                            {p.vigente ? 'Vigente' : p.vencida ? 'Vencida' : 'Desabilitada'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{dataHora(p.criado_em)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{dataHora(p.expira_em)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* (e) Rotinas de manutenção */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-heading flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Rotinas de manutenção
              </CardTitle>
              <Badge variant={rotinas.podeExecutar ? 'outline' : 'destructive'}>
                {rotinas.podeExecutar ? 'execução manual liberada' : 'exige administrador'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Nenhuma destas rotinas roda a partir desta tela por conta própria: a execução automática continua sendo
                a do agendador do banco, e aqui só acontece com confirmação explícita. O expurgo nunca é disparado pela
                interface sem alguém confirmar.
              </p>
              {!rotinas.podeExecutar && rotinas.motivoBloqueio && (
                <p role="alert" className="text-sm text-destructive" data-testid="bloqueio-papel">
                  {rotinas.motivoBloqueio}
                </p>
              )}
              {rotinas.isError && rotinas.erro && (
                <EstadoErroConsulta
                  variante="compacto"
                  data-testid="rotinas-erro"
                  titulo="Não foi possível ler o estado das rotinas"
                  descricao="Sem esta leitura, 'sem execução registrada' não pode ser afirmado."
                  onTentarNovamente={rotinas.refetch}
                />
              )}
              {rotinas.ultimoResultado && (
                <p
                  className="rounded-md border border-border bg-muted/40 p-3 text-sm"
                  role="status"
                  data-testid="resultado-execucao"
                >
                  {rotinas.ultimoResultado.mensagem}
                </p>
              )}

              {rotinas.isLoading ? (
                <Skeleton className="h-24" />
              ) : (
                <div className="space-y-3">
                  {rotinas.rotinas.map(({ definicao, estado }) => (
                    <div
                      key={definicao.id}
                      className="rounded-md border border-border p-3 space-y-2"
                      data-testid={`rotina-${definicao.id}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium">{definicao.nome}</p>
                          <p className="text-sm text-muted-foreground mt-0.5">{definicao.oQueFaz}</p>
                        </div>
                        <ConfirmDialog
                          trigger={
                            <Button
                              size="sm"
                              variant={definicao.expurgo ? 'destructive' : 'outline'}
                              className="gap-2 shrink-0"
                              disabled={!rotinas.podeExecutar || rotinas.isExecutando}
                            >
                              <Play className="h-3.5 w-3.5" />
                              Executar agora
                            </Button>
                          }
                          titulo={`Executar agora: ${definicao.nome}?`}
                          descricao={definicao.textoConfirmacao}
                          textoConfirmar="Executar agora"
                          reversivel={!definicao.expurgo}
                          pendente={rotinas.rotinaEmExecucao === definicao.id}
                          onConfirm={() => rotinas.executarRotina(definicao.id)}
                        />
                      </div>
                      <dl className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                        <div>
                          <dt className="font-medium text-foreground">Última execução automática</dt>
                          <dd>
                            {estado
                              ? `${dataHora(estado.cron_ultima_execucao)}${
                                  estado.cron_ultimo_status ? ` · ${estado.cron_ultimo_status}` : ''
                                } · job ${estado.job_cron}${estado.cron_schedule ? ` (${estado.cron_schedule})` : ''}`
                              : 'sem registro lido'}
                          </dd>
                          {estado?.cron_ultimo_erro && (
                            <dd className="text-destructive mt-0.5">{estado.cron_ultimo_erro}</dd>
                          )}
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">Última execução por este painel</dt>
                          <dd>
                            {estado?.ultima_execucao_manual
                              ? `${dataHora(estado.ultima_execucao_manual.quando)}${
                                  estado.ultima_execucao_manual.linhas_afetadas === null
                                    ? ''
                                    : ` · ${estado.ultima_execucao_manual.linhas_afetadas} ${definicao.unidade}`
                                }`
                              : 'nunca executada por aqui'}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </PageLayout>
    </>
  );
}
