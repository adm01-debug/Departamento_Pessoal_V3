// Espelho de `src/lib/documentos.ts` para as Edge Functions.
//
// POR QUE DUPLICAR: as edges não importam VALOR de `src/` — só tipo
// (`import type { Database }`). Trazer `src/lib/documentos.ts` para cá por
// caminho relativo acoplaria o `deno check` ao tsconfig do front. A convenção
// do repo para lógica compartilhada é a mesma do INSS/IRRF: implementação
// espelhada + teste que importa OS DOIS LADOS e compara
// (`src/lib/__tests__/documentos-paridade.test.ts`). Se divergirem, o teste
// reprova antes do merge.

/** Só os dígitos, sem formatação. */
export function somenteDigitos(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return '';
  return String(valor).replace(/\D/g, '');
}

/**
 * Valida CNPJ pelos dois dígitos verificadores (módulo 11, pesos 5..2 e 6..2).
 * Ver o comentário em `src/lib/documentos.ts` sobre o CNPJ alfanumérico.
 */
export function validarCNPJ(cnpj: string | null | undefined): boolean {
  const limpo = somenteDigitos(cnpj);
  if (limpo.length !== 14 || /^(\d)\1{13}$/.test(limpo)) return false;

  const digitoVerificador = (base: string): number => {
    let soma = 0;
    let peso = 2;
    for (let i = base.length - 1; i >= 0; i--) {
      soma += parseInt(base[i], 10) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  if (digitoVerificador(limpo.slice(0, 12)) !== parseInt(limpo[12], 10)) return false;
  return digitoVerificador(limpo.slice(0, 13)) === parseInt(limpo[13], 10);
}
