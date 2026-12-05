/**
 * Etapa 144 do QA (ER-05).
 *
 * A importação respondia `success: true` mesmo com lotes falhando: metade da
 * planilha gravada e o operador achando que deu tudo certo. A resposta passa a
 * distinguir sucesso total de parcial e a listar os lotes que falharam.
 */

export type StatusImportacao = 'completo' | 'parcial' | 'vazio';

export interface LoteFalho {
  lote: number;
  primeiraLinha: number;
  linhas: number;
  motivo: string;
}

export interface ResumoImportacao {
  success: boolean;
  status: StatusImportacao;
  total: number;
  inserted: number;
  errors: number;
  detalhes: LoteFalho[];
}

export function resumoImportacao(
  total: number,
  inserted: number,
  errors: number,
  detalhes: LoteFalho[] = [],
): ResumoImportacao {
  const errorsSafe = Math.max(0, errors);
  const status: StatusImportacao =
    total === 0 ? 'vazio' : errorsSafe === 0 ? 'completo' : 'parcial';
  return {
    success: status !== 'parcial',
    status,
    total,
    inserted,
    errors: errorsSafe,
    detalhes: detalhes.slice(0, 20),
  };
}

/** Texto pronto para a tela: "47 de 50 importados — 1 lote falhou". */
export function mensagemImportacao(r: ResumoImportacao): string {
  if (r.status === 'vazio') return 'Nada para importar.';
  const base = `${r.inserted} de ${r.total} registros importados`;
  if (r.status === 'completo') return `${base}.`;
  const lotes = r.detalhes.length === 1 ? '1 lote falhou' : `${r.detalhes.length} lotes falharam`;
  return `${base} — ${lotes}. Reenvie apenas as linhas que falharam.`;
}

/**
 * Chave de idempotência sintética para quando o cliente não manda
 * `Idempotency-Key`: deriva do alvo (tabela + empresa + ação) e do conteúdo.
 * Reenviar a MESMA planilha cai na mesma chave; qualquer alteração gera outra.
 */
export async function chaveSinteticaImportacao(
  tabela: string,
  empresaId: string | null | undefined,
  conteudo: string,
): Promise<string> {
  const bytes = new TextEncoder().encode(`${tabela}:${empresaId ?? ''}:${conteudo}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  // O módulo de idempotência aceita 16-128 chars de [A-Za-z0-9._~:-].
  return `imp-${hex.slice(0, 56)}`;
}
