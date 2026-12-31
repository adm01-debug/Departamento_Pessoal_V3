# public.whatsapp_config

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 1 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `empresa_id` | `uuid` | não |  |  |  |
| 3 | `instancia_url` | `text` | sim |  |  |  |
| 4 | `api_key` | `text` | sim |  |  |  |
| 5 | `instancia_nome` | `text` | sim |  |  |  |
| 6 | `status` | `text` | sim | `'desconectado'::text` |  |  |
| 7 | `notificar_ponto` | `boolean` | sim | `false` |  |  |
| 8 | `notificar_ferias` | `boolean` | sim | `false` |  |  |
| 9 | `notificar_holerite` | `boolean` | sim | `false` |  |  |
| 10 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |
| 11 | `updated_at` | `timestamp with time zone` | não | `now()` |  |  |
| 12 | `api_key_encrypted` | `text` | sim |  |  | api_key da Evolution API cifrada (QA-042). A coluna legada api_key fica NULL depois da parte 2 da migração. |
| 13 | `canal_mensagem` | `text` | não | `'auto'::text` |  | Canal de entrega ao colaborador: zapp (so Zapp, falha fechado), auto (Zapp e WhatsApp pessoal como reserva) ou evolution (legado, WhatsApp pessoal direto). |
| 14 | `permitir_whatsapp_pessoal` | `boolean` | não | `true` |  | Quando false, o DP nunca entrega no WhatsApp pessoal do colaborador: em auto, a reserva fica desligada e a mensagem falha se o Zapp recusar. |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| whatsapp_config_canal_mensagem_check | CHECK | `CHECK (canal_mensagem = ANY (ARRAY['zapp'::text, 'evolution'::text, 'auto'::text]))` |  |  | sim |
| whatsapp_config_empresa_id_fkey | FOREIGN KEY | `FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| whatsapp_config_empresa_id_key | UNIQUE | `UNIQUE (empresa_id)` |  |  | sim |
| whatsapp_config_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| whatsapp_config_empresa_id_key | btree | empresa_id | sim | sim |  | `CREATE UNIQUE INDEX whatsapp_config_empresa_id_key ON public.whatsapp_config USING btree (empresa_id)` |
| whatsapp_config_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX whatsapp_config_pkey ON public.whatsapp_config USING btree (id)` |


## Policies (RLS)

### `whatsapp_config_admin_rh`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `pode_gerir_rh(empresa_id)` |
| WITH CHECK | `pode_gerir_rh(empresa_id)` |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| update_whatsapp_config_updated_at | BEFORE | UPDATE | ROW | enabled | public.update_updated_at_column |
| whatsapp_config_protege_segredo | BEFORE | INSERT OR UPDATE | ROW | enabled | public.whatsapp_config_protege_segredo |
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, MAINTAIN, REFERENCES, TRIGGER |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |


Grants por coluna:

| coluna | role | privilégios |
|---|---|---|
| created_at | authenticated | SELECT |
| empresa_id | authenticated | SELECT |
| id | authenticated | SELECT |
| instancia_nome | authenticated | SELECT, UPDATE |
| instancia_url | authenticated | SELECT, UPDATE |
| notificar_ferias | authenticated | SELECT, UPDATE |
| notificar_holerite | authenticated | SELECT, UPDATE |
| notificar_ponto | authenticated | SELECT, UPDATE |
| status | authenticated | SELECT, UPDATE |
| updated_at | authenticated | SELECT |
