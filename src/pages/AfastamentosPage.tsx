import { useState, useMemo } from 'react';
<<<<<<< HEAD
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import type { TipoAfastamento, StatusAfastamento, AfastamentoCrudItem } from '@/types/afastamentos';
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
import type { TipoAfastamento, StatusAfastamento, AfastamentoCrudItem } from '@/types/afastamentos';
=======
import type { TipoAfastamento, AfastamentoCrudItem } from '@/types/afastamentos';
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
import { useAfastamentos, useProrrogacoesAfastamento } from '@/hooks/useAfastamentos';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { useEmpresas } from '@/hooks/useEmpresas';
import { PageLayout } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Heart,
  Plus,
  Search,
  Filter,
  Calendar as CalendarIcon,
  Clock,
  AlertCircle,
  FileText,
  TrendingUp,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { AfastamentoStats } from '@/components/afastamentos/AfastamentoStats';
import { AfastamentoTable } from '@/components/afastamentos/AfastamentoTable';
import { AfastamentoForm } from '@/components/afastamentos/AfastamentoForm';
import { AfastamentoDocumentManager } from '@/components/afastamentos/AfastamentoDocumentManager';
import { AfastamentoTimeline } from '@/components/afastamentos/AfastamentoTimeline';
import { ProrrogacaoDialog } from '@/components/afastamentos/ProrrogacaoDialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { EmptyList } from '@/components/ui/empty-state';
import { format } from 'date-fns';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { TooltipGrafico } from '@/components/ui/tooltipGrafico';
import { BarChart, Bar, XAxis, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import { TIPOS_AFASTAMENTO, rotuloTipoAfastamento } from '@/constants/tiposAfastamento';
import { EIXO_GRAFICO } from '@/components/ui/eixoGrafico';
import { dataLocal } from '@/utils/dateLocal';

export default function AfastamentosPage() {
<<<<<<< HEAD
  const { afastamentos, isLoading, isError, refetch, filtros, setFiltros } = useAfastamentos();
  const { empresaAtual } = useEmpresas();
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
  const { afastamentos, isLoading, filtros, setFiltros } = useAfastamentos();
  const { empresaAtual } = useEmpresas();
=======
  const { afastamentos, isLoading, filtros, setFiltros } = useAfastamentos();
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
  const { prorrogacoes, isLoading: loadProrr } = useProrrogacoesAfastamento(undefined);

  const [activeTab, setActiveTab] = useAbaNaUrl('afastamentos', ['afastamentos', 'prorrogacoes']);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTipo, setSelectedTipo] = useState<TipoAfastamento | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDocOpen, setIsDocOpen] = useState(false);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [isProrrOpen, setIsProrrOpen] = useState(false);
  const [selectedAfastamento, setSelectedAfastamento] = useState<AfastamentoCrudItem | null>(null);

  const stats = {
    total: afastamentos.length,
    ativos: afastamentos.filter((a) => a.status === 'ativo').length,
    pendentes: afastamentos.filter((a) => a.status === 'ativo' && a.data_pericia != null).length,
    finalizados: afastamentos.filter((a) => a.status === 'encerrado').length,
    diasTotais: afastamentos.reduce<number>((sum, a) => sum + Number(a.dias_total || 0), 0),
  };

  const filteredAfastamentos = afastamentos.filter((a) => {
    const matchSearch = !searchTerm || a.colaborador?.nome_completo?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchCID =
      !filtros.cid ||
      a.cid?.toLowerCase().includes(filtros.cid.toLowerCase()) ||
      a.cid_descricao?.toLowerCase().includes(filtros.cid.toLowerCase());

    const matchTipo = !selectedTipo || a.tipo === selectedTipo;
    const matchStatus =
      !filtros.status ||
      (filtros.status === 'aguardando_inss'
        ? a.status === 'ativo' && a.data_pericia != null
        : a.status === filtros.status);

    return matchSearch && matchCID && matchTipo && matchStatus;
  });

  const chartData = useMemo(() => {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const data = months.map((m) => ({ name: m, total: 0 }));

    afastamentos.forEach((af) => {
      const date = dataLocal(af.data_inicio);
      const monthIndex = date.getMonth();
      data[monthIndex].total += 1;
    });

    return data;
  }, [afastamentos]);

  const handleEdit = (af: AfastamentoCrudItem) => {
    setSelectedAfastamento({ ...af });
    setIsFormOpen(true);
  };

  const handleDocuments = (af: AfastamentoCrudItem) => {
    setSelectedAfastamento({ ...af });
    setIsDocOpen(true);
  };

  const handleProrrogacao = (af: AfastamentoCrudItem) => {
    setSelectedAfastamento({ ...af });
    setIsProrrOpen(true);
  };

  const handleTimeline = (af: AfastamentoCrudItem) => {
    setSelectedAfastamento({ ...af });
    setIsTimelineOpen(true);
  };

  const handleNew = () => {
    setSelectedAfastamento(null);
    setIsFormOpen(true);
  };

  return (
    <PageLayout
      title="Afastamentos"
      description="Controle integral de licenças, atestados e encaminhamentos ao INSS"
      icon={<Heart className="h-5 w-5 text-white" />}
      gradient="from-red-500 to-orange-500"
      actions={
        <Button onClick={handleNew} className="rounded-xl font-medium">
          <Plus className="h-4 w-4 mr-2" /> Novo Afastamento
        </Button>
      }
    >
      <AfastamentoStats stats={stats} />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <TabsList className="p-1">
            <TabsTrigger value="afastamentos">Afastamentos</TabsTrigger>
            <TabsTrigger value="prorrogacoes">Prorrogações</TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 min-w-[200px] md:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por colaborador..."
                className="pl-9 bg-card shadow-xs border-primary/20 focus:border-primary transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="relative flex-1 min-w-[150px] md:w-48 group">
              <div className="absolute left-3 top-2.5 h-4 w-4 text-primary/60 group-focus-within:text-primary transition-colors">
                <FileText className="h-4 w-4" />
              </div>
              <Input
                placeholder="Filtrar por CID-10..."
                className="pl-9 bg-card shadow-xs transition-all"
                value={filtros.cid || ''}
                onChange={(e) => setFiltros({ ...filtros, cid: e.target.value })}
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="shadow-xs border-muted-foreground/20 hover:bg-accent">
                  <Filter className="h-4 w-4 mr-2" />
                  {selectedTipo ? rotuloTipoAfastamento(selectedTipo) : 'Filtrar Tipo'}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-2">
                <DropdownMenuLabel className="text-xs uppercase text-muted-foreground font-bold">
                  Status do Afastamento
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setFiltros({ ...filtros, status: undefined })}>
                  Todos Status
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setFiltros({ ...filtros, status: 'ativo' })}
                  className="text-success font-medium"
                >
                  Ativos
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setFiltros({ ...filtros, status: 'aguardando_inss' })}
                  className="text-warning font-medium"
                >
                  Pendentes (INSS)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setFiltros({ ...filtros, status: 'encerrado' })}
                  className="text-muted-foreground font-medium"
                >
                  Finalizados
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setFiltros({ ...filtros, status: 'prorrogado' })}
                  className="text-info font-medium"
                >
                  Prorrogados
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs uppercase text-muted-foreground font-bold">
                  Tipo de Licença
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setSelectedTipo(null)}>Todos Tipos</DropdownMenuItem>
                <ScrollArea className="h-48">
                  {TIPOS_AFASTAMENTO.map(({ valor: key, rotulo: label }) => (
                    <DropdownMenuItem key={key} onClick={() => setSelectedTipo(key)} className="text-xs">
                      {label}
                    </DropdownMenuItem>
                  ))}
                </ScrollArea>
              </DropdownMenuContent>
            </DropdownMenu>
<<<<<<< HEAD
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Baixar"
                  className="shadow-xs"
                  title="Exportar afastamentos"
                >
                  <Download className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Exportar Relatório</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    if (!empresaAtual?.id) {
                      toast.error('Selecione uma empresa para exportar o relatório');
                      return;
                    }
                    void registrarAcessoPII('afastamentos', 'export', {
                      empresaId: empresaAtual?.id,
                    });
                    await afastamentoService.exportarRelatorio(empresaAtual!.id, {
                      empresa_id: empresaAtual!.id,
                      status: filtros.status as StatusAfastamento | undefined,
                      tipo: selectedTipo ?? undefined,
                    });
                    toast.success('Relatório exportado com sucesso em CSV');
                  }}
                >
                  <Download className="h-4 w-4 mr-2" /> CSV (Planilha)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    const dataToExport = filteredAfastamentos.map((af) => ({
                      colaborador: af.colaborador?.nome_completo || '-',
                      tipo: rotuloTipoAfastamento(af.tipo),
                      cid: af.cid || '-',
                      inicio: format(dataLocal(af.data_inicio), 'dd/MM/yyyy'),
                      fim: format(dataLocal(af.data_fim_prevista), 'dd/MM/yyyy'),
                      dias: af.dias_total ?? 0,
                      status: af.status ?? '-',
                      diasInss: af.dias_inss || 0,
                      pericia: af.data_pericia ? format(dataLocal(af.data_pericia), 'dd/MM/yyyy') : '-',
                    }));

                    void registrarAcessoPII('afastamentos', 'export', {
                      empresaId: empresaAtual?.id,
                      registroCount: dataToExport.length,
                    });
                    try {
                      await gerarAfastamentosPDF('Relatório de Afastamentos e Auditoria Detalhada', dataToExport, {
                        cid: filtros.cid,
                        status: filtros.status,
                        tipo: selectedTipo ?? undefined,
                      });
                      toast.success('Exportação PDF concluída com excelência');
                    } catch (e) {
                      toast.error('Erro ao gerar PDF avançado');
                    }
                  }}
                >
                  <FileText className="h-4 w-4 mr-2" /> PDF (auditoria detalhada)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
||||||| parent of 5521229533 (feat: retira a exportação de dados da tela e do servidor)
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Baixar" className="shadow-xs" title="Exportar Dados">
                  <Download className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Exportar Relatório</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    if (!empresaAtual?.id) {
                      toast.error('Selecione uma empresa para exportar o relatório');
                      return;
                    }
                    void registrarAcessoPII('afastamentos', 'export', {
                      empresaId: empresaAtual?.id,
                    });
                    await afastamentoService.exportarRelatorio(empresaAtual!.id, {
                      empresa_id: empresaAtual!.id,
                      status: filtros.status as StatusAfastamento | undefined,
                      tipo: selectedTipo ?? undefined,
                    });
                    toast.success('Relatório exportado com sucesso em CSV');
                  }}
                >
                  <Download className="h-4 w-4 mr-2" /> CSV (Planilha)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    const dataToExport = filteredAfastamentos.map((af) => ({
                      colaborador: af.colaborador?.nome_completo || '-',
                      tipo: rotuloTipoAfastamento(af.tipo),
                      cid: af.cid || '-',
                      inicio: format(dataLocal(af.data_inicio), 'dd/MM/yyyy'),
                      fim: format(dataLocal(af.data_fim_prevista), 'dd/MM/yyyy'),
                      dias: af.dias_total ?? 0,
                      status: af.status ?? '-',
                      diasInss: af.dias_inss || 0,
                      pericia: af.data_pericia ? format(dataLocal(af.data_pericia), 'dd/MM/yyyy') : '-',
                    }));

                    void registrarAcessoPII('afastamentos', 'export', {
                      empresaId: empresaAtual?.id,
                      registroCount: dataToExport.length,
                    });
                    try {
                      await gerarAfastamentosPDF('Relatório de Afastamentos e Auditoria Detalhada', dataToExport, {
                        cid: filtros.cid,
                        status: filtros.status,
                        tipo: selectedTipo ?? undefined,
                      });
                      toast.success('Exportação PDF concluída com excelência');
                    } catch (e) {
                      toast.error('Erro ao gerar PDF avançado');
                    }
                  }}
                >
                  <FileText className="h-4 w-4 mr-2" /> PDF (Auditoria Detalhada 10/10)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
=======
>>>>>>> 5521229533 (feat: retira a exportação de dados da tela e do servidor)
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            <TabsContent value="afastamentos" className="mt-0">
              {isLoading ? (
                <div className="flex justify-center p-12">
                  <Spinner size="lg" />
                </div>
              ) : isError ? (
                <EstadoErroConsulta
                  titulo="Não foi possível carregar os afastamentos"
                  onTentarNovamente={() => void refetch()}
                />
              ) : filteredAfastamentos.length === 0 ? (
                <EmptyList entityName="afastamento" />
              ) : (
                <AfastamentoTable
                  data={filteredAfastamentos}
                  onEdit={handleEdit}
                  onDocuments={handleDocuments}
                  onProrrogacao={handleProrrogacao}
                  onTimeline={handleTimeline}
                />
              )}
            </TabsContent>

            <TabsContent value="prorrogacoes" className="mt-0">
              <Card className="border shadow-xs rounded-xl overflow-hidden">
                <CardHeader className="bg-muted/30 pb-4">
                  <CardTitle className="text-heading font-display">Histórico de Prorrogações</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {loadProrr ? (
                    <div className="p-12 flex justify-center">
                      <Spinner />
                    </div>
                  ) : prorrogacoes.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">Nenhuma prorrogação registrada.</div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Colaborador</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Fim Anterior</TableHead>
                          <TableHead>Novo Fim</TableHead>
                          <TableHead className="text-center">Data Registro</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {prorrogacoes.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="font-medium">
                              {p.afastamento?.colaborador?.nome_completo || '-'}
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="font-normal">
                                {rotuloTipoAfastamento(p.afastamento?.tipo)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {p.data_fim_anterior ? format(dataLocal(p.data_fim_anterior), 'dd/MM/yyyy') : '-'}
                            </TableCell>
                            <TableCell className="font-semibold text-primary">
                              {p.data_fim_nova ? format(dataLocal(p.data_fim_nova), 'dd/MM/yyyy') : '-'}
                            </TableCell>
                            <TableCell className="text-center text-xs text-muted-foreground">
                              {format(new Date(p.created_at), 'dd/MM/yyyy')}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </div>

          <div className="space-y-6">
            <Card className="border shadow-xs rounded-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-heading flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  Próximas Perícias / Eventos
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-[400px] overflow-y-auto pr-4">
                  <div className="space-y-4">
                    {afastamentos.filter((a) => a.data_pericia || (a.dias_inss ?? 0) > 0).length === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-4">Sem eventos agendados.</p>
                    )}
                    {afastamentos.filter((a) => a.data_pericia || (a.dias_inss ?? 0) > 0).length > 0 &&
                      afastamentos
                        .filter((a) => a.data_pericia || (a.dias_inss ?? 0) > 0)
                        .map((af) => (
                          <div key={af.id} className="relative pl-6 pb-4 border-l border-muted last:pb-0">
                            <div className="absolute left-[-5px] top-1 h-2.5 w-2.5 rounded-full bg-primary" />
                            <div className="space-y-1">
                              <p className="text-xs font-bold truncate">{af.colaborador?.nome_completo}</p>
                              {af.data_pericia ? (
                                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                                  <CalendarIcon className="h-3 w-3" />
                                  <span>Perícia: {format(dataLocal(af.data_pericia), 'dd/MM/yyyy')}</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 text-[10px] text-warning font-semibold">
                                  <AlertCircle className="h-3 w-3" />
                                  <span>Aguardando agendamento INSS</span>
                                </div>
                              )}
                              <p className="text-[10px] text-muted-foreground italic truncate">
                                {af.local_pericia || 'Local não informado'}
                              </p>
                            </div>
                            <Separator className="mt-3 opacity-50" />
                          </div>
                        ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border shadow-xs rounded-xl bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-heading uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-primary" />
                  Volume Mensal
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[120px] w-full mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={EIXO_GRAFICO} interval={1} />
                      <TooltipGrafico
                        contentStyle={{
                          fontSize: 12,
                          borderRadius: '8px',
                          border: 'none',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        }}
                        cursor={{ fill: 'hsl(var(--muted))' }}
                      />
                      <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill="hsl(var(--chart-1))"
                            fillOpacity={index === new Date().getMonth() ? 1 : 0.4}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 space-y-3 pt-2 border-t">
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-muted-foreground">Impacto Direto</span>
                    <span className="text-foreground">
                      {afastamentos.reduce<number>((acc, a) => acc + Number(a.dias_empresa || 0), 0)} dias pagos
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-muted-foreground">Previdência</span>
                    <span className="text-foreground">
                      {afastamentos.filter((a) => (a.dias_inss || 0) > 0).length} casos ativos
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </Tabs>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent size="lg" className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedAfastamento ? 'Editar Afastamento' : 'Novo Registro de Afastamento'}</DialogTitle>
          </DialogHeader>
          <AfastamentoForm
            initialData={selectedAfastamento ? { ...selectedAfastamento, cid: null } : undefined}
            onSuccess={() => {
              setIsFormOpen(false);
              setSelectedAfastamento(null);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={isDocOpen} onOpenChange={setIsDocOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Documentos e Anexos</DialogTitle>
            <div className="text-sm text-muted-foreground">
              Afastamento de: {selectedAfastamento?.colaborador?.nome_completo}
            </div>
          </DialogHeader>
          {selectedAfastamento && <AfastamentoDocumentManager afastamentoId={selectedAfastamento.id} />}
        </DialogContent>
      </Dialog>

      <Dialog open={isTimelineOpen} onOpenChange={setIsTimelineOpen}>
        <DialogContent size="lg" className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Histórico de Evolução</DialogTitle>
            <div className="text-sm text-muted-foreground">
              Acompanhamento completo de: {selectedAfastamento?.colaborador?.nome_completo}
            </div>
          </DialogHeader>
          {selectedAfastamento && <AfastamentoTimeline afastamentoId={selectedAfastamento.id} />}
        </DialogContent>
      </Dialog>

      <ProrrogacaoDialog open={isProrrOpen} onOpenChange={setIsProrrOpen} afastamento={selectedAfastamento} />
    </PageLayout>
  );
}
