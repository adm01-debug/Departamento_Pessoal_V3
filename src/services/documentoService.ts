import type { ListOptions, ListResponse } from './baseService';
import { BaseService } from './baseService';
import type { Documento } from '@/types/entities';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';

/** Documento com o join de colaborador e metadados de storage opcionais retornados pelo Supabase. */
export interface DocumentoListItem extends Documento {
  nome_arquivo?: string | null;
  mime_type?: string | null;
  storage_path?: string | null;
  tamanho?: number | null;
  colaborador?: { id: string; nome_completo: string | null; cpf?: string | null } | null;
}

class DocumentoService extends BaseService<Documento> {
  constructor() {
    super('documentos', {
      searchColumn: 'nome',
      defaultOrderBy: 'created_at',
    });
  }

  async listar(options: ListOptions = {}): Promise<ListResponse<Documento>> {
    const { filters } = options;
    const colabId = filters?.colaborador_id as string | undefined;
    const empId = filters?.empresa_id as string | undefined;
    if (!empId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const data = await this.listarDocumentos(empId, colabId);
    return { data, total: data.length };
  }

  async listarDocumentos(empresaId: string, colaboradorId?: string): Promise<DocumentoListItem[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    return lerTodasAsPaginas((inicio, fim) => {
      let query = this.getQuery()
        .select('*, colaborador:colaboradores(id, nome_completo, cpf)')
        .eq('empresa_id', empresaId)
        .order('created_at', { ascending: false })
        .order('id');
      if (colaboradorId) query = query.eq('colaborador_id', colaboradorId);
      return query.range(inicio, fim) as unknown as PromiseLike<RespostaPagina<DocumentoListItem>>;
    }, 'documentos');
  }
}

export const documentoService = new DocumentoService();
