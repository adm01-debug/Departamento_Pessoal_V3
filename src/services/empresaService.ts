import type { ListOptions, ListResponse } from './baseService';
import { BaseService } from './baseService';
import { sanitizeOrTerm, orIlike } from '@/utils/postgrestSearch';
import type { Empresa } from '@/types/entities';

class EmpresaService extends BaseService<Empresa, Record<string, unknown>, Record<string, unknown>, false> {
  constructor() {
    super('empresas', {
      searchColumn: 'razao_social',
      defaultOrderBy: 'razao_social',
      requireEmpresaId: false,
    });
  }

  async listar(options: ListOptions = {}): Promise<ListResponse<Empresa>> {
    const { search, page = 1, pageSize = 12 } = options;

    let query = this.getQuery().select('*', { count: 'exact' });

    if (search) {
      const orExpr = orIlike(['razao_social', 'nome_fantasia', 'cnpj'], search);
      if (orExpr) query = query.or(orExpr);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, count, error } = await query.order('razao_social', { ascending: true }).range(from, to);

    if (error) throw error;
    return { data: (data as Empresa[]) || [], total: count || 0 };
  }

  // Alias for backward compatibility
  async list(options?: ListOptions) {
    return this.listar(options);
  }
}

export const empresaService = new EmpresaService();
