import { supabase } from '@/integrations/supabase/client';
import type { Insertable, Tables, Updatable } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
import { lerTodasAsPaginas, type RespostaPagina } from '@/lib/paginacao';

export type LgpdConsentimentoComColaborador = Tables<'lgpd_consentimentos'> & {
  colaborador: { nome_completo: string } | null;
};
export type LgpdSolicitacaoComColaborador = Tables<'lgpd_solicitacoes'> & {
  colaborador: { nome_completo: string } | null;
};

/** Regra de expurgo de log lida por `run_lgpd_purge`. Configuração global (sem
 * `empresa_id`): o isolamento é a policy `Admins gerenciam retencao de logs`,
 * que exige `has_role(auth.uid(), 'admin')` para ler e escrever. */
export type LgpdRegraRetencao = Tables<'lgpd_retencao_logs'>;

export const lgpdService = {
  /** `colaboradorId` opcional: o Dossiê pede só os consentimentos de um
   * colaborador, em vez de trazer os da empresa inteira para filtrar na tela. */
  async listarConsentimentos(empresaId: string, colaboradorId?: string): Promise<LgpdConsentimentoComColaborador[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    let q = supabase
      .from('lgpd_consentimentos')
      .select('*, colaborador:colaboradores(nome_completo)')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    if (colaboradorId) q = q.eq('colaborador_id', colaboradorId);
    // Etapa 250: sem range o histórico parava em 1000 consentimentos sem erro.
    return lerTodasAsPaginas<LgpdConsentimentoComColaborador>(
      (inicio, fim) => q.range(inicio, fim) as unknown as PromiseLike<RespostaPagina<LgpdConsentimentoComColaborador>>,
      'consentimentos LGPD',
    );
  },

  async criarConsentimento(d: Insertable<'lgpd_consentimentos'>): Promise<Tables<'lgpd_consentimentos'>> {
    const { data, error } = await supabase
      .from('lgpd_consentimentos')
      .insert(validateTablePayload('lgpd_consentimentos', d, 'lgpdService:lgpd_consentimentos'))
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de consentimento foi retornado.');
    return data;
  },

  async revogarConsentimento(id: string, empresaId: string): Promise<Tables<'lgpd_consentimentos'>> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('lgpd_consentimentos')
      .update(
        validateTablePayload(
          'lgpd_consentimentos',
          { aceito: false, revogado_em: new Date().toISOString() },
          'lgpdService:lgpd_consentimentos'
        )
      )
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de consentimento foi retornado.');
    return data;
  },

  async listarSolicitacoes(empresaId: string): Promise<LgpdSolicitacaoComColaborador[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    const q = supabase
      .from('lgpd_solicitacoes')
      .select('*, colaborador:colaboradores(nome_completo)')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
    // Etapa 250: sem range o histórico parava em 1000 solicitações sem erro.
    return lerTodasAsPaginas<LgpdSolicitacaoComColaborador>(
      (inicio, fim) => q.range(inicio, fim) as unknown as PromiseLike<RespostaPagina<LgpdSolicitacaoComColaborador>>,
      'solicitações LGPD',
    );
  },

  async criarSolicitacao(d: Insertable<'lgpd_solicitacoes'>): Promise<Tables<'lgpd_solicitacoes'>> {
    const { data, error } = await supabase
      .from('lgpd_solicitacoes')
      .insert(validateTablePayload('lgpd_solicitacoes', d, 'lgpdService:lgpd_solicitacoes'))
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de solicitação LGPD foi retornado.');
    return data;
  },

  async listarRegrasRetencao(): Promise<LgpdRegraRetencao[]> {
    const { data, error } = await supabase
      .from('lgpd_retencao_logs')
      .select('*')
      .order('ativo', { ascending: false })
      .order('tabela', { ascending: true });
    if (error) throw error;
    return (data as LgpdRegraRetencao[] | null) || [];
  },

  /** `updated_at` fica de fora: o gatilho `trg_lgpd_retencao_logs_updated_at`
   * já carimba a hora no banco. */
  async atualizarRegraRetencao(
    id: string,
    d: Pick<Updatable<'lgpd_retencao_logs'>, 'dias' | 'ativo' | 'observacao'>
  ): Promise<LgpdRegraRetencao> {
    const { data, error } = await supabase
      .from('lgpd_retencao_logs')
      .update(validateTablePayload('lgpd_retencao_logs', d, 'lgpdService:lgpd_retencao_logs'))
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('A regra de retenção não foi atualizada — exige perfil de administrador.');
    return data;
  },

  async atualizarSolicitacao(
    id: string,
    d: Updatable<'lgpd_solicitacoes'>,
    empresaId: string
  ): Promise<Tables<'lgpd_solicitacoes'>> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('lgpd_solicitacoes')
      .update(validateTablePayload('lgpd_solicitacoes', d, 'lgpdService:lgpd_solicitacoes'))
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de solicitação LGPD foi retornado.');
    return data;
  },
};
