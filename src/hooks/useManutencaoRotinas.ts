/**
 * ROTINAS DE MANUTENÇÃO — estado e execução sob demanda.
 *
 * As duas rotinas (`purgar_ferias_reconciliacao_logs_antigos` e
 * `cleanup_ciencia_rate_limits`) só têm EXECUTE para `service_role`, então a
 * execução passa pela edge `manutencao-observabilidade`, que confere papel
 * admin no banco antes de rodar. Ver `src/schemas/manutencaoObservabilidade.ts`
 * para a medição da ACL.
 *
 * REGRAS DE NEGÓCIO IMPLEMENTADAS AQUI
 *  1. executar exige papel admin — barrado no cliente (`ERRO_EXECUTAR_EXIGE_ADMIN`)
 *     e de novo na edge, que é quem decide de verdade;
 *  2. nada executa sozinho: a mutation só roda quando a tela chama, e a tela só
 *     chama depois da confirmação. Não há `refetchInterval` que dispare rotina,
 *     nem execução no sucesso de leitura;
 *  3. o resultado guarda quantas linhas foram afetadas, para a tela mostrar o
 *     número depois — `devolve_contagem: false` (função `void`) nunca vira "0".
 */
import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { edgeFunctionsService, type EstadoRotinaManutencao } from '@/services/edgeFunctionsService';
import { safeErrorMessage } from '@/utils/safeError';
import {
  ERRO_EXECUTAR_EXIGE_ADMIN,
  ROTINAS_MANUTENCAO,
  descreverResultado,
  rotinaPorId,
  type DefinicaoRotina,
  type IdRotinaManutencao,
} from '@/schemas/manutencaoObservabilidade';

export const CHAVE_ESTADO_MANUTENCAO = ['manutencao-observabilidade', 'estado'] as const;

/** Definição da rotina somada ao que o servidor sabe sobre ela. */
export interface RotinaComEstado {
  definicao: DefinicaoRotina;
  estado: EstadoRotinaManutencao | null;
}

/** Resultado da última execução feita nesta sessão, para a tela exibir. */
export interface ResultadoExecucao {
  rotina: IdRotinaManutencao;
  /** `null` quando a rotina é `void` — a tela não deve escrever "0 linhas". */
  linhasAfetadas: number | null;
  mensagem: string;
  executadoEm: string;
}

export function useManutencaoRotinas() {
  const { isAdmin, isReady } = useAuth();
  const queryClient = useQueryClient();
  const [ultimoResultado, setUltimoResultado] = useState<ResultadoExecucao | null>(null);

  const estadoQuery = useQuery({
    // Sem papel admin a edge responde 403: não consultamos para não encher a
    // tela de erro em quem nunca poderia ver este painel.
    enabled: isReady && isAdmin,
    queryKey: CHAVE_ESTADO_MANUTENCAO,
    queryFn: () => edgeFunctionsService.estadoManutencao(),
    staleTime: 60_000,
  });

  const executar = useMutation({
    mutationFn: async (id: IdRotinaManutencao): Promise<ResultadoExecucao> => {
      if (!isAdmin) throw new Error(ERRO_EXECUTAR_EXIGE_ADMIN);
      const definicao = rotinaPorId(id);
      if (!definicao) throw new Error('Rotina de manutenção desconhecida.');

      const resposta = await edgeFunctionsService.executarRotinaManutencao({ rotina: id });
      const linhasAfetadas = resposta.devolve_contagem ? (resposta.linhas_afetadas ?? 0) : null;
      return {
        rotina: id,
        linhasAfetadas,
        mensagem: descreverResultado(definicao, linhasAfetadas),
        executadoEm: resposta.executado_em,
      };
    },
    onSuccess: (resultado) => {
      setUltimoResultado(resultado);
      toast.success(resultado.mensagem);
      void queryClient.invalidateQueries({ queryKey: CHAVE_ESTADO_MANUTENCAO });
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Não foi possível executar a rotina.')),
  });

  const rotinas = useMemo<RotinaComEstado[]>(
    () =>
      ROTINAS_MANUTENCAO.map((definicao) => ({
        definicao,
        estado: estadoQuery.data?.rotinas.find((r) => r.id === definicao.id) ?? null,
      })),
    [estadoQuery.data]
  );

  const executarRotina = useCallback(
    (id: IdRotinaManutencao) => executar.mutateAsync(id).then(() => undefined),
    [executar]
  );

  return {
    rotinas,
    /** `null` quando a contagem falhou no servidor — não confundir com zero. */
    acessoBancarioTotal: estadoQuery.data?.acesso_bancario_total ?? null,
    nineboxTotal: estadoQuery.data?.ninebox_total ?? null,
    isLoading: isReady && isAdmin ? estadoQuery.isPending : false,
    isError: estadoQuery.isError,
    erro: estadoQuery.error ? safeErrorMessage(estadoQuery.error, 'Não foi possível ler o estado das rotinas.') : null,
    refetch: () => void estadoQuery.refetch(),
    podeExecutar: isAdmin,
    motivoBloqueio: isAdmin ? null : ERRO_EXECUTAR_EXIGE_ADMIN,
    executarRotina,
    /** `id` da rotina em execução — a tela trava só o botão dela. */
    rotinaEmExecucao: executar.isPending ? executar.variables : undefined,
    isExecutando: executar.isPending,
    ultimoResultado,
  };
}
