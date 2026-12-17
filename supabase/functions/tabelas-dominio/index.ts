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

import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { cachePublic, cachedFetch, getCacheStats } from '../_shared/cache.ts';
import { getCorsHeaders, handlePreflight } from '../_shared/contract.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { COLUMNS_MAP, ORDER_MAP, SUPPORTED_TYPES, TABLE_MAP, type DomainType } from './mapas.ts';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

// Inicializa cliente Supabase
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Desempate da ordenação — as faixas de INSS/IRRF precisam sair na ordem da
// tabela legal (1ª, 2ª, ...) dentro de cada exercício.
const ORDER_TIEBREAK: Partial<Record<DomainType, string>> = { irrf: 'id', inss: 'id' };

serve(async (req) => {
  const url = new URL(req.url);
  // `type` vem da querystring (GET) ou do body — o frontend chama via
  // functions.invoke com `body: { type }`.
  let type = url.searchParams.get('type')?.toLowerCase() as DomainType | null;
  if (!type && req.method === 'POST') {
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
        const body = JSON.parse(text);
        if (body && typeof body.type === 'string') {
          type = body.type.toLowerCase() as DomainType;
        }
      }
    } catch {
      /* read interrompido ou JSON inválido — o 400 abaixo cobre */
    }
  }

  // E-077: CORS via allowlist compartilhada (sem wildcard fixo)
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  // Validação de tipo
  if (!type || !SUPPORTED_TYPES.includes(type)) {
    return new Response(
      JSON.stringify({
        error: 'Tipo inválido',
        supported: SUPPORTED_TYPES,
        example: '/functions/v1/tabelas-dominio?type=cbo',
      }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          ...cachePublic(60),
          ...getCorsHeaders(req),
        },
      }
    );
  }

  try {
    // Endpoint público — throttle por IP (tabelas de domínio são estáticas;
    // 120/min por IP é folgado para uso legítimo e barre scraping agressivo).
    const rlAdmin = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const rl = await checkRateLimit(rlAdmin as never, {
      key: `tabelas-dominio:${getClientIp(req)}`,
      limit: 120,
      windowSec: 60,
    });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const cacheKey = `domain:${type}`;
    const table = TABLE_MAP[type];
    const columns = COLUMNS_MAP[type];

    // As faixas de INSS/IRRF têm um exercício por linha desde a carga de
    // 14210000: sem filtrar, 2025 e 2026 vinham na mesma resposta e o front
    // não tinha como saber de que ano era cada faixa.
    const anoParam = url.searchParams.get('ano');
    const filtrarAno = (type === 'inss' || type === 'irrf') && !!anoParam;
    const ano = filtrarAno ? Number(anoParam) : null;
    // O cache também precisa do ano na chave: `domain:inss` servia 2025 e 2026
    // indiscriminadamente para quem pedisse qualquer exercício.
    const chaveCache = filtrarAno ? `${cacheKey}:${ano}` : cacheKey;

    // Usa cachedFetch para evitar queries repetidas
    const data = await cachedFetch(
      chaveCache,
      async () => {
        let consulta = supabase.from(table).select(columns);
        if (filtrarAno && ano !== null && Number.isFinite(ano)) {
          consulta = consulta.eq('ano', ano);
        }
        consulta = consulta.order(ORDER_MAP[type], { ascending: true });
        const tiebreak = ORDER_TIEBREAK[type];
        if (tiebreak) consulta = consulta.order(tiebreak, { ascending: true });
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
          ...cachePublic(CACHE_TTL_MS / 1000),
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
});
