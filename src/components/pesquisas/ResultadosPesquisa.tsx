import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Spinner } from '@/components/ui/spinner';
import { pesquisaService } from '@/services';
import { useAuth } from '@/hooks/useAuth';

interface ResultadosPesquisaProps {
  pesquisaId?: string;
  /** Pesquisa anônima não tem `colaborador_id`: o painel conta respostas, não pessoas. */
  anonima: boolean;
}

interface Resumo {
  id: string;
  texto: string;
  tipo: string;
  total: number;
  /** Média 0–10 das perguntas de escala. */
  media: number | null;
  /** Percentual de "Sim" das perguntas sim/não. */
  percentualSim: number | null;
  textos: string[];
}

/**
 * Resultado real por pergunta, lido de `pesquisas_respostas`.
 *
 * Antes deste painel `listarRespostas` não tinha nenhum chamador e a adesão
 * mostrada vinha de `total_respostas`/`total_convidados`, campos que só o mock
 * preenche — numa pesquisa de verdade o acompanhamento não mostrava número
 * nenhum.
 */
export function ResultadosPesquisa({ pesquisaId, anonima }: ResultadosPesquisaProps) {
  const { hasRole } = useAuth();
  const doRh = hasRole('admin') || hasRole('rh');
  const { data: perguntas = [], isLoading: carregandoPerguntas } = useQuery({
    queryKey: ['pesquisa-perguntas-resultado', pesquisaId],
    enabled: !!pesquisaId && doRh,
    queryFn: () => pesquisaService.listarPerguntas(pesquisaId!),
  });

  const { data: respostas = [], isLoading: carregandoRespostas } = useQuery({
    queryKey: ['pesquisa-respostas', pesquisaId],
    enabled: !!pesquisaId && doRh,
    queryFn: () => pesquisaService.listarRespostas(pesquisaId!),
  });

  const resumos = useMemo<Resumo[]>(
    () =>
      perguntas.map((p) => {
        const doItem = respostas.filter((r) => r.pergunta_id === p.id);
        const numeros = doItem
          .map((r) => r.valor_numerico)
          .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        const textos = doItem
          .map((r) => (r.valor_texto ?? '').trim())
          .filter((t) => t !== '')
          .slice(0, 5);
        return {
          id: p.id,
          texto: p.texto,
          tipo: p.tipo ?? 'escala',
          total: doItem.length,
          media:
            p.tipo !== 'sim_nao' && p.tipo !== 'texto_livre' && numeros.length
              ? Math.round((numeros.reduce((a, b) => a + b, 0) / numeros.length) * 10) / 10
              : null,
          percentualSim:
            p.tipo === 'sim_nao' && numeros.length
              ? Math.round((numeros.filter((v) => v === 1).length / numeros.length) * 100)
              : null,
          textos,
        };
      }),
    [perguntas, respostas]
  );

  const respondentes = useMemo(
    () => new Set(respostas.map((r) => r.colaborador_id).filter((c): c is string => !!c)).size,
    [respostas]
  );

  if (!doRh) {
    return <p className="text-[11px] leading-snug text-muted-foreground">As respostas são lidas só pelo RH.</p>;
  }

  if (carregandoPerguntas || carregandoRespostas) {
    return (
      <div className="flex justify-center py-4">
        <Spinner />
      </div>
    );
  }

  if (!perguntas.length) {
    return (
      <p className="text-[11px] leading-snug text-muted-foreground">Esta pesquisa não tem perguntas cadastradas.</p>
    );
  }

  return (
    <div className="space-y-2.5" data-testid="resultados-por-pergunta">
      <p className="text-[11px] font-medium text-foreground">
        {respostas.length} resposta(s) registrada(s)
        {!anonima && respondentes > 0 ? ` · ${respondentes} colaborador(es)` : ''}
      </p>

      {resumos.map((r) => (
        <div key={r.id} className="rounded-[10px] border border-border px-2.5 py-2">
          <p className="text-[11px] font-medium leading-snug text-foreground">{r.texto}</p>
          {r.total === 0 ? (
            <p className="text-[10px] text-muted-foreground">Sem resposta.</p>
          ) : r.media !== null ? (
            <p className="text-[10px] text-muted-foreground">
              Média <span className="font-semibold tabular-nums text-foreground">{r.media.toFixed(1)}</span> de 10 ·{' '}
              {r.total} resposta(s)
            </p>
          ) : r.percentualSim !== null ? (
            <p className="text-[10px] text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{r.percentualSim}%</span> responderam Sim ·{' '}
              {r.total} resposta(s)
            </p>
          ) : (
            <div className="space-y-0.5">
              <p className="text-[10px] text-muted-foreground">{r.total} resposta(s) de texto</p>
              {r.textos.map((t, i) => (
                <p key={i} className="text-[10px] italic leading-snug text-muted-foreground">
                  “{t}”
                </p>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
