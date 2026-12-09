/**
 * PAINEL DO GATEWAY MCP — leitura de `public.dp_mcp_config` (39 linhas de
 * configuração do gateway), sempre pela view `public.dp_mcp_config_safe`.
 *
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║ VALOR DE CHAVE SENSÍVEL NÃO TRAFEGA — três barreiras, todas no servidor  ║
 * ║                                                                          ║
 * ║ 1. A tabela base não é legível pelo navegador: RLS só tem policy de      ║
 * ║    service_role e a 20261209230000 revoga anon/authenticated. O front    ║
 * ║    lê EXCLUSIVAMENTE a view.                                             ║
 * ║ 2. A view anula `config_val` nas chaves sensíveis                        ║
 * ║    (`dp_mcp_config_chave_sensivel`), e calcula no banco o que a tela     ║
 * ║    pode mostrar: definido/não definido e tamanho em caracteres.          ║
 * ║ 3. A consulta das chaves sensíveis NÃO PEDE a coluna de valor            ║
 * ║    (`SELECT_SENSIVEL` não contém `config_val`), e a consulta que pede o  ║
 * ║    valor exclui essas chaves no PRÓPRIO filtro, por padrão de nome       ║
 * ║    (`.not('config_key','ilike',...)`) — não é filtro de cliente: a linha ║
 * ║    com chave sensível nunca volta nessa consulta.                        ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 *
 * Nunca registre `config_val` em log: o valor das chaves comuns é configuração
 * (versão de schema, SLA, padrões de tipo), mas log de configuração de gateway
 * não tem dono nem prazo.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { safeErrorMessage } from '@/utils/safeError';
import {
  PADROES_CHAVE_SENSIVEL,
  agruparConfigMcp,
  chaveSensivel,
  estadoConexaoGateway,
  type ConexaoGateway,
  type GrupoConfigMcp,
  type ItemConfigMcp,
} from '@/schemas/gatewayMcp';

export const CHAVE_CONFIG_MCP = ['dp-mcp-config'] as const;

/**
 * Colunas das chaves SENSÍVEIS. A ausência de `config_val` aqui é a regra de
 * segurança escrita em código: é esta string que vai para o PostgREST.
 */
export const SELECT_SENSIVEL = 'config_key,description,updated_at,sensivel,valor_definido,tamanho_valor';

/** Colunas das chaves comuns — só aqui o valor entra no select. */
export const SELECT_COMUM = `${SELECT_SENSIVEL},config_val`;

interface LinhaSensivel {
  config_key: string | null;
  description: string | null;
  updated_at: string | null;
  sensivel: boolean | null;
  valor_definido: boolean | null;
  tamanho_valor: number | null;
}

interface LinhaComum extends LinhaSensivel {
  config_val: string | null;
}

function paraItem(linha: LinhaSensivel, valor: string | null): ItemConfigMcp {
  const chave = linha.config_key ?? '';
  // A classificação do cliente é a MESMA do banco e vale como segunda trava:
  // se a view algum dia devolvesse valor numa chave sensível, ele morre aqui.
  const sensivel = (linha.sensivel ?? true) || chaveSensivel(chave);
  return {
    config_key: chave,
    description: linha.description,
    updated_at: linha.updated_at ?? '',
    sensivel,
    valor_definido: linha.valor_definido ?? false,
    tamanho_valor: linha.tamanho_valor,
    config_val: sensivel ? null : valor,
  };
}

export function useMcpConfig() {
  const { isReady } = useAuth();

  const configQuery = useQuery({
    enabled: isReady,
    queryKey: CHAVE_CONFIG_MCP,
    queryFn: async (): Promise<ItemConfigMcp[]> => {
      // Consulta 1: chaves sensíveis, SEM a coluna de valor no select.
      const sensiveis = await supabase
        .from('dp_mcp_config_safe')
        .select(SELECT_SENSIVEL)
        .eq('sensivel', true)
        .order('config_key', { ascending: true });
      if (sensiveis.error) throw sensiveis.error;

      // Consulta 2: chaves comuns, com valor. Além do `sensivel = false` da
      // view, cada padrão de nome entra como exclusão no próprio filtro — duas
      // regras independentes têm de falhar para um segredo voltar daqui.
      let comuns = supabase
        .from('dp_mcp_config_safe')
        .select(SELECT_COMUM)
        .eq('sensivel', false)
        .order('config_key', { ascending: true });
      for (const padrao of PADROES_CHAVE_SENSIVEL) {
        comuns = comuns.not('config_key', 'ilike', `%${padrao}%`);
      }
      const resultadoComuns = await comuns;
      if (resultadoComuns.error) throw resultadoComuns.error;

      const itensSensiveis = (sensiveis.data ?? []).map((linha: LinhaSensivel) => paraItem(linha, null));
      const itensComuns = (resultadoComuns.data ?? []).map((linha: LinhaComum) => paraItem(linha, linha.config_val));
      return [...itensSensiveis, ...itensComuns].sort((a, b) => a.config_key.localeCompare(b.config_key));
    },
  });

  const itens = useMemo(() => configQuery.data ?? [], [configQuery.data]);
  const grupos = useMemo<GrupoConfigMcp[]>(() => agruparConfigMcp(itens), [itens]);
  const conexao = useMemo<ConexaoGateway>(() => estadoConexaoGateway(itens), [itens]);

  return {
    itens,
    grupos,
    conexao,
    totalChaves: itens.length,
    chavesSensiveis: useMemo(() => itens.filter((item) => item.sensivel), [itens]),
    isLoading: isReady ? configQuery.isPending : true,
    isError: configQuery.isError,
    erro: configQuery.error
      ? safeErrorMessage(configQuery.error, 'Não foi possível carregar a configuração do gateway.')
      : null,
    refetch: () => {
      void configQuery.refetch();
    },
  };
}
