import { z } from 'zod';
import { uuidPg } from './common';
import { FOLHA_STATUS } from '@/constants/workflow-status';

export const folhaSchema = z.object({
  competencia: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, 'Competência deve estar no formato AAAA-MM'),
  empresa_id: uuidPg().optional(),
  status: z.enum(FOLHA_STATUS).default('aberta'),
});

export type FolhaSchema = z.infer<typeof folhaSchema>;
