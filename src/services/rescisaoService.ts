import { supabase } from '@/integrations/supabase/client';
import { calcularRescisao } from '@/utils/rescisaoCalc';
import { itemizarVerbasRescisorias } from '@/utils/rescisaoVerbas';
import type { VerbaRescisoria } from '@/utils/rescisaoVerbas';
import { auditLogger } from '@/utils/auditLogger';
import { loggerService } from './loggerService';
import { vinculoService } from './vinculoService';
import type { Tables } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
import { DESLIGAMENTO_ETAPA, type DesligamentoEtapa } from '@/constants/workflow-status';
import { sha256Hex } from '@/utils/hashSeguro';

// Ordem lógica das etapas para validação. Derivada de DESLIGAMENTO_ETAPA — a
// constante que espelha o CHECK chk_desligamentos_etapa — para não existir um
// terceiro vocabulário (era 'calculo'/'finalizado', que o banco recusa).
const ORDEM_ETAPAS: readonly DesligamentoEtapa[] = DESLIGAMENTO_ETAPA;

// Ordem das conferências da homologação — a máquina de estados vive aqui, não no chamador.
export const SEQUENCIA_HOMOLOGACAO = ['rh', 'financeiro', 'juridico', 'colaborador'] as const;
export type EtapaHomologacao = (typeof SEQUENCIA_HOMOLOGACAO)[number];

export const ROTULOS_HOMOLOGACAO_INTERNO = {
  rh: 'RH',
  financeiro: 'Financeiro',
  juridico: 'Jurídico',
  colaborador: 'Colaborador',
} as const satisfies Record<EtapaHomologacao, string>;

export function rotuloEtapaHomologacao(etapa: EtapaHomologacao): string {
  return ROTULOS_HOMOLOGACAO_INTERNO[etapa];
}

/**
 * Aprovações já gravadas em `homologacoes_rescisao` para um desligamento.
 */
async function etapasAprovadas(desligamentoId: string): Promise<Set<EtapaHomologacao>> {
  const { data, error } = await supabase
    .from('homologacoes_rescisao')
    .select('etapa, status')
    .eq('desligamento_id', desligamentoId);
  if (error) throw error;
  const aprovadas = new Set<EtapaHomologacao>();
  for (const linha of data ?? []) {
    if (linha.status === 'aprovado' && (SEQUENCIA_HOMOLOGACAO as readonly string[]).includes(linha.etapa)) {
      aprovadas.add(linha.etapa as EtapaHomologacao);
    }
  }
  return aprovadas;
}

/** Primeira conferência da sequência que ainda não foi aprovada. */
function calcularEtapaDevida(aprovadas: Set<EtapaHomologacao>): EtapaHomologacao | null {
  return SEQUENCIA_HOMOLOGACAO.find((e) => !aprovadas.has(e)) ?? null;
}

/**
 * Persiste o itemizado da rescisão em `verbas_rescisorias` (tabela criada na
 * migration 20260512194353 e até aqui sem nenhum escritor — a rescisão só
 * existia como jsonb em `desligamentos.detalhes_calculo`, então a folha não
 * conseguia consumir as rubricas).
 *
 * Idempotente no recálculo: apaga as linhas do desligamento antes de inserir.
 * Falha aqui NÃO derruba o cálculo — os totais já foram gravados em
 * `desligamentos` e são a fonte de verdade; o itemizado é um detalhamento
 * derivado deles.
 */
async function persistirVerbasRescisorias(desligamentoId: string, verbas: VerbaRescisoria[]): Promise<void> {
  try {
    const { error: deleteError } = await supabase
      .from('verbas_rescisorias')
      .delete()
      .eq('desligamento_id', desligamentoId);
    if (deleteError) throw deleteError;

    if (verbas.length === 0) return;

    const { error: insertError } = await supabase.from('verbas_rescisorias').insert(
      verbas.map((verba) => ({
        desligamento_id: desligamentoId,
        codigo: verba.codigo,
        descricao: verba.descricao,
        tipo: verba.tipo,
        valor: verba.valor,
        incide_inss: verba.incide_inss,
        incide_irrf: verba.incide_irrf,
        incide_fgts: verba.incide_fgts,
      }))
    );
    if (insertError) throw insertError;
  } catch (e) {
    loggerService.warn('Falha ao gravar o itemizado em verbas_rescisorias', {
      desligamento_id: desligamentoId,
      erro: e instanceof Error ? e.message : String(e),
    });
  }
}

export interface CalcularRescisaoParams {
  salario_base?: number;
  data_admissao?: string;
  data_desligamento?: string;
  tipo?: string;
  aviso_trabalhado?: boolean;
  ferias_vencidas?: boolean;
  saldo_fgts?: number;
  data_pagamento?: string;
  data_fim_contrato?: string;
  termino_iniciativa?: 'empregador' | 'empregado' | 'natural';
  dias_aviso_nao_cumpridos?: number;
  /** Art. 480 CLT: perdas reais apuradas do empregador (teto = art. 479). */
  indenizacao_art_480_prejuizo?: number;
  /** 13º do ano da saída já pago. Sem resposta, o cálculo é recusado. */
  decimo_terceiro_pago?: { primeira: number; segunda: number };
}

export const rescisaoService = {
  async validarTransicao(id: string, novaEtapa: string, empresaId: string): Promise<boolean> {
    try {
      const { data: atual, error } = await supabase
        .from('desligamentos')
        .select('etapa, status')
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .single();

      if (error) throw new Error('Erro ao buscar dados do desligamento');

      const indexAtual = ORDEM_ETAPAS.indexOf((atual.etapa || 'comunicacao') as DesligamentoEtapa);
      const indexNova = ORDEM_ETAPAS.indexOf(novaEtapa as DesligamentoEtapa);

      // Etapa fora do vocabulário é recusada aqui: indexOf devolve -1 e a
      // comparação abaixo deixaria passar qualquer valor (era o que acontecia
      // com 'calculo'/'finalizado', que o CHECK do banco recusa).
      if (indexNova === -1) {
        throw new Error(
          `Etapa '${novaEtapa}' não existe no fluxo de desligamento. Valores aceitos: ${ORDEM_ETAPAS.join(', ')}.`
        );
      }

      if (indexNova > indexAtual + 1) {
        throw new Error(
          `Transição bloqueada: Você deve concluir a etapa '${ORDEM_ETAPAS[indexAtual]}' e passar por '${ORDEM_ETAPAS[indexAtual + 1]}' antes de chegar em '${novaEtapa}'.`
        );
      }

      // Etapa 123 do QA: so bloqueava pular etapa para frente. Sem esta guarda um
      // desligamento concluido podia ser arrastado de volta para 'comunicacao',
      // reabrindo efeitos ja praticados (pagamento, eSocial, revogacao de acesso).
      if (indexNova < indexAtual) {
        throw new Error(
          `Retrocesso bloqueado: o desligamento já está em '${ORDEM_ETAPAS[indexAtual]}' e não pode voltar para '${novaEtapa}'.`
        );
      }

      if (novaEtapa === 'homologacao' && atual.status !== 'calculado') {
        throw new Error('A rescisão precisa estar com status "calculado" para prosseguir para a homologação.');
      }

      return true;
    } catch (e) {
      // Preserva a mensagem: `e instanceof Error ? e.message : ...` devolvia ''
      // no caso normal (Error) e apagava a orientação ao usuário.
      throw e instanceof Error ? e : new Error('Erro inesperado na validação de transição', { cause: e });
    }
  },

  async calcularESalvar(
    id: string,
    params: CalcularRescisaoParams,
    empresaId: string
  ): Promise<Tables<'desligamentos'>> {
    if (!id) throw new Error('ID do desligamento é obrigatório');
    if (!empresaId) throw new Error('empresa_id é obrigatório');
    if (!params.decimo_terceiro_pago) {
      throw new Error('Informe quanto do 13º deste ano já foi pago antes de calcular.');
    }

    try {
      // `colaboradores` não tem `nome` (é `nome_completo`) nem `dependentes_irrf`
      // (aposentado há tempo em favor de `dependentes.para_irrf`, mesmo caso do
      // calcular-folha Edge Function). O embed anterior pedia as duas colunas
      // inexistentes: sob a tipagem genérica anterior isso compilava, mas o PostgREST recusaria a
      // query inteira em runtime, quebrando 100% das tentativas de calcular
      // uma rescisão pela UI (chamador real: DesligamentoDetailSheet.tsx).
      const { data: anterior, error: fetchError } = await supabase
        .from('desligamentos')
        .select('*, colaborador:colaboradores!desligamentos_colaborador_id_fkey(data_admissao)')
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .single();

      if (fetchError) throw fetchError;

      await this.validarTransicao(id, 'calculo_rescisao', empresaId);

      const { data: depsRows, error: depsError } = await supabase
        .from('dependentes')
        .select('id')
        .eq('colaborador_id', anterior.colaborador_id)
        .eq('para_irrf', true);
      if (depsError) throw depsError;
      const dependentesIRRF = depsRows?.length ?? 0;

      const result = await calcularRescisao({
        salario: params.salario_base ?? anterior.salario_base,
        dataAdmissao: anterior.colaborador?.data_admissao || params.data_admissao || '',
        dataDesligamento: params.data_desligamento || anterior.data_desligamento,
        tipo: params.tipo || anterior.tipo,
        avisoTrabalhado: params.aviso_trabalhado ?? false,
        feriasVencidas: params.ferias_vencidas ?? false,
        saldoFGTS: params.saldo_fgts ?? 0,
        dependentes: dependentesIRRF,
        // data_pagamento no banco é timestamptz — o motor espera 'YYYY-MM-DD'.
        dataPagamento: (params.data_pagamento ?? anterior.data_pagamento)?.slice(0, 10),
        dataFimContrato: params.data_fim_contrato,
        terminoIniciativa: params.termino_iniciativa,
        diasAvisoNaoCumpridos: params.dias_aviso_nao_cumpridos,
        indenizacaoArt480Prejuizo: params.indenizacao_art_480_prejuizo,
        decimoTerceiroPago: params.decimo_terceiro_pago,
      });
      const resultado = result;

      // detalhes_calculo (jsonb, migration 20261018150000) guarda o resultado
      // completo do motor para o TRCT/PDF reproduzir todas as rubricas
      // (INSS/IRRF, arts. 479/480, desconto do aviso, multa 477, saldo devedor);
      // os campos decompostos abaixo seguem como fonte para relatórios/filtros.
      // _parametros guarda as entradas das modalidades (aviso trabalhado,
      // férias vencidas, saldo FGTS, dias de aviso não cumpridos, término de
      // contrato) para o recálculo repreencher o formulário e para auditoria.
      const dadosAtualizados: Partial<Tables<'desligamentos'>> = {
        detalhes_calculo: {
          ...resultado,
          _parametros: {
            aviso_trabalhado: params.aviso_trabalhado ?? false,
            ferias_vencidas: params.ferias_vencidas ?? false,
            saldo_fgts: params.saldo_fgts ?? 0,
            dias_aviso_nao_cumpridos: params.dias_aviso_nao_cumpridos ?? null,
            data_fim_contrato: params.data_fim_contrato ?? null,
            termino_iniciativa: params.termino_iniciativa ?? null,
            indenizacao_art_480_prejuizo: params.indenizacao_art_480_prejuizo ?? null,
            // O ano vai junto: se a data da saída mudar de ano, a resposta não serve mais.
            decimo_terceiro_pago: {
              ...params.decimo_terceiro_pago,
              ano: Number((params.data_desligamento || anterior.data_desligamento || '').slice(0, 4)),
            },
          },
        } as unknown as Tables<'desligamentos'>['detalhes_calculo'],
        saldo_salario: resultado.saldoSalario,
        decimo_terceiro: resultado.decimoTerceiro,
        ferias_proporcionais: resultado.feriasProporcionais,
        ferias_vencidas: resultado.feriasVencidas,
        terco_constitucional: resultado.tercoFerias,
        aviso_previo: resultado.avisoIndenizado,
        multa_fgts: resultado.multaFGTS,
        total_proventos: resultado.totalProventos,
        total_descontos: resultado.totalDescontos,
        valor_liquido: resultado.totalLiquido,
        status: 'calculado',
        etapa: 'calculo_rescisao',
        checklist_calculo_rescisao: true,
      };

      const { data: novo, error: updateError } = await supabase
        .from('desligamentos')
        .update(validateTablePayload('desligamentos', dadosAtualizados, 'rescisaoService:desligamentos'))
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .select()
        .single();

      if (updateError) throw updateError;

      await persistirVerbasRescisorias(id, itemizarVerbasRescisorias(resultado));

      await auditLogger.log({
        tabela: 'desligamentos',
        registro_id: id,
        acao: 'EXECUTE_CALC',
        empresa_id: empresaId,
        dados_anteriores: { etapa: anterior.etapa, status: anterior.status },
        dados_novos: {
          etapa: novo.etapa,
          status: novo.status,
          valor_liquido: novo.valor_liquido,
          hash_integridade: await sha256Hex(JSON.stringify(resultado)),
        },
      });

      return novo;
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Erro crítico ao processar cálculo de rescisão', { cause: e });
    }
  },

  /**
   * Etapa que a homologação deve aprovar agora: a primeira da sequência sem
   * linha `aprovado` em `homologacoes_rescisao`. `null` = todas aprovadas.
   */
  async proximaEtapaHomologacao(id: string, empresaId: string): Promise<EtapaHomologacao | null> {
    if (!empresaId) throw new Error('empresa_id é obrigatório');
    const { data, error } = await supabase
      .from('desligamentos')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .single();
    if (error) throw error;
    if (!data) throw new Error('Desligamento não encontrado para esta empresa.');
    return calcularEtapaDevida(await etapasAprovadas(id));
  },

  async homologar(
    id: string,
    empresaId: string,
    etapa?: EtapaHomologacao,
    parecer?: string
  ): Promise<Tables<'desligamentos'>> {
    if (!empresaId) throw new Error('empresa_id é obrigatório');
    try {
      const { data: d, error: fetchError } = await supabase
        .from('desligamentos')
        .select('valor_liquido, etapa, checklist_calculo_rescisao, status')
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .single();

      if (fetchError) throw fetchError;
      if (!d.valor_liquido || !d.checklist_calculo_rescisao) {
        throw new Error('A homologação exige que o cálculo da rescisão tenha sido realizado e salvo primeiro.');
      }

      // A etapa devida vem do que está gravado, nunca do argumento do chamador:
      // aprovar fora de ordem pularia as conferências e liberaria o pagamento.
      const aprovadas = await etapasAprovadas(id);
      const etapaDevida = calcularEtapaDevida(aprovadas);
      if (!etapaDevida) {
        throw new Error('Todas as etapas da homologação já foram aprovadas.');
      }
      if (etapa !== undefined && etapa !== etapaDevida) {
        throw new Error(
          `A próxima etapa da homologação é "${rotuloEtapaHomologacao(etapaDevida)}". Conclua-a antes de "${rotuloEtapaHomologacao(etapa)}".`
        );
      }
      const etapaAprovada = etapaDevida;

      const { data: userData } = await supabase.auth.getUser();
      const { error: homError } = await supabase.from('homologacoes_rescisao').upsert(
        validateTablePayload(
          'homologacoes_rescisao',
          {
            desligamento_id: id,
            etapa: etapaAprovada,
            status: 'aprovado',
            parecer,
            usuario_id: userData?.user?.id,
            data_decisao: new Date().toISOString(),
          },
          'rescisaoService:homologacoes_rescisao'
        ),
        { onConflict: 'desligamento_id,etapa' }
      );

      if (homError) throw homError;

      // Deriva o conjunto depois do upsert: só fecha a homologação (e libera o
      // pagamento) quando as quatro conferências tiverem linha aprovada.
      aprovadas.add(etapaAprovada);
      const etapaPendente = calcularEtapaDevida(aprovadas);
      const proximaEtapa = etapaPendente ?? 'concluido';
      const novoStatus = proximaEtapa === 'concluido' ? 'homologado' : 'em_homologacao';

      const { data, error } = await supabase
        .from('desligamentos')
        .update(
          validateTablePayload(
            'desligamentos',
            {
              status: novoStatus,
              etapa: proximaEtapa === 'concluido' ? 'pagamento' : 'homologacao',
              checklist_homologacao: proximaEtapa === 'concluido',
            },
            'rescisaoService:desligamentos'
          )
        )
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .select()
        .single();

      if (error) throw error;

      await auditLogger.log({
        tabela: 'desligamentos',
        registro_id: id,
        acao: 'UPDATE',
        empresa_id: empresaId,
        dados_novos: {
          status: novoStatus,
          etapa: proximaEtapa,
          evento: 'HOMOLOGACAO_PARCIAL',
          etapa_concluida: etapaAprovada,
          timestamp: new Date().toISOString(),
        },
      });

      return data;
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Erro ao processar homologação', { cause: e });
    }
  },

  /**
   * Lê o itemizado gravado em `verbas_rescisorias`. Retorna lista vazia quando
   * o desligamento foi calculado antes da itemização existir — a tela cai no
   * fallback das colunas de `desligamentos`.
   */
  async obterVerbas(desligamentoId: string): Promise<VerbaRescisoria[]> {
    const { data, error } = await supabase
      .from('verbas_rescisorias')
      .select('codigo,descricao,tipo,valor,incide_inss,incide_irrf,incide_fgts')
      .eq('desligamento_id', desligamentoId)
      .order('tipo', { ascending: true });

    if (error) throw error;

    return (data ?? []).map((linha) => ({
      codigo: linha.codigo ?? '',
      descricao: linha.descricao,
      tipo: linha.tipo === 'desconto' ? 'desconto' : 'provento',
      valor: Number(linha.valor),
      incide_inss: linha.incide_inss ?? false,
      incide_irrf: linha.incide_irrf ?? false,
      incide_fgts: linha.incide_fgts ?? false,
    }));
  },

  async assinarDigitalmente(id: string, tipo: 'empresa' | 'colaborador', empresaId?: string): Promise<boolean> {
    try {
      // Delegado à RPC assinar_desligamento (SECURITY DEFINER):
      // - hash SHA-256 é calculado server-side (trigger bloqueia escrita direta);
      // - a RPC valida is_admin, status válido e dupla-assinatura.
      const { data, error } = await supabase.rpc('assinar_desligamento', {
        _desligamento_id: id,
        _parte: tipo,
      });
      // Normaliza o PostgrestError em Error nativo — objetos crus viram "[object Object]"
      // na UI e escondem a regra de negócio violada no servidor.
      if (error) throw new Error(error.message || 'Falha ao assinar digitalmente o desligamento');

      await auditLogger.log({
        tabela: 'desligamentos',
        registro_id: id,
        acao: 'SIGN',
        empresa_id: empresaId,
        dados_novos: { tipo_assinatura: tipo },
      });

      return data;
    } catch (e: unknown) {
      if (e instanceof Error) throw e;
      throw new Error(String(e), { cause: e });
    }
  },

  async processarPagamento(id: string, empresaId: string, comprovanteUrl?: string): Promise<Tables<'desligamentos'>> {
    if (!empresaId) throw new Error('empresa_id é obrigatório');
    try {
      const { data: d, error: fetchError } = await supabase
        .from('desligamentos')
        .select(
          'colaborador_id, data_desligamento, valor_liquido, assinado_empresa, assinado_colaborador, checklist_homologacao'
        )
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .single();

      if (fetchError) throw fetchError;
      if (!d.assinado_empresa || !d.assinado_colaborador) {
        throw new Error(
          'Pagamento bloqueado: rescisão deve ser assinada pela empresa e pelo colaborador antes do pagamento.'
        );
      }
      if (!d.checklist_homologacao) {
        throw new Error('Pagamento bloqueado: homologação não foi concluída.');
      }

      // Edge `pagar-desligamento` (CSRF + RH na empresa + rate limit) chama a
      // RPC transacional pagar_desligamento (migration 20261028220000), que é
      // só service_role por decisão de 20260722125517: desligamento 'pago' +
      // colaborador 'desligado' + audit_log numa única transação. Antes eram
      // dois writes no cliente e uma falha do segundo deixava o desligamento
      // 'pago' com o colaborador ainda 'ativo'.
      // Idempotency-Key determinística pelo desligamento: clique duplo, retry
      // de rede ou reenvio depois de um timeout chegam com a MESMA chave, e a
      // edge reapresenta a resposta anterior em vez de pagar de novo. Chave
      // aleatória por sessão não serviria — dois cliques gerariam duas chaves.
      // O helper exige 16..128 chars de [A-Za-z0-9._~:-]. O prefixo literal já
      // garante o mínimo sozinho: concatenar só o id (uuid sem hífen daria 43,
      // mas um id curto cairia abaixo de 16 e viraria 400
      // IDEMPOTENCY_KEY_INVALID em vez de pagar).
      const idemKey = `pagar-desligamento:${id}`.slice(0, 128);
      const { data: resp, error } = await supabase.functions.invoke('pagar-desligamento', {
        headers: { 'Idempotency-Key': idemKey },
        body: { empresaId, desligamentoId: id, comprovanteUrl: comprovanteUrl ?? null },
      });

      if (error) throw error;
      const data = (resp as { desligamento?: unknown } | null)?.desligamento;
      if (!data) throw new Error('Pagamento não confirmado pelo servidor');
      const pago = (Array.isArray(data) ? data[0] : data) as Tables<'desligamentos'>;

      // Fecha o vínculo em aberto (data_fim IS NULL) — fonte de verdade para
      // contagem de passagens/recontratação (ver vinculoService). Best-effort e
      // fora da transação da RPC: uma falha aqui não desfaz o pagamento já
      // confirmado, só fica registrada no log.
      await vinculoService.fecharVinculoAberto(d.colaborador_id, d.data_desligamento);

      await auditLogger.log({
        tabela: 'desligamentos',
        registro_id: id,
        acao: 'UPDATE',
        empresa_id: empresaId,
        dados_novos: { status: 'pago', etapa: 'concluido', colaborador_desativado: true },
      });

      return pago;
    } catch (e: unknown) {
      if (e instanceof Error) throw e;
      throw new Error(String(e), { cause: e });
    }
  },
};
