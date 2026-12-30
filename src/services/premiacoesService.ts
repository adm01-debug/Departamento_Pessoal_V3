import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { loggerService } from './loggerService';
import {
  getMockAuditoriaPremiacoes,
  getMockCampanhas,
  getMockCenariosRoi,
  getMockPagamentos,
} from '@/mocks/premiacoesMock';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import {
  premiacaoRegraSchema,
  cenarioRoiInputSchema,
  premiacaoRoiCenarioSchema,
} from '@/schemas/workflowsPremiacoesCnab';

/**
 * Período especial para pagamentos sem `data_pagamento` (nullable — não é
 * preenchida na aprovação nem na conciliação). Sem esta opção eles ficavam
 * invisíveis para qualquer mês selecionado no filtro de exportação.
 */
export const PERIODO_SEM_DATA = 'sem-data';

export interface CenarioROIInput {
  name: string;
  employees: number;
  avgSalary: number;
  bonusPercent: number;
  performanceLevel: number;
  retentionImpact: number;
  totalBudget: number;
  savings: number;
  roi: number;
}

export interface CenarioROIConfig {
  employees?: number;
  avgSalary?: number;
  bonusPercent?: number;
  performanceLevel?: number;
  retentionImpact?: number;
}

export interface CenarioROIResultados {
  totalBudget?: number;
  savings?: number;
  roi?: number;
}

export type CenarioROI = Omit<Tables<'premiacoes_roi_cenarios'>, 'configuracoes' | 'resultados'> & {
  configuracoes: CenarioROIConfig;
  resultados: CenarioROIResultados;
};

/**
 * O trigger `processar_auditoria_premiacao()` grava `TG_TABLE_NAME` em
 * `entidade_tipo` e `TG_OP` em `acao` (rebaseline 20260831, linha 7957), então a
 * trilha real chega como 'premiacoes_pagamentos'/'INSERT'. A UI fala
 * 'pagamento'/'criacao'. Sem normalizar, a aba Auditoria ficava sempre vazia
 * mesmo com eventos gravados (medido em produção: 11 linhas reais).
 */
const TIPO_ENTIDADE_AUDITORIA: Record<string, 'pagamento' | 'campanha' | 'regra'> = {
  pagamento: 'pagamento',
  pagamentos: 'pagamento',
  premiacoes_pagamentos: 'pagamento',
  campanha: 'campanha',
  campanhas: 'campanha',
  premiacoes_campanhas: 'campanha',
  regra: 'regra',
  regras: 'regra',
  premiacoes_regras: 'regra',
};

const ACAO_AUDITORIA: Record<string, string> = {
  INSERT: 'criacao',
  UPDATE: 'alteracao',
  DELETE: 'exclusao',
};

const normalizarTipoEntidadeAuditoria = (tipo: string | null): string | null =>
  TIPO_ENTIDADE_AUDITORIA[(tipo ?? '').toLowerCase()] ?? null;

const normalizarAcaoAuditoria = (acao: string | null): string | null =>
  ACAO_AUDITORIA[(acao ?? '').toUpperCase()] ?? acao;

export const premiacoesService = {
  async listarCampanhas(empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const mock = getMockCampanhas();
    if (mock) return mock as unknown as Tables<'premiacoes_campanhas'>[];
    let q = supabase.from('premiacoes_campanhas').select('*').order('created_at', { ascending: false });
    q = q.eq('empresa_id', empresaId);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  async listarRegras(campanhaId: string, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    // !inner validates campanhaId belongs to this empresa (prevents IDOR across tenants)
    const { data, error } = await supabase
      .from('premiacoes_regras')
      .select('*, meta:metas_okrs(*), campanha:premiacoes_campanhas!inner(empresa_id)')
      .eq('campanha_id', campanhaId)
      .eq('campanha.empresa_id', empresaId);
    if (error) throw error;
    return data || [];
  },

  async listarPagamentos(campanhaId: string | undefined, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    return this.buscarPagamentosTodos(campanhaId, empresaId);
  },

  // O bridge limita cada leitura a 100 linhas (default) e MAX_LIMIT=1000:
  // pagina em blocos de 1000 ordenados por id até esgotar, senão listas e
  // exports truncam silenciosamente empresas com muitos pagamentos.
  async buscarPagamentosTodos(campanhaId: string | undefined, empresaId: string, periodo?: string) {
    const PAGE = 1000;
    // !inner on campanha enables .eq() filtering on the embedded empresa_id column
    let q = supabase.from('premiacoes_pagamentos').select(`
      *,
      colaborador:colaboradores(nome_completo, salario_base),
      campanha:premiacoes_campanhas!inner(nome, empresa_id)
    `);

    if (campanhaId) q = q.eq('campanha_id', campanhaId);
    q = q.eq('campanha.empresa_id', empresaId);
    if (periodo === PERIODO_SEM_DATA) {
      // Vai por `.or()` e não `.is()`: o bridge deployado descarta filtros
      // {op:'is',value:null} — a correção no index.ts só vale após redeploy.
      // Filtros 'or' não passam pelo drop de null e 'data_pagamento.is.null'
      // é aceito pelo isSafeOrExpression.
      q = q.or('data_pagamento.is.null');
    } else if (periodo && /^\d{4}-\d{2}$/.test(periodo)) {
      // Período 'YYYY-MM' filtra por data_pagamento dentro do mês.
      const [ano, mes] = periodo.split('-').map(Number);
      const inicio = `${periodo}-01`;
      const fim = mes === 12 ? `${ano + 1}-01-01` : `${ano}-${String(mes + 1).padStart(2, '0')}-01`;
      q = q.gte('data_pagamento', inicio).lt('data_pagamento', fim);
    }

    const fetchPage = (offset: number) => q.order('id', { ascending: true }).range(offset, offset + PAGE - 1);
    type Page = Awaited<ReturnType<typeof fetchPage>>;

    // Dataset fictício (dev + VITE_PREMIACOES_MOCK=true): evita que telas e
    // testes dependam de premiacoes_pagamentos estar populada.
    const mock = getMockPagamentos();
    if (mock) {
      let out = mock;
      if (campanhaId) out = out.filter((p) => p.campanha_id === campanhaId);
      if (periodo === PERIODO_SEM_DATA) out = out.filter((p) => !p.data_pagamento);
      else if (periodo && /^\d{4}-\d{2}$/.test(periodo)) {
        out = out.filter((p) => (p.data_pagamento ?? '').startsWith(periodo));
      }
      return out as unknown as NonNullable<Page['data']>;
    }

    const rows: NonNullable<Page['data']> = [];
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await fetchPage(offset);
      if (error) throw error;
      if (data) rows.push(...data);
      if (!data || data.length < PAGE) break;
    }
    return rows;
  },

  async criarCampanha(d: TablesInsert<'premiacoes_campanhas'>) {
    const { data, error } = await supabase
      .from('premiacoes_campanhas')
      .insert(validateTablePayload('premiacoes_campanhas', d, 'premiacoesService:premiacoes_campanhas'))
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  /** Lança um rascunho (rascunho → ativo). 0 linhas = não é rascunho desta empresa ou sem permissão. */
  async lancarRascunhoCampanha(id: string, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('premiacoes_campanhas')
      .update({ status: 'ativo' })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .eq('status', 'rascunho')
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Rascunho não encontrado ou sem permissão para lançar.');
    return data[0];
  },

  /** Exclui um rascunho (as regras caem por ON DELETE CASCADE). Só apaga se ainda for rascunho e sem pagamentos. */
  async excluirRascunhoCampanha(id: string, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    // premiacoes_pagamentos.campanha_id também é ON DELETE CASCADE: confere no banco
    // (não na lista da tela, que pode estar carregando/falha) para não apagar pagamentos.
    const { data: pags, error: errPags } = await supabase
      .from('premiacoes_pagamentos')
      .select('id')
      .eq('campanha_id', id)
      .limit(1);
    if (errPags) throw errPags;
    if (pags && pags.length > 0) throw new Error('Rascunho já tem pagamentos vinculados e não pode ser excluído.');
    const { data, error } = await supabase
      .from('premiacoes_campanhas')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .eq('status', 'rascunho')
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new Error('Rascunho não encontrado ou sem permissão para excluir.');
  },

  async criarRegra(d: TablesInsert<'premiacoes_regras'>) {
    validateInput(premiacaoRegraSchema, d, 'premiacoes.criarRegra');
    const { data, error } = await supabase
      .from('premiacoes_regras')
      .insert(validateTablePayload('premiacoes_regras', d, 'premiacoesService:premiacoes_regras'))
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async atualizarStatusPagamento(
    id: string,
    status: string,
    empresaId: string,
    valorAprovado?: number,
    comentario?: string
  ) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data: original, error: fetchErr } = await supabase
      .from('premiacoes_pagamentos')
      .select('*, campanha:premiacoes_campanhas!inner(empresa_id)')
      .eq('id', id)
      .eq('campanha.empresa_id', empresaId)
      .single();
    if (fetchErr) throw fetchErr;

    const currentHistory = Array.isArray(original.historico_mudancas) ? original.historico_mudancas : [];

    const { data, error } = await supabase
      .from('premiacoes_pagamentos')
      .update(
        validateTablePayload(
          'premiacoes_pagamentos',
          {
            status,
            valor_aprovado: valorAprovado,
            historico_mudancas: [
              ...currentHistory,
              { status, data: new Date().toISOString(), comentario, user: 'current_user' },
            ],
          },
          'premiacoesService:premiacoes_pagamentos'
        )
      )
      .eq('id', id)
      .eq('campanha_id', original.campanha_id)
      .select()
      .single();

    if (error) throw error;

    if (status === 'rejeitado' || status === 'aprovado_financeiro') {
      await this.enviarNotificacaoCritica(`pagamento_${status}`, { id, status, valorAprovado });
    }

    return data;
  },

  async reconciliarFolha(id: string, valorFolha: number, empresaId: string, justificativa?: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data: original, error: fetchErr } = await supabase
      .from('premiacoes_pagamentos')
      .select('*, campanha:premiacoes_campanhas!inner(empresa_id)')
      .eq('id', id)
      .eq('campanha.empresa_id', empresaId)
      .single();
    if (fetchErr) throw fetchErr;

    const valorAprovado = Number(original.valor_aprovado || original.valor_calculado);
    const status_conciliacao = valorFolha === valorAprovado ? 'conciliado' : 'divergente';

    const currentHistory = Array.isArray(original.historico_mudancas) ? original.historico_mudancas : [];

    const { data, error } = await supabase
      .from('premiacoes_pagamentos')
      .update(
        validateTablePayload(
          'premiacoes_pagamentos',
          {
            valor_folha_real: valorFolha,
            status_conciliacao,
            justificativa_divergencia: justificativa,
            status: status_conciliacao === 'conciliado' ? 'pago' : 'divergente_em_revisao',
            historico_mudancas: [
              ...currentHistory,
              {
                status: status_conciliacao === 'conciliado' ? 'pago' : 'divergente_em_revisao',
                data: new Date().toISOString(),
                comentario: `Conciliação: ${status_conciliacao}. ${justificativa || ''}`,
                valor_folha: valorFolha,
                user: 'current_user',
              },
            ],
          },
          'premiacoesService:premiacoes_pagamentos'
        )
      )
      .eq('id', id)
      .eq('campanha_id', original.campanha_id)
      .select()
      .single();

    if (error) throw error;

    /* A trilha deste evento é gravada NO SERVIDOR, pelo gatilho
       `tr_auditoria_premiacoes_pagamentos` (SECURITY DEFINER), no mesmo UPDATE
       acima — inclusive a `justificativa_divergencia`, que entra no snapshot
       `dados_novos`. O insert que existia aqui nunca gravou nada: `authenticated`
       não tem GRANT de INSERT em `premiacoes_auditoria` (tabela append-only,
       com gatilhos que barram UPDATE e DELETE), então a chamada voltava 42501 —
       e o erro nem era lido, o que fazia a conciliação parecer auditada pelo
       cliente quando quem auditava era o banco. */

    if (status_conciliacao === 'divergente') {
      await this.enviarNotificacaoCritica('conciliacao_divergente', { id, valorAprovado, valorFolha, justificativa });
    }

    return data;
  },

  async listarAuditoria(entidadeId?: string, empresaId?: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const mock = getMockAuditoriaPremiacoes();
    if (mock) {
      // No dataset fictício não há RLS: todos os eventos pertencem à empresa
      // mock, inclusive os de campanha/regra (na produção os eventos de regra
      // passam pela campanha da regra para chegar ao tenant).
      const campanhaIds = new Set((getMockCampanhas() ?? []).map((c) => c.id));
      const pagamentoIds = new Set((getMockPagamentos() ?? []).map((p) => p.id));
      const filtrados = mock.filter((aud) => {
        if (entidadeId && aud.entidade_id !== entidadeId) return false;
        if (aud.entidade_tipo === 'pagamento') return pagamentoIds.has(aud.entidade_id);
        if (aud.entidade_tipo === 'campanha') return campanhaIds.has(aud.entidade_id);
        return true;
      });
      return filtrados as unknown as Tables<'premiacoes_auditoria'>[];
    }
    // premiacoes_auditoria é polimórfica (sem FK/coluna empresa_id): o embed
    // !inner via premiacoes_pagamentos nunca resolve. Query simples + filtro de
    // tenant no cliente pelos ids de pagamento da empresa.
    let q = supabase.from('premiacoes_auditoria').select('*').order('created_at', { ascending: false });
    if (entidadeId) q = q.eq('entidade_id', entidadeId);
    const { data, error } = await q;
    if (error) throw error;

    const pagamentos = await this.buscarPagamentosTodos(undefined, empresaId);
    const pagamentoIds = new Set(pagamentos.map((p) => p.id));

    const normalizados = (data || []).map((aud) => ({
      ...aud,
      entidade_tipo: normalizarTipoEntidadeAuditoria(aud.entidade_tipo) ?? aud.entidade_tipo,
      acao: normalizarAcaoAuditoria(aud.acao) ?? aud.acao,
    }));

    // Eventos de campanha só entram quando a campanha é da empresa: a tabela é
    // polimórfica e não tem coluna de tenant para filtrar no banco.
    const idsCampanha = [
      ...new Set(normalizados.filter((a) => a.entidade_tipo === 'campanha').map((a) => a.entidade_id as string)),
    ];
    let campanhaIds = new Set<string>();
    if (idsCampanha.length) {
      const { data: campanhas, error: erroCampanhas } = await supabase
        .from('premiacoes_campanhas')
        .select('id')
        .eq('empresa_id', empresaId)
        .in('id', idsCampanha);
      if (erroCampanhas) throw erroCampanhas;
      campanhaIds = new Set((campanhas ?? []).map((c) => c.id));
    }

    // Eventos de regra só entram quando a regra pertence a uma campanha da
    // empresa: o evento grava o id da regra e a regra não tem coluna de tenant.
    const idsRegra = [
      ...new Set(normalizados.filter((a) => a.entidade_tipo === 'regra').map((a) => a.entidade_id as string)),
    ];
    let regraIds = new Set<string>();
    if (idsRegra.length) {
      const { data: regras, error: erroRegras } = await supabase
        .from('premiacoes_regras')
        .select('id, campanha_id')
        .in('id', idsRegra);
      if (erroRegras) throw erroRegras;
      const campanhasDasRegras = [...new Set((regras ?? []).map((r) => r.campanha_id))];
      if (campanhasDasRegras.length) {
        const { data: campanhasValidas, error: erroCampanhasRegra } = await supabase
          .from('premiacoes_campanhas')
          .select('id')
          .eq('empresa_id', empresaId)
          .in('id', campanhasDasRegras);
        if (erroCampanhasRegra) throw erroCampanhasRegra;
        const campanhasDaEmpresa = new Set((campanhasValidas ?? []).map((c) => c.id));
        regraIds = new Set((regras ?? []).filter((r) => campanhasDaEmpresa.has(r.campanha_id)).map((r) => r.id));
      }
    }

    return normalizados.filter((aud) => {
      if (aud.entidade_tipo === 'pagamento') return pagamentoIds.has(aud.entidade_id as string);
      if (aud.entidade_tipo === 'campanha') return campanhaIds.has(aud.entidade_id as string);
      if (aud.entidade_tipo === 'regra') return regraIds.has(aud.entidade_id as string);
      return false;
    });
  },

  async exportarRelatorio(filtros: { empresaId?: string; periodo?: string }) {
    if (!filtros.empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    return this.buscarPagamentosTodos(undefined, filtros.empresaId, filtros.periodo);
  },

  async salvarCenarioROI(cenario: CenarioROIInput, empresaId: string) {
    if (!empresaId) throw new Error('empresaId é obrigatório');
    validateInput(cenarioRoiInputSchema, cenario, 'premiacoes.salvarCenarioROI');
    const row = {
      nome: cenario.name,
      configuracoes: {
        employees: cenario.employees,
        avgSalary: cenario.avgSalary,
        bonusPercent: cenario.bonusPercent,
        performanceLevel: cenario.performanceLevel,
        retentionImpact: cenario.retentionImpact,
      },
      resultados: {
        totalBudget: cenario.totalBudget,
        savings: cenario.savings,
        roi: cenario.roi,
      },
      snapshot_logs: {
        timestamp: new Date().toISOString(),
        version: '1.0',
      },
    } as TablesInsert<'premiacoes_roi_cenarios'>;
    validateInput(premiacaoRoiCenarioSchema, row, 'premiacoes.salvarCenarioROI:row');
    const { data, error } = await supabase
      .from('premiacoes_roi_cenarios')
      .insert(validateTablePayload('premiacoes_roi_cenarios', row, 'premiacoesService:premiacoes_roi_cenarios'))
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async excluirCenariosROI(ids: string[]) {
    // O bridge só aceita filtros `eq` em writes — `.in()` é rejeitado
    // (UNSUPPORTED_FILTER_FOR_WRITE), então deleta um a um.
    for (const id of ids) {
      const { error } = await supabase.from('premiacoes_roi_cenarios').delete().eq('id', id);
      if (error) throw error;
    }
  },

  async listarCenariosROI(empresaId: string): Promise<CenarioROI[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const mock = getMockCenariosRoi();
    if (mock) return mock as unknown as CenarioROI[];
    // Nota: premiacoes_roi_cenarios não tem coluna empresa_id (só user_id);
    // o isolamento é garantido pela RLS da tabela. Filtro removido (era inválido).
    const { data, error } = await supabase
      .from('premiacoes_roi_cenarios')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as CenarioROI[];
  },

  async enviarNotificacaoCritica(tipo: string, payload: Record<string, unknown>) {
    // Notification logged to audit trail in production
    if (import.meta.env.DEV) {
      console.log(`[Notification] ${tipo}:`, payload);
    }

    // Destinatários concretos: sem user_id a linha ficava invisível
    // (NotificacoesPage filtra pelo usuário autenticado). Resolve a empresa
    // via pagamento → campanha e notifica os admins/gestores/RH dela; sem
    // destinatário resolvido, insere com user_id null para manter a trilha.
    let destinatarios: string[] = payload.user_id ? [payload.user_id as string] : [];
    let empresaId: string | null = null;
    const pagamentoId = payload.id as string | undefined;
    if (destinatarios.length === 0 && pagamentoId) {
      const { data: pag } = await supabase
        .from('premiacoes_pagamentos')
        .select('campanha:premiacoes_campanhas!inner(empresa_id)')
        .eq('id', pagamentoId)
        .maybeSingle();
      empresaId = (pag as { campanha?: { empresa_id?: string } | null } | null)?.campanha?.empresa_id ?? null;
      if (empresaId) {
        // user_empresas/user_roles são denylisted — membership só via RPC.
        const { data: admins } = await supabase.rpc('get_empresa_admin_ids', { p_empresa_id: empresaId });
        destinatarios = [...new Set((admins ?? []).map((a) => a.user_id))];
      }
    }

    // Não espalhar `payload`: notificacoes não tem coluna metadata e chaves
    // arbitrárias (status, valorAprovado…) eram rejeitadas pelo PostgREST —
    // a notificação nunca era gravada. O contexto vai inteiro na mensagem.
    const base = {
      tipo: 'premiacao_critica',
      titulo: `Evento Crítico: ${tipo.replace('_', ' ').toUpperCase()}`,
      mensagem: `Ação detectada no módulo de premiações: ${JSON.stringify(payload)}`,
      entidade_tipo: (payload.entidade_tipo as string | null) ?? 'premiacao',
      entidade_id: (payload.id as string | null) ?? null,
      empresa_id: empresaId,
    };
    const linhas =
      destinatarios.length > 0 ? destinatarios.map((uid) => ({ ...base, user_id: uid })) : [{ ...base, user_id: null }];

    const { error } = await supabase
      .from('notificacoes')
      .insert(
        validateTablePayload('notificacoes', linhas as TablesInsert<'notificacoes'>[], 'premiacoesService:notificacoes')
      );

    if (error) loggerService.error('Erro ao registrar notificação crítica', { tipo, payload }, error as Error);
    return true;
  },
};
