# SQL preservado da branch `muri`

DDL que a `muri` tinha e a `main` não, **guardado aqui para não se perder quando a branch for
apagada**, e deliberadamente **fora de `supabase/migrations/`**.

Por que fora: o `canonical-migrations.yml` copia de `supabase/migrations/$migration` no ref em que
roda. Um arquivo solto lá, sem estar no LOTE ATUAL, é DDL que ninguém aplica e que o
`audit-migration-style` passa a cobrar — e, pior, confunde quem for montar o próximo lote. Aqui o
SQL fica legível e rastreável sem entrar no fluxo de aplicação.

## Inventário: as 14 migrations que só existiam na `muri`

`comm` entre `git ls-tree origin/main` e `origin/muri` em `supabase/migrations/`: **14** arquivos
só na branch. Quatro deles **estão na `main` com o timestamp incrementado** — colisão de versão
resolvida no merge, não perda:

| só na `muri`                                             | na `main` como     | conteúdo                                  |
| -------------------------------------------------------- | ------------------ | ----------------------------------------- |
| `20260724120000_atomic_rate_limit_rpc`                   | `20260724120001_…` | blob **idêntico**                         |
| `20260724130000_codex_p1_function_overload_and_auth_gap` | `20260724130004_…` | blob **idêntico**                         |
| `20260724140000_t007_backup_logs_rls`                    | `20260724140001_…` | blob **idêntico**                         |
| `20260818000000_p2_037_deprecate_legacy_tables`          | `20260818000001_…` | a `main` **corrige** a da `muri` (abaixo) |

Sobre o `p2_037`: a versão da `muri` detectava a tabela `ferias` legada pela presença de
`empresa_id` (coluna errada) e tinha `RAISE WARNING '… % rows …'` **sem argumento** — erro de
runtime em PL/pgSQL. A `main` discrimina por `NOT EXISTS (… column_name = 'data_inicio')`, passa
`ferias_count` ao `RAISE`, protege o `COMMENT` com `to_regclass` e recria a `ferias` canônica se o
rename a tiver removido. **Não resgatar a da `muri`.**

Dos **10 restantes**, quatro **já foram resgatados para a `main`** num lote anterior, com nome
novo e conteúdo revisado. Conferido objeto por objeto:

| arquivo da `muri`                                       | na `main` como                                              | prova de equivalência                                                                                        |
| ------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `20260925120000_document_upload_storage_columns`        | `20261117170300_documentos_colunas_storage.sql`             | as mesmas 4 colunas em `documentos` e 2 em `documentos_pessoais_arquivos`                                    |
| `20260925130000_storage_documentos_delete_tenant_scope` | `20261117170000_storage_documentos_delete_tenant_scope.sql` | as 2 policies `FOR DELETE`, com os mesmos nomes: `documentos_delete_rh_admin` e `docs_colab_delete_rh_admin` |
| `20261005010000_onboarding_audit_trigger`               | `20261117170100_onboarding_audit_trigger.sql`               | o trigger `audit_tarefas_onboarding` em `public.tarefas_onboarding`                                          |
| `20261005000000_onboarding_kits_rls_additive`           | `20261117170200_onboarding_kits_indice_empresa.sql`         | o índice `idx_onboarding_kits_empresa_id` — a parte que faltava                                              |

Esses quatro **não** ficam duplicados aqui: guardar a versão pré-revisão da `muri` ao lado da que a
`main` já tem só convidaria alguém a aplicar a errada. O mapeamento acima é o registro.

### Correção de uma afirmação anterior deste README

Uma versão anterior deste arquivo chamava os dois primeiros de "candidatos reais" e dizia que as
colunas de storage e as policies `FOR DELETE` **não existiam** na `main`. **Estava errado**, e o erro
foi de método, duas vezes:

- procurei `storage_path` nas migrations da `main` **com `head -8`** e concluí da lista truncada.
  O `20261117170300` estava fora dos 8 primeiros;
- procurei `FOR DELETE` **só** no `20261117193000_storage_documentos_tenant_scope.sql`, achei 0 e
  concluí que a `main` não tinha policy de DELETE. Elas estão no `20261117170000`, outro arquivo.

Também usei `storage_path` ausente de `database.types.ts` como prova de que a coluna não existia no
banco. Não prova: o arquivo gerado pode estar desatualizado, e a ausência num artefato gerado não
diz nada sobre a migration estar ou não no repositório. Apontado na revisão da #672.

## Os seis que ficam preservados, e por quê

| arquivo                                           | estado na `main`                  | o que fazer                                      |
| ------------------------------------------------- | --------------------------------- | ------------------------------------------------ |
| `20260929120000_colaborador_lotacoes`             | ausente                           | **a única perda real** — decisão do dono, abaixo |
| `20261005020000_onboarding_modelo_b_convergencia` | ausente                           | **não aplicar** — converte linhas que são seed   |
| `20261026090000_ciclos_exclusao_autorizada`       | **superada** por `20261027090000` | não aplicar; a `main` é superconjunto estrito    |
| `20260819000000_p0_fix_user_empresa_id_rls`       | ausente                           | **NÃO APLICAR — é regressão**                    |
| `20260820000000_p0_fix_auditoria_rpc`             | ausente                           | **NÃO APLICAR — é regressão**                    |
| `20260821000000_p0_rls_dashboard_audit`           | ausente                           | **NÃO APLICAR** — desfaria duas remediações      |

> **27/12/2026:** `20260820000000` e `20260821000000` tinham entrado em `supabase/migrations/` pela
> #965 (05/12) e saíram, com cópia idêntica aqui (`sha256` `c96c82c2…994b` e `8b5fb67c…6b4f`). Nunca
> devem rodar: o banco já tem versões mais novas e mais restritas das mesmas regras. Nenhuma das duas
> consta no histórico do banco, e `scripts/audit-migration-style.mjs` recusa a volta desses números.

O `ciclos` foi **medido**, não inferido: o diff dos blocos equivalentes (linhas 14-71 do arquivo
preservado contra `supabase/migrations/20261027090000_ninebox_reconciliacao_incremental.sql`
linhas 590-657) mostra policies, `revoke` e trigger idênticos, e a `main` acrescentando uma
sexta dependência (`audit_log`) que a `muri` não checava — detalhe em
`MIGRATIONS_ORFAS_MURI_2026-11-16.md` §10.

A análise que sustenta as linhas de "regressão", de `onboarding` e de `ciclos` está em
`docs/auditoria/MIGRATIONS_ORFAS_MURI_2026-11-16.md`, seções 1-3 e 7-10. As três marcadas
**NÃO APLICAR** estão aqui só para não desaparecerem: aplicá-las reabriria buracos de RLS que a
`main` já fechou.

### Provado com arquivo:linha — por que a `20260819000000` é regressão, e não melhoria

O cabeçalho do próprio arquivo afirma: _"Esta correção só pode AMPLIAR acesso, nunca reduzir"_ e
_"Mantém fallback para `user_metadata.empresa_id`"_. Essa é a alegação do outro agente. O que a
`main` tem hoje, em `supabase/migrations/20260912190000_p0_identity_rls_authz.sql:51-66`:

```sql
CREATE OR REPLACE FUNCTION public.user_empresa_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $function$
  SELECT ue.empresa_id FROM public.user_empresas AS ue
  WHERE ue.user_id = auth.uid()
  ORDER BY COALESCE(ue.is_default, false) DESC, ue.created_at ASC, ue.id ASC LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.user_empresa_id() FROM PUBLIC, anon;
```

Duas conclusões, e as duas vêm do código:

1. **O conserto que a `muri` queria já está feito** — a `main` lê `user_empresas` com a mesma
   ordem (`is_default` primeiro). A migration da `muri` é obsoleta.
2. **A diferença é o fallback, e o fallback é o buraco.** A `main` o removeu de propósito.
   `user_metadata` no Supabase é gravável pelo próprio usuário (`supabase.auth.updateUser`), então
   com o fallback de volta um colaborador apontaria o próprio `empresa_id` para outra empresa e
   leria os dados dela. Aplicar o arquivo reabre vazamento entre empresas.

Por isso **preservar com veredito é o tratamento correto**, não integrar: o pedido do dono inclui
"o sistema não pode ter regressões". Integrar isto seria a regressão. A decisão de sobrepor
continua sendo dele, com esta medição à vista.

### `20260821000000_p0_rls_dashboard_audit` — provado: duas portas abertas

O próprio arquivo declara a solução como _"Garantir políticas RLS **permissivas** para SELECT"_.
Comparando a mesma policy nas duas pontas:

`muri`, `20260821000000:17-22`:

```sql
CREATE POLICY "admissoes_tenant_select" ON public.admissoes FOR SELECT TO authenticated
USING (empresa_id = public.user_empresa_id() OR empresa_id IS NULL
       OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));
```

`main`, `20260912190000_p0_identity_rls_authz.sql:248-250`:

```sql
DROP POLICY IF EXISTS admissoes_tenant_select ON public.admissoes;
CREATE POLICY admissoes_tenant_select ON public.admissoes FOR SELECT TO authenticated
USING ((empresa_id IS NOT NULL AND empresa_id IN (SELECT public.get_user_empresas(auth.uid())))
       OR public.is_admin(auth.uid()));
```

Três diferenças, todas contra a `muri`:

1. **`OR empresa_id IS NULL`** — libera **toda linha sem empresa para qualquer usuário autenticado
   de qualquer empresa**. A `main` exige `empresa_id IS NOT NULL` explicitamente. Uma única linha
   com empresa nula vaza para todos os inquilinos.
2. **`auth.jwt() ->> 'role' IN ('admin','super_admin')`** — autorização por claim do token. A `main`
   decide por função no servidor (`public.is_admin(auth.uid())`), e tem invariantes de CI exigindo
   isso (`is_admin_self_scoped`, `is_admin_anon_locked` em `scripts/canonical-invariants.sql`).
3. **`empresa_id = ` (igualdade)** — empresa única; a `main` usa
   `IN (SELECT public.get_user_empresas(auth.uid()))`, que atende usuário com mais de uma empresa.

E a `main` é **posterior** (12/set contra 21/ago) e substitui a policy com o mesmo nome: é a
remediação deste arquivo, não uma alternativa.

### `20260820000000_p0_fix_auditoria_rpc` — provado: derrubaria as funções vigentes

O arquivo começa com três `DROP FUNCTION IF EXISTS` em assinaturas de `registrar_auditoria` e
`listar_auditoria` (`:14-16`) e tem um `CREATE TABLE IF NOT EXISTS public.audit_log` "mínima".
Na `main` essas funções são definidas por `20260805000000_p0_005_auditoria_via_rpc.sql` e, depois,
por `20260912195000_p1_scoped_audit_trail.sql` — a versão **escopada por empresa**. Rodar os DROPs
derrubaria a versão endurecida vigente. Mesmo defeito de `FIX_APLICAR_REGISTRAR_AUDITORIA.sql`,
que além disso manda colar no SQL Editor do dashboard — caminho proibido pelo AGENTS §5.

### O que FOI integrado destes arquivos: a lição, como guarda de CI

Preservar sem aprender nada seria perder o trabalho de outra forma. Os dois defeitos da
`20260821000000` viraram asserção estática em `scripts/audit-migration-style.mjs`, que o
`ci.yml:383` já executava — nenhum workflow foi tocado:

1. nenhum `CREATE POLICY` pode conter `empresa_id IS NULL`;
2. nenhum `CREATE POLICY` pode ler autorização de `auth.jwt()`.

A detecção olha o STATEMENT inteiro (o corpo de uma policy quebra em várias linhas), ignora
comentários e literais, e tem escape hatch que exige citar o nome da policy:
`-- audit-migration-style: allow-null-tenant <motivo> <policy>`.

Verificado nos três estados: reprova a policy da `muri` copiada literalmente (exit 1, os dois
defeitos apontados por nome e linha), aceita com a anotação (exit 0), e passa nas 145 migrations
da `main` (76 CREATE POLICY avaliadas). Ou seja: o erro daquele arquivo não entra mais no banco
por nenhuma via, e a intenção legítima do outro agente — "o dashboard não pode quebrar por RLS" —
continua atendida pelas policies escopadas da `main`.

> **Por que preservar, e não integrar.** O pedido do dono tem duas metades: "não perder trabalho de
> outro agente" **e** "o sistema não pode ter regressões". Nestes três arquivos as metades apontam
> para lados opostos, e a segunda vence porque o dano é concreto e medido acima: vazamento entre
> empresas e queda de funções vigentes. Preservar com o veredito provado atende a primeira metade —
> o trabalho continua recuperável e a decisão rastreável. Sobrepor é decisão do dono, agora com a
> medição à vista.

## Mais dois arquivos de SQL que só existiam na `muri`

| arquivo                                                  | o que é                                                                | veredito                      |
| -------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------- |
| `20261026090000_ciclos_exclusao_autorizada_rollback.sql` | o rollback da migration `20261026090000`, preservada acima             | guardado junto com a forward  |
| `FIX_APLICAR_REGISTRAR_AUDITORIA.sql`                    | script manual de diagnóstico + correção de `registrar_auditoria` (404) | **não executar** — ver abaixo |

`supabase/rollback/` existe na `main` com 10 arquivos, mas **não** com o do
`20261026090000` — porque a forward também não está lá. Os dois ficam aqui juntos: se o dono
decidir aplicar a forward, o rollback vem no mesmo pacote.

`FIX_APLICAR_REGISTRAR_AUDITORIA.sql` é um roteiro de sessão: o próprio cabeçalho manda abrir o
SQL Editor do dashboard, colar e clicar "Run". Isso é exatamente o caminho que o AGENTS.md §5
proíbe — DDL em produção só por `canonical-migrations.yml`. E o PASSO 2 faz
`DROP FUNCTION` em três assinaturas de `registrar_auditoria`/`listar_auditoria`; rodá-lo hoje
derrubaria as versões vigentes, que a `main` define em várias migrations. Fica preservado como
registro — **a metade útil é o PASSO 1**, a consulta de diagnóstico que lista as sobrecargas
existentes em `pg_proc`.

## O resíduo não-SQL da `muri`, para fechar a conta

Fora de `supabase/migrations/`, sobraram 2 504 caminhos só na `muri`. Nenhum é perda:

| grupo                                                                     | arquivos | por quê não é perda                                                                                                                                                                   |
| ------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tmp-*/`, `anim-out/`, `_tmp-*.mjs`, PNG/WEBM/TXT de sessão               | ~2 050   | artefato de sessão de auditoria visual                                                                                                                                                |
| `scripts/` de auditoria pontual                                           | 154      | scripts de uma sessão                                                                                                                                                                 |
| `docs/api/`                                                               | 37       | preenchimento de template de uma API REST que não existe (veredito em `VEREDITO_MURI_2026-11-17.md` §2)                                                                               |
| `src/`                                                                    | 111      | triado em `VEREDITO_MURI_2026-11-17.md` §4 — 13 melhorias recuperadas em PRs próprias                                                                                                 |
| `e2e/`                                                                    | 9        | 5 recuperados na #661; 4 descartados com defeito confirmado                                                                                                                           |
| `docs/ADR/` + `docs/adr/`                                                 | 7        | **todos na `main`**, consolidados e renumerados em `docs/adr/0001-0007`. Única diferença amostrada: o título `ADR 001` → `ADR 0001`                                                   |
| `docs/{API,API_REFERENCE,ARCHITECTURE,ARQUITETURA,CONTRIBUTING*,DEPLOY*}` | 10       | **todos na `main`, byte a byte**, em `docs/_archive/docs-duplicados/` — foram arquivados de propósito como duplicados                                                                 |
| `k8s/`, `helm/`, `terraform/`, `ansible/`                                 | 21       | scaffolding genérico de um deploy Kubernetes/Terraform que **não existe**: nenhum desses arquivos menciona `supabase` ou `vercel`. Os `secrets.y*ml` são placeholders, sem valor real |
| `bun.lock`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                       | 3        | **proibidos** — AGENTS.md §8: npm único                                                                                                                                               |
| `netlify.toml`                                                            | 1        | o deploy é Vercel                                                                                                                                                                     |
| `.github/ISSUE_TEMPLATE/*.md`, `pull_request_template.md`                 | 3        | a `main` tem a forma melhor: `bug_report.yml`, `feature_request.yml`, `config.yml` e `PULL_REQUEST_TEMPLATE.md`                                                                       |
| `.github/workflows/branch-protection.yml`                                 | 1        | **regressão**: define `required_status_checks.contexts: []`, apagando os 10 checks obrigatórios da `main`, e exige 1 aprovação onde hoje são 0. Correto estar ausente                 |
| `.husky/pre-commit.sh`                                                    | 1        | a `main` tem `.husky/pre-commit` com o mesmo `npx lint-staged` (o nome com `.sh` o husky não executa)                                                                                 |
| `lighthouserc.js`                                                         | 1        | a `main` tem `lighthouserc.cjs` **funcionando**: a da `muri` auditava `localhost:3000` em rotas autenticadas, que redirecionam para `/login` — mediria a tela de login                |
| `public/manifest.webmanifest`                                             | 1        | a `main` tem `public/manifest.json` com a marca real e ícones SVG inline; a da `muri` aponta para `/icon-192.png` e `/icon-512.png`, que não existem                                  |
| `.clinerules`, `.github/FUNDING.yml`, `AUDIT_REPORT.pdf`, `audit.json`    | 4        | configuração de outra ferramenta, patrocínio e relatórios de sessão                                                                                                                   |
| `docs/ninebox-aprovacao-gestor-vinculo-abner.sql`                         | 1        | **não resgatar**: a `main` tem o mesmo SQL em `…-conta-homologacao.sql`, sanitizado. A versão da `muri` traz e-mail e `user_id` reais em claro                                        |

> **Nenhum arquivo desta pasta deve ser movido para `supabase/migrations/` sem decisão do dono.**
> Todo ele é DDL em produção — regra 8 do fluxo Git.

## `20260929120000_colaborador_lotacoes.sql`

Cria o relacionamento **N:N** colaborador ↔ lotação que não existe hoje.

O que ele entrega, e que a `main` não tem de outra forma:

- a tabela de associação `public.colaborador_lotacoes`;
- índice único **parcial** `colaborador_lotacoes_principal_unica`, garantindo **no máximo uma**
  lotação principal por colaborador (não existe `UNIQUE … WHERE` como constraint, só como índice
  parcial — o arquivo documenta isso);
- trigger `colaborador_lotacoes_valida_tenant`: valida que **linha, colaborador e lotação são da
  mesma empresa** antes de aceitar a gravação. A RLS garante que o usuário pertence à `empresa_id`
  da linha, mas **não** valida o tenant das linhas referenciadas por FK;
- `COMMENT` depreciando `lotacoes.colaborador_id`.

### Por que não foi aplicada

Nada na `main` lê ou escreve a tabela: as duas menções em `src/mocks/colaboradoresMock.ts:1679,1686`
são comentários. Aplicá-la agora criaria uma tabela vazia sem consumidor.

A `main` cobre "unidade de lotação" por outro caminho — `colaboradores.local_trabalho_id` →
`locais_trabalho`, em `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:306-308` — mas
isso é **uma** unidade por colaborador, só leitura. Não é o N:N com flag `principal`.

`public.lotacoes` tem **0 linhas** em produção, o que confirma o diagnóstico do próprio arquivo: a
página `/lotacoes` trata a tabela como catálogo e nunca grava `colaborador_id`, então
`colaboradorDetalhesService.listarLotacoes`, que filtra por essa coluna, sempre devolveu vazio.

### Revertido: a migration SAIU desta pasta e entrou no LOTE ATUAL

**Esta seção substitui uma decisão anterior minha de "não aplicar".** Os arquivos
`20260929120000_colaborador_lotacoes.sql` e seu `.verify.sql` **não estão mais aqui**: foram para
`supabase/migrations/` e a migration entrou no LOTE ATUAL do
`.github/workflows/canonical-migrations.yml`.

**Por que eu revertia.** Eu havia decidido não aplicar usando como régua "qual é o desenho de
produto mais limpo?", e sob essa régua a conclusão era defensável: `lotacoes` sobrepõe
`centros_custo` e `locais_trabalho`. Mas a régua do dono é outra e está escrita: **terminar o
trabalho do outro agente, sem perder melhoria.** Para uma mudança **aditiva, reversível e sobre
catálogo vazio**, a régua do dono vence — a sobreposição é ressalva para ele decidir, não veto meu.

**A ressalva, mantida por escrito.** O dossiê já responde "onde a pessoa trabalha" por dois
caminhos: **Centro de custo** (`TrabalhoHierarquiaTab.tsx:603-604`, de `centro_custo_id`) e **Local
de trabalho** (`:385`, `:608`, `:683`, de `local_trabalho_id`). A lotação é um terceiro rótulo.
Quem consome coordenadas é só o ponto (`pontoService.ts:62` e `:76-84`, geofencing da marcação); a
tela de SST usa o local pelo nome (`SSTRiscosTab.tsx:20`). Se o dono preferir consolidar em vez de
somar, o caminho é retirar esta migration do LOTE ATUAL — nada foi aplicado só por estar listado.

### A ordem obrigatória, e por que a tela vem depois

O cliente Supabase é **tipado a partir do banco** (`src/integrations/supabase/types.ts`, gerado).
Enquanto `colaborador_lotacoes` não existir no banco canônico, `supabase.from('colaborador_lotacoes')`
não compila. Então a sequência não é escolha de estilo, é imposição da ferramenta:

1. `validate` — roda a DDL contra o schema real **dentro de transação que termina em `ROLLBACK`**;
   não grava nada e prova a migration contra produção;
2. `apply` — aplica e registra no ledger;
3. regerar `types.ts` a partir do banco;
4. só então o serviço, o hook e o campo no dossiê compilam e podem ser escritos.

### O sidecar já existe, e foi executado

Ele passou por revisão e **três asserções minhas estavam fracas** — aprovavam estados que violam a
regra. Os dois revisores convergiram nos mesmos pontos, e os três foram corrigidos e testados:

| estado ruim                                             | antes                                                               | agora                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| índice com `WHERE principal = false`                    | **passava** — era único, parcial e o predicado continha "principal" | reprova: o predicado é comparado com `(principal = true)`                         |
| `DISABLE TRIGGER` no trigger de tenant                  | **passava** — desabilitar não altera `tgname` nem `tgtype`          | reprova: exige `tgenabled IN ('O','A')`                                           |
| policy com `rls_tenant_or_admin(get_auth_empresa_id())` | **passava** — só se procurava o nome do helper                      | reprova: a expressão tem de ser `rls_tenant_or_admin(empresa_id)` nas duas pontas |
| índice com chave `(colaborador_id, lotacao_id)`         | **passava** — a chave não era checada                               | reprova: a chave tem de ser exatamente `colaborador_id`                           |

O primeiro não era teórico. Com o índice invertido, o banco **aceitou 2 lotações principais** para o
mesmo colaborador (verificado com dados) — exatamente a regra ao contrário. E como a migration usa
`CREATE UNIQUE INDEX IF NOT EXISTS`, um índice homônimo preexistente com o predicado invertido
seria **preservado**, não corrigido: por isso a verificação olha o efeito, não só a existência.

`20260929120000_colaborador_lotacoes.verify.sql` foi escrito nesta auditoria — a migration da
`muri` vinha sem ele, e sem sidecar o lote não entra no workflow. São **12 asserções** de catálogo,
somente leitura, no mesmo contrato dos outros sidecars (toda linha não-vazia da saída tem de ser
exatamente `ok`): tabela, RLS ligada, a policy usando `rls_tenant_or_admin` nas duas pontas, o
índice único **parcial** (existe + é unique + tem predicado), a constraint de vínculo único, as 3 FKs
com `ON DELETE CASCADE`, o trigger (BEFORE, FOR EACH ROW, cobrindo INSERT e UPDATE), a função
validando as duas pontas e com `search_path` fixo, os 3 índices de leitura e o `COMMENT` de
depreciação.

Não foi só escrito: **rodou num PostgreSQL 16 local e descartável**, com stubs mínimos de
`empresas`, `colaboradores`, `lotacoes` e `rls_tenant_or_admin`. Resultado:

- a migration aplica limpa (`ON_ERROR_STOP=1`, exit 0);
- o sidecar devolve **12 linhas `ok` e nenhuma diferente**;
- e ele **pega regressão** nos seis estados testados: trigger derrubado, trigger desabilitado,
  policy `USING (true)`, policy com `get_auth_empresa_id()`, predicado do índice invertido e chave
  do índice com coluna a mais.

As quatro regras de negócio que a migration entrega também foram exercitadas com dados:

| caso                                                   | resultado                                              |
| ------------------------------------------------------ | ------------------------------------------------------ |
| lotação de **outra** empresa                           | **barrada** pelo trigger, citando as duas `empresa_id` |
| referência pendurada (lotação inexistente)             | **barrada** pelo trigger                               |
| segunda lotação **principal** para o mesmo colaborador | **barrada** pelo índice único parcial                  |
| segunda lotação **não principal**                      | aceita — estado final: 2 lotações, 1 principal         |

Isso é verificação em banco descartável, **não** em produção: o banco canônico continua sem a
tabela (`42P01`).
