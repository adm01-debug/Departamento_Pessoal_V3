/**
 * QA-207 — validação do período dos arquivos legais (AFD e AEJ).
 *
 * A data entra em campo de largura fixa (registros 1 e 5 da Portaria MTP
 * 671/2021) e nas consultas `.gte/.lte`. Valor fora de `AAAA-MM-DD`
 * (`2026/01/01`) gerava arquivo com campo deslocado e data inválida derrubava
 * a consulta com 500. Aqui o corpo é recusado na borda, antes de montar nada.
 *
 * `.strict()` porque essas duas funções só consomem estes três campos — ao
 * contrário de `distribuir-holerites`, nenhum outro é lido do corpo.
 */
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { ehDataISO } from './timestamp.ts';

/** Teto de janela: 366 dias cobre o ano civil do uso fiscal. */
export const DIAS_MAXIMOS_ARQUIVO = 366;

export const ArquivoBody = z
  .object({
    empresa_id: z.string().uuid('empresa_id deve ser um UUID'),
    periodo_inicio: z
      .string()
      .refine(ehDataISO, 'periodo_inicio deve estar no formato AAAA-MM-DD e existir no calendário'),
    periodo_fim: z
      .string()
      .refine(ehDataISO, 'periodo_fim deve estar no formato AAAA-MM-DD e existir no calendário'),
  })
  .strict()
  .refine((b) => b.periodo_inicio <= b.periodo_fim, {
    message: 'periodo_inicio não pode ser posterior a periodo_fim',
    path: ['periodo_inicio'],
  });

/** Número de dias inclusivos do período (`2026-01-01`..`2026-01-31` = 31). */
export function diasDoPeriodo(inicio: string, fim: string): number {
  return Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86400000) + 1;
}
