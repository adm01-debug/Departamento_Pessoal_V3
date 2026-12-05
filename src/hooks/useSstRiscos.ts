import { useGenericCrud } from './useGenericCrud';
import { sstRiscoService } from '@/services/sstRiscoService';
import { useEmpresas } from './useEmpresas';
import type { Tables } from '@/integrations/supabase/types';

/**
 * Catalogo dos riscos ambientais da empresa (entrada do PGR). Os nomes das
 * categorias sao os mesmos que `SSTRiscosTab` desenha e que a edge
 * `gerar-pgr` filtra -- mudar aqui exige mudar la.
 */
export const CATEGORIAS_RISCO = ['Físico', 'Químico', 'Biológico', 'Ergonômico', 'Acidente'] as const;
export type CategoriaRisco = (typeof CATEGORIAS_RISCO)[number];

interface UseSstRiscosOptions {
  /** Dropdowns que precisam do inventario inteiro passam um valor maior (teto 100). */
  pageSize?: number;
}

export function useSstRiscos(options: UseSstRiscosOptions = {}) {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const crud = useGenericCrud<Tables<'sst_riscos_ambientais'>>({
    queryKey: `sst_riscos:${empresaId ?? 'none'}`,
    service: sstRiscoService,
    initialPageSize: options.pageSize ?? 100,
    filters: empresaId ? { empresa_id: empresaId } : {},
    empresaId: empresaId ?? undefined,
    enabled: !!empresaId,
    successMessages: {
      create: 'Risco ambiental cadastrado',
      update: 'Risco ambiental atualizado',
      delete: 'Risco ambiental excluído',
    },
  });

  // `atualizar`/`excluir` do useGenericCrud ja recebem o empresaId em options.
  return {
    ...crud,
    riscos: crud.items,
    criar: (data: Omit<Tables<'sst_riscos_ambientais'>, 'id' | 'created_at' | 'empresa_id'>) =>
      crud.criar({ ...data, empresa_id: empresaId }),
  };
}
