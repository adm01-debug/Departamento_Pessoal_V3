const MOTIVO_MINIMO = 10;

export interface PedidoAjuste {
  data_ponto: string;
  hora_sugerida: string;
  tipo_ponto: 'entrada' | 'saida';
  motivo: string;
}

/** O formulário em branco: a batida só tem tipo depois que a pessoa escolhe. */
export const PEDIDO_VAZIO = {
  data_ponto: '',
  hora_sugerida: '',
  tipo_ponto: '' as '' | 'entrada' | 'saida',
  motivo: '',
};

/** O que falta no pedido, na ordem dos campos; `null` quando pode enviar. */
export function erroDoPedido(p: typeof PEDIDO_VAZIO, hoje: string): string | null {
  if (!p.data_ponto) return 'Informe o dia.';
  if (p.data_ponto > hoje) return 'O dia não pode ser no futuro.';
  if (!p.hora_sugerida) return 'Informe o horário certo.';
  if (!p.tipo_ponto) return 'Escolha entrada ou saída.';
  if (p.motivo.trim().length < MOTIVO_MINIMO) return `Explique o motivo com pelo menos ${MOTIVO_MINIMO} letras.`;
  return null;
}
