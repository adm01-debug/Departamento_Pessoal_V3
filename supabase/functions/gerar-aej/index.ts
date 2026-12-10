// Gera AEJ (Arquivo Eletrônico de Jornada) conforme Portaria MTP 671/2021 - Anexo I.
// Layout MVP: Registro 1 (cabeçalho), 5 (colaboradores/vínculos), 3 (marcações), 9 (trailer).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { ArquivoBody, DIAS_MAXIMOS_ARQUIVO, diasDoPeriodo } from '../_shared/arquivoPeriodo.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { paginar } from '../_shared/paginar.ts';
import { requireAal2 } from '../_shared/aal2.ts';

const TZ = "America/Sao_Paulo";
const CRLF = "\r\n";
// Paginação defensiva: 1000 ≤ max-rows padrão do PostgREST. Um lote maior que
// o limite da instância retornaria página curta e o loop `length < LOTE`
// terminaria cedo, omitindo marcações do AEJ.
const LOTE_BATIDAS = 1000;

function pad(v: string | number, len: number, char = "0", left = true): string {
  const s = String(v ?? "");
  if (s.length >= len) return s.slice(0, len);
  return left ? s.padStart(len, char) : s.padEnd(len, char);
}

function onlyDigits(s: string | null | undefined): string {
  return (s ?? "").replace(/\D+/g, "");
}

function fmtDate(iso: string): string {
  // dd/MM/yyyy em America/Sao_Paulo
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric",
  }).formatToParts(d);
  const m = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${m.day}${m.month}${m.year}`;
}

function fmtTime(iso: string): string {
  // HHmm em America/Sao_Paulo
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const m = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${m.hour}${m.minute}`;
}

async function sha256Hex(text: string): Promise<string> {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supa = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userRes } = await supa.auth.getUser();
    const userId = userRes?.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Etapa 212: AEJ expõe PIS/jornada de todos os colaboradores da empresa —
    // função fiscal sensível, mesmo step-up AAL2 de calcular-folha, antes do
    // rate limit e da autorização.
    const aal = requireAal2(req);
    if (!aal.ok) return aal.response!;

    const rlAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(rlAdmin, { key: `gerar-aej:${userId}`, limit: 5, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    // QA-207: as datas entram em campo de largura fixa do arquivo legal
    // (registros 1 e 5) e nas consultas `.gte/.lte`. Valor fora de AAAA-MM-DD
    // (`2026/01/01`) gerava arquivo com campo deslocado; data inválida derrubava
    // a consulta e devolvia 500. Validar na borda evita os dois.
    const _parsed = ArquivoBody.safeParse(_pb ?? {});
    if (!_parsed.success) {
      const errosCampos = _parsed.error.issues.filter((i: { code: string; received?: unknown }) => i.code === 'invalid_type' && i.received === 'undefined');
      if (errosCampos.length) {
        return new Response(JSON.stringify({ error: "empresa_id, periodo_inicio, periodo_fim são obrigatórios" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return createValidationErrorResponse(_parsed.error, req);
    }
    const { empresa_id, periodo_inicio, periodo_fim } = _parsed.data;

    // Teto de janela: um pedido de anos montava o arquivo inteiro em memória
    // num endpoint limitado a 5 requisições/minuto. 366 dias cobre o uso fiscal
    // (ano civil); períodos maiores precisam ser pedidos em partes.
    const _dias = diasDoPeriodo(periodo_inicio, periodo_fim);
    if (_dias > DIAS_MAXIMOS_ARQUIVO) {
      return createErrorResponse(
        `Período muito longo: ${_dias} dias (máximo ${DIAS_MAXIMOS_ARQUIVO}). Gere em partes.`,
        400,
        'PERIODO_MUITO_LONGO',
        undefined,
        req,
      );
    }

    // AEJ contém PIS/jornada de TODOS os colaboradores da empresa — requer
    // papel RH/admin NAQUELA empresa (pode_gerir_rh_para, a mesma regra das
    // outras edges). O gate anterior aceitava 'rh' global de user_roles +
    // vínculo simples — um rh de qualquer contexto baixava o AEJ da empresa.
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { requireRh } = await import('../_shared/authz.ts');
    const authz = await requireRh(admin, userId, empresa_id, req);
    if (authz.denied) return authz.denied;

    // Trilha LGPD — export massivo de PIS/jornada deve ficar registrado.
    // Best-effort: falha no log não bloqueia a geração.
    const { error: piiLogErr } = await admin.from("pii_access_logs").insert({
      user_id: userId,
      empresa_id,
      tabela: "aej_jornada",
      acao: "export",
      registro_count: 1,
      ip: getClientIp(req),
      user_agent: req.headers.get("user-agent"),
    });
    if (piiLogErr) console.warn("[gerar-aej] pii_access_logs insert falhou:", piiLogErr.message);

    // Empresa
    const { data: empresa, error: eEmp } = await admin
      .from("empresas").select("id,cnpj,razao_social").eq("id", empresa_id).maybeSingle();
    if (eEmp || !empresa) throw new Error("Empresa não encontrada");
    const cnpj = onlyDigits((empresa as any).cnpj);
    if (cnpj.length !== 14) throw new Error("CNPJ da empresa inválido");

    // Colaboradores ativos com PIS — paginado: o PostgREST corta em 1000 linhas
    // sem erro e o arquivo legal sairia incompleto em silêncio (etapa 238).
    const colabs = await paginar(
      (inicio, fim) =>
        admin
          .from("colaboradores")
          .select("id,nome_completo,pis_pasep,cpf,data_admissao,matricula")
          .eq("empresa_id", empresa_id)
          .in("status", ["ativo", "afastado"])
          .order("id")
          .range(inicio, fim),
      "colaboradores do arquivo",
    );

    const colabList = (colabs ?? []) as Array<{
      id: string; nome_completo: string; pis_pasep: string | null;
      cpf: string | null; data_admissao: string | null; matricula: string | null;
    }>;
    const colabById = new Map(colabList.map(c => [c.id, c]));
    const semPis = colabList.filter(c => onlyDigits(c.pis_pasep).length !== 11).length;
    const colabValidos = colabList.filter(c => onlyDigits(c.pis_pasep).length === 11);

    // Cabeçalho (Registro 1)
    const geracaoAgora = new Date().toISOString();
    const lines: string[] = [];
    let nsr = 1;

    // Reg 1: NSR(9) + tipo(1=1) + cnpj(14) + cei(12) + razao(150) + data_ini(8) + data_fim(8) + data_ger(8) + hora_ger(4) + tipo_id(1=1 CNPJ)
    lines.push(
      pad(nsr++, 9) + "1" + pad(cnpj, 14) + pad(onlyDigits((empresa as any).cei ?? ""), 12) +
      pad((empresa as any).razao_social ?? "", 150, " ", false) +
      pad(periodo_inicio.replaceAll("-", "").slice(6, 8) + periodo_inicio.replaceAll("-", "").slice(4, 6) + periodo_inicio.replaceAll("-", "").slice(0, 4), 8) +
      pad(periodo_fim.replaceAll("-", "").slice(6, 8) + periodo_fim.replaceAll("-", "").slice(4, 6) + periodo_fim.replaceAll("-", "").slice(0, 4), 8) +
      fmtDate(geracaoAgora) + fmtTime(geracaoAgora) + "1"
    );

    // Reg 5: Vínculo do colaborador. NSR(9) + tipo(5) + data_evento(8) + pis(12) + cpf(12) + nome(52) + data_adm(8) + matricula(30)
    for (const c of colabValidos) {
      const admDate = c.data_admissao ?? periodo_inicio;
      lines.push(
        pad(nsr++, 9) + "5" +
        pad(admDate.replaceAll("-", "").slice(6, 8) + admDate.replaceAll("-", "").slice(4, 6) + admDate.replaceAll("-", "").slice(0, 4), 8) +
        pad(onlyDigits(c.pis_pasep), 12) +
        pad(onlyDigits(c.cpf), 12) +
        pad((c.nome_completo ?? "").toUpperCase(), 52, " ", false) +
        pad(admDate.replaceAll("-", "").slice(6, 8) + admDate.replaceAll("-", "").slice(4, 6) + admDate.replaceAll("-", "").slice(0, 4), 8) +
        pad(c.matricula ?? c.id.slice(0, 8), 30, " ", false)
      );
    }

    // Reg 3: Marcações. NSR(9) + tipo(3) + data(8) + hora(4) + pis(12)
    let totalMarcacoes = 0;
    if (colabValidos.length > 0) {
      const colabIds = colabValidos.map(c => c.id);

      // batidas_ponto usa colunas data+hora (não existe data_hora).
      const diasComBatida = new Set<string>(); // 'colab|data'
      let offset = 0;
      while (true) {
        const { data: batch, error } = await admin
          .from("batidas_ponto")
          .select("colaborador_id,data,hora")
          .eq("empresa_id", empresa_id)
          .in("colaborador_id", colabIds)
          .gte("data", periodo_inicio)
          .lte("data", periodo_fim)
          // Paginação por OFFSET exige ORDER BY total — sem o desempate por
          // id, empates em (data,hora) na fronteira de página podiam omitir
          // ou duplicar marcações no AEJ.
          .order("data", { ascending: true })
          .order("hora", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + LOTE_BATIDAS - 1);
        if (error) throw error;
        if (!batch || batch.length === 0) break;

        for (const b of batch) {
          const c = colabById.get((b as any).colaborador_id);
          if (!c) continue;
          diasComBatida.add(`${(b as any).colaborador_id}|${(b as any).data}`);
          const iso = `${(b as any).data}T${String((b as any).hora).slice(0, 5)}:00-03:00`;
          lines.push(
            pad(nsr++, 9) + "3" + fmtDate(iso) + fmtTime(iso) + pad(onlyDigits(c.pis_pasep), 12)
          );
          totalMarcacoes++;
        }
        if (batch.length < LOTE_BATIDAS) break;
        offset += LOTE_BATIDAS;
      }

      // Ponte G-049 por DIA: um colaborador pode ter batidas num dia e só o
      // timesheet (registros_ponto) noutro — exclui-se por (colab, data), não
      // por colaborador inteiro. Paginado como as batidas.
      let offReg = 0;
      while (true) {
        const { data: regs, error: rErr } = await admin
          .from("registros_ponto")
          .select("colaborador_id,data,entrada_1,saida_1,entrada_2,saida_2,entrada_3,saida_3")
          .eq("empresa_id", empresa_id)
          .in("colaborador_id", colabIds)
          .gte("data", periodo_inicio)
          .lte("data", periodo_fim)
          .order("data", { ascending: true })
          .order("id", { ascending: true }) // desempate p/ OFFSET determinístico
          .range(offReg, offReg + LOTE_BATIDAS - 1);
        if (rErr) throw rErr;
        if (!regs || regs.length === 0) break;
        for (const reg of regs) {
          const key = `${(reg as any).colaborador_id}|${(reg as any).data}`;
          if (diasComBatida.has(key)) continue; // dia já coberto por batidas reais
          const c = colabById.get((reg as any).colaborador_id);
          if (!c) continue;
          for (const k of ["entrada_1", "saida_1", "entrada_2", "saida_2", "entrada_3", "saida_3"] as const) {
            const hora = (reg as any)[k];
            if (!hora) continue;
            const iso = `${(reg as any).data}T${String(hora).slice(0, 5)}:00-03:00`;
            lines.push(
              pad(nsr++, 9) + "3" + fmtDate(iso) + fmtTime(iso) + pad(onlyDigits(c.pis_pasep), 12)
            );
            totalMarcacoes++;
          }
        }
        if (regs.length < LOTE_BATIDAS) break;
        offReg += LOTE_BATIDAS;
      }
    }

    // Reg 9: Trailer. NSR(9) + tipo(9) + qtd_tipo2(9) + qtd_tipo3(9) + qtd_tipo4(9) + qtd_tipo5(9) + qtd_tipo6(9) + qtd_tipo7(9)
    lines.push(
      pad(nsr++, 9) + "9" + pad(0, 9) + pad(totalMarcacoes, 9) + pad(0, 9) +
      pad(colabValidos.length, 9) + pad(0, 9) + pad(0, 9)
    );

    const conteudo = lines.join(CRLF) + CRLF;
    const hash = await sha256Hex(conteudo);
    const bytes = new TextEncoder().encode(conteudo).length;

    // Persistir metadata (idempotência garantida por unique index)
    const { data: geracao, error: gerErr } = await admin
      .from("aej_geracoes")
      .upsert({
        empresa_id, periodo_inicio, periodo_fim,
        total_colaboradores: colabValidos.length,
        total_marcacoes: totalMarcacoes,
        colaboradores_sem_pis: semPis,
        tamanho_bytes: bytes,
        hash_sha256: hash,
        status: "gerado",
        gerado_por: userId,
      }, { onConflict: "empresa_id,periodo_inicio,periodo_fim,hash_sha256" })
      .select().maybeSingle();
    if (gerErr) throw gerErr;

    return new Response(JSON.stringify({
      ok: true,
      geracao_id: (geracao as any)?.id,
      hash_sha256: hash,
      tamanho_bytes: bytes,
      total_marcacoes: totalMarcacoes,
      total_colaboradores: colabValidos.length,
      colaboradores_sem_pis: semPis,
      conteudo, // TXT completo (base64 opcional em versões futuras)
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    captureException(e, { fn: 'gerar-aej' });
    return new Response(JSON.stringify({ error: 'Erro interno' }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
