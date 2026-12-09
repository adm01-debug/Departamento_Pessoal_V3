import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { validateRequest, corsHeaders, createErrorResponse, enforceOrigin, handlePreflight } from '../_shared/contract.ts';
import { holeriteSchema } from '../_shared/schemas/common.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { requireSelfOrRh } from '../_shared/authz.ts';
import { contarDiasComMarcacao } from './diasTrabalhados.ts';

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


    // Buscar registros de ponto do mês
    const [ano, mes] = competencia.split('-').map(Number);
    const primeiroDia = `${competencia}-01`;
    const ultimoDia = new Date(ano, mes, 0).toISOString().split('T')[0];

    const { data: registrosPonto } = await supabase
      .from('registros_ponto')
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .gte('data', primeiroDia)
      .lte('data', ultimoDia);

    // Dependentes para IRRF (para_irrf) — mesmo critério do motor canônico.
    const { count: dependentes } = await supabase
      .from('dependentes')
      .select('id', { count: 'exact', head: true })
      .eq('colaborador_id', colaboradorId)
      .eq('para_irrf', true);

    const salarioBase = colaborador.salario_base;
    const diasTrabalhados = contarDiasComMarcacao(registrosPonto);

    // O holerite é documento, não simulação: os números vêm do resultado
    // gravado da folha. Antes esta função recalculava INSS/IRRF/FGTS sobre
    // `salario_base` e entregava ao colaborador um valor diferente do que a
    // folha pagou — o motor usa base com eventos variáveis, horas extras,
    // benefícios e pensões (`calcular-folha/index.ts:431-529`), e o FGTS de lá
    // é `trunc2(baseTributavel * 0.08)`, não `toFixed(2)` do salário-base.
    const { data: folhas, error: folhaError } = await supabase
      .from('folhas_pagamento')
      .select('id, status, tipo')
      .eq('empresa_id', colaborador.empresa_id)
      .eq('competencia', competencia)
      .order('created_at', { ascending: false });
    if (folhaError) throw folhaError;

    // Quando a competência também tem 13º/adiantamento, o holerite padrão é o
    // da folha mensal; sem mensal, vale a mais recente.
    const folha = folhas?.find((f) => f.tipo === 'mensal') ?? folhas?.[0];
    if (!folha) {
      return createErrorResponse(
        `Folha de ${competencia} ainda não foi calculada para esta empresa`,
        409,
        'FOLHA_NAO_CALCULADA',
      );
    }

    const [espelhoRes, itemRes, beneficiosRes] = await Promise.all([
      supabase
        .from('holerites')
        .select('*')
        .eq('folha_id', folha.id)
        .eq('colaborador_id', colaboradorId)
        .maybeSingle(),
      supabase
        .from('folha_itens')
        .select('salario_base, total_proventos, total_descontos, total_liquido, inss_mes, irrf_mes, fgts_mes, detalhes')
        .eq('folha_id', folha.id)
        .eq('colaborador_id', colaboradorId)
        .maybeSingle(),
      supabase
        .from('beneficios_colaborador')
        .select('*, tipo:tipo_beneficio_id(nome, codigo)')
        .eq('colaborador_id', colaboradorId)
        .eq('ativo', true),
    ]);
    if (espelhoRes.error) throw espelhoRes.error;
    if (itemRes.error) throw itemRes.error;
    const beneficios = beneficiosRes.data;

    const item = itemRes.data;
    const espelho = espelhoRes.data;
    if (!item && !espelho) {
      return createErrorResponse(
        `Colaborador sem holerite na folha de ${competencia}`,
        409,
        'FOLHA_NAO_CALCULADA',
      );
    }

    const num = (valor: unknown, padrao = 0): number => {
      const n = Number(valor);
      return Number.isFinite(n) ? n : padrao;
    };

    type EventoDetalhe = { codigo: string; descricao: string; tipo: 'provento' | 'desconto'; valor: number };
    const eventos: EventoDetalhe[] = (
      (item?.detalhes as { detalheEventos?: EventoDetalhe[] } | null)?.detalheEventos ?? []
    ).filter(
      (e) =>
        e != null &&
        (e.tipo === 'provento' || e.tipo === 'desconto') &&
        Number.isFinite(Number(e.valor)) &&
        Number(e.valor) > 0,
    );

    const totalProventos = num(espelho?.total_proventos ?? item?.total_proventos);
    const totalDescontos = num(espelho?.total_descontos ?? item?.total_descontos);
    const liquido = num(espelho?.liquido ?? item?.total_liquido, Number((totalProventos - totalDescontos).toFixed(2)));
    const inss = num(espelho?.valor_inss ?? item?.inss_mes);
    const irrf = num(espelho?.valor_irrf ?? item?.irrf_mes);
    const fgts = num(espelho?.valor_fgts ?? item?.fgts_mes);
    const salarioItem = num(espelho?.salario_base ?? item?.salario_base, num(colaborador.salario_base));

    const baseINSS = num(espelho?.base_inss, num(espelho?.salario_base ?? item?.salario_base, num(colaborador.salario_base)));
    const baseIRRF = num(espelho?.base_irrf, Number((baseINSS - inss).toFixed(2)));
    const baseFGTS = num(espelho?.base_fgts, salarioItem);

    // Linhas do documento. A lista de eventos gravada pelo motor é a fonte; o
    // fallback (competência antiga sem `detalheEventos`) monta o mínimo que a
    // folha sempre teve: salário-base, INSS, IRRF e benefícios ativos.
    let proventos: Array<{ codigo: string; descricao: string; referencia: number | null; valor: number }>;
    let descontos: Array<{ codigo: string; descricao: string; referencia: number | null; valor: number }>;
    if (eventos.length > 0) {
      proventos = eventos
        .filter((e) => e.tipo === 'provento')
        .map((e) => ({ codigo: e.codigo, descricao: e.descricao, referencia: null, valor: num(e.valor) }));
      descontos = eventos
        .filter((e) => e.tipo === 'desconto')
        .map((e) => ({ codigo: e.codigo, descricao: e.descricao, referencia: null, valor: num(e.valor) }));
    } else {
      const beneficioDesconto = (b: any): number => {
        if (b.tipo?.codigo === 'VT') return Math.min(Number(b.valor ?? 0), num(colaborador.salario_base) * 0.06);
        return Number(b.desconto ?? 0);
      };
      proventos = [{ codigo: '001', descricao: 'Salário Base', referencia: diasTrabalhados, valor: salarioItem }];
      descontos = [
        { codigo: '101', descricao: 'INSS', referencia: null, valor: inss },
        { codigo: '102', descricao: 'IRRF', referencia: null, valor: irrf },
        ...(beneficios || [])
          .map((b: any) => ({ b, valor: beneficioDesconto(b) }))
          .filter((x) => x.valor > 0)
          .map((x, i: number) => ({
            codigo: `1${10 + i}`,
            descricao: x.b.tipo?.nome || 'Benefício',
            referencia: null as number | null,
            valor: x.valor,
          })),
      ];
    }

    const holerite = {
      colaborador: {
        // Nome/CPF/cargo/departamento do retrato gravado no cálculo: o holerite é
        // documento histórico e não muda porque o cadastro mudou depois.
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
      folhaId: folha.id,
      statusFolha: folha.status,
      proventos,
      descontos,
      totais: {
        totalProventos,
        totalDescontos,
        liquido,
        fgts,
        baseINSS,
        baseIRRF,
        baseFGTS,
        dependentesIRRF: num(espelho?.dependentes_irrf, dependentes ?? 0),
      },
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
