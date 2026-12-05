import { z } from 'zod';
import { uuidPg } from './common';
import { validarCPF } from '@/lib/documentos';

export const admissaoSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'),
  // Etapa 139 do QA: opcional (nullish), mas validado quando preenchido.
  cpf: z
    .string()
    .nullish()
    .refine((v) => !v || validarCPF(v), 'CPF inválido'),
  email: z.string().email('Email inválido').nullish().or(z.literal('')),
  telefone: z.string().nullish(),
  cargo: z.string().min(1, 'Cargo obrigatório'),
  departamento: z.string().min(1, 'Departamento obrigatório'),
  data_prevista: z.string().min(1, 'Data prevista obrigatória'),
  salario_proposto: z.number().min(0, 'Salário deve ser positivo'),
  empresa_id: uuidPg().optional(),
  observacoes: z.string().nullish(),
});

export type AdmissaoSchema = z.infer<typeof admissaoSchema>;
