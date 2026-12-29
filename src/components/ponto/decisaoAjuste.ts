/**
 * Decisão de uma solicitação de ajuste de ponto — extraída do componente na
 * etapa 156 para poder ser exercitada sem montar a tela.
 */
import { supabase } from '@/integrations/supabase/client';
import { validateTablePayload } from '@/schemas/validate';
import { motivoDeNaoDecidir, QUEM_DECIDE } from '@/utils/quemDecide';

/**
 * A solicitação já havia sido decidida quando o UPDATE chegou ao banco (etapa
 * 156). É um desfecho esperado — outra aba/usuário decidiu primeiro — e não
 * uma falha de infraestrutura, por isso tem tipo próprio.
 */
export class AjusteJaDecididoError extends Error {
  constructor(motivo = `Você não pode decidir este ajuste: ele já foi decidido, ${QUEM_DECIDE}`) {
    super(motivo);
    this.name = 'AjusteJaDecididoError';
  }
}

/** Cliente mínimo que a decisão precisa — permite testar sem a rede. */
type ClienteDecisaoAjuste = Pick<typeof supabase, 'from' | 'rpc'>;

/**
 * Grava a decisão de uma solicitação de ajuste de ponto.
 *
 * Só escreve quando a solicitação ainda está sem decisão (`pendente`,
 * `em_analise` ou `status` nulo, conforme `chk_solicitacoes_ajuste_ponto_status`).
 * O `.select('id')` devolve a linha apenas quando o UPDATE casou; zero linhas
 * significa que outra aba/usuário decidiu entre a leitura e o clique — aí a RPC
 * `processar_ajuste_aprovado` NÃO roda, senão a batida realinhada entraria em
 * duplicidade (etapa 156).
 */
export async function decidirSolicitacaoAjuste(
  client: ClienteDecisaoAjuste,
  id: string,
  novoStatus: string
): Promise<void> {
  // Item ponto-jorn-0314: o CHECK (`chk_solicitacoes_ajuste_ponto_status`) e o
  // trigger de transição só aceitam 'aprovada'/'rejeitada'. Gravar
  // 'aprovado'/'recusado' fazia a aprovação falhar.
  const finalStatus =
    novoStatus === 'aprovado' || novoStatus === 'aprovada'
      ? 'aprovada'
      : novoStatus === 'recusado' || novoStatus === 'rejeitado' || novoStatus === 'rejeitada'
        ? 'rejeitada'
        : novoStatus;

  const { data: atualizadas, error: updateError } = await client
    .from('solicitacoes_ajuste_ponto')
    // Validação de payload herdada do componente anterior: o mesmo
    // `validateTablePayload` gateia o UPDATE de `status` que a main já fazia
    // antes do redesign — sem ele, um status fora do ENUM iria ao banco.
    .update(
      validateTablePayload(
        'solicitacoes_ajuste_ponto',
        { status: finalStatus, updated_at: new Date().toISOString() },
        'PontoAdjustmentRequests:solicitacoes_ajuste_ponto'
      )
    )
    .eq('id', id)
    .or('status.is.null,status.in.(pendente,em_analise)')
    .select('id');

  if (updateError) throw updateError;
  if (!atualizadas || atualizadas.length === 0)
    throw new AjusteJaDecididoError(await motivoDeNaoDecidir(new AjusteJaDecididoError().message));

  if (finalStatus === 'aprovada') {
    const { error: applyError } = await client.rpc('processar_ajuste_aprovado', {
      p_solicitacao_id: id,
    });
    if (applyError) throw applyError;
  }
}
