import { useQuery } from '@tanstack/react-query';
import { FileDigit, FileSpreadsheet, Download, RefreshCw, Fingerprint } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAuth } from '@/contexts';
import {
  formatarBytes,
  listarGeracoesAej,
  listarGeracoesAfd,
  listarImportacoesAfdt,
  tomDoStatus,
} from '@/services/relogio/arquivosFiscaisService';

const VARIANTE_BADGE = {
  ok: 'success',
  erro: 'destructive',
  parcial: 'warning',
  andamento: 'secondary',
} as const;

function StatusBadge({ status }: { status: string | null }) {
  const tom = tomDoStatus(status);
  return <Badge variant={VARIANTE_BADGE[tom]}>{status ?? 'sem status'}</Badge>;
}

function dataHora(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function periodo(inicio: string | null, fim: string | null): string {
  const fmt = (d: string | null) => (d ? d.split('-').reverse().join('/') : '—');
  return `${fmt(inicio)} a ${fmt(fim)}`;
}

/** Hash completo em `title`: é o que se confere contra o arquivo entregue ao
 * fiscal. Na célula fica só o prefixo para a tabela não estourar. */
function Hash({ valor }: { valor: string | null }) {
  if (!valor) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs" title={valor}>
      <Fingerprint className="h-3 w-3 text-muted-foreground" />
      {valor.slice(0, 12)}…
    </span>
  );
}

/** Quem operou. `profiles` só é legível pelo próprio dono (RLS), então o nome
 * de outro operador não existe no navegador — a tela não inventa um. */
function Operador({ userId, euId }: { userId: string | null; euId: string | undefined }) {
  if (!userId) return <span className="text-muted-foreground">—</span>;
  if (euId && userId === euId) return <span>Você</span>;
  return <span className="text-muted-foreground">Outro operador</span>;
}

function TabelaVazia({ mensagem }: { mensagem: string }) {
  return (
    <TableRow>
      <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
        {mensagem}
      </TableCell>
    </TableRow>
  );
}

/**
 * HISTÓRICO DOS ARQUIVOS FISCAIS DO RELÓGIO DE PONTO.
 *
 * As edges `gerar-afd`, `gerar-aej` e `parse-afdt` já gravavam cada emissão e
 * cada importação em `afd_geracoes`, `aej_geracoes` e `afdt_importacoes`, mas
 * nenhuma tela lia essas tabelas: depois de baixar o arquivo, não havia como
 * provar na empresa qual período foi extraído, por quem, quando e com que
 * hash — que é exatamente o que a fiscalização da Portaria 671/2021 pede.
 */
export function ArquivosFiscaisPanel({ empresaId }: { empresaId: string }) {
  const { user } = useAuth();

  const afd = useQuery({
    queryKey: ['afd-geracoes', empresaId],
    queryFn: () => listarGeracoesAfd(empresaId),
  });
  const aej = useQuery({
    queryKey: ['aej-geracoes', empresaId],
    queryFn: () => listarGeracoesAej(empresaId),
  });
  const afdt = useQuery({
    queryKey: ['afdt-importacoes', empresaId],
    queryFn: () => listarImportacoesAfdt(empresaId),
  });

  const carregando = afd.isLoading || aej.isLoading || afdt.isLoading;

  const recarregar = () => {
    void afd.refetch();
    void aej.refetch();
    void afdt.refetch();
  };

  return (
    <Card className="border border-border/30 shadow-elevated rounded-2xl overflow-hidden">
      <div className="h-[2px] bg-gradient-to-r from-primary-glow to-primary" />
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="font-display flex items-center gap-2">
            <FileDigit className="h-4 w-4 text-primary" /> Arquivos fiscais do relógio
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Histórico de AFD e AEJ emitidos e de arquivos importados do relógio — período, hash e responsável de cada
            um.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={recarregar} disabled={carregando} data-testid="recarregar">
          {carregando ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Atualizar</span>
        </Button>
      </CardHeader>

      <CardContent>
        <Tabs defaultValue="afd" className="w-full">
          <TabsList className="bg-muted/30 p-1 mb-4">
            <TabsTrigger value="afd" className="gap-2" data-testid="aba-afd">
              <FileDigit className="h-4 w-4" /> AFD emitidos
            </TabsTrigger>
            <TabsTrigger value="aej" className="gap-2" data-testid="aba-aej">
              <FileSpreadsheet className="h-4 w-4" /> AEJ emitidos
            </TabsTrigger>
            <TabsTrigger value="afdt" className="gap-2" data-testid="aba-afdt">
              <Download className="h-4 w-4" /> Importações
            </TabsTrigger>
          </TabsList>

          <TabsContent value="afd">
            {afd.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar os AFD emitidos"
                onTentarNovamente={() => void afd.refetch()}
                data-testid="erro-afd"
              />
            ) : (
              <Table data-testid="tabela-afd">
                <TableHeader>
                  <TableRow>
                    <TableHead>Emitido em</TableHead>
                    <TableHead>Período</TableHead>
                    <TableHead className="text-right">Colaboradores</TableHead>
                    <TableHead className="text-right">Marcações</TableHead>
                    <TableHead className="text-right">Sem PIS</TableHead>
                    <TableHead className="text-right">Tamanho</TableHead>
                    <TableHead>Hash SHA-256</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {afd.isLoading ? (
                    <TabelaVazia mensagem="Carregando…" />
                  ) : (afd.data ?? []).length === 0 ? (
                    <TabelaVazia mensagem="Nenhum AFD emitido para esta empresa." />
                  ) : (
                    (afd.data ?? []).map((g) => (
                      <TableRow key={g.id}>
                        <TableCell className="whitespace-nowrap">{dataHora(g.created_at)}</TableCell>
                        <TableCell className="whitespace-nowrap">{periodo(g.periodo_inicio, g.periodo_fim)}</TableCell>
                        <TableCell className="text-right">{g.total_colaboradores ?? '—'}</TableCell>
                        <TableCell className="text-right">{g.total_marcacoes ?? '—'}</TableCell>
                        <TableCell className="text-right">{g.colaboradores_sem_pis ?? '—'}</TableCell>
                        <TableCell className="text-right">{formatarBytes(g.tamanho_bytes)}</TableCell>
                        <TableCell>
                          <Hash valor={g.hash_sha256} />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <StatusBadge status={g.status} />
                            <span className="text-xs">
                              <Operador userId={g.gerado_por} euId={user?.id} />
                            </span>
                            {g.erro ? <span className="text-xs text-destructive">{g.erro}</span> : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="aej">
            {aej.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar os AEJ emitidos"
                onTentarNovamente={() => void aej.refetch()}
                data-testid="erro-aej"
              />
            ) : (
              <Table data-testid="tabela-aej">
                <TableHeader>
                  <TableRow>
                    <TableHead>Emitido em</TableHead>
                    <TableHead>Período</TableHead>
                    <TableHead className="text-right">Colaboradores</TableHead>
                    <TableHead className="text-right">Marcações</TableHead>
                    <TableHead className="text-right">Sem PIS</TableHead>
                    <TableHead className="text-right">Tamanho</TableHead>
                    <TableHead>Hash SHA-256</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aej.isLoading ? (
                    <TabelaVazia mensagem="Carregando…" />
                  ) : (aej.data ?? []).length === 0 ? (
                    <TabelaVazia mensagem="Nenhum AEJ emitido para esta empresa." />
                  ) : (
                    (aej.data ?? []).map((g) => (
                      <TableRow key={g.id}>
                        <TableCell className="whitespace-nowrap">{dataHora(g.created_at)}</TableCell>
                        <TableCell className="whitespace-nowrap">{periodo(g.periodo_inicio, g.periodo_fim)}</TableCell>
                        <TableCell className="text-right">{g.total_colaboradores}</TableCell>
                        <TableCell className="text-right">{g.total_marcacoes}</TableCell>
                        <TableCell className="text-right">{g.colaboradores_sem_pis}</TableCell>
                        <TableCell className="text-right">{formatarBytes(g.tamanho_bytes)}</TableCell>
                        <TableCell>
                          <Hash valor={g.hash_sha256} />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <StatusBadge status={g.status} />
                            <span className="text-xs">
                              <Operador userId={g.gerado_por} euId={user?.id} />
                            </span>
                            {g.erro ? <span className="text-xs text-destructive">{g.erro}</span> : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="afdt">
            {afdt.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar as importações"
                onTentarNovamente={() => void afdt.refetch()}
                data-testid="erro-afdt"
              />
            ) : (
              <Table data-testid="tabela-afdt">
                <TableHeader>
                  <TableRow>
                    <TableHead>Importado em</TableHead>
                    <TableHead>Arquivo</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Período do arquivo</TableHead>
                    <TableHead className="text-right">Registros</TableHead>
                    <TableHead className="text-right">Erros</TableHead>
                    <TableHead className="text-right">Tamanho</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {afdt.isLoading ? (
                    <TabelaVazia mensagem="Carregando…" />
                  ) : (afdt.data ?? []).length === 0 ? (
                    <TabelaVazia mensagem="Nenhum arquivo do relógio importado para esta empresa." />
                  ) : (
                    (afdt.data ?? []).map((i) => (
                      <TableRow key={i.id}>
                        <TableCell className="whitespace-nowrap">{dataHora(i.created_at)}</TableCell>
                        <TableCell className="max-w-[16rem] truncate" title={i.nome_arquivo}>
                          {i.nome_arquivo}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{i.tipo}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{periodo(i.data_inicial, i.data_final)}</TableCell>
                        <TableCell className="text-right">{i.total_registros ?? '—'}</TableCell>
                        <TableCell className="text-right">
                          {i.total_erros === null ? (
                            '—'
                          ) : i.total_erros > 0 ? (
                            <span className="font-medium text-destructive">{i.total_erros}</span>
                          ) : (
                            0
                          )}
                        </TableCell>
                        <TableCell className="text-right">{formatarBytes(i.tamanho_bytes)}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <StatusBadge status={i.status} />
                            <span className="text-xs">
                              <Operador userId={i.importado_por} euId={user?.id} />
                            </span>
                            {i.mensagem_erro ? (
                              <span className="text-xs text-destructive" title={i.mensagem_erro}>
                                {i.mensagem_erro}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
