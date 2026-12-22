# Estado real do banco — migrations de 07/12 a 16/12 (verificado em 21/12/2026)

**Verificação ao vivo em produção (`frjbfeamybqsejlvmqbl`), leitura apenas.**
Substitui o laudo de 18/12 (`ESTADO_BANCO_MIGRATIONS_PENDENTES_2026-12-18.md`), que estava errado.

## Resultado

- **1328 migrations** registradas em `supabase_migrations.schema_migrations`.
- As **21 migrations** que a PR #1648 carregava (mergeada em 17/12 17:23 UTC) estão **todas aplicadas**:
  `20261207100000` até `20261216091000` — conferido versão a versão.
- As duas imediatamente seguintes do lote (`20261216092000_user_empresas_rls_por_empresa`,
  `20261216093000_v_audit_events_unified_no_fim_do_lote`) também estão aplicadas: o lote
  completo do `canonical-migrations.yml` (até `20261216093000`) fecha com **50/50 versões presentes**
  contando o lote novo de 17/12 a 19/12.
- Objetos conferidos por SQL direto:
  - `colaboradores_publicar_evento` e `ferias_publicar_evento` — 2 funções de gatilho presentes;
  - `trg_colaboradores_publicar_evento` e `trg_ferias_publicar_evento` — 2 gatilhos presentes;
  - view `public.colaboradores_publicos` — presente;
  - tabelas `comissao_percentual_historico`, `evento_destinos` — presentes no OpenAPI;
  - **317 RPCs** expostas no `/rest/v1/` (PostgREST).

## Por que o laudo de 18/12 errou (dois falsos negativos)

1. **`GET /rest/v1/rpc/<nome>` devolve 404 mesmo quando a função existe.** PostgREST só aceita
   `POST` em `/rpc/<nome>`; o `GET` sem argumento não é rota válida. O laudo leu 404 como "ausente".
2. **Funções de gatilho (`RETURNS trigger`) não aparecem no OpenAPI do PostgREST.** Não são
   chamáveis por RPC; a ausência delas na lista de RPCs não prova nada.

O método correto (usado nesta verificação): `supabase_migrations.schema_migrations` para as
migrations e `pg_proc`/`pg_trigger`/`pg_class` (via `mcp_query_sql`) para os objetos; o OpenAPI
vale só para RPCs chamáveis (`SECURITY DEFINER` expostas) e tabelas/views.

## Consequência

Não há migration pendente do lote 07/12–16 para aplicar. O `canonical-migrations.yml` em
`mode=apply` **não** é mais necessário para esse lote. O gate que resta para a main é o da
PR #1817 (`tem_permissao`, `provisionar_holerite` — `SECURITY DEFINER` expostas), ver comentário
na issue #1824.
