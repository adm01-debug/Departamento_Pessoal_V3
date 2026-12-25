import { PageTitle } from '@/components/PageTitle';
import { useQuery } from '@tanstack/react-query';
import { PageLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useState, useMemo, useId } from 'react';
import { FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { gerarPDFHolerite } from '@/utils/holeritePDF';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { AnimatedNumber } from '@/components/dashboard/AnimatedNumber';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';
import { toast } from 'sonner';
import { currentCompetenciaLocal } from '@/utils/dateLocal';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';
import { DistribuirHoleritesButton } from '@/components/folha/DistribuirHoleritesButton';
import { DescontosDisciplinaresPendentesCard } from '@/components/folha/DescontosDisciplinaresPendentesCard';
import { usePiiMask } from '@/hooks/usePiiMask';
import { useEmpresas } from '@/hooks/useEmpresas';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import type { Tables } from '@/integrations/supabase/database.types';

type HoleriteRow = Tables<'folha_itens'> & {
  folha: Pick<Tables<'folhas_pagamento'>, 'competencia' | 'tipo'> | null;
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo' | 'cpf' | 'cargo'> | null;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value);
}

export default function HoleritesPage() {
  const pii = usePiiMask();
  const { empresaAtual, empresaAtualId } = useEmpresas();
  const [busca, setBusca] = useState('');
  const [mesFiltro, setMesFiltro] = useState(currentCompetenciaLocal());
  const idCompetencia = useId();
  const idColaborador = useId();

  // O recorte por empresa é da RLS; o id na chave evita que o cache entregue
  // holerites da empresa anterior na primeira pintura após a troca.
  const {
    data: holerites,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['holerites', empresaAtualId, mesFiltro],
    queryFn: async () => {
      // Paginado: sem range a lista parava no teto do PostgREST (1000) sem
      // erro — o holerite do colaborador 1001 simplesmente não aparecia
      // (etapa 247/TR-20). `id` desempata páginas; created_at não é único.
      return lerTodasAsPaginas<HoleriteRow>(
        (inicio, fim) =>
          supabase
            .from('folha_itens')
            .select(
              `
          *,
          folha:folhas_pagamento(competencia, tipo),
          colaborador:colaboradores(nome_completo, cpf, cargo)
        `
            )
            .filter('folha.competencia', 'eq', mesFiltro)
            .order('created_at', { ascending: false })
            .order('id')
            .range(inicio, fim) as unknown as PromiseLike<RespostaPagina<HoleriteRow>>,
        'holerites'
      );
    },
  });

  const filtered = useMemo(() => {
    return (
      holerites?.filter((h) => {
        const colab = h.colaborador;
        return colab?.nome_completo?.toLowerCase().includes(busca.toLowerCase()) || colab?.cpf?.includes(busca);
      }) || []
    );
  }, [holerites, busca]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, h) => ({
        proventos: acc.proventos + (Number(h.total_proventos) || 0),
        descontos: acc.descontos + (Number(h.total_descontos) || 0),
        liquido: acc.liquido + (Number(h.total_liquido) || 0),
      }),
      { proventos: 0, descontos: 0, liquido: 0 }
    );
  }, [filtered]);

  const handleDownload = (h: HoleriteRow) => {
    try {
      const colab = h.colaborador;
      const folha = h.folha;

      void registrarAcessoPII('folha_itens', 'download', {
        empresaId: empresaAtual?.id,
        registroId: h.id,
      });
      gerarPDFHolerite({
        colaborador_nome: colab?.nome_completo || 'N/A',
        colaborador_cpf: colab?.cpf ? pii.cpf(colab.cpf) : 'N/A',
        colaborador_cargo: colab?.cargo || 'N/A',
        competencia: folha?.competencia || mesFiltro,
        salario_base: Number(h.salario_base),
        total_proventos: Number(h.total_proventos),
        total_descontos: Number(h.total_descontos),
        liquido: Number(h.total_liquido),
        inss: Number(h.inss_mes),
        irrf: Number(h.irrf_mes),
        fgts: Number(h.fgts_mes),
      });
      toast.success('Holerite gerado com sucesso!');
    } catch (error) {
      toast.error('Erro ao gerar PDF do holerite.');
    }
  };

  return (
    <>
      <PageTitle title="Holerites Digitais" description="Consulta e emissão de demonstrativos de pagamento" />
      <PageLayout
        title="Holerites Digitais"
        description="Gestão de demonstrativos de pagamento por competência"
        icon={<FileText className="h-5 w-5 text-primary-foreground" />}
        gradient="from-blue-600 to-indigo-600"
        actions={<DistribuirHoleritesButton competencia={mesFiltro} />}
      >
        <div className="space-y-6">
          {/* Filtros em uma linha acima dos indicadores: como quadro lateral quase vazio
              tomavam 1 de 4 colunas e espremiam a tabela. */}
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-full space-y-2 sm:w-44">
              <Label htmlFor={idCompetencia} className="text-label text-muted-foreground">
                Competência
              </Label>
              <Input
                id={idCompetencia}
                type="month"
                value={mesFiltro}
                onChange={(e) => setMesFiltro(e.target.value)}
                className="h-11 sm:h-9"
              />
            </div>
            <div className="w-full space-y-2 sm:w-72">
              <Label htmlFor={idColaborador} className="text-label text-muted-foreground">
                Colaborador
              </Label>
              <Input
                id={idColaborador}
                placeholder="Nome ou CPF..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="h-11 sm:h-9"
              />
            </div>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Total Proventos', value: totals.proventos, gradient: 'from-success to-success/70' },
              { label: 'Total Descontos', value: totals.descontos, gradient: 'from-destructive to-destructive/70' },
              { label: 'Total Líquido', value: totals.liquido, gradient: 'from-info to-info/70' },
            ].map((kpi, i) => (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <Card className="border border-border/30 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all">
                  <div className={cn('h-1 bg-gradient-to-r', kpi.gradient)} />
                  <CardContent className="p-5">
                    <p className="text-xs text-muted-foreground font-medium mb-1">{kpi.label}</p>
                    <p className="text-2xl font-display font-bold tabular-nums">
                      <AnimatedNumber value={kpi.value} format={formatCurrency} decimals={2} />
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          <DescontosDisciplinaresPendentesCard empresaId={empresaAtualId} competencia={mesFiltro} />

          {/* Holerites List */}
          <Card className="border border-border/30 rounded-2xl overflow-hidden shadow-elevated bg-card">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <Spinner size="lg" className="text-primary" />
                  <p className="text-sm text-muted-foreground animate-pulse">Carregando demonstrativos...</p>
                </div>
              ) : isError ? (
                <div className="py-10">
                  <EstadoErroConsulta
                    data-testid="holerites-erro"
                    titulo="Não foi possível carregar os holerites"
                    descricao="Os demonstrativos desta competência não chegaram. Isto não significa que o colaborador não tenha holerite gerado."
                    onTentarNovamente={() => void refetch()}
                  />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                  <div className="w-16 h-16 rounded-3xl bg-muted/30 flex items-center justify-center mb-4">
                    <FileText className="w-8 h-8 text-muted-foreground/50" />
                  </div>
                  <h3 className="font-display font-bold text-lg">Nenhum registro encontrado</h3>
                  <p className="text-sm text-muted-foreground max-w-xs mt-1">
                    Não encontramos holerites para os filtros aplicados nesta competência.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border/10">
                        <TableHead className="font-display font-bold h-12">Colaborador</TableHead>
                        <TableHead className="font-display font-bold h-12 text-right">Proventos</TableHead>
                        <TableHead className="font-display font-bold h-12 text-right">Descontos</TableHead>
                        <TableHead className="font-display font-bold h-12 text-right">Líquido</TableHead>
                        <TableHead className="w-20 text-center font-display font-bold h-12">PDF</TableHead>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="font-display font-bold">Colaborador</TableHead>
                        <TableHead className="font-display font-bold text-right">Proventos</TableHead>
                        <TableHead className="font-display font-bold text-right">Descontos</TableHead>
                        <TableHead className="font-display font-bold text-right">Líquido</TableHead>
                        <TableHead className="w-20 text-center font-display font-bold">PDF</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <AnimatePresence>
                        {filtered.map((h, i) => {
                          const colab = h.colaborador;
                          return (
                            <motion.tr
                              key={h.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: i * 0.03 }}
                              className="hover:bg-primary/5 transition-colors border-b border-border/5 group"
                            >
                              <TableCell>
                                <div className="flex flex-col">
                                  <span className="font-bold text-foreground">{colab?.nome_completo || 'N/A'}</span>
                                  <span className="text-[10px] text-muted-foreground uppercase tracking-tighter">
                                    {colab?.cargo || 'CARGO N/D'} • CPF: {colab?.cpf ? pii.cpf(colab.cpf) : '---'}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right text-success font-medium tabular-nums">
                                {formatCurrency(Number(h.total_proventos))}
                              </TableCell>
                              <TableCell className="text-right text-destructive-vivid font-medium tabular-nums">
                                {formatCurrency(Number(h.total_descontos))}
                              </TableCell>
                              <TableCell className="text-right font-display font-bold text-primary tabular-nums">
                                {formatCurrency(Number(h.total_liquido))}
                              </TableCell>
                              <TableCell className="text-center">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  aria-label="Baixar"
                                  className="h-9 w-9 rounded-xl hover:bg-primary hover:text-white transition-all shadow-xs group-hover:scale-110"
                                  onClick={() => handleDownload(h)}
                                  title="Baixar Holerite PDF"
                                >
                                  <Download className="h-4 h-4" />
                                </Button>
                              </TableCell>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>
                    </TableBody>
                  </Table>
                </div>
              )}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Filters Sidebar */}
          <Card className="lg:col-span-1 border-border/40 shadow-xs h-fit">
            <CardHeader className="pb-3 border-b border-border/5">
              <CardTitle className="text-heading font-display flex items-center gap-2">
                <Filter className="w-4 h-4 text-primary" /> Filtros
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <label className="text-overline text-muted-foreground flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Competência
                </label>
                <Input
                  type="month"
                  value={mesFiltro}
                  onChange={(e) => setMesFiltro(e.target.value)}
                  className="rounded-xl h-11"
                />
              </div>
              <div className="space-y-2">
                <label className="text-overline text-muted-foreground flex items-center gap-1">
                  <Search className="w-3 h-3" /> Colaborador
                </label>
                <Input
                  placeholder="Nome ou CPF..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="rounded-xl h-11"
                />
              </div>
            </CardContent>
          </Card>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: 'Total Proventos', value: totals.proventos, gradient: 'from-emerald-500 to-teal-500' },
                { label: 'Total Descontos', value: totals.descontos, gradient: 'from-rose-500 to-red-500' },
                { label: 'Total Líquido', value: totals.liquido, gradient: 'from-blue-500 to-indigo-500' },
              ].map((kpi, i) => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                >
                  <Card className="border border-border/30 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all">
                    <div className={cn('h-1 bg-gradient-to-r', kpi.gradient)} />
                    <CardContent className="">
                      <p className="text-xs text-muted-foreground font-medium mb-1">{kpi.label}</p>
                      <p className="text-2xl font-display font-bold tabular-nums">
                        <AnimatedNumber value={kpi.value} format={formatCurrency} />
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            <DescontosDisciplinaresPendentesCard empresaId={empresaAtualId} competencia={mesFiltro} />

            {/* Holerites List */}
            <Card className="border border-border/30 rounded-2xl overflow-hidden shadow-elevated bg-card">
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Spinner size="lg" className="text-primary" />
                    <p className="text-sm text-muted-foreground animate-pulse">Carregando demonstrativos...</p>
                  </div>
                ) : isError ? (
                  <div className="py-10">
                    <EstadoErroConsulta
                      data-testid="holerites-erro"
                      titulo="Não foi possível carregar os holerites"
                      descricao="Os demonstrativos desta competência não chegaram. Isto não significa que o colaborador não tenha holerite gerado."
                      onTentarNovamente={() => void refetch()}
                    />
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                    <div className="w-16 h-16 rounded-3xl bg-muted/30 flex items-center justify-center mb-4">
                      <FileText className="w-8 h-8 text-muted-foreground/50" />
                    </div>
                    <h3 className="font-display font-bold text-lg">Nenhum registro encontrado</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mt-1">
                      Não encontramos holerites para os filtros aplicados nesta competência.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border/10">
                          <TableHead className="font-display font-bold">Colaborador</TableHead>
                          <TableHead className="font-display font-bold text-right">Proventos</TableHead>
                          <TableHead className="font-display font-bold text-right">Descontos</TableHead>
                          <TableHead className="font-display font-bold text-right">Líquido</TableHead>
                          <TableHead className="w-20 text-center font-display font-bold">PDF</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <AnimatePresence>
                          {filtered.map((h, i) => {
                            const colab = h.colaborador;
                            return (
                              <motion.tr
                                key={h.id}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: i * 0.03 }}
                                className="hover:bg-primary/5 transition-colors border-b border-border/5 group"
                              >
                                <TableCell className="py-4">
                                  <div className="flex flex-col">
                                    <span className="font-bold text-slate-800">{colab?.nome_completo || 'N/A'}</span>
                                    <span className="text-overline text-muted-foreground tracking-tighter">
                                      {colab?.cargo || 'CARGO N/D'} • CPF: {colab?.cpf ? pii.cpf(colab.cpf) : '---'}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right text-emerald-600 font-medium tabular-nums">
                                  {formatCurrency(Number(h.total_proventos))}
                                </TableCell>
                                <TableCell className="text-right text-rose-600 font-medium tabular-nums">
                                  {formatCurrency(Number(h.total_descontos))}
                                </TableCell>
                                <TableCell className="text-right font-display font-bold text-primary tabular-nums">
                                  {formatCurrency(Number(h.total_liquido))}
                                </TableCell>
                                <TableCell className="text-center">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    aria-label="Baixar"
                                    className="h-9 w-9 rounded-xl hover:bg-primary hover:text-white transition-all shadow-xs group-hover:scale-110"
                                    onClick={() => handleDownload(h)}
                                    title="Baixar Holerite PDF"
                                  >
                                    <Download className="h-4 h-4" />
                                  </Button>
                                </TableCell>
                              </motion.tr>
                            );
                          })}
                        </AnimatePresence>
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </PageLayout>
    </>
  );
}
