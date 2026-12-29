import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { pontoAuditService } from './pontoAuditService';
import { validateTablePayload } from '@/schemas/validate';
import { motivoDeNaoDecidir, QUEM_DECIDE } from '@/utils/quemDecide';

type BatidaPonto = Tables<'batidas_ponto'>;
type PeriodoPonto = Tables<'periodos_ponto'>;
type BatidaComColaborador = BatidaPonto & {
  colaborador: Pick<Tables<'colaboradores'>, 'nome_completo' | 'foto_url'> | null;
};
/** Lançamento feito pelo RH ou pelo gestor: data e hora escolhidas exigem motivo. */
export type LancamentoDeBatida = Pick<BatidaPonto, 'colaborador_id' | 'empresa_id' | 'data' | 'hora' | 'tipo'> & {
  motivo_ajuste: string;
};
/** A batida corrigida continua guardada e não conta no dia. */
const queContam = <T extends BatidaPonto>(batidas: T[]) => batidas.filter((b) => !b.desconsiderada_em);

const recusaDeCorrecao = async <E extends { message: string }>(error: E) =>
  error.message.startsWith('Sem permissão para corrigir')
    ? new Error(await motivoDeNaoDecidir(`Você não pode corrigir esta batida: ${QUEM_DECIDE}`))
    : error;

export const batidasPontoService = {
  async listar(
    colaboradorId: string,
    dataInicio?: string,
    dataFim?: string,
    empresaId?: string
  ): Promise<BatidaPonto[]> {
    if (empresaId !== undefined && !empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    let q = supabase.from('batidas_ponto').select('*').eq('colaborador_id', colaboradorId).order('data').order('ordem');
    if (empresaId) q = q.eq('empresa_id', empresaId);
    if (dataInicio) q = q.gte('data', dataInicio);
    if (dataFim) q = q.lte('data', dataFim);
    const { data, error } = await q;
    if (error) throw error;
    return queContam((data || []) as unknown as BatidaPonto[]);
  },
  async listarPorData(data: string, empresaId: string): Promise<BatidaComColaborador[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    let q = supabase
      .from('batidas_ponto')
      .select('*, colaborador:colaboradores_publicos!batidas_ponto_colaborador_id_fkey(nome_completo, foto_url)')
      .eq('data', data)
      .order('ordem');
    q = q.eq('empresa_id', empresaId);
    const { data: result, error } = await q;
    if (error) throw error;
    return queContam((result || []) as unknown as BatidaComColaborador[]);
  },
  /**
   * Batidas de um INTERVALO de datas locais (`yyyy-MM-dd`), com o colaborador
   * embutido — usado pelo painel de Geofencing, que precisa do período inteiro
   * (e não só do dia) para calcular conformidade, faixas de distância e a
   * comparação com o período anterior.
   */
  async listarPorPeriodo(empresaId: string, dataInicio: string, dataFim: string): Promise<BatidaComColaborador[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!dataInicio || !dataFim) throw new Error('intervalo de datas obrigatório para listar batidas');

    const { data: result, error } = await supabase
      .from('batidas_ponto')
      .select('*, colaborador:colaboradores_publicos!batidas_ponto_colaborador_id_fkey(nome_completo, foto_url)')
      .eq('empresa_id', empresaId)
      .gte('data', dataInicio)
      .lte('data', dataFim)
      .order('data')
      .order('hora');
    if (error) throw error;
    return queContam((result || []) as unknown as BatidaComColaborador[]);
  },
  async registrar(d: LancamentoDeBatida): Promise<BatidaPonto> {
    const { data, error } = await supabase.rpc('registrar_batida_ponto', {
      p_colaborador_id: d.colaborador_id,
      p_empresa_id: d.empresa_id,
      p_data: d.data,
      p_hora: d.hora,
      p_tipo: d.tipo,
      p_metadata: { motivo_ajuste: d.motivo_ajuste },
    });
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de batida de ponto foi retornado.');
    return data as unknown as BatidaPonto;
  },
  /** Corrige hora ou tipo. O banco guarda a original, quem corrigiu e o motivo. */
  async ajustar(id: string, d: { hora?: string; tipo?: string; motivo: string }): Promise<BatidaPonto> {
    const { data, error } = await supabase.rpc('corrigir_batida_ponto', {
      p_batida_id: id,
      p_motivo: d.motivo,
      p_hora: d.hora,
      p_tipo: d.tipo,
    });
    if (error) throw await recusaDeCorrecao(error);
    if (!data) throw new Error('Nenhum registro de batida de ponto foi retornado.');
    return data as unknown as BatidaPonto;
  },
  /** Batida não se apaga: ela deixa de contar no dia e continua guardada. */
  async excluir(id: string, motivo: string): Promise<void> {
    const { error } = await supabase.rpc('corrigir_batida_ponto', { p_batida_id: id, p_motivo: motivo });
    if (error) throw await recusaDeCorrecao(error);
  },
  async fecharPeriodo(empresaId: string, dataInicio: string, dataFim: string): Promise<PeriodoPonto> {
    // periodos_ponto é um calendário GLOBAL de competências (sem empresa_id):
    // um registro 'fechado' vale para todas as empresas. O período gravado é
    // sempre a competência inteira do mês de data_inicio — um recorte (ex.: um
    // dia) não pode ser gravado como período porque sugeriria fechamento
    // parcial. Callers que passam um filtro qualquer (ex.: hoje–hoje) fecham a
    // competência corrente.
    const ini = new Date(`${dataInicio}T00:00:00Z`);
    const competencia = dataInicio.slice(0, 7);
    const inicioMes = `${competencia}-01`;
    const ultimoDia = new Date(Date.UTC(ini.getUTCFullYear(), ini.getUTCMonth() + 1, 0)).getUTCDate();
    const fimMes = `${competencia}-${String(ultimoDia).padStart(2, '0')}`;

    const { data, error } = await supabase
      .from('periodos_ponto')
      .insert(
        validateTablePayload(
          'periodos_ponto',
          {
            competencia,
            data_inicio: inicioMes,
            data_fim: fimMes,
            status: 'fechado',
            fechado_em: new Date().toISOString(),
          } as unknown as TablesInsert<'periodos_ponto'>,
          'batidasPontoService:periodos_ponto'
        )
      )
      .select()
      .single();

    if (error) throw error;

    await pontoAuditService.logMassAction(empresaId, 'FECHAMENTO_PERIODO', { dataInicio, dataFim });
    return data as unknown as PeriodoPonto;
  },
};
