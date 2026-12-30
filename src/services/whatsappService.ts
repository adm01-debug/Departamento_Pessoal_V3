import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

type WhatsAppConfigTable = Database['public']['Tables']['whatsapp_config'];
type WhatsAppLogTable = Database['public']['Tables']['whatsapp_mensagens_logs'];
type WhatsAppTemplateTable = Database['public']['Tables']['whatsapp_templates'];

export type WhatsAppConfig = WhatsAppConfigTable['Row'];
export type WhatsAppLog = WhatsAppLogTable['Row'];
export type WhatsAppTemplate = WhatsAppTemplateTable['Row'];

export interface WhatsAppConfigData {
  empresa_id: string;
  webhook_url?: string;
  api_key?: string;
  telefone_origem?: string;
  habilitado: boolean;
  instancia_url?: string;
  instancia_nome?: string;
  notificar_ponto?: boolean;
  notificar_ferias?: boolean;
  notificar_holerite?: boolean;
  /** Zapp (padrão), auto (Zapp + WhatsApp pessoal como reserva) ou evolution. */
  canal_mensagem?: 'zapp' | 'evolution' | 'auto';
  permitir_whatsapp_pessoal?: boolean;
}

/**
 * O que a tela pode saber da configuração: tudo menos a chave. O segredo
 * (`api_key`) não é mais legível pelo navegador — a leitura direta da coluna
 * foi revogada na migration 20261203290000 e o PostgREST derruba o SELECT
 * inteiro se a coluna pedida não estiver liberada.
 */
export type WhatsAppConfigPublica = Omit<WhatsAppConfig, 'api_key' | 'api_key_encrypted'> & {
  /** Existe chave gravada (sem dizer qual). */
  chave_configurada: boolean;
};

export const whatsappService = {
  async getConfig(empresaId: string): Promise<WhatsAppConfigPublica | null> {
    const { data, error } = await supabase
      .from('whatsapp_config')
      .select(
        'id, empresa_id, instancia_url, instancia_nome, status, ' +
          'notificar_ponto, notificar_ferias, notificar_holerite, ' +
          'canal_mensagem, permitir_whatsapp_pessoal, created_at, updated_at'
      )
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // "Chave configurada" vem por RPC: a coluna cifrada também não é legível
    // pelo navegador, e o booleano basta para a tela.
    const { data: publica, error: erroPublica } = await supabase.rpc('whatsapp_config_publica');
    if (erroPublica) throw erroPublica;
    const linhas = (publica ?? []) as { empresa_id: string; chave_configurada: boolean }[];
    const linha = linhas.find((r) => r.empresa_id === empresaId);

    // O builder do Supabase não infere o tipo pela string de colunas: o
    // `select` acima devolve um shape genérico, então a base é reconstruída
    // campo a campo a partir de `data`.
    const base = data as unknown as Omit<WhatsAppConfig, 'api_key' | 'api_key_encrypted'>;
    return {
      id: base.id,
      empresa_id: base.empresa_id,
      instancia_url: base.instancia_url,
      instancia_nome: base.instancia_nome,
      status: base.status,
      notificar_ponto: base.notificar_ponto,
      notificar_ferias: base.notificar_ferias,
      notificar_holerite: base.notificar_holerite,
      canal_mensagem: base.canal_mensagem,
      permitir_whatsapp_pessoal: base.permitir_whatsapp_pessoal,
      created_at: base.created_at,
      updated_at: base.updated_at,
      chave_configurada: linha?.chave_configurada ?? false,
    };
  },

  /**
   * Grava a configuração pela edge `whatsapp-config` (RPC `salvar_whatsapp_config`
   * no servidor, que cifra a chave). `api_key` ausente ou vazia mantém a chave
   * atual — nunca apaga.
   */
  async saveConfig(config: WhatsAppConfigTable['Insert']): Promise<void> {
    const payload = { ...config };
    if (!payload.api_key) delete payload.api_key;

    const { error } = await supabase.functions.invoke('whatsapp-config', {
      body: {
        action: 'salvar',
        empresa_id: payload.empresa_id,
        instancia_url: payload.instancia_url ?? null,
        instancia_nome: payload.instancia_nome ?? null,
        // Sem chave nova a propriedade nem viaja: o servidor trata ausência
        // como "manter a atual" (QA-041).
        ...(payload.api_key ? { api_key: payload.api_key } : {}),
        habilitado: payload.status !== 'desabilitado',
        notificar_ponto: payload.notificar_ponto ?? false,
        notificar_ferias: payload.notificar_ferias ?? false,
        notificar_holerite: payload.notificar_holerite ?? false,
        canal_mensagem: payload.canal_mensagem ?? 'auto',
        permitir_whatsapp_pessoal: payload.permitir_whatsapp_pessoal ?? true,
      },
    });

    if (error) throw error;
  },

  // O envio real é feito pela edge function `whatsapp-send`, que chama a
  // Evolution API no servidor (api_key nunca vai para o browser) e grava o
  // status verdadeiro no log. A chave é cifrada no banco e decifrada só lá
  // (QA-042) — nunca trafega para o navegador. Erros propagam para o caller
  // decidir o fallback (ex.: wa.me no envio de link de admissão).
  async sendMessage(params: {
    empresaId: string;
    colaboradorId?: string;
    phone: string;
    message: string;
  }): Promise<{ success: boolean; logId?: string }> {
    const { data, error } = await supabase.functions.invoke('whatsapp-send', {
      body: {
        empresa_id: params.empresaId,
        colaborador_id: params.colaboradorId,
        telefone: params.phone,
        mensagem: params.message,
      },
    });

    if (error) throw new Error(error.message || 'Falha ao enviar WhatsApp');
    const result = data as { success?: boolean; status?: string; log_id?: string; error?: string } | null;
    if (!result?.success) {
      throw new Error(result?.error || 'Envio de WhatsApp falhou');
    }
    return { success: true, logId: result.log_id };
  },

  // Mensagem para o grupo de trabalho do time no Zapp Web V2 (decisão do dono,
  // 14/12/2026: grupo nunca sai pelo WhatsApp pessoal). A edge resolve a chave
  // do grupo a partir do próprio time — a tela não carrega a chave.
  async sendTeamMessage(params: {
    empresaId: string;
    timeId: string;
    message: string;
  }): Promise<{ success: boolean; logId?: string }> {
    const { data, error } = await supabase.functions.invoke('whatsapp-send', {
      body: {
        empresa_id: params.empresaId,
        time_id: params.timeId,
        mensagem: params.message,
      },
    });

    if (error) throw new Error(error.message || 'Falha ao enviar para o grupo do time');
    const result = data as { success?: boolean; status?: string; log_id?: string; error?: string } | null;
    if (!result?.success) {
      throw new Error(result?.error || 'Envio para o grupo do time falhou');
    }
    return { success: true, logId: result.log_id };
  },

  // Empurra colaboradores (id/e-mail/telefone) e grupos dos times para o
  // espelho do Zapp (edge zapp-sync-identidades). Sem isso o Zapp nao acha o
  // destinatario e o envio responde com nenhum destinatario resolvido.
  async sincronizarIdentidades(empresaId: string): Promise<{
    ok: boolean;
    colaboradores: number;
    semEmail: number;
    grupos: number;
    falhas: string[];
  }> {
    const { data, error } = await supabase.functions.invoke('zapp-sync-identidades', {
      body: { empresa_id: empresaId },
    });
    if (error) throw new Error(error.message || 'Falha ao sincronizar com o Zapp');
    const r = data as {
      ok?: boolean;
      empresas?: Array<{
        colaboradores?: { enviados?: number; sem_email?: string[]; falhas?: string[] };
        grupos?: { enviados?: number; falhas?: string[] };
      }>;
    } | null;
    const empresas = r?.empresas ?? [];
    return {
      ok: r?.ok === true,
      colaboradores: empresas.reduce((t, e) => t + (e.colaboradores?.enviados ?? 0), 0),
      semEmail: empresas.reduce((t, e) => t + (e.colaboradores?.sem_email?.length ?? 0), 0),
      grupos: empresas.reduce((t, e) => t + (e.grupos?.enviados ?? 0), 0),
      falhas: [
        ...empresas.flatMap((e) => e.colaboradores?.falhas ?? []),
        ...empresas.flatMap((e) => e.grupos?.falhas ?? []),
      ],
    };
  },

  async listTemplates(empresaId: string): Promise<WhatsAppTemplate[]> {
    const { data, error } = await supabase.from('whatsapp_templates').select('*').eq('empresa_id', empresaId);

    if (error) throw error;
    return (data || []) as WhatsAppTemplate[];
  },

  async listLogs(empresaId: string): Promise<WhatsAppLog[]> {
    const { data, error } = await supabase
      .from('whatsapp_mensagens_logs')
      .select('*, colaborador:colaboradores(nome_completo)')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []) as WhatsAppLog[];
  },

  // A edge function resolve o conteúdo do template no servidor e envia de
  // verdade — nada de marcar 'sent' sem entrega (o UPDATE que fingia isso
  // além de tudo era bloqueado pela trilha append-only do banco).
  async sendTemplateMessage(params: {
    empresaId: string;
    colaboradorId: string;
    templateId: string;
    phone: string;
  }): Promise<{ success: boolean; logId?: string }> {
    try {
      const { data, error } = await supabase.functions.invoke('whatsapp-send', {
        body: {
          empresa_id: params.empresaId,
          colaborador_id: params.colaboradorId,
          telefone: params.phone,
          template_id: params.templateId,
        },
      });

      if (error) throw new Error(error.message || 'Falha ao enviar WhatsApp');
      const result = data as { success?: boolean; log_id?: string; error?: string } | null;
      // Entrega e persistência do log são desfechos independentes na edge:
      // success:true pode vir com log_id null (insert falhou pós-entrega) e
      // a mensagem JÁ foi entregue — tratar como erro faria o caller reenviar.
      if (!result?.success) {
        throw new Error(result?.error || 'Envio de WhatsApp falhou');
      }
      return { success: true, logId: result.log_id };
    } catch (e) {
      throw new Error('Falha ao enviar mensagem de template do WhatsApp', { cause: e });
    }
  },
};
