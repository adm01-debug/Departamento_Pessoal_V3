/**
 * @fileoverview Conta do ranking de assiduidade do card de gamificação do
 * ponto. Separado do componente para poder ser testado sem banco e para não
 * misturar export de função pura com arquivo de componente (fast refresh).
 *
 * A pontualidade usa a MESMA razão do `PontoStreakCard` —
 * `pontual / (pontual + atrasado)` — para que o número individual e o do
 * ranking nunca divergirem.
 */
import type { ColaboradorEquipe, RegistroPontoResumo } from '@/hooks/usePontoDashboard';

/** Uma linha do ranking, já ordenada por posição. */
export interface LinhaRanking {
  colaboradorId: string;
  nome: string;
  /** % de dias pontuais sobre os dias com batida (0–100). */
  score: number;
  /** Maior sequência de dias pontuais consecutivos no período. */
  streak: number;
  pontual: number;
  atrasado: number;
  ausente: number;
  posicao: number;
}

/**
 * Agrega os registros por colaborador e devolve o ranking ordenado.
 *
 * Fica fora do componente para poder ser testado sem banco. Colaborador sem
 * nenhuma linha no período não entra: ausência de registro é falta de dado,
 * não nota zero, e encheria o fim da lista de gente que talvez nem tenha
 * vínculo no mês.
 */
export function calcularRankingAssiduidade(
  colaboradores: ColaboradorEquipe[],
  registros: RegistroPontoResumo[]
): LinhaRanking[] {
  const porColaborador = new Map<string, RegistroPontoResumo[]>();
  registros.forEach((registro) => {
    const lista = porColaborador.get(registro.colaborador_id);
    if (lista) lista.push(registro);
    else porColaborador.set(registro.colaborador_id, [registro]);
  });

  const linhas = colaboradores.flatMap((colaborador) => {
    const doColaborador = porColaborador.get(colaborador.id);
    if (!doColaborador || doColaborador.length === 0) return [];

    let pontual = 0;
    let atrasado = 0;
    let ausente = 0;
    let melhorSequencia = 0;
    let sequenciaAtual = 0;

    [...doColaborador]
      .sort((a, b) => a.data.localeCompare(b.data))
      .forEach((registro) => {
        if (!registro.entrada_1) {
          ausente++;
          sequenciaAtual = 0;
        } else if ((registro.atraso_minutos ?? 0) > 0) {
          atrasado++;
          sequenciaAtual = 0;
        } else {
          pontual++;
          sequenciaAtual++;
          if (sequenciaAtual > melhorSequencia) melhorSequencia = sequenciaAtual;
        }
      });

    const diasComBatida = pontual + atrasado;
    return [
      {
        colaboradorId: colaborador.id,
        nome: colaborador.nome_completo,
        score: diasComBatida > 0 ? (pontual / diasComBatida) * 100 : 0,
        streak: melhorSequencia,
        pontual,
        atrasado,
        ausente,
        posicao: 0,
      },
    ];
  });

  return linhas
    .sort((a, b) => b.score - a.score || b.streak - a.streak || a.nome.localeCompare(b.nome))
    .map((linha, indice) => ({ ...linha, posicao: indice + 1 }));
}
