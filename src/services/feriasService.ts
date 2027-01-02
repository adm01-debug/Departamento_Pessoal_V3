import type { ListOptions, ListResponse } from './baseService';
import { BaseService } from './baseService';
import type { Ferias } from '@/types/entities';
import { supabase, type QueryBuilderType } from '@/integrations/supabase/client';
import type { Insertable, Tables, Updatable } from '@/integrations/supabase/database.types';
import { encodeCursor, parseCursor } from '@/lib/cursor';
import { feriasSchema } from '@/schemas/ferias';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import { loggerService } from './loggerService';
import { workflowService } from './workflowService';
import { ehPontoIncompleto, gravarReciboFerias, type HorasSemPonto, type ReciboFerias } from './reciboFeriasService';

type PeriodoAquisitivo = Tables<'periodos_aquisitivos'>;
type PeriodoAquisitivoInsert = Insertable<'periodos_aquisitivos'>;
type PeriodoAquisitivoUpdate = Updatable<'periodos_aquisitivos'>;
type FeriasAprovacoesLog = Tables<'ferias_aprovacoes_log'>;
type FeriasUso = Pick<Tables<'ferias'>, 'periodo_aquisitivo_id' | 'dias_gozo' | 'dias_abono' | 'status'>;

class FeriasService extends BaseService<Ferias> {
  constructor() {
    super('ferias', {
      searchColumn: 'colaborador_nome',
      defaultOrderBy: 'data_inicio',
    });
  }

  /**
   * Etapa 138: colaborador desligado não pode ter férias agendadas, aprovadas
   * ou calculadas — o vínculo já acabou. 'afastado' passa (pode estar em
   * licença e ainda assim ter férias em trâmite); só 'desligado' bloqueia.
   */
  private async exigirVinculoAtivo(colaboradorId: string, empresaId: string): Promise<void> {
    const { data, error } = await supabase
      .from('colaboradores')
      .select('status')
      .eq('id', colaboradorId)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Colaborador não encontrado.');
    if (data.status === 'desligado') {
      throw new Error('Colaborador desligado: não é possível agendar, aprovar ou calcular férias para ele.');
    }
  }

  /** Mesma checagem da etapa 138, a partir do id da solicitação de férias. */
  private async exigirVinculoAtivoDaSolicitacao(feriasId: string, empresaId: string): Promise<void> {
    const { data, error } = (await (this.getQuery().select('colaborador_id') as unknown as QueryBuilderType)
      .eq('id', feriasId)
      .eq('empresa_id', empresaId)
      .maybeSingle()) as { data: { colaborador_id: string } | null; error: unknown };
    if (error) throw error;
    if (!data) throw new Error('Solicitação de férias não encontrada.');
    await this.exigirVinculoAtivo(data.colaborador_id, empresaId);
  }

  async criar(payload: Record<string, unknown>): Promise<Ferias> {
    validateInput(feriasSchema, payload, 'feriasService.criar');
    const colaboradorId = payload.colaborador_id as string | undefined;
    const empresaIdCriar = payload.empresa_id as string | undefined;
    if (colaboradorId && empresaIdCriar) {
      await this.exigirVinculoAtivo(colaboradorId, empresaIdCriar);
    }
    const ferias = await super.criar(payload);

    // §4.29 — gatilho real do motor de workflow: com definição ATIVA do tipo
    // 'ferias' na empresa, inicia a execução da cadeia de aprovação. Sem
    // definição ativa, executarPorTipo retorna null e o fluxo não muda.
    // Best-effort: falha na engine não pode derrubar a solicitação já criada.
    try {
      const empresaId = ferias.empresa_id ?? (payload.empresa_id as string | undefined);
      const { data: auth } = await supabase.auth.getUser();
      await workflowService.executarPorTipo('ferias', ferias.id, empresaId, auth.user?.id ?? null, {
        colaborador_id: ferias.colaborador_id,
        data_inicio: ferias.data_inicio,
        data_fim: ferias.data_fim,
        dias_gozo: ferias.dias_gozo,
      });
    } catch (e) {
      void loggerService.error(
        'Falha ao iniciar workflow de aprovação da solicitação de férias',
        { ferias_id: ferias.id },
        e as Error
      );
    }

    return ferias;
  }

  async atualizar(id: string, payload: Record<string, unknown>, empresaId: string): Promise<Ferias> {
    validateInput(feriasSchema, payload, 'feriasService.atualizar');
    return super.atualizar(id, payload, empresaId);
  }

  async listar(options: ListOptions = {}): Promise<ListResponse<Ferias>> {
    const { filters, search, page, pageSize } = options;
    const empId = filters?.empresa_id as string | undefined;
    const status = filters?.status as string | undefined;
    const res = await this.listSolicitacoes(empId as string, { page, limit: pageSize, search, status });
    return { data: res.data, total: res.count };
  }

  /**
   * Lista solicitações de férias com suporte a cursor-based pagination
   * P1-020: substitui offset por keyset para melhor performance em tabelas grandes
   *
   * @param empresaId - ID da empresa (obrigatório para tenant isolation)
   * @param params - Parâmetros de paginação
   * @param params.cursor - Cursor para paginação (formato: base64 encoded)
   * @param params.limit - Quantidade de registros por página (default: 20)
   * @param params.page - Número da página (para backward compatibility, usa offset se cursor não fornecido)
   * @param params.search - Busca por nome do colaborador
   * @param params.status - Filtro por status
   */
  async listSolicitacoes(
    empresaId: string,
    params?: {
      page?: number;
      limit?: number;
      cursor?: string;
      search?: string;
      status?: string;
    }
  ): Promise<{ data: Ferias[]; count: number; nextCursor: string | null; hasMore: boolean }> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    const { page = 1, limit = 20, cursor, search, status } = params || {};
    const effectiveLimit = limit + 1; // Pegamos 1 a mais para saber se há mais páginas

    let query = this.getQuery().select('*, colaborador:colaboradores!inner(nome_completo, foto_url)', {
      count: 'exact',
    });

    query = query.eq('empresa_id', empresaId);
    if (status && status !== 'all') query = query.eq('status', status);

    if (search && search.length >= 3) {
      const escapedSearch = search.replace(/[%_\\]/g, '\\$&');
      query = query.ilike('colaborador.nome_completo', `%${escapedSearch}%`);
    }

    // Cursor-based pagination (preferido) ou offset-based (backward compatibility)
    if (cursor) {
      const parsed = parseCursor(cursor);
      if (parsed && parsed.column === 'id') {
        query = query.gt('id', parsed.value as string);
      }
      query = query.order('id', { ascending: true }).limit(effectiveLimit);
    } else {
      // Offset-based para backward compatibility
      const from = (page - 1) * limit;
      const to = from + limit - 1;
      query = query.order('id', { ascending: false }).range(from, to);
    }

    const { data, error, count } = await query;

    if (error) throw error;

    const resultData = (data as Ferias[]) || [];
    const hasMore = resultData.length > limit;
    const returnData = hasMore ? resultData.slice(0, limit) : resultData;

    // Calcula próximo cursor (ID do último item)
    const nextCursor =
      hasMore && returnData.length > 0 ? encodeCursor('id', returnData[returnData.length - 1].id, 'after') : null;

    return {
      data: returnData,
      count: count || 0,
      nextCursor,
      hasMore,
    };
  }

  async getAprovacoesLog(feriasId: string): Promise<FeriasAprovacoesLog[]> {
    const { data, error } = await supabase
      .from('ferias_aprovacoes_log')
      .select('*')
      .eq('ferias_id', feriasId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  async criarPeriodoAquisitivo(d: PeriodoAquisitivoInsert): Promise<PeriodoAquisitivo | null> {
    const { data, error } = await supabase
      .from('periodos_aquisitivos')
      .insert(validateTablePayload('periodos_aquisitivos', d, 'feriasService:periodos_aquisitivos'))
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async atualizarPeriodoAquisitivo(
    id: string,
    d: PeriodoAquisitivoUpdate,
    empresaId: string
  ): Promise<PeriodoAquisitivo | null> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await (supabase.from('periodos_aquisitivos') as unknown as QueryBuilderType)
      .update(validateTablePayload('periodos_aquisitivos', d, 'feriasService:periodos_aquisitivos'))
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data as PeriodoAquisitivo | null;
  }

  async excluirPeriodoAquisitivo(id: string, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error } = await (supabase.from('periodos_aquisitivos') as unknown as QueryBuilderType)
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);
    if (error) throw error;
  }

  async enviarContabilidade(id: string, empresaId: string, userId?: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error } = await this.getQuery()
      .update({
        enviado_contabilidade: true,
        enviado_contabilidade_em: new Date().toISOString(),
        enviado_contabilidade_por: userId || null,
      })
      .eq('id', id)
      .eq('empresa_id', empresaId);
    if (error) throw error;
  }

  async aprovar(id: string, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    await this.exigirVinculoAtivoDaSolicitacao(id, empresaId);
    const { error } = await this.getQuery().update({ status: 'aprovada' }).eq('id', id).eq('empresa_id', empresaId);
    if (error) throw error;
  }

  async aprovarGestor(id: string, empresaId: string, userId?: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    await this.exigirVinculoAtivoDaSolicitacao(id, empresaId);
    const { error } = await this.getQuery()
      .update({
        status_aprovacao_gestor: 'aprovado',
        aprovado_gestor: true,
        aprovado_gestor_em: new Date().toISOString(),
        aprovado_gestor_por: userId || null,
      })
      .eq('id', id)
      .eq('empresa_id', empresaId);
    if (error) throw error;
  }

  async aprovarRH(
    id: string,
    empresaId: string,
    userId?: string,
    horasSemPonto?: HorasSemPonto
  ): Promise<ReciboFerias> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    // Etapa 315: a cadeia é gestor → RH. Sem esta leitura, o RH conclui a
    // solicitação pulando o gestor, e o registro fica aprovado sem rastro de
    // quem deveria ter aprovado antes.
    const { data: atual, error: erroLeitura } = (await (
      this.getQuery().select(
        'aprovado_gestor, status, colaborador_id, periodo_aquisitivo_id, salario_base, dias_gozo, dias_abono, data_inicio, pagamento_confirmado_em'
      ) as unknown as QueryBuilderType
    )
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .maybeSingle()) as {
      data: Pick<
        Tables<'ferias'>,
        | 'aprovado_gestor'
        | 'colaborador_id'
        | 'periodo_aquisitivo_id'
        | 'salario_base'
        | 'dias_gozo'
        | 'dias_abono'
        | 'data_inicio'
        | 'pagamento_confirmado_em'
      > | null;
      error: unknown;
    };
    if (erroLeitura) throw erroLeitura;
    if (!atual) throw new Error('Solicitação de férias não encontrada.');
    if (!atual.aprovado_gestor) {
      throw new Error(
        'Falta a aprovação do gestor: as férias precisam ser aprovadas pelo gestor antes da aprovação final do RH.'
      );
    }
    // Etapa 138: colaborador pode ter sido desligado entre a aprovação do
    // gestor e a do RH.
    await this.exigirVinculoAtivo(atual.colaborador_id, empresaId);
    // O recibo pode ter nascido só com o salário-base (pedido do gestor ou antigo). Sem
    // calcular aqui, a pessoa receberia sem a média de horas extras.
    let recibo: ReciboFerias = {};
    if (!atual.pagamento_confirmado_em) {
      try {
        recibo = await gravarReciboFerias(id, atual, horasSemPonto);
      } catch (e) {
        // Faltando meses de ponto, o RH decide: a tela pede as horas e não aprova.
        if (ehPontoIncompleto(e)) throw e;
        void loggerService.error('Recibo de férias não calculado na aprovação', { ferias_id: id }, e as Error);
        throw new Error('Férias não aprovadas: o recibo não pôde ser calculado. Tente de novo em instantes.', {
          cause: e,
        });
      }
    }
    const { error } = await this.getQuery()
      .update({
        status_aprovacao_rh: 'aprovado',
        aprovado_rh: true,
        aprovado_rh_em: new Date().toISOString(),
        aprovado_rh_por: userId || null,
        status: 'aprovada',
      })
      .eq('id', id)
      .eq('empresa_id', empresaId);
    if (error) throw error;
    return recibo;
  }

  async listPeriodosAquisitivos(colaboradorId: string, empresaId: string): Promise<PeriodoAquisitivo[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await (supabase.from('periodos_aquisitivos') as unknown as QueryBuilderType)
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', empresaId)
      .order('data_inicio', { ascending: false });
    if (error) throw error;
    return (data as PeriodoAquisitivo[]) || [];
  }

  /** Férias não canceladas do colaborador (mesmo critério de validar_split_ferias), para saldo por período. */
  async listarUsoPorColaborador(colaboradorId: string, empresaId: string): Promise<FeriasUso[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await (supabase.from('ferias') as unknown as QueryBuilderType)
      .select('periodo_aquisitivo_id, dias_gozo, dias_abono, status')
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', empresaId)
      .not('cancelado', 'is', true);
    if (error) throw error;
    return (data as FeriasUso[]) || [];
  }

  async rejeitar(id: string, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error } = await this.getQuery().update({ status: 'rejeitada' }).eq('id', id).eq('empresa_id', empresaId);
    if (error) throw error;
  }

  async cancelar(id: string, empresaId: string, userId?: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error } = await this.getQuery()
      .update({
        cancelado: true,
        cancelado_em: new Date().toISOString(),
        cancelado_por: userId || null,
        status: 'cancelada',
      })
      .eq('id', id)
      .eq('empresa_id', empresaId);
    if (error) throw error;
  }
}

export const feriasService = new FeriasService();
