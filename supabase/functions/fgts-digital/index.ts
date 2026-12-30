// Onda 31 — FGTS Digital hardened
// - JWT + CSRF + tenant scope
// - Competência AAAA-MM válida, não futura, ≤ 60 meses
// - Valor em BigInt centavos, > 0
// - Bloqueia duplicidade por (empresa, competencia, tipo) ativo
// - Vencimento obrigatório e ≥ hoje
// - Hash SHA-256 em auditoria + log em fgts_digital_logs

import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { mustWrite } from '../_shared/db-write.ts';
import { captureException } from '../_shared/sentry.ts';
import { ehViolacaoDeUnicidade } from '../_shared/duplicidade.ts';

const noStore = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

const bodySchema = z.object({
  empresa_id: z.string().uuid(),
  competencia: z.string().regex(/^\d{4}-\d{2}$/),
  tipo: z.enum(['mensal', 'rescisorio', 'complementar']),
  valor_total_centavos: z.number().int().positive().max(100_000_000_000),
  vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function competenciaValida(comp: string): { ok: boolean; msg?: string } {
  const [ay, am] = comp.split('-').map(Number);
  if (am < 1 || am > 12) return { ok: false, msg: 'Mês inválido' };
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  if (ay > y || (ay === y && am > m)) return { ok: false, msg: 'Competência futura' };
  const diff = (y - ay) * 12 + (m - am);
  if (diff > 60) return { ok: false, msg: 'Competência anterior a 60 meses' };
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
    );
    const service = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    const { data: claims, error: claimsErr } = await supabase.auth.getUser();
    if (claimsErr || !claims?.user?.id) {
      return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');
    }
    const userId = claims.user.id;

    // Etapa 212: transmissão ao FGTS Digital é função fiscal sensível —
    // exige o mesmo step-up AAL2 de calcular-folha/cnab-remessa, antes do
    // rate limit e da autorização, para não gastar claim em requisição recusada.
    const aal = requireAal2(req);
    if (!aal.ok) return aal.response!;

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;

    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const p = parsed.data;

    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      const authz = await requireRh(service, userId, p.empresa_id, req);
      if (authz.denied) return authz.denied;
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(service, { key: `fgts-digital:${userId}`, limit: 10, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const cc = competenciaValida(p.competencia);
    if (!cc.ok) return createErrorResponse(cc.msg!, 422, 'INVALID_COMPETENCIA');

    // vencimento não pode ser retroativo
    const hoje = new Date().toISOString().slice(0, 10);
    if (p.vencimento < hoje) {
      return createErrorResponse('Vencimento retroativo', 422, 'INVALID_DUE_DATE');
    }

    // Duplicidade por competencia+tipo. Em retry a guia existente e
    // reapresentada com o MESMO protocolo: o cliente reenvia a Idempotency-Key
    // no header e nao pode receber 409 nem uma segunda guia pela mesma
    // intencao (thread ANALYSIS ...0006 da PR #822).
    const { data: existente, error: existenteErr } = await service
      .from('guias_fgts_digital')
      .select('id, status, gfd_protocolo')
      .eq('empresa_id', p.empresa_id)
      .eq('competencia', p.competencia)
      .eq('tipo', p.tipo)
      .limit(1)
      .maybeSingle();
    if (existenteErr) throw existenteErr;
    if (existente) {
      // O par (empresa, competencia, tipo) tem no maximo uma guia, entao
      // devolver o protocolo existente e correto tanto para retry quanto para
      // reenvio — e nunca soma valor em dobro.
      if (existente.gfd_protocolo) {
        return new Response(
          JSON.stringify({
            success: true,
            id: existente.id,
            protocolo: existente.gfd_protocolo,
            status: existente.status,
            replayed: true,
          }),
          { status: 200, headers: noStore },
        );
      }
      return createErrorResponse(
        `Guia FGTS ${p.tipo} ${p.competencia} já existe (${existente.status})`,
        409, 'DUPLICATE_GUIDE',
      );
    }

    const payloadHash = await sha256Hex(JSON.stringify({
      empresa_id: p.empresa_id,
      competencia: p.competencia,
      tipo: p.tipo,
      valor_centavos: p.valor_total_centavos,
    }));

    // Etapa 089 do QA: nada é transmitido ao FGTS Digital (não há cliente do
    // órgão), então o identificador é explicitamente LOCAL- e o status é
    // `calculada`. Antes o prefixo FGD- e o status `gerada` imitavam um recibo.
    const protocolo = `LOCAL-FGD-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

    const { data: guia, error: insErr } = await service
      .from('guias_fgts_digital')
      .insert({
        empresa_id: p.empresa_id,
        competencia: p.competencia,
        tipo: p.tipo,
        valor_total: p.valor_total_centavos / 100,
        vencimento: p.vencimento,
        status: 'calculada',
        gfd_protocolo: protocolo,
        gfd_data_geracao: new Date().toISOString(),
      })
      .select('id')
      .single();

    // QA 142: o SELECT acima é só atalho — a garantia é o índice único
    // (empresa_id, competencia, tipo) da migration 20261204102000. Duplo clique
    // ou retry concorrente cai aqui com 23505; em vez de erro cru devolvemos a
    // guia que venceu a corrida, para a tela tratar como "já existe".
    if (ehViolacaoDeUnicidade(insErr)) {
      const { data: vencedora } = await service
        .from('guias_fgts_digital')
        .select('id, status, gfd_protocolo')
        .eq('empresa_id', p.empresa_id)
        .eq('competencia', p.competencia)
        .eq('tipo', p.tipo)
        .limit(1)
        .maybeSingle();
      if (vencedora) {
        return new Response(
          JSON.stringify({
            success: true,
            id: vencedora.id,
            protocolo: vencedora.gfd_protocolo,
            status: vencedora.status,
            replayed: true,
            duplicada: true,
          }),
          { status: 200, headers: noStore },
        );
      }
    }
    if (insErr || !guia) throw insErr ?? new Error('Falha ao gerar guia FGTS');

    // Log específico
    await service.from('fgts_digital_logs').insert({
      guia_id: guia.id,
      acao: 'GERACAO_LOCAL',
      detalhes: {
        protocolo,
        valor_centavos: p.valor_total_centavos,
        payload_sha256: payloadHash,
        usuario_id: userId,
      },
    });

    await mustWrite('auditoria:FGTS_DIGITAL_GERADA', service.from('auditoria').insert({
      acao: 'FGTS_DIGITAL_GERADA',
      entidade: 'guias_fgts_digital',
      entidade_id: guia.id,
      empresa_id: p.empresa_id,
      usuario_id: userId,
      dados_novos: {
        competencia: p.competencia,
        tipo: p.tipo,
        valor_centavos: p.valor_total_centavos,
        vencimento: p.vencimento,
        protocolo,
        payload_sha256: payloadHash,
      },
    }));

    return new Response(
      JSON.stringify({
        success: true,
        id: guia.id,
        protocolo,
        payload_sha256: payloadHash,
      }),
      { status: 201, headers: noStore },
    );
  } catch (err) {
    await captureException(err, { function: 'fgts-digital' });
    return createErrorResponse('Erro ao gerar guia FGTS Digital', 500, 'INTERNAL_ERROR');
  }
});
