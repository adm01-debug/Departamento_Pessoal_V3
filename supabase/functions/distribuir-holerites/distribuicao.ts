// Etapa 312: distribuir avisa o colaborador e dispara e-mail/portal com PII.
// A policy `holerites_self_read` só entrega holerite de folha fechada/paga —
// distribuir antes disso gera aviso de documento que ninguém consegue abrir.
// A regra fica isolada aqui para ser provada sem subir a edge inteira.

const STATUS_DISTRIBUIVEL = new Set(['fechada', 'paga']);

export type AvaliacaoDistribuicao =
  | { permitido: true }
  | { permitido: false; motivo: string };

export function avaliarDistribuicao(status: string | null | undefined): AvaliacaoDistribuicao {
  if (STATUS_DISTRIBUIVEL.has(String(status))) return { permitido: true };
  const situacao =
    status === 'aberta' || status === 'calculada'
      ? 'ainda não está fechada'
      : `está em status "${status || 'desconhecido'}"`;
  return {
    permitido: false,
    motivo: `Folha ${situacao}: feche a folha antes de distribuir os holerites, senão o colaborador recebe o aviso e não consegue abrir o documento.`,
  };
}

// Etapa 240 do QA (TR-21): quem ficou em `falhou` nunca era tentado de novo —
// uma invocação nova só olhava `enfileirado`. A entrega fica sem segundo
// envio e o colaborador sem o holerite. A retentativa tem teto: sem ele, um
// erro permanente (e-mail inexistente, número inválido) seria tentado para
// sempre e queimaria a cota do provedor.
export const TETO_TENTATIVAS = 5;

export interface EstadoEntrega {
  status: string;
  tentativas?: number | null;
}

/** Diz se uma linha `falhou` ainda deve voltar para a fila. */
export function podeRetentar(d: EstadoEntrega): boolean {
  return d.status === 'falhou' && (d.tentativas ?? 1) < TETO_TENTATIVAS;
}

/** A linha já está resolvida (não deve gerar distribuição nova). */
export function jaDistribuida(d: EstadoEntrega): boolean {
  return d.status === 'enviado' || d.status === 'enfileirado' || d.status === 'falhou';
}