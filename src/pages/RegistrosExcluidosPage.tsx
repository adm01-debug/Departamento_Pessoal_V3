import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArchiveRestore, FileX } from 'lucide-react';
import { toast } from 'sonner';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEmpresas } from '@/hooks/useEmpresas';
import { registrosExcluidosService, TAMANHO_PAGINA_EXCLUIDOS } from '@/services/registrosExcluidosService';
import { safeErrorMessage } from '@/utils/safeError';

/** `epis_fichas` → `Epis fichas`: o nome da tabela é o que identifica a origem. */
const nomeDaOrigem = (tabela: string) => {
  const texto = tabela.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Tudo o que foi excluído continua guardado; aqui se vê quem excluiu e se restaura. */
export default function RegistrosExcluidosPage() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;
  const queryClient = useQueryClient();
  const [tabela, setTabela] = useState('');
  const filtro = tabela.trim().toLowerCase().replace(/\s+/g, '_');

  const lista = useInfiniteQuery({
    queryKey: ['registros-excluidos', empresaId, filtro],
    enabled: !!empresaId,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => registrosExcluidosService.listar(empresaId!, filtro || undefined, pageParam),
    getNextPageParam: (pagina) =>
      pagina.length === TAMANHO_PAGINA_EXCLUIDOS ? pagina[pagina.length - 1].id : undefined,
  });

  const restaurar = useMutation({
    mutationFn: (id: number) => registrosExcluidosService.restaurar(id),
    onSuccess: (quantidade) => {
      void queryClient.invalidateQueries();
      toast.success(quantidade > 1 ? `Restaurado com ${quantidade - 1} item(ns) vinculado(s)` : 'Registro restaurado');
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Não foi possível restaurar o registro.')),
  });

  const registros = lista.data?.pages.flat() ?? [];

  return (
    <>
      <PageTitle title="Registros excluídos" description="Trilha de exclusões e restauração" />
      <PageLayout
        title="Registros excluídos"
        description="Nada é apagado de verdade: veja quem excluiu, quando, e restaure se preciso"
        icon={<ArchiveRestore className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-info"
      >
        <div className="mb-4 max-w-sm space-y-1">
          <Label htmlFor="excluidos-origem">Origem</Label>
          <Input
            id="excluidos-origem"
            value={tabela}
            onChange={(e) => setTabela(e.target.value)}
            placeholder="Ex.: beneficios"
          />
        </div>
        <Card className="rounded-2xl">
          <CardContent className="p-0">
            {lista.isError ? (
              <EstadoErroConsulta
                variante="compacto"
                titulo="Não foi possível carregar os registros excluídos"
                onTentarNovamente={() => void lista.refetch()}
              />
            ) : lista.isLoading ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : registros.length === 0 ? (
              <EmptyState
                icon={FileX}
                title="Nenhum registro excluído"
                description="As exclusões desta empresa aparecem aqui."
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Origem</TableHead>
                      <TableHead>Registro</TableHead>
                      <TableHead>Excluído em</TableHead>
                      <TableHead>Por</TableHead>
                      <TableHead>Motivo</TableHead>
                      <TableHead className="text-right">Ação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {registros.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          {nomeDaOrigem(r.tabela)}
                          {r.em_cascata && (
                            <Badge variant="outline" className="ml-2">
                              junto com o principal
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{r.rotulo || r.registro_id || '—'}</TableCell>
                        <TableCell>{new Date(r.excluido_em).toLocaleString('pt-BR')}</TableCell>
                        <TableCell>{r.excluido_por_nome}</TableCell>
                        <TableCell className="max-w-xs whitespace-normal break-words">{r.motivo || '—'}</TableCell>
                        <TableCell className="text-right">
                          {r.restaurado_em ? (
                            <Badge variant="secondary">Restaurado</Badge>
                          ) : r.restauravel ? (
                            <ConfirmDialog
                              trigger={
                                <Button size="sm" variant="outline" disabled={restaurar.isPending}>
                                  Restaurar
                                </Button>
                              }
                              titulo={`Restaurar ${r.rotulo || 'este registro'}?`}
                              descricao="O registro volta às telas e aos cálculos, junto com os itens que saíram com ele."
                              textoConfirmar="Restaurar"
                              reversivel
                              onConfirm={() => restaurar.mutate(r.id)}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">Credencial: cadastre uma nova</span>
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
        {lista.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Button variant="outline" onClick={() => void lista.fetchNextPage()} disabled={lista.isFetchingNextPage}>
              {lista.isFetchingNextPage ? 'Carregando...' : 'Carregar mais'}
            </Button>
          </div>
        )}
      </PageLayout>
    </>
  );
}
