import { useRef, useState } from 'react';
import { Briefcase, ChevronDown } from 'lucide-react';
import { formatarPercentual, type DesempenhoVaga, type DetalheVaga } from './analyticsComum';
import { AnalyticsPainel, ChipContagem } from './AnalyticsPainel';
import { DesempenhoVagasDialog } from './DesempenhoVagasDialog';
import { BOTAO_VER_TODOS_PRIMARIO, GRADIENTE_VAGA, TRILHA_BARRA_VAGA } from './analyticsVisual';
import { PreenchimentoBarraAnalytics } from './barraProgressoAnalytics';
import { useEntradaCardConcluida } from '@/hooks/useEntradaCardConcluida';
import { useMovimentoReduzido } from '@/lib/motionMode';
import { cn } from '@/lib/utils';

/**
 * DESEMPENHO POR VAGA — candidatos e conversão, do maior volume para o menor.
 *
 * A barra representa a CONVERSÃO da vaga (contratados ÷ candidaturas), a mesma
 * leitura do percentual à direita; o volume aparece em “N cand.”. O ponto de
 * status diferencia vaga aberta, fechada e SEM status (coluna nula) — nenhuma
 * delas é escondida e nenhuma é apresentada como aberta sem ser.
 */
function tokenDaConversao(conversao: number): string {
  if (conversao >= 50) return 'success';
  if (conversao >= 20) return 'info';
  if (conversao > 0) return 'warning';
  return 'muted-foreground';
}

/** Quantas vagas aparecem no resumo do card; o resto fica na janela "Ver todas". */
const VAGAS_VISIVEIS = 4;

export function AnalyticsVagas({
  vagas,
  detalhes = [],
  index,
}: {
  vagas: DesempenhoVaga[];
  /** Mesma base do card, enriquecida para a janela "Ver todas" (`construirDetalheVagas`). */
  detalhes?: DetalheVaga[];
  index: number;
}) {
  const [janelaAberta, setJanelaAberta] = useState(false);
  // A barra só começa a crescer quando a entrada do card terminou (régua global).
  const { entradaConcluida } = useEntradaCardConcluida(index);
  const reduzirMovimento = useMovimentoReduzido();
  const botaoVerTodas = useRef<HTMLButtonElement>(null);
  // O resumo fica curto; a base completa (todas as vagas) vive na janela. Sem
  // `detalhes` a lista inteira continua no card, para nada ficar escondido.
  const visiveis = detalhes.length > 0 ? vagas.slice(0, VAGAS_VISIVEIS) : vagas;
  const totalCandidaturas = vagas.reduce((soma, vaga) => soma + vaga.candidatos, 0);
  // Mesmo critério do KPI "Vagas abertas": só `status === 'aberta'` conta.
  const abertas = vagas.filter((vaga) => vaga.status === 'aberta').length;
  const semStatus = vagas.filter((vaga) => vaga.status === null).length;

  return (
    <>
      <AnalyticsPainel
        icon={Briefcase}
        title="Desempenho por vaga"
        subtitle="Candidatos e conversão em cada processo"
        tom="success"
        index={index}
        action={
          detalhes.length > 0 ? (
            <button
              ref={botaoVerTodas}
              type="button"
              aria-haspopup="dialog"
              aria-label={`Ver todas (${vagas.length})`}
              onClick={() => setJanelaAberta(true)}
              className={cn(BOTAO_VER_TODOS_PRIMARIO, 'shrink-0')}
            >
              Ver todas
              <ChevronDown className="h-3 w-3" aria-hidden />
            </button>
          ) : (
            <ChipContagem>
              {vagas.length} {vagas.length === 1 ? 'vaga' : 'vagas'}
            </ChipContagem>
          )
        }
      >
        {vagas.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/40 bg-background/30 px-4 py-7 text-center">
            <Briefcase className="h-5 w-5 text-muted-foreground/40" aria-hidden />
            <p className="text-[12px] font-medium text-foreground/80">Nenhuma vaga cadastrada</p>
            <p className="max-w-[210px] text-[10.5px] leading-snug text-muted-foreground">
              Publique uma vaga para acompanhar o desempenho por processo.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5" aria-label="Desempenho por vaga">
            {visiveis.map((vaga, indice) => {
              const token = tokenDaConversao(vaga.conversao);
              const aberta = vaga.status === 'aberta';
              const indefinida = vaga.status === null;
              return (
                <li key={vaga.id} className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden
                      className={cn(
                        'h-1.5 w-1.5 shrink-0 rounded-full',
                        aberta
                          ? 'bg-success'
                          : indefinida
                            ? 'border border-muted-foreground/50 bg-transparent'
                            : 'bg-muted-foreground/40'
                      )}
                      title={aberta ? 'Vaga aberta' : indefinida ? 'Vaga sem status' : 'Vaga fechada'}
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px] text-foreground/85" title={vaga.titulo}>
                      {vaga.titulo}
                    </span>
                    <span className="w-9 shrink-0 text-right text-[10.5px] font-semibold tabular-nums text-foreground">
                      {formatarPercentual(vaga.conversao, 0)}
                    </span>
                  </div>
                  <div className="ml-3.5 mt-1 flex items-center gap-2">
                    <span aria-hidden className={`flex-1 ${TRILHA_BARRA_VAGA}`} data-trilho-vaga>
                      {/* Cresce com a cascata da referência ("Amplitude de Liderança"). */}
                      <PreenchimentoBarraAnalytics
                        percentual={vaga.conversao > 0 ? Math.max(3, Math.min(100, vaga.conversao)) : 0}
                        indice={indice}
                        gradiente={GRADIENTE_VAGA}
                        animar={entradaConcluida}
                        reduzirMovimento={reduzirMovimento}
                        className="rounded-full"
                      />
                    </span>
                    <span className="shrink-0 text-[9.5px] tabular-nums text-muted-foreground">
                      {vaga.candidatos} cand.
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {vagas.length > 0 && (
          <p className="mt-auto pt-2.5 text-[10px] leading-snug text-muted-foreground">
            <span className="font-semibold text-foreground">{totalCandidaturas}</span> candidaturas em{' '}
            <span className="font-semibold text-foreground">{vagas.length}</span> vagas ·{' '}
            <span className="font-semibold text-foreground">{abertas}</span> abertas
            {semStatus > 0 && (
              <>
                {' · '}
                <span className="font-semibold text-foreground">{semStatus}</span> sem status
              </>
            )}
            .
          </p>
        )}
      </AnalyticsPainel>

      <DesempenhoVagasDialog
        open={janelaAberta}
        detalhes={detalhes}
        onClose={() => setJanelaAberta(false)}
        onCloseAutoFocus={(evento) => {
          evento.preventDefault();
          botaoVerTodas.current?.focus();
        }}
      />
    </>
  );
}
