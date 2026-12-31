// Gera o AEJ (Arquivo Eletrônico de Jornada, Portaria MTP 671/2021) no leiaute 002: ver ./leiaute.ts.
// Documento fiscal não sai pela metade: faltando CPF, jornada ou o número do relógio, devolve o que falta.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody, createFieldErrorResponse } from '../_shared/contract.ts';
import { ArquivoBody, DIAS_MAXIMOS_ARQUIVO, diasDoPeriodo } from '../_shared/arquivoPeriodo.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { paginar } from '../_shared/paginar.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { type ExpedienteDepartamento, expedienteCompleto } from "../_shared/expediente.ts";
import { type Ausencia, type Batida, type Horario, marcacoesDoDia, montarAej } from "./leiaute.ts";

const LOTE = 1000;

/** Quem é empregado: representante e PJ não têm jornada controlada aqui. */
const FORA = new Set(["pj", "representante"]);
type Linha = Record<string, any>;
async function sha256Hex(buf: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function handler(req: Request): Promise<Response> {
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
    if (!_parsed.success) return createValidationErrorResponse(_parsed.error, req);
    const { empresa_id, periodo_inicio, periodo_fim } = _parsed.data;

    // Teto de janela: um pedido de anos montava o arquivo inteiro em memória
    // num endpoint limitado a 5 requisições/minuto. 366 dias cobre o uso fiscal
    // (ano civil); períodos maiores precisam ser pedidos em partes.
    const _dias = diasDoPeriodo(periodo_inicio, periodo_fim);
    if (_dias > DIAS_MAXIMOS_ARQUIVO) {
      return createFieldErrorResponse(
        'periodo_fim',
        `Período muito longo: ${_dias} dias (máximo ${DIAS_MAXIMOS_ARQUIVO}). Gere em partes.`,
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

    const { data: empresa, error: eEmp } = await admin
      .from("empresas").select("id,cnpj,razao_social,email").eq("id", empresa_id).maybeSingle();
    if (eEmp || !empresa) throw new Error("Empresa não encontrada");
    const emp = empresa as Linha;
    if (String(emp.cnpj ?? "").replace(/\D/g, "").length !== 14) throw new Error("CNPJ da empresa inválido");

    // Paginado: o PostgREST corta em 1000 linhas sem erro e o arquivo sairia incompleto em silêncio.
    const ler = (tabela: string, colunas: string, filtro: (q: any) => any): Promise<Linha[]> =>
      paginar((ini, fim) => filtro(admin.from(tabela).select(colunas)).order("id").range(ini, fim), tabela) as Promise<Linha[]>;
    const noPeriodo = (q: any) => q.eq("empresa_id", empresa_id).gte("data", periodo_inicio).lte("data", periodo_fim);

    const [pessoas, batidas, reps, jornadas, grades, faltas, banco, departamentos] = await Promise.all([
      ler("colaboradores", "id,empresa_id,empregador_id,nome_completo,cpf,matricula,tipo_contrato,jornada_id,departamento,horario_entrada,horario_saida,intervalo_minutos,data_admissao,data_desligamento",
        (q) => q.or(`empregador_id.eq.${empresa_id},and(empregador_id.is.null,empresa_id.eq.${empresa_id})`)),
      ler("batidas_ponto", "*", noPeriodo),
      ler("ponto_rep_dispositivos", "id,nome,unidade,numero_rep,tipo_rep", (q) => q.eq("empresa_id", empresa_id)),
      ler("jornadas", "id,nome,horario_entrada,horario_saida,intervalo_minutos", (q) => q.or(`empresa_id.eq.${empresa_id},empresa_id.is.null`)),
      ler("jornadas_horarios", "id,jornada_id,dia_semana,entrada,saida,intervalo_inicio,intervalo_fim,dia_util", (q) => q),
      ler("faltas", "id,colaborador_id,data,tipo,status", (q) => noPeriodo(q).eq("tipo", "falta_injustificada")),
      ler("banco_horas", "id,colaborador_id,data,tipo,horas", noPeriodo),
      ler("departamentos", "id,nome,expediente_dias,expediente_entrada,expediente_saida,expediente_intervalo_minutos",
        (q) => q.eq("empresa_id", empresa_id).eq("ativo", true)),
    ]);

    // Todo empregado com vínculo no período, inclusive quem já saiu ou está de férias.
    const vinculos = pessoas.filter((p) =>
      !FORA.has(p.tipo_contrato ?? "") && p.data_admissao && p.data_admissao <= periodo_fim &&
      (!p.data_desligamento || p.data_desligamento >= periodo_inicio)
    );
    const porId = new Map(vinculos.map((p) => [p.id, p]));
    const doArquivo = batidas.filter((b) => porId.has(b.colaborador_id));

    // O motivo de a batida ter deixado de contar está na trilha.
    const corrigidas = doArquivo.filter((b) => b.desconsiderada_em).map((b) => b.id);
    const motivos = new Map<string, string>();
    for (let i = 0; i < corrigidas.length; i += LOTE / 10) {
      const { data, error } = await admin.from("ponto_auditoria").select("registro_id,justificativa,created_at,dados_novos")
        .eq("tabela_nome", "batidas_ponto").in("registro_id", corrigidas.slice(i, i + LOTE / 10)).order("created_at");
      if (error) throw error;
      for (const t of (data ?? []) as Linha[]) if (t.dados_novos?.vale === false && t.justificativa) motivos.set(t.registro_id, t.justificativa);
    }

    // Um horário contratual por jornada e dia da semana; dias iguais dividem o mesmo código.
    const horarios: Horario[] = [];
    const codigoPara = (pares: Horario["pares"], intervalo: number): string => {
      const igual = horarios.find((h) => h.intervalo === intervalo && JSON.stringify(h.pares) === JSON.stringify(pares));
      if (igual) return igual.codigo;
      horarios.push({ codigo: `H${horarios.length + 1}`, pares, intervalo });
      return `H${horarios.length}`;
    };
    const codigoDe = new Map<string, string>();
    for (const j of jornadas) {
      for (let dia = 0; dia < 7; dia++) {
        const g = grades.find((x) => x.jornada_id === j.id && x.dia_semana % 7 === dia);
        if (g?.dia_util === false) continue;
        const entrada = g?.entrada ?? j.horario_entrada, saida = g?.saida ?? j.horario_saida;
        if (!entrada || !saida) continue;
        const comHora = g?.intervalo_inicio && g?.intervalo_fim;
        const pares: Horario["pares"] = comHora ? [[entrada, g!.intervalo_inicio], [g!.intervalo_fim, saida]] : [[entrada, saida]];
        const intervalo = comHora ? 0 : Number(j.intervalo_minutos ?? 0);
        codigoDe.set(`${j.id}|${dia}`, codigoPara(pares, intervalo));
      }
    }
    const chave = (s: unknown) => String(s ?? "").trim().toLowerCase();
    const departamentoDe = new Map(departamentos.map((d) => [chave(d.nome), d as unknown as ExpedienteDepartamento]));
    const diaDaSemana = (data: string) => new Date(`${data}T12:00:00Z`).getUTCDay();
    const horarioDe = (pessoa: string, data: string): string | null => {
      const p = porId.get(pessoa);
      const jornada = p?.jornada_id;
      if (!jornada) {
        // Mesma ordem do ponto: horário próprio, depois o do departamento, se estiver completo.
        if (p?.horario_entrada && p?.horario_saida) return codigoPara([[p.horario_entrada, p.horario_saida]], Number(p.intervalo_minutos ?? 0));
        const e = expedienteCompleto(departamentoDe.get(chave(p?.departamento)));
        return e ? codigoPara([[e.horaEntrada, e.horaSaida]], e.intervalo) : null;
      }
      // Trabalho em dia de folga: vale o horário de outro dia da mesma jornada.
      return codigoDe.get(`${jornada}|${diaDaSemana(data)}`) ?? [1, 2, 3, 4, 5, 6, 0].map((d) => codigoDe.get(`${jornada}|${d}`)).find(Boolean) ?? null;
    };

    const dias = new Map<string, Batida[]>();
    for (const b of doArquivo) {
      const chave = `${b.colaborador_id}|${b.data}`;
      if (!dias.has(chave)) dias.set(chave, []);
      dias.get(chave)!.push({ ...(b as Batida), motivo_desconsiderada: motivos.get(b.id) });
    }
    const marcacoes = [...dias.keys()].sort().flatMap((k) => marcacoesDoDia(dias.get(k)!));

    const usados = new Set(marcacoes.map((m) => m.relogio).filter(Boolean));
    const relogios = reps.filter((r) => usados.has(r.id));
    const semCpf = vinculos.filter((p) => String(p.cpf ?? "").replace(/\D/g, "").length !== 11);
    const comMarcacao = new Set(marcacoes.map((m) => m.colaborador));
    const semJornada = vinculos.filter((p) => comMarcacao.has(p.id) && !horarioDe(p.id, periodo_inicio));
    const nomes = (l: Linha[], campo: string) => l.slice(0, 10).map((x) => x[campo]).join(", ") + (l.length > 10 ? ` e mais ${l.length - 10}` : "");
    const pendencias = [
      vinculos.length === 0 && "nenhum empregado com vínculo neste período",
      semCpf.length > 0 && `sem CPF: ${nomes(semCpf, "nome_completo")}`,
      semJornada.length > 0 && `sem horário definido: ${nomes(semJornada, "nome_completo")}`,
      relogios.some((r) => !r.numero_rep) && `relógio sem número de fabricação: ${nomes(relogios.filter((r) => !r.numero_rep), "unidade")}`,
    ].filter(Boolean);
    if (pendencias.length) {
      return new Response(JSON.stringify({ ok: false, error: `Falta completar antes de gerar: ${pendencias.join("; ")}.`, pendencias }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const emMinutos = (h: string) => {
      const [hh = "0", mm = "0"] = String(h).replace("-", "").split(":");
      return Number(hh) * 60 + Number(mm);
    };
    const ausencias: Ausencia[] = [
      ...faltas.filter((f) => porId.has(f.colaborador_id) && !["justificada", "abonada", "rejeitada"].includes(f.status ?? ""))
        .map((f) => ({ colaborador: f.colaborador_id, tipo: 2 as const, data: f.data })),
      ...banco.filter((b) => porId.has(b.colaborador_id))
        .map((b) => ({ colaborador: b.colaborador_id, tipo: 3 as const, data: b.data, minutos: emMinutos(b.horas), movimento: b.tipo === "credito" ? (1 as const) : (2 as const) })),
    ].sort((a, b) => a.data.localeCompare(b.data));

    // So os horarios que alguem cumpriu no periodo entram no arquivo.
    const cumpridos = new Set(marcacoes.map((m) => horarioDe(m.colaborador, m.data)));
    const { bytes: arquivo } = montarAej({
      empregador: { cnpj: emp.cnpj, razao: emp.razao_social ?? "" },
      inicio: periodo_inicio,
      fim: periodo_fim,
      geradoEm: new Date(),
      reps: relogios.map((r) => ({ id: r.id, tipo: r.tipo_rep ?? 1, numero: r.numero_rep })),
      vinculos: vinculos.map((p) => ({ id: p.id, cpf: p.cpf, nome: p.nome_completo, matricula: p.matricula })),
      horarios: horarios.filter((h) => cumpridos.has(h.codigo)),
      horarioDe,
      marcacoes,
      ausencias,
      // O programa é da própria empresa.
      programa: { nome: "Departamento Pessoal", versao: "3", cnpj: emp.cnpj, razao: emp.razao_social ?? "", email: emp.email ?? "" },
    });
    const hash = await sha256Hex(arquivo);
    const bytes = arquivo.length;
    const totalMarcacoes = marcacoes.length;

    // Persistir metadata (idempotência garantida por unique index)
    const { data: geracao, error: gerErr } = await admin
      .from("aej_geracoes")
      .upsert({
        empresa_id, periodo_inicio, periodo_fim,
        total_colaboradores: vinculos.length,
        total_marcacoes: totalMarcacoes,
        colaboradores_sem_pis: 0, // o leiaute 002 identifica por CPF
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
      total_colaboradores: vinculos.length,
      // ISO 8859-1: em base64 para os acentos chegarem ao arquivo como o leiaute pede.
      conteudo_base64: btoa(Array.from(arquivo, (c) => String.fromCharCode(c)).join("")),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    captureException(e, { fn: 'gerar-aej' });
    return new Response(JSON.stringify({ error: 'Erro interno' }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}

if (import.meta.main) Deno.serve(handler);
