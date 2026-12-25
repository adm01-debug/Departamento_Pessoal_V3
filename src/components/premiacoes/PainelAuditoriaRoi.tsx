/**
 * ============================================================================
 * HUB DE PREMIAÇÕES — PAINEL GERENCIAL DE AUDITORIA & ROI v1.2.
 *
 * Implementação PRESERVADA, realocada: este painel nasceu dentro da aba
 * Pagamentos (como uma `<Card>` solta no fim do `TabsContent`) e agora mora na
 * aba AUDITORIA, que é o lugar dele — junto da trilha de auditoria. Nada foi
 * reescrito: mesmos três filtros (período/campanha/status), mesmos botões de
 * exportação (CSV/PDF, via `onExportar` → `premiacoesService.exportarRelatorio`),
 * mesma tabela consolidada sobre os pagamentos reais (colaborador, campanha,
 * valor aprovado, folha real, status/conciliação e o atalho de histórico).
 *
 * POR QUE UM COMPONENTE (e não o JSX solto na página): o painel era o único
 * bloco de ~110 linhas preso a um `TabsContent`. Extrair mantém a implementação
 * ÚNICA (sem duplicar marcadores em duas abas) e permite que a aba Pagamentos
 * fique exclusivamente com a nova arquitetura aprovada.
 *
 * OS FILTROS SÃO CONTROLADOS PELA PÁGINA: o mesmo estado alimenta a exportação
 * (`handleExport`) também usada pela tabela de Campanhas — comportamento
 * idêntico ao de antes, sem estado novo.
 * ============================================================================
 */
import { Download, FileText, Filter, History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/utils/format';
import type { PagamentoHub } from './premiacoesComum';

interface PainelAuditoriaRoiProps {
  pagamentos: PagamentoHub[];
  periodoFiltro: string;
  campanhaFiltro: string;
  statusFiltro: string;
  onPeriodoFiltroChange: (valor: string) => void;
  onCampanhaFiltroChange: (valor: string) => void;
  onStatusFiltroChange: (valor: string) => void;
  /** Exportação real (CSV/PDF) — o mesmo `handleExport` do módulo. */
  onExportar: (formato: 'csv' | 'pdf') => void;
  /** Períodos REAIS disponíveis (`data_pagamento`, 'AAAA-MM') — sem isto o
   *  seletor listaria meses inventados e exportaria outro período. */
  periodos: { valor: string; label: string }[];
  /** Campanhas REAIS carregadas (id -> nome) — o domínio de premiações não
   *  tem dimensão de unidade, então o recorte gerencial é por campanha. */
  campanhas: { valor: string; label: string }[];
  /** Status reais presentes nos pagamentos (premiacoes_pagamentos.status). */
  statusOpcoes: string[];
  /** Ação da coluna "Auditoria" — abre o histórico REAL daquele pagamento
   *  (`PagamentosDialogs.detalhes`). Não é para criar um segundo histórico. */
  onVerHistorico: (pagamento: PagamentoHub) => void;
}

export function PainelAuditoriaRoi({
  pagamentos,
  periodoFiltro,
  campanhaFiltro,
  statusFiltro,
  onPeriodoFiltroChange,
  onCampanhaFiltroChange,
  onStatusFiltroChange,
  onExportar,
  periodos,
  campanhas,
  statusOpcoes,
  onVerHistorico,
}: PainelAuditoriaRoiProps) {
  return (
    <Card className="rounded-2xl overflow-hidden shadow-xs">
      <CardHeader className="bg-muted/30 border-b border-border p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Painel Gerencial de Auditoria & ROI v1.2
            </CardTitle>
            <CardDescription className="text-[10px] uppercase tracking-widest mt-1">
              Dados consolidados com snapshot de metas e conciliação
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <div className="flex items-center gap-2 bg-background border border-border rounded-xl px-3 py-1.5">
              <Filter className="h-3 w-3 text-muted-foreground" />
              <select
                aria-label="Filtrar por período"
                className="bg-transparent text-[10px] font-medium outline-hidden border-none"
                value={periodoFiltro}
                onChange={(e) => onPeriodoFiltroChange(e.target.value)}
              >
                <option value="">Todos os Períodos</option>
                {periodos.map((p) => (
                  <option key={p.valor} value={p.valor}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 bg-background border border-border rounded-xl px-3 py-1.5">
              <select
                aria-label="Filtrar por campanha"
                className="bg-transparent text-[10px] font-medium outline-hidden border-none"
                value={campanhaFiltro}
                onChange={(e) => onCampanhaFiltroChange(e.target.value)}
              >
                <option value="">Todas as Campanhas</option>
                {campanhas.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 bg-background border border-border rounded-xl px-3 py-1.5">
              <select
                aria-label="Filtrar por status"
                className="bg-transparent text-[10px] font-medium outline-hidden border-none"
                value={statusFiltro}
                onChange={(e) => onStatusFiltroChange(e.target.value)}
              >
                <option value="">Todos os Status</option>
                {statusOpcoes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="text-[10px] font-medium uppercase rounded-xl"
              onClick={() => onExportar('csv')}
            >
              <Download className="mr-1 h-3 w-3" /> CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-[10px] font-medium uppercase rounded-xl"
              onClick={() => onExportar('pdf')}
            >
              <FileText className="mr-1 h-3 w-3" /> PDF
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/10 border-b border-border">
                <th className="text-left p-4 font-medium text-[10px] uppercase text-muted-foreground tracking-widest">
                  Colaborador
                </th>
                <th className="text-left p-4 font-medium text-[10px] uppercase text-muted-foreground tracking-widest">
                  Campanha
                </th>
                <th className="text-left p-4 font-medium text-[10px] uppercase text-muted-foreground tracking-widest">
                  Valor Aprovado
                </th>
                <th className="text-left p-4 font-medium text-[10px] uppercase text-muted-foreground tracking-widest">
                  Folha Real
                </th>
                <th className="text-left p-4 font-medium text-[10px] uppercase text-muted-foreground tracking-widest">
                  Status / Justificativa
                </th>
                <th className="text-right p-4 font-medium text-[10px] uppercase text-muted-foreground tracking-widest">
                  Auditoria
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pagamentos.map((p) => (
                <tr key={p.id} className="hover:bg-accent/5 transition-colors group">
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-xs">{p.colaborador?.nome_completo}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <Badge variant="outline" className="text-[9px] font-medium border-border">
                      {p.campanha?.nome}
                    </Badge>
                  </td>
                  <td className="text-numeric p-4 font-medium text-xs">
                    {formatCurrency(Number(p.valor_aprovado || p.valor_calculado || 0))}
                  </td>
                  <td className="text-numeric p-4 font-medium text-xs text-muted-foreground">
                    {p.valor_folha_real ? formatCurrency(Number(p.valor_folha_real)) : '—'}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1">
                      <Badge
                        className={`text-[9px] font-medium uppercase px-2 py-0.5 rounded-full w-fit ${
                          p.status_conciliacao === 'conciliado'
                            ? 'bg-success/10 text-success'
                            : p.status_conciliacao === 'divergente'
                              ? 'bg-amber-500/10 text-amber-500'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {p.status_conciliacao || 'pendente'}
                      </Badge>
                      {p.justificativa_divergencia && (
                        <span
                          className="text-[9px] text-muted-foreground italic truncate max-w-[150px]"
                          title={p.justificativa_divergencia}
                        >
                          "{p.justificativa_divergencia}"
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Histórico de ${p.colaborador?.nome_completo ?? 'pagamento'}`}
                      onClick={() => onVerHistorico(p)}
<<<<<<< HEAD
                      className="w-7 opacity-0 group-hover:opacity-100 transition-opacity"
=======
                      className=" w-7 opacity-0 group-hover:opacity-100 transition-opacity"
>>>>>>> origin/copilot/fix-design-e075-botoes-261226-2000
                    >
                      <History className="h-3 w-3" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
