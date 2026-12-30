import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { validateTablePayload } from '@/schemas/validate';

export type Feriado = Tables<'feriados'>;

/** `empresa_id` nulo = feriado nacional, vale para todas as empresas. */
const ehDoEscopo = (empresaId: string) => (f: { empresa_id: string | null }) =>
  f.empresa_id === null || f.empresa_id === empresaId;

/**
 * ponto-jorn-0023: regra de feriados em um só lugar. Antes a página montava o
 * SQL, e a folha (`calculoLoteService`) reimplementava o filtro "própria +
 * nacional" — duas cópias da mesma regra, que é o que define o DSR do mês.
 */
export const feriadoService = {
  /** Feriados da empresa somados aos nacionais, em ordem de data. */
  async listar(empresaId: string | null): Promise<Feriado[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('feriados')
      .select('*')
      .or(`empresa_id.eq.${empresaId},empresa_id.is.null`)
      .order('data');
    if (error) throw error;
    return data ?? [];
  },

  /** Feriados do período com o lugar onde valem, para o descanso remunerado. `empresaId` nulo = só nacionais. */
  async listarNoPeriodo(
    empresaId: string | null,
    dataInicio: string,
    dataFim: string
  ): Promise<Pick<Feriado, 'data' | 'uf' | 'cidade'>[]> {
    const { data, error } = await supabase
      .from('feriados')
      .select('data, uf, cidade, empresa_id')
      .gte('data', dataInicio)
      .lte('data', dataFim);
    if (error) throw error;
    const escopo = empresaId ? ehDoEscopo(empresaId) : (f: { empresa_id: string | null }) => f.empresa_id === null;
    return (data ?? []).filter(escopo).map(({ data: dia, uf, cidade }) => ({ data: dia, uf, cidade }));
  },

  async criar(d: Omit<TablesInsert<'feriados'>, 'empresa_id'>, empresaId: string): Promise<void> {
    const payload = validateTablePayload('feriados', { ...d, empresa_id: empresaId }, 'feriadoService:criar');
    const { error } = await supabase.from('feriados').insert(payload);
    if (error) throw error;
  },

  async atualizar(id: string, d: TablesUpdate<'feriados'>, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const payload = validateTablePayload('feriados', d, 'feriadoService:atualizar');
    const { error } = await supabase.from('feriados').update(payload).eq('id', id).eq('empresa_id', empresaId);
    if (error) throw error;
  },

  async excluir(id: string, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error } = await supabase.from('feriados').delete().eq('id', id).eq('empresa_id', empresaId);
    if (error) throw error;
  },
};
