import { supabase } from '@/integrations/supabase/client';
import { buildZappConversaUrl } from '@/lib/zappWeb';
import { auditLogger } from '@/utils/auditLogger';
import type { Database } from '@/integrations/supabase/types';
import type { Tables } from '@/integrations/supabase/database.types';
import {
  claimEventoAdmissaoESocial,
  completeEventoAdmissaoESocial,
  enviarEvento,
  failEventoAdmissaoESocial,
} from './esocialService';

import { validateTablePayload } from '@/schemas/validate';
import { dataLocal } from '@/utils/dateLocal';
// Escapa HTML para prevenir XSS em dados vindos do usuário/candidato.
const esc = (v: unknown): string => {
  if (v === null || v === undefined) return '—';
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

// Token criptograficamente seguro (24 chars alfanuméricos).
const secureToken = (len = 24): string => {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
};

type Empresa = Database['public']['Tables']['empresas']['Row'];
type Admissao = Database['public']['Tables']['admissoes']['Row'];

export const contratacaoService = {
  async gerarTemplateContrato(admissaoId: string): Promise<string> {
    const { data: admissao, error } = await supabase
      .from('admissoes')
      .select('*, empresa:empresas!admissoes_empresa_id_fkey(*)')
      .eq('id', admissaoId)
      .maybeSingle();

    if (error) throw error;
    if (!admissao) throw new Error('Admissão não encontrada');

    const empresa = admissao.empresa as unknown as Empresa;

    return `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: auto; padding: 40px; border: 1px solid #eee; background: #fff; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #1a365d; text-transform: uppercase; margin: 0; font-size: 24px;">Contrato Individual de Trabalho</h1>
          <p style="color: #718096; margin-top: 5px;">Processo de Admissão Digital</p>
        </div>
        
        <hr style="border: 0; border-top: 2px solid #1a365d; margin: 20px 0;">
        
        <div style="margin-bottom: 25px;">
          <h3 style="color: #2c5282; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px;">QUALIFICAÇÃO DAS PARTES</h3>
          <p><strong>EMPREGADOR:</strong> ${esc(empresa?.razao_social || '—')}<br>
          <strong>CNPJ:</strong> ${esc(empresa?.cnpj || '—')}<br>
          <strong>ENDEREÇO:</strong> ${esc(empresa?.logradouro || '—')}, ${esc(empresa?.numero || '—')} - ${esc(empresa?.cidade || '—')}/${esc(empresa?.uf || '—')}</p>

          <p><strong>EMPREGADO:</strong> ${esc(admissao.nome)}<br>
          <strong>CPF:</strong> ${esc(admissao.cpf || '—')}<br>
          <strong>ENDEREÇO:</strong> ${esc((admissao.metadata as Record<string, unknown> | null)?.endereco || 'Residência informada no cadastro')}</p>
        </div>

        <p>As partes acima qualificadas celebram o presente contrato sob as cláusulas seguintes:</p>

        <h3 style="color: #2c5282;">CLÁUSULA 1ª - DA FUNÇÃO</h3>
        <p>O EMPREGADO é contratado para exercer a função de <strong>${esc(admissao.cargo)}</strong>, junto ao departamento de <strong>${esc(admissao.departamento)}</strong>, comprometendo-se a realizar todas as tarefas inerentes ao cargo com diligência e ética profissional.</p>

        <h3 style="color: #2c5282;">CLÁUSULA 2ª - DA REMUNERAÇÃO</h3>
        <p>Pelo trabalho realizado, o EMPREGADOR pagará ao EMPREGADO o salário mensal bruto de <strong>R$ ${Number(admissao.salario_proposto).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>, pago até o quinto dia útil do mês subsequente ao vencido.</p>

        <h3 style="color: #2c5282;">CLÁUSULA 3ª - DA VIGÊNCIA E JORNADA</h3>
        <p>O presente contrato terá início em <strong>${dataLocal(admissao.data_prevista).toLocaleDateString('pt-BR')}</strong>, com prazo indeterminado. A jornada de trabalho será a estabelecida no regulamento interno da empresa, respeitando os limites legais.</p>

        <h3 style="color: #2c5282;">CLÁUSULA 4ª - DA CONFIDENCIALIDADE E PRIVACIDADE (LGPD)</h3>
        <p>O EMPREGADO compromete-se a manter sigilo sobre informações confidenciais da empresa. Em conformidade com a LGPD, o EMPREGADO autoriza o tratamento de seus dados pessoais para fins de gestão de RH, benefícios e obrigações legais.</p>

        <div style="margin-top: 60px; border: 1px dashed #cbd5e0; padding: 20px; text-align: center; border-radius: 8px; background: #f8fafc;">
          <p style="margin: 0; font-weight: bold; color: #4a5568;">CERTIFICADO DE ASSINATURA DIGITAL</p>
          <p style="font-size: 12px; color: #718096; margin: 5px 0;">Este documento será assinado eletronicamente mediante token de segurança único.</p>
          <p style="font-size: 10px; color: #a0aec0;">ID de Admissão: ${esc(admissao.id)}<br>Data de Geração: ${new Date().toLocaleString('pt-BR')}</p>
        </div>
      </div>
    `;
  },

  async validarDocumento(
    admissaoId: string,
    docType: string,
    status: 'validado' | 'rejeitado',
    observacao?: string,
    empresaId?: string
  ): Promise<void> {
    // Achado E51-026: a allowlist antiga (rg/cpf/titulo/reservista/
    // comprovante_residencia/certidao/pis/cnh) não correspondia a nenhuma
    // coluna `checklist_*` real, nem aos `tipo` que o checklist de admissão
    // (DetalhesAdmissaoDialog) de fato envia — 4 dos 5 itens do checklist
    // (documentos pessoais, comprovante de endereço, exame admissional,
    // contrato assinado) sempre caíam nesse guard e retornavam "Tipo de
    // documento inválido" antes de tocar o banco; só `ctps` por coincidência
    // batia com a allowlist antiga E com uma coluna real. Corrigido para os
    // 5 tipos reais, mapeados explicitamente (sem chave computada nem casts genéricos).
    const validado = status === 'validado';
    let checklistUpdate: Partial<Tables<'admissoes'>>;
    switch (docType) {
      case 'documentos_pessoais':
        checklistUpdate = { checklist_documentos_pessoais: validado };
        break;
      case 'comprovante_endereco':
        checklistUpdate = { checklist_comprovante_endereco: validado };
        break;
      case 'ctps':
        checklistUpdate = { checklist_ctps: validado };
        break;
      case 'exame_admissional':
        checklistUpdate = { checklist_exame_admissional: validado };
        break;
      case 'contrato_assinado':
        checklistUpdate = { checklist_contrato_assinado: validado };
        break;
      default:
        throw new Error(`Tipo de documento inválido: ${docType}`);
    }
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    try {
      // Item admissao-o-0085: metadata é jsonb e o UPDATE substituía o objeto
      // inteiro, apagando chaves como `endereco` (usado no contrato, :65).
      // Lê o atual e faz merge antes de gravar.
      const { data: atual, error: erroLeitura } = await supabase
        .from('admissoes')
        .select('metadata')
        .eq('id', admissaoId)
        .eq('empresa_id', empresaId)
        .maybeSingle();
      if (erroLeitura) throw erroLeitura;
      const metadataAtual =
        atual?.metadata && typeof atual.metadata === 'object' && !Array.isArray(atual.metadata)
          ? (atual.metadata as Record<string, unknown>)
          : {};

      const { error } = await supabase
        .from('admissoes')
        .update(
          validateTablePayload(
            'admissoes',
            {
              ...checklistUpdate,
              metadata: {
                ...metadataAtual,
                obs: observacao,
                last_validation: new Date().toISOString(),
              },
            },
            'contratacaoService:admissoes'
          )
        )
        .eq('id', admissaoId)
        .eq('empresa_id', empresaId);

      if (error) throw error;

      await auditLogger.log({
        tabela: 'admissoes',
        registro_id: admissaoId,
        acao: 'UPDATE',
        empresa_id: empresaId,
        dados_novos: {
          documento: docType,
          status,
          observacao,
          evento: 'VALIDACAO_DOCUMENTO',
        },
      });
      return undefined;
    } catch (e) {
      throw new Error('Falha ao validar documento de admissão', { cause: e });
    }
  },

  async enviarLinkCandidato(admissaoId: string, email: string): Promise<Tables<'admissao_tokens'>> {
    const token = secureToken(24);
    const expiracao = new Date();
    expiracao.setDate(expiracao.getDate() + 7);

    const { data, error } = await supabase
      .from('admissao_tokens')
      .insert(
        validateTablePayload(
          'admissao_tokens',
          {
            admissao_id: admissaoId,
            token,
            email_candidato: email,
            data_expiracao: expiracao.toISOString(),
          },
          'contratacaoService:admissao_tokens'
        )
      )
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Envia o link de pré-admissão por e-mail de verdade via edge
  // `enviar-email-admissao` (Resend — RESEND_API_KEY no servidor). O link é
  // montado NO SERVIDOR a partir do token (tokenId) e o destinatário é o
  // e-mail cadastrado na admissão — o cliente não controla URL nem destino.
  // Sem provedor configurado devolve { sent:false,
  // motivo:'email_provider_not_configured' } para o front exibir o link
  // copiável em vez de fingir envio.
  async enviarEmailLinkCandidato(
    admissaoId: string,
    empresaId: string,
    email: string,
    tokenId: string
  ): Promise<{ sent: boolean; motivo?: string }> {
    const { data, error } = await supabase.functions.invoke('enviar-email-admissao', {
      body: {
        empresa_id: empresaId,
        admissao_id: admissaoId,
        token_id: tokenId,
        email,
      },
    });
    if (error) throw error;
    const result = (data ?? {}) as { sent?: boolean; motivo?: string; error?: string };
    return { sent: result.sent === true, motivo: result.motivo ?? result.error ?? undefined };
  },

  async enviarWhatsApp(admissaoId: string, telefone: string, token: string): Promise<void> {
    try {
      const baseUrl = window.location.origin;
      const link = `${baseUrl}/contratacao?token=${token}`;
      const mensagem = encodeURIComponent(
        `Olá! 👋 Boas-vindas à nossa equipe!\n\nSeu processo de admissão digital está pronto. Acesse pelo link seguro: ${link}\n\nCódigo de Acesso: *${token}*`
      );

      const { data: admissao, error: admErr } = await supabase
        .from('admissoes')
        .select('empresa_id')
        .eq('id', admissaoId)
        .maybeSingle();
      if (admErr) throw admErr;
      if (!admissao) throw new Error('Admissão não encontrada — não é possível enviar notificação.');

      try {
        if (admissao.empresa_id) {
          const { whatsappService } = await import('./whatsappService');
          await whatsappService.sendMessage({
            empresaId: admissao.empresa_id,
            phone: telefone,
            message: `Olá! 👋 Boas-vindas!\n\nSeu processo de admissão digital está pronto: ${link}\n\nCódigo: *${token}*`,
          });
        }
      } catch (e) {
        // Plano B do envio automatico: abre a conversa no Zapp (numero da
        // empresa, atendimento registrado) em vez do `wa.me`, que jogava o link
        // e o codigo de acesso do candidato no WhatsApp pessoal de quem estava
        // na tela. O texto e o mesmo de antes.
        const url = buildZappConversaUrl(telefone, {
          texto: decodeURIComponent(mensagem),
          ref: admissaoId,
        });
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
      }

      await supabase.from('notificacoes_admissao').insert(
        validateTablePayload(
          'notificacoes_admissao',
          {
            admissao_id: admissaoId,
            tipo: 'whatsapp',
            canal: 'whatsapp',
            status: 'enviado',
            mensagem: `Link de contratação enviado via WhatsApp`,
          },
          'contratacaoService:notificacoes_admissao'
        )
      );
      return undefined;
    } catch (e) {
      throw new Error('Falha ao enviar notificação via WhatsApp', { cause: e });
    }
  },

  async transmitirESocial(admissaoId: string, empresaId: string): Promise<boolean> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    let eventoId: string | null = null;
    let claimToken: string | null = null;
    try {
      const claim = await claimEventoAdmissaoESocial(admissaoId, empresaId);
      eventoId = claim.eventoId;
      claimToken = claim.claimToken;
      if (claim.alreadySent) return true;
      if (!claimToken) throw new Error('Concessão eSocial exclusiva ausente');

      const transmission = await enviarEvento(eventoId, empresaId, claimToken);
      if (transmission.simulated) {
        throw new Error('A simulação eSocial não pode concluir uma admissão real');
      }
      const receipt = transmission.protocolo || transmission.recibo;
      if (!receipt) throw new Error('O eSocial não devolveu protocolo ou recibo verificável');

      await completeEventoAdmissaoESocial(
        admissaoId,
        empresaId,
        eventoId,
        claimToken,
        transmission.protocolo,
        transmission.recibo ?? null
      );

      return true;
    } catch (e) {
      if (eventoId && claimToken) {
        let recovery: 'failed' | 'already_sent' | 'not_recorded' | null = null;
        try {
          recovery = await failEventoAdmissaoESocial(admissaoId, empresaId, eventoId, claimToken);
        } catch {
          // A falha de recuperação não deve ocultar a causa da transmissão.
        }
        if (recovery === 'already_sent') return true;
        if (recovery === 'not_recorded') {
          throw new Error('Falha na transmissão para o eSocial: recuperação não registrada', { cause: e });
        }
      }
      throw new Error('Falha na transmissão para o eSocial', { cause: e });
    }
  },
};
