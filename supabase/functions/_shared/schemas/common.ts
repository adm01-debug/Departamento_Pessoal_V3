/**
 * @fileoverview Schemas canônicos para Edge Functions e bridge.
 * CANONICO: src/schemas/common.ts
 *
 * ATENÇÃO: ao editar este arquivo, sincronize com src/schemas/common.ts.
 * Deno não pode importar diretamente do src/ (formato diferente de módulo).
 * Manter manualmente em sincronia — usar grep para comparar periodicamente:
 *   diff <(grep -v 'deno.land' src/schemas/common.ts) <(grep -v 'deno.land' supabase/functions/_shared/schemas/common.ts)
 *
 * Zod versão Deno: 3.23.8 (pinned para consistência)
 */
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { validarCNPJ } from '../documentos.ts';

/**
 * Forma de uuid aceita pelo Postgres — `z.string().uuid()` (zod v4) exige os
 * nibbles de versão/variante do RFC 9562 e rejeitaria ids legados válidos para
 * o banco (ex.: seeds `11110000-...`). Use para campos alimentados por dados
 * vindos do banco.
 */
export const uuidPg = (message = 'UUID inválido') =>
  z.string().regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/, message);

export const metricasSchema = z.object({
  empresaId: uuidPg('ID da empresa deve ser um UUID válido'),
});

/**
 * Webhook de entrada. `v1` é o contrato original (e o padrão de quem não manda
 * `version`), em descontinuação; `v2` exige `timestamp` do evento. Versão
 * desconhecida é recusada: antes era processada como v1 em silêncio.
 */
export const webhookSchema = z.object({
  event_id: z.string().min(1, 'event_id é obrigatório para idempotência').max(128),
  event: z.string().min(1, 'Evento é obrigatório').max(128),
  data: z.record(z.any()),
  timestamp: z.string().datetime().optional(),
  version: z.enum(['v1', 'v2']).optional().default('v1'),
}).strict().refine((b) => b.version !== 'v2' || b.timestamp !== undefined, {
  message: 'timestamp é obrigatório na v2',
  path: ['timestamp'],
});

export const healthcheckSchema = z.object({}).strict();

export const cepSchema = z.object({
  cep: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP deve ter 8 dígitos (pode conter hífen)'),
});

export const cnpjSchema = z.object({
  // O regex só conferia a FORMA. CNPJ com dígito verificador errado passava e
  // só era recusado depois, no eSocial/DCTFWeb — ou gastava uma consulta
  // externa à toa em `consultarCNPJ`. Mesmo tratamento que CPF e PIS já têm.
  cnpj: z
    .string()
    .regex(/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/, 'CNPJ inválido')
    .refine(validarCNPJ, 'CNPJ inválido (dígito verificador não confere)'),
});

export const holeriteSchema = z.object({
  colaboradorId: uuidPg('ID do colaborador deve ser um UUID válido'),
  competencia: z.string()
    .regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Competência deve estar no formato AAAA-MM')
    // Espelha src/schemas/common.ts: o schema valida a FORMA, a homologação da
    // tabela é decidida pelo motor (_shared/inss.ts, _shared/irrf.ts).
    .refine((value) => Number(value.slice(0, 4)) >= 2025, {
      message: 'Competência anterior a 2025 não é suportada',
    }),
});

export const calcularFolhaSchema = z.object({
  empresa_id: uuidPg('ID da empresa inválido'),
  competencia: z.string().regex(/^\d{4}-\d{2}$/, 'Formato de competência inválido (AAAA-MM)'),
});

export const notificacaoSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('enviar'),
    empresaId: uuidPg(),
    tipo: z.enum(['info', 'aviso', 'erro', 'sucesso']).default('info'),
    destinatarios: z.array(
      z.object({ user_id: uuidPg() }).strict()
    ).min(1).max(500),
    assunto: z.string().trim().min(1).max(200),
    conteudo: z.string().trim().min(1).max(5000),
  }).strict(),
  z.object({
    action: z.literal('listar'),
    empresaId: uuidPg().optional(),
  }).strict(),
]);

export const auditoriaSchema = z.object({
  action: z.enum(['registrar', 'listar', 'resumo']),
  empresaId: uuidPg().optional(),
  data: z.object({
    acao: z.string(),
    entidade: z.string(),
    entidade_id: z.string().optional(),
    usuario_id: z.string().optional(),
    usuario_nome: z.string().optional(),
    descricao: z.string().optional(),
    dados_anteriores: z.any().optional(),
    dados_novos: z.any().optional(),
    ip_address: z.string().ip().optional(),
    data_inicio: z.string().datetime().optional(),
    data_fim: z.string().datetime().optional(),
  }).optional(),
}).strict();
