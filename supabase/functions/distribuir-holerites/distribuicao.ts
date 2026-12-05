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
