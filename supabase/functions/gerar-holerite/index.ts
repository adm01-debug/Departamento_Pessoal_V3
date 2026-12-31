import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { validateRequest, corsHeaders, createErrorResponse, enforceOrigin, handlePreflight } from '../_shared/contract.ts';
import { holeriteSchema } from '../_shared/schemas/common.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { requireSelfOrRh } from '../_shared/authz.ts';
import { montarHolerite, type EspelhoHolerite, type ItemFolhaPersistido } from './montar.ts';
import { contarDiasComMarcacao } from './diasTrabalhados.ts';
import { avisoProvisorio } from '../_shared/tabelasLegais.ts';

serve(async (req: Request): Promise<Response> => {
  const __pf = handlePreflight(req); if (__pf) return __pf;
  const __og = enforceOrigin(req); if (__og) return __og;

  const csrf = await verifyCsrf(req.clone());
  if (!csrf.ok) return csrf.response!;

  // Auth obrigatório — holerite contém PII (CPF, banco, agência, conta)
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
  }
  const userId = userData.user.id;

  const { data, errorResponse } = await validateRequest(req, holeriteSchema);
  if (errorResponse) return errorResponse;

  const { colaboradorId, competencia } = data!;

  try {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Buscar dados do colaborador (com empresa_id para gate de tenant)
    const { data: colaborador, error: colError } = await supabase
      .from('colaboradores')
      .select('nome_completo, cpf, cargo, departamento, salario_base, data_admissao, banco_nome, agencia, conta, empresa_id, user_id')
      .eq('id', colaboradorId)
      .maybeSingle();

    if (colError || !colaborador) {
      return createErrorResponse('Colaborador não encontrado', 404, 'NOT_FOUND');
    }

    // Autorização: o titular do holerite, ou RH/admin da empresa.
    //
    // A regra anterior aceitava `user_belongs_to_empresa`, que é verdadeiro
    // para QUALQUER colega — bastava o id do colaborador para obter salário,
    // CPF, banco, agência e conta de outra pessoa. Pertencer à empresa é
    // pré-requisito, não permissão.
    const authz = await requireSelfOrRh(supabase, userId, colaborador.user_id, colaborador.empresa_id, req);
    if (authz.denied) return authz.denied;

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(supabase, { key: `gerar-holerite:${userId}`, limit: 30, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Audit log — leitura de PII sensível
    await supabase.from('audit_log').insert({
      tabela: 'holerite', registro_id: colaboradorId, acao: 'VISUALIZACAO',
      user_id: userId,
      dados_novos: { competencia, empresa_id: colaborador.empresa_id },
    });


    // Fonte do documento: o item de folha JÁ GRAVADO para esta competência.
    // Recalcular aqui (salário-base × INSS × IRRF) produzia um segundo motor,
    // com outra base (sem eventos variáveis) e outro arredondamento — o
    // holerite entregue ao colaborador não batia com o que a folha pagou.
    const { data: folhas, error: folhasErr } = await supabase
      .from('folhas_pagamento')
      .select('id, tipo, status, competencia')
      .eq('empresa_id', colaborador.empresa_id)
      .eq('competencia', competencia);
    if (folhasErr) throw folhasErr;

    const folhaIds = (folhas ?? []).map((f) => f.id);
    let folhaId: string | null = null;
    let itemFolha: ItemFolhaPersistido | null = null;
    let espelho: EspelhoHolerite | null = null;
    if (folhaIds.length) {
      // `mensal` primeiro: quando a competência também tem 13º/adiantamento, o
      // holerite padrão é o da folha mensal.
      const { data: itens, error: itensErr } = await supabase
        .from('folha_itens')
        .select('folha_id, salario_base, total_proventos, total_descontos, total_liquido, inss_mes, irrf_mes, fgts_mes, detalhes')
        .eq('colaborador_id', colaboradorId)
        .in('folha_id', folhaIds);
      if (itensErr) throw itensErr;
      const mensal = new Set((folhas ?? []).filter((f) => f.tipo === 'mensal').map((f) => f.id));
      const escolhido = ((itens ?? []) as unknown as Array<ItemFolhaPersistido & { folha_id: string }>).sort(
        (a, b) => Number(mensal.has(b.folha_id)) - Number(mensal.has(a.folha_id))
      )[0];
      if (escolhido) {
        const { folha_id, ...resto } = escolhido;
        itemFolha = resto;
        folhaId = folha_id;
      }
    }

    if (!itemFolha || !folhaId) {
      // O holerite é documento, não simulação: sem resultado persistido
      // respondemos erro explícito em vez de inventar número.
      return createErrorResponse(
        `A folha de ${competencia} ainda não foi calculada para este colaborador. Calcule a folha antes de gerar o holerite.`,
        409,
        'FOLHA_NAO_CALCULADA'
      );
    }

    // Espelho `holerites` (escrito por `calcular-folha`): retrato do documento no
    // momento do cálculo, com as bases legais. Folhas calculadas antes de ele
    // existir caem no item — por isso ele é opcional, não obrigatório.
    const { data: holeriteEspelho, error: espelhoErr } = await supabase
      .from('holerites')
      .select('colaborador_nome, colaborador_cpf, colaborador_cargo, colaborador_departamento, salario_base, total_proventos, total_descontos, liquido, base_inss, base_irrf, base_fgts, valor_inss, valor_irrf, valor_fgts')
      .eq('folha_id', folhaId)
      .eq('colaborador_id', colaboradorId)
      .maybeSingle();
    if (espelhoErr) throw espelhoErr;
    espelho = holeriteEspelho as EspelhoHolerite | null;

    // Referência do holerite (folha-paga-0335): dias DISTINTOS com marcação na
    // competência, não o número de batidas. `registros_ponto` já tem uma linha
    // por dia; a função conta datas distintas, o que continua correto se algum
    // dia vier com mais de um registro.
    const [anoComp, mesComp] = competencia.split('-').map(Number);
    const primeiroDia = `${competencia}-01`;
    const ultimoDia = `${competencia}-${String(new Date(Date.UTC(anoComp, mesComp, 0)).getUTCDate()).padStart(2, '0')}`;
    const { data: pontoRows, error: pontoErr } = await supabase
      .from('registros_ponto')
      .select('data')
      .eq('colaborador_id', colaboradorId)
      .eq('empresa_id', colaborador.empresa_id)
      .gte('data', primeiroDia)
      .lte('data', ultimoDia);
    if (pontoErr) throw pontoErr;
    const diasComMarcacao = contarDiasComMarcacao(pontoRows as Array<{ data?: string | null }> | null);

    const documento = montarHolerite(itemFolha, espelho, diasComMarcacao);

    const tabelasProvisorias = itemFolha.detalhes?.tabelas_provisorias ?? [];
    const holerite = {
      ...(tabelasProvisorias.length > 0 ? { avisoProvisorio: avisoProvisorio(tabelasProvisorias) } : {}),
      colaborador: {
        // Nome/CPF/cargo/departamento do retrato do cálculo: o holerite é
        // documento histórico e não pode mudar porque o cadastro mudou depois.
        nome: espelho?.colaborador_nome || colaborador.nome_completo,
        cpf: espelho?.colaborador_cpf || colaborador.cpf,
        cargo: espelho?.colaborador_cargo || colaborador.cargo,
        departamento: espelho?.colaborador_departamento || colaborador.departamento,
        dataAdmissao: colaborador.data_admissao,
        banco: colaborador.banco_nome,
        agencia: colaborador.agencia,
        conta: colaborador.conta,
      },
      competencia,
      proventos: documento.proventos,
      descontos: documento.descontos,
      totais: documento.totais,
      geradoEm: new Date().toISOString(),
    };

    return new Response(
      JSON.stringify({ success: true, holerite }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    try { captureException(error, { fn: 'gerar-holerite' }); } catch { /* noop */ }
    // Erro genérico — nunca vazar mensagem/stack ao cliente (PII sensível)
    return createErrorResponse('Erro interno ao gerar holerite', 500, 'INTERNAL_SERVER_ERROR');
  }
});
