/**
 * @fileoverview Schemas canônicos para Edge Functions e bridge.
 * Canonico: src/schemas/common.ts
 * Re-exportado por:
 *   - supabase/functions/_shared/schemas/common.ts (via copy)
 */
import { z } from 'zod';
import { validarCNPJ } from '@/lib/documentos';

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

export const webhookSchema = z
  .object({
    event_id: z.string().min(1, 'event_id é obrigatório para idempotência').max(128),
    event: z.string().min(1, 'Evento é obrigatório').max(128),
    data: z.record(z.string(), z.unknown()),
    timestamp: z.string().datetime().optional(),
    version: z.enum(['v1', 'v2']).optional().default('v1'),
  })
  .strict()
  .refine((b) => b.version !== 'v2' || b.timestamp !== undefined, {
    message: 'timestamp é obrigatório na v2',
    path: ['timestamp'],
  });

export const healthcheckSchema = z.object({}).strict();

export const cepSchema = z.object({
  cep: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP deve ter 8 dígitos (pode conter hífen)'),
});

export const cnpjSchema = z.object({
  // Espelha supabase/functions/_shared/schemas/common.ts: o regex confere a
  // forma, o refine confere o dígito verificador.
  cnpj: z
    .string()
    .regex(/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/, 'CNPJ inválido')
    .refine(validarCNPJ, 'CNPJ inválido (dígito verificador não confere)'),
});

export const holeriteSchema = z.object({
  colaboradorId: uuidPg('ID do colaborador deve ser um UUID válido'),
  competencia: z
    .string()
    .regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Competência deve estar no formato AAAA-MM')
    // O schema valida a FORMA da competência, não a homologação da tabela.
    // Antes era `startsWith('2025-') || startsWith('2026-')`: a virada do
    // exercício derrubava a geração de holerite com 400 antes de qualquer
    // cálculo, e publicar as faixas do novo ano em `faixas_inss`/`faixas_irrf`
    // não resolvia. Quem recusa exercício sem tabela homologada é o motor
    // (_shared/inss.ts e _shared/irrf.ts), com mensagem que diz qual tabela falta.
    .refine((value) => Number(value.slice(0, 4)) >= 2025, {
      message: 'Competência anterior a 2025 não é suportada',
    }),
});

export const calcularFolhaSchema = z.object({
  empresa_id: uuidPg('ID da empresa inválido'),
  competencia: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Formato de competência inválido (AAAA-MM)'),
});

export const notificacaoSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('enviar'),
      empresaId: uuidPg(),
      tipo: z.enum(['info', 'aviso', 'erro', 'sucesso']).default('info'),
      destinatarios: z
        .array(z.object({ user_id: uuidPg() }).strict())
        .min(1)
        .max(500),
      assunto: z.string().trim().min(1).max(200),
      conteudo: z.string().trim().min(1).max(5000),
    })
    .strict(),
  z
    .object({
      action: z.literal('listar'),
      empresaId: uuidPg().optional(),
    })
    .strict(),
]);

export const auditoriaSchema = z
  .object({
    action: z.enum(['registrar', 'listar', 'resumo']),
    empresaId: uuidPg().optional(),
    data: z
      .object({
        acao: z.string(),
        entidade: z.string(),
        entidade_id: z.string().optional(),
        usuario_id: z.string().optional(),
        usuario_nome: z.string().optional(),
        descricao: z.string().optional(),
        dados_anteriores: z.unknown().optional(),
        dados_novos: z.unknown().optional(),
        ip_address: z.union([z.ipv4(), z.ipv6()]).optional(),
        data_inicio: z.string().datetime().optional(),
        data_fim: z.string().datetime().optional(),
      })
      .optional(),
  })
  .strict();
