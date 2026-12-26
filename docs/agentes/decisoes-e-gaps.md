## QA-310 — Calcular a folha exige segundo fator, com elevação na tela

- **Causa:** `calcular-folha` não exigia AAL2 enquanto `fechar-folha` e `reabrir-folha` exigiam. Calcular decide
  o valor de todos os holerites; fechar só confirma. Uma sessão `aal1` roubada recalculava a folha inteira.
- **Medição feita antes da mudança** (`canonical-sql-diag.yml`, produção): **9** usuários com papel `rh`/`admin`,
  **1** com fator TOTP verificado. Endurecer a edge sem caminho de elevação bloquearia **8 pessoas**, por isso a
  ordem foi elevação no front primeiro, depois a checagem na edge.
- **Front:** `src/hooks/useStepUpMfa.ts` (novo) isola `listFactors` + `challengeAndVerify`. Em
  `src/pages/FolhaPagamentoPage.tsx`, quando o cálculo volta com `code: 'AAL2_REQUIRED'` (o
  `EdgeFunctionInvokeError` já carregava o código desde a etapa 304), abre um `Dialog` com o campo TOTP e, ao
  concluir, **refaz o cálculo**. Sem fator inscrito, orienta a ativar o autenticador em vez de mostrar erro
  genérico.
- **Edge:** `requireAal2(req)` em `supabase/functions/calcular-folha/index.ts:85-86`, logo após `getUser()` e
  **antes** do rate limit, do `requireRh` e do `beginIdempotency` — mesma posição relativa de `fechar-folha`,
  para não gastar chave de idempotência em requisição recusada.
- **E2E:** nenhuma spec em `e2e/` chama `calcular-folha` nem o botão "Calcular no servidor" (grep zero), então o
  bypass `VITE_E2E_BYPASS_MFA` não quebra suíte.
- **Testes:** `src/hooks/__tests__/useStepUpMfa.test.ts` **6/6** (sem fator, fator não verificado, abre desafio,
  confirma e refaz a ação, TOTP recusado limpa o código, falha na consulta devolve `indisponivel`).
  `deno check` OK; `deno test` da edge **7 passed / 3 ignored** (os ignored são de integração, exigem edge local).
  `eslint` 0 erros; `tsc` sem erro novo.
- **As outras oito funções da mesma lista continuam sem AAL2** (`calcular-rescisao`, `pagar-desligamento`,
  `distribuir-holerites`, `gerar-guias`, `importacao`, `adiantamento-salarial`, `emprestimo-consignado`,
  `calcular-13-salario`) — endurecer as nove de uma vez tornaria qualquer regressão indiagnosticável.
- **Aprovação do dono (regra 8):** passa a exigir segundo fator para operar a folha. Publicação da edge
  `calcular-folha` fica pendente do merge.

## QA-317 — IP da ciencia de medida disciplinar vem do gateway

- **Causa:** `medida_registrar_ciencia_publica` aceitava `p_ip` como argumento e gravava esse valor em
  `medidas_ciencia_tokens.ip_address` e no hash da assinatura. Quem assina/recusa escolhia o proprio IP —
  evidencia sem valor probatorio.
- **Correcao:** a funcao passa a derivar o IP do cabecalho `x-forwarded-for` do gateway, pegando o valor mais
  a direita (o unico anexado pelo nosso proxy). `p_ip` so e honrado quando quem executa e `service_role`
  (funcoes de servidor). Com `anon`/`authenticated` e sem cabecalho, grava `NULL`.
- **Compatibilidade:** assinaturas antigas continuam validas — o hash ja foi gravado e **nao** e recalculavel
  (inclui `now()`). Nenhuma linha existente e alterada pela migration.
- **Verificacao (Postgres 15 descartavel, com o corpo real aplicado):**

  | Cenario                      | `p_ip` enviado | `x-forwarded-for`         | Gravado      |
  | ---------------------------- | -------------- | ------------------------- | ------------ |
  | `anon`, sem cabecalho        | `1.2.3.4`      | ausente                   | `NULL`       |
  | `authenticated`, com gateway | `9.9.9.9`      | `203.0.113.9, 70.41.3.18` | `70.41.3.18` |

  Sidecar `.verify.sql` reprova a funcao se ela voltar a usar `p_ip` fora do `service_role`, se perder
  `x-forwarded-for` ou se `anon` perder `EXECUTE`. Passou.

- **Pendente de aplicacao (regra 8):** a migration `20261205091000_medida_ciencia_ip_do_gateway.sql` entra no
  lote final de `canonical-migrations.yml` e so vai a producao com aprovacao do dono.

# Decisões técnicas e gaps conhecidos

Ler quando for propor mudança de stack, dependência, build ou bridge — e antes de "consertar" algo que pode ser
decisão tomada. Resumo na seção 8 do `AGENTS.md`; aqui está o detalhe.

> Extraído do antigo `CLAUDE.md` (estado em 19/10/2026) em 07/11/2026. O histórico de sessões (1–22) foi
> descartado; o que ele dizia sobre o estado atual está no `git log` e nos PRs #244–#271.

## Decisões

### W03 — npm como gerenciador único (15/10/2026)

Bun foi removido. `package-lock.json` é o único lockfile e **todo** install (CI, E2E, deploy, Docker) usa
`npm ci`. Motivo: dois lockfiles divergiam continuamente; `package-lock.json` estava sem `@lhci/cli` e ~260
dependências transitivas que só existiam no `bun.lock`. Guardas: `scripts/tests/lockfile-single.test.sh`
(job `security-config`) reprova `bun.lock`/`yarn.lock`/`pnpm-lock.yaml`, `packageManager` ≠ npm e qualquer
uso de Bun em workflow; `npm ci` reprova drift package.json ↔ lock. **Não reintroduzir Bun.** Imagens Docker
seguem `engines.node` (22); Dependabot ignora majors de `node`.

### TypeScript pinado em 6.0.3 (23/07/2026)

TS 7 quebrava o `typescript-eslint` (peer `>=4.8.4 <6.1.0`) → `lint:ci` abortava. **Não re-bumpar
`typescript` para ≥ 6.1.0** até o typescript-eslint suportar (`dependabot.yml` já ignora). O `tsgo`
(typecheck) vem do pacote separado `@typescript/native-preview`, não afetado.

### TypeScript strict — estado real (28/07/2026)

`strict: true` e `noImplicitAny: true` no **`tsconfig.json` raiz**, exatamente o config que o CI roda
(`tsc --noEmit`); `tsconfig.app.json` órfão foi removido. Os 17 erros do strict completo foram corrigidos na
fonte — sem `any`, sem `@ts-ignore`. `typecheck:tests` roda limpo. Regra: verificar sempre o config que o CI
de fato roda antes de declarar verde.

### Bridge `external-db-bridge`

Gateway hardening com JWT, CSRF fail-closed, rate limiting, tenant isolation, denylist de tabelas, allowlist de
RPCs, regex de SQL injection, validação de ORDER BY e telemetria com batch. Detalhe em
`docs/agentes/arquitetura.md`.

### Build

`build.minify` na forma de objeto do Vite 8/OXC (`{ type: 'oxc', compress: { dropConsole: [...] } }`); os
`console.*` remanescentes no bundle são 100% de vendor chunks. Bucket de storage `ferias-avisos` criado na
migração `20260723113000` (as policies existiam sem o bucket → upload do PDF falhava).

## Gaps conhecidos (19/10/2026)

Críticos: nenhum bloqueante.

| Gap                                                                                               | Impacto                                                               | Situação                                                                              |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `noUnusedLocals:true` pode alertar                                                                | Warnings no build                                                     | Aceitar ou limpar                                                                     |
| CodeQL unused-local (99 restantes)                                                                | Ruído no painel GHAS                                                  | Fechar em batch (W82 contínuo)                                                        |
| `extract-zip ≤2.0.1`, `sprintf-js ≤1.1.3`, `uuid@8.3.2` em `@lhci/cli`, `basic-ftp`               | DevDeps transitivas sem fix upstream (CI read-only)                   | Aguardar upstream; override de `uuid` para 14 é inválido (`@lhci/cli` exige `^8.3.1`) |
| `workflows-report.yml` + `GITHUB_TOKEN`                                                           | PRs do bot não disparam `pull_request`                                | Limitação do GitHub; workaround = GitHub App ou PAT (ação do dono)                    |
| `admissao_registrar_documento` fora da `RPC_ALLOWLIST`                                            | Tem GRANT para anon/authenticated, acessível via PostgREST sem bridge | Baixo risco (token interno como arg); avaliar entrar na allowlist                     |
| Policies `role: public` em `empresas`, `user_empresas`, `auditoria_logs`, `configuracoes_esocial` | Possível acesso sem `auth.uid()`                                      | Auditar corpo USING(); adicionar guard se ausente                                     |
| Docker images com tags mutáveis (`node:22-alpine`, `nginx:alpine`)                                | Supply chain                                                          | Adicionar digest SHA                                                                  |

Já resolvidos (mantidos só para não reabrir): rate limiting fail-open do bridge (503 sem SERVICE_KEY);
`ALTER DEFAULT PRIVILEGES` sem `FOR ROLE` (migration `20261021010000`); migrações `20261015170000` e
`20261018170000` ausentes do ledger (reconciliadas por `20261021000000`); CSRF code smell no bridge;
`SUPABASE_DB_URL` no environment Production; `--no-lock` no `deno test` do ci.yml (W36: `--frozen` + cache deno,
PR #251).

## Pendências herdadas do histórico (sessões 9–22, out/2026)

Itens que dependiam do dono e estavam só no histórico de sessões do antigo `CLAUDE.md`. Estado em 19/10/2026;
confirme no repo/GitHub antes de agir.

- **W50 — auto-merge**: CODEOWNERS sem regra `*` (W19) desbloqueou habilitar auto-merge no repo; "aguardando
  decisão do dono" (sessão 9).
- **Bloqueados, precisam do dono** (sessão 12): W16 (`ruleset-sync.yml` em modo diff explícito +
  `environment: production`); W78 (`canonical-sql-diag`: `statement_timeout` + `SET LOCAL ROLE`, W23 pendente);
  W66/W72/W80/W92 (canônicos + dependência do E2E + relatório semanal).
- **Dados mock no canônico** (W58/W59/W60, sessão 9): seed de empresa + colaboradores + folha aplicado ao vivo na
  empresa sintética do canônico (CNPJ `00000000000191`), com aval do dono para validação de design; limpeza via
  `e2e/cleanup/seed-cleanup.spec.ts`. Não tratar como dado real.
- **Secrets obsoletos** (W29, PR #247): os identificadores públicos `VITE_SUPABASE_*` (URL + chave anon, 12
  ocorrências) migraram de `secrets` para `vars`; o dono deve apagar os secrets de repositório antigos.

## Pendências recomendadas (19/10/2026)

- Curto prazo: revisar `infra/runbooks/BRIDGE_PERFORMANCE.md`; query timeout no bridge (AbortController);
  keyset pagination para tabelas >100K; CSP headers no nginx.
- Médio prazo: revisar `any` restantes (`grep -rn ": any" src/`); testes unitários do bridge; cache para
  tabelas estáticas; read replicas para queries analíticas.

## Aberto com o dono — teto da margem consignável (19/11/2026)

Três tetos diferentes convivem no sistema e nenhum deles cita a fonte legal escolhida:

| Onde                                                                           | Teto | Base                         |
| ------------------------------------------------------------------------------ | ---- | ---------------------------- |
| `src/components/descontos/NewLoanDialog.tsx` (`MARGEM_CONSIGNAVEL_TELA`)       | 30%  | `colaboradores.salario_base` |
| `supabase/migrations/20261118235000_consignado_margem_consignavel_trigger.sql` | 35%  | `colaboradores.salario_base` |
| `src/calculators/rescisao.ts:157` e `beneficios`                               | 35%  | salário **líquido**          |

Hoje não há perda de função: a tela é a mais restritiva, então ela nunca libera o que o trigger recusa — o
trigger é só o backstop de quem escreve direto na tabela, sem passar pela tela. O teste
`NewLoanDialog.test.tsx` trava esse par (teto da tela <= teto do banco) e confere que o espelho do teto do
banco acompanha o arquivo da migration.

**Decisão do dono:** qual é o teto oficial do consignado e sobre qual base. A Lei 10.820 (com a redação da
14.431/2022) trabalha com 35% no total, sendo a faixa de empréstimo menor que o total e o restante reservado
ao cartão consignado — por isso 30% e 35% aparecem juntos na literatura. Escolhido o número e a base, a
correção é de uma linha em cada um dos três pontos acima, mais o `.verify.sql` do trigger.

## Aberto com o dono — E2E autenticado vermelho na main desde 18/11/2026

Issue #667 acumula 48 comentários automáticos do CI sem nenhum diagnóstico. O run 44436569279 fecha em
**76 passaram, 11 falharam**, e as 11 têm uma causa só: a empresa da sessão E2E não tem os dados que os
specs leem.

| Medição em 19/11/2026 (MCP do Supabase)             | Resultado                                                                                                                              |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `empresas`                                          | 2: `66104399…` TIME PROMO BRINDES (CNPJ `00000000000100`) e `61e7d382…` "E2E SEED LTDA — NAO USAR EM PRODUCAO" (CNPJ `00000000000191`) |
| `user_empresas` com `is_default` na empresa de seed | só `ed8ba796…` e `7d2cba38…`, criados em 15/10/2026 16:15 junto com a empresa — as contas do E2E                                       |
| `feedbacks_360`                                     | 6 linhas, **todas** em `66104399…`                                                                                                     |
| `ciclos_avaliacao`                                  | 5 linhas, **todas** em `66104399…`                                                                                                     |
| `candidatos`                                        | 5 linhas, **todos** em `66104399…`                                                                                                     |

A empresa de seed tem **zero** ciclo, **zero** feedback 360 e **zero** candidato. Daí as duas cadeias de
falha:

- `/avaliacao` → a aba Feedbacks não renderiza card nenhum, então
  `expect(getByText('Avaliado por').first()).toBeVisible()` estoura em 15 s no helper compartilhado
  (`e2e/authenticated/feedbacks-padronizacao.spec.ts:38` e `feedbacks-historico.spec.ts:20`) — 9 falhas
  (`feedbacks-padronizacao` ×4, `feedbacks-historico` ×1, `layout-protegido-desempenho` ×4).
- `/recrutamento` → `[data-candidato-card]` nunca aparece (`recrutamento-pipeline.spec.ts:28`) — 2 falhas
  (`recrutamento-pipeline`, `recrutamento-pipeline-animacao`).

**Não é funcionalidade perdida nem regressão de código.** A coluna existe
(`src/components/avaliacao/CartaoFeedbackCanonico.tsx:333`, com a largura de 216 px que o spec de layout
cobra) e o teste unitário dela passa (`FeedbackPadronizacao.test.tsx`). O seed de W58/W59/W60 criou empresa,
colaboradores e folha, mas nunca criou ciclo, feedback 360 nem candidato — e os specs que leem esses três
ficaram na suíte.

**Decisão do dono**, porque as duas saídas têm custo diferente:

1. **Completar o seed** da empresa sintética com um ciclo, os feedbacks 360 nos estados que os specs cobram
   (normal, fila do gestor, cancelado com justificativa) e 5 candidatos nas 5 etapas. Barato, mas grava dado
   no banco canônico de produção — ainda que na empresa marcada "NAO USAR EM PRODUCAO".
2. **Tornar os specs autossuficientes**, criando e derrubando o próprio dado em `beforeAll`/`afterAll`. É o
   certo a longo prazo e acaba com a dependência de dado posto à mão, mas é reescrita dos 5 arquivos e grava
   em produção a cada run do CI de qualquer jeito.

Não dá para verificar nenhuma das duas neste container: a suíte autenticada precisa dos segredos
`E2E_USER_*` e do Supabase real. Enquanto isso o `Playwright E2E` segue vermelho na `main` e **não é check
obrigatório** — o merge não trava, mas nenhum teste de ponta a ponta protege o sistema.

### QA-043 — Biometria do ponto: foto para conferencia humana (03/12/2026)

**Decisao tomada e aplicada:** a validacao biometrica do ponto **deixou de ser automatica**. O sistema
grava a foto e marca a batida como _pendente de conferencia humana do RH_. Nao existe mais
aprovacao/reprovacao de identidade por software.

**Por que:** a rotina `validar-biometria` mandava ao endpoint de chat (`api.deepseek.com`) **uma unica
imagem** — a foto capturada. A foto de referencia ia apenas como texto, uma URL que o modelo nao busca.
Logo o `match`/`confidence` era palpite do modelo, nao comparacao de rostos, e estava sendo exibido ao
colaborador como "Identidade Confirmada!" e gravado como `biometria_status='valido'` em `batidas_ponto`,
que e prova trabalhista.

**O que mudou:** a rota nao chama mais nenhum provedor de IA e nao devolve campo que o front possa ler como
autorizacao (`valid`/`confidence` sairam da resposta; restou `requerConferenciaHumana: true`). O nome do
colaborador tambem deixou de ser lido. O ponto **nunca** foi bloqueado por biometria antes nem depois desta
mudanca, entao nao existe batida que passou a ser aceita ou barrada — so o rotulo e o texto mudaram.

**Efeito colateral bom:** nenhuma foto de rosto sai mais para o provedor de IA (LGPD art. 5, II). Restam as
duas rotinas de OCR, tratadas na etapa 044.

**Alternativas descartadas:** (a) _desligar_ a foto — perde a conferencia humana que hoje existe e nao ha
ganho; (b) _contratar_ api de verificacao facial real — custo novo e contrato, precisa de orcamento do dono.
Se o dono quiser (b) no futuro, e feature propria: troca o corpo de `validar-biometria` e volta a existir
veredito automatico, agora legitimo.

### QA-052 — O que cada papel vê de CPF, PIS e salário: decidido no servidor (03/12/2026)

- **o que estava errado:** qualquer usuário autenticado da empresa lia `cpf`, `pis_pasep` e `salario_base` de **todos os colegas**. A policy `colaboradores_tenant_read` libera o tenant inteiro, e o mascaramento do front (`usePiiMask`) só formata o que o servidor já entregou — quem abria o DevTools via o número inteiro. Não era falha de tela, era falha de acesso.
- **decisão tomada (a mesma régua em todos os lugares):**
  - **RH (`pode_gerir_rh` da empresa) e administrador:** CPF, PIS e salário completos. É operação real de folha, rescisão, relatórios e passivo.
  - **O próprio colaborador:** vê os seus dados completos (direito de acesso da LGPD).
  - **Qualquer outro usuário da empresa:** CPF `***.***.**-<4 últimos>`, PIS `******<4 últimos>`, salário vazio. Nome, cargo, departamento, admissão e situação continuam visíveis — é o mínimo para organograma, ponto e diretório.
  - **Rotinas de serviço (sem sessão de usuário):** valor real, como antes.
- **onde a régua mora:** no banco, não no navegador. A view `v_colaboradores_pii_projetada` faz a projeção e a RPC `rpc_colaboradores_rh` entrega o valor real só para RH, recusando o resto com `SEM_ACESSO_AO_RH`.
- **efeito colateral aceito:** busca de colaborador por CPF passou a exigir papel de RH. Quem não é RH busca por nome. É coerente — quem não pode ver o CPF não deve conseguir descobrir "de quem é este CPF" pela busca.
- **o que NÃO mudou:** o cadastro continua guardando o CPF em claro (decisão (ii) da QA-050). Esta etapa fecha o vazamento sem trocar a forma de armazenamento; são problemas diferentes.
- **próximo passo relacionado:** a etapa 053 restringe a rota e a leitura da tabela-base, porque hoje a tabela ainda é legível por quem sabe consultá-la diretamente.

### QA-053 — Quem enxerga o cadastro de pessoal: só quem cuida de pessoas (03/12/2026)

- **o que estava errado:** a etapa 052 mascarou CPF/PIS/salário, mas nome, cargo, departamento e admissão de **todos os colegas** continuavam legíveis por **qualquer** usuário autenticado da empresa — medido: 4 de 4 colaboradores. A causa é aritmética de policies: `colaboradores` tinha 13, e a leitura se soma por **OR**. Bastava **uma** policy frouxa para anular as cinco que exigiam papel, e havia uma policy em papel `{public}` (`colab_select`) que não pedia papel nenhum.
- **decisão tomada:** o cadastro é dado de departamento pessoal.
  - **RH, gestor de pessoas e administrador:** leem o cadastro das empresas que administram.
  - **O próprio colaborador:** lê o próprio cadastro (continua pela RLS de titularidade).
  - **Qualquer outro usuário da empresa:** não lê a tabela. Para diretório/organograma continua havendo a view da 052, que devolve os campos não sensíveis com a régua de lá.
  - **Escrita:** intacta — `colaboradores_rh_manage` (`ALL`) e as policies de tenant continuam valendo para quem tem papel.
- **onde a régua mora:** no banco. `colaboradores_time_read` chama `pode_gerir_rh(empresa_id) OR pode_gerir_pessoas(empresa_id)` — funções que **escopam o papel pela empresa** (`user_empresas` + `has_role`), então não há vazamento entre tenants.
- **efeito colateral aceito:** a matriz de permissões fecha `colaboradores.read` para o papel `user`. Quem cai na rota de colaboradores sem papel vê a tela de "sem acesso" em vez de uma lista vazia — mensagem correta em vez de silêncio confuso.
- **cuidado que fica registrado:** policy de leitura em `public` nessa tabela é o que reabre tudo. O `.verify.sql` reprova se isso voltar a acontecer, e é por isso que ele existe.
- **fora do escopo:** a **escrita** ainda tem 5 achados de gate (policies `colab_insert/update/delete` em `public`, `colaboradores_tenant_update` sem papel). Não foi tocado aqui para não quebrar tela que grava; é etapa própria.

### QA-050 — Criptografia de CPF: decisão pendente com o dono (03/12/2026)

- **o que estava errado:** a migration `20260726100000_p1_025_encryption_pgcrypto.sql` descrevia `encrypt_pii`/`decrypt_pii`/`hash_pii` e as colunas `colaboradores.cpf_encrypted`, `rg_encrypted` e `salario_encrypted`, com comentarios afirmando que o CPF era "acessivel apenas via decrypt_pii()". **Nada disso existe no banco**: o dump real nao tem nenhuma dessas funcoes nem colunas. O front havia removido as chamadas (o que era a decisao certa — uma RPC de decriptacao aberta a `authenticated` deixaria qualquer sessao do navegador reverter PII de terceiros), mas a migration continuava afirmando o contrario.
- **o que ja foi feito (nao dependia de decisao):** o arquivo passou a `20260726100000_p1_025_encryption_pgcrypto.NAO_APLICADA.sql` — fora da glob de migrations, conteudo integralmente preservado (zero perda) — com cabecalho explicando o estado real, e os quatro `COMMENT ON COLUMN` enganosos foram substituidos por um aviso. O sistema parou de afirmar uma criptografia que nao existe.
- **a decisao que continua aberta — duas respostas defensaveis:**
  - **(i) Criptografar `colaboradores.cpf` de verdade.** Custo alto e em cadeia: criar `cpf_encrypted`, migrar os dados, trocar **toda** leitura de CPF (front, Edge Functions, policies, relatorios) por `decrypt_pii` no servidor, e aceitar perda de busca por CPF em SQL direto (a busca passaria a ser so por `cpf_hash`, que ja existe). **Nao cabe numa etapa** — seria um plano proprio com backfill e troca de leitores um a um.
  - **(ii) Manter o CPF em claro, com acesso controlado por RLS e mascaramento no servidor** — que e o desenho atual e ja melhora na etapa 052. Custo baixo, ganho igual de protecao contra acesso indevido, sem o risco de quebra em massa.
- **recomendacao tecnica:** (ii). O `cpf_hash`+`cpf_last4` ja entregam busca e exibicao sem expor o numero; a criptografia de coluna so compensa contra vazamento do arquivo do banco, e nesse cenario a chave tende a vazar junto se morar no mesmo servidor. Se o dono quiser (i), a implementacao nasce como plano separado.
- **nao tocado:** `cpf_hash` e `cpf_last4` (existem e sao usados), `encrypt_dados_bancarios` (funciona e esta aplicada — criptografa dados bancarios, nao CPF).

### QA-047 — Session Replay do Sentry: tratamento de PII por fornecedor externo (03/12/2026)

- **contexto:** `src/main.tsx` ligava `Sentry.replayIntegration()` **sem argumento** — a mascara ficava por conta do padrao do SDK (`@sentry/react` 11.13.0). As telas do produto exibem CPF, salario e dados bancarios, e a gravacao de sessao e um tratamento de dado pessoal por operador externo. Taxas vigentes: `replaysSessionSampleRate: 0.1` (10% das sessoes) e `replaysOnErrorSampleRate: 1.0` (100% das sessoes com erro).
- **decisao tomada:** mascara **explicita e total** — `maskAllText: true`, `maskAllInputs: true`, `blockAllMedia: true`. Explicito e verificavel em code review; herdado do SDK nao e. Custo aceito: o replay fica praticamente ilegivel para suporte (so o esqueleto da tela e o fluxo entre paginas).
- **alternativa descartada (fica a criterio do dono):** mascara por seletor apenas nas telas de folha e cadastro, mantendo o resto legivel. Ganha em suporte, perde em garantia — depende de toda tela nova lembrar de marcar os campos. Trocar e mudar `replayIntegration` em `src/main.tsx`, sem tocar em mais nada.
- **registrado aqui porque:** o Session Replay trata dado pessoal; a base legal e a retencao no Sentry seguem a mesma discussao da **QA-044** (fornecedor externo). Nao ha decisao nova a tomar, so registrada.

### QA-044 — Base legal do envio de documento ao provedor de IA: aberto com o dono (03/12/2026)

**Parte de engenharia: feita.** As rotinas de OCR (`_shared/ocr.ts`, usado por `process-document-ocr` e
`admissao-publica`, e `OCR/index.ts`) gravam uma linha de `audit_log` com `tabela='envio_ia'`,
`acao='ENVIO_IA'` **antes** de chamar o provedor. A linha guarda finalidade, tipo de documento declarado,
provedor (host + modelo) e quem pediu — **nunca** o conteudo: sem nome, CPF, base64 ou URL assinada.
Depois da QA-043 nenhuma foto de rosto sai mais para a IA; restam os documentos de identificacao do
fluxo de admissao.

**Parte documental: precisa do dono.** Sao tres respostas que nao existem no repositorio:

1. **Existe DPA/contrato com o provedor** (`api.deepseek.com`)? De onde saiu a conta que hoje paga a API?
2. **Qual a base legal** do envio de RG/CNH/CPF/comprovante para conferencia automatica — consentimento do
   candidato, obrigacao legal (admissao) ou legitimo interesse? A resposta precisa aparecer no formulario de
   admissao publica (hoje nao ha aviso de que o documento vai para terceiro).
3. **Retencao:** o provedor treina com esses documentos? Ha prazo definido de guarda do lado dele?

Sem (1)–(3) o RIPD nao fecha e a exposicao continua em fiscalizacao, mesmo com a trilha funcionando. A
alternativa tecnica (processar OCR dentro do proprio projeto, sem terceiro) e mudanca de arquitetura e custo
— so com decisao do dono.

### QA-030 — Papel por empresa: decisão pendente do dono (03/12/2026)

`public.user_roles` é `(user_id, role)` — não tem dimensão de empresa, e `is_admin()` olha só essa tabela
(`supabase/migrations/20261013150000_onda4a_security_lockdown.sql:31-45`). Consequência prática: conceder `admin`
a alguém de um cliente dá à pessoa a trilha de auditoria e a telemetria de **todos** os clientes:
`Admins can view unified audit log` (`supabase/migrations/20260712222818:26`, com `GRANT SELECT` a `authenticated`
em `:20`), `audit_log_unified_archive` (`20260712232544:15`), `logs_sistema` (`20260803000000:55`) e
`query_telemetry` (`20260729151602:84`). As quatro tabelas têm `empresa_id` e nenhuma policy usa a coluna.
Em `query_telemetry` o risco é menor: `20260912209000:24` revoga `PUBLIC, anon, authenticated`.

**A pergunta é de negócio, não de engenharia: admin deve ser admin da plataforma (vê todos os clientes) ou admin
de uma empresa?** A resposta muda quem vê o histórico de ação de cada cliente, então é contrato, não refactor.

- **Se "por empresa":** `user_roles` ganha `empresa_id uuid NULL` (NULL = papel de plataforma), nasce
  `has_role(uuid, app_role, uuid)` e as quatro policies passam a casar o papel com
  `empresa_id IN (SELECT get_user_empresas(auth.uid()))`. Isso quebra o `UNIQUE (user_id, role)` de
  `20251220135248:7-14` e toca `has_role`, `is_admin`, `pode_gerir_rh` e as ~600 policies vivas — é a mudança de
  maior alcance da Onda 1 e precisa de plano próprio, não de uma PR.
- **Se "de plataforma":** nenhum DDL. A ação é documental (registrar aqui) e revogar o `GRANT SELECT` de
  `authenticated` em `audit_log_unified`, deixando o acesso só por RPC.

Nenhum DDL foi escrito enquanto a decisão não existir.

### QA-180 — Dois módulos de tradução: fica o hook, sai a pasta `src/i18n` (03/12/2026)

O repositório tinha dois módulos de i18n. Fica `src/hooks/useTranslation.ts` (carrega
`src/locales/{locale}.json`, 214 chaves, consumido por `src/components/i18n/LanguageSelector.tsx`,
que está no cabeçalho). Sai `src/i18n/` (`index.ts` + `useTranslation.ts`, 552 linhas): não tinha
nenhum importador de produção — o grep por `from '@/i18n'`, `from '../i18n'` e `src/i18n` em
`src/`, `e2e/` e `scripts/` voltava vazio.

**Anotado, não copiado:** o módulo removido tinha 95 chaves e o vivo tem 214; 56 nomes existiam só
no morto. Parte delas é genérica de UI (`save`, `cancel`, `delete`, `edit`, `search`, `filter`,
`noData`, `loading`, `previous`, `next`) e parte é de domínio do DP que hoje não está traduzida em
lugar nenhum (`fecharFolha`, `recalcular`, `feriasVencendo`, `asoVencido`, `admissao`, `demissao`,
`contratoExperiencia`, e os eventos eSocial `s1000`, `s1010`, `s1020`, `s1202`, `s1207`, `s1250`,
`s1260`, `s1270`, `s1280`, `s1300`). Copiar essas chaves é decisão de produto (quais telas serão
traduzidas e para quais idiomas), não limpeza de código — por isso não foram migradas na QA 180.
O conteúdo integral está no histórico do git, em `src/i18n/index.ts` antes deste commit.

### QA-181 — Dois sistemas de layout: fica o adotado; primitivos de `ui/` ficam (03/12/2026)

`src/components/layout/` tinha 13 primitivos genéricos (`Section`, `Column`, `Row`,
`PageContainer`, `Grid`, `Container`, `NavItem`, `SidebarFooter`, `Breadcrumb`, `Flex`, `Stack`,
`SectionHeader`, `Footer` — 876 linhas) importados **só pelos próprios testes**. Nenhum estava no
barril `src/components/layout/index.ts`, que exporta apenas o que a aplicação usa (`Sidebar`,
`Header`, `MainLayout`, `PageLayout`, `EmpresaSwitcher`). Foram removidos. O layout efetivo das
telas é `PageLayout`, `EntityPageContainer` e `EntityGridPageContainer` — manter um segundo sistema
de layout paralelo só convida o próximo agente a escrever tela nele. Homônimos que **ficaram** por
estarem vivos: `Breadcrumbs.tsx` (plural, `Header.tsx:8` e `PageLayout.tsx:8`), `PageHeader.tsx`
(`AdminEpisFichasPage.tsx:3`) e `BackButton.tsx`.

**Decisão sobre `src/components/ui/` (registrada para não ser reaberta):** os primitivos sem
consumidor direto (`sidebar.tsx`, `form.tsx`, `data-table.tsx`, `masked-input.tsx`,
`flow-hover-button.tsx`, `page-header.tsx`) **ficam**. São primitivos de biblioteca (shadcn), sem
regra de negócio dentro, e voltam a aparecer a cada `shadcn add`; removê-los gera churn recorrente
sem benefício para o usuário. A regra de limpeza por órfão se aplica a código de produto
(`components/layout/`, `src/i18n/`), não a primitivos vendorizados.

### QA-183 — `warmup` sai do ar; aquecimento medido, não função solta (03/12/2026)

`supabase/functions/warmup/index.ts` era um endpoint publicado, com autenticação e rate limit,
**sem nenhum chamador**: o grep de `warmup` em `src/`, `supabase/`, `.github/`, `e2e/` e `scripts/`
(excluindo `.md`) só encontrava o próprio arquivo, `scripts/healthcheck.sh` não a cita (chama
`healthcheck`, `metrics` e `external-db-bridge`) e não há `net.http_post`/cron que a acione. O
diretório foi removido; `supabase/config.toml` não tinha entrada.

**Decisão:** remover, não ligar. Aquecimento de instância só faz sentido com um cron chamando a
função a cada poucos minutos; criar esse cron agora seria custo recorrente de execução para resolver
uma latência que ninguém reportou. Se a latência de primeira chamada virar problema real, o caminho
é um agendamento medido com baseline, não ressuscitar esta função.

**Pendência do dono (regra 8):** remover do repositório não apaga a função publicada. É preciso
rodar, no projeto Supabase:

```bash
supabase functions delete warmup
```

Reversão: revert do commit traz o código de volta e o `canonical-edge-functions.yml` republica.
Diferente de `cnab-remessa`/`pix-lote` (etapa 184), que têm regra de negócio dentro e por isso não
seguem a mesma lógica.

### QA-184 — `cnab-remessa` e `pix-lote`: zero chamador no código, zero uso real no banco (03/12/2026)

**Levantamento feito em 03/12/2026**, contra o projeto canônico `frjbfeamybqsejlvmqbl` (Management API,
somente leitura), não contra a suposição do plano:

1. **Chamador no repositório — nenhum.** `git grep "cnab-remessa\|pix-lote"` em `src/`, `supabase/`,
   `.github/`, `e2e/` e `scripts/`, excluindo `.md`, só encontra: o próprio código das duas funções,
   `scripts/audit-edge-authz.mjs` (lista de auditoria), `scripts/inventario/validar-funcionalidades.mjs`
   (catálogo), `scripts/tests/audit-edge-authz.test.mjs` (fixture), `src/mocks/gestaoMock/dados.ts`
   (mock) e `supabase/functions/fechar-folha/compensacao.test.ts` (teste de contrato). Nenhum
   `functions.invoke`, nenhuma URL `/functions/v1/...`, nenhum `net.http_post`.
2. **Agendamento no banco — nenhum.** `SELECT jobname, schedule, command FROM cron.job` devolve **42
   jobs** ativos; nenhum cita `cnab` ou `pix`. Evidência: a listagem completa foi conferida job a job.
3. **Uso real das tabelas — só resíduo de seed.** Em 03/12/2026:
   `cnab_remessas` = 3 linhas, `pix_lotes` = 2 linhas, `cnab_itens` = **0**, `pix_itens` = **0**,
   `cnab_configuracoes` = 1. As 5 linhas de remessa/lote têm `created_at` **idêntico ao microssegundo**
   (`2026-07-27 14:17:43.268514+00`), banco `001`, `total_pagamentos` = 12 e valores redondos
   (57220/56070/59910) — assinatura de script de seed, não de geração pelo fluxo da tela. Nenhuma
   movimentação em ~4 meses.
4. **Logs de 30 dias — não foi possível ler.** O endpoint `analytics/endpoints/logs.all` devolveu
   **HTTP 410** até para `select 1`, ou seja, fora do ar para este projeto; portanto a contagem de
   invocações **não foi verificada** por log. As duas funções estão `ACTIVE` (versão 22) no projeto.
   Isso **não** enfraquece a conclusão: as tabelas de negócio são a fonte de verdade do efeito, e o
   efeito é zero.

**Recomendação em uma linha:** **manter as duas funções** (não remover) e **adotar** — fazer a tela de
pagamento/remessa passar por elas —, porque os controles que justificam a existência delas (dupla
aprovação no `pix-lote`, idempotência e `hash_integridade` no `cnab-remessa`) não existem no caminho
antigo. Remover seria abrir mão do controle; deixar como está é o mesmo que não ter controle.

**Não executado nesta etapa, por decisão de escopo:** nenhuma alteração em
`supabase/functions/pix-lote/`, `supabase/functions/cnab-remessa/` ou no caminho de pagamento atual. A
adoção é o achado **TR-27** de outra onda e é decisão do dono (regra 8: altera fluxo de pagamento).
Pré-requisito levantado: o caminho atual gera remessa sem `hash_integridade` e sem os itens
(`cnab_itens`/`pix_itens` vazios), o que precisa ser conferido antes de ligar a tela às funções.

### QA-185 — `src/calculators/rescisao.ts`: 6 cópias removidas, `calcularPLR` mantida por falta de par vivo (03/12/2026)

Grep por função fora de `src/calculators/` e de `__tests__` retornou **zero** para as 7 do achado.
Par vivo conferido, uma por uma, antes de apagar:

| Função removida                   | Onde a regra roda de verdade                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `calcularMultaFGTS` (40%/20%)     | `src/utils/rescisaoCalc.ts:342-350` (campos `multaFGTS`)                                                 |
| `calcularAvisoPrevioIndenizado`   | `src/utils/rescisaoCalc.ts:269` (`avisoIndenizado`)                                                      |
| `calcularMulta477` (art. 477 §8º) | `src/utils/rescisaoCalc.ts:118` (`multa477`)                                                             |
| `calcularProvisaoFerias`          | edge `calcular-provisoes` → RPC `replace_monthly_provisions` (`index.ts:305`)                            |
| `calcularProvisao13`              | idem                                                                                                     |
| `calcularMargemConsignado` (35%)  | `MARGEM_CONSIGNAVEL_TELA`/`_BANCO` em `NewLoanDialog.tsx:20,32` + trigger `trg_consignado_valida_margem` |

**`calcularPLR` NÃO foi removida** — e isso é uma divergência consciente do plano. O plano manda
parar se não houver par vivo (a função passa a ser caso de _ligar_, não de apagar), e não há: PLR não é
calculada em nenhuma tela, `src/utils/folhaCalc.ts`, `_shared` das edges ou no banco (`LIMITE_ISENCAO_PLR`
e `FAIXAS_PLR_2026` só existem em `calculators/`). Removê-la apagaria a única implementação da tabela
de IRRF de PLR do sistema. Fica registrada como **lacuna**: PLR está implementada e não está ligada a
nenhum fluxo — decisão de negócio (o produto tem PLR?) pendente com o dono.

**Preservados no mesmo pacote**, por serem par canônico: `tabelas.ts` (`SALARIO_MINIMO_2026`,
`FAIXAS_INSS/IRRF_2026`, `aliquotaEncargosProvisao` — espelho da edge `calcular-provisoes`),
`impostos.ts` (usado por `folhaCalc.ts` e `rescisaoCalc.ts`), `auditHelper.ts`, `calcularRescisao`
(shim que delega ao motor único), `calcularSeguroDesemprego`, `calcularEncargos` e `calcularProRata`.

**Testes:** `provisao-encargos-135.test.ts` removido (só testava as removidas); `scenarios.test.ts` e
`calculatorExtra.test.ts` podados só nos casos das funções que saíram. Prova:
`npx vitest run src/calculators src/utils/__tests__/{rescisaoCalc,folhaCalc}.test.ts` = **604/604**,
`tsc` nos 70 herdados, `eslint src/calculators/` limpo, `npm run build` verde. Nenhum número do caminho
vivo tocado.

### QA-186 — funções de benefícios e jornada que não rodam

**Decisão:** removidas as cópias de regra **sem consumidor** de `src/calculators/beneficios.ts`:
`calcularSalarioFamilia`, `calcularBancoHoras`, `calcularEmprestimoConsignado`. Par vivo de cada uma,
conferido no código: salário-família → `src/services/folha/calculoLoteService.ts:437-440` (por dependente
com `para_salario_familia`) e edge `calcular-folha/index.ts:471-472`; banco de horas →
`src/services/bancoHorasService.ts:33` (`listarDaEmpresa`, saldo por `saldo_atual` + trigger);
consignado → `useMargemConsignavel` com `MARGEM_CONSIGNAVEL_TELA` (`NewLoanDialog.tsx:20`).

**Divergência consciente do plano — 2 funções ficaram:**
`calcularAdicionalNoturno` e `calcularDescontoVT` **têm consumidor**: `src/calculators/folhaCompleta.ts:5,8`
os importa e usa em `:51,67,140`. Remover quebraria `folhaCompleta.test.ts` (17 casos). Ficam.

**Achado novo, fora do escopo desta etapa:** `folhaCompleta.ts` não tem nenhum consumidor além do próprio
teste (`grep folhaCompleta` em `src/` e `e2e/` só casa o arquivo e `__tests__/folhaCompleta.test.ts`). É uma
biblioteca de cálculo de folha paralela ao motor real (`calculoLoteService` + edge `calcular-folha`), com 17
testes verdes. Não removida: decidir se vira o motor único ou sai é mudança de arquitetura (regra "chame o
dono"). Registrada como lacuna.

**Teste preservado:** `salario-familia-132.test.ts` é o contrato da etapa 132 e a regra **continua viva** nos
motores; foi reescrito para comparar o motor da edge com o do lote (a cópia em `calculators/` saiu), sem perder
nenhum dos 4 casos.

**Testes podados:** `beneficios.test.ts` (3 blocos das removidas) e `scenarios.test.ts` (1 `it` de
salário-família + `describe` de banco de horas). Nenhum número do caminho vivo tocado.

**Prova:** `npx vitest run src/calculators src/utils/__tests__/{folhaCalc,calculoFerias}.test.ts` =
**431/432** — a única falha é **herdada** (`calculoFerias.test.ts`, abono 666.66 × 666.67, arquivo não
tocado aqui). `tsc` nos 70 herdados, `eslint src/calculators/` limpo, `npm run build` verde.

### QA-187 — o que realmente está agendado (medido no banco, 04/12/2026)

Medição feita na Management API do projeto `frjbfeamybqsejlvmqbl` (`cron.job`, `cron.job_run_details`,
`pg_proc`, `pg_extension`, `vault.secrets`) — não em migration, porque declaração em migration não prova o
que roda.

**Placar: 42 jobs, 42 ativos, 0 falhas em 24 h.** O plano previa cinco rotinas duplicadas; **só três
sobreviveram** — as outras já haviam sido limpas por migrations posteriores. Nenhum job desagendado por
engano.

**Duplicatas reais — mesma função, dois nomes ativos:**

| Função chamada                     | Fica                          | Sai                                    | Horário                                                           |
| ---------------------------------- | ----------------------------- | -------------------------------------- | ----------------------------------------------------------------- |
| `purge_expired_idempotency_keys()` | `purge-idempotency-daily`     | `purge_expired_idempotency_keys_daily` | 03:00 × 03:15                                                     |
| `cleanup_security_logs()`          | `cleanup-security-logs-daily` | `cleanup-rate-limits-daily`            | **ambos 03:30**                                                   |
| — (rotina separada)                | `cleanup-ciencia-rate-limits` | —                                      | 07:00, chama `cleanup_ciencia_rate_limits()`, **não** é duplicata |

Atenção: o nome `cleanup-rate-limits-daily` **mente** — ele chama `cleanup_security_logs()`, não
`purge_rate_limits()`. A limpeza de rate limit de verdade é `purge-rate-limits-hourly` (`purge_rate_limits(86400)`),
que está fora do achado e não deve ser tocada.

**Os dois agendamentos comentados — nenhum dos dois existe em `cron.job`:**

- `refresh-passivo-23h`: **não reagendar.** A função `refresh_passivo_trabalhista` não existe no banco
  (`pg_proc` não a encontra) e `refresh_dashboard_mvs` não menciona `passivo`. Logo não há nada que esteja
  rodando para "atualizar" a view. E a view `vw_passivo_trabalhista_consolidado` **não é materializada**: é
  uma `view` comum (`relkind = 'v'`) sobre `colaboradores` e `periodos_aquisitivos` — calcula no momento da
  leitura, sempre fresca. Reativar o job não desatualiza nem atualiza nada; hoje ela devolve **0 linhas**
  (sem período aquisitivo vencido na base), então o "número velho" do achado é **descartado**: o risco do
  achado DB-14 não se materializou.
- `training-image-dispatch`: **não reagendar.** `pg_net` está instalada (0.20.4), mas o `vault.secrets` não
  tem nenhum segredo `%training%` nem `%service_role%` (0 linhas). Reagendar faria o job falhar a cada 2
  minutos e encher `cron.job_run_details`. Se a automação de imagem de treinamento for retomada, o caminho é
  configurar o segredo primeiro (ação do dono) e só depois agendar.

**Entrada obrigatória da etapa 188:** a única migration autorizada a desagendar é a remoção de
`purge_expired_idempotency_keys_daily` e `cleanup-rate-limits-daily`, com `schedule` de origem 03:15 e 03:30
respectivamente (para rollback). Nada mais entra.

### QA-188 — migration de desduplicação dos agendamentos (aguarda o dono)

**Decisão:** a migration `20261204100000_cron_desduplicacao.sql` remove **só** os dois nomes que a medição da
187 provou duplicados, mantendo o de menor frequência suficiente:

| Função                             | Mantém                                | Remove                                 | Schedule de origem (rollback) |
| ---------------------------------- | ------------------------------------- | -------------------------------------- | ----------------------------- |
| `purge_expired_idempotency_keys()` | `purge-idempotency-daily` (03:00)     | `purge_expired_idempotency_keys_daily` | `15 3 * * *`                  |
| `cleanup_security_logs()`          | `cleanup-security-logs-daily` (03:30) | `cleanup-rate-limits-daily`            | `30 3 * * *`                  |

Os dois agendamentos comentados (`refresh-passivo-23h`, `training-image-dispatch`) **não** entram: a 187
provou que não há função nem segredo para eles.

**Como foi provado, sem tocar produção:** a migration e o `.verify.sql` rodaram num Postgres local
descartável com um schema `cron` de mentira. Resultado: o `apply` desagendou exatamente os 2 (e nada mais);
o `verify` passou; um **segundo** `apply` (replay) não fez nada e não deu erro; o job fora do escopo
(`purge-rate-limits-hourly`) continuou ativo. Os dois guardas do `verify` foram exercitados de propósito e
**falharam** como deviam: com `cleanup_security_logs` em 2 jobs → `VERIFY_188: ... 2 jobs ativos`; com
`purge-rate-limits-hourly` desativado → `VERIFY_188: purge-rate-limits-hourly sumiu (fora do escopo)`.

**Por que fica aberta ao dono:** é DDL em rotina agendada de produção (regra 8). Roda pelo
`canonical-migrations.yml` (`validate` → `apply` → `verify`), a partir da `main`.

### QA-067 — tabelas declaradas em migration que nao existem no canônico

**NAO ESCREVA CODIGO CONTRA ESTAS TABELAS.** Medido em **04/12/2026** direto no catálogo do banco
(`to_regclass('public.'||t) IS NULL`), não pelo inventário de 21/11.

São **45** tabelas do `scripts/.types-drift-baseline.json` (72 entradas) que não existem em produção — o
plano dizia 46, o número real é 45:

adicionais, atrasos, avaliacoes, beneficios_elegibilidade, beneficios_movimentacoes,
cache_tabelas, cas, colaboradores_historico, comissoes, config_retencao, darfs,
documentos_assinaturas, documentos_versoes, entity_versions, esocial_retornos, eventos_rh,
exames_medicos, feriados_brasileiros, ferias_abono, folha_calculos, folha_competencias,
folha_pagamento, folha_rubricas, folhas, gratificacoes, grrf, homologacoes, lgpd_purge_log,
migration_naming_audit, mv_refresh_log, notificacoes_templates, ponto_banco_horas,
ponto_compensacoes, ponto_escalas, ponto_registros, pontos, recibos_rescisao,
rescisao_homologacoes, rescisao_simulacoes, rubricas, sst_epis, sst_exames, trct,
treinamentos_avaliacoes, treinamentos_certificados

**Impacto medido:** nenhuma delas é alvo de `.from()` em `src/` nem em `supabase/functions/` (`grep` pelas 45,
zero ocorrências). Não há quebra de runtime — o dano é o mapa do repositório mentir para quem lê.

**Por que não se mexe no baseline:** `scripts/.types-drift-baseline.json` é uma **lista plana** e
`scripts/audit-types-drift.mjs:111` faz `new Set(baseline)` sobre ela. Mover entradas para uma chave
`legado_nao_aplicado` quebraria o script — e o próprio plano proíbe mexer nele (só lista o `.json` como
arquivo a tocar). A marcação fica aqui, onde o agente lê antes de codar, e o baseline continua com as 72
entradas que o ratchet espera.

**Por que não se aplica nem se dropa:** aplicar as migrations legadas criaria 45 tabelas mortas em produção;
dropar o que não existe é ruído; e apagar as migrations muda hashes do ledger (proibido no plano).

### QA-147 — estado real do banco medido no catálogo (base das etapas 148-155)

Medido em **04/12/2026** direto em `information_schema` / `pg_constraint` / `pg_class` do projeto
`frjbfeamybqsejlvmqbl`. Os numeros do achado original (lidos de migration) estavam errados em todos os itens.

**1) `empresa_id` nullable — 112 tabelas BASE** (o achado dizia 105; contando views seriam 146). O que importa
nao e a nullable em si, e onde ja existe linha orfa. **10 tabelas tem `empresa_id` NULL de verdade:**

| Tabela              | Linhas com `empresa_id` NULL |
| ------------------- | ---------------------------- |
| `audit_log_unified` | 4012                         |
| `audit_log`         | 728                          |
| `auditoria_logs`    | 590                          |
| `query_telemetry`   | 68                           |
| `logs_sistema`      | 16                           |
| `rubricas_folha`    | **13**                       |
| `afastamentos`      | **2**                        |
| `times`             | **2**                        |
| `departamentos`     | **1**                        |
| `backup_logs`       | 1                            |

As seis primeiras sao log/telemetria — NULL nelas e esperado (evento de sistema, sem tenant). **As quatro em
negrito sao dado de negocio filtrado por `empresa_id` na RLS**: `rubricas_folha` (13), `afastamentos` (2),
`times` (2) e `departamentos` (1) estao **invisiveis para todos os usuarios** hoje, porque predicado com NULL
nao retorna true. Sao 18 linhas. E a entrada prioritaria da etapa 148.

**2) coluna de `status` sem CHECK — 70 colunas** (o achado dizia 132, contando `colaboradores.status`, que e
enum, e tabelas que ja tem CHECK). Das 70, **8 sao views** (`v_contratos_*`, `vw_*`) e nao precisam de CHECK.
Sobram **62 colunas de tabela real** sem restricao de valor — a lista completa esta na evidencia da etapa.
Entrada da 149/150.

**3) 172 colunas `*_id` sem FK** — integridade referencial nao garantida pelo banco. Entrada da 151.

**4) Regras de delete em FK — 600 FKs:**

| Regra     | FKs     |
| --------- | ------- |
| CASCADE   | **303** |
| NO ACTION | 173     |
| SET NULL  | 99      |
| RESTRICT  | 25      |

As maiores fontes de CASCADE sao as piores: **`colaboradores` (76)** e **`empresas` (73)**. Ou seja, apagar um
colaborador ou uma empresa arrasta, em cascata, o historico ligado a ela. E o achado DB-01 confirmado com
numero maior que o descrito. Entrada da 152.

**5) Tabelas de auditoria/desligamento estao bem protegidas** (consulta 5): `auditoria_logs` tem
`trg_auditoria_logs_append_only`, `_no_delete` e `_no_update`; `desligamentos` tem 13 triggers, incluindo
`trg_proibir_delete_desligamento_homologado`, `trg_enforce_desligamento_hash` e
`trg_impedir_alteracao_desligamento_homologado`. Nao ha lacuna ali — o risco e o **caminho de cima**
(colaboradores/empresas em CASCADE), nao a tabela de destino.

**6) Views estao corretas:** 55 views, **zero sem `security_invoker`**, **zero com `SELECT` para `anon`**.
O achado de vazamento por view nao se confirma.

**Nada foi alterado no banco.** E diagnostico: a correcao de cada item mora nas etapas 148-155.

### QA-148 — backfill de `empresa_id`: só o derivavel, o resto e decisao do dono

A etapa 147 reduziu o universo: das 112 tabelas base nullable, só **4** têm linha órfã de negócio, **18
linhas**. A migration `20261204101000_empresa_id_backfill.sql` trata **as 2 que têm derivação inequívoca**
(`afastamentos`, por `colaborador_id` → `colaboradores.empresa_id`) e deixa um log de reversão
(`public.qa148_backfill_log`, RLS on, sem acesso a `anon`/`authenticated`).

**Provado em Postgres descartável:** 2 órfãs → 1 preenchida (a que tinha colaborador com empresa) e 1
preservada (colaborador sem empresa — não foi adivinhada); `verify` ok; replay não duplica o log.

**As 16 linhas que ficam, e por quê — precisa da sua decisão:**

- **`rubricas_folha` (13):** **não** são duplicatas. Elas são as **únicas** rubricas do produto com os códigos
  `1000 Salário Base`, `1001 Horas Extras 50%`, `1002 Horas Extras 100%`, `1003 DSR sobre Horas Extras`,
  `5000 INSS`, `5001 IRRF`, `5005 Faltas e Atrasos` — as 11 rubricas que têm empresa usam **outros** códigos
  (a junção por código retornou 0 duplicatas). Apagar = apagar rubrica do produto; atribuir a uma empresa =
  mudar o catálogo de **todas** as empresas. É decisão de negócio, não de engenharia.
- **`times` (2)** — `'Time Alpha Teste'`, `'Time Beta Teste'` — e **`departamentos` (1)** — `'Teste Devin QA'`:
  são registros de teste, criados numa única carga em 16/05/2026 e 05/10/2026. Remover é **deleção de dado**
  (regra 8) e não foi feito.
- **`audit_log`, `audit_log_unified`, `auditoria_logs`, `query_telemetry`, `logs_sistema`, `backup_logs`:** NULL
  ali é o correto — são eventos de sistema, sem tenant. Não se toca.

**Consequência de não preencher as rubricas:** elas continuam invisíveis na RLS. Se o motor de folha as usa
por código, a folha pode estar ignorando 7 rubricas padrão. Isso precisa de decisão antes da 149 (NOT NULL).

## QA-205 — Erros de ponto no contrato `{ error: { code, message } }`

- **Achado:** `processar-ponto` e `processar-ponto-offline` respondiam `{ error: 'texto', code }`
  (plano), enquanto o contrato do repositório (`_shared/contract.ts:3-12`) é
  `{ error: { code, message, fields? } }`. Quem lê `error.message` recebia vazio: o usuário via
  falha sem explicação.
- **Correção:** 14 respostas trocadas por `createErrorResponse(...)`, **preservando status e code**
  de cada uma (401 UNAUTHORIZED, 403 TENANT_MISMATCH/FORBIDDEN, 404 NOT_FOUND, 405, 413, 422
  VALIDATION_ERROR, 400 BAD_REQUEST, 500). `ErroBancoHoras` e o `Período inválido` mantêm o
  código de negócio; o `failIdempotency` continua sendo chamado antes de responder.
- **Consumidor conferido:** `handleInvoke` (`edgeFunctionsService.ts:62-71`) já aceita as duas
  formas — lê `record.error` string **e** `record.error.message`. Nenhum ajuste necessário no front.
- **Prova:** `deno check` limpo nas duas edges; `src/hooks/__tests__/usePonto*` 27/27.

## QA-204 — Timestamp sem "T" prendia a batida offline em reenvio infinito

- **Achado:** `processar-ponto-offline/index.ts` fazia `reg.timestamp.split('T')[1].split('.')`.
  Com `2026-11-20 08:00` (espaço em vez de `T`), o `[1]` é `undefined` e o `.split` lança
  TypeError; o catch genérico devolvia `{ error: 'Falha ao processar registro' }`, que **não** é
  recusa definitiva (só `PT409` é), então o aparelho reenviava a mesma batida para sempre.
- **Correção:** `_shared/timestamp.ts` → `separarTimestampDataHora` aceita `T` ou espaço, exige
  hora, valida mês/dia/hora/minuto e devolve `erro` explícito em vez de lançar. O item inválido
  passa a contar em `rejected_invalid_hash` com `code: 'INVALID_TIMESTAMP'` — recusa definitiva,
  no mesmo formato das demais recusas.
- **Prova:** `_shared/timestamp.test.ts` 6/6 (ISO com `T`, espaço, só data, texto livre, null,
  número, fora de faixa, zero-padded). `deno check` limpo. `e2e_assinatura.test.ts` é ignorado
  por exigir `E2E_SUPABASE_URL` (herdado).

## QA-141 — Índice único parcial de guia por competência

- **Achado:** `guias_fgts_digital` e `dctfweb_declaracoes` não tinham nenhuma constraint
  de unicidade (só `_pkey` e índices por `empresa_id`); a deduplicação era só `SELECT` antes do
  `INSERT`, que perde a corrida para dois pedidos simultâneos.
- **Migration:** `20261204102000_guias_unique_competencia.sql`
  - `guias_fgts_digital_competencia_tipo_uidx (empresa_id, competencia, tipo) WHERE status IS DISTINCT FROM 'cancelada'`
  - `dctfweb_declaracoes_competencia_uidx (empresa_id, competencia) WHERE status IN ('pendente','gerada','transmitida')`
  - Parciais de propósito: guia **cancelada** não pode impedir a reemissão.
- **Provado em Postgres local descartável (`qa141`):** `apply` ok; `verify` = `ok`; replay da
  migration ok (`already exists, skipping`); duplicata ativa → `duplicate key`; guia `cancelada`
  **não** bloqueia reemissão; DCTF com `gerada` e com `transmitida` → `duplicate key`.
  Bases `guias_fgts_digital` e `dctfweb_declaracoes` tinham **0 linhas** em produção no momento,
  portanto não houve dado a limpar.
- **Regra 8:** é DDL — roda pelo `canonical-migrations.yml` na `main`; a PR fica aberta ao dono.

## QA-142 — Idempotência real nas edges de obrigação fiscal

- **Achado:** `fgts-digital` e `dctfweb` faziam `SELECT` → `INSERT` sem ler a `Idempotency-Key`
  no servidor. O front já mandava a chave (`edgeFunctionsService.ts`), mas só para o retry do
  cliente — a corrida no servidor continuava aberta.
- **Correção:** a garantia passou a ser o índice da QA-141. No `23505` a edge busca a linha que
  venceu a corrida e devolve **HTTP 200** com `duplicada: true` (e `replayed: true` no FGTS), em
  vez de 500/409 de constraint. O `SELECT` prévio continua como atalho de resposta rápida.
- **Não afrouxado:** JWT, CSRF e rate limit intocados — só o tratamento do erro de insert mudou.
- **Prova:** `_shared/duplicidade.test.ts` 4/4 (23505 sim, 23503/23514/42P01 não, erro sem código
  não, número `23505` não); `deno check` limpo nas duas edges; 35/35 testes de front
  (`edgeFunctionsService`, `DeclaracoesTable`, `ObrigacoesFiscaisPage.fgtsDigital`).
- **Decisão:** o claim de idempotência (`beginIdempotency`) **não** foi duplicado aqui — a chave
  do front é estável por (empresa, competência, tipo), e semear o mesmo id de chave na edge faria
  um novo pedido deliberado (após cancelamento) herdar a resposta antiga, impedindo a reemissão
  que o índice parcial justamente permite.

## QA-203 — Botões que criam registro em duplicidade no clique duplo

**O que o plano supunha:** 3 pontos com dano real — aprovação/rejeição em lote
de `PontoAdjustmentRequests.tsx:222,228` e `duplicar` em `ContratoTemplatesPage.tsx:101`.

**O que o código mostra hoje:**

1. **Ajuste de ponto em lote — já estava protegido.** A mutation virou
   `batchMutation` e o filho `CentralAjustesPaginacao` já recebe `processando`
   (`PontoAdjustmentRequests.tsx:273` = `mutation.isPending || batchMutation.isPending`),
   usa em `disabled` nos dois botões e ainda tem guard de reentrada em
   `pedirDecisao` (`:352`: `if (ids.length === 0 || processando) return;`).
   Nada a corrigir — registrado como evidência, não como trabalho refeito.
2. **`ContratoTemplatesPage` — estava desprotegido.** Cada clique em "Nova versão"
   criava uma versão de contrato. Agora usa `MutationButton` com `mutation={duplicar}`,
   que desabilita e marca `aria-busy` enquanto `duplicar.isPending`.
3. **Padrão criado:** `src/components/ui/MutationButton.tsx` — recebe `mutation`
   (basta `{ isPending }`), `pendingLabel` e `showSpinner`. Desabilita, troca o rótulo
   e marca `aria-busy` durante o envio. Não é obrigatório para os outros 68 gatilhos,
   mas é o que a próxima tela deve imitar.
4. **Botões do lote** passaram a usar o mesmo componente com
   `pendingLabel="Aprovando…"` / `"Rejeitando…"` e `showSpinner={false}` (o botão tem
   26px de altura; o spinner estoura). O `disabled` vem de `mutation={{ isPending: processando }}`.
5. **Os ~68 demais gatilhos ficam como fila de UX**, como o plano orienta — são
   idempotentes (delete por id, set de status fixo) e o defeito é só de sinal visual.

**Não feito de propósito:** `.mutate()` não virou `mutateAsync` (tratamento de erro é
a etapa 190) e o dedupe no banco do ajuste de ponto continua fora (HK-04).

**Provas:** `MutationButton.test.tsx` 4/4; `PontoAdjustmentRequests.test.tsx` 12/12;
`PontoCentralAjustesPainel.test.tsx` 10/10; `useContratoTemplates.test.ts` 7/7.
`tsc` = 70 (baseline herdado), `eslint` limpo nos 4 arquivos, `npm run build` verde.

## QA-127 — Regra do banco de horas: prazo e teto saíram do papel

**O que o plano supunha:** a regra do art. 59 §3º vivia em três lugares (crédito,
apuração, folha) e faltava teste de regressão.

**O que o catálogo e o código mostram:**

1. **Não vivia em lugar nenhum.** `banco_horas_config` tem `prazo_meses` e
   `saldo_maximo_horas`, mas: nenhum trigger em `banco_horas%` os lê (só
   `update_banco_horas_config_updated_at`); nenhuma função em `public` cita banco
   de horas além de `get_colaborador_banco_horas` (que soma `registros_ponto`, não
   aplica prazo); `useBancoHorasConfig` existia e **nenhuma tela o consumia**. Ou
   seja: o crédito era eterno e o teto nunca mordia — exatamente o defeito que o
   plano previa.
2. **A parte da edge já estava pronta** (etapa 199): `processar-ponto/banco-horas.ts`
   com `acaoBancoHoras` e 6 testes Deno de não-duplicação do crédito. Não refeito.
3. **A folha consome o ponto, não o saldo.** `calculoLoteService.ts:294-312` soma
   `horas_extras_50`/`_100` de `registros_ponto` aprovados; não há liquidação de
   saldo vencido na folha. Ligar isso é mudança de motor de folha — **registrado
   como lacuna**, não feito aqui.
4. **A regra agora existe e é testada** em `bancoHorasComum.ts`:
   - `apurarBancoHoras(registros, config, hoje)` — compensação **FIFO** (o débito
     consome o crédito mais antigo), vencimento por `prazo_meses` (ausente/inválido
     = 6 meses, o prazo legal), teto `saldo_maximo_horas` no crédito vivo, e
     `horasAPagar = vencido + acima do teto` **sem contar duas vezes**.
   - `hoje` é parâmetro explícito — nenhum teste depende de `new Date()`.
   - `somarMeses` trata 31/01 + 1 mês = 28/02 e ano bissexto.
5. **A tela passou a usar a regra:** `BancoHorasPage` lê `useBancoHorasConfig()`
   (`todayLocalISO()`, não `toISOString` — o lint do repo barra o off-by-one de
   fuso) e o card de alerta mostra "X a pagar (prazo do acordo)" e a lista de quem
   tem crédito vencido/acima do teto. O card deixou de devolver `null` quando só há
   vencimento (antes só olhava saldo negativo).
6. **Armadilha registrada:** `dataDoRegistro` devolve **dd/mm/aaaa** (rótulo).
   Ordenar/apurar por ela quebra a comparação de datas — a apuração usa o ISO cru
   da coluna `data`. Foi o erro da primeira versão.

**Provas:** `bancoHoras.regra.test.ts` 18/18 · `AlertaSaldoNegativoCard.test.tsx`
4/4 · `bancoHorasService` + `bancoHorasConfigService` + demais testes de
`banco-horas` = 49/49 · `estado-erro-telas-rh-2` 3/3 (mock de `@/hooks` atualizado
com `useBancoHorasConfig`) · `tsc` = 70 (baseline) · `eslint` limpo · build verde.

**Lacuna aberta (decisão de negócio):** o saldo vencido **não** entra na folha
como evento de pagamento — hoje aparece na tela e não vira lançamento. Ligar isso
exige definir rubrica (ex.: 1001 em 50% e 1002 em 100%) e o momento do pagamento.

### QA-206 — Zod no corpo das funções que gravam dado (ER-24)

**O que o plano pedia × o que o código real tem:**

1. **`processar-ponto`** — o buraco era a **data**, não o corpo inteiro. `body` é
   `_pb as any` e `data`/`dataInicio`/`dataFim` iam crus para
   `new Date(`<valor>T00:00:00`)` e para `.eq('data', …)`: `31/12/2026` virava
   `Invalid Date` e o lote respondia **500** em vez de 400. Agora os três campos
   passam por `ehDataISO` (novo, em `_shared/timestamp.ts`) e o inválido devolve
   **400 `BAD_REQUEST`** com o nome do campo na mensagem. Sem schema `.strict()`
   porque o corpo carrega `idempotency_key` (enviada pelo front em
   `edgeFunctionsService.ts:210`) e o modo unitário (`colaboradorId` + `data`)
   convive com o de lote — `.strict()` derrubaria um dos dois.
2. **`distribuir-holerites`** — `folha_id` deixou de ser `String(...)` e virou
   UUID; `canais` continua filtrado por `CANAIS_PERMITIDOS`. Corpo extra é
   aceito (`.passthrough()`), porque o front manda `{ folha_id, canais }` e a
   edge ainda lê `idempotency_key` de `extractIdempotencyKey(req, body)`.
3. **`validar-biometria`** — `batidaId`/`colaboradorId` agora exigem UUID e
   `fotoBase64` exige string não vazia. **O status permaneceu 400**, não 422:
   `PontoPage:407-415` já trata qualquer erro desta chamada como "registre a foto
   depois" e o ponto **não** deixa de ser registrado. O teto de 2MB (413)
   continua como estava.
4. **`backup` — alvo obsoleto.** O plano cita `backup/index.ts:72`, mas o arquivo
   tem **19 linhas**: desde a etapa 099 é a rota descontinuada que responde
   **410 Gone** e não lê corpo nenhum. O dono real do backup é
   `backup-automatico/index.ts`, que **já** valida com `BodySchema.safeParse` +
   `createValidationErrorResponse` (`:93-96`). Nada a fazer.

**Provas:** `deno test --no-lock --allow-env --allow-read` em
`processar-ponto`, `distribuir-holerites`, `backup` = **29/29** ·
`_shared` = **131/131** (inclui o caso novo `ehDataISO`) ·
`backup-automatico` = 8/8 · `deno check` limpo nos 3 arquivos tocados ·
`deno lint` = 18 problemas, **idênticos** à baseline de HEAD (6 `any`, 3 unused,
9 `no-import-prefix`) · vitest `pontoService` + `pontosService` = 31/31 ·
`DistribuirHoleritesButton` = 8/8.

**Armadilha registrada:** `deno test` nesses diretórios precisa de `--allow-read`
(usam `Deno.readTextFile` para inspecionar o fonte) e **`--no-lock`**, senão o
verificador de inventário do CI quebra.

### QA-207 — Período dos arquivos legais (AFD/AEJ) validado na borda (ER-08)

**O que mudou:** `gerar-afd` e `gerar-aej` liam `empresa_id`/`periodo_inicio`/
`periodo_fim` com `as string` e só checavam presença. O valor cru entra em campo
de largura fixa dos registros 1 e 5 — `2026/01/01` produzia arquivo com campo
deslocado, e data que o Postgres recusa devolvia **500**. Agora o corpo passa por
`ArquivoBody` (novo `_shared/arquivoPeriodo.ts`, compartilhado pelas duas) e:

- `empresa_id` exige UUID; datas exigem `AAAA-MM-DD` **e** existir no calendário
  (`2026-02-30` é recusado);
- `periodo_inicio <= periodo_fim` (refinamento, 422 `VALIDATION_ERROR` com `fields`);
- janela > **366 dias** → 400 `PERIODO_MUITO_LONGO`. O teto existia para evitar
  montar em memória um arquivo de anos num endpoint de 5 req/min; 366 cobre o ano
  civil do uso fiscal e o front (`GerarAFDDialog`/`GerarAEJDialog`) pede períodos
  de competência.
- Campos ausentes continuam com a **mensagem histórica** (`empresa_id,
periodo_inicio, periodo_fim são obrigatórios`) e 400, para não mudar o texto que
  aparecia na tela.
- `.strict()` é seguro aqui: as duas funções só consomem esses três campos — ao
  contrário de `distribuir-holerites`, que também lê `idempotency_key`.

**Não tocado:** layout e `pad()` dos registros (arquivo legal), rate limit (5/min),
autorização `requireRh` e o log de LGPD.

**Provas:** `arquivoPeriodo.test.ts` **6/6** (payload atual aceito, `2026/01/01`
recusado apontando o campo, `2026-02-30` recusado, período invertido, UUID e campo
extra, contagem inclusiva 31/365/366) · `_shared` = **137/137** · `deno check`
limpo nas duas edges · `deno lint` = 23 `any` + 4 `no-import-prefix`, **idêntico**
à baseline de HEAD (os arquivos já não passavam no `deno fmt` antes).

### QA-208 — "Queda do provedor de IA" × "reprovação biométrica": alvo já extinto

**O plano está desatualizado.** Ele descreve `validar-biometria` com
`let isMatch = false`, chamada HTTP a um provedor de IA com três tentativas e
gravação de `invalido` quando a resposta falha. **Nada disso existe no arquivo
hoje**: a QA-043 já removeu a chamada ao provedor (LGPD art. 5, II), e a função
grava **sempre `pendente`** em todos os caminhos de sucesso
(`validar-biometria/index.ts:147`), com o motivo em
`device_metadata.validado_por = 'Fila de conferencia humana (RH)'` (`:157`).

Prova: `grep -rn "invalido\|isMatch\|AI_API_KEY"` no arquivo → **nenhuma
ocorrência**. Logo, não há caminho que classifique falha técnica como
reprovação, e a trigger `fn_audit_biometric_failure` (DDL) não recebe mais
`invalido` por queda de provedor. A única gravação de `invalido` que ainda pode
ocorrer vem do próprio RH na conferência manual — que é o comportamento correto.

**Decisão:** etapa **concluída por já satisfeita**, sem mudança de código. Não
reabrir o provedor de IA. O que esta sessão acrescentou foi só a **validação de
entrada** (QA-206), que não altera o veredito.

### QA-214 — Últimas chamadas externas sem AbortController (IN-28)

**O que mudou:** `await fetch(` fora de `_shared/safe-fetch.ts` só restava em
**dois** pontos de código real (o resto do grep são `*.test.ts`/`e2e_*.ts`, que
chamam o próprio projeto):

1. `auth-login/index.ts:84` — verificação do Turnstile. Passou por
   `safeFetch(..., { timeoutMs: 5_000, tag: 'turnstile' })`. Timeout, erro de
   rede e qualquer exceção caem no mesmo caminho de **403 `CAPTCHA_FAILED`**
   que já existia: fail-closed, o login **não** é liberado.
2. `_shared/sentry.ts:94` — envio do envelope. Passou por `safeFetch(...,
{ timeoutMs: 3_000, tag: 'sentry' })`, e a falha continua **engolida** (agora
   com `console.warn` em vez de `console.error`, para não ruído de alarme):
   telemetria não pode derrubar a função.

**Ciclo de import conferido:** `safe-fetch.ts` importa só `./ssrf-guard.ts`,
que não importa nada do projeto — não há ciclo ao usar `safeFetch` dentro de
`sentry.ts`.

**Provas:** `grep -rn "await fetch(" supabase/functions --include=*.ts` só
retorna `_shared/safe-fetch.ts` e arquivos de teste · `deno check` limpo nos
dois arquivos · `_shared` + `auth-login` = **139/139** · `deno lint` = 1 `any` +
3 `no-import-prefix`, **idêntico** à baseline de HEAD.

## QA-216 — AdminRoute: esperar os papéis e separar falha técnica de negativa (etapa 216)

**Problema.** `AdminRoute` só olhava `isReady` (a _sessão_ resolveu) e `isAdmin`.
`isAdmin` vem do RPC de papéis, que termina **depois** da sessão. Nesse intervalo
`isAdmin` é `false`, então o admin legítimo via **"Acesso Restrito"** por um instante
antes de entrar — e, se o RPC falhasse, via "Acesso Restrito" para sempre, sem
distinguir "você não é admin" de "não consegui verificar".

**Correção.** `AdminRoute` passou a seguir o mesmo contrato do `PermissionRoute`
(`PermissionRoute.tsx:30-57`), que já resolve isso: `verificando` inclui
`rolesStatus === 'loading'` e a falha técnica (`rolesStatus === 'error'` com
`!isAdmin`) renderiza `ErroVerificacaoPermissao permission="admin"`, não
`AcessoRestrito`. O caminho negativo real (`rolesStatus === 'success'` e `!isAdmin`)
continua caindo em `AcessoRestrito`, e `MfaGate` segue por dentro — MFA preservado.

**Provas.** `AdminRoute.test.tsx` = **9/9**, com os 3 casos novos: papéis `loading`
→ `Verificando privilégios...` e sem `Acesso Restrito`; papéis `error` → tela de
falha técnica e sem `Acesso Restrito`; papéis `success` + admin → conteúdo renderiza.
`PermissionRoute` + `ConfigPanels` = **24/24** (os outros que montam o guard).
`tsc --noEmit` = 53 erros, **todos herdados** de outros arquivos (baseline 70;
nenhum em `AdminRoute`) · `eslint src/components/AdminRoute.tsx` = **0 erros**.

## QA-068 — Contrato de pagamento (`cnab-remessa` / `pix-lote`) no front (etapa 068)

**Problema.** As edges endurecidas existiam e ninguém as chamava: o arquivo que
paga a folha era montado e gravado pelo navegador, sem AAL2, sem teto de itens e
valor, com sequencial por MAX+1 e sem auditoria bloqueante. Trocar o caminho do
dinheiro de uma vez, sem adapter testado e sem flag, não teria como ser revertido
em produção sem redeploy.

**O que foi feito.** `edgeFunctionsService` ganhou `cnabRemessa`, `pixLote` e
`aprovarPixLote` usando o `handleInvoke` existente (herda circuit breaker e
tradução de erro em `EdgeFunctionInvokeError` com `code`/`status`), mais
`mensagemPagamento(error)` que traduz `AAL2_REQUIRED`, `AMOUNT_ABOVE_LIMIT`,
`LIMIT_EXCEEDED`, `SEGREGATION_OF_DUTIES`, `ALREADY_APPROVED` e `ROLLBACK_FAILED`
para PT-BR. A flag `VITE_PAGAMENTO_VIA_EDGE=false` entrou no `.env.example`.
Nenhuma edge foi alterada e **nada na UI mudou** — o ponto de chamada é a 069.

**Contrato conferido nas edges.** `cnab-remessa/index.ts:39-46` valida
`empresa_id`, `banco_codigo` de 3 dígitos, itens com CPF só dígitos e data
`YYYY-MM-DD`, e responde `{ id, sequencial_arquivo, total_itens, total_centavos,
integrity_hash }` (`:212-220`) — sem o arquivo formatado. `pix-lote` é
`discriminatedUnion('action')`: `criar` devolve `{ lote_id,
exige_dupla_aprovacao, integrity_hash }` (`:267-272`), `aprovar` devolve `{ status,
aprovacoes }` (`:342-345`).

**Provas.** `edgeFunctionsService.pagamento.test.ts` = **8/8** (contrato do corpo,
omissão da `idempotency_key`, 403 de AAL2 virando `code`, tradução das mensagens);
`edgeFunctionsService.test.ts` regressão = **19/19** · `tsc --noEmit` sem erro no
arquivo (53 no total, todos herdados; baseline 70) · `eslint` = 0 erros ·
`grep -c "cnab-remessa\|pix-lote" src/services/edgeFunctionsService.ts` = **4**
(antes: 0).

## QA-069 — Remessa CNAB pela edge `cnab-remessa`, atrás de flag (etapa 069)

**Problema.** Com a flag desligada, a remessa continuava saindo do navegador sem
MFA, sem teto de itens/valor, com sequencial por MAX+1 e sem auditoria bloqueante.
A montagem do arquivo e a decisão de autorizar/limitar/numerar estavam no mesmo
lugar — o cliente.

**O que foi feito.** Extraí do `generateCNAB240` (sem reescrever a lógica) três
peças reutilizáveis: `padCnab`, `formatAmountCnab`, `formatarCnab240(...)`, mais
`montarFavorecidosRemessa(folhaId, dataPagamento)` que produz itens exatamente no
contrato da edge (centavos inteiros, CPF só dígitos, data `YYYY-MM-DD`). O novo
`cnabService.generateCNAB240ViaEdge` chama `montarFavorecidosRemessa`, invoca
`edgeFunctionsService.cnabRemessa` com `Idempotency-Key` derivada de
`(empresaId, folhaId)` — clique repetido devolve a mesma remessa em vez de
reservar outro sequencial —, relê a remessa para pegar `sequencial_arquivo` e o
CNPJ, e formata com o **mesmo** `formatarCnab240`. `CNABDialog.tsx` escolhe o
caminho por `import.meta.env.VITE_PAGAMENTO_VIA_EDGE === 'true'`.

**O que NÃO mudou.** Layout FEBRABAN (posições e preenchimento), o guard de
idempotência do cliente (continua, e se soma ao da edge), o CNAB400 e a UI. A
flag nasce `false` — produção segue pelo caminho antigo até decisão do dono.

**Provas.** `cnabService.edge.test.ts` = **6/6** (todas as linhas com 240
posições; sequencial reservado no header e no trailer; centavos somados sem
perda; acento removido; itens gravados com valor em reais e data ISO; 403 de
AAL2 traduzido para "concluir a verificação em duas etapas" **sem nenhuma
escrita**) · regressão `cnabService.test.ts` + `cnabLayoutService.test.ts` =
**52/52** · `tsc --noEmit` sem erro em `cnabService`/`CNABDialog` (53 herdados;
baseline 70) · `eslint` = 0 erros.

**Risco.** Ligar a flag sem usuário com MFA deixa de gerar remessa — por isso
ligar em produção é a etapa 071, decisão do dono. Reverter = desligar a flag na
Vercel.

### QA-070 — Lote PIX pela edge `pix-lote` (criação e aprovação separadas)

**Decisão.** Com `VITE_PAGAMENTO_VIA_EDGE=true`, o PIX sai de
`cnabService.criarLotePixViaEdge` (em vez de `generatePIXBatch` local): monta os
favorecidos a partir de `folha_itens` + `contas_bancarias`, confere que a folha é
da empresa, chama a edge com `action:'criar'` e `idempotency_key
pix-<empresa>-<folha>`, e guarda o lote em `pix_lotes`. O arquivo só é gerado
depois que o lote fica `aprovado`: `liberarLotePixViaEdge` monta o CSV pela
`formatarCsvPixLote` (já existente, sanitiza `;`/CR/LF), grava `arquivo_lote` e
marca `finalizado`.

**Dupla aprovação.** Acima do teto, a edge devolve o lote em
`pendente_aprovacao`; quem criou não aprova (`SEGREGATION_OF_DUTIES`). O
`CNABDialog` mostra "Aprovar lote" em vez de "Gerar PIX" para outro usuário, e o
`PagamentoBancarioWizard` ganha o passo 4 "Lote aguardando aprovação". Erros da
edge passam por `mensagemPagamento`.

**Limitação consciente.** `pix_itens` não tem `folha_item_id`, então a coluna
`ID_Folha_Item` do CSV sai vazia nesse caminho (o antigo preenchia). Não afeta a
remessa no banco (os itens ficam vinculados a `colaborador_id`), só a
rastreabilidade no arquivo.

**Provas.** `cnabService.pix.edge.test.ts` = **8/8** (cabeçalho e colunas do CSV;
`;`/CR/LF não injetam coluna nem linha pagável; soma em centavos; `action`,
`valor_total_centavos` e `idempotency_key` corretos; folha de outra empresa
recusada **antes** de chamar a edge; `SEGREGATION_OF_DUTIES` traduzido; `liberar`
devolve `null` antes da aprovação e monta o CSV depois) · regressão
`cnabService` + `cnabLayoutService` + `cnabService.edge` +
`edgeFunctionsService.pagamento` + `src/components/folha` = **69/69** ·
`tsc --noEmit` sem erro nos 3 arquivos (53 herdados) · `eslint` = 0 problemas.

**Risco.** Ligar a flag em produção é a etapa 071 — decisão do dono, regra 8,
porque muda quem pode pagar e exige segundo aprovador.

### QA-160 — Cadastro, edição e exclusão de riscos ambientais na aba Riscos da SST

**Decisão.** A aba era só leitura (`SSTRiscosTab.tsx` fazia um `select` e
desenhava badges), e é exatamente esse inventário que alimenta o PGR
(`gerar-pgr/index.ts`). Criados `sstRiscoService` (BaseService sobre
`sst_riscos_ambientais`, que injeta e exige `empresa_id`) e `useSstRiscos`
(`useGenericCrud` com `queryKey sst_riscos:<empresa>`, filtro por empresa, toast,
invalidação de cache e trilha de auditoria no delete). A aba ganhou "Novo risco",
editar/excluir em cada badge e diálogo com categoria, agente, local de trabalho
(alimentado por `useLocaisTrabalho({pageSize:100})`), intensidade, limite e
técnica. O local do badge continua vindo do join, agora por consulta de nomes.

**Armadilha.** `useGenericCrud.atualizar` recebe `{ id, data }`, não
`(id, data)` — o `empresaId` sai de `options`.

**Provas.** `SSTRiscosTab.test.tsx` = **6/6** (botão presente; cadastro manda
categoria/agente/local; agente vazio não chama o service; edição abre preenchida
e salva pelo id; exclusão só após confirmação; erro da consulta renderiza o
painel com "tentar novamente") · regressão das demais abas SST **55/57** — as 2
falhas são de `SSTResumoTab.test.tsx`, arquivo **não rastreado de outro agente**,
sem relação com esta mudança · `tsc` 53 herdados, nenhum nos arquivos ·
`eslint` = 0 problemas.

**Dependência.** O insert/update/delete passam pelas policies da etapa 159
(`sst_riscos_ambientais_*`, commit `2ecae4ded3`), que **ainda não foram
aplicadas** em produção — enquanto isso, a tela mostra erro de RLS ao salvar.

### QA-162 — Registrar laudo de SST emitido fora do sistema na aba Programas

**Decisão.** PCMSO, LTCAT e PPP normalmente vêm de clínica ou engenheiro
externo, e a aba só sabia abrir `arquivo_url`. Criados `sstProgramaService`
(BaseService sobre `sst_programas`) e `useSstProgramas` (`useGenericCrud`); a aba
ganhou "Registrar programa" com tipo (PGR/PCMSO/LTCAT/PPP), título, emissão,
validade, responsável técnico, registro profissional, versão e arquivo.

**Arquivo.** Reutiliza o bucket `sst-programas` (policies de
`20260717194148_be3ab915`), com path `<empresa_id>/<tipo>/<ts>-<arquivo>`
sanitizado, mesmo formato de `gerar-ltcat-os`. Sem arquivo novo na edição, a
chave anterior é mantida.

**Rastreabilidade.** Editar/excluir só aparece quando `gerado_por` é nulo — no
laudo do próprio sistema o botão fica desabilitado com o `title` explicando o
motivo. A policy de DELETE (etapa 161) não filtra por `gerado_por`; a regra vive
na tela, como o plano desenha.

**Armadilhas.** `Insertable<T>` vem de `@/integrations/supabase/database.types`,
não de `types.ts`. O `Input type="date"` do app é o `DatePicker` (botão +
popover), então o teste precisa mockar `@/components/ui/input` — `fireEvent`
sobre `<input type="date">` não funciona no jsdom.

**Provas.** `SSTProgramasTab.test.tsx` = **7/7** (botão presente; cadastro com
campos digitados; recusa sem título/validade; upload no path da empresa com nome
sanitizado e `arquivo_url` gravada; laudo com `gerado_por` sem editar/excluir;
edição pelo id e exclusão só após confirmação; erro da consulta com "tentar
novamente") · regressão SST **54/56** (2 falhas de `SSTResumoTab.test.tsx`, não
rastreado de outro agente) · `tsc` 53 herdados · `eslint` 0 erros.

**Dependência.** Escrita depende das policies da etapa 161
(`20261203210300_sst_programas_rls_por_empresa.sql`, commit `2ecae4ded3`), que
**ainda não foram aplicadas** em produção.

### QA-163 — Selo das NRs derivado do dado da empresa

**Problema.** A aba NRs era um array fixo com "obrigatória"/"condicional" no
código: afirmava o compliance de qualquer empresa sem ler nada dela.

**Decisão.** O catálogo (texto da norma) ficou em `sstNrAvaliacao.ts`, separado
da tela. O selo agora é `aplicável` / `não aplicável` / `não avaliado`, sempre
com o motivo em uma linha:

- **NR-7 e NR-9** — aplicável quando a empresa tem colaborador `ativo`; não
  aplicável quando o count é zero; não avaliado quando a leitura falha.
- **NR-15** — aplicável se o inventário de riscos tem categoria Físico, Químico
  ou Biológico; **NR-16** se tem Acidente (lidos de `sst_riscos_ambientais`,
  etapa 160). Sem risco do tipo → não avaliado, com o texto explicando que nada
  está cadastrado (não é "não se aplica").
- **NR-6, NR-17 e NR-35** — não avaliado: o sistema não registra o dado que
  decide essas normas. EPI cadastrado **não** serve de critério para a NR-6,
  porque ter EPI em estoque não diz que há risco que exija EPI.

**Decisão de produto.** Preferi "não avaliado" honesto a chute de
obrigatoriedade, seguindo `TEXTO_PROGRESSO_AUSENTE` de `avaliacao/pdiComum.ts`.

**Provas.** `SSTNRsTab.test.tsx` **11/11** · regressão SST **57/59** (2 herdadas
de `SSTResumoTab.test.tsx`) · `tsc` sem erro nos arquivos · `eslint` 0.

### QA-164 — RPC `admin_remove_user_role` para retirar perfil de usuário

**Problema.** `public.user_roles` está na TABLE_DENYLIST do bridge: nenhum
DELETE direto chega ao banco. Só existia `admin_set_user_role` (concede), então
tirar o acesso de alguém que saiu exigia deploy de banco.

**Decisão.** Migration `20261204090000_admin_remove_user_role.sql` + sidecar, no
formato da irmã `20260718230000`: `SECURITY DEFINER`, `search_path` fixo,
`is_admin(auth.uid())` no banco (nunca confiando no cliente), auditoria em
`audit_log` com `acao='DELETE'`, `REVOKE ALL FROM PUBLIC` e
`GRANT EXECUTE TO authenticated`.

**Guardas novas (a irmã não precisava, porque ali só se acrescentava papel).**
(1) admin não remove o próprio papel `admin` → `42501`; (2) ninguém remove o
último admin do sistema → `42501`; (3) remover perfil que o usuário não tem →
`P0002` (evita "removi" falso-positivo).

**Gateway.** `admin_remove_user_role` entrou na `RPC_ALLOWLIST` de
`external-db-bridge/validation.ts` e no teste da allowlist. Nenhum outro
controle do gateway foi afrouxado.

**Publicação.** Adicionada ao lote final do `canonical-migrations.yml`
(`validate` → `apply` → `verify`). **Pendente de aplicação em produção —
regra 8 (DDL), a PR fica aberta.**

**Provas.** `deno test supabase/functions/external-db-bridge/validation.test.ts`
= **30/30** · sidecar reprova por 10 condições (ausência, sobrecarga dupla, não
DEFINER, sem `search_path`, sem `is_admin`, sem `auth.uid()`, sem contagem de
admins, sem auditoria, auditoria sem DELETE, `anon` com EXECUTE, `authenticated`
sem EXECUTE) · `actionlint` no workflow: mesmo resultado do `main` (1 erro
SC1073 herdado na linha 122, fora do trecho alterado).

### QA-165 — Remover perfil de acesso pela tela de Perfis de Usuário

**Problema.** A tela só concedia: "Tornar Admin" e o seletor de adicionar
perfil. Desfazer exigia SQL.

**Decisão.** `removerPerfil` (`useMutation`) chamando `admin_remove_user_role`
(etapa 164), com o mesmo `onSuccess`/`onError` do `atribuirPerfil` já existente:
invalida `['user-roles-list']`, `toast.success`, `auditLogger.log` com
`acao: 'DELETE'` e `safeErrorMessage` no erro. Botão de lixeira por linha com
`aria-label` "Remover perfil `<role>` de `<id>`" e `disabled` durante a mutação.

**Confirmação.** Usei o `ConfirmDialog` único (`@/components/ui/confirm-dialog`,
o mesmo da Onda 1), aberto por `abertoExterno`, com o texto nomeando o perfil
que sai e o aviso de que pode ser concedido de novo. Nenhum diálogo novo.

**Erro 42501.** A mensagem do banco (auto-remoção, último admin) chega sem
filtro ao usuário pelo `safeErrorMessage` — não é engolida.

**Provas.** `UserRolesTab.test.tsx` = **6/6** (um botão por linha com o rótulo
certo; confirmação nomeia o perfil e nada é chamado antes do clique; a RPC
recebe `_target_user_id`/`_role` corretos; cancelar não remove; erro do banco
aparece; "Tornar Admin" continua lá) · `tsc` e `eslint` limpos no arquivo.

## QA-166 — Edge `admin-usuarios`: convidar e desativar acesso

- **O que foi feito:** nova edge `supabase/functions/admin-usuarios/index.ts`, `verify_jwt = true`. Corpo por `discriminatedUnion` estrito: `{ acao: 'convidar', email, empresa_id, role }` ou `{ acao: 'desativar', user_id }`.
- **Autorização:** o papel do chamador vem do banco (`is_admin(admin, user.id)`), nunca do corpo; checagem antes de validar o payload, para não revelar o contrato a quem não é admin. As RPCs `admin_associar_usuario_empresa` e `admin_set_user_role` repetem a checagem por dentro (defesa em profundidade).
- **Por que desativar não apaga:** `auth.users` é a chave de assinatura de documento e de marcação de ponto. Apagar destrói a trilha de auditoria trabalhista. Desativar = `ban_duration='876000h'` + revogação dos papéis por `admin_remove_user_role` (etapa 164, com guarda de último admin no banco). Reversão do bloqueio é pelo painel do Supabase.
- **Guardas:** convite rejeita e-mail já cadastrado com 409 `USUARIO_EXISTENTE` (sem revelar o perfil da pessoa); desativação do próprio chamador devolve 409 `AUTO_DESATIVACAO`; erro interno devolve 500 genérico sem detalhe.
- **Risco residual:** o convite cria a conta antes de vincular empresa e papel; se o vínculo falhar, o usuário existe sem empresa (não consegue operar) e a resposta avisa `VINCULO_FALHOU`/`PAPEL_FALHOU` com 500.
- **Pendente:** publicação da função (regra 8) e teste de ponta a ponta com um e-mail de teste em produção.

## QA-167 — Convite e desativação na tela de Usuários

- Botão "Convidar usuário" no cabeçalho (Dialog com e-mail + perfil inicial) e ação "Desativar acesso" por linha, com o `ConfirmDialog` da Onda 1 nomeando a pessoa.
- A gestão de papéis continua só em `UserRolesTab` — não foi duplicada.
- **Não implementado de propósito:** badge "Acesso desativado" na lista. `admin_list_profiles` não devolve `banned_until`, e ler `auth.users` direto exigiria RPC nova com credencial elevada. Quando essa RPC existir, o badge entra sem mudar a tela.

## QA-175 — Coluna `progresso` no PDI

- `pdi_plano_desenvolvimento.progresso smallint` nullable, sem default, com `CHECK (0..100)`.
- **Por que sem default:** `NULL` = "não acompanhado" (a interface já distingue). Um default `0` afirmaria "nada feito" em todos os planos antigos.
- Conferido no catálogo real antes de escrever: tabela existe, RLS ligada, coluna ausente.
- Aplicação em produção pendente de aprovação (regra 8).

## QA-176 — Progresso do PDI ligado na tela

- `pdiProgressoMock.ts` excluído; `PROGRESSO_PDI_DISPONIVEL = true`.
- O card lê o percentual real e oferece um controle 0–100 (passo 5) quando recebe `onInformarProgresso`.
- Escrita passa por `avaliacaoService.atualizarProgressoPDI`: valida inteiro 0–100, bloqueia id fictício/demonstração, `validateTablePayload` e filtro por `empresa_id`.
- **Efeito colateral positivo:** a barra colorida inventada que aparecia em produção não existe mais.

## QA-313 — Janela de retroatividade das batidas offline

**Problema:** o quiosque/ponto offline enviava batidas com qualquer data, inclusive no futuro ou de semanas atrás, sem sinalizar nada.

**Solução:** módulo puro `supabase/functions/_shared/janelaPontoOffline.ts`, aplicado na edge `processar-ponto-offline`, em tres faixas medidas contra o relogio do servidor (nunca o do aparelho):

| Faixa                    | Regra                    | Efeito                                                                                 |
| ------------------------ | ------------------------ | -------------------------------------------------------------------------------------- |
| Futuro                   | atraso < -5 min          | recusada (`rejected_fora_da_janela`), **nao volta para a fila**                        |
| Retroativa longa         | atraso > 30 dias         | recusada igual                                                                         |
| Retroativa intermediaria | 72 h < atraso <= 30 dias | **gravada** com `anomalia_detectada` + `justificativa_anomalia` para conferencia do RH |
| Normal                   | <= 72 h                  | gravada                                                                                |

- `rejected_fora_da_janela` e `marcadas_para_conferencia` entram no `integrityHash` do lote e no `device_metadata` (`atraso_horas`, `janela_aplicada`).
- Recusa definitiva nao reenfileira: o aparelho nao fica preso mandando a mesma batida invalida.
- Telas (`PontoClockRegister`, `PontoKioskPage`) mostram erro para fora-da-janela e aviso para marcada-para-conferencia.
- Sem DDL: `batidas_ponto.anomalia_detectada` e `justificativa_anomalia` ja existiam.
- **DECISAO DE NEGOCIO DO DONO:** os tres numeros (5 min de tolerancia de futuro, 72 h de janela retroativa, 30 dias de limite absoluto) sao politicas da empresa; se mudarem, e so editar as constantes no modulo.

## QA-032 / QA-033 — OCR resolve o dono do documento antes de assinar a URL

**Problema (IN-01, EA-01):** `OCR/index.ts` recebia `bucket` + `filePath` do cliente e assinava a URL com `service_role` (que atravessa a RLS do Storage) sem nenhuma consulta ligando o caminho a um dono. Qualquer autenticado de qualquer empresa lia o texto extraído de documento de identidade alheio, bastando conhecer o caminho. O bucket `documentos-admissao` não tem policy nenhuma — ali o service_role do OCR era o único caminho de leitura.

**Solução:** `supabase/functions/OCR/authz.ts` (novo) resolve o dono NO BANCO antes de assinar, fail-closed em todos os ramos:

| Bucket                | Como resolve a empresa                                                                                                                         | Quem pode                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `documentos`          | 1º segmento do caminho (`empresa_id/...`), conferido contra a linha real em `documentos` (`storage_path`)                                      | RH/admin da empresa                                                  |
| `documentos-admissao` | `admissoes.empresa_id` a partir do `admissao_id` do caminho (aceita o legado `admissao_<id>/...` e o vigente `<empresa_id>/admissao/<id>/...`) | RH/admin da empresa **ou** o próprio candidato (`admissoes.user_id`) |

- Caminho inválido/inventado, bucket fora da allowlist, admissão inexistente, empresa divergente → 403 (nunca 200 vazio).
- **Não** foi criada policy em `documentos-admissao` (a ausência é deliberada). `ALLOWED_BUCKETS` e o rate limit de 10/min não foram afrouxados.
- **Por que RH e não "pertence à empresa":** documento de identidade de colega é dado pessoal; vínculo é pré-requisito de acesso, nunca permissão.
- Teste de regressão `supabase/functions/OCR/authz.test.ts`: 11 casos, roda sem banco (client mockado), dentro de `supabase/functions/` que é o diretório que o CI varre.
- Chamador no front (`DocumentosPage.handleOCR`) manda `storage_path` que já começa por `empresa_id/`, e a linha em `documentos` é criada no upload antes do OCR — nenhum fluxo legítimo quebrou.
- Publicação da edge `OCR` pelo `canonical-edge-functions.yml` pendente (regra 8).

## QA-054 — Fila offline do ponto: validade máxima, limpeza em todo logout e o que sobrou da chave

**Achados FA-05, FA-06, FA-07.**

| Item                                                        | Antes                                                                      | Agora                                                                                                                          |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| (a) "criptografia"                                          | chave derivada de `sb-session-id` (nunca escrito) + userAgent = obfuscação | **mantida como está** (ver decisão abaixo)                                                                                     |
| (b) logout (manual, inatividade, anomalia, sessão expirada) | apagava a fila do ponto, inclusive batida não enviada                      | `enviarOuGuardarBatidas()` envia **antes do `signOut`** (prazo de 3 s); o que sobra fica na fila **sem foto e sem GPS**        |
| (c) retenção                                                | fila crescia sem limite, com foto de rosto                                 | registro descartado após **7 dias** ou **20 tentativas**, com descarte logado (sem CPF/foto) e foto do IndexedDB apagada junto |

- (b) Revisto em 25/12/2026 (auditoria do front, itens 2 e 6): apagar a fila perdia registro de jornada, e o envio rodava depois do `signOut`, sem token. Agora a batida nunca é apagada na saída; foto de rosto e GPS saem do aparelho sempre. Fica só colaborador, tipo e horário, até o envio ou a validade de (c).
- (c) `separarExpirados()` é função pura e roda no início de cada sincronização. Registros antigos sem `criado_em` caem no `timestamp` da batida.
- (a) **DECISÃO DO DONO PENDENTE:** trocar a chave por WebCrypto não exportável **não aumenta** a proteção real contra quem já tem o aparelho desbloqueado (o código que descriptografa fica no mesmo bundle); o ganho seria só contra cópia do `localStorage` para outra máquina. O trade-off é reduzir o conteúdo guardado (perder prova de geolocalização da batida). Mantive o comportamento atual para não regredir funcionalidade sem autorização. Nada foi perdido.

## QA-056 — Token de assinatura fora do `Referer` (parte b resolvida em parte; parte a pendente)

**Achados FA-15, FA-16.**

**(b) resolvido — o token não sai mais da página:**

- `index.html` e `vercel.json` já traziam `Referrer-Policy: strict-origin-when-cross-origin` — o que manda a ORIGEM no cruzamento, não o caminho. Faltava travar a própria página do segredo.
- Novo `src/hooks/useNoReferrer.ts` insere `referrer=no-referrer` e `robots=noindex, nofollow` no `<head>` enquanto a página está aberta (e remove ao sair, para não afetar o resto do app).
- Aplicado em `AssinarContratoPage` e `CienciaMedidaPage`, as duas rotas com token no caminho (`/assinar-contrato/:token`, `/ciencia-medida/:token`). Nenhuma rota, fluxo ou link já enviado foi alterado — contratos pendentes continuam abrindo.

**(a) NÃO resolvido — depende de DDL, vai para o dono (regra 8):**

- Mover o `record_pii_access` para dentro da RPC que entrega o CPF exige que a projeção por papel da **etapa 052** exista no banco; hoje o holerite é lido direto da tabela, sem RPC intermediária, então não há onde pendurar o registro no servidor.
- O que dá para provar agora: o registro continua no cliente e continua sendo melhor-esforço (`catch {}` mantido, senão a tela quebra). **Não é regressão** — é o mesmo comportamento de antes.
- Ordem: aplicar a 052 (projeção por papel) → dentro dela, registrar o acesso a PII na mesma transação → aí sim remover o `catch {}` do cliente.

**(b) opção (ii) — token em POST em vez de path — também é decisão do dono:** muda o fluxo jurídico de assinatura (link enviado por e-mail deixa de ser clicável direto). A opção (i), feita aqui, reduz o vazamento sem mudar fluxo.

## QA-058 — Bypass de MFA do E2E só vale em desenvolvimento

**Achado CI-19 / FA-12.** `VITE_E2E_BYPASS_MFA=true` marcada por engano no painel da Vercel desligava o segundo fator de **todos** os usuários, inclusive nas rotas de admin, sem aviso.

- Novo `src/lib/e2eBypassMfa.ts`: `bypassMfaAtivo()` = `import.meta.env.DEV === true && valor === 'true'`. As quatro ocorrências (`ProtectedRoute.tsx:24,33` e `MfaGate.tsx:97,107`) passaram a chamar o helper.
- **Não quebrou o E2E:** o Playwright sobe o app com `npm run dev` (`playwright.config.ts:117`), que roda em modo development — `DEV` é `true`. O `VITE_E2E_BYPASS_MFA: 'true'` do `e2e.yml:146` continua funcionando.
- **Prova no bundle de produção:** build com `VITE_E2E_BYPASS_MFA=true` gerou `function SH(){return CH(!1,`true`)}` e `function CH(e,t){return e===!0&&t===`true`}` — o `DEV` foi inlinado como `!1`, então a função devolve `false` em produção.
- Configuração inválida (variável definida fora de dev) agora **grita**: `console.error` na carga do módulo, que vai para o Sentry. Não muda comportamento, só torna o erro visível.
- `VITE_E2E_BYPASS_MFA` documentada no `.env.example` com aviso explícito.
- **Pendente do dono (regra 8):** o gate em `scripts/audit-security-config.mjs`/`deploy.yml` (falhar o build se a variável existir) é arquivo de CI; e conferir `vercel env ls production | grep VITE_E2E_BYPASS_MFA` no painel.

---

## QA-059 — Chave vazada no relatório de auditoria e exceções que envelhecem

**O que estava errado.** `SECURITY_AUDIT_REPORT.md:373` versionava a chave `anon` **real**
(`eyJ…`, `ref` `hncgwjbzdajfdztqgefe`, `exp` 2036) como exemplo do fallback hardcoded que a
P0-008 removeu. O segredo estava no próprio documento que denunciava o segredo.

**Não é rotacionável daqui.** O `ref` do JWT é `hncgwjbzdajfdztqgefe` — projeto **de terceiros**,
não o `frjbfeamybqsejlvmqbl`. A Management API responde
`Invalid project ref: hncgwjbzdajfdtqgefe` com esse `ref` e, com o `ref` correto,
`Your account does not have the necessary privileges to access this endpoint`. Não há chave
de projeto de terceiro para rotacionar; a decisão é do dono do projeto de origem.

**Risco atual = documental, não operacional.** O fallback saiu do código:
`src/integrations/supabase/client.ts:12-13` lê só `import.meta.env.VITE_SUPABASE_URL` /
`VITE_SUPABASE_PUBLISHABLE_KEY` e lança erro no `:20` se faltar. Nenhum arquivo do repo usa a
chave vazada como credencial. Ainda assim ela é uma chave `anon` válida de 2036 sobre outro
projeto — sai do arquivo por higiene, conforme o item (c) da etapa.

**`.gitignore` — glob, não literal.** Era `.env` + `.env.local`; `.env.production` e
`.env.development` (que o Vite carrega e são versionáveis) ficavam de fora. Agora `.env.*` com
`!.env.example`. Confirmado: `git check-ignore` casa `.env.production`, `.env.development.local`
e `.env.local`, e **não** casa `.env.example`.

**`.gitleaksignore` — fingerprint trocado por caminho.** O formato antigo
(`commit:pasta/arquivo:regra:linha`) envelhece por dois lados: qualquer edição muda o offset da
linha, qualquer rebase ou squash muda o commit. O efeito observado é o inverso do pretendido — a
exceção morre em silêncio e o fixture sintético volta a aparecer como vazamento real. As três
entradas foram substituídas por duas exceções **por caminho** (`supabase_snapshot/test_snapshot.py`
e `inventario/ia/grafo-graphify.json`), que valem para todo o histórico do arquivo e não dependem
de offset nem de commit.

**Conferência de que não sobrou segredo real.** `git ls-files | xargs grep` pelo padrão de JWT
sobre todo o repositório devolve três ocorrências, todas sintéticas:

- `e2e/public/api-auth-errors.spec.ts:56` — JWT **expirado** montado no teste;
- `scripts/ai-context/cenarios.mjs:120` — string de fixture do próprio detector de segredos;
- `scripts/supabase_snapshot/test_snapshot.py:431` — header `Bearer …abcdefghijklmnop`.

**Falta (regra 8).** A rodada do gitleaks sobre o histórico (`fetch-depth: 0` no
`gitleaks.yml`) continua vendo a chave nos commits anteriores a este. A remoção do arquivo não
reescreve histórico, e reescrever (`filter-repo` + force-push) é `infra/segredos` — fica para o
dono. O workflow em si não foi tocado.

---

## Etapas de CI/infra/segredo não implementadas por esta sessão (regra 8)

Estas etapas do `04-PLANO.md` **não são código de aplicação** — mexem em workflow, gate
obrigatório de CI, segredo ou arquitetura de infraestrutura. A regra 8 do Fluxo Git reserva essas
mudanças para o dono, então elas ficam abertas, com o diagnóstico pronto, em vez de aplicadas.
Nenhuma foi marcada como concluída no progresso.

### 031 — Auditores de RLS no CI

Não implementada: exige job novo em `.github/workflows/` que roda os auditores de policy contra
um Postgres com as migrations aplicadas. É pipeline + possível custo de runner. O conteúdo dos
auditores já existe; o que falta é o gatilho bloqueante na esteira.

### 057 — Contrato HTTP compartilhado pelas 68 edges

`_shared/contract.ts` já existe e é usado (`createErrorResponse`, `createValidationErrorResponse`
em `:131` e `:153`), e `edgeFunctionsService.ts:45-95` já lê `error.code` string e aninhado. O que
a etapa pede é **tornar obrigatório** por gate de CI que toda edge responda no contrato. Gate
obrigatório + CORS por `EXTRA_ALLOWED_*` = infra e segredo → não aplicado. Uma edge publicada fora
do contrato continua passando despercebida até rodar o auditor manualmente.

### 059(b) — Rodada do gitleaks sobre o histórico

A chave foi removida do HEAD (ver QA-059), mas a rodada com `fetch-depth: 0` continua vendo os
commits anteriores. Resolver exige reescrita de histórico (`filter-repo`) e force-push — proibido
sem o dono. O `.gitleaksignore` agora tem exceção por caminho, o que estabiliza os dois fixtures
sintéticos, mas **não** cobre a chave real do histórico.

### 060 — Ampliar o regex de `audit-security-config.mjs` e o `canonical-sql-diag.yml`

O regex atual não pega todas as formas de segredo embutido, e o `canonical-sql-diag.yml` tolera
falha (`|| true`). Corrigir os dois transforma o job em bloqueante — é o mesmo caso da 057: a
mudança vale, mas o efeito é parar merges. Fica para o dono decidir quando ligar o bloqueio.

### 061 — Job `rls-pre-merge` + branch protection

Job novo em `ci.yml`, configuração de branch protection e a possibilidade de **projeto Supabase de
teste com custo recorrente**. Custo + infra + branch protection: nenhum dos três é decisão minha.

### 058 (gate pendente) — Barrar o bypass de MFA no build

O código já está pronto e provado (ver QA-058): `bypassMfaAtivo()` exige `import.meta.env.DEV`, e o
bundle de produção inlina `DEV` como `!1`. Falta o gate em `scripts/audit-security-config.mjs` e
`deploy.yml` que **falha o deploy** se `VITE_E2E_BYPASS_MFA` existir em produção — mesmo caso: só
o dono liga um bloqueio de deploy.

**Resumo do que está pronto e do que depende do dono:** o risco de vazamento vindo de arquivo do
repositório foi eliminado; o risco vindo do **histórico** e a **obrigatoriedade** dos gates
continuam abertos por decisão de governança, não por falta de implementação.

---

## QA-001..004 - Confirmacao de exclusao: verificacao item a item, nao por suposicao

As quatro etapas estavam marcadas `[~]` sem evidencia. A conferencia mostrou que o trabalho de
outro agente ja as tinha entregado, com uma excecao real que sobrou.

**O que foi verificado, e como.** Nao por "o arquivo existe", mas por presenca e por ausencia:

- `src/components/ui/confirm-dialog.tsx` tem as props do plano e duas extensoes que o uso real
  exigiu: `abertoExterno`/`onAbertoExternoChange` (acao que mora dentro de um menu, sem botao
  proprio para envolver) e `pendente` mantendo o dialogo aberto durante a mutation. O comentario do
  arquivo registra a armadilha que motivou a forma atual: dois `AlertDialog` aninhados faziam o
  clique de confirmacao se perder num dialogo fantasma.
- Teste do componente: **3/3 passed** (`cancelar` nao chama `onConfirm`; confirmar chama uma vez).
- 20 paginas e 17 componentes consomem o componente - mais que as 21 e 12 do plano, porque o padrao
  se espalhou alem da lista original.

**A excecao encontrada.** `PesquisasClimaPage` tinha um ponto de exclusao fora do padrao: o `X` que
remove uma pergunta chamava `removerPergunta.mutate(p.id)` direto no `onClick`. Foi o unico ponto de
exclusao direta que sobrou nas paginas - `grep "onClick=.*mutate"` devolve hoje so criacao, edicao e
mudanca de status, nenhuma exclusao. Passou a usar `ConfirmDialog` com texto que explica o efeito
real (a pergunta sai da pesquisa **e** as respostas ja registradas nela sao descartadas), em vez de
um "tem certeza?" generico.

**Dois casos que pareciam faltar e nao faltavam.** `Turnos` nao usa o componente porque a exclusao
de turno tem confirmacao **em dois passos no mesmo botao** (`DialogoTurno.tsx:244-258`: o botao
troca de rotulo para "Confirmar exclusao" e fica com a tinta de perigo cheia, entao o segundo clique
nunca cai no mesmo alvo do primeiro). `HorasExtras` confirma em `AcoesDaLinha.tsx` com `AlertDialog`
que ja diz "Esta acao nao podera ser desfeita". Trocar os dois por `ConfirmDialog` seria churn de
padrao sem ganho de seguranca - o risco que as etapas atacam (excluir no primeiro clique) ja nao
existe nos dois.

**`tsc` de 70 "erros" que eram 53.** A contagem por linha conta continuacao de mensagem: uma unica
falha em `MedidaFormFields.tsx` ocupa 23 linhas. Contando `error TS`, sao **53**, todos herdados e
nenhum em `PesquisasClimaPage`. Fica o alerta para nao confundir o numero de linhas com o de erros.

---

## Fechamento de 04/12/2026 — o que sobrou aberto e por que

O bloco anterior fechou as 42 etapas que estavam `[~]` e nao eram de regra 8. Restaram **8**, e
todas as 8 estao travadas por decisao que nao e de engenharia: tres dependem de uma escolha de
negocio e cinco de um gate de governanca. Nenhuma tem codigo faltando.

**Correcao de rota registrada.** Ao abrir este bloco eu escrevi 9 migrations novas de RLS
(`20261204…`) para as etapas 018-026 pensando que o trabalho nao existia. O trabalho **existia**:
`20261203210000` a `20261203220000`, ja no LOTE 8 do `canonical-migrations.yml`, com sidecars e
validacao. Comparei os pares: a versao do outro agente era melhor que a minha (usa `pode_gerir_pessoas`
na 026 em vez de `pode_gerir_rh`, preservando o acesso do `gestor` que usa a tela hoje). Apaguei as
minhas duplicatas antes de qualquer commit e mantive o que ja estava. A licao vale para o proximo
agente: procurar a migration pelo **assunto** (`ls supabase/migrations | grep rls_por_empresa`), nao
pelo numero da etapa.

### Decisao de negocio — dependem de uma escolha do dono

**029 — convencao de vinculo login-colaborador e `sou_o_colaborador()`.**
O sistema tem hoje dois caminhos de vinculo (`profiles.id` e `colaboradores.user_id`) e a funcao
`sou_o_colaborador()` le um deles. Escolher qual e a fonte de verdade muda o portal do colaborador
inteiro; nao e decisao de engenharia. Depois da escolha, o conserto e pequeno.

**043 — biometria: parar de usar modelo de conversa como verificacao.**
Exige decidir se a empresa vai usar biometria real (fornecedor pago, LGPD de dado biometrico) ou se
a tela sai do produto. Enquanto nao houver a decisao, o codigo fica como esta — e esta registrado
como risco no `04-PLANO.md`.

**044 — base legal e DPA para envio de biometria/documento ao provedor de IA.**
Tres perguntas de LGPD/contrato que so o dono responde: qual a base legal, o provedor aceita DPA, e
o dado pode sair do pais. Sem essas respostas nao se escreve politica nem se liga o fluxo.

**046 — mascarar as ~309 linhas antigas em claro de `auditoria_logs`.**
A migration `20261203300000` mascara a partir de agora, mas as ~309 linhas ja gravadas continuam em
claro. O `UPDATE` de backfill e **destrutivo e irreversivel** — apago o valor original de trilha de
auditoria. Uma linha de aviso e insuficiente aqui: precisa do "confirma?" explicito.

**050 — cifrar CPF ou manter mascarado.**
Cifrar permite recuperar o CPF (uso em folha, eSocial) ao custo de gerenciar chave; mascarar e mais
simples e fecha o dado de vez. A escolha muda o que o sistema consegue fazer depois.

**056(a) — registro de acesso a PII no servidor.**
Depende da 052 (projecao de PII por papel), que ja esta migrada mas nao aplicada. A 056(b) — token de
assinatura fora da URL — ja esta fechada e commitada.

### Governanca — regra 8, so o dono liga

**058 (gate) e 059(b).** O codigo da 058 esta pronto e provado (o bundle de producao inlina `DEV`
como `!1`), falta o gate que **falha o deploy**; a 059(b) exige reescrita de historico com
`filter-repo` e force-push. Os dois param merge ou alteram historico — nao decido isso sozinho.

### Banco — replay da RPC de rate limit retirado (12/12/2026)

**`20261211190000_replay_atomic_rate_limit_rpc.sql` bloqueava o pipeline inteiro.** O arquivo dizia
reaplicar uma RPC que "nunca rodou em produção". A premissa era falsa, provado ao vivo:

- o ledger canônico tem `20260724120001_atomic_rate_limit_rpc`;
- `public.edge_rate_limit_check(text,integer,integer,bigint)` existe em produção **com** o corpo atômico
  (`pg_advisory_xact_lock`, pos. 1077 do `pg_get_functiondef`), `SECURITY DEFINER`,
  `search_path = pg_catalog, public, pg_temp` e grants corretos (`anon`/`authenticated` = false,
  `service_role` = true);
- logo o replay era no-op — e no-op **errado**: redefinia a mesma assinatura **sem** o
  `DEFAULT NULL` de `p_now`, e `CREATE OR REPLACE` não pode remover default de função existente.

Resultado: o dry-run do `canonical-migrations.yml` morria em
`psql:/tmp/.../20261211190000_replay_atomic_rate_limit_rpc.sql:74: ERROR: cannot remove parameter defaults
from existing function` e, como o lote é uma transação só, **nenhuma** das migrations enfileiradas
aplicava. Migration e sidecar retirados do repositório e da lista fechada; o conteúdo continua
recuperável em `814b2ec173`.

Regra que fica para quem escrever replay de função já existente: preservar assinatura **e** defaults
(`DEFAULT NULL` inclusive), senão o replay vira bloqueio de todo o lote.

### Banco — transação própria dentro de migration quebrava a atomicidade do lote (12/12/2026)

Sete migrations do lote atual abriam e fechavam transação própria (`BEGIN;` … `COMMIT;`): 20261209130100,
20261209131500, 20261209140000, 20261210010000, 20261210020000, 20261210030000 e 20261210040000.
Num lote cujo contrato é "uma transação só", o `BEGIN` interno só emite
`WARNING: there is already a transaction in progress` e o `COMMIT` interno **commita a transação do
lote** — daí em diante cada arquivo roda em autocommit e o `ROLLBACK` final não desfaz nada.

Provado num banco sombra (`public.ecr.aws/supabase/postgres:17.6.1.159`) restaurado do dump de schema do
canônico: depois de rodar o lote com o `ROLLBACK` final, `public.config_retencao` e
`trg_folha_itens_bloquear_pos_pagamento` continuavam criados. Depois de remover as linhas `BEGIN;`/`COMMIT;`
dos 7 arquivos, o mesmo lote (32 migrations) roda e o `ROLLBACK` deixa o banco sem nenhum artefato.

Por isso o step "Simular todas as mudanças no schema real e reverter" não revertia: o dry-run vinha
gravando de verdade no canônico. As linhas transacionais foram removidas (nenhum dos 7 arquivos usa
`CREATE INDEX CONCURRENTLY`, `VACUUM` ou outra instrução que exija transação própria) e o step de staging
ganhou guarda que reprova qualquer migration do lote com `BEGIN;`/`COMMIT;` no nível de topo.

Medição viva do canônico em 12/12/2026 confirma que nada vazou: `config_retencao`, `rubricas_catalogo` e
`trg_folha_itens_bloquear_pos_pagamento` continuam **ausentes** lá — os commits parciais só aconteceram se o
dry-run chegasse até o fim do arquivo, e todos os runs desde 11/12 morreram antes.

Regra que fica: migration do lote canônico não abre transação própria. Quem precisa de
`CREATE INDEX CONCURRENTLY` pede um lote dedicado, não um `BEGIN;`/`COMMIT;` no meio do arquivo.

## Resgate das migrations versionadoras de orfaos (20260912141000, 20261203200500, 20261209200000)

**O que estava perdido.** Tres migrations de reconciliacao de DDL existiam so em branches de outros
agentes (`claude/chore-versiona-migrations-orfas-261212-0050` e derivadas) e nunca chegaram na `main`.
Nenhuma delas cria algo novo no canonico - o valor delas e o replay: banco novo, preview e recuperacao
de desastre.

**Prova estatica de que o replay hoje aborta.** `20260912143019_p0_views_revoke_public.sql:8-28` e
fail-closed: exige 42 views em `expected_views` e faz `RAISE EXCEPTION` se qualquer uma faltar. Das 42,
tres nao sao criadas por nenhuma migration da `main` (`dp_audit_log_colaborador`, `dp_security_advisors`,
`dp_slow_queries`); `20260912141000` cria exatamente essas tres. Sem ela o `canonical-migrations.yml`
aborta antes de chegar no lote de 2026. Alem disso `20261209130000_indices_fks_sem_indice.sql:50` falha
com `relation "public.dp_user_roles" does not exist`, e `dp_user_roles` tambem nasce ali.

**Medicao ao vivo no canonico (antes do resgate, canal `mcp_query_sql`).** Tudo ja existe em producao,
logo as tres migrations sao no-op no canonico:

| Objeto                                                                                                         | Estado no canonico                                                                                                    |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `dp_user_roles`, `dp_data_catalog`, `dp_audit_config`, `dp_environments`, `dp_backup_runbook`, `dp_mcp_config` | 6/6 tabelas (`relkind='r'`)                                                                                           |
| `dp_audit_log`                                                                                                 | particionada (`relkind='p'`)                                                                                          |
| `dp_audit_log_colaborador`, `dp_audit_log_rh`, `dp_security_advisors`, `dp_slow_queries`                       | 4/4 views (`relkind='v'`)                                                                                             |
| 6 funcoes orfas (medidas, rate limit, cron de ferias) + `medidas_analytics_reincidencia`                       | 6/6 + 1                                                                                                               |
| triggers `trg_medida_aplicada_integrar` e `trg_medida_esocial_aplicada`                                        | 2/2, com o tgname canonico (a migration usa `CREATE OR REPLACE TRIGGER` com o nome do canonico, nao o nome da funcao) |
| event trigger de `rls_auto_enable()`                                                                           | ja ligado, sob o nome `ensure_rls` - o guard da migration procura por `evtfoid`, entao nao duplica                    |
| 34 colunas orfas nas 13 tabelas                                                                                | 34/34 presentes                                                                                                       |
| ACL de `aplicar_medida_folha_ponto`, `enfileirar_esocial_medida_disciplinar`, `medidas_analytics_reincidencia` | ja sem `anon`, com `authenticated` + `service_role`                                                                   |

**Decisao sobre `20261209200100_versiona_mcp_query_sql`.** Fica fora: a `main` ja cria a versao
endurecida (somente-leitura, `transaction_read_only`) em `20261210233000_mcp_query_sql_somente_leitura.sql:45`,
que roda depois e substitui. Trazer a versao antiga so reintroduziria o corpo permissivo no historico.

**Lista fechada (regra 8).** Este PR tambem insere as tres na lista fechada do `canonical-migrations.yml`,
entao o merge ja as enfileira para o proximo `mode=apply` da `main`. Como sao no-op no canonico (todos os
objetos medidos ao vivo ja existem), nao ha risco de drift: o valor delas e o replay em banco novo/preview.

### Consolidacao: tres PRs concorrentes, um so com o melhor de cada

O resgate de `20261209200000` existia em **duas versoes divergentes** em branches de agentes
diferentes (`claude/chore-versiona-migrations-orfas-261212-0050` = #1419 e
`claude/feat-resgate-orfas-dump-261214-0045` = #1421). O blob de #1419 tem o `CREATE OR REPLACE
FUNCTION medidas_analytics_reincidencia` **do dump de 31/07**; a `main` ja tem versao mais nova
(`20261210060000_medidas_analytics_reincidencia_tenant_scope.sql`). Aplicar #1419 em producao
**reverteria** essa funcao para o corpo antigo - regressao real, nao hipotetica.

Decisao: este PR fica com o **melhor de cada**:

| Arquivo                                                        | Versao adotada        | Por que                                                                                                |
| -------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------ |
| `20260912141000_versiona_orfas_dp_tabelas_views.sql` + sidecar | #1419 (unica que tem) | cria as 3 views que a assertion fail-closed de 20260912143019 exige                                    |
| `20261203200500_versiona_colunas_orfas.sql` + sidecar          | identicas nas duas    | -                                                                                                      |
| `20261209200000_versiona_funcoes_orfas.sql` + sidecar          | **#1421**             | remove o `CREATE` de `medidas_analytics_reincidencia` (evita a regressao) e mantem o REVOKE/GRANT dela |

As branches das duas PRs ficam intactas (regra de multi-agente): a consolidacao acontece aqui, e as
duas devem ser fechadas sem merge depois que este PR entrar.

### Trabalho de outros agentes identificado na auditoria e NAO incorporado (fora de escopo deste PR)

Auditoria byte a byte (blob SHA) das 2.455 branches remotas contra a `main`, em 16/12/2026: 2.283
branches identicas, 48 com 198 arquivos realmente exclusivos. O que sobrou depois da triagem, com
ponteiro exato para nao se perder:

| Item                                                                                                                         | Estado medido                                                                                                                                                                                                                                                                                              | Encaminhamento                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261207110000_holerite_distribuicoes_tentativas` (+ `.verify`)                                                             | blob `29fedd7633`/`74fe52d627`; coluna `holerite_distribuicoes.tentativas` **ausente** no canonico e nao criada por nenhuma migration da `main`; a edge `distribuir-holerites/index.ts:293,320,385` compensa hoje sem a coluna                                                                             | feature QA-240 (retentativa de holerite com teto) incompleta: exige coluna + indice + mudanca da edge na mesma PR. DDL, regra 8                                                                                                                          |
| `20261210040000_ponto_rep_vincular_lote` (+ `.verify`)                                                                       | blobs `bc87054eba`/`786171e716`; `public.ponto_rep_vincular_lote(jsonb)` **ausente** no canonico; nenhum arquivo da `main` chama a funcao                                                                                                                                                                  | etapa 243 parte 2/2 incompleta: a funcao so serve com a edge de `ponto_rep` trocando N updates por 1 chamada. DDL, regra 8                                                                                                                               |
| `20261210051000_trigger_detectar_fraude_ponto`                                                                               | fora da `main`; **gap vivo em producao confirmado ao vivo em 16/12/2026**: `public.detectar_fraude_ponto(uuid,uuid,numeric,numeric,timestamptz)` existe, `public.security_alerts` tem 0 linhas, nenhum trigger `%fraude%` em `batidas_ponto` e nenhuma funcao `trg_detectar_fraude_ponto`                  | coberto pela PR aberta #1365. Deteccao de "velocidade impossivel" existe desde 31/08/2026 e nunca foi acionada: `SegurancaPage`/`AdminSecurityPage`/`securityService` funcionam, mas o alerta `PONTO_VELOCIDADE_IMPOSSIVEL` nunca e gerado. DDL, regra 8 |
| `20261205100100_drop_indices_duplicados_ponto`                                                                               | fora da `main`; **superada, nao reabrir**: os 5 indices verificados continuam no canonico e o ganho seria marginal de escrita. `DROP INDEX CONCURRENTLY` nao e suportado dentro do pipeline transacional e `DROP INDEX` comum nao bloqueia leitura, entao nao ha ganho de seguranca nem de disponibilidade | familia de indices coberta por #1407 (mergeada na `main`) e pela #1357; encerrar como superada                                                                                                                                                           |
| `20261212010000`/`020000` premiacoes                                                                                         | fora da `main`                                                                                                                                                                                                                                                                                             | coberto pela PR aberta #1439                                                                                                                                                                                                                             |
| `20261212021500_revoke_execute_trigger_profiles`                                                                             | fora da `main`                                                                                                                                                                                                                                                                                             | coberto pela PR aberta #1434                                                                                                                                                                                                                             |
| `quotaBanco.ts` + teste, `corsAmbiente.test.ts`, `ESocialAIInsights.tsx`, `metabaseService.ts`, 13 assets `src/assets/banks` | obsoletos confirmados por contrato                                                                                                                                                                                                                                                                         | substitutos na `main` sao superiores (`tetoBancoHoras.ts`, `originSecurity.test.ts`, remocao deliberada dos mocks #471 e da secret key no bundle #1004, decisao em `src/lib/bankBrand.ts:16`)                                                            |

Nao ha regressao hoje por causa desses dois primeiros itens: nenhuma funcionalidade da `main` os usa.
Sao features pela metade de outra sessao, nao perda de trabalho ja entregue.

## QA-229 ? A trilha de auditoria canonica e `audit_log_unified`, medida em producao

**Decisao:** a trilha oficial de auditoria do sistema e `public.audit_log_unified`. Toda escrita nova de
auditoria vai para ela; as tabelas antigas continuam existindo apenas como origem do gatilho de
encaminhamento (nada e apagado nesta etapa). Os logs de telemetria do front (`source_table` =
`frontend_logs`/`app`) dividem a mesma tabela e **nao** sao auditoria de negocio ? a separacao por
retencao/tabela e trabalho subsequente, com aval do dono.

**Medicao feita em producao** (`frjbfeamybqsejlvmqbl`, somente leitura, 13/12/2026):

- `audit_log_unified`: **42.030** linhas, de **19/06/2026** a **12/12/2026**.
- Por origem: `frontend_logs` 33.457 (79,6%), `app` 6.615, `audit_log` 1.318 (= 100% das 1.318 linhas de
  `audit_log`), `auditoria_logs` 603 (de 636), `ferias_audit_log` 26, `premiacoes_auditoria` 11.
- Ultimos 90 dias: `frontend_logs` 33.301, `app` 6.424, `audit_log` 1.037, `auditoria_logs` 559.
- Contagem direta das candidatas: `audit_log` 1.318 ? `auditoria_logs` 636 ? `audit_log_unified` 42.030 ?
  `dp_audit_log_2026_12` 12 ? `audit_logs`, `auditoria`, `folha_auditoria`, `ponto_auditoria`,
  `trilha_auditoria_ponto` com **0** linhas.
- **Gatilho de encaminhamento**: `trg_fwd_audit_unified` existe em 11 tabelas (`audit_log`, `audit_logs`,
  `auditoria`, `ferias_audit_log`, `folha_auditoria`, `folha_eventos_auditoria`, `ponto_auditoria`,
  `ponto_auditoria_fraude`, `premiacoes_auditoria`, `provisao_auditoria`, `trilha_auditoria_ponto`),
  chamando `fwd_to_audit_unified()` (SECURITY DEFINER). E o que explica as 42 mil linhas: as tabelas de
  origem sao diarios de escrita, e a consolidacao ja acontece no banco.
- **Leitura**: RPC `search_audit_unified` e a Central de Auditoria do front
  (`src/components/**/centralAuditoria`), que ja trata as duas formas de linha (antiga e nova).
- **Escrita**: 29 Edge Functions escrevem `audit_log` para eventos regulatorios nao-repudiaveis
  (`fechar-folha`, `gerar-guias`, `relatorio`, ...); o `loggerService` grava telemetria pela RPC
  SECURITY DEFINER que alimenta `audit_log_unified`.

**Por que nao eleger `audit_log`:** ela tem 1.318 linhas e ja e encaminhada inteira para a unificada ?
eleger-la seria eleger o diario de origem, nao a consolidacao. **Por que nao eleger
`audit_log_unified_archive`/`_falhas`:** sao destino de arquivamento/falha do encaminhamento, nao de
escrita viva.

**Regra que passa a valer:** nova escrita de auditoria de negocio ? `insert` na tabela de dominio que ja
tem `trg_fwd_audit_unified` (ou, sem tabela de dominio, RPC `registrar_auditoria`); leitura de auditoria ?
`search_audit_unified`. Nenhuma tabela e dropada, truncada ou migrada nesta etapa.
