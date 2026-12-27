/**
 * ADMINISTRAÇÃO DE PAPÉIS E GATEWAY MCP — porta de entrada de
 * `public.dp_user_roles` (papéis que `dp_has_role()` consulta) e de
 * `public.dp_mcp_config` (configuração do gateway), as duas últimas tabelas do
 * subsistema dp_* que existiam no canônico sem nenhuma tela.
 *
 * UMA página com DUAS abas, e não duas páginas, por três razões concretas:
 * 1. O público é o mesmo e é um só: quem administra papéis do subsistema dp_*
 *    (papel `admin`) é quem opera o gateway MCP — a view do gateway exige
 *    `admin|rh|auditoria`, subconjunto de quem já lê esta tela.
 * 2. As duas dependem do MESMO destravamento: sem papel vigente em
 *    `dp_user_roles`, nem a lista de papéis nem a configuração do gateway
 *    devolvem linha. Em telas separadas o aviso de "ninguém tem papel" teria
 *    de ser repetido, e o usuário veria duas telas vazias sem conexão entre si.
 * 3. Cada aba é pequena (uma lista + um formulário; uma lista agrupada):
 *    duas entradas de menu para isso só aumentaria o caminho até a ação.
 * O precedente do repo é o mesmo: `GovernancaDadosPage` reúne catálogo LGPD e
 * política de auditoria em abas pela mesma lógica.
 *
 * Rota sugerida: `/administracao-papeis` (registrada pelo orquestrador).
 */
import { useId, useMemo, useState } from 'react';
import { PageLayout } from '@/components/layout';
import { PageTitle } from '@/components/PageTitle';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import { KeyRound, Lock, Plug, Plus, RotateCcw, ShieldAlert, ShieldCheck, UserCog } from 'lucide-react';
import { useDpUserRoles, type AtribuicaoComEstado, type UsuarioComPapeis } from '@/hooks/useDpUserRoles';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useMcpConfig } from '@/hooks/useMcpConfig';
import {
  PAPEIS_DP,
  PAPEL_DESCRICAO,
  PAPEL_ESCRITA_CATALOGO_LGPD,
  PAPEL_LABEL,
  type PapelDp,
} from '@/schemas/papeisAcesso';
import type { EstadoConexaoGateway, ItemConfigMcp } from '@/schemas/gatewayMcp';

const SEM_VENCIMENTO = '';

interface FormConcessao {
  userId: string;
  papel: PapelDp;
  expiresAt: string;
  notes: string;
}

const FORM_VAZIO: FormConcessao = {
  userId: '',
  papel: 'rh',
  expiresAt: SEM_VENCIMENTO,
  notes: '',
};

function dataHora(iso: string | null): string {
  if (!iso) return '—';
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleString('pt-BR');
}

function variantePorPapel(papel: PapelDp): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (papel === 'admin') return 'destructive';
  if (papel === 'dpo') return 'default';
  if (papel === 'rh' || papel === 'auditoria') return 'secondary';
  return 'outline';
}

const CORES_CONEXAO: Record<EstadoConexaoGateway, string> = {
  ativo: 'border-success/40 bg-success/5',
  pronto_para_ativar: 'border-warning/40 bg-warning/5',
  pendente: 'border-destructive/40 bg-destructive/5',
  desconhecido: 'border-border bg-muted/20',
};

/** Identificação possível: `profiles` só libera o próprio registro (RLS). */
function identificacao(usuario: UsuarioComPapeis): string {
  return usuario.euMesmo ? `${usuario.userId} (você)` : usuario.userId;
}

export default function AdministracaoPapeisPage() {
  const [aba, setAba] = useAbaNaUrl('papeis', ['papeis', 'gateway']);
  const idUsuario = useId();
  const idPapel = useId();
  const idVencimento = useId();
  const idObservacao = useId();

  const papeis = useDpUserRoles();
  const gateway = useMcpConfig();

  const [formAberto, setFormAberto] = useState(false);
  const [form, setForm] = useState<FormConcessao>(FORM_VAZIO);
  const [revogando, setRevogando] = useState<AtribuicaoComEstado | null>(null);

  const historico = useMemo(
    () =>
      [...papeis.atribuicoes].sort((a, b) => (a.granted_at < b.granted_at ? 1 : a.granted_at > b.granted_at ? -1 : 0)),
    [papeis.atribuicoes]
  );

  const semPermissao = !papeis.podeConceder;

  const abrirForm = (userId?: string) => {
    setForm({ ...FORM_VAZIO, userId: userId ?? '' });
    setFormAberto(true);
  };

  const fecharForm = (aberto: boolean) => {
    setFormAberto(aberto);
    if (!aberto) setForm(FORM_VAZIO);
  };

  const salvarConcessao = async () => {
    try {
      await papeis.conceder({
        userId: form.userId.trim(),
        papel: form.papel,
        expiresAt: form.expiresAt === SEM_VENCIMENTO ? null : new Date(form.expiresAt).toISOString(),
        notes: form.notes.trim() === '' ? null : form.notes.trim(),
      });
      fecharForm(false);
    } catch {
      // O motivo exato (regra de negócio ou recusa do banco) já foi para a tela
      // pelo onError da mutation.
    }
  };

  const confirmarRevogacao = async () => {
    if (!revogando) return;
    try {
      await papeis.revogar({ id: revogando.id });
      setRevogando(null);
    } catch {
      // Bloqueio de último admin / próprio admin já informado na tela.
    }
  };

  const reativar = (id: string) => {
    void papeis.reativar({ id }).catch(() => undefined);
  };

  return (
    <>
      <PageTitle
        title="Papéis de acesso e gateway MCP"
        description="Administração dos papéis do subsistema dp_* e da configuração do gateway MCP"
      />
      <PageLayout
        title="Papéis de acesso e gateway MCP"
        description="Quem tem qual papel no subsistema dp_* e como está configurado o gateway."
        icon={<UserCog className="h-5 w-5 text-white" />}
        gradient="from-indigo-500 to-violet-600"
      >
        {semPermissao && (
          <Card className="mb-4 border-dashed">
            <CardContent className="flex items-center gap-3 py-4 text-sm text-muted-foreground">
              <Lock className="h-4 w-4" aria-hidden="true" />
              Você está vendo esta tela em modo leitura: conceder, revogar ou reativar papel exige o papel de
              administrador.
            </CardContent>
          </Card>
        )}

        <Tabs value={aba} onValueChange={setAba} className="space-y-4">
          <TabsList className="p-1">
            <TabsTrigger value="papeis">Papéis de acesso</TabsTrigger>
            <TabsTrigger value="gateway">Gateway MCP</TabsTrigger>
          </TabsList>

          <TabsContent value="papeis" className="mt-0 space-y-4">
            {papeis.tabelaVazia && (
              <Alert variant="destructive" data-testid="aviso-tabela-vazia">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Nenhum papel atribuído: ninguém vê os dados de governança</AlertTitle>
                <AlertDescription className="space-y-1">
                  <p>
                    A tabela de papéis do subsistema dp_* está vazia. Toda a autorização dp_* é decidida por{' '}
                    <code>dp_has_role()</code>, que consulta exatamente esta tabela — com ela vazia, catálogo LGPD,
                    política de auditoria, trilha de auditoria e esta configuração do gateway não devolvem nenhuma linha
                    para nenhum usuário, inclusive administradores.
                  </p>
                  <p>
                    Conceda ao menos um papel de administrador para destravar a governança. A carga inicial a partir dos
                    papéis do sistema antigo é feita pela migration{' '}
                    <code>20261209210000_dp_autorizacao_por_papel.sql</code>.
                  </p>
                </AlertDescription>
              </Alert>
            )}

            <Alert>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Quem pode o quê</AlertTitle>
              <AlertDescription>
                Conceder, revogar e reativar papel exige o papel <strong>{PAPEL_LABEL.admin}</strong>. Escrever no
                catálogo de dados pessoais (LGPD) é exclusivo do papel{' '}
                <strong>{PAPEL_LABEL[PAPEL_ESCRITA_CATALOGO_LGPD]}</strong>. Revogação é lógica: a atribuição fica no
                histórico, com quem concedeu e quando.
              </AlertDescription>
            </Alert>

            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-muted-foreground">
                {papeis.administradoresVigentes.length} administrador(es) com papel vigente.
              </p>
              <Button onClick={() => abrirForm()} disabled={semPermissao} className="rounded-xl">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Conceder papel
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-heading">Usuários e papéis</CardTitle>
                <CardDescription>
                  Os usuários são identificados pelo identificador de conta: a tabela de perfis só libera o registro do
                  próprio usuário, então nome e e-mail de terceiros não chegam a esta tela.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {papeis.isLoading ? (
                  <TableSkeleton rows={5} columns={4} />
                ) : papeis.isError ? (
                  <EstadoErroConsulta
                    variante="compacto"
                    descricao={papeis.erro ?? undefined}
                    onTentarNovamente={papeis.refetch}
                  />
                ) : papeis.usuarios.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhum usuário com papel atribuído e nenhum usuário no cadastro de papéis do sistema. Conceda um
                    papel informando o identificador da conta.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Usuário</TableHead>
                        <TableHead>Papéis no subsistema dp_*</TableHead>
                        <TableHead>Perfil no sistema antigo</TableHead>
                        <TableHead>Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {papeis.usuarios.map((usuario) => (
                        <TableRow key={usuario.userId}>
                          <TableCell className="font-mono text-[11px]">{identificacao(usuario)}</TableCell>
                          <TableCell>
                            {usuario.papeis.length === 0 ? (
                              <span className="text-sm text-muted-foreground">Nenhum papel vigente</span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {usuario.papeis.map((papel) => (
                                  <Badge key={papel} variant={variantePorPapel(papel)} title={PAPEL_DESCRICAO[papel]}>
                                    {PAPEL_LABEL[papel]}
                                  </Badge>
                                ))}
                                {usuario.papeis.includes(PAPEL_ESCRITA_CATALOGO_LGPD) && (
                                  <Badge variant="outline">Escreve o catálogo LGPD</Badge>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {usuario.papeisLegados.length === 0 ? '—' : usuario.papeisLegados.join(', ')}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {usuario.atribuicoes
                                .filter((a) => a.vigente)
                                .map((a) => (
                                  <Button
                                    key={a.id}
                                    size="sm"
                                    variant="outline"
                                    disabled={semPermissao || papeis.atribuicaoEmGravacao === a.id}
                                    aria-label={`Revogar ${PAPEL_LABEL[a.role]} de ${usuario.userId}`}
                                    onClick={() => setRevogando(a)}
                                  >
                                    Revogar {PAPEL_LABEL[a.role]}
                                  </Button>
                                ))}
                              {usuario.atribuicoes
                                .filter((a) => !a.vigente)
                                .map((a) => (
                                  <Button
                                    key={a.id}
                                    size="sm"
                                    variant="ghost"
                                    disabled={semPermissao || papeis.atribuicaoEmGravacao === a.id}
                                    aria-label={`Reativar ${PAPEL_LABEL[a.role]} de ${usuario.userId}`}
                                    onClick={() => reativar(a.id)}
                                  >
                                    <RotateCcw className="mr-1 h-3 w-3" aria-hidden="true" /> Reativar{' '}
                                    {PAPEL_LABEL[a.role]}
                                  </Button>
                                ))}
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={semPermissao}
                                aria-label={`Conceder papel a ${usuario.userId}`}
                                onClick={() => abrirForm(usuario.userId)}
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                {papeis.erroUsuarios && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    A lista de usuários do sistema antigo não pôde ser lida: {papeis.erroUsuarios} Quem já tem papel
                    dp_* continua listado.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-heading">Histórico de concessões</CardTitle>
                <CardDescription>
                  Quem concedeu, quando, e o que foi revogado. Revogar não apaga a linha: o registro de que o acesso
                  existiu é o que permite auditar o período.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {papeis.isLoading ? (
                  <TableSkeleton rows={4} columns={6} />
                ) : historico.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhuma concessão registrada até agora.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Usuário</TableHead>
                        <TableHead>Papel</TableHead>
                        <TableHead>Situação</TableHead>
                        <TableHead>Concedido por</TableHead>
                        <TableHead>Concedido em</TableHead>
                        <TableHead>Vencimento</TableHead>
                        <TableHead>Observações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historico.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="font-mono text-[11px]">{a.user_id}</TableCell>
                          <TableCell>
                            <Badge variant={variantePorPapel(a.role)}>{PAPEL_LABEL[a.role]}</Badge>
                          </TableCell>
                          <TableCell>
                            {a.vigente ? (
                              <Badge variant="secondary">Vigente</Badge>
                            ) : a.vencido ? (
                              <Badge variant="outline">Vencido</Badge>
                            ) : (
                              <Badge variant="outline">Revogado</Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-[11px]">{a.granted_by ?? '—'}</TableCell>
                          <TableCell className="text-xs">{dataHora(a.granted_at)}</TableCell>
                          <TableCell className="text-xs">
                            {a.expires_at ? dataHora(a.expires_at) : 'Sem vencimento'}
                          </TableCell>
                          <TableCell className="max-w-[260px] whitespace-pre-line text-xs text-muted-foreground">
                            {a.notes ?? '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gateway" className="mt-0 space-y-4">
            <Card className={CORES_CONEXAO[gateway.conexao.estado]}>
              <CardHeader>
                <CardTitle className="text-heading flex items-center gap-2">
                  <Plug className="h-4 w-4" aria-hidden="true" /> {gateway.conexao.rotulo}
                </CardTitle>
                <CardDescription>{gateway.conexao.descricao}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-3">
                {gateway.conexao.etapas.map((etapa) => (
                  <div key={etapa.chave} className="rounded-lg border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">{etapa.rotulo}</p>
                    <p className="font-mono text-xs">{etapa.valor}</p>
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground">{etapa.chave}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Alert>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Chaves sensíveis não são exibidas</AlertTitle>
              <AlertDescription>
                Das {gateway.totalChaves} chaves de configuração, {gateway.chavesSensiveis.length} são tratadas como
                segredo. Para elas esta tela mostra apenas a chave, se está definida, o tamanho em caracteres e a data
                de atualização — o valor não é lido do banco pelo navegador, nem truncado nem mascarado.
              </AlertDescription>
            </Alert>

            {gateway.isLoading ? (
              <Card>
                <CardContent className="pt-6">
                  <TableSkeleton rows={6} columns={4} />
                </CardContent>
              </Card>
            ) : gateway.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                descricao={gateway.erro ?? undefined}
                onTentarNovamente={gateway.refetch}
              />
            ) : gateway.grupos.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  Nenhuma configuração do gateway visível para você. A leitura exige papel de administrador, RH ou
                  auditoria vigente no subsistema dp_*.
                </CardContent>
              </Card>
            ) : (
              gateway.grupos.map((grupo) => (
                <Card key={grupo.id}>
                  <CardHeader>
                    <CardTitle className="text-heading">
                      {grupo.rotulo}
                      <span className="ml-2 text-sm font-normal text-muted-foreground">{grupo.itens.length}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Chave</TableHead>
                          <TableHead>Valor</TableHead>
                          <TableHead>O que é</TableHead>
                          <TableHead>Atualizado em</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {grupo.itens.map((item) => (
                          <TableRow key={item.config_key}>
                            <TableCell className="font-mono text-xs">{item.config_key}</TableCell>
                            <TableCell>{celulaValor(item)}</TableCell>
                            <TableCell className="max-w-[320px] text-xs text-muted-foreground">
                              {item.description ?? '—'}
                            </TableCell>
                            <TableCell className="text-xs">{dataHora(item.updated_at)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>

        <Dialog open={formAberto} onOpenChange={fecharForm}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>Conceder papel de acesso</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor={idUsuario}>Identificador da conta do usuário</Label>
                <Input
                  id={idUsuario}
                  value={form.userId}
                  onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  placeholder="00000000-0000-0000-0000-000000000000"
                  className="font-mono text-xs"
                />
                {papeis.usuarios.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {papeis.usuarios.slice(0, 8).map((usuario) => (
                      <Button
                        key={usuario.userId}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="font-mono text-[10px]"
                        onClick={() => setForm({ ...form, userId: usuario.userId })}
                      >
                        {usuario.euMesmo ? 'você' : usuario.userId.slice(0, 8)}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor={idPapel}>Papel</Label>
                <Select value={form.papel} onValueChange={(v) => setForm({ ...form, papel: v as PapelDp })}>
                  <SelectTrigger id={idPapel} aria-label="Papel a conceder">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAPEIS_DP.map((papel) => (
                      <SelectItem key={papel} value={papel}>
                        {PAPEL_LABEL[papel]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-xs text-muted-foreground">{PAPEL_DESCRICAO[form.papel]}</p>
              </div>

              <div>
                <Label htmlFor={idVencimento}>Vencimento (opcional)</Label>
                <Input
                  id={idVencimento}
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Sem data, o papel vale até ser revogado. Com data, deixa de valer sozinho no dia informado.
                </p>
              </div>

              <div>
                <Label htmlFor={idObservacao}>Justificativa</Label>
                <Textarea
                  id={idObservacao}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Por que este usuário recebe este papel"
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => fecharForm(false)}>
                Cancelar
              </Button>
              <Button onClick={salvarConcessao} disabled={papeis.isSalvando || form.userId.trim() === ''}>
                Conceder papel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          abertoExterno={!!revogando}
          onAbertoExternoChange={(aberto) => {
            if (!aberto) setRevogando(null);
          }}
          titulo="Revogar papel de acesso?"
          descricao={
            revogando
              ? `O usuário ${revogando.user_id} perde o papel ${PAPEL_LABEL[revogando.role]} imediatamente. A linha fica no histórico com a data e quem revogou, e o papel pode ser reativado depois.`
              : ''
          }
          textoConfirmar="Revogar papel"
          reversivel
          onConfirm={() => {
            void confirmarRevogacao();
          }}
          pendente={papeis.isSalvando}
        />
      </PageLayout>
    </>
  );
}

/**
 * Célula de valor. Para chave sensível NADA do valor aparece: nem texto, nem
 * `title`, nem `data-*`. O que se mostra é metadado calculado no banco.
 */
function celulaValor(item: ItemConfigMcp) {
  if (item.sensivel) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={item.valor_definido ? 'secondary' : 'outline'}>
          {item.valor_definido ? 'definido' : 'não definido'}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {item.tamanho_valor === null ? 'tamanho não informado' : `${item.tamanho_valor} caracteres`}
        </span>
        <span className="text-xs text-muted-foreground">valor não exibido</span>
      </div>
    );
  }
  if (!item.valor_definido) return <span className="text-xs text-muted-foreground">não definido</span>;
  return <span className="whitespace-pre-line break-words font-mono text-xs">{item.config_val}</span>;
}
