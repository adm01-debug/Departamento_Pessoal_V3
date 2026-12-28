import { supabase } from '@/integrations/supabase/client';
import type { Tables, Insertable } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';

type SolicitacaoComColaborador = Tables<'solicitacoes_hora_extra'> & {
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo'> | null;
};

// O banco não muda a linha quando quem decide é a própria pessoa: a regra é a do ajuste de ponto.
const SEM_DECISAO =
  'Esta hora extra não pode ser decidida por você: já foi decidida ou é a sua. A sua quem decide é o RH.';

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
    if (!data) throw new Error(SEM_DECISAO);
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
    if (!data) throw new Error(SEM_DECISAO);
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
    if (count === 0) throw new Error('Nada foi excluído: quem exclui a sua hora extra é o RH.');
  },
};
