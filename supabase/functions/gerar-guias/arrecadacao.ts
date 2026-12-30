// Etapa 091 do QA: codigo de barras e linha digitavel FEBRABAN para guia de
// arrecadacao (segmento 2 — Orgao Publico / concessionaria), usado por GPS,
// DARF e FGTS.
//
// Layout (FEBRABAN, "Arrecadacao/Convênio"): 44 digitos no codigo de barras,
// 48 na linha digitavel (44 + 4 digitos verificadores de campo).
//
//   1..1   produto (8 = arrecadacao)
//   2..2   segmento (2 = orgao publico)
//   3..3   valor real ou referencia (6 = valor efetivo em reais)
//   4..4   DV do codigo de barras
//   5..15  valor (11 digitos, em centavos)
//   16..19 orgao (4)
//   20..44 livre (25)
//
// Os campos 5..44 (40 digitos) saem do "campo livre" que o orgao define. Para
// GPS/DARF/FGTS o identificador nao vem do orgao: a guia e um calculo local
// (protocolo LOCAL-GUIA), entao o campo livre e determinístico a partir de
// empresa, competencia, tipo e protocolo. Isso torna a linha reproduzivel e
// identificavel por quem recebe, sem inventar dado fiscal que nao temos.

const MOD10_PESOS = [2, 1];

/** DV modulo 10 (FEBRABAN) de uma sequencia de digitos. */
export function dvMod10(digitos: string): string {
  let soma = 0;
  for (let i = digitos.length - 1, j = 0; i >= 0; i--, j++) {
    const peso = MOD10_PESOS[j % 2];
    const produto = Number(digitos[i]) * peso;
    soma += produto > 9 ? produto - 9 : produto;
  }
  const resto = soma % 10;
  return resto === 0 ? '0' : String(10 - resto);
}

/** DV modulo 11 (FEBRABAN): resto < 2 vira 1; resto 10 e 0 viram 1. */
export function dvMod11(digitos: string): string {
  let soma = 0;
  let peso = 2;
  for (let i = digitos.length - 1; i >= 0; i--) {
    soma += Number(digitos[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  if (resto === 0 || resto === 1) return '0';
  if (resto === 10) return '1';
  return String(11 - resto);
}

/** 25 digitos do campo livre a partir dos dados da guia, de forma determinística. */
export function campoLivre(seed: { empresaId: string; competencia: string; tipo: string; protocolo: string }): string {
  const bruto = [seed.empresaId, seed.competencia, seed.tipo, seed.protocolo].join('|');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const nums: number[] = [];
  for (let bloco = 0; bloco < 25; bloco++) {
    for (let k = 0; k < bruto.length; k++) {
      const c = bruto.charCodeAt(k) + bloco * 31;
      h1 = (h1 ^ c) >>> 0;
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (h2 + c) >>> 0;
      h2 = Math.imul(h2, 2246822519) >>> 0;
    }
    nums.push(((h1 ^ h2) >>> 0) % 10);
  }
  return nums.join('');
}

export type GuiaArrecadacao = {
  empresaId: string;
  competencia: string;
  tipo: string;
  valorTotal: number;
  protocolo: string;
};

/**
 * Monta o codigo de barras (44) e a linha digitavel (48) da guia.
 * Devolve `null` quando o valor nao cabe nos 11 digitos (>= R$ 100 bilhoes),
 * em vez de truncar em silencio.
 */
export function gerarArrecadacao(guia: GuiaArrecadacao): { codigoBarras: string; linhaDigitavel: string } | null {
  const centavos = Math.round(guia.valorTotal * 100);
  if (!Number.isFinite(centavos) || centavos <= 0) return null;
  if (centavos >= 10 ** 11) return null;

  const valor = String(centavos).padStart(11, '0');
  const orgao = '0000';
  const livre = campoLivre(guia);

  // Sem o DV (posicao 4): 43 digitos.
  const corpo = `8` + `2` + `6` + valor + orgao + livre;
  if (corpo.length !== 43) return null;
  const dvGeral = dvMod11(corpo);
  const codigoBarras = corpo.slice(0, 3) + dvGeral + corpo.slice(3);

  // Linha digitavel: 3 campos de 11 digitos + 1 de 12, cada um com seu DV
  // (cada campo e completado com o DV do proprio trecho, nao com o geral).
  const c1 = codigoBarras.slice(0, 11);
  const c2 = codigoBarras.slice(11, 22);
  const c3 = codigoBarras.slice(22, 33);
  const c4 = codigoBarras.slice(33, 44);
  const livro = `${c1}${dvMod10(c1)}${c2}${dvMod10(c2)}${c3}${dvMod10(c3)}${dvMod11(c4)}${c4}`;
  if (livro.length !== 48) return null;
  return { codigoBarras, linhaDigitavel: livro };
}
