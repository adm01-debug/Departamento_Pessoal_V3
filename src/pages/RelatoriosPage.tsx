import { PageTitle } from '@/components/PageTitle';
import { useState, useId } from 'react';
import { PageLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Users, DollarSign, Calendar, TrendingUp, Cake, BarChart3, FileText, Loader2, Mail, Send } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useAbaNaUrl } from '@/hooks/useAbaNaUrl';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { useExcelExport } from '@/hooks/useExcelExport';
import { usePDFExport } from '@/hooks/usePDFExport';
import { RelatoriosAnalyticsTab } from '@/components/relatorios/RelatoriosAnalyticsTab';
import { RelatoriosExportTab, type ReportDef } from '@/components/relatorios/RelatoriosExportTab';
import { usePiiMask } from '@/hooks/usePiiMask';
import { registrarAcessoPII } from '@/services/piiAccessLogService';
import { RelatoriosAgendadosTab } from '@/components/relatorios/RelatoriosAgendadosTab';
import { currentCompetenciaLocal, formatDateLocalISO } from '@/utils/dateLocal';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';
import { auditoriaService } from '@/services/auditoriaService';
import { toCsv } from '@/utils/csv';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const relatorios: ReportDef[] = [
  {
    id: 'colaboradores',
    title: 'Resumo Colaboradores',
    description: 'Colaboradores ativos com dados completos',
    icon: Users,
    gradient: 'from-info to-info/70',
    emailEnabled: true,
  },
  {
    id: 'folha',
    title: 'Folha de Pagamento',
    description: 'Relatório detalhado da folha',
    icon: DollarSign,
    gradient: 'from-success to-success/70',
    emailEnabled: true,
  },
  {
    id: 'ferias',
    title: 'Férias',
    description: 'Colaboradores com férias próximas ou vencidas',
    icon: Calendar,
    gradient: 'from-warning to-warning/70',
    emailEnabled: true,
  },
  {
    id: 'aniversariantes',
    title: 'Aniversariantes',
    description: 'Aniversariantes do mês',
    icon: Cake,
    gradient: 'from-destructive to-destructive/70',
    emailEnabled: false,
  },
  {
    id: 'turnover',
    title: 'Turnover',
    description: 'Análise de rotatividade',
    icon: TrendingUp,
    gradient: 'from-primary to-primary/70',
    emailEnabled: false,
  },
  {
    id: 'encargos',
    title: 'Encargos Sociais',
    description: 'Resumo INSS, FGTS, IRRF',
    icon: FileText,
    gradient: 'from-info to-primary',
    emailEnabled: false,
  },
  {
    id: 'folha_analitica',
    title: 'Folha Analítica',
    description: 'Colaboradores x rubricas, com bases de INSS/FGTS/IRRF',
    icon: BarChart3,
    gradient: 'from-success to-primary',
    emailEnabled: false,
  },
];

const EMAIL_REPORT_TYPE = {
  colaboradores: 'lista_colaboradores',
  folha: 'folha_resumo',
  ferias: 'ferias_proximas',
} as const;

/**
 * Leitura paginada do PostgREST — sem `.range()` a consulta para no teto de
 * 1000 linhas sem erro e o relatório sai faltando linhas (etapa 247/TR-20).
 * `consultar` já deve trazer `order` com desempate único (`id`).
 */
function lerPaginado<T>(consultar: (inicio: number, fim: number) => unknown, rotulo: string): Promise<T[]> {
  return lerTodasAsPaginas<T>((inicio, fim) => consultar(inicio, fim) as PromiseLike<RespostaPagina<T>>, rotulo);
}

async function fetchReportData(id: string, empresaId?: string) {
  if (!empresaId) throw new Error('Selecione uma empresa');

  switch (id) {
    case 'colaboradores': {
      const data = await lerPaginado<{
        nome_completo: string | null;
        cpf_proj: string | null;
        cargo: string | null;
        departamento: string | null;
        status: string | null;
        data_admissao: string | null;
        salario_proj: number | string | null;
      }>(
        (inicio, fim) =>
          supabase
            .from('v_colaboradores_pii_projetada')
            .select('nome_completo, cpf_proj, cargo, departamento, status, data_admissao, salario_proj')
            .eq('empresa_id', empresaId)
            .eq('status', 'ativo')
            .order('nome_completo')
            .order('id')
            .range(inicio, fim),
        'colaboradores ativos'
      );
      return {
        title: 'Colaboradores Ativos',
        rows: data,
        columns: ['nome_completo', 'cpf_proj', 'cargo', 'departamento', 'salario_proj', 'data_admissao'],
      };
    }
    case 'folha': {
      // folha-paga-0237: a sintética precisa de encargos patronais e número de
      // colaboradores, além dos totais. Ambos já são colunas calculadas pelo
      // motor de folha (calcular-folha) em folhas_pagamento — não é cálculo
      // novo, só expor o que já existe no cabeçalho da folha.
      const comp = currentCompetenciaLocal();
      const { data, error } = await supabase
        .from('folhas_pagamento')
        .select('*')
        .eq('empresa_id', empresaId)
        .eq('competencia', comp);
      if (error) throw error;
      return {
        title: `Folha Sintética - ${comp}`,
        rows: data || [],
        columns: [
          'competencia',
          'tipo',
          'total_colaboradores',
          'total_proventos',
          'total_descontos',
          'total_liquido',
          'total_fgts',
          'total_inss_patronal',
          'status',
        ],
      };
    }
    case 'folha_analitica': {
      // folha-paga-0236: colaborador x rubrica já existe pronto em
      // folha_itens.detalhes.detalheEventos (gravado pelo motor de folha,
      // calcular-folha/index.ts) — uma linha por rubrica (código, descrição,
      // tipo, valor) por colaborador. Não é agregação nova, só achatar o que
      // já está persistido.
      const comp = currentCompetenciaLocal();
      const { data: folhaAtual, error: folhaErr } = await supabase
        .from('folhas_pagamento')
        .select('id')
        .eq('empresa_id', empresaId)
        .eq('competencia', comp)
        .maybeSingle();
      if (folhaErr) throw folhaErr;
      if (!folhaAtual) return { title: `Folha Analítica - ${comp}`, rows: [], columns: [] };

      const itens = await lerPaginado<{
        colaborador: { nome_completo: string } | { nome_completo: string }[] | null;
        inss_mes: number | null;
        irrf_mes: number | null;
        fgts_mes: number | null;
        detalhes: { detalheEventos?: Array<{ codigo: string; descricao: string; tipo: string; valor: number }> } | null;
      }>(
        (inicio, fim) =>
          supabase
            .from('folha_itens')
            .select('colaborador:colaboradores(nome_completo), inss_mes, irrf_mes, fgts_mes, detalhes')
            .eq('folha_id', folhaAtual.id)
            .order('id')
            .range(inicio, fim),
        'folha_itens (analítica)'
      );

      const linhas = itens.flatMap((item) => {
        const colab = Array.isArray(item.colaborador) ? item.colaborador[0] : item.colaborador;
        const eventos = item.detalhes?.detalheEventos ?? [];
        if (!eventos.length) return [];
        return eventos.map((ev) => ({
          colaborador: colab?.nome_completo ?? 'N/A',
          rubrica_codigo: ev.codigo,
          rubrica_descricao: ev.descricao,
          tipo: ev.tipo,
          valor: ev.valor,
          base_inss_mes: item.inss_mes ?? 0,
          base_irrf_mes: item.irrf_mes ?? 0,
          base_fgts_mes: item.fgts_mes ?? 0,
        }));
      });

      return {
        title: `Folha Analítica - ${comp}`,
        rows: linhas,
        columns: [
          'colaborador',
          'rubrica_codigo',
          'rubrica_descricao',
          'tipo',
          'valor',
          'base_inss_mes',
          'base_irrf_mes',
          'base_fgts_mes',
        ],
      };
    }
    case 'ferias': {
      const em30Dias = new Date();
      em30Dias.setDate(em30Dias.getDate() + 30);
      const { data, error } = await supabase
        .from('ferias')
        .select('*, colaborador:colaboradores(nome_completo, departamento)')
        .eq('empresa_id', empresaId)
        .gte('data_inicio', new Date().toISOString())
        .lte('data_inicio', em30Dias.toISOString());
      if (error) throw error;
      return {
        title: 'Férias Próximas (30 dias)',
        rows: (data || []).map((f) => ({
          colaborador: f.colaborador?.nome_completo,
          departamento: f.colaborador?.departamento,
          inicio: f.data_inicio,
          fim: f.data_fim,
          status: f.status,
        })),
        columns: ['colaborador', 'departamento', 'inicio', 'fim', 'status'],
      };
    }
    case 'aniversariantes': {
      const mes = new Date().getMonth() + 1;
      const data = await lerPaginado<{
        nome_completo: string | null;
        data_nascimento: string | null;
        departamento: string | null;
        cargo: string | null;
      }>(
        (inicio, fim) =>
          supabase
            .from('v_colaboradores_pii_projetada')
            .select('nome_completo, data_nascimento, departamento, cargo')
            .eq('empresa_id', empresaId)
            .eq('status', 'ativo')
            .order('id')
            .range(inicio, fim),
        'aniversariantes'
      );
      const rows = data.filter((c) => {
        if (!c.data_nascimento) return false;
        return new Date(c.data_nascimento).getUTCMonth() + 1 === mes;
      });
      return {
        title: `Aniversariantes do Mês`,
        rows,
        columns: ['nome_completo', 'data_nascimento', 'departamento', 'cargo'],
      };
    }
    case 'turnover': {
      // Multi-tenant: agrega no client filtrando por empresa_id (view vw_kpi_turnover é global)
      const inicio = new Date();
      inicio.setFullYear(inicio.getFullYear() - 1);
      const inicioISO = formatDateLocalISO(inicio);

      const [ativosRes] = await Promise.all([
        supabase
          .from('v_colaboradores_pii_projetada')
          .select('id', { count: 'exact', head: true })
          .eq('empresa_id', empresaId)
          .eq('status', 'ativo'),
      ]);
      if (ativosRes.error) throw ativosRes.error;

      // Os dois lados abaixo contam mês a mês: sem paginação o mês perdido
      // aparece como taxa de turnover errada (etapa 247/TR-20).
      const [desligados, admitidos] = await Promise.all([
        lerPaginado<{ data_desligamento: string | null }>(
          (inicio, fim) =>
            supabase
              .from('desligamentos')
              .select('data_desligamento')
              .eq('empresa_id', empresaId)
              .gte('data_desligamento', inicioISO)
              .order('id')
              .range(inicio, fim),
          'desligamentos do período'
        ),
        lerPaginado<{ data_admissao: string | null }>(
          (inicio, fim) =>
            supabase
              .from('v_colaboradores_pii_projetada')
              .select('data_admissao')
              .eq('empresa_id', empresaId)
              .gte('data_admissao', inicioISO)
              .order('id')
              .range(inicio, fim),
          'admissões do período'
        ),
      ]);
      const ativos = ativosRes.count ?? 0;
      const byMes = new Map<string, { admissoes: number; desligamentos: number }>();
      desligados.forEach((d) => {
        const m = String(d.data_desligamento).slice(0, 7);
        const cur = byMes.get(m) || { admissoes: 0, desligamentos: 0 };
        cur.desligamentos += 1;
        byMes.set(m, cur);
      });
      admitidos.forEach((a) => {
        const m = String(a.data_admissao).slice(0, 7);
        const cur = byMes.get(m) || { admissoes: 0, desligamentos: 0 };
        cur.admissoes += 1;
        byMes.set(m, cur);
      });

      const rows = Array.from(byMes.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([competencia, v]) => ({
          competencia,
          admissoes: v.admissoes,
          desligamentos: v.desligamentos,
          taxa_turnover: ativos > 0 ? Number((((v.admissoes + v.desligamentos) / 2 / ativos) * 100).toFixed(2)) : 0,
        }));

      return {
        title: 'Análise de Turnover',
        rows,
        columns: ['competencia', 'taxa_turnover', 'admissoes', 'desligamentos'],
      };
    }
    case 'encargos': {
      const comp = currentCompetenciaLocal();
      const { data, error } = await supabase
        .from('folhas_pagamento')
        .select('competencia, total_fgts, total_inss_patronal, total_liquido')
        .eq('empresa_id', empresaId)
        .eq('competencia', comp);
      if (error) throw error;
      return {
        title: `Resumo de Encargos - ${comp}`,
        rows: data || [],
        columns: ['competencia', 'total_fgts', 'total_inss_patronal', 'total_liquido'],
      };
    }
    default:
      return { title: 'Relatório', rows: [], columns: [] };
  }
}

function exportCSV(title: string, rows: Record<string, unknown>[], columns: string[]) {
  if (!rows.length) {
    toast.info('Sem dados');
    return;
  }
  const blob = new Blob([toCsv(rows, columns, { delimiter: ';' })], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/\s/g, '_')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success('CSV exportado!');
}

export default function RelatoriosPage() {
  const [aba, setAba] = useAbaNaUrl('analytics', ['analytics', 'exportar', 'agendados']);
  const uid = useId().replace(/:/g, ''); // QA 253 (UI-22)
  const { empresaAtual } = useEmpresas();
  const [generating, setGenerating] = useState<string | null>(null);
  const { exportarExcel } = useExcelExport();
  const { exportarPDF } = usePDFExport();
  const pii = usePiiMask();
  const [exportFormat, setExportFormat] = useState('csv');
  const [emailDialog, setEmailDialog] = useState<string | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const {
    data: analytics,
    isError: erroAnalytics,
    refetch: refazerAnalytics,
  } = useQuery({
    queryKey: ['relatorios_analytics', empresaAtual?.id],
    enabled: !!empresaAtual?.id,
    queryFn: async () => {
      // Paginado (etapa 247/TR-20): as três listas alimentam os gráficos
      // inteiros; cortadas no teto de 1000 produziam contagem errada calada.
      const [cols, deslig, admissoes] = await Promise.all([
        lerPaginado<{
          departamento: string | null;
          status: string | null;
          data_admissao: string | null;
          salario_proj: number | string | null;
        }>(
          (inicio, fim) =>
            supabase
              .from('v_colaboradores_pii_projetada')
              .select('departamento, status, data_admissao, salario_proj')
              .eq('empresa_id', empresaAtual!.id)
              .order('id')
              .range(inicio, fim),
          'colaboradores para analytics'
        ),
        lerPaginado<{ data_desligamento: string | null; motivo: string | null }>(
          (inicio, fim) =>
            supabase
              .from('desligamentos')
              .select('data_desligamento, motivo')
              .eq('empresa_id', empresaAtual!.id)
              .order('id')
              .range(inicio, fim),
          'desligamentos para analytics'
        ),
        lerPaginado<{ data_prevista: string | null; departamento: string | null }>(
          (inicio, fim) =>
            supabase
              .from('admissoes')
              .select('data_prevista, departamento')
              .eq('empresa_id', empresaAtual!.id)
              .order('id')
              .range(inicio, fim),
          'admissões para analytics'
        ),
      ]);
      const deptMap = new Map<string, number>();
      (cols || [])
        .filter((c) => c.status === 'ativo')
        .forEach((c) => {
          const d = c.departamento || 'Sem Depto';
          deptMap.set(d, (deptMap.get(d) || 0) + 1);
        });
      const porDepartamento = Array.from(deptMap.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);
      const faixas: Record<string, number> = { 'Até 2k': 0, '2k-4k': 0, '4k-6k': 0, '6k-10k': 0, '10k+': 0 };
      (cols || [])
        .filter((c) => c.status === 'ativo' && c.salario_proj)
        .forEach((c) => {
          const s = Number(c.salario_proj);
          if (s <= 2000) faixas['Até 2k']++;
          else if (s <= 4000) faixas['2k-4k']++;
          else if (s <= 6000) faixas['4k-6k']++;
          else if (s <= 10000) faixas['6k-10k']++;
          else faixas['10k+']++;
        });
      const salarioDistribuicao = Object.entries(faixas).map(([name, value]) => ({ name, value }));
      const months: Record<string, { admissoes: number; desligamentos: number }> = {};
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`] = { admissoes: 0, desligamentos: 0 };
      }
      (admissoes || []).forEach((a) => {
        const m = a.data_prevista?.slice(0, 7);
        if (m && months[m]) months[m].admissoes++;
      });
      (deslig || []).forEach((d) => {
        const m = d.data_desligamento?.slice(0, 7);
        if (m && months[m]) months[m].desligamentos++;
      });
      const tendencia = Object.entries(months).map(([mes, v]) => ({ mes: mes.slice(5), ...v }));
      const custoTotal = (cols || [])
        .filter((c) => c.status === 'ativo')
        .reduce((acc, c) => acc + Number(c.salario_proj || 0), 0);
      return {
        porDepartamento,
        salarioDistribuicao,
        tendencia,
        custoTotal,
        totalAtivos: (cols || []).filter((c) => c.status === 'ativo').length,
        totalDeslig: (deslig || []).length,
      };
    },
  });

  const handleExport = async (id: string) => {
    if (!empresaAtual?.id) {
      toast.error('Selecione uma empresa');
      return;
    }
    setGenerating(id);
    try {
      const r = await fetchReportData(id, empresaAtual.id);
      // Export carrega dados pessoais: trilha LGPD + mesma visão mascarada da tela.
      void registrarAcessoPII('relatorios', 'export', {
        empresaId: empresaAtual.id,
        registroCount: r.rows.length,
      });
      const rows = r.rows.map((row) => pii.deep(row) as Record<string, unknown>);
      if (exportFormat === 'excel') {
        exportarExcel(r.title, rows, r.columns);
      } else if (exportFormat === 'pdf') {
        exportarPDF(r.title, rows, r.columns);
      } else {
        exportCSV(r.title, rows, r.columns);
      }

      await auditoriaService.registrarEvento({
        tabela: 'relatorios',
        acao: 'EXPORT',
        registro_id: id,
        dados_novos: {
          formato: exportFormat,
          titulo: r.title,
          registros: r.rows.length,
        },
        empresa_id: empresaAtual.id,
      });
    } catch (e: unknown) {
      toast.error(safeErrorMessage(e, 'Erro ao gerar relatório.'));
    } finally {
      setGenerating(null);
    }
  };

  const handleSendEmail = async () => {
    if (!emailDialog || !emailTo || !empresaAtual?.id) return;
    const tipoRelatorio = EMAIL_REPORT_TYPE[emailDialog as keyof typeof EMAIL_REPORT_TYPE];
    if (!tipoRelatorio) {
      toast.error('Este relatório ainda não possui entrega por e-mail configurada.');
      return;
    }
    setSendingEmail(true);
    try {
      const resposta = await edgeFunctionsService.enviarRelatorioEmail({
        tipoRelatorio,
        formato: 'csv',
        emailDestinatario: emailTo.trim(),
        empresaId: empresaAtual.id,
        competencia: tipoRelatorio === 'folha_resumo' ? currentCompetenciaLocal() : undefined,
      });
      if (!resposta || typeof resposta !== 'object' || !('success' in resposta) || resposta.success !== true) {
        throw new Error('O provedor não confirmou o envio do relatório.');
      }
      toast.success('O provedor confirmou o envio do relatório.');
      setEmailDialog(null);
      setEmailTo('');
    } catch (e: unknown) {
      toast.error(safeErrorMessage(e, 'Erro ao gerar relatório.'));
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <>
      <PageTitle title="Relatórios" description="Relatórios gerenciais" />
      <PageLayout
        title="Relatórios Analíticos"
        description="Dashboards, tendências e exportações"
        icon={<BarChart3 className="h-5 w-5 text-primary-foreground" />}
        gradient="from-info to-primary"
      >
        <Tabs value={aba} onValueChange={setAba}>
          <div className="flex flex-col items-start gap-3 mb-6 sm:flex-row sm:items-center sm:justify-between">
            <TabsList>
              <TabsTrigger value="analytics" className="font-body">
                📊 Analytics
              </TabsTrigger>
              <TabsTrigger value="exportar" className="font-body">
                📥 Exportar
              </TabsTrigger>
              <TabsTrigger value="agendados" className="font-body">
                ⏰ Agendamentos
              </TabsTrigger>
            </TabsList>
            <Select value={exportFormat} onValueChange={setExportFormat}>
              <SelectTrigger className="w-[130px] rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">📄 CSV</SelectItem>
                <SelectItem value="excel">📊 Excel</SelectItem>
                <SelectItem value="pdf">📋 PDF</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <TabsContent value="analytics">
            {erroAnalytics ? (
              <EstadoErroConsulta
                titulo="Não foi possível carregar os analytics"
                onTentarNovamente={() => void refazerAnalytics()}
              />
            ) : (
              <RelatoriosAnalyticsTab analytics={analytics} />
            )}
          </TabsContent>
          <TabsContent value="exportar">
            <RelatoriosExportTab
              relatorios={relatorios}
              exportFormat={exportFormat}
              generating={generating}
              onExport={handleExport}
              onEmailOpen={setEmailDialog}
            />
          </TabsContent>
          <TabsContent value="agendados">
            <RelatoriosAgendadosTab empresaId={empresaAtual?.id || ''} />
          </TabsContent>
        </Tabs>
        <Dialog
          open={!!emailDialog}
          onOpenChange={(o) => {
            if (!o) setEmailDialog(null);
          }}
        >

          <DialogContent className="max-w-md">

            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" /> Enviar Relatório por Email
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="font-body" htmlFor={`destinat-rio-label-${uid}`}>
                  Destinatário
                </Label>
                <Input
                  type="email"
                  placeholder="email@empresa.com"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="rounded-xl"
                  id={`destinat-rio-label-${uid}`}
                />
              </div>
              <p className="text-sm text-muted-foreground font-body">
                Relatório:{' '}
                <span className="font-semibold text-foreground">
                  {relatorios.find((r) => r.id === emailDialog)?.title}
                </span>
              </p>
              <Button
                onClick={handleSendEmail}
                disabled={sendingEmail || !emailTo.trim()}
                className="w-full rounded-xl font-body"
              >
                {sendingEmail ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                {sendingEmail ? 'Enviando...' : 'Enviar por Email'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </PageLayout>
    </>
  );
}
