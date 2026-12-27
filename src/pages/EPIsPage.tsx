import { todayLocalISO } from '@/utils/dateLocal';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { PageTitle } from '@/components/PageTitle';
import { useId, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { DataTableToolbar } from '@/components/ui/data-table-toolbar';
import { TableSkeleton } from '@/components/ui/module-skeleton';
import { EpiKPIs, EpiCategoryChart, EpiCatalogoTable, EpiEntregasTable } from '@/components/epis';
import { Button } from '@/components/ui/button';
import { MutationButton } from '@/components/ui/MutationButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { episService, episEntregasService } from '@/services';
import { colaboradorService } from '@/services';
import { useEmpresas, useAtualizarEpi } from '@/hooks';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { Plus, HardHat, Package } from 'lucide-react';
import { addMonths, parseISO, isBefore } from 'date-fns';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';

const categorias = ['cabeca', 'olhos', 'auditiva', 'respiratoria', 'maos', 'pes', 'corpo', 'queda', 'outros'];
const categoriaLabels: Record<string, string> = {
  cabeca: 'Cabeça',
  olhos: 'Olhos/Face',
  auditiva: 'Auditiva',
  respiratoria: 'Respiratória',
  maos: 'Mãos',
  pes: 'Pés',
  corpo: 'Corpo',
  queda: 'Queda',
  outros: 'Outros',
};
const categoriaOptions = categorias.map((c) => ({ value: c, label: categoriaLabels[c] }));
const FORM_EPI_VAZIO = {
  nome: '',
  ca: '',
  categoria: 'cabeca',
  validade_ca: '',
  fabricante: '',
  unidade_medida: 'un',
  estoque_atual: '0',
  estoque_minimo: '0',
};

export default function EPIsPage() {
  const [aba, setAba] = useAbaNaUrl('epis', ['epis', 'entregas']);
  const idCampo1 = useId();
  const idCampo2 = useId();
  const idCampo3 = useId();
  const idCampo4 = useId();
  const idCampo5 = useId();
  const idCampo6 = useId();
  const idCampo7 = useId();
  const idCampo8 = useId();
  const idCampo9 = useId();
  const idCampo10 = useId();
  const idCampo11 = useId();

  const { empresaAtual } = useEmpresas();
  const qc = useQueryClient();
  const [openEpi, setOpenEpi] = useState(false);
  const [openEntrega, setOpenEntrega] = useState(false);
  const [formEpi, setFormEpi] = useState(FORM_EPI_VAZIO);
  const [editingEpiId, setEditingEpiId] = useState<string | null>(null);
  const [formEntrega, setFormEntrega] = useState({ epi_id: '', colaborador_id: '', data_entrega: '', quantidade: '1' });
  const [searchCatalogo, setSearchCatalogo] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [searchEntregas, setSearchEntregas] = useState('');

  const {
    data: epis = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['epis', empresaAtual?.id],
    queryFn: () => episService.listar(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const { data: entregas = [] } = useQuery({
    queryKey: ['epis-entregas', empresaAtual?.id],
    queryFn: () => episEntregasService.listar(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const { data: colaboradores = [] } = useQuery({
    queryKey: ['colaboradores', empresaAtual?.id],
    queryFn: () => colaboradorService.list(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });

  const criarEpi = useMutation({
    mutationFn: (d: Record<string, unknown>) =>
      episService.criar({
        ...d,
        empresa_id: empresaAtual?.id,
        estoque_atual: Number(d.estoque_atual) || 0,
        estoque_minimo: Number(d.estoque_minimo) || 0,
      } as unknown as TablesInsert<'epis'>),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epis'] });
      setOpenEpi(false);
      setFormEpi(FORM_EPI_VAZIO);
      toast.success('EPI cadastrado!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar EPI.')),
  });

  const atualizarEpi = useAtualizarEpi();

  const fecharDialogEpi = (open: boolean) => {
    if (!open && atualizarEpi.isPending) return;
    setOpenEpi(open);
    if (!open && editingEpiId) {
      setEditingEpiId(null);
      setFormEpi(FORM_EPI_VAZIO);
    }
  };

  const abrirEdicaoEpi = (epi: Tables<'epis'>) => {
    setEditingEpiId(epi.id);
    setFormEpi({
      nome: epi.nome,
      ca: epi.ca ?? '',
      categoria: epi.categoria ?? '',
      validade_ca: epi.validade_ca ?? '',
      fabricante: epi.fabricante ?? '',
      unidade_medida: epi.unidade_medida ?? 'un',
      estoque_atual: String(epi.estoque_atual ?? 0),
      estoque_minimo: String(epi.estoque_minimo ?? 0),
    });
    setOpenEpi(true);
  };

  const salvarEpi = () => {
    if (!editingEpiId) {
      criarEpi.mutate(formEpi);
      return;
    }
    atualizarEpi.mutate(
      {
        id: editingEpiId,
        nome: formEpi.nome,
        ca: formEpi.ca || null,
        categoria: formEpi.categoria || null,
        validade_ca: formEpi.validade_ca || null,
        fabricante: formEpi.fabricante || null,
        unidade_medida: formEpi.unidade_medida || null,
        estoque_atual: Number(formEpi.estoque_atual) || 0,
        estoque_minimo: Number(formEpi.estoque_minimo) || 0,
      },
      { onSuccess: () => fecharDialogEpi(false) }
    );
  };

  const criarEntrega = useMutation({
    mutationFn: (d: Record<string, unknown>) =>
      episEntregasService.criar({
        ...d,
        empresa_id: empresaAtual?.id,
        quantidade: Number(d.quantidade),
      } as unknown as TablesInsert<'epis_entregas'>),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epis-entregas'] });
      setOpenEntrega(false);
      setFormEntrega({ epi_id: '', colaborador_id: '', data_entrega: '', quantidade: '1' });
      toast.success('Entrega registrada!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar EPI.')),
  });

  const excluirEpi = useMutation({
    mutationFn: (id: string) => episService.excluir(id, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epis'] });
      toast.success('EPI excluído!');
    },
  });

  const devolverEpi = useMutation({
    mutationFn: (id: string) => episEntregasService.registrarDevolucao(id, todayLocalISO(), empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epis-entregas'] });
      toast.success('Devolução registrada!');
    },
  });

  const filteredEpis = useMemo(
    () =>
      epis.filter((e) => {
        if (catFilter && catFilter !== 'all' && e.categoria !== catFilter) return false;
        if (searchCatalogo && !e.nome.toLowerCase().includes(searchCatalogo.toLowerCase())) return false;
        return true;
      }),
    [epis, catFilter, searchCatalogo]
  );

  const filteredEntregas = useMemo(
    () =>
      entregas.filter((e) => {
        if (!searchEntregas) return true;
        const nome = (e.colaborador?.nome_completo || '').toLowerCase();
        const epiNome = (e.epi?.nome || '').toLowerCase();
        return nome.includes(searchEntregas.toLowerCase()) || epiNome.includes(searchEntregas.toLowerCase());
      }),
    [entregas, searchEntregas]
  );

  const stats = useMemo(() => {
    const uniqueCats = new Set(epis.map((e) => e.categoria).filter(Boolean));
    const now = new Date();
    const vencProximo = entregas.filter((e) => {
      if (!e.epi?.validade_ca || e.data_devolucao) return false;
      try {
        const venc = parseISO(e.epi.validade_ca);
        return isBefore(venc, addMonths(now, 1)) && !isBefore(venc, now);
      } catch {
        return false;
      }
    }).length;

    return {
      totalEpis: epis.length,
      totalEntregas: entregas.length,
      categoriasCobertas: uniqueCats.size,
      comCA: epis.filter((e) => e.ca).length,
      semCA: epis.filter((e) => !e.ca).length,
      vencimentoProximo: vencProximo,
      estoqueBaixo: epis.filter((e) => (e.estoque_atual ?? 0) <= (e.estoque_minimo ?? 0) && (e.estoque_minimo ?? 0) > 0)
        .length,
      totalEstoque: epis.reduce((acc: number, e) => acc + (e.estoque_atual || 0), 0),
    };
  }, [epis, entregas]);

  return (
    <>
      <PageTitle title="EPIs" description="Controle de equipamentos de proteção individual" />
      <PageLayout
        title="Equipamentos de Proteção Individual"
        description="Gestão de EPIs, entregas e conformidade NR-6"
        icon={<HardHat className="h-5 w-5 text-primary-foreground" />}
        gradient="from-primary to-accent"
      >
        <EpiKPIs stats={stats} />

        <Tabs value={aba} onValueChange={setAba} className="space-y-4">
          <TabsList>
            <TabsTrigger value="epis" className="gap-1.5">
              <HardHat className="h-3.5 w-3.5" /> Catálogo ({epis.length})
            </TabsTrigger>
            <TabsTrigger value="entregas" className="gap-1.5">
              <Package className="h-3.5 w-3.5" /> Entregas ({entregas.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="epis" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              <div className="lg:col-span-3 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <DataTableToolbar
                    search={searchCatalogo}
                    onSearchChange={setSearchCatalogo}
                    searchPlaceholder="Buscar EPI..."
                    filters={[
                      {
                        key: 'categoria',
                        label: 'Categoria',
                        options: categoriaOptions,
                        value: catFilter,
                        onChange: setCatFilter,
                      },
                    ]}
                    onClearFilters={() => {
                      setCatFilter('');
                      setSearchCatalogo('');
                    }}
                  />
                  <Dialog open={openEpi} onOpenChange={fecharDialogEpi}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="rounded-xl shrink-0">
                        <Plus className="h-4 w-4 mr-1" />
                        Novo EPI
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{editingEpiId ? 'Editar EPI' : 'Cadastrar EPI'}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="col-span-2">
                            <Label htmlFor={idCampo1}>Nome *</Label>
                            <Input
                              value={formEpi.nome}
                              onChange={(e) => setFormEpi((p) => ({ ...p, nome: e.target.value }))}
                              placeholder="Ex.: Capacete de segurança"
                              id={idCampo1}
                            />
                          </div>
                          <div>
                            <Label htmlFor={idCampo2}>CA</Label>
                            <Input
                              value={formEpi.ca}
                              onChange={(e) => setFormEpi((p) => ({ ...p, ca: e.target.value }))}
                              placeholder="Ex.: 12345"
                              id={idCampo2}
                            />
                          </div>
                          <div>
                            <Label htmlFor={idCampo3}>Validade CA</Label>
                            <Input
                              type="date"
                              value={formEpi.validade_ca}
                              onChange={(e) => setFormEpi((p) => ({ ...p, validade_ca: e.target.value }))}
                              id={idCampo3}
                            />
                          </div>
                          <div className="col-span-2">
                            <Label htmlFor={idCampo4}>Fabricante</Label>
                            <Input
                              value={formEpi.fabricante}
                              onChange={(e) => setFormEpi((p) => ({ ...p, fabricante: e.target.value }))}
                              placeholder="Ex.: 3M Brasil"
                              id={idCampo4}
                            />
                          </div>
                          <div>
                            <Label htmlFor={idCampo5}>Categoria</Label>
                            <Select
                              value={formEpi.categoria}
                              onValueChange={(v) => setFormEpi((p) => ({ ...p, categoria: v }))}
                            >
                              <SelectTrigger id={idCampo5}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {categorias.map((c) => (
                                  <SelectItem key={c} value={c}>
                                    {categoriaLabels[c]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label htmlFor={idCampo6}>Estoque Atual</Label>
                            <Input
                              type="number"
                              min={0}
                              value={formEpi.estoque_atual}
                              onChange={(e) => setFormEpi((p) => ({ ...p, estoque_atual: e.target.value }))}
                              id={idCampo6}
                            />
                          </div>
                          <div>
                            <Label htmlFor={idCampo7}>Estoque Mínimo</Label>
                            <Input
                              type="number"
                              min={0}
                              value={formEpi.estoque_minimo}
                              onChange={(e) => setFormEpi((p) => ({ ...p, estoque_minimo: e.target.value }))}
                              id={idCampo7}
                            />
                          </div>
                        </div>
                        <Button
                          className="w-full rounded-xl"
                          onClick={salvarEpi}
                          disabled={!formEpi.nome || criarEpi.isPending || atualizarEpi.isPending}
                        >
                          {editingEpiId ? 'Salvar alterações' : 'Cadastrar EPI'}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                {isLoading ? (
                  <TableSkeleton rows={5} columns={5} />
                ) : isError ? (
                  <EstadoErroConsulta
                    variante="compacto"
                    titulo="Não foi possível carregar os EPIs"
                    onTentarNovamente={() => void refetch()}
                  />
                ) : (
                  <EpiCatalogoTable
                    data={filteredEpis}
                    onExcluir={(id) => excluirEpi.mutateAsync(id).catch(() => undefined)}
                    onEditar={abrirEdicaoEpi}
                  />
                )}
              </div>

              <div>
                <EpiCategoryChart epis={epis} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="entregas" className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <DataTableToolbar
                search={searchEntregas}
                onSearchChange={setSearchEntregas}
                searchPlaceholder="Buscar por colaborador ou EPI..."
                filters={[]}
                onClearFilters={() => setSearchEntregas('')}
              />
              <Dialog open={openEntrega} onOpenChange={setOpenEntrega}>
                <DialogTrigger asChild>
                  <Button size="sm" className="rounded-xl shrink-0">
                    <Plus className="h-4 w-4 mr-1" />
                    Nova Entrega
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Registrar Entrega de EPI</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor={idCampo8}>EPI *</Label>
                      <Select
                        value={formEntrega.epi_id}
                        onValueChange={(v) => setFormEntrega((p) => ({ ...p, epi_id: v }))}
                      >
                        <SelectTrigger id={idCampo8}>
                          <SelectValue placeholder="Selecione o EPI" />
                        </SelectTrigger>
                        <SelectContent>
                          {epis.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.nome}
                              {e.ca ? ` (CA: ${e.ca})` : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor={idCampo9}>Colaborador *</Label>
                      <Select
                        value={formEntrega.colaborador_id}
                        onValueChange={(v) => setFormEntrega((p) => ({ ...p, colaborador_id: v }))}
                      >
                        <SelectTrigger id={idCampo9}>
                          <SelectValue placeholder="Selecione o colaborador" />
                        </SelectTrigger>
                        <SelectContent>
                          {colaboradores.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nome_completo}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor={idCampo10}>Data Entrega *</Label>
                      <Input
                        type="date"
                        value={formEntrega.data_entrega}
                        onChange={(e) => setFormEntrega((p) => ({ ...p, data_entrega: e.target.value }))}
                        id={idCampo10}
                      />
                    </div>
                    <div>
                      <Label htmlFor={idCampo11}>Quantidade</Label>
                      <Input
                        type="number"
                        min={1}
                        value={formEntrega.quantidade}
                        onChange={(e) => setFormEntrega((p) => ({ ...p, quantidade: e.target.value }))}
                        id={idCampo11}
                      />
                    </div>
                    <MutationButton
                      mutation={criarEntrega}
                      className="w-full rounded-xl"
                      onClick={() => criarEntrega.mutate(formEntrega)}
                      disabled={!formEntrega.epi_id || !formEntrega.colaborador_id || !formEntrega.data_entrega}
                      pendingLabel="Registrando…"
                    >
                      Registrar Entrega
                    </MutationButton>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <EpiEntregasTable data={filteredEntregas} onDevolver={(id) => devolverEpi.mutate(id)} />
          </TabsContent>
        </Tabs>
      </PageLayout>
    </>
  );
}
