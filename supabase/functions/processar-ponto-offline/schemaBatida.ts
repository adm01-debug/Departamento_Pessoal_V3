import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { separarTimestampDataHora } from '../_shared/timestamp.ts';

export const TIPOS_BATIDA = ['entrada', 'saida_almoco', 'retorno_almoco', 'saida'] as const;

/**
 * QA 204: a validação do item era `if (!reg.campo)` — campo presente com valor
 * errado passava. O timestamp era fatiado na mão (`split('T')`) e quebrava com
 * TypeError, devolvido como "Falha ao processar registro"; como o item ficava em
 * `details`, o app o reenviava para sempre. Aqui o item é validado inteiro, e o
 * que não passa vira recusa definitiva.
 *
 * `.strict()` de propósito: campo desconhecido no payload indica cliente
 * desatualizado ou adulteração, e ambos precisam aparecer, não ser ignorados.
 * O timestamp aceita os dois formatos que `separarTimestampDataHora` já
 * normalizava (`2026-11-20T08:00:00Z` e `2026-11-20 08:00`) — exigir só ISO
 * com offset recusaria batidas que hoje sincronizam.
 */
export const schemaBatidaOffline = z
  .object({
    id: z.string().min(1),
    empresa_id: z.string().uuid(),
    colaborador_id: z.string().uuid(),
    timestamp: z.string().min(1).refine((v) => !separarTimestampDataHora(v).erro, {
      message: 'timestamp deve ser ISO 8601 (2026-11-20T08:00:00Z) ou AAAA-MM-DD HH:MM',
    }),
    tipo: z.enum(TIPOS_BATIDA),
    dispositivoId: z.string().min(1),
    hash: z.string().optional(),
    latitude: z.number().finite().optional(),
    longitude: z.number().finite().optional(),
    precisao: z.number().finite().optional(),
    foto_base64: z.string().nullable().optional(),
    has_photo_in_idb: z.boolean().optional(),
    criado_em: z.string().optional(),
    tentativas: z.number().int().nonnegative().optional(),
  })
  .strict();

/**
 * Envelope do lote. Os itens entram soltos de propósito: cada batida é validada
 * por `schemaBatidaOffline` e recusada individualmente na resposta, para um
 * registro ruim não prender os demais na fila do aparelho.
 */
export const schemaLoteOffline = z.object({
  // deno-lint-ignore no-explicit-any
  registros: z.array(z.any()).min(1, 'Nenhum registro fornecido'),
});

export type BatidaOffline = z.infer<typeof schemaBatidaOffline>;
