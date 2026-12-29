import { supabase } from '@/integrations/supabase/client';
import type { Tables, Insertable } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
import { motivoDeNaoDecidir, QUEM_DECIDE } from '@/utils/quemDecide';

type SolicitacaoComColaborador = Tables<'solicitacoes_hora_extra'> & {
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo'> | null;
};

const SEM_DECISAO = `Você não pode decidir esta hora extra: ela já foi decidida, ${QUEM_DECIDE}`;

export const horaExtraService = {
  async listar(empresaId: string): Promise<SolicitacaoComColaborador[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    let query = supabase
      .from('solicitacoes_hora_extra')
      .select('*, colaborador:colaboradores_publicos(nome_completo)')
      .order('created_at', { ascending: false });
    query = query.eq('empresa_id', empresaId);
    const { data, error } = await query;
    if (error) throw error;
    return (data as SolicitacaoComColaborador[]) || [];
  },

  async criar(d: Insertable<'solicitacoes_hora_extra'>): Promise<Tables<'solicitacoes_hora_extra'>> {
    const { data, error } = await supabase
      .from('solicitacoes_hora_extra')
      .insert(validateTablePayload('solicitacoes_hora_extra', d, 'horaExtraService:solicitacoes_hora_extra'))
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de solicitação de hora extra foi retornado.');
    return data;
  },

  async aprovar(
    id: string,
    aprovadoPor: string,
    empresaId: string,
    obs?: string
  ): Promise<Tables<'solicitacoes_hora_extra'>> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('solicitacoes_hora_extra')
      .update(
        validateTablePayload(
          'solicitacoes_hora_extra',
          {
            status: 'aprovada',
            aprovado_por: aprovadoPor,
            aprovado_em: new Date().toISOString(),
            observacoes_aprovador: obs,
          },
          'horaExtraService:solicitacoes_hora_extra'
        )
      )
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error(await motivoDeNaoDecidir(SEM_DECISAO));
    return data;
  },

  async rejeitar(
    id: string,
    aprovadoPor: string,
    empresaId: string,
    obs?: string
  ): Promise<Tables<'solicitacoes_hora_extra'>> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('solicitacoes_hora_extra')
      .update(
        validateTablePayload(
          'solicitacoes_hora_extra',
          {
            status: 'rejeitada',
            aprovado_por: aprovadoPor,
            aprovado_em: new Date().toISOString(),
            observacoes_aprovador: obs,
          },
          'horaExtraService:solicitacoes_hora_extra'
        )
      )
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error(await motivoDeNaoDecidir(SEM_DECISAO));
    return data;
  },

  async excluir(id: string, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error, count } = await supabase
      .from('solicitacoes_hora_extra')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('empresa_id', empresaId);
    if (error) throw error;
    if (count === 0)
      throw new Error(await motivoDeNaoDecidir(`Nada foi excluído: a hora extra não existe mais, ${QUEM_DECIDE}`));
  },
};
