/**
 * Regras puras da verificação pública de ciência de medida disciplinar.
 *
 * Em arquivo próprio para a página exportar só o componente (regra
 * `react-refresh/only-export-components`, que o `lint:ci` reprova).
 */

/** Resposta de `public.medida_verificar_ciencia_hash(text)`. */
export interface VerificacaoCiencia {
  valid: boolean;
  reason?: string;
  medida_id?: string;
  tipo?: string;
  data_ocorrencia?: string;
  empresa_nome?: string;
  acao?: string;
  data_ciencia?: string;
  ip_mascarado?: string | null;
}

/** Hash SHA-256 em hexadecimal: 64 caracteres. */
export const TAMANHO_HASH_CIENCIA = 64;

const RE_HASH = new RegExp(`^[0-9a-f]{${TAMANHO_HASH_CIENCIA}}$`, 'i');

export function hashCienciaValido(valor: string): boolean {
  return RE_HASH.test(valor.trim());
}

/** Traduz os motivos conhecidos que a RPC devolve. */
export function mensagemFalhaCiencia(resultado: VerificacaoCiencia): string {
  if (resultado.reason === 'hash_not_found') {
    return 'Este código não corresponde a nenhum registro de ciência concluído.';
  }
  return resultado.reason ?? 'Não foi possível validar este código.';
}
