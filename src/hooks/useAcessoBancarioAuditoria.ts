/**
 * TRILHA DE ACESSO A DADO BANCÁRIO (LGPD) — leitura de
 * `public.auditoria_acesso_bancario`, hoje com zero linhas e sem nenhum
 * consumidor.
 *
 * CAMINHO: edge `manutencao-observabilidade`. A tabela tem RLS ligada, não tem
 * policy de SELECT e `authenticated` não tem GRANT de SELECT (medido no
 * canônico em 09/12/2026). A única policy é de INSERT, restrita a
 * `service_role` pela 20261003100000 — justamente para que o navegador não
 * possa forjar linha de trilha. Por isso a leitura passa por função com chave
 * de serviço e papel admin conferido no banco.
 *
 * REGRAS DE NEGÓCIO
 *  • SOMENTE LEITURA: este hook não expõe criar, editar nem excluir. A tabela
 *    nem aceitaria — o front não tem INSERT nem UPDATE nela.
 *  • Dado bancário aparece SEMPRE mascarado, para qualquer papel, inclusive
 *    admin (`mascararLinhaAcessoBancario`, máscara incondicional — ao
 *    contrário de `usePiiMask`, que libera o valor para admin/rh).
 *  • Quem olha fica registrado: a edge grava em `public.auditoria` a ação
 *    `CONSULTA_TRILHA_ACESSO_BANCARIO` ANTES de devolver as linhas, e devolve
 *    erro se o registro falhar. Por isso a consulta não é automática: só sai
 *    quando o admin pede (`abrir()`), para não gerar registro de acesso que
 *    ninguém pediu.
 */
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';
import { safeErrorMessage } from '@/utils/safeError';
import { mascararLinhaAcessoBancario, type LinhaAcessoBancarioMascarada } from '@/schemas/manutencaoObservabilidade';

export const CHAVE_ACESSO_BANCARIO = ['manutencao-observabilidade', 'acesso-bancario'] as const;

export function useAcessoBancarioAuditoria() {
  const { isAdmin, isReady } = useAuth();
  // Abertura explícita: abrir a trilha é um acesso auditado, então não pode
  // acontecer só porque a página montou.
  const [aberta, setAberta] = useState(false);

  const trilhaQuery = useQuery({
    enabled: isReady && isAdmin && aberta,
    queryKey: CHAVE_ACESSO_BANCARIO,
    queryFn: async () => {
      const { linhas } = await edgeFunctionsService.listarAcessoBancario();
      return linhas;
    },
    staleTime: 60_000,
  });

  const linhas = useMemo<LinhaAcessoBancarioMascarada[]>(
    () => (trilhaQuery.data ?? []).map(mascararLinhaAcessoBancario),
    [trilhaQuery.data]
  );

  const abrir = useCallback(() => setAberta(true), []);

  return {
    /** `false` até o admin pedir: antes disso nada foi lido nem registrado. */
    aberta,
    abrir,
    podeAbrir: isAdmin,
    linhas,
    isLoading: aberta && isReady && isAdmin ? trilhaQuery.isPending : false,
    isError: trilhaQuery.isError,
    erro: trilhaQuery.error
      ? safeErrorMessage(trilhaQuery.error, 'Não foi possível ler a trilha de acesso a dado bancário.')
      : null,
    /**
     * `true` só quando a leitura TERMINOU sem erro e não veio nada. Erro de
     * carregamento nunca pode ser lido como "nenhum acesso registrado".
     */
    vazia: aberta && trilhaQuery.isSuccess && linhas.length === 0,
    refetch: () => void trilhaQuery.refetch(),
  };
}
