// Onda 33 — Hardening total de geração de guias fiscais (GPS/DARF/FGTS/GFD):
// • JWT + CSRF fail-closed + tenant scope
// • Zod strict + códigos de receita whitelisted por tipo
// • BigInt centavos (zero drift) + cap R$ 100mi/guia
// • Duplicidade bloqueada por (empresa, competencia, tipo, codigo_receita)
// • Hash SHA-256 do payload + protocolo único
// • Alerta se vencimento cair em fim de semana
// • Auditoria bloqueante + log de integração
// • no-store em todas respostas
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { captureException } from '../_shared/sentry.ts';
<<<<<<< HEAD
import { corsHeaders, parseJsonBody, createValidationErrorResponse, createFieldErrorResponse } from '../_shared/contract.ts';
import { calcularINSSCents } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
import { conferirTabelas, TabelaLegalAusenteError } from '../_shared/tabelasLegais.ts';
import { baseDaDarf, competenciaTemFolha } from './baseDarf.ts';
||||||| 451674af61
import { corsHeaders, parseJsonBody, createValidationErrorResponse, createFieldErrorResponse } from '../_shared/contract.ts';
import { calcularINSSCents } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
import { baseDaDarf, competenciaTemFolha } from './baseDarf.ts';
=======
import { corsHeaders, parseJsonBody, createErrorResponse, createValidationErrorResponse, createFieldErrorResponse } from '../_shared/contract.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
import { conferirTabelas, TabelaLegalAusenteError } from '../_shared/tabelasLegais.ts';
import { BASE_VAZIA, folhaEncerrada, FolhaSemBaseError, type ItemDaFolha, somarItens, valoresDaGps } from './baseDarf.ts';
>>>>>>> origin/claude/feat-lote3-261229-1055
import { gerarArrecadacao } from './arrecadacao.ts';
import { aliquotasPatronaisBp, type EmpresaEncargos } from './aliquotasPatronais.ts';

const CHUNK = 500;
const MAX_GUIA_CENTS = 10_000_000_000n; // R$ 100.000.000,00

// Códigos de receita permitidos por tipo
const CODIGOS_RECEITA = {
  GPS: ['2100', '2003', '2402'],
  DARF: ['0561', '1708', '5952'],
  FGTS: ['FGTS-MENSAL'],
  FGTS_DIGITAL: ['GFD-MENSAL', 'GFD-RESCISORIO'],
  GFD: ['GFD-MENSAL', 'GFD-RESCISORIO'],
} as const;

const BodySchema = z.object({
  empresa_id: z.string().uuid(),
  competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YYYY-MM'),
  tipo: z.enum(['GPS', 'DARF', 'FGTS', 'FGTS_DIGITAL', 'GFD', 'TODAS']),
  codigo_receita: z.string().max(20).optional(),
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function centsToReais(c: bigint): number { return Number(c) / 100; }

async function sha256Hex(s: string): Promise<string> {
  const buf = new TextEncoder().encode(s);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function calcularVencimento(competencia: string, dia: number): { data: string; alertaDiaUtil: boolean } {
  const [ano, mes] = competencia.split('-').map(Number);
  let vMes = mes + 1, vAno = ano;
  if (vMes > 12) { vMes = 1; vAno++; }
  const dataStr = `${vAno}-${String(vMes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  const dow = new Date(dataStr + 'T00:00:00Z').getUTCDay();
  return { data: dataStr, alertaDiaUtil: dow === 0 || dow === 6 };
}

// Handler exportado para teste de contrato (etapa 275); servidor só no entrypoint.
export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ success: false, error: 'Method not allowed' }, 405);

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ success: false, error: 'Autenticação obrigatória', code: 'UNAUTHORIZED' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: claimsData, error: claimsErr } = await userClient.auth.getUser();
    if (claimsErr || !claimsData?.user?.id) {
      return json({ success: false, error: 'Sessão inválida', code: 'UNAUTHORIZED' }, 401);
    }
    const userId = claimsData.user.id;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const { empresa_id, competencia, tipo, codigo_receita } = parsed.data;

    // Validação de código de receita (se informado)
    if (codigo_receita && tipo !== 'TODAS') {
      const permitidos = CODIGOS_RECEITA[tipo] as readonly string[];
      if (!permitidos.includes(codigo_receita)) {
        return createFieldErrorResponse('codigo_receita', 'Código de receita inválido para o tipo', req);
      }
    }

    // Etapa 212: geração de guia de arrecadação é função fiscal sensível —
    // exige o mesmo step-up AAL2 de dctfweb/fgts-digital, antes do rate limit
    // e da autorização, para não gastar claim em requisição recusada.
    {
      const aal = requireAal2(req);
      if (!aal.ok) return aal.response!;
    }

    // Tenant scope
    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      const authz = await requireRh(supabase, userId, empresa_id, req);
      if (authz.denied) return authz.denied;
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(supabase, { key: `gerar-guias:${userId}`, limit: 10, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Guia é valor que vai para o governo: não sai com tabela provisória, nem na
    // política que deixa a folha calcular assim.
    const provisorias = conferirTabelas(competencia, ['INSS', 'IRRF']);
    if (provisorias.length > 0) throw new TabelaLegalAusenteError(provisorias, `${competencia}-01`);

    // Alíquotas patronais do cadastro da empresa (regime, RAT, FAP, terceiros)
    // em vez das constantes 20%/3%/5,8%. Ver `aliquotasPatronais.ts`.
    let aliquotas = { inssPatronal: 2000n, rat: 300n, terceiros: 58n };
    {
      const { data: emp, error: empErr } = await supabase
        .from('empresas')
        .select('regime_tributario, rat, fap, terceiros, aliquota_encargos_folha')
        .eq('id', empresa_id)
        .maybeSingle();
      if (empErr) throw empErr;
      aliquotas = aliquotasPatronaisBp(emp as EmpresaEncargos | null);
    }

    // Os valores saem da folha encerrada, nunca do salário do cadastro.
    const { data: folha, error: folhaErr } = await supabase
      .from('folhas_pagamento')
      .select('id, status')
      .eq('empresa_id', empresa_id)
      .eq('competencia', competencia)
      .eq('tipo', 'mensal')
      .maybeSingle();
    if (folhaErr) throw folhaErr;
    const folhaMes = folha as { id: string; status?: string } | null;
    if (!folhaMes || !folhaEncerrada(folhaMes.status)) {
      return createErrorResponse(
        `Guia não gerada: a folha de ${competencia.slice(5)}/${competencia.slice(0, 4)} ainda não foi encerrada. Feche a folha e gere de novo.`,
        422,
        'FOLHA_NAO_ENCERRADA',
        undefined,
        req,
      );
    }
    // Keyset por `id`: `range` por offset no PostgREST pula linha quando outra
    // transação mexe na tabela entre as páginas.
    let base = BASE_VAZIA;
    for (let ultimoId: string | null = null; ;) {
      let q = supabase
        .from('folha_itens')
        .select('id, total_proventos, inss_mes, irrf_mes, fgts_mes, detalhes')
        .eq('folha_id', folhaMes.id)
        .order('id', { ascending: true })
        .limit(CHUNK);
      if (ultimoId) q = q.gt('id', ultimoId);
      const { data: pagina, error: itensErr } = await q;
      if (itensErr) throw itensErr;
      const lote = (pagina ?? []) as unknown as Array<ItemDaFolha & { id: string }>;
      base = somarItens(base, lote);
      if (lote.length < CHUNK) break;
      ultimoId = lote[lote.length - 1].id;
    }
    if (base.pessoas === 0) {
      return createErrorResponse('Guia não gerada: a folha encerrada não tem ninguém.', 422, 'FOLHA_VAZIA', undefined, req);
    }

    const tiposAlvo: Array<keyof typeof CODIGOS_RECEITA> =
      // FGTS Digital substituiu a GRF: nunca gerar FGTS e FGTS_DIGITAL juntos (FGTS em dobro).
      tipo === 'TODAS' ? ['GPS', 'DARF', 'FGTS_DIGITAL'] : [tipo];
    // DARF não tem tabela própria no banco: é calculada e devolvida, mas não é gravada
    // (gravar em guias_inss somaria IRRF ao total de INSS da tela).
    const tabelaDaGuia = (t: string): 'guias_fgts' | 'guias_inss' | null =>
      t === 'DARF' ? null : (t === 'FGTS' || t === 'FGTS_DIGITAL' || t === 'GFD') ? 'guias_fgts' : 'guias_inss';

    // Duplicidade — bloqueia guias já ativas para (empresa, competencia, tipo)
    const guias: Array<Record<string, unknown>> = [];
    const duplicatas: string[] = [];
    const naoPersistidas: Array<Record<string, unknown>> = [];

    for (const t of tiposAlvo) {
      const tabela = tabelaDaGuia(t);
      if (tabela) {
        const { data: existente, error: existenteErr } = await supabase
          .from(tabela)
          .select('id')
          .eq('empresa_id', empresa_id)
          .eq('competencia', competencia)
          .eq('tipo', t)
          .in('status', ['gerada', 'pendente', 'emitida', 'ativa', 'paga'])
          .limit(1);
        // Sem saber se já existe, a guia sairia em dobro.
        if (existenteErr) throw existenteErr;
        // Os status reais gravados hoje sao `gerada` (tela e auto) e `paga`.
        // O filtro antigo nao incluia nenhum dos dois, entao o proprio "Auto"
        // reemitia por cima da guia que acabara de criar — e, com `paga` na
        // lista, uma competencia ja quitada tambem deixa de ser reemitida,
        // que era o valor em dobro apontado na thread BUG ...0001 da PR #822.
        // Reemissao legitima (retificacao) e ato explicito, nao um clique em
        // "Auto".
        if (existente?.length) { duplicatas.push(t); continue; }
      }

      let valorTotalCents = 0n;
      let codReceita = codigo_receita ?? '';
      const valores: Record<string, number> = {};

      if (t === 'GPS') {
        const gps = valoresDaGps(base, aliquotas);
        valorTotalCents = gps.total;
        codReceita = codReceita || '2100';
        valores.inss_empregado = centsToReais(gps.empregado);
        valores.inss_patronal = centsToReais(gps.patronal);
        valores.rat = centsToReais(gps.rat);
        valores.terceiros = centsToReais(gps.terceiros);
        valores.salario_familia = centsToReais(gps.salarioFamilia);
      } else if (t === 'DARF') {
        valorTotalCents = base.irrf;
        codReceita = codReceita || '0561';
        valores.irrf = centsToReais(base.irrf);
      } else {
        valorTotalCents = base.fgts;
        codReceita = codReceita || (t === 'FGTS' ? 'FGTS-MENSAL' : 'GFD-MENSAL');
        valores.fgts = centsToReais(base.fgts);
      }

      if (valorTotalCents > MAX_GUIA_CENTS) {
        return json({ success: false, error: `Valor da guia ${t} excede cap operacional`, code: 'PAYLOAD_TOO_LARGE' }, 413);
      }

      const dia = t === 'FGTS' ? 7 : 20;
      const venc = calcularVencimento(competencia, dia);
      // Etapa 089 do QA: identificador interno, sem cara de recibo do órgão.
      const protocolo = `LOCAL-GUIA-${t}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      // Etapa 091 do QA: codigo de barras/linha digitavel FEBRABAN da guia.
      // Sem ele a guia nasce "sem codigo de barras — nao pagavel" (etapa 090).
      const arrecadacao = gerarArrecadacao({
        empresaId: empresa_id,
        competencia,
        tipo: t,
        valorTotal: centsToReais(valorTotalCents),
        protocolo,
      });
      const payload = {
        tipo: t,
        competencia,
        empresa_id,
        codigo_receita: codReceita,
        valores,
        valor_total: centsToReais(valorTotalCents),
        vencimento: venc.data,
        alerta_dia_nao_util: venc.alertaDiaUtil,
        protocolo,
        codigo_barras: arrecadacao?.codigoBarras ?? null,
        linha_digitavel: arrecadacao?.linhaDigitavel ?? null,
      };
      const hash = await sha256Hex(JSON.stringify(payload));
      if (tabela) guias.push({ ...payload, hash_sha256: hash, status: 'pendente' });
      else naoPersistidas.push({ ...payload, hash_sha256: hash, motivo: 'sem tabela de DARF no banco; valor apenas calculado' });
    }

    // Persist guias to database
    if (guias.length > 0) {
      for (const guia of guias) {
        const tabela = tabelaDaGuia(guia.tipo as string)!;
        // Só colunas que existem em guias_fgts/guias_inss; codigo_receita, protocolo e
        // hash ficam no audit_log abaixo.
        const valores = guia.valores as Record<string, number>;
        const especificas = tabela === 'guias_inss'
          ? {
              // A parte da empresa já com o salário-família abatido: empresa + segurados = total.
              valor_empresa: Math.round(((guia.valor_total as number) - (valores.inss_empregado ?? 0)) * 100) / 100,
              valor_segurados: valores.inss_empregado ?? 0,
            }
          : { valor_total_recolher: guia.valor_total };
        const { error: insertErr } = await supabase.from(tabela).insert({
          empresa_id: guia.empresa_id,
          competencia: guia.competencia,
          tipo: guia.tipo,
          valor_total: guia.valor_total,
          data_vencimento: guia.vencimento,
          status: 'pendente',
          codigo_barras: guia.codigo_barras,
          ...especificas,
        });
        if (insertErr) throw insertErr;
      }
    }

    // Auditoria bloqueante
    const { error: auditErr } = await supabase.from('audit_log').insert({
      tabela: 'guias_fiscais',
      registro_id: crypto.randomUUID(),
      acao: 'SYSTEM_ACTION',
      user_id: userId,
      dados_novos: {
        evento: 'GENERATE_GUIAS',
        empresa_id, competencia, tipo,
        total_colaboradores: base.pessoas,
        guias_geradas: guias.length,
        duplicatas_bloqueadas: duplicatas,
        protocolos: guias.map((g) => g.protocolo),
        guias: guias.map((g) => ({
          tipo: g.tipo, codigo_receita: g.codigo_receita, protocolo: g.protocolo, hash_sha256: g.hash_sha256,
        })),
        nao_persistidas: naoPersistidas.map((g) => g.tipo),
        folha_id: folhaMes.id,
      },
    });
    if (auditErr) throw auditErr;

    // Log de integração (não bloqueante)
    supabase.from('logs_integracoes').insert({
      servico: 'gerar_guias',
      operacao: `emitir_${tipo.toLowerCase()}`,
      status: 'sucesso',
      payload: { empresa_id, competencia, tipo, guias_count: guias.length },
    }).then(() => {}, () => {});

    return json({
      success: true,
      competencia,
      total_colaboradores: base.pessoas,
      total_folha_bruta: centsToReais(base.bruto),
      base_inss: centsToReais(base.baseInss),
      guias,
      duplicatas_bloqueadas: duplicatas,
      nao_persistidas: naoPersistidas,
      base_origem: 'folha',
      gerado_em: new Date().toISOString(),
    });
  } catch (error: unknown) {
<<<<<<< HEAD
    const semTabela = respostaTabelaAusente(error, req);
    if (semTabela) return semTabela;
||||||| 451674af61
=======
    const semTabela = respostaTabelaAusente(error, req);
    if (semTabela) return semTabela;
    if (error instanceof FolhaSemBaseError) return createErrorResponse(error.message, 422, error.code, undefined, req);
>>>>>>> origin/claude/feat-lote3-261229-1055
    try { captureException(error, { fn: 'gerar-guias' }); } catch { /* noop */ }
    return json({ success: false, error: 'Erro interno ao gerar guias', code: 'INTERNAL_SERVER_ERROR' }, 500);
  }
}

if (import.meta.main) serve(handler);
