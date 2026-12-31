# public.treinamento_feedback

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 7 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `id` | `uuid` | não | `gen_random_uuid()` |  |  |
| 2 | `inscricao_id` | `uuid` | sim |  |  |  |
| 3 | `nota_satisfacao` | `integer` | sim |  |  |  |
| 4 | `comentario` | `text` | sim |  |  |  |
| 5 | `aplicabilidade_nota` | `integer` | sim |  |  |  |
| 6 | `created_at` | `timestamp with time zone` | não | `timezone('utc'::text, now())` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| treinamento_feedback_aplicabilidade_nota_check | CHECK | `CHECK (aplicabilidade_nota >= 1 AND aplicabilidade_nota <= 5)` |  |  | sim |
| treinamento_feedback_inscricao_id_fkey | FOREIGN KEY | `FOREIGN KEY (inscricao_id) REFERENCES inscricoes_cursos(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |
| treinamento_feedback_nota_satisfacao_check | CHECK | `CHECK (nota_satisfacao >= 1 AND nota_satisfacao <= 5)` |  |  | sim |
| treinamento_feedback_pkey | PRIMARY KEY | `PRIMARY KEY (id)` |  |  | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| idx_treinamento_feedback_inscricao_id | btree | inscricao_id | não | sim |  | `CREATE INDEX idx_treinamento_feedback_inscricao_id ON public.treinamento_feedback USING btree (inscricao_id)` |
| treinamento_feedback_pkey | btree | id | sim | sim |  | `CREATE UNIQUE INDEX treinamento_feedback_pkey ON public.treinamento_feedback USING btree (id)` |


## Policies (RLS)

### `Treinamento feedback authenticated`

| campo | valor |
|---|---|
| comando | ALL |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM inscricoes_cursos ic   WHERE ((ic.id = treinamento_feedback.inscricao_id) AND ((ic.empresa_id IS NULL) OR pertence_a_empresa(ic.empresa_id)))))` |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM inscricoes_cursos ic   WHERE ((ic.id = treinamento_feedback.inscricao_id) AND ((ic.empresa_id IS NULL) OR pertence_a_empresa(ic.empresa_id)))))` |

### `acesso_por_papel_delete`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK |  |

### `acesso_por_papel_update`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |
| WITH CHECK | `( SELECT (is_admin(auth.uid()) OR has_role(auth.uid(), 'rh'::app_role) OR has_role(auth.uid(), 'gestor'::app_role)))` |

### `porta_da_equipe_altera`

| campo | valor |
|---|---|
| comando | UPDATE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM inscricoes_cursos i   WHERE ((i.id = treinamento_feedback.inscricao_id) AND pode_gerir_rh(i.empresa_id))))` |
| WITH CHECK |  |

### `porta_da_equipe_exclui`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM inscricoes_cursos i   WHERE ((i.id = treinamento_feedback.inscricao_id) AND pode_gerir_rh(i.empresa_id))))` |
| WITH CHECK |  |

### `porta_da_equipe_inclui`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `(EXISTS ( SELECT 1    FROM inscricoes_cursos i   WHERE ((i.id = treinamento_feedback.inscricao_id) AND sou_o_colaborador(i.colaborador_id))))` |

### `porta_da_equipe_le`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | RESTRICTIVE |
| roles | authenticated |
| USING | `(EXISTS ( SELECT 1    FROM inscricoes_cursos i   WHERE ((i.id = treinamento_feedback.inscricao_id) AND (pode_gerir_rh(i.empresa_id) OR sou_o_colaborador(i.colaborador_id)))))` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_truncate | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, UPDATE |
| dp_mcp_role | SELECT |
| service_role | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
