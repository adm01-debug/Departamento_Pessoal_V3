import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Landmark, FileText, ExternalLink, Loader2, CloudSync } from 'lucide-react';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { formatCurrency } from '@/utils/format';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import type { FgtsDigitalLinha } from '@/components/obrigacoes/FgtsDigitalTable';

/**
 * Painel de conciliação do FGTS Digital acima da tabela de guias GFD.
 *
 * Recebe os dados já carregados por `ObrigacoesFiscaisPage` (mesma query da
 * tabela) e resume a competência selecionada: status/vencimento da guia GFD,
 * total registrado no FGTS Digital e total apurado em `guias_fgts` na folha.
 * A diferença entre os dois totais é a conciliação — não havia nenhum lugar
 * no app que comparasse os dois lados.
 */

const STATUS_LABEL: Record<string, string> = {
  pendente: 'Pendente',
  calculada: 'Calculada',
  gerada: 'Calculada (não transmitida)',
  transmitida: 'Transmitida',
  paga: 'Paga',
  vencida: 'Vencida',
  cancelada: 'Cancelada',
};

interface FGTSDigitalDashboardProps {
  /** Empresa atual; a edge `gerar-guias` exige o escopo. */
  empresaId: string;
  /** Competência selecionada na página, no formato `MM/AAAA`. */
  competencia: string;
  /** Guias GFD da empresa (todas as competências, já ordenadas por competência desc). */
  guias: FgtsDigitalLinha[];
  /** Total de FGTS apurado em `guias_fgts` para a competência selecionada. */
  totalApurado: number;
  /** Chamado após o recálculo das guias, para invalidar as queries da página. */
  onSync?: () => void;
}

function competenciaIso(competencia: string): string {
  const [mes, ano] = competencia.split('/');
  return mes && ano ? `${ano}-${mes}` : '';
}

function formatarData(iso: string | null): string {
  if (!iso) return '—';
  // Data pura (vencimento) vem como `AAAA-MM-DD`: `new Date` deslocaria um dia
  // em fuso negativo, então o split evita o erro de um dia.
  const puro = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (puro) return `${puro[3]}/${puro[2]}/${puro[1]}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
}

export function FGTSDigitalDashboard({
  empresaId,
  competencia,
  guias,
  totalApurado,
  onSync,
}: FGTSDigitalDashboardProps) {
  const [loading, setLoading] = useState(false);
  const iso = competenciaIso(competencia);

  const guiasCompetencia = useMemo(() => guias.filter((g) => g.competencia === iso), [guias, iso]);
  const guiaAtual = guiasCompetencia[0] ?? null;
  const totalDigital = useMemo(
    () => guiasCompetencia.reduce((acc, g) => acc + Number(g.valor_total || 0), 0),
    [guiasCompetencia]
  );

  // Conciliação só faz sentido com os dois lados preenchidos.
  const conciliacao = useMemo(() => {
    if (totalDigital <= 0 || totalApurado <= 0) return null;
    const diferenca = totalApurado - totalDigital;
    return { diferenca, conciliado: Math.abs(diferenca) < 0.01 };
  }, [totalDigital, totalApurado]);

  const syncFGTS = async () => {
    setLoading(true);
    try {
      await edgeFunctionsService.gerarGuias({ empresaId, competencia: iso, tipo: 'fgts_digital' });
      toast.success(`Guias FGTS recalculadas para ${competencia}.`);
      onSync?.();
    } catch (err) {
      toast.error(safeErrorMessage(err, 'Falha ao recalcular as guias FGTS.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border shadow-elevated rounded-2xl overflow-hidden">
      <div className="h-[2px] bg-gradient-to-r from-success to-primary" />
      <CardHeader className="flex flex-row items-center justify-between py-4 gap-3 flex-wrap">
        <CardTitle className="text-heading font-display flex items-center gap-2">
          <Landmark className="h-5 w-5 text-success" />
          FGTS Digital
          <Badge variant="outline" className="text-badge ml-2 border-primary/20 text-primary">
            Competência {competencia}
          </Badge>
        </CardTitle>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="text-xs gap-1.5 h-8 rounded-xl"
            onClick={() => void syncFGTS()}
            disabled={loading || !empresaId}
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CloudSync className="h-3.5 w-3.5" />}
            Recalcular
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-xs gap-1.5 h-8 rounded-xl"
            onClick={() => window.open('https://fgtsdigital.sistema.gov.br/', '_blank', 'noopener')}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Portal
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-3 rounded-xl bg-muted/20 border border-border">
            <p className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider">Status Guia GFD</p>
          <div className="p-3 rounded-xl bg-muted/20 border border-border/30">
            <p className="text-overline text-muted-foreground font-medium r">Status Guia GFD</p>
            <p className="font-semibold text-sm mt-1">
              {guiaAtual ? (STATUS_LABEL[guiaAtual.status ?? ''] ?? guiaAtual.status ?? 'Pendente') : 'Não registrada'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-muted/20 border border-border">
            <p className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider">Vencimento</p>
          <div className="p-3 rounded-xl bg-muted/20 border border-border">
            <p className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider">
              Registrado no FGTS Digital
            </p>
          <div className="p-3 rounded-xl bg-muted/20 border border-border/30">
            <p className="text-overline text-muted-foreground font-medium r">Vencimento</p>
            <p className="font-semibold text-sm mt-1">{formatarData(guiaAtual?.vencimento ?? null)}</p>
          </div>
          <div className="p-3 rounded-xl bg-muted/20 border border-border/30">
            <p className="text-overline text-muted-foreground font-medium r">Registrado no FGTS Digital</p>
            <p className="font-semibold text-sm mt-1">{formatarData(guiaAtual?.vencimento ?? null)}</p>
          </div>
            <p className="font-semibold text-sm mt-1 text-primary">
              {totalDigital > 0 ? formatCurrency(totalDigital) : '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-muted/10 border border-border gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <CloudSync className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-medium">Conciliação com a folha</p>
                <p className="text-caption text-muted-foreground">
                  {conciliacao
                    ? conciliacao.conciliado
                      ? `Guias FGTS apuradas e FGTS Digital batem em ${competencia}.`
                      : `Diferença de ${formatCurrency(Math.abs(conciliacao.diferenca))} entre a folha (${formatCurrency(totalApurado)}) e o FGTS Digital (${formatCurrency(totalDigital)}).`
                    : 'Sem os dois lados para comparar nesta competência.'}
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className={
                conciliacao
                  ? conciliacao.conciliado
                    ? 'bg-success/10 text-success border-success/20 text-caption'
                    : 'bg-warning/10 text-warning border-warning/20 text-caption'
                  : 'bg-muted text-muted-foreground text-caption'
              }
            >
              {conciliacao ? (conciliacao.conciliado ? 'Conciliado' : 'Divergente') : 'Aguardando guias'}
            </Badge>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-xl bg-muted/10 border border-border gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <FileText className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-medium">
                  {guiaAtual ? `Guia GFD - Competência ${guiaAtual.competencia}` : 'Nenhuma guia GFD nesta competência'}
                </p>
                <p className="text-caption text-muted-foreground">
                  {guiaAtual
                    ? `Registrada em ${formatarData(guiaAtual.gfd_data_geracao)} · Identificador interno ${guiaAtual.gfd_protocolo ? guiaAtual.gfd_protocolo.slice(0, 12) : '—'}`
                    : 'Use "Registrar guia GFD" para lançar a guia desta competência.'}
                </p>
              </div>
            </div>
            {guiaAtual && (
              <Badge
                variant="outline"
                className={
                  guiaAtual.status === 'paga'
                    ? 'bg-success/10 text-success border-success/20 text-caption'
                    : 'bg-info/10 text-info border-info/20 text-caption'
                }
              >
                {STATUS_LABEL[guiaAtual.status ?? ''] ?? guiaAtual.status ?? 'Pendente'}
              </Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
