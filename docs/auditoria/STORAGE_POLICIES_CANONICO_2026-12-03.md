# Estado canônico do Storage — buckets e policies de `storage.objects`

Levantamento feito em 03/12/2026 pelo workflow `canonical-sql-diag.yml` disparado de `main`
(projeto `frjbfeamybqsejlvmqbl`), como role `ci_auditor`, lendo `pg_catalog.pg_policies`.
Runs: **47225205995** (contagem e nomes), **47226008867** (expressão `qual` dos buckets de
documento) e **47226764947** (expressão `with_check` das inserções).

Etapa 008 do `docs/qa/04-PLANO.md`. Insumo para as etapas 009, 010 e 011.

## Números

| Medida | Valor |
| --- | --- |
| Policies em `storage.objects` | **41** |
| Policies com escopo de empresa (`storage_path_empresa_id` / `user_belongs_to_empresa`) | **26** |
| Policies citando `documentos`, `documentos-colaboradores` ou `afastamentos` | 11 |

## Buckets de documento — policies vigentes

### `documentos`

| Policy | Comando | Escopo |
| --- | --- | --- |
| `documentos_select_authenticated` | SELECT | `bucket_id = 'documentos' AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` |
| `documentos_select_admissao_tenant` | SELECT | `EXISTS (...)` com escopo de empresa (leitura do fluxo de admissão) |
| `documentos_insert_authenticated` | INSERT | `bucket_id = 'documentos' AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` |
| `documentos_update_authenticated` | UPDATE | escopo de empresa |
| `documentos_delete_rh_admin` | DELETE | `rh_admin` + escopo de empresa |

### `documentos-colaboradores`

| Policy | Comando | Escopo |
| --- | --- | --- |
| `docs_colab_select_authenticated` | SELECT | `bucket_id = 'documentos-colaboradores' AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` |
| `docs_colab_insert_authenticated` | INSERT | `bucket_id = 'documentos-colaboradores' AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` |
| `docs_colab_delete_rh_admin` | DELETE | `rh_admin` + escopo de empresa |

### `afastamentos`

| Policy | Comando | Escopo |
| --- | --- | --- |
| `afastamentos_select_authenticated` | SELECT | `bucket_id = 'afastamentos' AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` |
| `afastamentos_insert_authenticated` | INSERT | `bucket_id = 'afastamentos' AND user_belongs_to_empresa(auth.uid(), storage_path_empresa_id(name))` |
| `afastamentos_update_authenticated` | UPDATE | escopo de empresa |

## Policies antigas sem escopo (alvo da etapa 009)

As duas policies que o plano manda derrubar **não existem mais** no banco canônico:

- `Auth users view documentos-colaboradores` — ausente.
- `Autenticados podem ver arquivos de afastamento` — ausente.

As leituras equivalentes hoje vigentes (`docs_colab_select_authenticated` e
`afastamentos_select_authenticated`) já trazem `user_belongs_to_empresa(...)`, e as de escrita
(`docs_colab_insert_authenticated`, `afastamentos_insert_authenticated`,
`documentos_insert_authenticated`) também. **Não há policy de `storage.objects` nos três buckets
de documento sem escopo de empresa.**

## Demais policies (26 com escopo de tenant / 15 restritas)

Escopo de empresa: `pol_avatars_{delete,insert,select,update}_owner`,
`pol_comunicados_coletivas_{insert,select,update}_tenant`,
`pol_contratos_trabalho_select_tenant`, `pol_ferias_avisos_{insert,select}_tenant`,
`pol_medidas_contestacoes_{insert,select}_tenant`, `pol_medidas_disciplinares_select_tenant`,
`pol_ponto_biometria_insert_tenant`, `tenant_*_comprovantes_despesas`,
`tenant_*_contabilidade_anexos`, `tenant_select_relatorios_privados`,
`tenant_select_sst_programas`.
Administrativas/serviço: `backups_service_role_all`, `training_images_{insert,select,update,delete}_admin`,
`training_images_select_authenticated`.

## O que não foi possível verificar

- `storage.buckets` e a contagem de objetos em `storage.objects`: a role `ci_auditor` não tem
  `USAGE` no schema `storage` (`ERROR: permission denied for schema storage`). O que se sabe vem
  do catálogo `pg_catalog.pg_policies`, que é legível.
- Se existe algum arquivo gravado fora do prefixo `{empresa_id}/...` que a função
  `storage_path_empresa_id` não reconheça — sem leitura de `storage.objects` não há como contar.

## Buckets sem policy (levantamento de 03/12/2026)

`contratacao`, `recrutamento-curriculos`, `assinaturas`, `documentos-admissao` e
`medidas-*` **não têm nenhuma policy** em `storage.objects` além das três já citadas
(`documentos_select_admissao_tenant`, `pol_contratos_trabalho_select_tenant`,
`pol_ponto_biometria_insert_tenant`).

Não é lacuna aberta: `grep` no código (`storage.from(`) mostra que **nenhuma chamada
usa esses buckets**. Buckets sem policy e sem uso não expõem dado — o acesso fica
negado para `authenticated`. Se algum dia forem usados, a policy nasce junto com o
código (regra de migration do repo).
