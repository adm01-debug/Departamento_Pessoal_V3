/**
 * TRILHA UNIFICADA DE AUDITORIA — leitura de `public.v_audit_events_unified`,
 * a view que junta as oito tabelas de auditoria do banco (`audit_log`,
 * `audit_logs`, `auditoria`, `auditoria_logs`, `ferias_audit_log`,
 * `premiacoes_auditoria`, `ponto_auditoria`, `folha_auditoria`) e que até aqui
 * estava declarada em `types.ts` sem nenhum consumidor.
 *
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║ SOMENTE LEITURA — regra de negócio, não detalhe de implementação         ║
 * ║                                                                          ║
 * ║ Este módulo exporta UMA consulta e os filtros. Não existe, e não pode    ║
 * ║ passar a existir, `insert`, `update`, `delete` ou `rpc` de escrita aqui: ║
 * ║ trilha de auditoria que a interface consegue alterar não serve de prova. ║
 * ║ No banco a barreira é a mesma — a view é `security_invoker = true` sobre ║
 * ║ oito tabelas e `authenticated` só tem SELECT                            ║
 * ║ (20260912141000:741). O teste                                            ║
 * ║ `useTrilhaAuditoriaUnificada.test.ts` falha se algum caminho de escrita  ║
 * ║ aparecer.                                                                ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 *
 * CLIENTE: o do bridge (`@/integrations/supabase/client`). A view entra na
 * `TABLE_ALLOWLIST` do bridge só para leitura, e o recorte por empresa
 * continua valendo: `security_invoker` aplica a RLS de cada tabela de origem
 * ao usuário logado (em `auditoria`, por exemplo, a policy
 * `tenant_auditoria_select` limita às empresas dele). Não usa `client.base`:
 * o gate E-077 proíbe PostgREST cru fora da allowlist.
 */
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { safeErrorMessage } from '@/utils/safeError';
import {
  intervaloParaRpc,
  janelaPadrao,
  validarJanela,
  type JanelaAuditoria,
} from '@/components/admin/janelaAuditoria';
import {
  FILTRO_TODOS,
  atoresDaTrilha,
  filtrarTrilha,
  tiposDeEvento,
  type LinhaTrilhaUnificada,
} from '@/schemas/manutencaoObservabilidade';

export const CHAVE_TRILHA_UNIFICADA = 'trilha-auditoria-unificada';

/** Teto por período. Acima disso a tela pede um período menor em vez de mentir. */
export const LIMITE_TRILHA_UNIFICADA = 200;

/** Linha com chave estável: a view não tem coluna de id própria. */
export interface LinhaTrilhaComChave extends LinhaTrilhaUnificada {
  chave: string;
}

export function useTrilhaAuditoriaUnificada() {
  const { isReady } = useAuth();
  const [janela, setJanela] = useState<JanelaAuditoria>(() => janelaPadrao());
  const [ator, setAtor] = useState<string>(FILTRO_TODOS);
  const [tipoEvento, setTipoEvento] = useState<string>(FILTRO_TODOS);

  const problemaJanela = validarJanela(janela);
  const intervalo = problemaJanela ? null : intervaloParaRpc(janela);

  const trilhaQuery = useQuery({
    enabled: isReady && !!intervalo,
    queryKey: [CHAVE_TRILHA_UNIFICADA, janela.de, janela.ate],
    queryFn: async (): Promise<LinhaTrilhaUnificada[]> => {
      if (!intervalo) throw new Error('Período inválido.');
      const { data, error } = await supabase
        .from('v_audit_events_unified')
        .select('source_table, entidade, entidade_id, acao, user_id, created_at')
        .gte('created_at', intervalo._from)
        .lte('created_at', intervalo._to)
        .order('created_at', { ascending: false })
        .limit(LIMITE_TRILHA_UNIFICADA);
      if (error) throw error;
      return (data ?? []) as LinhaTrilhaUnificada[];
    },
    staleTime: 30_000,
  });

  const linhas = useMemo(() => trilhaQuery.data ?? [], [trilhaQuery.data]);

  const filtradas = useMemo<LinhaTrilhaComChave[]>(
    () =>
      filtrarTrilha(linhas, { ator, tipoEvento }).map((linha, indice) => ({
        ...linha,
        chave: `${linha.source_table ?? '?'}:${linha.entidade_id ?? '?'}:${linha.created_at ?? '?'}:${indice}`,
      })),
    [linhas, ator, tipoEvento]
  );

  const limparFiltros = useCallback(() => {
    setAtor(FILTRO_TODOS);
    setTipoEvento(FILTRO_TODOS);
    setJanela(janelaPadrao());
  }, []);

  return {
    janela,
    setJanela,
    ator,
    setAtor,
    tipoEvento,
    setTipoEvento,
    limparFiltros,
    problemaJanela,
    /** Linhas do período já filtradas por ator e tipo de evento. */
    linhas: filtradas,
    /** Total lido no período, antes do filtro de ator/tipo. */
    totalNoPeriodo: linhas.length,
    /** `true` quando o período encostou no teto: há eventos mais antigos não lidos. */
    noTeto: linhas.length >= LIMITE_TRILHA_UNIFICADA,
    atores: useMemo(() => atoresDaTrilha(linhas), [linhas]),
    tiposEvento: useMemo(() => tiposDeEvento(linhas), [linhas]),
    isLoading: isReady && !!intervalo ? trilhaQuery.isPending : false,
    isError: trilhaQuery.isError,
    erro: trilhaQuery.error
      ? safeErrorMessage(trilhaQuery.error, 'Não foi possível carregar a trilha de auditoria.')
      : null,
    refetch: () => void trilhaQuery.refetch(),
  };
}
