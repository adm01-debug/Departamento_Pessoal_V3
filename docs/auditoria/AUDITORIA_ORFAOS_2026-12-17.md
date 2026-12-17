# Auditoria de órfãos em `src/` — 2026-12-17

Varredura completa de arquivos de `src/` **com export e inalcançáveis a partir da entrada de
produção** (`src/main.tsx`), incluindo ilhas (órfão importado só por órfão) e arquivos usados só
por teste/story. Continuação de `docs/auditoria/RESGATE_ORFAOS_2026-12-13.md` — os 3 itens que
aquela varredura deixou "mantidos com pendência" reaparecem aqui, agora com destino definido.

Commit base: `98107fb`.

## Método e comandos

Grafo de imports montado a partir de `src/main.tsx`, resolvendo:

- alias `@/*` → `./src/*` (`tsconfig.json:16`, `vite.config.ts:115`);
- `import`, `export … from`, `import()` dinâmico/`lazy`, `require()` e `vi.mock()`;
- **barris por NOME**: um `index.ts` que só re-exporta não propaga alcance sozinho — cada nome
  importado é roteado até o arquivo que realmente o define. Sem isso, `export * from './X'` fazia
  todo membro do barril parecer vivo (foi o que mascarou `FeriasSaldoReport` e `adicionalNoturno`
  na primeira passada).

Entradas fora de `src/` (e2e, `scripts/`, `config/`, `tools/`, configs de build) foram varridas à
parte, para separar "órfão de produção" de "arquivo que só um script usa".

```
node scan2.mjs        # scanner dedicado desta auditoria (grafo + barris por nome)
npx madge@8 --extensions ts,tsx --ts-config tsconfig.json --orphans src   # cross-check
```

Saída do scanner:

```
arquivos .ts/.tsx em src/: 2303
testes/stories/helpers de teste: 971
alcancaveis de src/main.tsx (com resolucao por nome atraves de barrels): 1298
ORFAOS: 32
nomes nao resolvidos em barrels: 0
   ilha: 7        (ninguém importa, nem teste)
   so-teste: 16   (só teste/story importa)
   barrel: 6      (index.ts de re-export sem importador)
   so-fora: 3     (só scripts/ importa)
```

Cross-check com `madge --orphans` (que só enxerga "ninguém me importa", sem ilhas nem uso-só-por-teste):
12 arquivos reais, **todos contidos nos 32**. O scanner é superconjunto estrito do madge.

Passada extra por **granularidade de export** (4 932 exports nomeados em 1 180 arquivos de
produção): nenhum módulo com 100 % da API ociosa além dos 32 já listados.

### Números por categoria e por pasta

| Categoria                 | Qtd |
| ------------------------- | --- |
| A — FEATURE PERDIDA       | 3   |
| B — DUPLICATA/SUBSTITUÍDO | 12  |
| C — MORTO                 | 1   |
| D — INTENCIONAL           | 16  |

| Pasta                                                                                                                                                                                | Órfãos |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| `src/services`                                                                                                                                                                       | 5      |
| `src/calculators`                                                                                                                                                                    | 3      |
| `src/components/notifications`                                                                                                                                                       | 3      |
| `src/components/ui`                                                                                                                                                                  | 3      |
| `src/components/auth`                                                                                                                                                                | 2      |
| `src/components/ferias`                                                                                                                                                              | 2      |
| `src/hooks`                                                                                                                                                                          | 2      |
| `src/lib`                                                                                                                                                                            | 2      |
| `src/assets`, `src/components`, `src/components/colaboradores`, `src/integrations/supabase`, `src/mocks`, `src/pages`, `src/schemas`, `src/services/folha`, `src/types`, `src/utils` | 1 cada |

### Rotas registradas sem navegação

`inventario/estado/rotas.json` (regenerado, sem divergência) lista 11 rotas protegidas sem item no
menu lateral. Conferidas uma a uma por grep do caminho em `src/`:

- **9 têm link interno** (`/colaboradores/novo` 6 refs, `/perfil` 10, `/folha/calcular` 6,
  `/notificacoes` 5, `/empresas/novo` 4, `/beneficios/novo` 3, `/ponto/kiosk` 3, `/seguranca` 2,
  `/ferias/programacao` via `FeriasPage.tsx:192`);
- **2 só existem em DEV**: `/design-system` (`src/App.tsx:601`) e `/avaliacao/ninebox-preview`
  (`src/App.tsx:312`), ambas atrás de `import.meta.env.DEV`.

**Nenhuma rota de produção sem caminho de navegação.**

## A — FEATURE PERDIDA (3)

| Arquivo                                   | Evidência                                                                                                                                                                                                                                                                                                                                                                  | Destino                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/ui/timelineReveal.ts`     | "Fonte única do ritmo" das linhas do tempo horizontais, extraída do card Histórico Profissional; o próprio arquivo nomeia os consumidores (`timelineReveal.ts:26-31`) e **nenhum** o importava. `TrabalhoHierarquiaTab.tsx` duplicava os números inline (`:266` `duration 0.55`, `:275` `delay +0.2`, `:742` `easeInOut`). Pendência em `RESGATE_ORFAOS_2026-12-13.md:71`. | **LIGADO em PR #1668, aguardando aprovação** — `TrabalhoHierarquiaTab.tsx` passa a consumir `propsTracoTimeline`/`propsMarcadorTimeline`/`propsInfoTimeline`/`atrasoMarcadorTimeline`. Não mergeado: inverte a direção do traço e troca `easeInOut` por `linear`, mudança visual em animação aprovada (AGENTS.md §2.2).                                                                                                       |
| `src/services/dominioService.ts`          | Cache de domínio CBO/CNAE/IRRF/INSS/feriados/rubricas (P4-067), 158 linhas, 14 exports; grep de `dominioService` em `src/` só acha o próprio arquivo. Pendência em `RESGATE_ORFAOS_2026-12-13.md:76`.                                                                                                                                                                      | **EM PR ABERTA #1648** — não tocado (AGENTS.md §7.2: branch alheia é só leitura). **A PR não o liga**: no diff dela, o único arquivo que cita `dominioService` é o teste novo; o `CatalogoCombobox` que entra em `CargosPage.tsx` consome `buscarCatalogo` de `@/services/catalogoReferenciaService`. Depois do merge da #1648 este arquivo **continua órfão**, agora como duplicata do catálogo de referência para CBO/CNAE. |
| `src/services/dominioAlterdataService.ts` | Integração contábil Domínio/Alterdata (P5-080), 400 linhas, 15 exports, zero consumidores; `CanalContabilidadePage` usa `canalContabilidadeService` (canal manual). Exige `apiKey`/`clientSecret` de dois ERPs externos (`dominioAlterdataService.ts:15-28`). Pendência em `RESGATE_ORFAOS_2026-12-13.md:77`.                                                              | **BLOQUEADO** — AGENTS.md §2.2 (custo e trade-off de negócio) e §2.8 (segredos só em secret do serviço): depende de contrato, credenciais e decisão de roadmap do dono.                                                                                                                                                                                                                                                       |

> **Nota sobre a #1648** — verificado em `gh api repos/.../pulls/1648/files`: `catalogo-combobox.tsx`
> (+181 linhas) importa `buscarCatalogo` de `@/services/catalogoReferenciaService` e `CargosPage.tsx`
> (+15/−2) importa `CatalogoCombobox`; nenhum dos dois importa `dominioService`. O cache de domínio
> segue sem consumidor de produção mesmo depois que aquela PR mergear — vira decisão de escolher
> entre os dois serviços, não de "ligar o que falta".

## B — DUPLICATA/SUBSTITUÍDO (12)

Só relatório. Nada removido, renomeado ou refatorado.

| Arquivo                                             | Substituto vivo / evidência                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/services/folha/provisoesService.ts`            | `src/services/provisaoService.ts:24` + edge `calcular-provisoes` + `src/pages/ProvisoesPage.tsx:55,75`. O órfão grava em `provisoes_folha`; a tela lê `provisoes_mensais` (`provisaoService.ts:29`). As duas tabelas existem com RLS ligada (4 e 8 policies, consulta de leitura ao projeto canônico `frjbfeamybqsejlvmqbl`).                                                                  |
| `src/services/automacaoService.ts`                  | Edge `supabase/functions/alertas-dp` (ASOs vencendo `:135`, vencidos `:161`, experiência `:219`), invocada em `src/services/edgeFunctionsService.ts:400`; aniversariantes em `src/components/dashboard/useMorningBriefing.ts`. O extra do órfão é disparo de WhatsApp em massa (`automacaoService.ts:48-54`) — ação externa com custo, decisão do dono.                                        |
| `src/services/cnabLayoutService.ts`                 | Passthrough de 11 linhas: `generateCNAB240Real` delega para `cnabService.generateCNAB240` (`cnabLayoutService.ts:9`).                                                                                                                                                                                                                                                                          |
| `src/calculators/folhaCompleta.ts`                  | `folhaCalc.processar` (`src/utils/folhaCalc.ts:113`), consumido em `src/hooks/useCalculoFolha.ts:37` e `src/services/folha/calculoLoteService.ts:535`.                                                                                                                                                                                                                                         |
| `src/calculators/adicionalNoturno.ts`               | Cálculo por janela 22h–05h sem consumidor. O sistema já obtém as horas noturnas do relógio de ponto (`calculoLoteService.ts:287,372`) e aplica a hora reduzida em `src/calculators/beneficios.ts:137`.                                                                                                                                                                                         |
| `src/utils/cursorPagination.ts`                     | Duplicata **incompatível** de `src/lib/cursor.ts` (vivo em `src/services/feriasService.ts:6,108`): o órfão codifica `column:value` (`cursorPagination.ts:33`) e o `parseCursor` vivo exige 3 partes `column:value:direction`, devolvendo `null` para 2 (`src/lib/cursor.ts:34-36`). Já registrado como "duplicata morta" em `LEVANTAMENTO_EXAUSTIVO_2026-11-29/pendencias.csv:1265` e `:3306`. |
| `src/services/encryptionService.ts`                 | `validateCPF` duplicado do vivo `src/lib/masks.ts:97`; o próprio arquivo declara que a cripto de PII é server-side (`encryptionService.ts:20-23`).                                                                                                                                                                                                                                             |
| `src/hooks/validators.ts`                           | `src/utils/importacao/validators.ts` (consumido em `src/utils/importacao/parser.ts:3` e `src/hooks/useImportacaoColaboradores.ts:8`). O órfão só é re-exportado por `useActionStateHelper.ts:44`, que também não tem consumidor.                                                                                                                                                               |
| `src/components/auth/LoginForm.tsx`                 | `src/pages/LoginPage.tsx:61`, rota em `src/App.tsx:206`. O órfão não autentica — só chama um `onSubmit` opcional.                                                                                                                                                                                                                                                                              |
| `src/components/ui/stat-card.tsx`                   | `StatCard` local em `src/pages/AdminIdempotenciaPage.tsx:159` (usos `:61,:67,:73,:79`). O órfão só é re-exportado por `src/components/ui/index.ts:30`, barril sem importador.                                                                                                                                                                                                                  |
| `src/components/notifications/NotificationItem.tsx` | JSX idêntico ao de `NotificationList.tsx`; o vivo é `NotificationBell` (`src/components/layout/AppSidebar.tsx`) + rota `/notificacoes`.                                                                                                                                                                                                                                                        |
| `src/components/notifications/NotificationList.tsx` | JSX idêntico ao de `NotificationItem.tsx`; mesmo substituto.                                                                                                                                                                                                                                                                                                                                   |

## C — MORTO (1)

| Arquivo                                       | Evidência                                                                                                                                                                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/ferias/FeriasSaldoReport.tsx` | Fabrica o saldo a partir do hash do id: `const idNum = c.id.split('')…; const saldo = idNum % 31` (`FeriasSaldoReport.tsx:40-42`). Ligar exibiria **saldo de férias falso** em produção — AGENTS.md §3 proíbe mock/hardcode. Não ligar. |

## D — INTENCIONAL (16)

| Arquivo                             | Por quê                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks/useActionStateHelper.ts` | API exposta de propósito para migração gradual: "o hook é exposto para os 80+ formulários do sistema migrarem gradualmente" (`useActionStateHelper.ts:8-9`).                                                                                                                                                                                                                                                                                                                                                                                         |
| `src/mocks/pontoFluxoMock.ts`       | Mock de teste.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/lib/tracedService.ts`          | Fachada de observabilidade (P3-054) sobre o vivo `src/lib/tracing.ts`; sem consumidor e **sem destino documentado** em `docs/` — ligar exigiria escolher arbitrariamente quais serviços embrulhar.                                                                                                                                                                                                                                                                                                                                                   |
| `src/lib/useTracing.ts`             | Hook de tracing (P3-054); só re-exportado por `tracedService.ts:80`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 12 barris de re-export              | `src/assets/index.ts`, `src/components/auth/index.ts`, `src/components/notifications/index.ts`, `src/components/colaboradores/index.ts`, `src/components/index.ts`, `src/components/ui/index.ts`, `src/calculators/index.ts`, `src/components/ferias/index.ts`, `src/schemas/index.ts`, `src/integrations/supabase/index.ts`, `src/pages/index.ts`, `src/types/index.ts` — convenção do repo, gerados por `scripts/generate-component.js` / `generate-page.js`; 7 deles são lidos por `scripts/ai-context/*` e `scripts/inventario/gerar-rotas.mjs`. |

## Re-scan final

Depois de ligar `timelineReveal` (PR #1668), na branch da PR:

```
alcancaveis de src/main.tsx: 1299   (era 1298)
ORFAOS: 31                         (era 32)
timelineReveal em orfaos: False
```

## NÃO VERIFICADO

- **Animação renderizada em navegador** do card Histórico Profissional depois da ligação da PR #1668
  — sem comparação quadro a quadro com a referência aprovada. É justamente a decisão visual do dono.
- **CI e deploy da PR #1668** — PR aberta de propósito, aguardando aprovação; não mergeada, logo sem
  deploy em produção para conferir.
- **Órfãos fora de `src/`** (`supabase/functions/`, `scripts/`, `e2e/`) — fora do escopo desta
  varredura.
- **Exports isolados ociosos** (1 377 símbolos em 480 arquivos vivos) — contados, não classificados
  um a um; nenhum forma módulo inteiro ocioso, e mexer neles violaria AGENTS.md §2.4 (diff mínimo).
