import { useMemo, useState } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { PageLayout } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChartSkeleton, KPICardSkeleton, TableSkeleton } from '@/components/ui/module-skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { tipoLabels } from '@/components/medidas-disciplinares/medidaFormConstants';
import { useAuth } from '@/hooks/useAuth';
import { useEmpresas } from '@/hooks/useEmpresas';
import { useExcelExport } from '@/hooks/useExcelExport';
import {
  CASO_ATENCAO_MIN_MEDIDAS,
  JANELA_PADRAO_MESES,
  janelaPadrao,
  useMedidasAnalytics,
} from '@/hooks/useMedidasAnalytics';
import { cn } from '@/lib/utils';
import { formatDate } from '@/utils/format';
import { safeErrorMessage } from '@/utils/safeError';
import { motion } from 'framer-motion';
import { AlertTriangle, Ban, FileDown, Gavel, RefreshCw, Repeat, ShieldAlert, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const TOOLTIP_STYLE = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '12px',
};

const COLUNAS_EXPORT = [
  'Bloco',
  'Item',
  'Medidas aplicadas',
  'Colaboradores',
  'Reincidentes',
  'Suspensões',
  'Justas causas',
  'Última medida',
  'Caso de atenção',
];

/** Rótulo do tipo de medida — mesmo vocabulário do módulo de medidas. */
function rotuloTipo(tipo: string): string {
  return tipoLabels[tipo] ?? tipo;
}

/** `YYYY-MM` → `mm/aaaa`. */
function rotuloMes(mes: string): string {
  const [ano, mm] = mes.split('-');
  return `${mm}/${ano}`;
}

export default function MedidasAnalyticsPage() {
  const { empresaAtual, empresaAtualId, todasEmpresas } = useEmpresas();
  const { hasRole } = useAuth();
  const { exportarExcel } = useExcelExport();

  /**
   * Nome de colaborador é PII: só RH, gestor e admin veem o ranking nominal —
   * os demais ficam no agregado. Mesmo mecanismo de papel do resto do front
   * (`hasRole` do AuthContext, alimentado pela RPC `get_user_roles`).
   */
  const verNomes = hasRole('admin') || hasRole('rh') || hasRole('gestor');

  const [janela] = useState(() => janelaPadrao());
  const [inicio, setInicio] = useState(janela.inicio);
  const [fim, setFim] = useState(janela.fim);
  const [empresaFiltro, setEmpresaFiltro] = useState<string | null>(null);

  const empresaId = empresaFiltro ?? empresaAtualId;
  const empresas = useMemo(() => todasEmpresas ?? (empresaAtual ? [empresaAtual] : []), [todasEmpresas, empresaAtual]);

  const {
    aplicado,
    registrado,
    erroRegistrado,
    meses,
    periodoInvalido,
    isLoading,
    isFetching,
    isError,
    error,
    recarregar,
  } = useMedidasAnalytics({ empresaId, inicio, fim, verNomes });

  const resumo = aplicado?.resumo;
  const porColaborador = aplicado?.porColaborador ?? [];
  const porSetor = aplicado?.porSetor ?? [];
  const porGestor = aplicado?.porGestor ?? [];
  const casosAtencao = aplicado?.casosAtencao ?? 0;

  /** Eixo de tipos do heatmap: os quatro do módulo + qualquer tipo presente no dado. */
  const tiposHeatmap = useMemo(() => {
    const presentes = new Set((aplicado?.heatmap ?? []).map((c) => c.tipo));
    const base = Object.keys(tipoLabels);
    return [...base, ...Array.from(presentes).filter((t) => !base.includes(t))];
  }, [aplicado]);

  const celulas = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const celula of aplicado?.heatmap ?? []) mapa.set(`${celula.mes}|${celula.tipo}`, celula.total);
    return mapa;
  }, [aplicado]);

  const maiorCelula = useMemo(
    () => (aplicado?.heatmap ?? []).reduce((maior, c) => Math.max(maior, c.total), 0),
    [aplicado]
  );

  const kpis = [
    {
      label: 'Medidas aplicadas',
      value: resumo?.total_medidas ?? 0,
      detalhe:
        registrado != null
          ? `${registrado.resumo.total_medidas} registradas no período (todos os status)`
          : 'Só medidas com status Aplicada',
      icon: ShieldAlert,
      gradient: 'from-destructive to-warning',
      alerta: false,
    },
    {
      label: 'Colaboradores envolvidos',
      value: resumo?.colaboradores_envolvidos ?? 0,
      detalhe: 'Com ao menos uma medida aplicada',
      icon: Users,
      gradient: 'from-primary to-primary-glow',
      alerta: false,
    },
    {
      label: 'Reincidentes',
      value: resumo?.colaboradores_reincidentes ?? 0,
      detalhe: 'Duas ou mais medidas aplicadas na janela',
      icon: Repeat,
      gradient: 'from-warning to-warning/70',
      alerta: (resumo?.colaboradores_reincidentes ?? 0) > 0,
    },
    {
      label: 'Casos de atenção',
      value: casosAtencao,
      detalhe: `${CASO_ATENCAO_MIN_MEDIDAS} ou mais medidas aplicadas na janela`,
      icon: AlertTriangle,
      gradient: 'from-destructive to-destructive/70',
      alerta: casosAtencao > 0,
    },
    {
      label: 'Suspensões',
      value: resumo?.total_suspensoes ?? 0,
      detalhe: 'CLT Art. 474 — teto de 30 dias',
      icon: Ban,
      gradient: 'from-destructive to-destructive/60',
      alerta: false,
    },
    {
      label: 'Justas causas',
      value: resumo?.total_justas_causas ?? 0,
      detalhe: 'CLT Art. 482',
      icon: Gavel,
      gradient: 'from-destructive to-destructive/80',
      alerta: false,
    },
  ];

  /** Exportação do que está na tela: um registro por linha visível, por bloco. */
  const dadosExport = useMemo<Record<string, unknown>[]>(() => {
    const linhas: Record<string, unknown>[] = [];
    const resumo = aplicado?.resumo;
    const casosAtencao = aplicado?.casosAtencao ?? 0;
    if (resumo) {
      linhas.push({
        Bloco: 'Resumo',
        Item: `Período ${formatDate(inicio)} a ${formatDate(fim)}`,
        'Medidas aplicadas': resumo.total_medidas,
        Colaboradores: resumo.colaboradores_envolvidos,
        Reincidentes: resumo.colaboradores_reincidentes,
        Suspensões: resumo.total_suspensoes,
        'Justas causas': resumo.total_justas_causas,
        'Caso de atenção': casosAtencao,
      });
    }
    // Sem permissão de ver nome, o export sai sem o bloco nominal — igual à tela.
    if (verNomes) {
      for (const c of aplicado?.porColaborador ?? []) {
        linhas.push({
          Bloco: 'Colaborador',
          Item: c.nome_completo ?? c.colaborador_id,
          'Medidas aplicadas': c.total,
          Colaboradores: 1,
          Reincidentes: c.reincidente ? 1 : 0,
          Suspensões: c.suspensao,
          'Justas causas': c.justa_causa,
          'Última medida': c.ultima_ocorrencia ? formatDate(c.ultima_ocorrencia) : '',
          'Caso de atenção': c.total >= CASO_ATENCAO_MIN_MEDIDAS ? 'Sim' : 'Não',
        });
      }
    }
    for (const s of aplicado?.porSetor ?? []) {
      linhas.push({
        Bloco: 'Setor',
        Item: s.setor,
        'Medidas aplicadas': s.total,
        Colaboradores: s.colaboradores_envolvidos,
        Reincidentes: s.reincidentes,
        Suspensões: s.suspensoes,
        'Justas causas': s.justas_causas,
      });
    }
    for (const g of aplicado?.porGestor ?? []) {
      linhas.push({
        Bloco: 'Gestor',
        Item: g.gestor_nome,
        'Medidas aplicadas': g.total,
        Colaboradores: g.colaboradores_envolvidos,
        Reincidentes: g.reincidentes,
        Suspensões: g.suspensoes,
        'Justas causas': g.justas_causas,
      });
    }
    for (const c of aplicado?.heatmap ?? []) {
      linhas.push({
        Bloco: 'Heatmap',
        Item: `${rotuloMes(c.mes)} · ${rotuloTipo(c.tipo)}`,
        'Medidas aplicadas': c.total,
      });
    }
    return linhas;
  }, [aplicado, verNomes, inicio, fim]);

  const semDados = !isLoading && !isError && !periodoInvalido && (resumo?.total_medidas ?? 0) === 0;

  return (
    <>
      <PageTitle
        title="Reincidência (Analytics)"
        description="Reincidência de medidas disciplinares por colaborador, setor e gestor"
      />
      <PageLayout
        title="Reincidência (Analytics)"
        description="Medidas disciplinares aplicadas: reincidência por colaborador, setor e gestor"
        icon={<ShieldAlert className="h-5 w-5 text-primary-foreground" />}
        gradient="from-destructive to-warning"
        actions={
          <div className="flex items-end gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              aria-label="Exportar análise"
              disabled={dadosExport.length === 0}
              onClick={() => void exportarExcel(`Reincidencia ${inicio} a ${fim}`, dadosExport, COLUNAS_EXPORT)}
            >
              <FileDown className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              aria-label="Atualizar análise"
              disabled={isFetching}
              onClick={() => recarregar()}
            >
              <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
            </Button>
          </div>
        }
      >
        {/* Filtros */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end mb-4">
          <div className="w-full sm:w-72">
            <Label htmlFor="empresa-analytics" className="text-xs text-muted-foreground">
              Empresa
            </Label>
            <Select value={empresaId ?? ''} onValueChange={(valor) => setEmpresaFiltro(valor)}>
              <SelectTrigger id="empresa-analytics" className="rounded-xl mt-1" aria-label="Empresa">
                <SelectValue placeholder="Selecione a empresa" />
              </SelectTrigger>
              <SelectContent>
                {empresas.map((empresa) => (
                  <SelectItem key={empresa.id} value={empresa.id}>
                    {empresa.nome_fantasia || empresa.razao_social}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="inicio-analytics" className="text-xs text-muted-foreground">
              Início
            </Label>
            <Input
              id="inicio-analytics"
              type="date"
              className="rounded-xl mt-1"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="fim-analytics" className="text-xs text-muted-foreground">
              Fim
            </Label>
            <Input
              id="fim-analytics"
              type="date"
              className="rounded-xl mt-1"
              value={fim}
              onChange={(e) => setFim(e.target.value)}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="rounded-xl"
            onClick={() => {
              setInicio(janela.inicio);
              setFim(janela.fim);
            }}
          >
            Últimos {JANELA_PADRAO_MESES} meses
          </Button>
        </div>

        {/* Critério das regras, escrito na tela */}
        <p className="text-xs text-muted-foreground font-body mb-4" data-testid="criterio-reincidencia">
          Critério: só entram medidas com status <strong>Aplicada</strong> — rascunho, em aprovação, rejeitada e
          arquivada ficam fora. Reincidente é quem tem duas ou mais medidas aplicadas na janela; colaborador com{' '}
          <strong>{CASO_ATENCAO_MIN_MEDIDAS} ou mais</strong> medidas aplicadas na janela é destacado como caso de
          atenção. Janela padrão: últimos {JANELA_PADRAO_MESES} meses.
        </p>

        {periodoInvalido && (
          <EmptyState
            icon={AlertTriangle}
            title="Período inválido"
            description="A data inicial precisa ser anterior ou igual à data final. Ajuste o período para ver a análise."
            className="mb-6"
          />
        )}

        {!periodoInvalido && !empresaId && (
          <EmptyState
            icon={Users}
            title="Selecione uma empresa"
            description="A análise de reincidência é apurada por empresa."
            className="mb-6"
          />
        )}

        {isError && (
          <EmptyState
            icon={AlertTriangle}
            title="Não foi possível carregar a análise"
            description={safeErrorMessage(error, 'Erro ao consultar as medidas disciplinares.')}
            action={{ label: 'Tentar novamente', onClick: () => recarregar() }}
            className="mb-6"
          />
        )}

        {!periodoInvalido && !isError && erroRegistrado && (
          <div
            className="mb-4 flex items-center gap-3 p-3 rounded-xl bg-warning/5 border border-warning/20 text-sm"
            data-testid="aviso-registrado"
          >
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
            <span className="text-foreground font-body">
              O total de medidas registradas (todos os status) não pôde ser consultado: {erroRegistrado}. Os números
              abaixo continuam válidos — são as medidas aplicadas.
            </span>
          </div>
        )}

        {semDados && (
          <EmptyState
            icon={ShieldAlert}
            title="Nenhuma medida aplicada no período"
            description="Assim que uma medida disciplinar for aplicada dentro da janela escolhida, a reincidência aparece aqui."
            className="mb-6"
          />
        )}

        {/* Cartões com os totais */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-6" data-testid="cards-resumo">
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => <KPICardSkeleton key={i} index={i} />)
            : kpis.map((kpi, i) => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                >
                  <Card className="border border-border/30 rounded-2xl overflow-hidden h-full">
                    <div className={cn('h-[2px] bg-gradient-to-r', kpi.gradient)} />
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className={cn('p-1.5 rounded-lg bg-gradient-to-br', kpi.gradient)}>
                          <kpi.icon className="h-3.5 w-3.5 text-primary-foreground" />
                        </div>
                        {kpi.alerta && <AlertTriangle className="h-3.5 w-3.5 text-destructive animate-pulse" />}
                      </div>
                      <p className="text-2xl font-display font-bold tracking-tight">{kpi.value}</p>
                      <p className="text-[11px] text-muted-foreground font-body mt-0.5">{kpi.label}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">{kpi.detalhe}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
        </div>

        {/* Ranking por colaborador */}
        <Card className="border border-border/30 rounded-2xl mb-4">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-heading font-display">Reincidência por colaborador</CardTitle>
            {verNomes && porColaborador.length > 0 && (
              <Badge variant="outline" className="text-[10px]">
                {porColaborador.length} colaboradores
              </Badge>
            )}
          </CardHeader>
          <CardContent>
            {!verNomes ? (
              <p className="text-xs text-muted-foreground font-body py-6 text-center" data-testid="sem-permissao-nomes">
                Seu papel não permite ver nome de colaborador. A análise nominal é restrita a RH, gestor e administrador
                — os agregados por setor, por gestor e o heatmap abaixo continuam disponíveis, e há{' '}
                <strong>{casosAtencao}</strong> {casosAtencao === 1 ? 'caso' : 'casos'} de atenção na janela.
              </p>
            ) : isLoading ? (
              <TableSkeleton rows={5} columns={7} />
            ) : porColaborador.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">Sem medidas aplicadas no período.</p>
            ) : (
              <Table data-testid="ranking-colaboradores">
                <TableHeader>
                  <TableRow>
                    <TableHead>Colaborador</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Gestor</TableHead>
                    <TableHead className="text-right">Aplicadas</TableHead>
                    <TableHead className="text-right">Suspensões</TableHead>
                    <TableHead className="text-right">Graves</TableHead>
                    <TableHead>Última medida</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {porColaborador.map((c) => {
                    const atencao = c.total >= CASO_ATENCAO_MIN_MEDIDAS;
                    return (
                      <TableRow
                        key={c.colaborador_id}
                        className={cn(atencao && 'bg-destructive/5')}
                        data-testid={atencao ? 'linha-caso-atencao' : undefined}
                      >
                        <TableCell className="py-2">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{c.nome_completo ?? c.colaborador_id}</span>
                            {atencao && (
                              <Badge variant="destructive" className="text-[9px]">
                                Caso de atenção
                              </Badge>
                            )}
                            {!atencao && c.reincidente && (
                              <Badge variant="warning" className="text-[9px]">
                                Reincidente
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-2 text-xs text-muted-foreground">{c.setor}</TableCell>
                        <TableCell className="py-2 text-xs text-muted-foreground">
                          {c.gestor_nome ?? 'Sem gestor'}
                        </TableCell>
                        <TableCell className="py-2 text-right font-display font-bold">{c.total}</TableCell>
                        <TableCell className="py-2 text-right">{c.suspensao}</TableCell>
                        <TableCell className="py-2 text-right">{c.graves}</TableCell>
                        <TableCell className="py-2 text-xs">
                          {c.ultima_ocorrencia ? formatDate(c.ultima_ocorrencia) : '—'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Rankings por setor e por gestor */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <Card className="border border-border/30 rounded-2xl">
            <CardHeader>
              <CardTitle className="text-heading font-display">Medidas aplicadas por setor</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <ChartSkeleton height={260} />
              ) : porSetor.length === 0 ? (
                <p className="text-xs text-muted-foreground py-12 text-center">Sem medidas aplicadas no período.</p>
              ) : (
                <div data-testid="ranking-setores">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={porSetor.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="setor" width={120} tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar
                        dataKey="total"
                        name="Aplicadas"
                        fill="hsl(var(--destructive-vivid))"
                        radius={[0, 4, 4, 0]}
                      />
                      <Bar
                        dataKey="reincidentes"
                        name="Reincidentes"
                        fill="hsl(var(--warning))"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border border-border/30 rounded-2xl">
            <CardHeader>
              <CardTitle className="text-heading font-display">Medidas aplicadas por gestor</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <ChartSkeleton height={260} />
              ) : porGestor.length === 0 ? (
                <p className="text-xs text-muted-foreground py-12 text-center">Sem medidas aplicadas no período.</p>
              ) : (
                <div data-testid="ranking-gestores">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={porGestor.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="gestor_nome" width={120} tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="total" name="Aplicadas" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                      <Bar
                        dataKey="reincidentes"
                        name="Reincidentes"
                        fill="hsl(var(--warning))"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Heatmap mensal */}
        <Card className="border border-border/30 rounded-2xl">
          <CardHeader>
            <CardTitle className="text-heading font-display">Heatmap mensal por tipo de medida</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <ChartSkeleton height={200} />
            ) : meses.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">Período sem meses para exibir.</p>
            ) : (
              <div className="overflow-x-auto" data-testid="heatmap-mensal">
                <table className="text-xs border-separate border-spacing-1">
                  <thead>
                    <tr>
                      <th className="text-left font-medium text-muted-foreground px-2">Tipo</th>
                      {meses.map((mes) => (
                        <th key={mes} className="font-medium text-muted-foreground px-1 whitespace-nowrap">
                          {rotuloMes(mes)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tiposHeatmap.map((tipo) => (
                      <tr key={tipo}>
                        <td className="px-2 whitespace-nowrap text-muted-foreground">{rotuloTipo(tipo)}</td>
                        {meses.map((mes) => {
                          const total = celulas.get(`${mes}|${tipo}`) ?? 0;
                          const intensidade = maiorCelula > 0 ? total / maiorCelula : 0;
                          return (
                            <td key={`${mes}|${tipo}`} className="p-0">
                              <div
                                className="h-8 w-12 rounded-md flex items-center justify-center font-display font-semibold"
                                style={{
                                  backgroundColor:
                                    total > 0
                                      ? `hsl(var(--destructive) / ${0.15 + intensidade * 0.65})`
                                      : 'hsl(var(--muted) / 0.4)',
                                }}
                                title={`${rotuloTipo(tipo)} · ${rotuloMes(mes)}: ${total}`}
                              >
                                {total > 0 ? total : ''}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[10px] text-muted-foreground mt-2">
                  Quanto mais escura a célula, mais medidas aplicadas naquele mês e tipo.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </PageLayout>
    </>
  );
}
