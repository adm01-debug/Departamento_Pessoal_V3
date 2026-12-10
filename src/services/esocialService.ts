import { currentCompetenciaLocal, todayLocalISO } from '@/utils/dateLocal';
import { supabase } from '@/integrations/supabase/client';
import { validarEvento, getValidadoresDisponiveis, type ValidationResult } from '@/schemas/esocial';
export type { ValidationResult } from '@/schemas/esocial';
import type { ESocialData } from '@/schemas/esocial/helpers';
import { gerarXmlESocial, type ESocialDados } from '@/utils/esocialXmlGenerator';
import { loggerService } from './loggerService';
import type { Json, Tables } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
export interface ESocialEvento {
  id: string;
  empresa_id: string | null;
  tipo_evento: string;
  dados: Record<string, unknown> | null;
  competencia: string | null;
  status: string | null;
  data_envio: string | null;
  protocolo: string | null;
  erros: Record<string, unknown> | null;
  xml: string | null;
  created_at: string;
  updated_at: string;
}

const eventoDescricao: Record<string, string> = {
  'S-1000': 'Informações do Empregador',
  'S-1005': 'Tabela de Estabelecimentos',
  'S-1010': 'Tabela de Rubricas',
  'S-1020': 'Lotações Tributárias',
  'S-1200': 'Remuneração de Trabalhador',
  'S-1210': 'Pagamentos de Rendimentos',
  'S-1280': 'Informações Complementares',
  'S-2200': 'Cadastramento Inicial / Admissão',
  'S-2205': 'Alteração de Dados Cadastrais',
  'S-2206': 'Alteração Contratual',
  'S-2210': 'Comunicação de Acidente de Trabalho (CAT)',
  'S-2220': 'Monitoramento da Saúde do Trabalhador (ASO)',
  'S-2230': 'Afastamento Temporário',
  'S-2240': 'Condições Ambientais do Trabalho (Agentes Nocivos)',
  'S-2299': 'Desligamento',
  'S-2300': 'Trabalhador Sem Vínculo - Início',
  'S-2306': 'Trabalhador Sem Vínculo - Alteração',
  'S-2399': 'Trabalhador Sem Vínculo - Término',
  'S-2400': 'Cadastro de Beneficiário - Entes Federados',
};

export function getEventoDescricao(tipo: string): string {
  return eventoDescricao[tipo] || tipo;
}

/** Narrows a Json RPC result to a plain object, excluding arrays/primitives/null. */
function asJsonRecord(value: Json | null | undefined): Record<string, Json | undefined> | null {
  return value !== null && value !== undefined && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

export async function listarEventos(empresaId: string): Promise<ESocialEvento[]> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

  let query = supabase.from('esocial_eventos').select('*').order('created_at', { ascending: false }).limit(50);

  query = query.eq('empresa_id', empresaId);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as ESocialEvento[];
}

export async function listarEventosPorCompetencia(empresaId: string, competencia: string): Promise<ESocialEvento[]> {
  if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

  let query = supabase.from('esocial_eventos').select('*').eq('competencia', competencia);

  query = query.eq('empresa_id', empresaId);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as ESocialEvento[];
}

export interface ESocialEstatisticas {
  enviados: number;
  pendentes: number;
  erros: number;
  conformidade: number | null;
}

export async function obterEstatisticas(empresaId: string): Promise<ESocialEstatisticas> {
  try {
    const res = await listarEventos(empresaId);
    const eventos = res;

    const enviados = eventos.filter((e) => e.status === 'enviado').length;
    const pendentes = eventos.filter((e) => e.status === 'pendente').length;
    const erros = eventos.filter((e) => e.status === 'erro').length;
    const total = eventos.length;
    // Indicador operacional: somente recibos persistidos como `enviado`
    // contam. Eventos pendentes ou simulados jamais viram conformidade.
    const conformidade = total > 0 ? Math.round((enviados / total) * 100) : null;

    return { enviados, pendentes, erros, conformidade };
  } catch (e) {
    throw new Error('Falha ao processar estatísticas do eSocial', { cause: e });
  }
}

export async function criarEvento(evento: {
  empresa_id: string;
  tipo_evento: string;
  competencia?: string;
  dados?: Record<string, unknown>;
}): Promise<ESocialEvento> {
  const { data: empresa } = await supabase.from('empresas').select('*').eq('id', evento.empresa_id).maybeSingle();

  let xml = null;
  if (empresa) {
    try {
      xml = gerarXmlESocial({
        tipo: evento.tipo_evento,
        dados: (evento.dados ?? {}) as ESocialDados,
        empresa,
        ambiente: '2',
      });
    } catch (e) {
      loggerService.warn('Erro ao gerar XML inicial', { tipo_evento: evento.tipo_evento });
    }
  }

  const { data, error } = await supabase
    .from('esocial_eventos')
    .insert(
      validateTablePayload(
        'esocial_eventos',
        [
          {
            empresa_id: evento.empresa_id,
            tipo_evento: evento.tipo_evento,
            competencia: evento.competencia || currentCompetenciaLocal(),
            dados: (evento.dados || {}) as Json,
            status: 'pendente',
            xml,
          },
        ],
        'esocialService:esocial_eventos'
      )
    )
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Nenhum registro de evento foi retornado.');
  return data as ESocialEvento;
}

export interface AdmissionESocialClaim {
  eventoId: string;
  claimToken: string | null;
  alreadySent: boolean;
}

export async function claimEventoAdmissaoESocial(
  admissaoId: string,
  empresaId: string
): Promise<AdmissionESocialClaim> {
  const { data, error } = await supabase.rpc('claim_admission_esocial_event', {
    p_admissao_id: admissaoId,
    p_empresa_id: empresaId,
  });
  if (error) throw error;
  const record = asJsonRecord(data);
  const eventoId = typeof record?.evento_id === 'string' ? record.evento_id : null;
  if (!eventoId) throw new Error('O banco não retornou a identidade do evento S-2200');
  const alreadySent = record?.state === 'already_sent';
  const claimToken = typeof record?.claim_token === 'string' ? record.claim_token : null;
  if (!alreadySent && !claimToken) throw new Error('O banco não retornou a concessão exclusiva do evento S-2200');
  return { eventoId, claimToken, alreadySent };
}

export async function completeEventoAdmissaoESocial(
  admissaoId: string,
  empresaId: string,
  eventoId: string,
  claimToken: string,
  protocolo: string | null,
  recibo: string | null
): Promise<void> {
  const { error } = await supabase.rpc('complete_admission_esocial_event', {
    p_admissao_id: admissaoId,
    p_empresa_id: empresaId,
    p_evento_id: eventoId,
    p_claim_token: claimToken,
    p_protocolo: protocolo,
    p_recibo: recibo,
  });
  if (error) throw error;
}

export async function failEventoAdmissaoESocial(
  admissaoId: string,
  empresaId: string,
  eventoId: string,
  claimToken: string
): Promise<'failed' | 'already_sent' | 'not_recorded'> {
  const { data, error } = await supabase.rpc('fail_admission_esocial_event', {
    p_admissao_id: admissaoId,
    p_empresa_id: empresaId,
    p_evento_id: eventoId,
    p_claim_token: claimToken,
  });
  if (error) throw error;
  const state = asJsonRecord(data)?.state ?? null;
  if (state !== 'failed' && state !== 'already_sent' && state !== 'not_recorded') {
    throw new Error('Resultado inválido ao recuperar admissão eSocial');
  }
  return state;
}

export async function validarAnteDeEnviar(
  tipoEvento: string,
  dados: Record<string, unknown>
): Promise<ValidationResult> {
  return validarEvento(tipoEvento, dados);
}

export function listarEventosValidaveis(): string[] {
  return getValidadoresDisponiveis();
}

export interface ESocialTransmissionResult {
  success: true;
  simulated?: boolean;
  protocolo: string | null;
  recibo?: string | null;
  tentativas?: number;
  integrity_hash?: string;
}

function transmissionFailureMessage(payload: unknown): string {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'string' &&
    payload.error.trim()
  ) {
    return payload.error;
  }
  return 'A transmissão não foi confirmada pelo eSocial';
}

export async function enviarEvento(
  eventoId: string,
  empresaId: string,
  claimToken?: string
): Promise<ESocialTransmissionResult> {
  try {
    const { data: evento } = await supabase
      .from('esocial_eventos')
      .select('*')
      .eq('id', eventoId)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (!evento) {
      throw new Error('Evento eSocial não encontrado ou acesso não autorizado para esta empresa.');
    }

    if (evento?.dados && evento?.tipo_evento) {
      const validacao = validarEvento(evento.tipo_evento, evento.dados as unknown as ESocialData);
      if (!validacao.valid) {
        throw new Error('Falha na validação do evento');
      }
    }

    const { data, error } = await supabase.functions.invoke('enviar-esocial', {
      body: { empresaId, eventoId, ...(claimToken ? { claimToken } : {}) },
    });

    if (error) {
      throw error;
    }

    if (!data || data.success !== true) {
      const message = transmissionFailureMessage(data);
      throw new Error(message);
    }

    return data as ESocialTransmissionResult;
  } catch (e) {
    throw new Error('Falha na transmissão do evento eSocial', { cause: e });
  }
}

export async function reenviarEvento(eventoId: string, empresaId: string): Promise<ESocialTransmissionResult> {
  return enviarEvento(eventoId, empresaId);
}

export interface GerarEventosPeriodoResultado {
  criados: number;
  pulados: number;
  erros: number;
}

export async function gerarEventosPeriodo(
  empresaId: string,
  competencia: string
): Promise<GerarEventosPeriodoResultado> {
  try {
    // esocial-fi-0595: nrInsc exige o CNPJ real do empregador (mesma
    // informação que criarEvento já busca para gerar o XML) — um pedaço do
    // UUID da empresa não é inscrição válida no eSocial.
    const { data: empresa, error: empresaError } = await supabase
      .from('empresas')
      .select('cnpj')
      .eq('id', empresaId)
      .maybeSingle();
    if (empresaError) throw empresaError;
    const cnpjLimpo = (empresa?.cnpj ?? '').replace(/\D/g, '');
    if (!cnpjLimpo) {
      throw new Error('Empresa sem CNPJ cadastrado — não é possível gerar evento S-1200 sem inscrição válida.');
    }

    const { data: itens, error: iError } = await supabase
      .from('folha_itens')
      .select('*, colaboradores(*), folhas_pagamento!inner(*)')
      .eq('folhas_pagamento.empresa_id', empresaId)
      .eq('folhas_pagamento.competencia', competencia);

    if (iError) throw iError;

    const resultados = { criados: 0, pulados: 0, erros: 0 };

    for (const item of itens || []) {
      try {
        const colaborador = Array.isArray(item.colaboradores) ? item.colaboradores[0] : item.colaboradores;
        if (!colaborador) continue;

        const { data: existente } = await supabase
          .from('esocial_eventos')
          .select('id')
          .eq('empresa_id', empresaId)
          .eq('tipo_evento', 'S-1200')
          .eq('competencia', competencia)
          .contains('dados', { cpfTrab: colaborador.cpf })
          .maybeSingle();

        if (existente) {
          resultados.pulados++;
          continue;
        }

        const dadosS1200 = {
          cpfTrab: colaborador.cpf,
          perApur: competencia,
          dmDev: [
            {
              ideDmDev: `DM${item.id.slice(0, 5)}`,
              infoPerApur: {
                ideEstabLot: [
                  {
                    tpInsc: 1,
                    nrInsc: cnpjLimpo,
                    detVerbas: [
                      { codRubr: '1000', vrRubr: Number(item.salario_base || 0) },
                      { codRubr: '9201', vrRubr: Number(item.inss_mes || 0) },
                      { codRubr: '9202', vrRubr: Number(item.fgts_mes || 0) },
                    ],
                  },
                ],
              },
            },
          ],
        };

        await criarEvento({
          empresa_id: empresaId,
          tipo_evento: 'S-1200',
          competencia,
          dados: dadosS1200,
        });

        if (item.status_pagamento === 'pago') {
          const dadosS1210 = {
            cpfTrab: colaborador.cpf,
            perApur: competencia,
            infoPgto: [
              {
                dtPgto: todayLocalISO(),
                tpPgto: 1,
                vlrLiq: Number(item.total_liquido || 0),
              },
            ],
          };

          await criarEvento({
            empresa_id: empresaId,
            tipo_evento: 'S-1210',
            competencia,
            dados: dadosS1210,
          });
        }

        resultados.criados++;
      } catch (err) {
        resultados.erros++;
      }
    }

    return resultados;
  } catch (e) {
    throw new Error('Falha ao gerar eventos do período', { cause: e });
  }
}

export type ESocialConfig = Tables<'configuracoes_esocial'> & {
  certificado: Tables<'certificados_digitais'> | null;
};

export async function getConfig(empresaId: string): Promise<ESocialConfig | null> {
  const { data, error } = await supabase
    .from('configuracoes_esocial')
    .select('*, certificado:certificados_digitais(*)')
    .eq('empresa_id', empresaId)
    .maybeSingle();
  if (error) throw error;
  return data as ESocialConfig | null;
}

export async function salvarConfig(config: {
  empresa_id: string;
  ambiente: string;
  certificado_id?: string;
}): Promise<void> {
  const { error } = await supabase
    .from('configuracoes_esocial')
    .upsert(validateTablePayload('configuracoes_esocial', config, 'esocialService:configuracoes_esocial'), {
      onConflict: 'empresa_id',
    });
  if (error) throw error;
}

export async function listarCertificados(empresaId: string): Promise<Tables<'certificados_digitais'>[]> {
  const { data, error } = await supabase.from('certificados_digitais').select('*').eq('empresa_id', empresaId);
  if (error) throw error;
  return data || [];
}

/** esocial-fi-0002: remove o certificado da empresa (RLS por empresa). */
export async function excluirCertificado(id: string, empresaId: string): Promise<void> {
  const { error } = await supabase.from('certificados_digitais').delete().eq('id', id).eq('empresa_id', empresaId);
  if (error) throw error;
}

// #8: o upload de certificado NÃO passa pela bridge — a edge
// `upload-certificado` cifra senha e arquivo server-side (AES-256/vault)
// com service_role + RH + aal2. Senha em claro nunca toca o banco.
export async function adicionarCertificado(cert: {
  empresa_id: string;
  subject: string;
  issuer: string;
  valid_from: string;
  valid_to: string;
  arquivo_base64: string;
  senha: string;
  cnpj: string;
}): Promise<Tables<'certificados_digitais'>> {
  // QA 201: a chave de idempotência pertence à operação lógica — uma por
  // tentativa, para que um duplo clique (ou retry) não grave dois certificados.
  const { data, error } = await supabase.functions.invoke('upload-certificado', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: {
      empresaId: cert.empresa_id,
      nome: cert.subject,
      cnpj: cert.cnpj || undefined,
      issuer: cert.issuer,
      validFrom: cert.valid_from,
      validTo: cert.valid_to,
      arquivoBase64: cert.arquivo_base64,
      senha: cert.senha,
    },
  });
  if (error) throw error;
  if (!data?.ok) throw new Error(data?.error ?? 'Falha no upload do certificado');
  return data.certificado as Tables<'certificados_digitais'>;
}

export async function listarTransmissaoLogs(
  empresaId: string,
  eventoId?: string
): Promise<Tables<'esocial_transmissao_logs'>[]> {
  let query = supabase
    .from('esocial_transmissao_logs')
    .select('*')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (eventoId) {
    query = query.eq('evento_id', eventoId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
