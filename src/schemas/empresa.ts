import { z } from 'zod';
import { validarCNPJ } from '@/lib/documentos';

export const empresaSchema = z.object({
  razao_social: z.string().min(3, 'Razão social deve ter no mínimo 3 caracteres'),
  nome_fantasia: z.string().optional(),
  // `min(14)` só contava caracteres: CNPJ com dígito verificador errado entrava
  // no cadastro e só era recusado depois, no eSocial/DCTFWeb. Mesmo tratamento
  // que `colaborador.ts` já dá a CPF e PIS (etapa 139).
  cnpj: z.string().refine(validarCNPJ, 'CNPJ inválido (dígito verificador não confere)'),
  inscricao_estadual: z.string().optional(),
  cnae: z.string().optional(),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  telefone: z.string().optional(),
  cep: z.string().optional(),
  logradouro: z.string().optional(),
  numero: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  uf: z.string().max(2).optional(),
  ativa: z.boolean().default(true),
});
export type EmpresaSchema = z.infer<typeof empresaSchema>;
export type EmpresaSchemaInput = z.input<typeof empresaSchema>;
