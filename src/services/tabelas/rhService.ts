import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import {
  onboardingTemplateSchema,
  onboardingTemplateTarefaSchema,
  onboardingColaboradorSchema,
} from '@/schemas/referencias';

type OnboardingTemplateRow = Tables<'onboarding_templates'>;
type OnboardingTemplateTarefaRow = Tables<'onboarding_template_tarefas'>;
type OnboardingColaboradorRow = Tables<'onboarding_colaborador'>;
type OnboardingTarefaRow = Tables<'onboarding_tarefas'>;
type TreinamentoParticipanteRow = Tables<'treinamento_participantes'>;
/** Linha de participante com a turma embutida — o que `listarPorColaborador`
 * realmente devolve (o select já traz o join). */
export type TreinamentoParticipanteComTurma = TreinamentoParticipanteRow & {
  treinamento: Pick<Tables<'treinamentos'>, 'nome' | 'descricao' | 'data' | 'carga_horaria'> | null;
};

export const onboardingService = {
  listarTemplates: async (empresaId?: string): Promise<OnboardingTemplateRow[]> => {
    let q = supabase.from('onboarding_templates').select('*').order('created_at', { ascending: false });
    if (empresaId) q = q.eq('empresa_id', empresaId);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  criarTemplate: async (d: TablesInsert<'onboarding_templates'>): Promise<OnboardingTemplateRow | null> => {
    validateInput(onboardingTemplateSchema, d, 'onboarding.criarTemplate');
    const { data, error } = await supabase
      .from('onboarding_templates')
      .insert(validateTablePayload('onboarding_templates', d, 'rhService:onboarding_templates'))
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  listarTemplateTarefas: async (templateId: string): Promise<OnboardingTemplateTarefaRow[]> => {
    const { data, error } = await supabase
      .from('onboarding_template_tarefas')
      .select('*')
      .eq('template_id', templateId)
      .order('ordem');
    if (error) throw error;
    return data || [];
  },
  criarTemplateTarefa: async (d: TablesInsert<'onboarding_template_tarefas'>) => {
    validateInput(onboardingTemplateTarefaSchema, d, 'onboarding.criarTemplateTarefa');
    const { error } = await supabase
      .from('onboarding_template_tarefas')
      .insert(validateTablePayload('onboarding_template_tarefas', d, 'rhService:onboarding_template_tarefas'));
    if (error) throw error;
  },
  listarColaboradores: async (empresaId?: string): Promise<OnboardingColaboradorRow[]> => {
    let q = supabase
      .from('onboarding_colaborador')
      .select('*, colaborador:colaboradores_publicos(nome_completo)')
      .order('created_at', { ascending: false });
    if (empresaId) q = q.eq('empresa_id', empresaId);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  // Dossiê → Desenvolvimento: o onboarding de UM colaborador. `listarColaboradores`
  // acima só recorta por empresa, não por colaborador.
  buscarPorColaborador: async (colaboradorId: string, empresaId: string): Promise<OnboardingColaboradorRow | null> => {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('onboarding_colaborador')
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) throw error;
    return data?.[0] ?? null;
  },
  iniciarOnboarding: async (d: TablesInsert<'onboarding_colaborador'>): Promise<OnboardingColaboradorRow | null> => {
    validateInput(onboardingColaboradorSchema, d, 'onboarding.iniciarOnboarding');
    const { data, error } = await supabase
      .from('onboarding_colaborador')
      .insert(validateTablePayload('onboarding_colaborador', d, 'rhService:onboarding_colaborador'))
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  listarTarefas: async (onboardingId: string): Promise<OnboardingTarefaRow[]> => {
    const { data, error } = await supabase
      .from('onboarding_tarefas')
      .select('*')
      .eq('onboarding_id', onboardingId)
      .order('ordem');
    if (error) throw error;
    return data || [];
  },
  concluirTarefa: async (onboardingId: string, id: string) => {
    if (!onboardingId) throw new Error('onboarding_id obrigatório para isolamento de tenant');
    const { error } = await supabase
      .from('onboarding_tarefas')
      .update(
        validateTablePayload(
          'onboarding_tarefas',
          { concluida: true, data_conclusao: new Date().toISOString() },
          'rhService:onboarding_tarefas'
        )
      )
      .eq('id', id)
      .eq('onboarding_id', onboardingId);
    if (error) throw error;
  },
};

export const treinamentoParticipantesService = {
  listar: async (treinamentoId?: string): Promise<TreinamentoParticipanteRow[]> => {
    let q = supabase
      .from('treinamento_participantes')
      .select('*, colaborador:colaboradores_publicos(nome_completo)')
      .order('created_at', { ascending: false });
    if (treinamentoId) q = q.eq('treinamento_id', treinamentoId);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  registrarPresenca: async (treinamentoId: string, id: string) => {
    if (!treinamentoId) throw new Error('treinamento_id obrigatório para isolamento de tenant');
    const { error } = await supabase
      .from('treinamento_participantes')
      .update(
        validateTablePayload('treinamento_participantes', { presente: true }, 'rhService:treinamento_participantes')
      )
      .eq('id', id)
      .eq('treinamento_id', treinamentoId);
    if (error) throw error;
  },
  // Dossiê → Desenvolvimento: treinamentos de UM colaborador. `listar` acima só
  // filtra por turma (`treinamento_id`), não por colaborador.
  listarPorColaborador: async (colaboradorId: string): Promise<TreinamentoParticipanteComTurma[]> => {
    const { data, error } = await supabase
      .from('treinamento_participantes')
      .select('*, treinamento:treinamentos(nome, descricao, data, carga_horaria)')
      .eq('colaborador_id', colaboradorId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as unknown as TreinamentoParticipanteComTurma[]) || [];
  },
};
