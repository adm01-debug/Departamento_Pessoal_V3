/**
 * PERMISSÕES DE HOMOLOGAÇÃO DO NINE BOX — leitura de
 * `public.ninebox_permissoes_homologacao` (1 linha no canônico, nenhum
 * consumidor).
 *
 * A tabela libera temporariamente a prévia do Nine Box para um usuário
 * (`habilitado` + `expira_em`). Tem RLS ligada, ZERO policies e nenhum GRANT
 * para `authenticated`: pelo navegador ela é invisível, mesmo para admin. Por
 * isso a leitura é pela edge `manutencao-observabilidade`, com papel admin
 * conferido no banco.
 *
 * SOMENTE LEITURA: conceder ou revogar homologação não passa por aqui. Sem
 * policy nenhuma, a escrita só existe pelo caminho de serviço — e dar à
 * interface um botão que grava liberação de acesso exige antes a policy e a
 * trilha correspondentes, em migration.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useNow } from '@/hooks/useNow';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { safeErrorMessage } from '@/utils/safeError';
import { estadoNinebox, type LinhaNineboxComEstado } from '@/schemas/manutencaoObservabilidade';

export const CHAVE_NINEBOX_HOMOLOGACAO = ['manutencao-observabilidade', 'ninebox-homologacao'] as const;

export function useNineboxHomologacao() {
  const { isAdmin, isReady } = useAuth();
  const agoraMs = useNow();

  const permissoesQuery = useQuery({
    enabled: isReady && isAdmin,
    queryKey: CHAVE_NINEBOX_HOMOLOGACAO,
    queryFn: async () => {
      const { linhas } = await edgeFunctionsService.listarNineboxHomologacao();
      return linhas;
    },
    staleTime: 5 * 60 * 1000,
  });

  // `useNow` é o padrão do repo para "agora" estável no render: sem ele, uma
  // permissão vencida só mudaria de estado no próximo refetch.
  const agora = useMemo(() => new Date(agoraMs), [agoraMs]);

  const permissoes = useMemo<LinhaNineboxComEstado[]>(
    () => (permissoesQuery.data ?? []).map((linha) => estadoNinebox(linha, agora)),
    [permissoesQuery.data, agora]
  );

  return {
    permissoes,
    vigentes: permissoes.filter((p) => p.vigente).length,
    vencidas: permissoes.filter((p) => p.vencida).length,
    isLoading: isReady && isAdmin ? permissoesQuery.isPending : false,
    isError: permissoesQuery.isError,
    erro: permissoesQuery.error
      ? safeErrorMessage(permissoesQuery.error, 'Não foi possível ler as permissões de homologação.')
      : null,
    refetch: () => void permissoesQuery.refetch(),
  };
}
