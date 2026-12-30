import type { ListOptions, ListResponse } from './baseService';
import { BaseService } from './baseService';
import { sanitizeOrTerm, orIlike } from '@/utils/postgrestSearch';
import type { Empresa } from '@/types/entities';
import { supabase } from '@/integrations/supabase/client';

export interface EmpresaReativada {
  ok: boolean;
  vinculos_devolvidos: number;
  /** Não voltaram: conta inexistente ou bloqueada, ou pessoa desligada. */
  vinculos_no_arquivo: number;
}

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

  /** QA-154: encerra (arquiva) a empresa numa transacao no banco — marca
   * inativa, carimba data/motivo, revoga os vinculos em `user_empresas` e
   * registra em `audit_log`. A empresa nao e apagada: dado trabalhista tem
   * prazo legal de guarda. */
  async encerrar(id: string, motivo: string): Promise<{ ok: boolean; vinculos_revogados: number }> {
    const { data, error } = await supabase.rpc('qa154_encerrar_empresa', {
      p_empresa_id: id,
      p_motivo: motivo,
    });
    if (error) throw error;
    return data as { ok: boolean; vinculos_revogados: number };
  }

  /** QA-154: desfaz o encerramento e devolve os acessos que ele arquivou. */
  async reativar(id: string): Promise<EmpresaReativada> {
    const { data, error } = await supabase.rpc('qa154_reativar_empresa', { p_empresa_id: id });
    if (error) throw error;
    return data as unknown as EmpresaReativada;
  }
}

export const empresaService = new EmpresaService();
