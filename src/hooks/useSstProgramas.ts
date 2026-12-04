import { useGenericCrud } from './useGenericCrud';
import { sstProgramaService } from '@/services/sstProgramaService';
import { useEmpresas } from './useEmpresas';
import type { Tables } from '@/integrations/supabase/types';
import type { Insertable } from '@/integrations/supabase/database.types';

/** Tipos de programa que a tabela e as edges (`gerar-pgr`, `gerar-ltcat-os`) usam. */
export const TIPOS_PROGRAMA_SST = ['PGR', 'PCMSO', 'LTCAT', 'PPP'] as const;
export type TipoProgramaSst = (typeof TIPOS_PROGRAMA_SST)[number];

/** Bucket definido por `20260717194148_be3ab915`; o path segue `<empresa_id>/...`. */
export const BUCKET_SST_PROGRAMAS = 'sst-programas';

export function useSstProgramas() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const crud = useGenericCrud<Tables<'sst_programas'>>({
    queryKey: `sst_programas:${empresaId ?? 'none'}`,
    service: sstProgramaService,
    initialPageSize: 100,
    filters: empresaId ? { empresa_id: empresaId } : {},
    empresaId: empresaId ?? undefined,
    enabled: !!empresaId,
    successMessages: {
      create: 'Programa registrado',
      update: 'Programa atualizado',
      delete: 'Programa excluído',
    },
  });

  return {
    ...crud,
    programas: crud.items,
    criar: (data: Omit<Insertable<'sst_programas'>, 'empresa_id'>) => crud.criar({ ...data, empresa_id: empresaId }),
  };
}
