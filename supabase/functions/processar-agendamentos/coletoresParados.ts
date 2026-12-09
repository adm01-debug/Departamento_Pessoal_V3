// Etapa 095 (QA O2 / IN-16) — o alerta de coletor de ponto parado tinha funcao
// no banco e nenhum chamador: quando o coletor de uma unidade parava de enviar
// batidas, ninguem ficava sabendo.
//
// A funcao SQL `public.alertar_coletores_ponto_parados(p_agora)` ja resolve todas
// as regras (publicada em 20261121223000_ponto_rep_alerta_coletor_parado.sql):
//   - so alerta de segunda a sexta, das 07:00 as 19:00 em America/Sao_Paulo;
//   - considera parado o dispositivo ativo e nao revogado cujo ultimo contato
//     passou de 30 minutos;
//   - grava em `notificacoes` para admin e rh da empresa e NAO duplica o mesmo
//     dispositivo no mesmo dia.
// Este modulo so a aciona e traduz o resultado, sem reimplementar Regra.

export interface ResultadoColetores {
  /** Quantas notificacoes novas foram gravadas nesta passagem. */
  alertas: number;
}

type RpcCliente = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * Chama a RPC de alerta uma vez por passagem do agendador.
 *
 * Devolve `null` quando a chamada falha, para o agendador registrar "erro" sem
 * derrubar o restante do ciclo (relatorios, dreno de fila, folha automatica).
 */
export async function alertarColetoresParados(
  supabase: RpcCliente,
): Promise<ResultadoColetores | null> {
  const { data, error } = await supabase.rpc('alertar_coletores_ponto_parados');
  if (error) return null;
  const alertas = typeof data === 'number' ? data : Number(data ?? 0);
  return { alertas: Number.isFinite(alertas) ? alertas : 0 };
}
