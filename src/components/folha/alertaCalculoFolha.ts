import { formatCurrency } from '@/utils/format';

/**
 * Alerta gravado pelo gatilho `trigger_alerta_divergencia` em
 * `folhas_pagamento.alerta_calculo` (migration 20261217030000). O banco é a
 * fonte da verdade; o parse é tolerante de propósito para que um campo novo no
 * jsonb não derrube a tela da folha.
 */
export interface AlertaCalculoFolha {
  tipo: string;
  mensagem: string;
  variacaoPercentual: number | null;
  mediaAnterior: number | null;
  valorAtual: number | null;
  baseMeses: number | null;
}

function numero(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function parseAlertaCalculo(bruto: unknown): AlertaCalculoFolha | null {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return null;

  const registro = bruto as Record<string, unknown>;
  const tipo = typeof registro.tipo === 'string' ? registro.tipo.trim() : '';
  const mensagem = typeof registro.mensagem === 'string' ? registro.mensagem.trim() : '';

  // jsonb sem nenhum dos dois campos não é um alerta: não inventa texto.
  if (!tipo && !mensagem) return null;

  return {
    tipo: tipo || 'DIVERGENCIA',
    mensagem: mensagem || 'Divergência registrada pelo cálculo desta folha.',
    variacaoPercentual: numero(registro.variacao_percentual),
    mediaAnterior: numero(registro.media_anterior),
    valorAtual: numero(registro.valor_atual),
    baseMeses: numero(registro.base_meses),
  };
}

/** Texto único para a lista de validações da folha. */
export function descreverAlertaCalculo(alerta: AlertaCalculoFolha): string {
  const partes: string[] = [alerta.mensagem];

  if (alerta.variacaoPercentual !== null) {
    const sinal = alerta.variacaoPercentual > 0 ? '+' : '';
    partes.push(`Variação ${sinal}${alerta.variacaoPercentual.toFixed(2)}%`);
  }

  if (alerta.mediaAnterior !== null && alerta.valorAtual !== null) {
    partes.push(
      `${formatCurrency(alerta.valorAtual)} por colaborador contra média de ${formatCurrency(alerta.mediaAnterior)}`
    );
  }

  if (alerta.baseMeses !== null && alerta.baseMeses > 0) {
    partes.push(`base: ${alerta.baseMeses} folha(s) fechada(s)`);
  }

  return partes.join(' · ');
}
