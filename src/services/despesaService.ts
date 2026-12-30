import { supabase } from '@/integrations/supabase/client';
import { validateUploadFile } from '@/utils/uploadValidation';
import type { Database, Insertable, Tables } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
import { motivoDeNaoDecidir, QUEM_DECIDE } from '@/utils/quemDecide';

export type DespesaStatus =
  'rascunho' | 'pendente' | 'aprovado' | 'rejeitado' | 'integrado_folha' | 'pago' | 'cancelado';
export type DespesaTipo =
  'reembolso' | 'adiantamento' | 'despesa_viagem' | 'material' | 'alimentacao' | 'transporte' | 'outro';

export type DespesaComColaborador = Tables<'despesas'> & {
  colaborador: { nome_completo: string } | null;
};

type AprovarDespesaResult = Database['public']['Functions']['aprovar_despesa']['Returns'];
type RejeitarDespesaResult = Database['public']['Functions']['rejeitar_despesa']['Returns'];
type CancelarDespesaResult = Database['public']['Functions']['cancelar_despesa_propria']['Returns'];

/** Status de folha que ainda aceitam lançamento de reembolso. */
export const STATUS_FOLHA_ACEITA_DESPESA = ['aberta', 'calculada'] as const;
export type StatusFolhaAceita = (typeof STATUS_FOLHA_ACEITA_DESPESA)[number];

const motivoDaRecusa = async (mensagem: string | undefined, padrao: string) =>
  mensagem?.includes('Despesa não encontrada ou não pode ser')
    ? motivoDeNaoDecidir(`Você não pode decidir esta despesa: ela já foi decidida, ${QUEM_DECIDE}`)
    : mensagem || padrao;

export const despesaService = {
  async listar(
    empresaId: string,
    opts: { from?: number; to?: number; status?: DespesaStatus } = {}
  ): Promise<DespesaComColaborador[]> {
    if (!empresaId) throw new Error('empresaId é obrigatório para listar despesas (multi-tenant).');
    const from = opts.from ?? 0;
    const to = opts.to ?? 499;
    let q = supabase
      .from('despesas')
      .select('*, colaborador:colaboradores_publicos(nome_completo)')
      .eq('empresa_id', empresaId)
      .order('data_despesa', { ascending: false })
      .range(from, to);
    if (opts.status) q = q.eq('status', opts.status);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  async criar(d: Insertable<'despesas'>): Promise<Tables<'despesas'>> {
    const payload: Insertable<'despesas'> = { ...d, status: d.status || 'pendente', tipo: d.tipo || 'reembolso' };
    const { data, error } = await supabase
      .from('despesas')
      .insert(validateTablePayload('despesas', payload, 'despesaService:despesas'))
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Nenhum registro de despesa foi retornado.');
    return data;
  },

  async aprovar(id: string, empresaId: string, observacoes?: string): Promise<AprovarDespesaResult> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data: check, error: checkErr } = await supabase
      .from('despesas')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (checkErr) throw checkErr;
    if (!check) throw new Error('Despesa não encontrada ou sem permissão');
    const { data, error } = await supabase.rpc('aprovar_despesa', {
      _despesa_id: id,
      _observacoes: observacoes ?? null,
    });
    if (error) throw new Error(await motivoDaRecusa(error.message, 'Falha ao aprovar despesa'));
    return data as AprovarDespesaResult;
  },

  async rejeitar(id: string, empresaId: string, motivo: string): Promise<RejeitarDespesaResult> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!motivo || motivo.trim().length < 3) throw new Error('Informe o motivo da rejeição (mínimo 3 caracteres).');
    const { data: check, error: checkErr } = await supabase
      .from('despesas')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (checkErr) throw checkErr;
    if (!check) throw new Error('Despesa não encontrada ou sem permissão');
    const { data, error } = await supabase.rpc('rejeitar_despesa', { _despesa_id: id, _motivo: motivo });
    if (error) throw new Error(await motivoDaRecusa(error.message, 'Falha ao rejeitar despesa'));
    return data as RejeitarDespesaResult;
  },

  /** A própria pessoa cancela a despesa que ainda não foi decidida. A linha continua guardada como cancelada. */
  async cancelarPropria(id: string): Promise<CancelarDespesaResult> {
    const { data, error } = await supabase.rpc('cancelar_despesa_propria', { _despesa_id: id });
    if (error) throw new Error(error.message || 'Falha ao cancelar a despesa');
    return data as CancelarDespesaResult;
  },

  async marcarPago(id: string, empresaId: string): Promise<Tables<'despesas'> | null> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await supabase
      .from('despesas')
      .update(
        validateTablePayload(
          'despesas',
          { status: 'pago', updated_at: new Date().toISOString() },
          'despesaService:despesas'
        )
      )
      .eq('id', id)
      .eq('empresa_id', empresaId)
      // Etapa 157: só uma despesa APROVADA pode ser marcada como paga — o
      // filtro fica no banco, não só na tela. Sem isto, a tela aberta antes da
      // rejeição ainda pagava o que já tinha sido recusado.
      .eq('status', 'aprovado')
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data)
      throw new Error(
        'Nada foi pago: a despesa não está mais aprovada (pode ter sido rejeitada ou já paga) ou você não tem permissão sobre ela.'
      );
    return data;
  },

  async integrarFolha(id: string, folhaId: string, empresaId: string): Promise<Tables<'despesas'> | null> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    // Folha fechada ou paga não pode receber reembolso novo: o valor entraria
    // num período já encerrado, sem recálculo. Mesmo padrão de pré-checagem
    // usado em `rejeitar`.
    const { data: folha, error: folhaErr } = await supabase
      .from('folhas_pagamento')
      .select('status')
      .eq('id', folhaId)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (folhaErr) throw folhaErr;
    if (!folha) throw new Error('Folha não encontrada ou sem permissão');
    if (!STATUS_FOLHA_ACEITA_DESPESA.includes(folha.status as StatusFolhaAceita))
      throw new Error('Esta folha já está fechada: escolha uma folha aberta ou calculada.');
    const { data, error } = await supabase
      .from('despesas')
      .update(
        validateTablePayload(
          'despesas',
          {
            status: 'integrado_folha',
            folha_id: folhaId,
            integrado_folha_em: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          'despesaService:despesas'
        )
      )
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .eq('status', 'aprovado')
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data)
      throw new Error('Nada foi integrado: a despesa não está mais aprovada ou você não tem permissão sobre ela.');
    return data;
  },

  async excluir(id: string, empresaId: string): Promise<void> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { error } = await supabase.from('despesas').delete().eq('id', id).eq('empresa_id', empresaId);
    if (error) throw error;
  },

  async uploadComprovante(empresaId: string, despesaId: string, file: File): Promise<string> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    await validateUploadFile(file);
    const ext = file.name.split('.').pop() || 'bin';
    const path = `${empresaId}/${despesaId}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('comprovantes-despesas').upload(path, file, { upsert: false });
    if (upErr) throw upErr;
    const { error: updErr } = await supabase
      .from('despesas')
      .update(
        validateTablePayload(
          'despesas',
          { comprovante_url: path, updated_at: new Date().toISOString() },
          'despesaService:despesas'
        )
      )
      .eq('id', despesaId)
      .eq('empresa_id', empresaId);
    if (updErr) throw updErr;
    return path;
  },

  async getComprovanteUrl(path: string): Promise<string | null> {
    const { data, error } = await supabase.storage.from('comprovantes-despesas').createSignedUrl(path, 3600);
    if (error) return null;
    return data?.signedUrl ?? null;
  },

  async listarLog(despesaId: string): Promise<Tables<'despesas_aprovacoes_log'>[]> {
    const { data, error } = await supabase
      .from('despesas_aprovacoes_log')
      .select('*')
      .eq('despesa_id', despesaId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },
};
