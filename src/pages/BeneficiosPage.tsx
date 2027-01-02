import { PageTitle } from '@/components/PageTitle';
import { rotulo } from '@/constants/rotulos';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { EmptyList } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { beneficioService } from '@/services';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { Edit, Gift, LayoutDashboard, List, History, Settings, ArrowRight, Power, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';

import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BeneficiosDashboard } from '@/components/beneficios/BeneficiosDashboard';
import { CustoBeneficiosPorTipo } from '@/components/beneficios/CustoBeneficiosPorTipo';
import { BeneficioHistorico } from '@/components/beneficios/BeneficioHistorico';
import { AdesoesBeneficioDialog, type BeneficioResumo } from '@/components/beneficios/AdesoesBeneficioDialog';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

export default function BeneficiosPage() {
  const [aba, setAba] = useAbaNaUrl('dashboard', ['dashboard', 'gestao', 'auditoria']);
  const [search, setSearch] = useState('');
  const [adesoesDe, setAdesoesDe] = useState<BeneficioResumo | null>(null);
  const { empresaAtual } = useEmpresas();
  const navigate = useNavigate();

  const queryClient = useQueryClient();
  const empresaId = empresaAtual?.id;

  const {
    data: beneficios = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['beneficios-full', empresaId],
    queryFn: () => beneficioService.listComAdesao(empresaId!),
    enabled: !!empresaId,
  });

  const excluir = useMutation({
    mutationFn: (id: string) => beneficioService.excluir(id, empresaId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficios-full', empresaId] });
      // A aba de configurações lê a mesma tabela por outra chave; as duas telas
      // têm de contar a mesma história.
      queryClient.invalidateQueries({ queryKey: ['configuracoes-beneficios'] });
      toast.success('Benefício excluído.');
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao excluir benefício.')),
  });

  // Benefício com adesão não é apagado: `beneficios_colaboradores` guarda quem
  // recebe o quê, e apagar o plano levaria esse histórico junto. A tela inativa.
  // O interruptor alterna nos dois sentidos, então inativar é reversível.
  const alternarAtivo = useMutation({
    mutationFn: (b: { id: string; ativo: boolean | null }) =>
      beneficioService.atualizar(b.id, { ativo: !b.ativo }, empresaId!),
    onSuccess: (_dados, b) => {
      queryClient.invalidateQueries({ queryKey: ['beneficios-full', empresaId] });
      queryClient.invalidateQueries({ queryKey: ['configuracoes-beneficios'] });
      toast.success(
        b.ativo
          ? 'Benefício inativado. As adesões atuais continuam registradas.'
          : 'Benefício reativado. Ele volta a ser oferecido em novas adesões.'
      );
    },
    onError: (err) => toast.error(safeErrorMessage(err, 'Erro ao atualizar benefício.')),
  });

  if (isError)
    return (
      <EstadoErroConsulta titulo="Não foi possível carregar os benefícios" onTentarNovamente={() => void refetch()} />
    );

  const filtered = beneficios.filter((b) => !search || b.nome.toLowerCase().includes(search.toLowerCase()));
  const formatCurrency = (v: number | null) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <>
      <PageTitle title="Benefícios" description="Gestão estratégica de benefícios e adesões" />
      <PageLayout
        title="Benefícios"
        description="Gestão estratégica e análise de custos de benefícios"
        icon={<Gift className="h-5 w-5 text-primary-foreground" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl gap-2 font-body"
              onClick={() => navigate('/configuracoes')}
            >
              <Settings className="h-4 w-4" /> Regras
            </Button>
            <Button onClick={() => navigate('/beneficios/novo')} size="sm" className="rounded-xl font-body">
              Novo Benefício
            </Button>
          </div>
        }
      >
        <Tabs value={aba} onValueChange={setAba} className="space-y-6">
          {' '}
          <TabsList className="p-1">
            <TabsTrigger value="dashboard" className="gap-2">
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </TabsTrigger>
            <TabsTrigger value="gestao" className="gap-2">
              <List className="h-4 w-4" /> Gestão de Planos
            </TabsTrigger>
            <TabsTrigger value="auditoria" className="gap-2">
              <History className="h-4 w-4" /> Auditoria
            </TabsTrigger>
          </TabsList>
          <TabsContent value="dashboard" className="space-y-6">
            {isLoading ? (
              <div className="flex justify-center p-12">
                <Spinner size="lg" />
              </div>
            ) : (
              <>
                <BeneficiosDashboard beneficios={beneficios} />
                {/* O dashboard acima estima custo por `valor × adesões`; esta
                    faixa traz o custo real da view, separando empresa de
                    coparticipação do colaborador. */}
                <CustoBeneficiosPorTipo empresaId={empresaId} />
              </>
            )}
          </TabsContent>
          <TabsContent value="gestao" className="space-y-6">
            <DataTableToolbar search={search} onSearchChange={setSearch} searchPlaceholder="Buscar benefício..." />

            {isLoading ? (
              <div className="flex justify-center p-8">
                <Spinner size="lg" />
              </div>
            ) : !filtered.length ? (
              <EmptyList entityName="benefício" onCreate={() => navigate('/beneficios/novo')} />
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-2xl border border-border overflow-hidden shadow-elevated bg-card"
              >
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="font-display font-semibold">Nome</TableHead>
                      <TableHead className="font-display font-semibold">Tipo</TableHead>
                      <TableHead className="font-display font-semibold text-right">Valor Unitário</TableHead>
                      <TableHead className="font-display font-semibold text-center">Adesões</TableHead>
                      <TableHead className="font-display font-semibold text-right">Custo Total</TableHead>
                      <TableHead className="font-display font-semibold">Status</TableHead>
                      <TableHead className="w-[150px] font-display font-semibold text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((b) => {
                      // A chave é a do embed de `listComAdesao`
                      // (`beneficios_colaboradores(count)`), no plural: no
                      // singular o contador vinha sempre 0.
                      const adesoes =
                        (b as { beneficios_colaboradores?: { count: number }[] | null }).beneficios_colaboradores?.[0]
                          ?.count || 0;
                      return (
                        <TableRow key={b.id} className="hover:bg-accent/30 transition-colors group">
                          <TableCell className="font-body font-medium">{b.nome}</TableCell>
                          <TableCell className="font-body text-xs text-muted-foreground">{rotulo(b.tipo)}</TableCell>
                          <TableCell className="font-body text-right text-xs">{formatCurrency(b.valor)}</TableCell>
                          <TableCell className="font-body text-center">
                            <Badge
                              variant="outline"
                              className="rounded-full bg-primary/5 text-primary border-primary/20"
                            >
                              {adesoes} colab.
                            </Badge>
                          </TableCell>
                          <TableCell className="font-body text-right text-sm font-bold text-success">
                            {formatCurrency((b.valor || 0) * adesoes)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={
                                b.ativo
                                  ? 'bg-success/15 text-success border-0 text-[10px] rounded-full'
                                  : 'bg-muted text-muted-foreground border-0 text-[10px] rounded-full'
                              }
                            >
                              {b.ativo ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Adesões de ${b.nome}`}
                                className="h-8 w-8 rounded-xl hover:bg-primary/10 transition-colors"
                                title="Adesões"
                                onClick={() => setAdesoesDe({ id: b.id, nome: b.nome, valor: b.valor })}
                              >
                                <Users className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Editar"
                                className="h-8 w-8 rounded-xl hover:bg-primary/10 transition-colors"
                                title="Editar"
                                onClick={() => navigate(`/beneficios/${b.id}/editar`)}
                              >
                                <Edit className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={b.ativo ? `Inativar ${b.nome}` : `Reativar ${b.nome}`}
                                title={b.ativo ? 'Inativar' : 'Reativar'}
                                className="h-8 w-8 rounded-xl hover:bg-primary/10 transition-colors"
                                disabled={alternarAtivo.isPending}
                                onClick={() => alternarAtivo.mutate({ id: b.id, ativo: b.ativo })}
                              >
                                <Power className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                              </Button>
                              {(adesoes === 0 || b.ativo) && (
                                <ConfirmDialog
                                  trigger={
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={adesoes > 0 ? `Inativar ${b.nome}` : `Excluir ${b.nome}`}
                                      className="h-8 w-8 rounded-xl hover:bg-destructive/10 transition-colors"
                                      title={adesoes > 0 ? 'Inativar' : 'Excluir'}
                                      data-testid={`acao-remover-${b.id}`}
                                    >
                                      <Trash2 className="h-4 w-4 text-muted-foreground group-hover:text-destructive" />
                                    </Button>
                                  }
                                  titulo={adesoes > 0 ? `Inativar ${b.nome}?` : `Excluir ${b.nome}?`}
                                  descricao={
                                    adesoes > 0
                                      ? `${adesoes} colaborador(es) recebem este benefício. Para não apagar esse histórico, ele será inativado: para de entrar em novos cálculos e em novas adesões, e as adesões atuais continuam registradas.`
                                      : 'Nenhum colaborador recebe este benefício. O RH pode restaurar em Registros excluídos. Para manter o histórico na lista, use Inativar.'
                                  }
                                  textoConfirmar={adesoes > 0 ? 'Inativar' : 'Excluir'}
                                  reversivel={adesoes > 0}
                                  pendente={adesoes > 0 ? alternarAtivo.isPending : excluir.isPending}
                                  onConfirm={async () => {
                                    if (adesoes > 0) await alternarAtivo.mutateAsync({ id: b.id, ativo: b.ativo });
                                    else await excluir.mutateAsync(b.id);
                                  }}
                                />
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </motion.div>
            )}
          </TabsContent>
          <TabsContent value="auditoria" className="space-y-6">
            <Card className="border rounded-2xl overflow-hidden shadow-xs">
              <CardHeader className="bg-muted/30 pb-4">
                <CardTitle className="text-heading font-display flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-primary" /> Histórico de Movimentações de Benefícios
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[10px]  gap-1"
                    onClick={() => navigate('/auditoria')}
                  >
                    Auditoria Global <ArrowRight className="h-3 w-3" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <BeneficioHistorico />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        <AdesoesBeneficioDialog
          beneficio={adesoesDe}
          empresaId={empresaId}
          open={!!adesoesDe}
          onOpenChange={(aberto) => {
            if (!aberto) setAdesoesDe(null);
          }}
          onMudou={() => queryClient.invalidateQueries({ queryKey: ['beneficios-full', empresaId] })}
        />
      </PageLayout>
    </>
  );
}
