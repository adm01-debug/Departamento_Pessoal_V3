/**
 * QA-045: contrato do corpo de `assistente-ia`.
 *
 * Antes, o corpo ia direto para o array de mensagens do provedor: qualquer
 * `{ role, content }` que o cliente mandasse entrava na conversa — inclusive
 * `role: 'system'` falso, que reescrevia as instrucoes do assistente em nome
 * do sistema. `role` aceita so `user` e `assistant`: e isso que fecha a
 * injecao, nao o limite de tamanho. `.strict()` rejeita campo desconhecido.
 *
 * `regime` e enviado pelo front (`assistenteIAService.ts`) e era descartado
 * sem quebrar o envio; fica no schema como opcional para o `.strict()` nao
 * recusar o payload real da tela.
 */
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';

export const MAX_HISTORY = 10;
export const LIMITE_MENSAGEM = 4000;

export const HistoricoItem = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(LIMITE_MENSAGEM),
}).strict();

export const BodySchema = z.object({
  message: z.string().min(1).max(LIMITE_MENSAGEM),
  history: z.array(HistoricoItem).max(20).optional().default([]),
  regime: z.string().max(40).optional(),
}).strict();

export type BodyAssistenteIA = z.infer<typeof BodySchema>;
