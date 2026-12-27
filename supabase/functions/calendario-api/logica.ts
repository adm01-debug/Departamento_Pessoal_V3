// Lógica pura da edge calendario-api (RB-005 / DEC-02): contrato do pedido,
// conferência da assinatura e o expediente único do ecossistema.
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { uuidPg } from '../_shared/schemas/common.ts';

/** Expediente usado em todos os prazos em horas úteis (RN-16). Os outros
 * sistemas não escolhem expediente: recebem este na resposta. */
export const EXPEDIENTE = {
  inicio: '08:00',
  fim: '18:00',
  dias: 'seg-sex',
  fuso: 'America/Sao_Paulo',
} as const;

/** Janela de tolerância do x-timestamp contra replay (segundos). */
export const JANELA_TIMESTAMP_S = 300;
/** Tamanho mínimo de cada segredo aceito em CALENDARIO_API_SECRETS. */
export const SEGREDO_MIN = 32;
/** Maior janela da lista de feriados (mesmo teto da função SQL). */
export const MAX_DIAS_LISTA = 1100;

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data no formato AAAA-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'data inexistente');
// Instante com fuso explícito: sem fuso, "17:00" seria lido no fuso do servidor.
const instanteIso = z.string().max(40)
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/, 'instante ISO 8601 com fuso (Z ou ±HH:MM)')
  .refine((s) => !Number.isNaN(Date.parse(s)), 'instante inválido');

/** Onde o prazo corre. Sem isto, contam os feriados de todas as unidades, como antes. */
const lugar = {
  uf: z.string().regex(/^[A-Z]{2}$/, 'sigla do estado').optional(),
  cidade: z.string().trim().min(2).max(100).optional(),
};

export const pedidoSchema = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('feriados'), empresa_id: uuidPg(), de: dataIso, ate: dataIso, ...lugar }).strict(),
  z.object({ acao: z.literal('dia_util'), empresa_id: uuidPg(), data: dataIso, ...lugar }).strict(),
  z.object({ acao: z.literal('somar_horas_uteis'), empresa_id: uuidPg(), inicio: instanteIso, horas: z.number().finite().min(0).max(20000), ...lugar }).strict(),
  z.object({ acao: z.literal('horas_uteis_entre'), empresa_id: uuidPg(), inicio: instanteIso, fim: instanteIso, ...lugar }).strict(),
]).superRefine((p, ctx) => {
  if (p.cidade && !p.uf) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['uf'], message: 'cidade pede uf' });
  if (p.acao !== 'feriados') return;
  const dias = (Date.parse(p.ate) - Date.parse(p.de)) / 86_400_000;
  if (dias < 0) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ate'], message: 'ate deve ser >= de' });
  if (dias > MAX_DIAS_LISTA) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ate'], message: `janela máxima de ${MAX_DIAS_LISTA} dias` });
});
export type Pedido = z.infer<typeof pedidoSchema>;

/** Segredos aceitos (vírgula separa um por sistema consumidor e permite
 * rotação sem janela fora do ar). Curtos demais são ignorados. */
export function segredosValidos(bruto: string | undefined | null): string[] {
  return (bruto ?? '').split(',').map((s) => s.trim()).filter((s) => s.length >= SEGREDO_MIN);
}

export function timestampValido(cabecalho: string | null, agoraMs: number): boolean {
  if (!cabecalho || !/^\d{9,11}$/.test(cabecalho)) return false;
  return Math.abs(agoraMs / 1000 - Number(cabecalho)) <= JANELA_TIMESTAMP_S;
}

async function hmacHex(segredo: string, mensagem: string): Promise<string> {
  const chave = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(mensagem));
  return Array.from(new Uint8Array(assinatura)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function iguaisTempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Assinatura = "sha256=" + HMAC-SHA256(segredo, "<x-timestamp>.<corpo cru>").
 * Mesmo formato do webhook de entrada do DP. */
export async function assinar(segredo: string, timestamp: string, corpo: string): Promise<string> {
  return `sha256=${await hmacHex(segredo, `${timestamp}.${corpo}`)}`;
}

export async function assinaturaConfere(
  segredos: string[],
  timestamp: string,
  corpo: string,
  recebida: string | null,
): Promise<boolean> {
  if (!recebida) return false;
  const hex = recebida.startsWith('sha256=') ? recebida.slice(7) : recebida;
  if (!/^[0-9a-f]{64}$/i.test(hex)) return false;
  let confere = false;
  for (const segredo of segredos) {
    // Compara com todos (sem sair cedo) para o tempo não revelar qual casou.
    if (iguaisTempoConstante(await hmacHex(segredo, `${timestamp}.${corpo}`), hex.toLowerCase())) confere = true;
  }
  return confere;
}

/** Versão da lista: muda quando qualquer feriado da janela muda, para o
 * consumidor saber quando renovar a cópia local. */
export async function versaoDaLista(linhas: unknown[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(linhas)));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
