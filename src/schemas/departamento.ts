import { z } from 'zod';
import { uuidPg } from './common';

export const departamentoSchema = z.object({
  nome: z.string().min(2, 'Nome do departamento obrigatório'),
  // departamentos não tem coluna descricao — era campo fantasma no schema.
  responsavel_id: uuidPg().optional(),
  gestor_id: uuidPg().optional(),
  departamento_pai_id: uuidPg().optional(),
  /** Quem ocupa este cargo é o responsável: o banco preenche `responsavel_id`. */
  cargo_chefe_id: uuidPg().nullable().optional(),
  uf: z.string().length(2, 'Use a sigla do estado').nullable().optional(),
  cidade: z.string().nullable().optional(),
  expediente_dias: z.array(z.number().int().min(0).max(6)).min(1).nullable().optional(),
  expediente_entrada: z.string().nullable().optional(),
  expediente_saida: z.string().nullable().optional(),
  expediente_intervalo_minutos: z.number().int().min(0).max(240, 'Intervalo de até 4 horas').nullable().optional(),
  codigo_centro_custo: z.string().optional(),
  empresa_id: uuidPg().optional(),
  ativo: z.boolean().default(true),
});

export type DepartamentoSchema = z.infer<typeof departamentoSchema>;
