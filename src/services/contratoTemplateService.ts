import { supabase } from '@/integrations/supabase/client';
import type { Database, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { validateTablePayload } from '@/schemas/validate';
import { parseDateLocalISO } from '@/utils/dateLocal';

type Functions = Database['public']['Functions'];

export type TipoContrato =
  | 'clt_indeterminado'
  | 'clt_experiencia'
  | 'clt_determinado'
  | 'estagio'
  | 'pj'
  | 'temporario'
  | 'intermitente'
  | 'jovem_aprendiz';

export const TIPO_CONTRATO_LABELS: Record<TipoContrato, string> = {
  clt_indeterminado: 'CLT — Prazo Indeterminado',
  clt_experiencia: 'CLT — Experiência (45+45)',
  clt_determinado: 'CLT — Prazo Determinado',
  estagio: 'Estágio (Lei 11.788/2008)',
  pj: 'Prestação de Serviços (PJ)',
  temporario: 'Temporário (Lei 6.019/74)',
  intermitente: 'Intermitente (CLT Art. 452-A)',
  jovem_aprendiz: 'Jovem Aprendiz (Lei 10.097/2000)',
};

/**
 * Limite legal de duração TOTAL do contrato (`data_inicio` → `data_fim`), por
 * tipo. Só os tipos com prazo entram aqui: contrato indeterminado, PJ,
 * intermitente e jovem aprendiz não se prorrogam por data de fim.
 */
export const LIMITE_DIAS_CONTRATO: Partial<Record<TipoContrato, { dias: number; base: string }>> = {
  clt_experiencia: { dias: 90, base: 'CLT art. 445, parágrafo único' },
  clt_determinado: { dias: 730, base: 'CLT art. 445' },
  estagio: { dias: 730, base: 'Lei 11.788/2008, art. 11' },
  temporario: { dias: 270, base: 'Lei 6.019/74, art. 10' },
};

/** Duração do contrato em dias, contando o primeiro e o último dia. */
export function duracaoDiasContrato(dataInicio: string, dataFim: string): number | null {
  const inicio = parseDateLocalISO(dataInicio);
  const fim = parseDateLocalISO(dataFim);
  if (!inicio || !fim) return null;
  return Math.round((fim.getTime() - inicio.getTime()) / 86_400_000) + 1;
}

/**
 * Por que uma prorrogação NÃO pode ser feita — ou `null` quando pode.
 *
 * Regras que a tela precisa respeitar antes de gravar:
 *  - CLT art. 451: a SEGUNDA prorrogação converte o contrato em prazo
 *    indeterminado. Por isso `prorrogado` é definitivo: uma vez só.
 *  - a nova data tem de ser depois da atual (prorrogar é estender);
 *  - a duração total não pode passar do limite do tipo (ver
 *    `LIMITE_DIAS_CONTRATO`) — experiência são 45+45 = 90 dias.
 */
export function motivoProrrogacaoInvalida(entrada: {
  tipoContrato: string;
  dataInicio: string | null;
  dataFimAtual: string;
  novaDataFim: string;
  prorrogado: boolean;
}): string | null {
  const limite = LIMITE_DIAS_CONTRATO[entrada.tipoContrato as TipoContrato];
  if (!limite) return 'Este tipo de contrato não tem prazo para prorrogar.';
  if (entrada.prorrogado)
    return 'Este contrato já foi prorrogado uma vez. Uma segunda prorrogação transformaria o vínculo em prazo indeterminado (CLT art. 451).';
  if (!entrada.novaDataFim) return 'Informe a nova data de fim.';

  const atual = parseDateLocalISO(entrada.dataFimAtual);
  const nova = parseDateLocalISO(entrada.novaDataFim);
  if (!nova) return 'Nova data de fim inválida.';
  if (atual && nova.getTime() <= atual.getTime())
    return `A nova data precisa ser depois de ${atual.toLocaleDateString('pt-BR')}.`;

  if (entrada.dataInicio) {
    const total = duracaoDiasContrato(entrada.dataInicio, entrada.novaDataFim);
    if (total !== null && total > limite.dias)
      return `Com esta data o contrato ficaria com ${total} dias. O limite é ${limite.dias} dias no total (${limite.base}).`;
  }
  return null;
}

export interface ContratoTemplate {
  id: string;
  empresa_id: string;
  nome: string;
  descricao: string | null;
  tipo_contrato: TipoContrato;
  cargo_id: string | null;
  departamento_id: string | null;
  versao: number;
  ativo: boolean;
  corpo_html: string;
  clausulas_condicionais: Array<{ if?: string; html: string }>;
  variaveis_schema: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ContratoGerado {
  id: string;
  empresa_id: string;
  admissao_id: string | null;
  colaborador_id: string | null;
  template_id: string;
  template_versao: number;
  storage_path: string | null;
  sha256: string | null;
  status: 'rascunho' | 'gerado' | 'enviado' | 'assinado' | 'cancelado';
  assinado_em: string | null;
  created_at: string;
}

export const contratoTemplateService = {
  async listar(empresaId: string): Promise<ContratoTemplate[]> {
    const { data, error } = await supabase
      .from('contrato_templates')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('tipo_contrato')
      .order('nome');
    if (error) throw error;
    return (data ?? []) as unknown as ContratoTemplate[];
  },

  async obter(id: string): Promise<ContratoTemplate | null> {
    const { data, error } = await supabase.from('contrato_templates').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data ?? null) as unknown as ContratoTemplate | null;
  },

  async salvar(
    payload: Partial<ContratoTemplate> & {
      empresa_id: string;
      nome: string;
      tipo_contrato: TipoContrato;
      corpo_html: string;
    }
  ): Promise<ContratoTemplate> {
    const { id, ...rest } = payload;
    if (id) {
      const { data, error } = await supabase
        .from('contrato_templates')
        .update(
          validateTablePayload(
            'contrato_templates',
            rest as unknown as TablesUpdate<'contrato_templates'>,
            'contratoTemplateService:contrato_templates'
          )
        )
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as ContratoTemplate;
    }
    const { data, error } = await supabase
      .from('contrato_templates')
      .insert(
        validateTablePayload(
          'contrato_templates',
          rest as unknown as TablesInsert<'contrato_templates'>,
          'contratoTemplateService:contrato_templates'
        )
      )
      .select()
      .single();
    if (error) throw error;
    return data as unknown as ContratoTemplate;
  },

  async duplicarNovaVersao(id: string): Promise<ContratoTemplate> {
    const atual = await this.obter(id);
    if (!atual) throw new Error('Template não encontrado');
    await supabase
      .from('contrato_templates')
      .update(
        validateTablePayload('contrato_templates', { ativo: false }, 'contratoTemplateService:contrato_templates')
      )
      .eq('id', id);
    const clone: Partial<ContratoTemplate> & {
      empresa_id: string;
      nome: string;
      tipo_contrato: TipoContrato;
      corpo_html: string;
    } = { ...atual, versao: atual.versao + 1, ativo: true };
    delete (clone as { id?: string }).id;
    delete (clone as { created_at?: string }).created_at;
    delete (clone as { updated_at?: string }).updated_at;
    return this.salvar(clone);
  },

  async excluir(id: string): Promise<void> {
    const { error } = await supabase.from('contrato_templates').delete().eq('id', id);
    if (error) throw error;
  },

  async gerarPdf(admissao_id: string, template_id?: string) {
    const { data, error } = await supabase.functions.invoke('gerar-contrato-pdf', {
      body: { admissao_id, template_id },
    });
    if (error) throw error;
    return data as {
      contrato_id: string;
      template_id: string;
      template_nome: string;
      template_versao: number;
      path: string;
      hash: string;
      signed_url: string;
    };
  },

  async listarGerados(empresaId: string, admissaoId?: string): Promise<ContratoGerado[]> {
    let q = supabase
      .from('contratos_gerados')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });
    if (admissaoId) q = q.eq('admissao_id', admissaoId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as unknown as ContratoGerado[];
  },

  async downloadUrl(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from('contratos-trabalho').createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
  },

  async gerarTokenAssinatura(
    contratoId: string,
    opts: { email?: string; cpf?: string; validadeDias?: number } = {}
  ): Promise<{ token: string; url: string; expira_em: string }> {
    const { data, error } = await supabase.rpc('contrato_gerar_token_assinatura', {
      p_contrato_id: contratoId,
      p_email: opts.email ?? null,
      p_cpf: opts.cpf ?? null,
      p_validade_dias: opts.validadeDias ?? 7,
    } as unknown as Functions['contrato_gerar_token_assinatura']['Args']);
    if (error) throw error;
    const row = Array.isArray(data)
      ? (data[0] as { token: string; expira_em: string })
      : (data as { token: string; expira_em: string });
    const url = `${window.location.origin}/assinar-contrato/${row.token}`;
    return { token: row.token, url, expira_em: row.expira_em };
  },

  async revogarToken(tokenId: string, motivo?: string): Promise<void> {
    const { error } = await supabase.rpc('contrato_revogar_token', {
      p_token_id: tokenId,
      p_motivo: motivo ?? null,
    } as unknown as Functions['contrato_revogar_token']['Args']);
    if (error) throw error;
  },

  async estenderExpiracaoToken(tokenId: string, dias = 7): Promise<{ id: string; expira_em: string }> {
    const { data, error } = await supabase.rpc('contrato_estender_expiracao', {
      p_token_id: tokenId,
      p_dias: dias,
    });
    if (error) throw error;
    const row = Array.isArray(data)
      ? (data[0] as { id: string; expira_em: string })
      : (data as { id: string; expira_em: string });
    return row;
  },

  /**
   * Prorroga UMA vez o contrato com prazo: estende `data_fim` e marca
   * `prorrogado`. O filtro `.eq('prorrogado', false)` é a trava de corrida —
   * duas telas abertas não conseguem prorrogar o mesmo contrato duas vezes
   * (CLT art. 451). Zero linhas afetadas = recusado, nunca "deu certo".
   */
  async prorrogar(params: { contratoId: string; empresaId: string; novaDataFim: string }): Promise<void> {
    if (!params.empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('contratos_gerados')
      .update(
        validateTablePayload(
          'contratos_gerados',
          { data_fim: params.novaDataFim, prorrogado: true },
          'contratoTemplateService:prorrogar'
        )
      )
      .eq('id', params.contratoId)
      .eq('empresa_id', params.empresaId)
      .eq('prorrogado', false)
      .select('id');
    if (error) throw error;
    if (!data?.length)
      throw new Error('Nada foi prorrogado: o contrato já estava prorrogado ou você não tem permissão sobre ele.');
  },

  async listarEventos(contratoId: string): Promise<
    Array<{
      id: string;
      evento: string;
      detalhes: Record<string, unknown> | null;
      ip: string | null;
      user_agent: string | null;
      created_at: string;
    }>
  > {
    const { data, error } = await supabase
      .from('contrato_token_eventos')
      .select('id, evento, detalhes, ip, user_agent, created_at')
      .eq('contrato_id', contratoId)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as unknown as Array<{
      id: string;
      evento: string;
      detalhes: Record<string, unknown> | null;
      ip: string | null;
      user_agent: string | null;
      created_at: string;
    }>;
  },
};
