import type { ListOptions, ListResponse } from './baseService';
import { BaseService } from './baseService';
import type { Tables } from '@/integrations/supabase/database.types';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';

export type FolhaRecord = Tables<'folhas_pagamento'>;

export interface FolhaFilters {
  competencia?: string;
  empresa_id?: string;
}

class FolhaService extends BaseService<FolhaRecord> {
  constructor() {
    super('folhas_pagamento', {
      defaultOrderBy: 'competencia',
    });
  }

  async list(competencia?: string, empresaId?: string): Promise<FolhaRecord[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    return lerTodasAsPaginas((inicio, fim) => {
      let query = this.getQuery()
        .select('*')
        .eq('empresa_id', empresaId)
        .order('competencia', { ascending: false })
        .order('id');
      if (competencia) query = query.eq('competencia', competencia);
      return query.range(inicio, fim) as unknown as PromiseLike<RespostaPagina<FolhaRecord>>;
    }, 'folhas de pagamento');
  }

  async listar(options: ListOptions = {}): Promise<ListResponse<FolhaRecord>> {
    const { filters, search } = options;
    const competencia = search || (filters as FolhaFilters)?.competencia;
    const empresaId = (filters as FolhaFilters)?.empresa_id;
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const data = await this.list(competencia, empresaId);
    return { data, total: data.length };
  }

  // Alias
  async listarFolhas(competencia?: string, empresaId?: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    return this.list(competencia, empresaId);
  }
}

export const folhaService = new FolhaService();
