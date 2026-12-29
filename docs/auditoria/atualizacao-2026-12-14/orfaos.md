# Órfãos de `src/` — varredura de 14/12/2026

> **Fechado em 23/12/2026.** As PRs #1577 e #1585 mergearam, o deploy está confirmado em produção e o
> re-scan na `main` fecha os nove itens ligados. Ver "Fechamento em 23/12" na seção Re-scan.

Arquivos de `src/` com `export` e **inalcançáveis** a partir de `src/main.tsx` e `src/setupTests.ts`.
Barril que só re-exporta **não conta como uso**. Inclui ilhas (órfão importado só por órfão) e arquivo
usado só por teste.

Complementa [`README.md`](./README.md) (tipo `codigo-orfao` no `itens.csv`) com o veredicto por arquivo.

## Números

|                       | `main` 14/12 (`1263954e`) | +PR #1577 | +PR #1585 | **`main` 23/12 (`75df8bd8`)** |
| --------------------- | ------------------------: | --------: | --------: | ----------------------------: |
| Arquivos em `src/`    |                     2.295 |     2.297 |     2.296 |                         2.354 |
| Produção              |                     1.330 |     1.330 |     1.330 |                         1.356 |
| Teste                 |                       965 |       967 |       966 |                           998 |
| Alcançáveis           |                     1.293 |     1.294 |     1.301 |                     **1.332** |
| **Órfãos com export** |                    **36** |        35 |        28 |                        **23** |

**Por pasta (36 originais):** `mocks/gestaoMock` 4 · `mocks/layoutMock` 4 · `components/notifications` 3 ·
`components/ui` 3 · `components/auth` 2 · `services` 6 · `hooks` 2 · `lib` 2 · demais 1 cada.

**Categorias:** A 15 → **3** · B 7 · C 6 · D 9. Nove saíram de A pelas PRs #1577 e #1585 (mergeadas),
`automacaoService.ts` foi reclassificado de A para B, e quatro itens foram tratados por outros agentes.

**Rotas registradas sem link ou menu:** nenhuma órfã. Doze sem item no menu lateral, todas alcançáveis por
link interno ou URL (`inventario/estado/rotas.json`, `problemas: 0`).

## Critério das categorias

|       | Definição                                                                        |
| ----- | -------------------------------------------------------------------------------- |
| **A** | Feature perdida: tela, componente, hook ou serviço feito para uso e nunca ligado |
| **B** | Duplicata ou substituído: existe versão viva fazendo o mesmo                     |
| **C** | Morto: sem propósito atual                                                       |
| **D** | Intencional: tipos, barris, utilitário de teste                                  |

B, C e D entram só como relatório: **não foram deletados, refatorados nem renomeados.**

## Tabela completa

| Arquivo                                             | Cat           | Evidência (arquivo:linha)                                                                                                                                                                  | Destino                                                                                                                                                                          |
| --------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/mocks/gestaoMock/dados.ts`                     | A             | `gate.ts:23` trava tripla; flag em `.env.example:101`                                                                                                                                      | **LIGADO** — PR #1585, `client.ts:74-76`                                                                                                                                         |
| `src/mocks/gestaoMock/esquema.ts`                   | A             | idem                                                                                                                                                                                       | **LIGADO** — PR #1585                                                                                                                                                            |
| `src/mocks/gestaoMock/index.ts`                     | A             | `gestaoMockFetch` em `:91`, zero chamadores fora de `src/mocks/`                                                                                                                           | **LIGADO** — PR #1585, `client.ts:10`                                                                                                                                            |
| `src/mocks/gestaoMock/gate.ts`                      | A             | `isGestaoMockEnabled()` em `:23`                                                                                                                                                           | **LIGADO** — PR #1585                                                                                                                                                            |
| `src/mocks/layoutMock/dados.ts`                     | A             | `gate.ts:8`; flag em `.env.example:102`                                                                                                                                                    | **LIGADO** — PR #1585                                                                                                                                                            |
| `src/mocks/layoutMock/postgrest.ts`                 | A             | idem                                                                                                                                                                                       | **LIGADO** — PR #1585                                                                                                                                                            |
| `src/mocks/layoutMock/index.ts`                     | A             | `layoutMockFetch` em `:128`, zero chamadores                                                                                                                                               | **LIGADO** — PR #1585, `client.ts:9`                                                                                                                                             |
| `src/mocks/layoutMock/gate.ts`                      | A             | `isLayoutMockEnabled()` em `:8`                                                                                                                                                            | **LIGADO** — PR #1585                                                                                                                                                            |
| `src/utils/esocialEventosSST.ts`                    | A             | gerador de CAT e ASO                                                                                                                                                                       | **LIGADO** — PR #1577, `useESocial.ts:3`, `ESocialPage.tsx:88/255/267`                                                                                                           |
| `src/mocks/pontoFluxoMock.ts`                       | A             | `:87` expõe `serieFluxoEntradasDemonstrativa()` para gráfico; flag em `.env.example:104`                                                                                                   | **RESOLVIDO em 23/12** por outro agente — fora do scan da `main` `75df8bd8`                                                                                                      |
| `src/services/dominioService.ts`                    | A             | consumidor existe (`CargosPage.tsx:273`, campo CBO em texto livre); `:97` é o único leitor de `public.cbo`; `:146` lê `public.rubricas`, **que não existe** (`42P01` ao vivo)              | **RESOLVIDO em 23/12** por outro agente — fora do scan da `main` `75df8bd8`. Em 14/12 o bloqueio era de dado e schema: `public.cbo` com 0 linhas e `public.rubricas` inexistente |
| `src/services/dominioAlterdataService.ts`           | A             | `:1-12` usa `dominio.com/api/v1` e `api.alterdata.com.br` com `apiKey`/`clientSecret`                                                                                                      | **BLOQUEADO** — §2.2: credencial e custo                                                                                                                                         |
| `src/services/automacaoService.ts`                  | **B** (era A) | Substituto vivo: edge `alertas-dp` via `edgeFunctionsService.ts:111`, chamada em `SystemStatusCard.tsx:126`, `MorningBriefing.tsx:98` e `SystemHealthTab.tsx:122` (`.../22-outros.md:270`) | Relatório — não tocar                                                                                                                                                            |
| `src/lib/useTracing.ts`                             | A             | `:41-141` hook completo e autocontido, sem infra nova                                                                                                                                      | **BLOQUEADO** — §2.4/§2.6: escolher quais serviços instrumentar é escopo inventado                                                                                               |
| `src/lib/tracedService.ts`                          | A             | `:17` Proxy genérico; `:80` reexporta `useTracing` — o par é uma unidade                                                                                                                   | **BLOQUEADO** — §2.4/§2.6                                                                                                                                                        |
| `src/services/encryptionService.ts`                 | B             | criptografia sem ponto de uso vivo                                                                                                                                                         | Relatório — não tocar                                                                                                                                                            |
| `src/utils/cursorPagination.ts`                     | B             | `src/hooks/useFeriasCursor.ts` vivo faz o mesmo                                                                                                                                            | Relatório — não tocar                                                                                                                                                            |
| `src/components/auth/LoginForm.tsx`                 | B             | `AuthPage` usa form próprio                                                                                                                                                                | Relatório — não tocar                                                                                                                                                            |
| `src/components/ui/stat-card.tsx`                   | B             | páginas montam os cards inline                                                                                                                                                             | Relatório — não tocar                                                                                                                                                            |
| `src/components/notifications/NotificationItem.tsx` | B             | `/notificacoes` roteada e viva; a página renderiza sem estes componentes                                                                                                                   | Relatório — não tocar                                                                                                                                                            |
| `src/components/notifications/NotificationList.tsx` | B             | idem                                                                                                                                                                                       | Relatório — não tocar                                                                                                                                                            |
| `src/components/ui/timelineReveal.ts`               | C             | peça de apoio sem consumidor                                                                                                                                                               | **RESOLVIDO em 23/12** por outro agente                                                                                                                                          |
| `src/calculators/folhaCompleta.ts`                  | C             | calculadora paralela à que roda hoje                                                                                                                                                       | Relatório — não tocar                                                                                                                                                            |
| `src/hooks/useActionStateHelper.ts`                 | C             | helper sem consumidor                                                                                                                                                                      | Relatório — não tocar                                                                                                                                                            |
| `src/hooks/validators.ts`                           | C             | validadores duplicados em `src/schemas/`                                                                                                                                                   | Relatório — não tocar                                                                                                                                                            |
| `src/services/folha/provisoesService.ts`            | C             | provisões são calculadas na edge function                                                                                                                                                  | **RESOLVIDO em 23/12** por outro agente                                                                                                                                          |
| `src/services/cnabLayoutService.ts`                 | C             | layout montado na edge `cnab-remessa`                                                                                                                                                      | Relatório — não tocar                                                                                                                                                            |
| `src/pages/index.ts`                                | D             | barril de reexport                                                                                                                                                                         | Relatório — não tocar                                                                                                                                                            |
| `src/components/index.ts`                           | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |
| `src/components/ui/index.ts`                        | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |
| `src/components/notifications/index.ts`             | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |
| `src/components/colaboradores/index.ts`             | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |
| `src/components/auth/index.ts`                      | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |
| `src/types/index.ts`                                | D             | barril de tipos                                                                                                                                                                            | Relatório — não tocar                                                                                                                                                            |
| `src/assets/index.ts`                               | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |
| `src/integrations/supabase/index.ts`                | D             | barril                                                                                                                                                                                     | Relatório — não tocar                                                                                                                                                            |

## Re-scan

```
main    (1263954e): arquivos_src 2295  alcancaveis 1293  orfaos 36
+#1577  (54056254): arquivos_src 2297  alcancaveis 1294  orfaos 35   esocialEventosSST orfao? false
+#1585  (7c8e18b1): arquivos_src 2296  alcancaveis 1301  orfaos 28   mocks ainda orfaos: NENHUM
```

### Fechamento em 23/12: as PRs mergearam

As duas PRs foram mergeadas em 14/12, e o re-scan na `main` de 23/12 (`75df8bd8`) confirma o resultado:

```
main    (75df8bd8): arquivos_src 2354  alcancaveis 1332  orfaos 23
                    DOS 9 LIGADOS, ainda orfaos: NENHUM
```

| PR                                                                                                  | Mergeada em          | Commit de merge |
| --------------------------------------------------------------------------------------------------- | -------------------- | --------------- |
| [#1577](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1577) — eventos de SST          | 2026-12-14 19:02 UTC | `c9c452ec`      |
| [#1585](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1585) — harness de demonstração | 2026-12-14 18:49 UTC | `05e2fb5f`      |
| [#1584](https://github.com/adm01-debug/Departamento_Pessoal_V3/pull/1584) — esta auditoria          | 2026-12-14 18:49 UTC | `d2a5e40a`      |

**Deploy confirmado:** produção está `READY` no commit `314a1d75` da `main`
(`dpl_3oaipMDdPUxMacSjDXbrKeLgi5Xe`), e os três commits de merge são ancestrais dele
(`git merge-base --is-ancestor`). O código ligado está no commit publicado:
`git show 314a1d75:src/integrations/supabase/client.ts` traz `demoAwareFetch`, e
`git show 314a1d75:src/hooks/useESocial.ts` traz `gerarEventosSSTDaCompetencia`.

Os quatro checks obrigatórios que travavam todo merge em 14/12 também foram resolvidos: em 23/12 a `main`
está sem nenhum check vermelho.

### Órfãos que saíram da lista por trabalho de terceiros

Entre 14/12 e 23/12, outros agentes trataram quatro itens que esta varredura havia registrado:
`src/services/dominioService.ts`, `src/mocks/pontoFluxoMock.ts`, `src/services/folha/provisoesService.ts` e
`src/components/ui/timelineReveal.ts` não aparecem mais no scan.

### Reclassificação de `automacaoService.ts`: A → B

Esta varredura o havia marcado como A (feature perdida) bloqueado por decisão de negócio. **Errado.** É
duplicata: os alertas de ASO e de término de experiência já rodam pela edge `supabase/functions/alertas-dp`,
disparada por `edgeFunctionsService.dispararAlertasDP` (`src/services/edgeFunctionsService.ts:111`) e chamada
em `SystemStatusCard.tsx:126`, `MorningBriefing.tsx:98` e `SystemHealthTab.tsx:122`
(`docs/auditoria/LEVANTAMENTO_EXAUSTIVO_2026-11-29/22-outros.md:270`). Ligar o service duplicaria alerta já
existente e ainda enviaria WhatsApp por cima.

### Por que os 3 itens A restantes seguem bloqueados

| Arquivo                                              | Evidência                                                                                                                                                                                                                                                                                                                                                                                                             | Regra                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `src/services/dominioAlterdataService.ts`            | O próprio resgate do repo chegou ao mesmo veredicto: "Decidir com o dono se a integração automática entra no roadmap; hoje é só código inativo" (`docs/auditoria/RESGATE_ORFAOS_2026-12-13.md:77`). Substituto vivo: `CanalContabilidadePage` usa `canalContabilidadeService` (canal manual)                                                                                                                          | §2.2 — credencial e custo |
| `src/lib/useTracing.ts` · `src/lib/tracedService.ts` | A lacuna de tracing que o repo registra é a **E-073**, e ela pede outra coisa: "trace_id no loggerService, header de trace em functions.invoke para todas as edges e adoção de `_shared/trace.ts` nas edge functions" (`.../19-infra-ci-deploy-observabilidade.md:394`). Hoje `src/services/loggerService.ts` tem 0 ocorrências de `trace_id`. Nenhum documento ou PR aponta estes dois arquivos como o veículo disso | §2.6 — escopo             |

## NÃO VERIFICADO

| Item                                                            | Comando / motivo                                                                                                      |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Botão de SST e modo demonstração em tela de produção            | Exigiria sessão autenticada em `departamento-pessoal-v3.vercel.app`, não aberta. O deploy em si está confirmado acima |
| Existência do segredo `SUPABASE_DB_URL_READONLY`                | `gh api repos/adm01-debug/Departamento_Pessoal_V3/actions/secrets` → **403 do proxy desta sessão**                    |
| Comportamento de `dominioAlterdataService` contra as APIs reais | Sem credencial; nenhum host externo foi chamado                                                                       |
| As 12 rotas sem item de menu em navegação autenticada           | Exigiria sessão em produção                                                                                           |

## Prova de que o harness não entra em produção (PR #1585)

```
grep -rl construirTabelasGestao   dist/assets/  →  (vazio)
grep -rl gestao-mock              dist/assets/  →  (vazio)
grep -rl rotaNoEscopoDoGestaoMock dist/assets/  →  (vazio)
grep -rl isLayoutMockEnabled      dist/assets/  →  (vazio)
```

`dist/assets` 9.342.716 → 9.344.811 bytes (+2.095 B, +0,02%); chunk principal `index-*.js` 387,62 → 387,07 kB.

## Correções de classificação desta varredura

Três veredictos meus anteriores estavam errados e são corrigidos aqui, com evidência:

1. **Os 8 arquivos de harness** estavam como BLOQUEADO citando §3 ("sem mock"). Errado: §3 proíbe mock em
   funcionalidade entregue; estes são harness de desenvolvimento com trava tripla cujas flags o próprio
   `.env.example:101-102` já declara. Ligados na PR #1585.
2. **`dominioService.ts`** estava como "integração Domínio sem credencial". Errado: é cache de _tabelas de
   domínio_ (CBO, CNAE, IRRF, INSS), lê do próprio Supabase e não usa credencial nenhuma.
3. **`useTracing.ts` / `tracedService.ts`** citavam §7.8 (arquitetura). O certo é §2.4/§2.6 (escopo): o hook
   é autocontido, o que falta é decidir quais serviços instrumentar.

## Correção de 26/12: dois arquivos não são duplicata pura

Revisão adversarial da classificação. **Não apagar** nenhum dos dois sem decisão do dono.

| Arquivo                            | Estava | O que só existe no órfão                                                                                                         | Evidência                                                                                                                                                                           |
| ---------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/calculators/folhaCompleta.ts` | C      | DSR sobre adicional noturno; pensão percentual sobre a base líquida                                                              | órfão `:56-58` e `:72-85`; vivo `supabase/functions/calcular-folha/index.ts:540-542` (DSR só de hora extra) e `:621-626` (pensão sobre o salário-base)                              |
| `src/services/automacaoService.ts` | B      | aviso de aniversário; aviso de ASO com 30 dias e WhatsApp ao colaborador; experiência por `periodos_experiencia` (1ª e 2ª etapa) | órfão `:34-55`, `:61`, `:87-94`, `:104-108`; `supabase/functions/alertas-dp/index.ts` não trata aniversário nem WhatsApp, usa 7 dias para ASO e a data de admissão para experiência |

A parte de aniversário do órfão não funcionaria como está (`:30` faz `ilike '%-DD-MM'` sobre data `AAAA-MM-DD`).
Os dois ficam **aguardando decisão**: muda cálculo de folha ou envia mensagem externa (AGENTS.md §2.2).
