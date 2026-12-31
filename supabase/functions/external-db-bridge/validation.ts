// external-db-bridge — camada de validação de segurança (extraída para ser
// testável em isolamento). Fonte única da verdade: index.ts importa daqui e a
// suíte validation.test.ts exercita centenas de cenários adversariais.

// -------------------- Validação de identificadores --------------------
// Permite: letras, dígitos, _, ponto (schema.tab), vírgula/espaço (colunas
// múltiplas em select), !, *, (, ) e :: para casts. Bloqueia ;, --, /*, comentários.
export const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
export const COLUMNS_RE = /^[a-zA-Z0-9_,.\s*!():"-]+$/;
// Endurecido (auditoria 23/07): além de DDL/comentários, bloqueia keywords de
// subquery/DML que não aparecem em tokens legítimos do PostgREST (colunas,
// embeds `tabela(col)`, casts `col::tipo`, JSON `->`). Fecha o buraco de aceitar
// algo como "(select senha from secrets)" na expressão de colunas.
// Sincronizado com OR_DANGEROUS (auditoria round-6): adicionados AND, AS, CAST, CASE, JOIN, HAVING
// para cobrir expressões de alias/subquery que passavam no regex de charset.
export const DANGEROUS_TOKENS = /(;|--|\/\*|\*\/|\bDROP\b|\bTRUNCATE\b|\bALTER\b|\bGRANT\b|\bSELECT\b|\bUNION\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bEXEC(UTE)?\b|\bMERGE\b|\bCOPY\b|\bFROM\b|\bWHERE\b|\bAND\b|\bAS\b|\bCAST\b|\bCASE\b|\bJOIN\b|\bHAVING\b)/i;

export function isSafeTableName(t: unknown): t is string {
  return typeof t === "string" && t.length > 0 && t.length <= 63 && IDENTIFIER_RE.test(t);
}
export function isSafeColumnsExpr(c: unknown): c is string {
  if (typeof c !== "string") return false;
  if (c.length === 0 || c.length > 2000) return false;
  if (DANGEROUS_TOKENS.test(c)) return false;
  return COLUMNS_RE.test(c);
}
// Aceita: "id", "id.desc", "id.desc.nullsfirst", "created_at.asc.nullslast"
// Bloqueia: ; -- /* */ SQL keywords, espaços, caracteres especiais
const ORDER_FULL_RE = /^[a-zA-Z_][a-zA-Z0-9_]*(\.(asc|desc))?(\.(nullsfirst|nullslast))?$/;
export function isSafeOrderColumn(c: unknown): c is string {
  if (typeof c !== "string") return false;
  if (c.length === 0 || c.length > 120) return false;
  if (DANGEROUS_TOKENS.test(c)) return false;
  return ORDER_FULL_RE.test(c);
}

// -------------------- Keyset cursor (P1-020) --------------------
// Cursor base64-encoded: "<column>:<value>". Validamos column com
// isSafeOrderColumn e value como string|number (tamanho limitado).
const CURSOR_VALUE_RE = /^[A-Za-z0-9_.:@-]{1,128}$/;
export interface ParsedCursor {
  column: string;
  value: string | number;
}
export function parseCursor(c: unknown): ParsedCursor | null {
  if (typeof c !== "string" || c.length === 0 || c.length > 200) return null;
  let decoded: string;
  try {
    decoded = atob(c);
  } catch {
    return null;
  }
  const idx = decoded.indexOf(":");
  if (idx < 1) return null;
  const column = decoded.substring(0, idx);
  const value = decoded.substring(idx + 1);
  if (!isSafeOrderColumn(column)) return null;
  if (!CURSOR_VALUE_RE.test(value)) return null;
  const asNumber = Number(value);
  return { column, value: Number.isFinite(asNumber) && value !== "" ? asNumber : value };
}

// -------------------- Denylist de tabelas --------------------
// Estas tabelas nunca podem ser acessadas via bridge (nem leitura). Contêm
// dados de segurança/roles que devem ser gerenciados apenas server-side.
export const TABLE_DENYLIST = new Set<string>([
  // Membership is authorization data. Generic bridge mutations use a service
  // client, so this table must be exposed only through narrowly-scoped RPCs.
  "user_empresas",
  "user_roles",
  "secrets",
  "vault",
  "ip_whitelist",
  "blocked_ips",
  "rate_limit_config",
  "rate_limit_logs",
  "login_attempts",
  "login_lockouts",
  "login_rate_limits",
  "password_policies",
  "security_alerts",
  "audit_log",
  "audit_log_unified",
  "pii_access_logs",
  "pii_access_alerts",
  // PINs de quiosque de ponto — mutação só via RPCs dedicadas.
  "colaboradores_pin",
  "geo_blocking_config",
  "geo_allowed_countries",
  "govbr_auth_state",
  // Tabela interna do Supabase CLI — defesa em profundidade (PostgREST expõe
  // apenas schema public, mas bloquear explicitamente elimina o risco residual).
  "supabase_migrations",
  // Catálogo do PostgreSQL — defesa em profundidade caso db-schemas seja
  // expandido acidentalmente para pg_catalog (pg_shadow contém hashes de senhas).
  "pg_shadow",
  "pg_authid",
  "pg_user",
  "pg_stat_activity",
  "pg_roles",
]);

// Tabelas em que writes são permitidos apenas com auth+tenant válido.
// (Todas as tabelas de negócio; para leitura, RLS externo protege.)
export const TENANT_SCOPED_TABLES = new Set<string>([
  "colaboradores", "empresas", "folhas_pagamento", "holerites", "batidas_ponto",
  "registros_ponto", "admissoes", "candidaturas", "ferias_solicitacoes",
  "periodos_aquisitivos", "provisoes_mensais", "provisoes_folha", "beneficios",
  "documentos", "notificacoes", "workflows_execucoes", "workflows_definicoes",
  "auditoria_logs", "ferias_audit_log", "esocial_eventos", "guias_impostos",
]);

// Tenant membership alone never permits global company administration.
export const ADMIN_ONLY_WRITE_TABLES = new Set<string>([
  "empresas",
]);

// -------------------- Allowlist de RPCs --------------------
// Somente RPCs explicitamente listadas são invocáveis via bridge.
export const RPC_ALLOWLIST = new Set<string>([
  // roles / tenant
  "has_role", "is_admin", "get_user_roles", "get_user_empresas",
  "get_user_default_empresa", "get_user_scope_empresas", "user_belongs_to_empresa",
  "get_auth_empresa_id", "get_my_user_empresas", "set_own_default_empresa",
  // gestão de papéis — único caminho de leitura/escrita para user_roles (a
  // tabela está na TABLE_DENYLIST); as funções verificam is_admin(auth.uid())
  // por dentro. Ver 20260718230000_admin_role_management_rpc.sql (achado R1).
  "admin_set_user_role", "admin_list_user_roles", "admin_associar_usuario_empresa",
  "admin_remove_user_role", "admin_list_profiles",
  // leitura da trilha de acesso a PII: pii_access_logs é denylisted, então a
  // tela da LGPD lê por esta RPC. A autorização (admin global ou gestor do
  // tenant) é a mesma da policy pii_access_logs_select_admin, verificada
  // dentro da SECURITY DEFINER. Ver 20261206050000_admin_list_pii_access.sql.
  "admin_list_pii_access",
  // historico dos alertas de anomalia de PII: pii_access_alerts tambem e
  // denylisted e nao tem policy nenhuma (RLS ligada, 0 policies), entao a RPC
  // SECURITY DEFINER e o unico caminho de leitura. Mesma autorizacao de
  // admin_list_pii_access. Ver 20261217040000_admin_list_pii_alerts.sql.
  "admin_list_pii_alerts",
  // membership privilegiado da empresa para notificações críticas (user_empresas
  // e user_roles são denylisted; autorização fina dentro da SECURITY DEFINER)
  "get_empresa_admin_ids",
  // observabilidade / auditoria — todas fazem a autorização fina no banco
  "get_dlq_stats", "folha_conflict_stats", "get_query_telemetry",
  "get_idempotency_health", "get_cron_jobs_health",
  "get_security_alerts_summary", "resolve_security_alert",
  // Etapa 236 (FN-08): /admin/telemetria nunca teve porta de servidor. As duas
  // funções exigem is_admin(auth.uid()) por dentro, filtram por
  // pertence_a_empresa(empresa_id), têm teto de 2000 linhas e a purga recusa
  // corte mais novo que 24h. Ver 20261210040000_telemetria_rpc_admin.sql.
  "dp_telemetria_listar", "dp_telemetria_purgar",
  // P3-060: alerta de backup atrasado (>24h sem sucesso). INVOKER, não
  // SECURITY DEFINER: quem limita as linhas é a policy tenant de backup_logs
  // (backup_logs_tenant_all) aplicada ao chamador autenticado.
  "alert_stale_backup",
  "get_audit_trail", "listar_auditoria", "listar_registros_excluidos", "restaurar_registro_excluido", "registrar_auditoria", "search_audit_unified",
  // Trilha de auditoria recortada por usuario (aba "Por usuario" de
  // /auditoria). SECURITY DEFINER, EXECUTE so para authenticated, mesma
  // familia de get_audit_trail ja admitida; a autorizacao fina fica no
  // corpo da funcao e a bridge usa o JWT do chamador.
  "get_audit_trail_by_user",
  "log_frontend_error", "record_pii_access", "sec_audit_policies",
  // Selos de integridade da trilha de auditoria (/admin/security).
  // SECURITY DEFINER, EXECUTE so para authenticated e checagem de admin por
  // dentro -- a bridge executa com o JWT do chamador, nunca com
  // service_role, entao a entrada nao amplia exposicao.
  "sec_verify_seals_admin",
  "claim_admission_esocial_event", "complete_admission_esocial_event", "fail_admission_esocial_event",
  // folha / financeiro
  "get_personnel_cost_projection", "aprovar_despesa", "rejeitar_despesa", "cancelar_despesa_propria",
  "next_cnab_sequencial", "processar_ajuste_aprovado",
  // Jornada padrao (20261228140000) e liquido negativo (20261228160000): as
  // tres sao SECURITY DEFINER com a checagem dentro — is_admin, ou RH que
  // gerencia todas as empresas; e pode_gerir_rh(empresa da folha) nas duas de
  // liquido, que recusam com 42501. Sem a entrada, a tela que ja existe para
  // elas nao alcanca o banco pela bridge.
  "definir_jornada_padrao", "folha_liquidos_negativos", "registrar_liquido_negativo",
  // Comissao (DD-32): percentual de 4% ajustavel pela Diretora Financeira.
  // salvar/ /autorizar_ checam comissao_pode_ajustar() por dentro (admin ou
  // e-mail autorizado) e gravam historico append-only. Ver
  // 20261215140000_comissao_percentual_parametro.sql.
  "comissao_pode_ajustar", "comissao_pode_ver", "comissao_percentual_vigente",
  "salvar_comissao_percentual", "autorizar_comissao_percentual",
  // Comissao por cargo e por pessoa (20261225110000): todas checam
  // comissao_pode_ajustar() por dentro.
  "comissao_por_colaborador", "comissao_regras_listar",
  "salvar_comissao_regra", "encerrar_comissao_regra", "arquivar_comissao_regra",
  // Conferencia de cadastro (20261227090000): so o RH da empresa, checado por dentro.
  "colaborador_conferencia_resolver",
  // férias
  "calcular_dias_ferias", "fn_calculate_periodo_aquisitivo",
  "assinar_aviso_ferias", "registrar_comunicado_ferias_coletivas",
  "registrar_pagamento_ferias", "solicitar_adiantamento_13_ferias", "definir_divisor_hora",
  "programacao_ferias_mover", "programacao_ferias_aprovar_gestor",
  "programacao_ferias_aprovar_rh", "programacao_ferias_rejeitar",
  "programacao_ferias_converter",
  // Porta da equipe (20261229120000 a 20261229123000): o gestor direto ve a
  // ausencia e a solicitacao de quem responde a ele e decide a propria equipe.
  // As quatro checam sou_gestor_direto()/pode_gerir_rh() por dentro e recusam
  // a decisao sobre si mesmo; sem elas a tela "Minha equipe" nao chega ao banco.
  "ferias_para_o_gestor_decidir", "decidir_ferias_da_equipe",
  "pedidos_da_equipe", "decidir_pedido_da_equipe",
  // ponto / AFDT / AEJ
  "registrar_batida_ponto", "corrigir_batida_ponto", "assinar_espelho_ponto", "verificar_espelho_ponto",
  // revogação da assinatura do espelho: a RPC valida has_role(uid,'admin') e
  // grava a evidência em ponto_espelhos_revogacoes por dentro. Sem ela na
  // allowlist a tela de espelhos assinados não desfaz uma assinatura errada.
  "revogar_espelho_ponto",
  "reconciliar_afdt", "notificar_divergencias_afdt",
  "resolver_divergencia_afdt", "criar_batida_da_divergencia_afdt",
  "associar_pis_colaborador_afdt", "aplicar_medida_folha_ponto",
  // relógio de ponto Henry/AtecSoft (docs/PLANO_INTEGRACAO_PONTO_HENRY_ATECSOFT.md).
  // SECURITY DEFINER com checagem de papel e empresa por dentro.
  "gerar_token_coletor_ponto", "revogar_coletor_ponto",
  "vincular_funcionario_relogio", "desvincular_funcionario_relogio",
  "definir_tipo_dia_justificativa_relogio",
  "colaborador_usa_relogio", "colaborador_usa_relogio_por_id",
  // contratos por token e gestão autenticada
  "contrato_consultar_por_token", "contrato_preview_url_por_token",
  "contrato_assinar_por_token", "contrato_verificar_autenticidade_v2",
  "contrato_gerar_token_assinatura", "contrato_revogar_token",
  "contrato_estender_expiracao",
  // medidas disciplinares
  "medida_consultar_por_token", "medida_registrar_ciencia_publica",
  "medida_gerar_link_ciencia", "medida_enviar_aprovacao", "medida_aprovar",
  // Verificacao publica do comprovante de ciencia por hash
  // (/verificar-ciencia). SECURITY DEFINER com EXECUTE para anon, lookup
  // exato pelo hash de assinatura -- nao lista nem pagina nada. Entra junto
  // em PUBLIC_RPCS (access.ts) porque a pagina roda sem sessao.
  "medida_verificar_ciencia_hash",
  // QA-154 -- encerramento de empresa (LGPD/arquivamento): carimba data e
  // motivo, desativa, revoga os vinculos em `user_empresas` e grava a
  // auditoria numa transacao. SECURITY DEFINER com guarda is_admin() por
  // dentro; a empresa nao e apagada (prazo legal de guarda do dado
  // trabalhista). Chamada so pela tela /empresas, por admin.
  "qa154_encerrar_empresa",
  "qa154_reativar_empresa",
  "medida_rejeitar", "medida_arquivar", "medida_contestar",
  "medida_responder_contestacao", "sugerir_proxima_medida",
  // Consome a pendencia de desconto disciplinar no holerite da competencia
  // (card de /holerites). SECURITY DEFINER, guarda pode_gerir_rh por dentro;
  // a bridge executa com o JWT do chamador. Sem a entrada o botao
  // "Aplicar desconto" recebe 403.
  "consumir_pendencias_medida_no_holerite",
  // SECURITY DEFINER com checagem de empresa_id do chamador por dentro
  // (get_user_empresas), verificada contra o corpo real em
  // supabase/baseline/20260831_canonical/canonical_schema.sql:3127. Sem
  // esta entrada o botão "Enviar ao eSocial" de medidasDisciplinaresService
  // (linha 276) recebia 403 da bridge — feature integrada na UI mas
  // quebrada ponta a ponta.
  "enfileirar_esocial_medida_disciplinar",
  // Painel de reincidência (useMedidasAnalytics.ts:251). Duas ressalvas
  // medidas contra produção em 10/12/2026:
  // 1. a função hoje só tem EXECUTE para service_role — a 20260731151103
  //    revogou anon/authenticated. Chamada do navegador devolve 42501 e a
  //    tela mostra estado de erro; a entrada aqui NÃO aumenta exposição
  //    (a bridge executa com o JWT do chamador, nunca com service_role).
  // 2. falta o recorte de tenant no corpo: admin/rh de uma empresa pode
  //    pedir o p_empresa_id de outra. O conserto é a migration
  //    20261210060000 (PR #1355), que também devolve o GRANT a
  //    authenticated — até ela ser aplicada em produção o painel segue
  //    indisponível.
  "medidas_analytics_reincidencia",
  // plano de cargos e salários
  "pcs_gerar_grades", "pcs_grades_mercado", "pcs_enquadramento",
  "pcs_simular_impacto",
  // SST
  "clinicas_proximas", "sst_cat_dashboard", "sst_dashboard_sla",
  "sst_extintores_dashboard", "sst_regimento_assinar",
  "sst_regimento_dashboard", "sst_regimento_notificar_pendentes",
  "sst_regimento_pendentes_lista", "sst_regimento_publicar",
  // demais jornadas autenticadas
  "gerar_alertas_preditivos_ia", "vincular_colaborador_ao_usuario",
  // rescisão — bloqueio de pagamento sem homologação/assinatura (achado
  // N25); ambas verificam is_admin(auth.uid()) por dentro. Ver
  // 20260719000000_bloqueio_pagamento_rescisao_lgpd.sql.
  "assinar_desligamento", "pagar_desligamento",
  // onboarding público (candidato) — lookup exato por token, ver
  // 20260718220000_rls_remediacao_auditoria.sql (achado L3 da auditoria)
  "get_admissao_por_token",
  // escritas do portal público /contratacao — SECURITY DEFINER token-scoped,
  // ver 20261002103000_p0_fix_audit_critical_gaps.sql; precisam estar em
  // PUBLIC_RPCS (access.ts) porque o portal roda sem sessão
  "admissao_salvar_dados", "admissao_marcar_documentos", "admissao_assinar_contrato",
  // E50-33: segundo fator do quiosque de ponto — hash nunca sai do banco,
  // as duas verificam permissão/lockout por dentro (ver
  // 20260924160000_e50_33_pin_quiosque_ponto.sql)
  "admin_definir_pin_quiosque", "verificar_pin_quiosque",
  // avaliacao/desempenho (NineBox) - RPCs SECURITY DEFINER portadas da muri nas
  // migrations 20261015_20261028_ninebox_*; autorizacao fina (papel/tenant) no banco.
  "pode_gerir_avaliacoes", "pode_validar_potencial", "finalizar_feedback",
  "validar_potencial_avaliacao", "criar_feedback_seguro", "editar_feedback_seguro",
  // Etapa 248 (HK-06): versão em lote de pode_aprovar_colaborador (N+1 a cada
  // 30 s na tela de Avaliação). Delega id a id à função individual, que segue
  // sendo a fonte única da regra de autorização. Ver
  // 20261207090000_rpc_pode_aprovar_colaboradores_lote.sql.
  "pode_aprovar_colaboradores",
  "pode_aprovar_colaborador", "enviar_avaliacao_ao_gestor", "decidir_aprovacao_gestor",
  "pode_finalizar_feedback", "situacao_aprovacao", "listar_historico_feedback",
  "pode_editar_feedback", "pode_editar_colaborador", "versao_consolidada_avaliacao",
  "sincronizar_consolidacao_avaliacao",
  // indicadores de pessoal — leitura das 4 materialized views de dashboard
  // (turnover, headcount, férias, absenteísmo). As MVs não aceitam RLS, então
  // não são legíveis direto pelo cliente: a RPC é SECURITY DEFINER com guarda
  // user_belongs_to_empresa. Ver 20261126163000_indicadores_pessoal_rpc.sql.
  "get_indicadores_pessoal",
  // triagem de PII do QA: RH anexa documento à admissão, colunas de
  // whatsapp_config não-secretas e colaboradores com CPF/PIS/salário reais só
  // para quem gere o RH. Todas fazem a autorização fina no banco. Ver
  // 20261203160000_admissao_documento_upload_rh.sql,
  // 20261203290000_whatsapp_config_api_key_cifrada.sql e
  // 20261203330000_colaboradores_projecao_pii_por_papel.sql.
  "admissao_anexar_documento_rh", "whatsapp_config_publica", "rpc_colaboradores_rh",
]);

// -------------------- Allowlist de operadores --------------------
export const FILTER_OPS = new Set([
  "eq", "neq", "gt", "gte", "lt", "lte",
  "like", "ilike", "in", "is", "or", "not", "contains",
  // "match" removido: era aceito aqui mas nunca aplicado no query builder —
  // um filtro 'match' era silenciosamente ignorado, retornando conjunto mais
  // amplo que o solicitado. Rejeitar é fail-closed.
]);
export const NOT_EXTRA_OPS = new Set(["eq", "neq", "gt", "gte", "lt", "lte", "in", "is"]);

// Validação de expressões .or() — permite apenas operadores seguros sobre colunas válidas
// Formato PostgREST: "col.op.val,col.op.val" — bloqueia subqueries, parênteses aninhados, SQL keywords
export const OR_SAFE_OPS = /^(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\./;
// Sincronizado com DANGEROUS_TOKENS (auditoria round-4 + round-6): adicionados TRUNCATE, ALTER, GRANT,
// UNION, MERGE, COPY, FROM, WHERE, EXEC(UTE)?, AND, AS, CAST, CASE, JOIN, HAVING.
export const OR_DANGEROUS = /(;|--|\/\*|\*\/|\bDROP\b|\bTRUNCATE\b|\bALTER\b|\bGRANT\b|\bSELECT\b|\bUNION\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bEXEC(UTE)?\b|\bMERGE\b|\bCOPY\b|\bFROM\b|\bWHERE\b|\bAND\b|\bAS\b|\bCAST\b|\bCASE\b|\bJOIN\b|\bHAVING\b)/i;
export function isSafeOrExpression(expr: unknown): boolean {
  if (typeof expr !== "string" || expr.length === 0 || expr.length > 500) return false;
  if (OR_DANGEROUS.test(expr)) return false;
  const parts = expr.split(",");
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) return false;
    // Each part must be: column_name.operator.value (or nested and/or with parens)
    // Allow parentheses for grouping but validate each leaf
    const leaf = trimmed.replace(/^\(+/, "").replace(/\)+$/, "");
    const dotIdx = leaf.indexOf(".");
    if (dotIdx < 1) return false;
    const colName = leaf.substring(0, dotIdx);
    if (!IDENTIFIER_RE.test(colName)) return false;
    const rest = leaf.substring(dotIdx + 1);
    if (!OR_SAFE_OPS.test(rest)) return false;
  }
  return true;
}

// Coluna de filtro (usada no handler para SELECT). Mantido aqui para teste.
// NB: a versão anterior usava /^[a-zA-Z0-9_.,()->\s"-]+$/ — o trecho `)->`
// formava um RANGE acidental de `)`(0x29) a `>`(0x3E), aceitando `;`, `*`, `<`,
// `=` etc. Aqui `-` fica no fim (literal) e `>` é literal: sem range indesejado.
// `>` e `-` são permitidos intencionalmente para JSON path do PostgREST (data->>'key').
export function isSafeFilterColumn(c: unknown): c is string {
  if (typeof c !== "string") return false;
  if (DANGEROUS_TOKENS.test(c)) return false;
  return /^[A-Za-z0-9_.,"()>\s-]+$/.test(c);
}

// -------------------- Colunas secretas — nunca trafegam pela ponte ----
// Credenciais/segredos que pertencem exclusivamente ao servidor. `select *`
// continua permitido, mas essas colunas são REMOVIDAS do resultado antes de
// responder — pedir a coluna explicitamente retorna 403. Writes com valor
// real são igualmente bloqueados (a ponte não é caminho de credencial).
// Quem precisa ler/escrever esses campos usa edge dedicada com service_role.
import { TABLE_ALLOWLIST } from "./tableCatalog.ts";

export const SECRET_COLUMNS: Record<string, ReadonlySet<string>> = {
  certificados_digitais: new Set(["senha_encriptada", "arquivo_base64"]),
  contas_bancarias: new Set([
    "agencia_encrypted", "conta_encrypted", "digito_encrypted", "pix_chave_encrypted",
  ]),
  pix_itens: new Set(["chave_pix_encrypted"]),
  user_mfa: new Set(["mfa_secret", "backup_codes"]),
  user_sessions: new Set(["session_token"]),
  admissao_tokens: new Set(["token"]),
  contrato_assinatura_tokens: new Set(["token_hash"]),
  medidas_ciencia_tokens: new Set(["token_hash"]),
  idempotency_keys: new Set(["key_hash", "request_hash", "response_body"]),
  password_history: new Set(["password_hash"]),
  auth_gov_br_sessions: new Set(["access_token", "id_token"]),
  configuracoes: new Set(["vapid_private_key"]),
  webhooks: new Set(["secret"]),
  webhooks_config: new Set(["secret"]),
  whatsapp_config: new Set(["api_key"]),  // QA-042: escrita legada; a cifrada só pela RPC
  esocial_eventos: new Set(["transmission_claim_token"]),
  relatorios_agendados: new Set(["dispatch_claim_token"]),
  report_dispatch_attempts: new Set(["dispatch_key_hash", "request_hash", "response_body"]),
};

// Tokeniza a expressão de colunas do PostgREST em itens de primeiro nível,
// respeitando parênteses de embeds/funções: "id, emb(col), alias:x, *".
function topLevelSelectTokens(expr: string): string[] {
  const tokens: string[] = [];
  let depth = 0;
  let token = "";
  for (const ch of expr) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      if (token.trim()) tokens.push(token.trim());
      token = "";
    } else {
      token += ch;
    }
  }
  if (token.trim()) tokens.push(token.trim());
  return tokens;
}

export interface SelectColumnsVerdict {
  ok: boolean;
  code?: string;
  message?: string;
}

// Valida a projeção de um SELECT genérico:
//  - coluna secreta pedida explicitamente: negada (`*` é respondido com as
//    colunas secretas removidas — não é erro);
//  - embeds `tabela(col,...)`: a tabela embutida passa pelas mesmas regras
//    (denylist + allowlist + secret columns), fechando o desvio via join.
export function checkSelectColumns(
  table: string,
  columns: string | undefined,
  isAllowedTable: (t: string) => boolean,
  isDeniedTable: (t: string) => boolean,
): SelectColumnsVerdict {
  const secrets = SECRET_COLUMNS[table];
  const expr = columns ?? "*";
  for (const token of topLevelSelectTokens(expr)) {
    // QA-036: o alias PostgREST (`apelido:relacao(...)`) tem de entrar no mesmo
    // caminho do embed — antes `x:audit_log(...)` não casava aqui e caía na
    // checagem de coluna simples, escapando de denylist, catálogo e segredos.
    const embedMatch = token.match(/^(?:[a-zA-Z_][a-zA-Z0-9_]*:)?([a-zA-Z_][a-zA-Z0-9_]*)(?:!hint|![a-z_]+)?\((.*)\)$/s);
    if (embedMatch) {
      const embedTable = embedMatch[1].toLowerCase();
      const embedCols = embedMatch[2];
      if (isDeniedTable(embedTable)) {
        return { ok: false, code: "TABLE_DENIED", message: `Recurso embutido '${embedTable}' não é acessível via bridge` };
      }
      if (!isAllowedTable(embedTable)) {
        return { ok: false, code: "TABLE_NOT_CATALOGED", message: `Recurso embutido '${embedTable}' fora do catálogo` };
      }
      const embedVerdict = checkSelectColumns(embedTable, embedCols, isAllowedTable, isDeniedTable);
      if (!embedVerdict.ok) return embedVerdict;
      continue;
    }
    // Remove hints (`col!inner`), aliases PostgREST (`alias:col`) e casts
    const name = token.split("!")[0].split(":").pop()!.replace(/["'`]/g, "").trim();
    if (name === "*") continue;
    if (secrets?.has(name.toLowerCase())) {
      return { ok: false, code: "SECRET_COLUMN", message: `Coluna '${name}' de '${table}' não é acessível via bridge` };
    }
  }
  return { ok: true };
}

// Exceções controladas — o client precisa ESCREVER o valor (a leitura segue
// bloqueada/removida): segredo de webhook e api_key do WhatsApp.
// QA-042: a api_key do WhatsApp saiu da tela — quem cifra e grava é a RPC
// `salvar_whatsapp_config` (SECURITY DEFINER, com pode_gerir_rh). O nome
// fica aqui só enquanto a coluna legada existir; a parte 2 da migração
// (api_key = NULL) remove as duas entradas.
// QA-039: admissao_tokens saiu de WRITEABLE_SECRET_COLUMNS. A tabela revoga
// INSERT/UPDATE de anon e authenticated desde a P0-004 e o token nasce pela
// RPC do portal; a excecao so servia para, se o GRANT voltasse, deixar cunhar
// token de admissao pela ponte sem checagem de tenant.
export const WRITEABLE_SECRET_COLUMNS: Record<string, ReadonlySet<string>> = {
  webhooks_config: new Set(["secret"]),
  whatsapp_config: new Set(["api_key"]),  // QA-042: escrita legada; a cifrada só pela RPC
};

// Bloqueia writes genéricos que carreguem coluna secreta com valor real.
// Escrever NULL (limpeza, ex.: MFASetup desmarcando mfa_secret) é permitido.
export function findSecretWriteColumn(table: string, row: Record<string, unknown>): string | null {
  const secrets = SECRET_COLUMNS[table];
  if (!secrets) return null;
  const writable = WRITEABLE_SECRET_COLUMNS[table];
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) continue;
    const k = key.toLowerCase();
    if (secrets.has(k) && !writable?.has(k)) return key;
  }
  return null;
}

// Remove colunas secretas das linhas devolvidas por select e por writes
// (o `.select()` pós-write do PostgREST retorna a linha inteira por default).
// Colunas write-allowed permanecem — o chamador as acabou de enviar.
// QA-036: embeds aninhados (`apelido:empresas(nome, segredo)`) também passam —
// antes só a tabela de primeiro nível era limpa e o embed devolvia o segredo.
export function stripSecretColumns<T>(table: string, rows: T): T {
  const secrets = SECRET_COLUMNS[table];
  if (!secrets || !Array.isArray(rows)) return rows;
  const writable = WRITEABLE_SECRET_COLUMNS[table];
  for (const row of rows) {
    if (row && typeof row === "object") {
      for (const key of Object.keys(row as Record<string, unknown>)) {
        const k = key.toLowerCase();
        if (secrets.has(k) && !writable?.has(k)) { delete (row as Record<string, unknown>)[key]; continue; }
        const nested = (row as Record<string, unknown>)[key];
        if (nested && typeof nested === "object") stripNestedSecretColumns(key, nested);
      }
    }
  }
  return rows;
}

function stripNestedSecretColumns(relation: string, value: unknown): void {
  const secrets = SECRET_COLUMNS[relation];
  if (!secrets) return;
  const rows = Array.isArray(value) ? value : [value];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    for (const key of Object.keys(row as Record<string, unknown>)) {
      if (secrets.has(key.toLowerCase())) delete (row as Record<string, unknown>)[key];
    }
  }
}

/**
 * Item edge-funct-0468: `.single()` devolve PGRST116 quando o resultado tem 0
 * linhas. Isso significa "não encontrado", não falha de banco — a bridge não
 * pode converter em QUERY_ERROR (400), senão o cliente trata ausência de dado
 * como erro de servidor.
 */
export const NOT_FOUND_CODE = "PGRST116";
export function isNotFoundError(error: { code?: string } | null | undefined): boolean {
  return !!error && error.code === NOT_FOUND_CODE;
}
