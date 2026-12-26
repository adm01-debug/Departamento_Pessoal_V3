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
        actions={
          <DistribuirHoleritesButton
            competencia={mesFiltro}
            motivoDesabilitado={
              isError ? 'Os holerites não carregaram. Tente novamente antes de distribuir.' : undefined
            }
          />
        }
      >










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
                <label className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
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
                <label className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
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











        </div>
      </PageLayout>
    </>
  );
}
