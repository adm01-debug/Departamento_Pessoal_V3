// Etapa 242 (ER-21): o backup acumulava todas as tabelas num único objeto,
// serializava isso numa string só e ainda baixava o arquivo inteiro de volta
// para conferir o SHA-256 — pico de pelo menos três vezes o tamanho do backup,
// sem teto. Agora cada tabela vira uma parte gravada assim que termina de ser
// paginada, e o hash sai da string que foi efetivamente gravada.
//
// O leitor/restore do formato de arquivo único não existe em código (a edge
// `backup` é um stub descontinuado de 19 linhas), então partículas por tabela
// não deixam backup antigo ilegível: os antigos continuam no bucket como
// estavam e o `manifest.json` só descreve o que esta execução gravou.

import { sha256Hex } from '../_shared/integrityHash.ts';

/** Teto de bytes por execução. Ao atingir, o backup termina com `concluido: false`. */
export const BACKUP_MAX_BYTES = 150 * 1024 * 1024;

export interface BackupPart {
  table: string;
  file: string;
  bytes: number;
  registros: number;
  sha256: string;
}

export interface BackupManifest {
  empresa_id: string;
  backup_id: string;
  generated_at: string;
  generated_by: string | null;
  destino: 'storage' | 'inline';
  concluido: boolean;
  proxima_tabela: string | null;
  tables: string[];
  counts: Record<string, number>;
  bytes: number;
  partes: BackupPart[];
}

/** Serializa uma tabela como parte autocontida do backup. */
export function parteJson(empresaId: string, table: string, rows: unknown[]): string {
  return JSON.stringify({
    empresa_id: empresaId,
    table,
    registros: rows.length,
    data: rows,
  });
}

/**
 * Serializa a parte e devolve o SHA-256 do que será gravado. Chamar com `rows`
 * já paginado permite que a tabela saia da memória logo depois do upload.
 */
export async function buildPart(
  empresaId: string,
  table: string,
  rows: unknown[],
  file: string,
): Promise<{ body: string; part: BackupPart }> {
  const body = parteJson(empresaId, table, rows);
  const sha256 = await sha256Hex(body);
  return {
    body,
    part: { table, file, bytes: new TextEncoder().encode(body).byteLength, registros: rows.length, sha256 },
  };
}

/** Teto de bytes por execução — a tabela que não coube volta como `proxima_tabela`. */
export function deveParar(bytesTotal: number, teto: number = BACKUP_MAX_BYTES): boolean {
  return bytesTotal >= teto;
}
