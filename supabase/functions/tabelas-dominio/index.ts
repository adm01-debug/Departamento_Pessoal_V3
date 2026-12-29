/**
 * Edge Function: Domain Tables (CBO, CNAE, IRRF, INSS)
 * P4-067: Cache in-memory para tabelas estáticas
 *
 * GET /functions/v1/tabelas-dominio?type=cbo
 * GET /functions/v1/tabelas-dominio?type=cnae
 * GET /functions/v1/tabelas-dominio?type=irrf
 * GET /functions/v1/tabelas-dominio?type=inss
 * GET /functions/v1/tabelas-dominio?type=feriados
 * GET /functions/v1/tabelas-dominio?type=rubricas
 *
 * TTL: 5 minutos (300s) para todas as tabelas de domínio
 * Resposta: Cache-Control: public, max-age=300
 */

import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { cachePrivate, cachePublic, cachedFetch, getCacheStats } from '../_shared/cache.ts';
import { getCorsHeaders, handlePreflight, createErrorResponse, createValidationErrorResponse } from '../_shared/contract.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { ANO_COLUNA, COLUMNS_MAP, ORDER_MAP, SUPPORTED_TYPES, TABLE_MAP, type DomainType } from './mapas.ts';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

const ParamsSchema = z.object({
  type: z.string().toLowerCase().pipe(z.enum(SUPPORTED_TYPES)),
  ano: z.coerce.number().int().min(2000).max(2100).nullish(),
});

// Feriados e rubricas têm linha própria de cada empresa: saem as gerais e as da empresa de quem pede.
const POR_EMPRESA: ReadonlySet<DomainType> = new Set<DomainType>(['feriados', 'rubricas']);

// Inicializa cliente Supabase
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Desempate da ordenação — as faixas de INSS/IRRF precisam sair na ordem da
// tabela legal (1ª, 2ª, ...) dentro de cada exercício.
const ORDER_TIEBREAK: Partial<Record<DomainType, string>> = { irrf: 'id', inss: 'id' };

export async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  // `type` vem da querystring (GET) ou do body — o frontend chama via
  // functions.invoke com `body: { type }`.
  let tipoBruto: unknown = url.searchParams.get('type') ?? undefined;
  // Exercicio: faixas de INSS/IRRF existem por ano-calendario. Sem isso o
  // frontend recebia a tabela inteira e filtrava em memoria.
  let anoBruto: unknown = url.searchParams.get('ano') ?? undefined;
  if ((!tipoBruto || anoBruto === undefined) && req.method === 'POST') {
    // Body só carrega {type} — leitura bounded: soma bytes reais e cancela acima
    // de 1KB mesmo em chunked sem Content-Length (antes do rate-limit).
    try {
      const reader = req.body?.getReader();
      if (reader) {
        const decoder = new TextDecoder();
        let bytes = 0;
        let text = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 1024) {
            return new Response(JSON.stringify({ error: 'Payload muito grande' }), {
              status: 413,
              headers: { 'Content-Type': 'application/json', ...getCorsHeaders(req) },
            });
          }
          text += decoder.decode(value, { stream: true });
        }
        const body = text ? JSON.parse(text) : null;
        tipoBruto = body?.type ?? tipoBruto;
        anoBruto = body?.ano ?? anoBruto;
      }
    } catch {
      return createErrorResponse('JSON inválido', 400, 'INVALID_JSON', undefined, req);
    }
  }

  // E-077: CORS via allowlist compartilhada (sem wildcard fixo)
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  const entrada = ParamsSchema.safeParse({ type: tipoBruto, ano: anoBruto });
  if (!entrada.success) return createValidationErrorResponse(entrada.error, req);
  const { type } = entrada.data;
  const ano = entrada.data.ano ?? undefined;

  try {
    // Endpoint público — throttle por IP (tabelas de domínio são estáticas;
    // uma sessão faz ~100/min e o escritório inteiro sai por um IP só).
    const rlAdmin = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const rl = await checkRateLimit(rlAdmin as never, {
      key: `tabelas-dominio:${getClientIp(req)}`,
      limit: 1200,
      windowSec: 60,
    });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const anoFiltro = ANO_COLUNA[type] ? ano : undefined;
    let empresas: string[] | null = null;
    if (POR_EMPRESA.has(type)) {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
      const { data: sessao, error: erroSessao } = token
        ? await supabase.auth.getUser(token)
        : { data: { user: null }, error: null };
      if (erroSessao || !sessao?.user) {
        return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
      }
      const { data: vinculos, error: erroVinculos } = await supabase
        .from('user_empresas').select('empresa_id').eq('user_id', sessao.user.id);
      if (erroVinculos) throw erroVinculos;
      empresas = [...new Set((vinculos ?? []).map((v: { empresa_id: string }) => v.empresa_id))].sort();
    }
    const cacheKey = `domain:${type}` + (anoFiltro === undefined ? '' : `:${anoFiltro}`) +
      (empresas === null ? '' : `:${empresas.join(',')}`);
    const table = TABLE_MAP[type];
    const columns = COLUMNS_MAP[type];

    // Usa cachedFetch para evitar queries repetidas
    const data = await cachedFetch(
      cacheKey,
      async () => {
        const tiebreak = ORDER_TIEBREAK[type];
        let consulta = supabase.from(table).select(columns).order(ORDER_MAP[type], { ascending: true });
        if (tiebreak) consulta = consulta.order(tiebreak, { ascending: true });
        if (anoFiltro !== undefined) consulta = consulta.eq('ano', anoFiltro);
        if (empresas !== null) {
          consulta = consulta.or(
            ['empresa_id.is.null', ...(empresas.length ? [`empresa_id.in.(${empresas.join(',')})`] : [])].join(','),
          );
        }
        const { data, error } = await consulta;

        if (error) throw error;
        return data || [];
      },
      CACHE_TTL_MS
    );

    // Endpoint de stats para monitoramento — exige usuário autenticado
    // (expõe internals do cache; o path público fica sem rate limit pesado
    // mas o de stats é gated).
    if (url.searchParams.get('stats') === 'true') {
      const authHeader = req.headers.get('Authorization') ?? '';
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      const { data: authData, error: authErr } = token
        ? await supabase.auth.getUser(token)
        : { data: { user: null }, error: null };
      if (authErr || !authData?.user) {
        return new Response(JSON.stringify({ error: 'Autenticacao obrigatoria para stats' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json', ...getCorsHeaders(req) },
        });
      }
      return new Response(
        JSON.stringify({
          data,
          count: data.length,
          cache: getCacheStats(),
          type,
          table,
        }),
        {
          headers: {
            'Content-Type': 'application/json',
            // no-store: resposta autenticada não pode ser replayada por cache
            // compartilhado para um cliente sem token.
            'Cache-Control': 'no-store',
            ...getCorsHeaders(req),
          },
        }
      );
    }

    return new Response(
      JSON.stringify({
        type,
        table,
        count: data.length,
        data,
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          ...getCorsHeaders(req),
          ...(empresas === null ? cachePublic(CACHE_TTL_MS / 1000) : cachePrivate(CACHE_TTL_MS / 1000)),
          ...getCorsHeaders(req),
        },
      }
    );
  } catch (error) {
    console.error(`[tabelas-dominio] Erro ao buscar ${type}:`, error);
    return new Response(
      JSON.stringify({ error: 'Erro interno ao buscar dados' }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );
  }
}

if (import.meta.main) serve(handler);
