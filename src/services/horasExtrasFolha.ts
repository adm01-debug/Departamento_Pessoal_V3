// ponto-jorn-0021: horas extras APROVADAS nao alimentavam a folha. O calculo
// so olhava `registros_ponto`, entao uma HE aprovada que nao veio do relogio
// de ponto (autorizacao manual do gestor) era simplesmente ignorada.
//
// Regra aplicada aqui (pura, testavel): em cada (colaborador, data) o total
// aprovado cobre primeiro a falta do dia — o colaborador ficou mais tempo
// trabalhando e o espelho nao refletiu — e o excedente vira hora extra 50%.
// HE ja coberta pelo ponto nao e somada duas vezes.

export interface SolicitacaoHeAprovada {
  colaborador_id: string;
  data: string;
  horas_solicitadas: number | string | null;
}

export interface AjusteHeFolha {
  extra50: number;
  falta: number;
}

const paraNumero = (v: number | string | null | undefined): number => {
  const n = typeof v === 'number' ? v : Number(v ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * Devolve, por `${colaborador_id}|${data}`, quanto o aprovado acrescenta de
 * HE 50% e quanto reduz de falta. Entradas: total aprovado por dia, extra 50
 * e falta que vieram do ponto.
 */
export const ajustarHeAprovadaNoPonto = (
  aprovadas: SolicitacaoHeAprovada[],
  doPonto: Map<string, AjusteHeFolha>
): Map<string, AjusteHeFolha> => {
  const aprovadoPorDia = new Map<string, number>();
  for (const s of aprovadas) {
    const chave = `${s.colaborador_id}|${s.data}`;
    aprovadoPorDia.set(chave, (aprovadoPorDia.get(chave) ?? 0) + paraNumero(s.horas_solicitadas));
  }

  const resultado = new Map<string, AjusteHeFolha>();
  for (const [chave, aprovado] of aprovadoPorDia) {
    const base = doPonto.get(chave) ?? { extra50: 0, falta: 0 };
    const abateFalta = Math.min(base.falta, aprovado);
    const sobra = aprovado - abateFalta;
    resultado.set(chave, {
      extra50: base.extra50 + sobra,
      falta: base.falta - abateFalta,
    });
  }
  return resultado;
};
