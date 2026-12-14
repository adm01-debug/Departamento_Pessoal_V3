# O que falta no sistema — 14/12/2026

Levantamento exaustivo do que está criado mas não entregue em `adm01-debug/Departamento_Pessoal_V3`.
Fecha o ciclo aberto pela auditoria técnica de 28/11 (`docs/auditoria/AUDITORIA_TECNICA_2026-11-28.md`,
nota ponderada **4,9/10**) com o que foi medido ao vivo em 13 e 14/12: código, banco de produção, CI e deploy.

**Lista item a item:** [`itens.csv`](./itens.csv) — 163 linhas, uma por pendência, com `onde` e `evidencia` em cada uma.

> **Regra desta pasta:** nada aqui é estimativa. Todo número veio de contagem, query ou log executado nesta
> sessão, e cada linha do CSV carrega a evidência que a sustenta. Onde não houve como verificar, está escrito
> "NÃO VERIFICADO" com o motivo.

---

## 1. Resumo em uma tela

| | |
|---|---|
| **Itens pendentes** | **163** |
| Dependem de decisão ou acesso do dono | **29** |
| Podem ser resolvidos por agente sem o dono | **134** |
| Checks obrigatórios vermelhos na `main` | **4 de 12** — nenhuma PR mergeia pelo caminho normal |
| Funcionalidades de ponta a ponta verificadas | **20 de 20** (`inventario/estado/funcionalidades.json`, 0 regressões) |
| Telas no sistema | 117 telas · 123 URLs · 97 itens de menu |
| Banco de produção | 413 tabelas · 702 policies · **0 tabelas sem RLS** · 478 funções (341 SECURITY DEFINER) · 481 triggers · 119 MB |
| Edge Functions | 68 no repositório, **7 sem nenhum chamador** |

O sistema **não está quebrado**: as 20 funcionalidades centrais (admissão, folha, holerite, rescisão, férias,
afastamentos, eSocial, ponto, CNAB/PIX, recrutamento, backup, MFA, gov.br) foram verificadas ponta a ponta e
passaram. O que falta é outra coisa: **peças construídas que nunca foram plugadas** e **um portão de qualidade
travado** que impede qualquer entrega nova de sair.

---

## 2. Por tipo

| Tipo de pendência | Itens | O que significa para o negócio |
|---|---:|---|
| `tabela-orfa` | 65 | Tabela existe no banco, está vazia e ninguém lê nem escreve nela |
| `codigo-orfao` | 36 | Arquivo escrito e nunca ligado ao sistema — trabalho pago que não chegou na tela |
| `rls-sem-policy` | 23 | RLS ligada sem nenhuma regra: tabela inacessível pelo app ou dependente só de função privilegiada |
| `rota-sem-menu` | 12 | Tela pronta que não aparece no menu — só se chega por link interno ou URL digitada |
| `edge-sem-chamador` | 7 | Função de servidor publicada que nenhum botão do sistema chama |
| `rls-sem-empresa` | 7 | Policies que não filtram por empresa — risco de uma empresa ver dado da outra |
| `ci-vermelha` | 4 | Check obrigatório reprovando: trava 100% dos merges |
| `teste-quebrado` | 3 | Arquivo de teste falhando já na `main`, não quebrado por PR aberta |
| `dado-vazio` | 3 | Tabela de domínio sem carga: o cadastro não tem de onde puxar a opção |
| `infra` | 2 | Segredo ausente e merges por bypass — decisão e acesso do dono |
| `ledger` | 1 | Registro de migrations não bate com o repositório |

## 3. Por área

| Área | Itens |
|---|---:|
| Plataforma | 51 |
| Auditoria e LGPD | 18 |
| Front e UI | 15 |
| Folha | 14 |
| Segurança e acesso | 14 |
| Cadastro de pessoas | 9 |
| Integrações | 8 |
| Ponto | 8 |
| Recrutamento | 6 |
| CI e deploy | 6 |
| Benefícios | 4 |
| Férias e afastamentos | 3 |
| Desempenho | 3 |
| eSocial | 2 |
| SST | 2 |

## 4. Por situação

| Situação | Itens |
|---|---:|
| Vazia e sem uso | 65 |
| Risco de acesso | 23 |
| Bloqueado — decisão do dono | 21 |
| Tela sem porta de entrada no menu | 12 |
| Só relatório — barril de reexport | 9 |
| Risco de vazamento entre empresas | 7 |
| Só relatório — peça de apoio | 6 |
| Pronto para ligar | 6 |
| Check obrigatório vermelho | 4 |
| Quebrado na main | 3 |
| Vazio em produção | 3 |
| Aguardando o dono | 2 |
| Ligado — PR aberta aguardando o dono | 1 |
| Divergência confirmada | 1 |

---

## 5. O que mais pesa no negócio

### 5.1 O portão de qualidade está travado — e ninguém entrega nada pelo caminho certo

Dos 12 checks obrigatórios da `main`, **4 estão vermelhos**. Enquanto isso durar, toda PR fica `blocked`,
e a única forma de mergear é o bypass do ruleset. **Em 13/12 isso aconteceu 17 vezes** — a PR #1556 foi
mergeada com *todos* os checks vermelhos.

| Check | Causa raiz | Quem resolve |
|---|---|---|
| `Integridade do banco canônico (live)` | `ci.yml:613` lê `secrets.SUPABASE_DB_URL_READONLY`, que **não existe**. Vermelho nos 6 últimos commits da `main`. A mensagem de erro imprime o nome errado (`SUPABASE_DB_URL`), o que esconde a causa | **só o dono** — criar o segredo |
| `Config de segurança (E-077, estático)` | O E-077 passa (`✅`). Quem reprova é o `audit-migration-style.mjs` nas linhas 18/31/43/55 da migration `20261214120000_rls_selfservice_holerite_exames.sql` | PR #1582 (aberta) |
| `Lint` | **Duas causas empilhadas:** `react-hooks/exhaustive-deps: 1 > 0` no ratchet (vindo de `src/hooks/useFeriasCursor.ts`) **e** `migration 20261211190000 sem sidecar .verify.sql` | PR #1580 **e** #1583 — nenhuma das duas sozinha deixa verde |
| `Unit Tests` | 4 arquivos de teste quebrados na `main`: `Test Files 4 failed | 954 passed | 1 skipped (959)` | PR #1581 cobre 1 dos 4 |

**Prova de que as duas PRs do `Lint` são necessárias juntas** — rodada local num tree `origin/main` + os dois commits:

```
### lint:ci                  -> rc=0
### audit:ratchet-any        -> rc=0   baseline=1, atual=0, -1
### audit:ratchet-warnings   -> rc=0   Orçamento de warnings OK
### audit-migration-sidecar  -> rc=0   OK — nenhuma migration nova sem .verify.sql
```

Sem o sidecar, na `main`: `::error::migration 20261211190000_... sem sidecar` · `1 migration(s) cobrada(s) sem prova de verificacao`.
O log da #1583 sozinha não tem nenhuma linha `[audit-sidecar]` — ela morre antes, no ratchet.

### 5.2 O registro de migrations mente — e isso já foi provado duas vezes

O inventário do próprio repositório marca `ledger_defasado`: **1.239 de 1.484 migrations do repo estão
registradas (16,5% de diferença)**. A conferência ao vivo confirma e mostra o pior caso:

- Ausentes do ledger: `20261211190000`, `20261214140000`, `20261214150000`, `20261214160000`
- **Mas** a tabela `folha_do_colaborador`, criada pela `20261214160000`, **existe em produção** (count = 1), e a
  policy `folhas_pagamento_self_read` também existe.

Ou seja: **DDL foi aplicado sem registro**. É exatamente o que o `AGENTS.md §5` avisa ("ledger não prova DDL:
exija o sidecar `.verify.sql`"). O efeito prático: ninguém consegue dizer, olhando o ledger, qual é o estado real
do banco — e uma migration reaplicada por engano pode derrubar dado.

### 5.3 Dinheiro parado em código que nunca chegou na tela

Varredura de alcançabilidade a partir de `src/main.tsx`: **2.297 arquivos em `src/`** (1.330 de produção,
967 de teste), **1.294 alcançáveis**. **36 arquivos de produção nunca são importados por nada que roda.**

Entre eles, peças que custaram trabalho real:

| Arquivo | Linhas | Por que está parado |
|---|---:|---|
| `src/mocks/gestaoMock/dados.ts` | 2.082 | Mock de demonstração preservado de propósito (commit `23e564bc`) — ligar é decisão do dono |
| `src/services/dominioService.ts` · `dominioAlterdataService.ts` | — | Integração com Domínio/Alterdata sem credencial decidida |
| `src/services/automacaoService.ts` | — | Automação (WhatsApp) sem decisão de ativar |
| `src/lib/useTracing.ts` · `tracedService.ts` | — | Observabilidade pronta, nunca plugada |
| `src/components/notifications/NotificationItem.tsx` · `NotificationList.tsx` | — | **Feature viva e roteada** (`/notificacoes`), componentes prontos, não usados pela página |
| `src/services/encryptionService.ts` | — | Criptografia pronta, sem ponto de uso |
| `src/calculators/folhaCompleta.ts` | — | Calculadora de folha paralela à que roda hoje |

Além do código: **7 Edge Functions publicadas sem nenhum chamador** — `cnab-remessa`,
`emprestimo-consignado`, `ingest-ponto-rep`, `metrics`, `pix-lote`, `tabelas-dominio`, `warmup`. Quatro delas
(`cnab-remessa`, `pix-lote`, `emprestimo-consignado`, `ingest-ponto-rep`) são **funções de dinheiro e de ponto**:
o servidor sabe fazer, mas nenhum botão do sistema manda fazer.

### 5.4 Risco de acesso ainda aberto no banco

Boa notícia primeiro: **0 tabelas sem RLS** em 413. E a única policy que toca `anon` —
`admissao_tokens.anon_select_own_token_via_header` — é proposital e bem fechada
(`token_hash = encode(digest(header x-admissao-token,'sha256'),'hex')`).

O que sobra:

- **23 tabelas com RLS ligada e nenhuma policy.** Inclui `cnab_sequencias`, `colaboradores_pin`,
  `colaboradores_pin_origem` e todas as partições `dp_audit_log_2026_07..12` / `2027_01..02` / `default`.
  Efeito: ou a tabela fica inacessível pelo app, ou o acesso depende inteiramente de função `SECURITY DEFINER` —
  e há **341 delas** no banco.
- **7 tabelas cujas policies não filtram por `empresa_id`:** `audit_log_unified`, `audit_log_unified_archive`,
  `fila_processamento`, `idempotency_keys`, `premiacoes_cenarios_simulacao`, `query_telemetry`, `user_empresas`.
  Com 2 empresas cadastradas hoje isso é risco teórico; na terceira vira incidente.

### 5.5 Cadastros que não têm de onde puxar a opção

| Tabela | Linhas em produção | Efeito na tela |
|---|---:|---|
| `cbo` | **0** | Cadastro de cargo sem lista de ocupações |
| `cnae` | **0** | Cadastro de empresa sem lista de atividade econômica |
| `esocial_eventos` | **0** | Nenhum evento de eSocial gerado até hoje |
| `feriados` | 28 | ok |
| `colaboradores` | 16 | ok |
| `empresas` | 2 | ok |
| `folhas_pagamento` | 5 | ok |
| `asos` | 6 | ok |
| `sst_incidentes` | 2 | ok |

As 65 tabelas órfãs (0 linhas, não citadas em função/view, nenhum `.from()` no front) incluem domínios inteiros
nunca carregados: `paises`, `nacionalidades`, `tipos_visto`, `tipos_deficiencia`, `motivos_afastamento`,
`faixas_inss`, `faixas_irrf`, `parametros_fiscais`, `catalogo_infracoes`, `categorias_trabalhador`.

### 5.6 Telas prontas sem porta de entrada

12 rotas protegidas existem, funcionam e **não aparecem no menu lateral**: `/avaliacao/ninebox-preview`,
`/backup`, `/beneficios/novo`, `/colaboradores/novo`, `/design-system`, `/empresas/novo`,
`/ferias/programacao`, `/folha/calcular`, `/notificacoes`, `/perfil`, `/ponto/kiosk`, `/seguranca`.

Parte é esperado (`/colaboradores/novo` é alcançado pelo botão da listagem). Mas `/backup`, `/seguranca` e
`/notificacoes` são telas que o usuário precisaria achar sozinho.

---

## 6. O que já foi corrigido nesta rodada

Três achados da auditoria de 28/11 foram executados e mergeados:

| # | Achado | O que mudou | Prova |
|---|---|---|---|
| 1 | IRRF de férias, 13º e guias usava a tabela de **2024** | Passou a importar `calcIRRF` de `../_shared/irrf.ts` | PR #918 · `40826cb9` · férias sobre salário 4.000: R$ 415,34 → **R$ 122,45**; 4 testes passando |
| 2 | 3 brechas de escalada de acesso | Migration `20261129140000_fecha_escalada_role_display_lockout.sql` + sidecar | PR #920 · `82a8817c` · **presente no ledger** — aplicada em produção |
| 3 | Logger quebrado + QueryClient duplicado | `auth.getSession` solto em `loggerService.ts:188` corrigido; `QueryProvider.tsx` desduplicado | PR #919 · `52bf51f6` · 2 testes de regressão |

---

## 7. PRs abertas desta rodada

| PR | O que faz | CI | Estado |
|---|---|---|---|
| [#1577](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1577) | Liga o gerador de eventos de SST (CAT e ASO) ao hook, à página e ao botão | 16 verdes / 4 vermelhos herdados | Aguardando o dono |
| [#1580](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1580) | Tira o warning de hooks de `useFeriasCursor.ts` que trava o ratchet | 3 vermelhos herdados | Aberta |
| [#1581](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1581) | Corrige o contrato de tooltips em `TooltipGraficoRegua.test.tsx` (34 → 35) | 14 verdes / 3 vermelhos | Aberta |
| [#1582](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1582) | Comentário `allow-silent-drop` nos 4 DROP POLICY — **deixa o E-077 verde** | 15 verdes, só o `live` vermelho | Aberta |
| [#1583](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1583) | Sidecar `20261211190000_replay_atomic_rate_limit_rpc.verify.sql` (6 asserções) | 14 verdes / 4 vermelhos herdados | Aberta |

Nenhuma foi mergeada. **Todas são `mergeable: true` e `state: blocked`** pelos 4 checks vermelhos herdados da
`main` — não por defeito próprio. Mergear exigiria o bypass do ruleset, que o `AGENTS.md §7.7-7.8` não autoriza
sem palavra do dono.

O sidecar da #1583 prova o RPC de rate limit contra o banco real: assinatura canônica, `pronargdefaults = 1`,
`md5(prosrc) = 530408da5de3ebbad25db1befec20601`, `prosecdef` + `search_path`, retorno `jsonb` e
`public.rate_limits` com RLS. Todas as seis conferidas ao vivo e batendo.

---

## 8. Método — e o que não deu para verificar

**O que foi executado nesta sessão:**

- Varredura de alcançabilidade em `src/` a partir de `src/main.tsx` e `src/setupTests.ts`
- `npx tsc --noEmit` (rc=0) · `npx tsc --noEmit -p tsconfig.tests.json` (rc=0) · `npm run build` (`✓ built in 3.46s`)
- `eslint` nos arquivos tocados (0 erros) · `vitest` nos arquivos tocados e nos 4 quebrados
- Contagem de linhas, `pg_policies`, `pg_proc` e ledger no projeto canônico `frjbfeamybqsejlvmqbl` — **só leitura**
- `gh api` para ruleset, checks obrigatórios, logs de job e estado de PR

**NÃO VERIFICADO, com motivo:**

| Item | Por quê |
|---|---|
| Existência dos segredos de Actions | `gh api .../actions/secrets` e `.../environments` são **bloqueados pelo proxy desta sessão (403)** |
| Comportamento em tela das 12 rotas sem menu | Exigiria sessão autenticada em produção; não foi aberta |
| Se as 7 Edge Functions sem chamador estão publicadas no projeto | O inventário mede o repositório, não o deploy; `publicadas` vem `null` em `banco.json` |
| Conteúdo das 65 tabelas órfãs em outras empresas | Só há 2 empresas cadastradas; conclusão vale para o estado atual |

**Crescimento desde 28/11** (auditoria anterior → `banco.json` de 12/12 → contagem ao vivo de 14/12):
tabelas 401 → 413 · policies 651 → 702 → **706**. O banco continua crescendo enquanto o portão de qualidade
está travado.

---

## 9. Como ler o `itens.csv`

| Coluna | Conteúdo |
|---|---|
| `id` | `DP-0001`..`DP-0163` |
| `area` | Área de negócio (Folha, Ponto, eSocial, Segurança e acesso, …) |
| `tipo` | Classe da pendência (ver seção 2) |
| `situacao` | Em que ponto está (ver seção 4) |
| `item` | O que falta, em uma frase |
| `onde` | Arquivo, tabela, rota ou workflow exato |
| `evidencia` | Comando, query ou log que sustenta a linha |
| `depende_do_dono` | `sim` = precisa de decisão, acesso ou credencial do dono |

Filtrar por `depende_do_dono=sim` dá as **29 linhas** que nenhum agente resolve sozinho.
