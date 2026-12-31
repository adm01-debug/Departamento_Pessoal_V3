// Bateria adversarial da camada de validação do external-db-bridge.
// Roda com: deno test validation.test.ts
// Objetivo: provar que injeção/bypass são rejeitados e que os identificadores
// legítimos do PostgREST continuam aceitos. Centenas de cenários.

import {
  isSafeTableName,
  isSafeColumnsExpr,
  isSafeOrderColumn,
  isSafeOrExpression,
  isSafeFilterColumn,
  checkSelectColumns,
  stripSecretColumns,
  TABLE_DENYLIST,
  TENANT_SCOPED_TABLES,
  ADMIN_ONLY_WRITE_TABLES,
  RPC_ALLOWLIST,
  FILTER_OPS,
  NOT_EXTRA_OPS,
} from "./validation.ts";
import {
  PUBLIC_RPCS,
  isPrivilegedSupabaseKey,
  requiresAuthenticatedBridgeSession,
  informaEndereco,
  requiresCallerScopedExternalClient,
  RPCS_COM_ENDERECO,
  semEnderecoDaPagina,
  resolveExternalPublicKey,
} from './access.ts';
import { BodySchema, ON_CONFLICT_COLUMNS_RE, toUpsertOptions } from "./request-schema.ts";

let CASES = 0;
function ok(cond: boolean, msg: string) {
  CASES++;
  if (!cond) throw new Error("FALHOU: " + msg);
}

// ---------------------------------------------------------------------------
// 1. Nomes de tabela — injeção deve ser rejeitada
// ---------------------------------------------------------------------------
const SQLI_TABLE = [
  "users; DROP TABLE users", "users--", "users/*c*/", "users#", "1users",
  "users users", "users,secrets", "user_roles;", "users'", 'users"',
  "users`", "users\\x", "pg_catalog.pg_tables", "public.users", "users.col",
  "users UNION SELECT", "users OR 1=1", "users)", "(users", "users*",
  "users=1", "users\n", "users\t", "users ", " users", "users$", "users@",
  "sec rets", "táble", "üsers", "users\u0000", "a".repeat(64), "",
  "'; SELECT * FROM secrets;--", "%27", "0x414243",
];
Deno.test("tabela: injeção rejeitada", () => {
  for (const t of SQLI_TABLE) ok(!isSafeTableName(t), `tabela deveria ser rejeitada: ${JSON.stringify(t)}`);
  // tipos não-string
  for (const t of [null, undefined, 1, true, {}, [], NaN]) ok(!isSafeTableName(t as unknown), `não-string rejeitado: ${String(t)}`);
});

Deno.test("tabela: nomes legítimos aceitos", () => {
  const valid = [
    "colaboradores", "empresas", "ferias_solicitacoes", "a", "_x", "Table123",
    "folhas_pagamento", "x".repeat(63), "_", "A1_b2_C3",
  ];
  for (const t of valid) ok(isSafeTableName(t), `tabela legítima deveria passar: ${t}`);
});

// ---------------------------------------------------------------------------
// 2. Denylist — tabelas sensíveis sempre negadas (independe do regex)
// ---------------------------------------------------------------------------
Deno.test("denylist: tabelas sensíveis presentes", () => {
  const mustDeny = [
    "user_empresas", "user_roles", "secrets", "vault", "ip_whitelist", "blocked_ips",
    "rate_limit_config", "rate_limit_logs", "login_attempts", "login_lockouts",
    "login_rate_limits", "password_policies", "security_alerts", "audit_log", "audit_log_unified",
    "geo_blocking_config", "geo_allowed_countries", "govbr_auth_state",
    "pii_access_logs", "pii_access_alerts",
  ];
  for (const t of mustDeny) ok(TABLE_DENYLIST.has(t), `denylist deveria conter: ${t}`);
  // sanity: uma tabela de negócio não está na denylist
  for (const t of ["colaboradores", "empresas", "ferias_solicitacoes"]) ok(!TABLE_DENYLIST.has(t), `negócio não deveria estar na denylist: ${t}`);
});

// ---------------------------------------------------------------------------
// 3. Expressão de colunas — injeção/subquery rejeitada, embeds legítimos aceitos
// ---------------------------------------------------------------------------
const SQLI_COLUMNS = [
  "id; DROP TABLE x", "id--comment", "id/*c*/", "*/x", "id,(select senha from secrets)",
  "(SELECT password FROM users)", "id UNION SELECT senha FROM secrets", "id FROM secrets",
  "id WHERE 1=1", "id;--", "1; DELETE FROM x", "id INSERT", "col UPDATE set",
  "EXEC sp", "id\\g", "id;SELECT", "id/**/UNION", "senha,(select * from vault)",
];
Deno.test("colunas: injeção/subquery rejeitada", () => {
  for (const c of SQLI_COLUMNS) ok(!isSafeColumnsExpr(c), `colunas deveria ser rejeitada: ${JSON.stringify(c)}`);
  ok(!isSafeColumnsExpr("a".repeat(2001)), "colunas > 2000 rejeitada");
  ok(!isSafeColumnsExpr(""), "colunas vazia rejeitada");
  for (const c of [null, 1, {}, []]) ok(!isSafeColumnsExpr(c as unknown), "colunas não-string rejeitada");
});
Deno.test("colunas: PostgREST legítimo aceito", () => {
  const valid = [
    "*", "id", "id,nome", "id, empresa_id, created_at", "count(*)", "id::text",
    "*,empresas(nome)", "colaboradores(id,nome)", "nome,cargo,salario",
    "id,empresa:empresas(razao_social)", "valor::numeric", 'a,"coluna com espaco"',
  ];
  for (const c of valid) ok(isSafeColumnsExpr(c), `colunas legítimas deveriam passar: ${c}`);
});

// QA-036: um embed com alias PostgREST não pode escapar da denylist, do
// catálogo nem da lista de colunas secretas.
Deno.test("colunas: embed com alias passa pelas mesmas regras", () => {
  const allowAll = () => true;
  const denyNone = () => false;
  const denyAuditLog = (t: string) => t === "audit_log";

  ok(
    checkSelectColumns("idempotency_keys", "x:audit_log(dados_novos)", allowAll, denyAuditLog).code ===
      "TABLE_DENIED",
    "tabela da denylist embutida com alias deveria ser barrada",
  );
  ok(
    checkSelectColumns("idempotency_keys", "id, segredo:user_mfa(mfa_secret)", allowAll, denyNone).code ===
      "SECRET_COLUMN",
    "coluna secreta pedida por embed com alias deveria ser barrada",
  );
  ok(
    checkSelectColumns("idempotency_keys", "x:colaboradores(cpf)", allowAll, (t) => t === "colaboradores").code ===
      "TABLE_DENIED",
    "tabela da denylist embutida com alias deveria ser barrada",
  );
  ok(
    checkSelectColumns("idempotency_keys", "id, empresa:empresas(id, razao_social)", allowAll, denyNone).ok,
    "embed legítimo com alias deveria passar",
  );
  ok(
    checkSelectColumns("idempotency_keys", "id, empresas!inner(id)", allowAll, denyNone).ok,
    "embed com hint deveria continuar passando",
  );
});

// QA-036: o embed aninhado também perde as colunas secretas antes de sair.
Deno.test("colunas: segredo em embed aninhado é removido da resposta", () => {
  const rows = [{
    id: "1",
    user_mfa: [{ user_id: "u1", mfa_secret: "SEGREDO", backup_codes: ["a"] }],
    empresas: { id: "e1", razao_social: "X" },
  }];
  const out = stripSecretColumns("idempotency_keys", rows) as typeof rows;
  ok(!("mfa_secret" in out[0].user_mfa[0]), "mfa_secret aninhado deveria sair");
  ok(!("backup_codes" in out[0].user_mfa[0]), "backup_codes aninhado deveria sair");
  ok(out[0].empresas.razao_social === "X", "coluna comum do embed deveria permanecer");
});

// ---------------------------------------------------------------------------
// 4. ORDER BY — injeção rejeitada, coluna simples aceita
// ---------------------------------------------------------------------------
Deno.test("order: injeção rejeitada", () => {
  const bad = [
    "id; DROP", "id--", "id/*", "(select 1)", "id,secrets", "id desc; DELETE",
    "1", "id ASC", "id nulls first", "id)", "*", "id||", "id SELECT", "id FROM x",
    "tabela.coluna",
  ];
  for (const c of bad) ok(!isSafeOrderColumn(c), `order deveria ser rejeitada: ${JSON.stringify(c)}`);
  ok(!isSafeOrderColumn("a".repeat(121)), "order > 120 rejeitada");
});
Deno.test("order: colunas simples aceitas", () => {
  for (const c of ["id", "created_at", "empresa_id", "id.asc", "created_at.desc.nullslast", "_x", "A1"]) ok(isSafeOrderColumn(c), `order legítima deveria passar: ${c}`);
});

// ---------------------------------------------------------------------------
// 5. Expressão .or() — subquery/keyword rejeitada, formato PostgREST aceito
// ---------------------------------------------------------------------------
const SQLI_OR = [
  "id.eq.1;DROP TABLE x", "id.eq.(select 1)", "id.eq.1--", "col.foo.1",
  "id.eq.1,SELECT senha", "(select * from secrets).eq.1", "id.exec.1",
  "id.eq.1/*c*/", "1.eq.1", ".eq.1", "id.eq.1,id.delete.2", "x".repeat(501),
  "id.union.1", "id.eq.1 UNION SELECT", "col.eq.1,;--",
];
Deno.test("or(): injeção rejeitada", () => {
  for (const e of SQLI_OR) ok(!isSafeOrExpression(e), `or() deveria ser rejeitada: ${JSON.stringify(e)}`);
  for (const e of [null, 1, {}, ""]) ok(!isSafeOrExpression(e as unknown), "or() inválida rejeitada");
});
Deno.test("or(): formato PostgREST legítimo aceito", () => {
  const valid = [
    "status.eq.ativo", "idade.gte.18,idade.lte.65", "nome.ilike.joao",
    "empresa_id.eq.abc,tipo.neq.x", "valor.gt.100", "col.is.null",
    "id.in.(1,2,3)".replace("(1,2,3)", "1"), // in simplificado
    "a.eq.1,b.eq.2,c.eq.3",
  ];
  for (const e of valid) ok(isSafeOrExpression(e), `or() legítima deveria passar: ${e}`);
});

// ---------------------------------------------------------------------------
// 6. Coluna de filtro (SELECT) — aceita JSON path/embeds, rejeita injeção óbvia
// ---------------------------------------------------------------------------
Deno.test("coluna de filtro: básico", () => {
  for (const c of ["empresa_id", "data->>chave", "tabela.coluna", "id,nome"]) ok(isSafeFilterColumn(c), `filtro legítimo: ${c}`);
  for (const c of ["id;DROP", "id`", "id\\", "id$", "id*"]) ok(!isSafeFilterColumn(c), `filtro injeção rejeitado: ${JSON.stringify(c)}`);
});

// ---------------------------------------------------------------------------
// 7. Operadores — apenas allowlist; 'not' exige extraOp válido
// ---------------------------------------------------------------------------
Deno.test("operadores: allowlist", () => {
  for (const op of ["eq","neq","gt","gte","lt","lte","like","ilike","in","is","or","not","contains"]) ok(FILTER_OPS.has(op), `op permitido: ${op}`);
  // 'match' era aceito mas nunca aplicado — deve ser rejeitado (fail-closed).
  ok(!FILTER_OPS.has("match"), "op 'match' rejeitado");
  for (const op of ["exec","drop","select","union",";","--","sql","raw","cast","any","all"]) ok(!FILTER_OPS.has(op), `op proibido: ${op}`);
  for (const op of ["eq","neq","gt","gte","lt","lte","in","is"]) ok(NOT_EXTRA_OPS.has(op), `not.extraOp válido: ${op}`);
  for (const op of ["like","ilike","or","not","contains","match"]) ok(!NOT_EXTRA_OPS.has(op), `not.extraOp inválido: ${op}`);
});

// ---------------------------------------------------------------------------
// 8. RPC allowlist — só listadas passam; nomes sensíveis/injeção fora
// ---------------------------------------------------------------------------
Deno.test("rpc allowlist", () => {
  for (const r of [
    "has_role", "is_admin", "admin_set_user_role", "admin_remove_user_role",
    "admin_associar_usuario_empresa",
    "get_my_user_empresas", "set_own_default_empresa", "assinar_desligamento",
    "get_admissao_por_token", "registrar_batida_ponto", "log_frontend_error",
    "get_security_alerts_summary", "pcs_gerar_grades", "sst_dashboard_sla",
  ]) ok(RPC_ALLOWLIST.has(r), `rpc permitida: ${r}`);
  for (const r of [
    "pg_sleep","drop_table","exec","delete_all_users","'; DROP","set_config","pg_read_file","dblink",
    "record_failed_login","reset_login_attempts","check_rate_limit","check_brute_force",
    "is_ip_blocked","is_ip_whitelisted","is_country_allowed","fn_link_gov_br_account",
  ]) ok(!RPC_ALLOWLIST.has(r), `rpc proibida: ${r}`);
});

Deno.test("bridge auth: apenas RPCs públicas por token dispensam sessão", () => {
  for (const action of ["select", "insert", "update", "delete", "upsert"]) {
    ok(requiresAuthenticatedBridgeSession(action), `${action} deve exigir sessão`);
  }
  ok(requiresAuthenticatedBridgeSession("rpc", "set_own_default_empresa"), "RPC protegida exige sessão");
  ok(requiresAuthenticatedBridgeSession("rpc"), "RPC sem nome exige sessão");
  const expectedPublic = [
    "get_admissao_por_token",
    "admissao_salvar_dados",
    "admissao_marcar_documentos",
    "admissao_assinar_contrato",
    "contrato_consultar_por_token",
    "contrato_preview_url_por_token",
    "contrato_assinar_por_token",
    "contrato_verificar_autenticidade_v2",
    "medida_consultar_por_token",
    "medida_registrar_ciencia_publica",
    "medida_verificar_ciencia_hash",
  ];
  ok(PUBLIC_RPCS.size === expectedPublic.length, "conjunto público deve permanecer mínimo e explícito");
  for (const rpc of expectedPublic) {
    ok(PUBLIC_RPCS.has(rpc), `RPC pública esperada: ${rpc}`);
    ok(RPC_ALLOWLIST.has(rpc), `RPC pública também deve estar na allowlist: ${rpc}`);
    ok(!requiresAuthenticatedBridgeSession("rpc", rpc), `${rpc} é permitida sem sessão`);
  }
  for (const rpc of ["resolve_security_alert", "contrato_revogar_token", "medida_aprovar"]) {
    ok(requiresAuthenticatedBridgeSession("rpc", rpc), `${rpc} continua protegida por sessão`);
  }
});

Deno.test("contrato por link: só leitura e assinatura informam o endereço, e só no próprio projeto", () => {
  ok(RPCS_COM_ENDERECO.size === 2, "lista fechada");
  for (const rpc of RPCS_COM_ENDERECO) {
    ok(PUBLIC_RPCS.has(rpc), `${rpc} já é pública`);
    ok(informaEndereco("rpc", rpc, true), `${rpc} informa o endereço`);
    ok(!informaEndereco("rpc", rpc, false), `${rpc} não leva a chave do servidor a outro projeto`);
  }
  for (const action of ["select", "insert", "update", "delete", "upsert"]) {
    ok(!informaEndereco(action, "contrato_assinar_por_token", true), `${action} nunca usa a chave do servidor`);
  }
  for (const rpc of PUBLIC_RPCS) {
    ok(informaEndereco("rpc", rpc, true) === RPCS_COM_ENDERECO.has(rpc), `${rpc}: só as duas`);
  }
  ok(!informaEndereco("rpc", undefined, true), "sem nome, não");
});

Deno.test("contrato por link: o endereço que a página manda é descartado", () => {
  const args = { p_token: "t", p_ip: "1.2.3.4" };
  ok(!("p_ip" in semEnderecoDaPagina("contrato_assinar_por_token", args)), "assinatura descarta p_ip");
  ok(semEnderecoDaPagina("contrato_assinar_por_token", args).p_token === "t", "o resto segue igual");
  ok(semEnderecoDaPagina("contrato_verificar_autenticidade_v2", args).p_ip === "1.2.3.4", "as outras não mudam");
  ok(Object.keys(semEnderecoDaPagina("contrato_assinar_por_token", null)).length === 0, "sem argumentos");
});

Deno.test("bridge data client: operações genéricas nunca usam credencial privilegiada", () => {
  for (const action of ["select", "insert", "update", "delete", "upsert"]) {
    ok(requiresCallerScopedExternalClient(action), `${action} deve usar o JWT do chamador no banco externo`);
  }
  ok(requiresCallerScopedExternalClient("rpc", "set_own_default_empresa"), "RPC protegida deve usar o JWT do chamador");
  for (const rpc of PUBLIC_RPCS) {
    ok(!requiresCallerScopedExternalClient("rpc", rpc), `${rpc} usa cliente público de menor privilégio`);
  }
});

Deno.test("bridge public key: nunca usa service_role em RPC anônima", () => {
  const servicePayload = btoa(JSON.stringify({ role: "service_role" }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const serviceJwt = `header.${servicePayload}.signature`;
  const anonPayload = btoa(JSON.stringify({ role: "anon" }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const anonJwt = `header.${anonPayload}.signature`;

  ok(isPrivilegedSupabaseKey("sb_secret_example"), "secret key moderna é privilegiada");
  ok(isPrivilegedSupabaseKey(serviceJwt), "JWT service_role é privilegiado");
  ok(!isPrivilegedSupabaseKey("sb_publishable_example"), "publishable key moderna não é privilegiada");
  ok(!isPrivilegedSupabaseKey(anonJwt), "JWT anon não é privilegiado");
  ok(resolveExternalPublicKey({
    configuredPublicKey: "sb_publishable_configured",
    externalKey: serviceJwt,
    incomingApiKey: "sb_publishable_browser",
    sameProject: true,
  }) === "sb_publishable_configured", "chave pública configurada tem precedência");
  ok(resolveExternalPublicKey({
    externalKey: serviceJwt,
    incomingApiKey: "sb_publishable_browser",
    sameProject: true,
  }) === "sb_publishable_browser", "apikey pública do mesmo projeto é aceita");
  ok(resolveExternalPublicKey({
    externalKey: serviceJwt,
    incomingApiKey: "sb_publishable_other_project",
    sameProject: false,
  }) === null, "chave de outro projeto e service_role falham fechadas");
});

// ---------------------------------------------------------------------------
// 9. Fuzz combinatório — gera centenas de payloads e garante rejeição
// ---------------------------------------------------------------------------
Deno.test("fuzz: payloads combinatórios de injeção sempre rejeitados", () => {
  const bases = ["id", "nome", "col", "x", "senha"];
  const injections = [
    "; DROP TABLE t", "--", "/*", "*/", " UNION SELECT", " OR 1=1", ";SELECT",
    ")", "(", "'", '"', "`", "\\", ";DELETE", " FROM secrets", " WHERE 1=1",
    "\n;", "\t--", "%3B",
  ];
  let fuzz = 0;
  for (const b of bases) {
    for (const inj of injections) {
      const payload = b + inj;
      // Nenhuma dessas combinações pode passar como tabela nem como order.
      ok(!isSafeTableName(payload), `fuzz tabela: ${JSON.stringify(payload)}`);
      ok(!isSafeOrderColumn(payload), `fuzz order: ${JSON.stringify(payload)}`);
      fuzz += 2;
      // Como coluna: só é aceitável se NENHUM token perigoso — a maioria cai.
      if (isSafeColumnsExpr(payload)) {
        // se passou, não pode conter token perigoso óbvio
        ok(!/(;|--|\/\*|\bDROP\b|\bUNION\b|\bSELECT\b|\bDELETE\b|\bFROM\b|\bWHERE\b)/i.test(payload), `fuzz coluna aceita não deve ter token perigoso: ${JSON.stringify(payload)}`);
        fuzz += 1;
      }
    }
  }
  ok(fuzz >= 200, `fuzz deveria exercitar >=200 casos, exercitou ${fuzz}`);
});

// ---------------------------------------------------------------------------
// 10. Coerência das listas
// ---------------------------------------------------------------------------
Deno.test("listas: sanidade e disjunção", () => {
  ok(TABLE_DENYLIST.size >= 15, "denylist com tamanho esperado");
  // A lista cobre o contrato de produção do frontend, mas continua fechada:
  // rotinas de lockout, IP, rate-limit e manutenção não atravessam o bridge.
  // Teto = alarme de crescimento da lista aberta, não orçamento a gastar:
  // 126 entradas: 121 desde alert_stale_backup (painel de backup do Admin
  // Operação) + as 3 RPCs de triagem de PII do QA (RH anexa documento à
  // admissão, whatsapp_config_publica sem o segredo, rpc_colaboradores_rh com
  // CPF/PIS/salário reais). 129 → 133: as 2 RPCs de telemetria da etapa 236
  // (dp_telemetria_listar/purgar, is_admin por dentro + tenant + teto de 2000)
  // e a versão em lote da aprovação da etapa 248 (delega a
  // pode_aprovar_colaborador). 134: duas RPCs com o mesmo ciclo de release --
  // sec_verify_seals_admin (painel de selos de integridade, SECURITY DEFINER
  // com admin por dentro) e get_audit_trail_by_user (aba "Por usuario" de
  // /auditoria, mesma familia de get_audit_trail). 135 -> 136:
  // consumir_pendencias_medida_no_holerite (leva ao holerite o desconto
  // disciplinar que ficava parado na fila). 136 -> 140: as 4 RPCs do parametro
  // de comissao (20261215140000_comissao_percentual_parametro.sql -- leitura
  // vigente, leitura do direito de ajuste, salvar e autorizar; todas checam
  // comissao_pode_ajustar() por dentro). 140 -> 141: admin_list_pii_alerts
  // (historico dos alertas de anomalia de PII; pii_access_alerts esta
  // denylisted e sem policy, entao a RPC SECURITY DEFINER com a mesma
  // autorizacao de admin_list_pii_access e o unico caminho de leitura). 141 ->
  // 142: medida_verificar_ciencia_hash (verificacao publica do comprovante de
  // ciencia por hash, EXECUTE para anon, lookup exato). 142 -> 143:
  // qa154_encerrar_empresa (etapa 154 — encerra/arquiva a empresa numa
  // transacao: carimba data e motivo, desativa, revoga os vinculos em
  // user_empresas e grava a auditoria; SECURITY DEFINER com guarda is_admin()
  // por dentro). Chamada so pela tela /empresas. Subir este numero exige
  // justificar a RPC nova. 143 -> 148: comissao por cargo e pessoa
  // (20261225110000: listar por colaborador e regras, salvar, encerrar e
  // arquivar; todas checam comissao_pode_ajustar() por dentro). 148 -> 149: reativar empresa
  // (20261227135000), so administrador. 149 -> 151: colaborador_conferencia_resolver (20261227090000), so RH,
  // e comissao_pode_ver (20261227140000), que so responde sim ou nao. 151 -> 152:
  // corrigir_batida_ponto (20261227160000), RH e gestor, sempre com motivo. As quatro conferem por dentro.
<<<<<<< HEAD
  // 153 -> 154: definir_divisor_hora (20261228092000), administrador ou RH de
  // todas as empresas, conferido por dentro, com motivo e trilha. 152 -> 153
  // foi cancelar_despesa_propria (20261227182000), só a própria despesa e só
  // enquanto pendente. 154 -> 157: as três de 20261228 que já tinham tela e
  // não alcançavam o banco — definir_jornada_padrao (admin ou RH de todas as
  // empresas), folha_liquidos_negativos e registrar_liquido_negativo
  // (pode_gerir_rh da empresa da folha). Todas SECURITY DEFINER com a
  // checagem por dentro e 42501 para quem não pode. 157 -> 159: as duas da
  // exclusão lógica com trilha (20261226230000), listar_registros_excluidos e
  // restaurar_registro_excluido, SECURITY DEFINER conferindo admin ou RH da
  // empresa por dentro.
  ok(RPC_ALLOWLIST.size >= 75 && RPC_ALLOWLIST.size <= 159, "rpc allowlist com tamanho esperado");
||||||| 451674af61
  ok(RPC_ALLOWLIST.size >= 75 && RPC_ALLOWLIST.size <= 152, "rpc allowlist com tamanho esperado");
=======
  // 152 -> 153: cancelar_despesa_propria (20261227182000), so a propria despesa e so enquanto pendente.
  // 153 -> 154: definir_divisor_hora (20261228092000), administrador ou RH de
  // todas as empresas, conferido por dentro, com motivo e trilha.
  // 154 -> 156: definir_substitutos_do_cargo (20261228100000), RH e administrador, com as politicas da tabela, e
  // definir_numero_relogio (20261228110000), RH e administrador, que confere por dentro.
  // 156 -> 159: definir_jornada_padrao (20261228140000), a mesma regra do divisor, e as duas do líquido negativo
  // (20261228160000), pode_gerir_rh da empresa da folha.
  ok(RPC_ALLOWLIST.size >= 75 && RPC_ALLOWLIST.size <= 159, "rpc allowlist com tamanho esperado");
>>>>>>> origin/claude/feat-lote3-261229-1055
  ok(ADMIN_ONLY_WRITE_TABLES.has("empresas"), "empresas exige escopo administrativo para escrita");
  // nenhuma tabela de negócio (tenant-scoped) pode estar simultaneamente na denylist
});

// ---------------------------------------------------------------------------
// 11. P1-013: body.single — validação de tipos e bounds
// ----------------------------------------------------------------------------
// Estes testes documentam e blindam o contrato do parâmetro `single` no body.
// O handler SELECT chama query.single() quando body.single === true (P0 já
// implementado em index.ts:538). Aqui garantimos que o schema rejeita tipos
// inválidos e que a semântica é explícita.
// ---------------------------------------------------------------------------
Deno.test("single: true é aceito em SELECT", () => {
  const parsed = BodySchema.safeParse({
    action: "select",
    table: "colaboradores",
    single: true,
  });
  ok(parsed.success, "body com single=true deve passar validação");
  ok(parsed.data?.single === true, "valor single=true preservado");
});

Deno.test("single: false explícito é aceito", () => {
  const parsed = BodySchema.safeParse({
    action: "select",
    table: "colaboradores",
    single: false,
  });
  ok(parsed.success, "body com single=false deve passar validação");
  ok(parsed.data?.single === false, "valor single=false preservado");
});

Deno.test("single: tipos não-boolean são rejeitados", () => {
  for (const v of ["true", 1, 0, null, {}, [], "yes"]) {
    const parsed = BodySchema.safeParse({
      action: "select",
      table: "colaboradores",
      single: v as unknown,
    });
    ok(!parsed.success, `single=${JSON.stringify(v)} deve ser rejeitado`);
  }
});

Deno.test("single: ausente tem semântica de array (não-single)", () => {
  const parsed = BodySchema.safeParse({
    action: "select",
    table: "colaboradores",
  });
  ok(parsed.success, "body sem single deve passar");
  ok(parsed.data?.single === undefined, "single ausente é undefined");
  // O handler trata undefined como não-single (PostgREST default = array)
});

Deno.test("single: maybeSingle true é aceito em SELECT", () => {
  const parsed = BodySchema.safeParse({
    action: "select",
    table: "colaboradores",
    maybeSingle: true,
  });
  ok(parsed.success, "body com maybeSingle=true deve passar validação");
  ok(parsed.data?.maybeSingle === true, "valor maybeSingle=true preservado");
});

Deno.test("single: maybeSingle false explícito é aceito", () => {
  const parsed = BodySchema.safeParse({
    action: "select",
    table: "colaboradores",
    maybeSingle: false,
  });
  ok(parsed.success, "body com maybeSingle=false deve passar validação");
  ok(parsed.data?.maybeSingle === false, "valor maybeSingle=false preservado");
});

Deno.test("single: maybeSingle tipos não-boolean são rejeitados", () => {
  for (const v of ["true", 1, 0, null, {}, [], "yes"]) {
    const parsed = BodySchema.safeParse({
      action: "select",
      table: "colaboradores",
      maybeSingle: v as unknown,
    });
    ok(!parsed.success, `maybeSingle=${JSON.stringify(v)} deve ser rejeitado`);
  }
});

Deno.test("single: zero rows com single=true resultaria em PGRST116", () => {
  // Documenta comportamento: cliente deve estar preparado para PGRST116
  // quando single=true e 0 registros. Não testável aqui (precisa DB real),
  // mas a expectativa fica registrada para o time de frontend.
  ok(true, "contrato: cliente deve tratar PGRST116 quando single=true e 0 rows");
});

// ---------------------------------------------------------------------------
// 12. UPSERT onConflict — deve atravessar o proxy sem abrir vetor de SQL
// ---------------------------------------------------------------------------
Deno.test("upsert onConflict: lista de colunas legítima é preservada", () => {
  const parsed = BodySchema.safeParse({
    action: "upsert",
    table: "folha_itens",
    data: { folha_id: "folha-1", colaborador_id: "colaborador-1" },
    onConflict: "folha_id,colaborador_id",
  });
  ok(parsed.success, "upsert com onConflict válido deve passar validação");
  if (!parsed.success) return;
  const onConflict = parsed.data.onConflict;
  ok(onConflict === "folha_id,colaborador_id", "onConflict deve ser preservado pelo schema real");
  if (!onConflict) throw new Error("FALHOU: onConflict válido não pode ser undefined");
  const options = toUpsertOptions(onConflict);
  ok(options.onConflict === "folha_id,colaborador_id", "onConflict deve chegar às opções supabase-js");
  ok(ON_CONFLICT_COLUMNS_RE.test(onConflict), "contrato usa somente identificadores simples");
});

Deno.test("upsert onConflict: SQL, espaços e formatos inválidos são rejeitados", () => {
  const invalid = [
    "folha_id;DROP TABLE folha_itens", "folha_id, colaborador_id", "folha_id--comment",
    "folha_id,1colaborador", "folha_id,,colaborador_id", "folha_id()", "", "a".repeat(241),
  ];
  for (const onConflict of invalid) {
    const parsed = BodySchema.safeParse({
      action: "upsert", table: "folha_itens", data: { folha_id: "folha-1" }, onConflict,
    });
    ok(!parsed.success, `onConflict inseguro deve ser rejeitado: ${JSON.stringify(onConflict)}`);
  }
  const noOption = toUpsertOptions(undefined);
  ok(Object.keys(noOption).length === 0, "upsert sem onConflict mantém semântica original");
});

Deno.test("disjunção: tabelas tenant-scoped não podem estar na denylist", () => {
  for (const t of TENANT_SCOPED_TABLES) ok(!TABLE_DENYLIST.has(t), `tabela tenant-scoped não pode estar na denylist: ${t}`);
});

// Relatório final do total de cenários exercitados
globalThis.addEventListener("unload", () => {
  console.log(`\n[bateria adversarial] cenários exercitados: ${CASES}`);
});
