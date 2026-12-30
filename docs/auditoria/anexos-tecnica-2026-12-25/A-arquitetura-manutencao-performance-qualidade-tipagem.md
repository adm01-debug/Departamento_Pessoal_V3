# Parte A — Front-end e base de código: Arquitetura, Manutenibilidade, Performance, Qualidade de Código, Tipagem

> Anexo da [auditoria técnica de 25/12/2026](../AUDITORIA_TECNICA_2026-11-28.md). Leitura do código, feita antes da conferência ao vivo: as
> notas são sugestões da frente e valem as do relatório. Os pontos marcados "CONFIRMAR NO BANCO" foram respondidos no
> [índice dos anexos](./README.md).

Base: clone local, HEAD `171b09e` (25/12/2026). Somente leitura. Nada foi instalado, então `tsc`, `eslint`, `vitest`, `vite build` e Lighthouse **não foram rodados** (NÃO VERIFICADO). Contagens marcadas "heurística" vêm de scripts Python de biblioteca padrão que leem o texto do código; valem como ordem de grandeza. O que está descrito é o código do repositório: a versão publicada da edge `external-db-bridge` não foi conferida.

| Dimensão                | Peso | Nota 13/11 | Nota sugerida | Motivo principal                                                                                               |
| ----------------------- | ---- | ---------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| 1. Arquitetura          | ×2   | 8,0        | **6,0**       | O gateway de dados promete a API do Supabase e entrega um subconjunto; metade da UI fala direto com o banco    |
| 12. Manutenibilidade    | ×1   | 8,0        | **6,0**       | 489 arquivos acima de 200 linhas, 32 cópias de `formatCurrency`, 3 implementações do cálculo de folha/rescisão |
| 14. Performance         | ×1   | 7,5        | **5,5**       | Corte silencioso em 100 linhas, metas de LCP em 10 s, tela de login carrega gráficos e PDF                     |
| 15. Qualidade de código | ×1   | 8,5        | **7,0**       | Bons gates, mas `no-unused-vars` desligado e 75 consultas que ignoram o erro                                   |
| 18. Tipagem             | ×2   | 8,5        | **7,0**       | `strict` e quase zero `any` fora de 3 áreas isentas; o tipo do cliente mente sobre o runtime                   |

As notas caem em relação a 13/11 porque aquela auditoria não examinou o contrato do cliente de dados. Não é evidência de piora do código no período.

---

## Achado central: o cliente Supabase do front

**Como funciona hoje (ainda existe e é o caminho padrão).** `src/integrations/supabase/client.ts:578-581` exporta `supabase` como um `Proxy` sobre o cliente real. O proxy troca `from` e `rpc` (`:570-575`):

1. `supabase.from('x')` devolve um _query builder_ escrito à mão (`createQueryBuilder`, `:452`), que só acumula um JSON.
2. No `await`, `callBridge` (`:280`) faz `POST /functions/v1/external-db-bridge` com `{action, table, filters, ...}`.
3. A edge valida, aplica limite de requisições, confere tenant nas escritas e refaz a consulta com o JWT do usuário (`supabase/functions/external-db-bridge/index.ts:571-575`), então a RLS continua valendo.
4. Auth, Storage, Realtime e `functions.invoke` vão direto. Só 5 arquivos usam o cliente cru (`client.base.ts`), e um gate com baseline impede que esse número cresça (`scripts/audit-bridge-frontend-contract.mjs`).

**O que é bom:** ponto único de controle, chave de idempotência gerada fora do laço de retry, renovação única em 401, `trace_id` por chamada, allowlist de RPC auditada no CI.

**O problema:** o objeto é tipado como `typeof supabaseBase & SupabaseProxyTarget` (`:581`). Para o TypeScript ele é o SDK completo; em execução é um subconjunto. Tudo que falta compila e falha (ou muda de resultado) em produção. Extraí o builder para uma pasta temporária e o executei com a rede simulada:

| Chamada                                                       | Resultado medido                                                        | Efeito                                                                        |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `.returns<T>()`                                               | `TypeError: ...returns is not a function`                               | 13 cadeias em 3 arquivos quebram                                              |
| `.filter(col, op, v)`                                         | `TypeError: ...filter is not a function`                                | 3 pontos quebram (2 em telas; `automacaoService.ts:30` só é usado por testes) |
| `.select()` sem `.limit()`                                    | payload sem `limit` → a edge aplica **100** (`index.ts:645`)            | corte silencioso                                                              |
| `.order('data').order('ordem')`                               | só o último `order` é enviado                                           | ordenação errada em 18 cadeias                                                |
| `.select('*', {head:true})`                                   | `head` descartado                                                       | contagem baixa até 100 linhas completas                                       |
| `.order(c, {nullsFirst})`, `.upsert(..., {ignoreDuplicates})` | opção descartada em silêncio                                            | 1 uso de `nullsFirst` (`src/hooks/useGrupo.ts:61`); 0 de `ignoreDuplicates`   |
| `.update()/.delete()` com filtro ≠ `eq`                       | a edge responde 400 `UNSUPPORTED_FILTER_FOR_WRITE` (`index.ts:534-541`) | 3 pontos sempre falham                                                        |

**Telas afetadas pelo código do HEAD:**

- Afastamentos: `src/services/afastamentoService.ts:58` (`listar`), usado por `useAfastamentos` → `src/pages/AfastamentosPage.tsx:53`. Também `:75, :95, :106, :118, :249`.
- Medidas disciplinares: `src/services/medidasDisciplinaresService.ts:34, 47, 152, 220, 238, 266` e `src/hooks/useMedidasAnalytics.ts:282`.
- Holerites: `src/pages/HoleritesPage.tsx:66`. Dashboard, cartão de pendências: `src/pages/DashboardPage.tsx:256`.
- Aprovação de ponto em lote: `src/components/ponto/GestaoRegistrosPonto.tsx:94-106` (`.in` + `.or` em UPDATE). Limpar notificações: `src/hooks/useNotificacoes.ts:103`. Definir lotação principal: `src/services/colaboradorLotacaoService.ts:71`.

**Por que os testes não pegam:** 282 arquivos de teste fazem `vi.mock` do cliente, e o mock acrescenta o que falta. Exemplo: `src/services/__tests__/afastamentoService.test.ts:55` define `chain.returns = vi.fn()`. O E2E só confere o título de `/holerites` (`e2e/authenticated/modulos-criticos.spec.ts:11`).

**Falta confirmar em produção:** abrir `/afastamentos`, `/medidas-disciplinares` e `/holerites` logado. O código aponta falha certa; o comportamento publicado não foi observado.

### O corte de 100 linhas atinge a folha

`queryLimit = typeof limit === "number" ? ... : 100` (`index.ts:645`). O time já conhece o limite em pontos isolados (`src/services/colaboradorService.ts:117-120`, `src/services/premiacoesService.ts:115`, `src/components/sst/SSTIncidentesTab.tsx:22`), mas a regra oficial do repositório documenta outro número: `docs/agentes/arquitetura.md:120` diz "O teto é 1000 linhas".

Heurística: **361 consultas em 138 arquivos** passam pela bridge sem `limit`, `range`, `single`, `head` ou filtro por `id`. **67** delas leem tabelas que crescem com o quadro. As mais graves:

| Consulta                                                                            | Onde estoura                                                             | Efeito                                                                            |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `registros_ponto` do lote de folha — `src/services/folha/calculoLoteService.ts:304` | 100 registros no mês: cerca de **5 colaboradores** com 22 dias aprovados | horas extras, faltas e adicional noturno de quem ficou fora não entram no cálculo |
| colaboradores ativos do lote — `:139`                                               | mais de 100 ativos na empresa                                            | colaborador fica sem holerite                                                     |
| `eventos_variaveis` `:224`, totais do cabeçalho `:658`                              | mais de 100 linhas                                                       | total da folha menor que a soma dos itens                                         |
| lote PIX — `src/services/cnabService.ts:1379`                                       | mais de 100 itens                                                        | pagamento não gerado                                                              |
| S-1200 do eSocial — `src/services/esocialService.ts:322`                            | mais de 100 itens                                                        | evento não gerado                                                                 |
| PDF de holerites — `src/services/folhaPagamentoService.ts:335`                      | mais de 100 itens                                                        | holerite ausente do PDF                                                           |

O cálculo no servidor (`supabase/functions/calcular-folha/index.ts:335`) pagina corretamente. O risco está no cálculo pelo navegador (`CalculoFolhaWizard`), que aparece em `src/pages/FolhaPage.tsx:111` e `src/pages/FolhaPagamentoPage.tsx:276`.

---

## 1. ARQUITETURA

**Nota sugerida:** 6,0/10 — estrutura de pastas clara, zero ciclo de import estático e gateway com boas proteções. Pesam contra: contrato do cliente falso, 124 arquivos de UI com acesso direto a dados, ADR central não cumprida e cálculo de folha duplicado entre navegador e servidor.

### Checklist

| Item                           | Status | Evidência                                                                                                                                            |
| ------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Separação UI / lógica / dados  | ⚠️     | 124 arquivos de `components/` e `pages/` chamam `supabase.from/rpc` direto (66 + 58); 407 ocorrências, contra 710 em `services/`                     |
| Padrão explícito e consistente | ❌     | ADR 0005/0006 mandam retornar `Result`; uso de `Result<`: 0. `src/types/result.ts`, citado na ADR, não existe. Só 16 services estendem `BaseService` |
| Estrutura de pastas previsível | ✅     | `pages/ components/ hooks/ services/ lib/ utils/ schemas/`; 88 services no padrão `xService.ts`                                                      |
| Desacoplamento entre módulos   | ⚠️     | `client.ts` é importado por 300 arquivos; `useEmpresas` por 150                                                                                      |
| Sem dependências circulares    | ✅     | 0 ciclos em imports estáticos de valor (1.338 arquivos). Com `type` e `import()`: 3 ciclos, 10 arquivos                                              |
| Inversão de dependências       | ⚠️     | 2 services importam valor de `components/` (`avaliacaoService.ts:4`, `onboardingJornadaService.ts:39`); 5 imports de `hooks/` para `components/`     |
| Fronteira entre domínios       | ❌     | Organização por tipo técnico; nenhuma regra de lint de fronteira                                                                                     |
| Comunicação entre serviços     | ✅     | REST pela bridge; `eventos-inbox`, `disparo-webhooks`, `outbox`; idempotência em `_shared/idempotency.ts`                                            |
| ADRs                           | ⚠️     | 7 ADRs, mas desatualizadas (React 18, Cypress) e **nenhuma sobre a bridge**. `docs/ADR/` e `docs/adr/` coexistem com 7 arquivos cada                 |
| Extensibilidade                | ⚠️     | Método novo do SDK exige mudança coordenada em builder, schema da edge e edge                                                                        |

### Evidências principais

- Documentação de arquitetura em 4 versões divergentes: `ARCHITECTURE.md`, `docs/ARCHITECTURE.md` (lista `src/features`, `src/stores`, `src/guards`, que não existem), `docs/ARQUITETURA.md` e `docs/agentes/arquitetura.md` (a mais atual).
- `src/integrations/supabase/client.ts:1` diz "automatically generated. Do not edit", mas contém 581 linhas manuais. Uma regeneração pelo gerador original apagaria o gateway.
- Ciclo de maior risco (via `import()`): `client.ts` → `sessaoLocal.ts` → `pontoOfflineService.ts` → `loggerService.ts` → `client.ts`.

### Gaps para 10/10

Contrato honesto entre builder e edge; UI sem acesso direto a dados; decisão única sobre `Result`; ADR da bridge; um só motor de folha.

### Ações corretivas

**A1. Tornar o tipo do cliente igual ao runtime** · Impacto Alto · Esforço Médio · Código
Arquivos: `src/integrations/supabase/client.ts`, `src/types/queryBuilder.ts` e os 4 arquivos com `.returns`/`.filter`.
Correção imediata, que destrava as telas: acrescentar os métodos ao builder.

```ts
returns: () => builder,                       // só tipagem no SDK
filter: (c, op, v) => op.startsWith('not.')
  ? builder.not(c, op.slice(4), v)
  : addFilter(c, op, v),
```

A edge já aceita `extraOp: 'in'` (`validation.ts:305`); testar com o valor no formato `("a","b")`. Em Holerites, filtrar por tabela embutida exige `folha:folhas_pagamento!inner(...)`, senão vêm todos os itens com `folha` nula.
Correção definitiva: remover `from` e `rpc` do tipo original.

```ts
export type ClienteDados = Omit<typeof supabaseBase, 'from' | 'rpc'> & {
  from<T extends keyof Tabelas>(t: T): ConstrutorBridge<T>;
  rpc<F extends keyof Funcoes>(f: F, p: Funcoes[F]['Args']): Promise<RespostaBridge<Funcoes[F]['Returns']>>;
};
```

Aceite: chamar método inexistente reprova no `tsc`; teste de contrato roda o builder **real** para cada método; as três telas abrem com dados.

**A2. Falhar alto quando faltar limite** · Impacto Alto · Esforço Médio · Código
Arquivos: `supabase/functions/external-db-bridge/index.ts:645`, `client.ts`, `docs/agentes/arquitetura.md:118`.

1. Hoje: usar `lerTodasAsPaginas` (`src/lib/paginacao.ts:25`) nas consultas de dinheiro da tabela acima, com `.order('id')`.
2. Na edge: sem `limit`, pedir `limite + 1` linhas e devolver `truncated: true` quando sobrar.
3. No front: `truncated` sem paginação vira erro registrado; em folha, CNAB, PIX e eSocial, vira exceção.
   Aceite: teste com 101 colaboradores e 700 registros de ponto gera 101 holerites com as horas corretas; nenhuma resposta truncada sem aviso.

**A3. Corrigir as escritas que a edge sempre recusa** · Impacto Alto · Esforço Baixo · Código
`GestaoRegistrosPonto.tsx:94`: RPC `aprovar_registros_ponto(ids uuid[])` com checagem de papel. `useNotificacoes.ts:103`: RPC de limpeza. `colaboradorLotacaoService.ts:71`: RPC atômica (resolve também a janela sem principal descrita no próprio comentário). Incluir no gate `audit-bridge-frontend-contract.mjs` a detecção de `update/delete` com filtro ≠ `eq`.
Aceite: aprovar 3 registros em lote funciona; o gate reprova um caso novo.

**A4. Um único motor de folha** · Impacto Alto · Esforço Alto · Código
Retirar `processarLote` do navegador e fazer o `CalculoFolhaWizard` chamar `calcular-folha`, que já pagina, exige segundo fator e usa idempotência.
Aceite: `calculoLoteService.processarLote` removido; o wizard e o botão "Calcular no servidor" geram os mesmos valores para a mesma competência.

**A5. Fronteira UI → dados com ratchet** · Impacto Médio · Esforço Médio · Config
`no-restricted-imports` para `@/integrations/supabase/client` em `src/components/**` e `src/pages/**`, com baseline de 124 arquivos que só desce.
Aceite: arquivo novo de UI importando o cliente reprova.

**A6. ADR da bridge e revisão das existentes** · Impacto Médio · Esforço Baixo · Documentação
Escrever `docs/adr/0008-external-db-bridge.md` (motivo, custo, subconjunto suportado, critério de saída); marcar 0005/0006 como substituídas ou cumpri-las; apagar `docs/ADR/`; manter um só documento de arquitetura; trocar o cabeçalho de `client.ts:1`.
Aceite: uma pasta de ADR; nenhum documento cita pasta inexistente.

### Delta vs auditoria de 13/11/2026

- "68 functions = superfície alta": **aberto e maior**, são 79 pastas (sem `_shared`).
- "Bridge herda risco de autorização": tenant é conferido em escritas e o JWT do chamador é usado; a parte de RLS está fora desta parte.

### NÃO VERIFICADO

Versão publicada da edge; motivo de negócio para manter a bridge se `EXTERNAL_DB_URL` já apontar para o mesmo projeto (`index.ts:553` trata esse caso).

---

## 12. MANUTENIBILIDADE

**Nota sugerida:** 6,0/10 — excelente registro de decisões, sem TODO solto e pouco código morto. Pesam contra funções enormes, arquivos longos e utilitários copiados dezenas de vezes.

### Checklist

| Item                           | Status | Evidência                                                                                                                     |
| ------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Complexidade ≤ 15 por função   | ❌     | Heurística: 446 funções acima de 15 e 53 acima de 50. Pior: `src/pages/AvaliacaoPage.tsx:122`, ~256, 1.493 linhas             |
| < 200 linhas por arquivo       | ❌     | 489 de 1.338 acima de 200; 131 acima de 500; 19 acima de 1.000 (2 gerados)                                                    |
| Duplicação                     | ❌     | 32 `formatCurrency` locais além do canônico; 5 validadores de CPF; ver abaixo                                                 |
| Naming consistente             | ⚠️     | 125 hooks `useX` e 2 `use-x`; formatadores com 4 nomes para a mesma coisa (`formatCurrency`, `brl`, `moeda`, `formatarValor`) |
| Dead code                      | ⚠️     | 23 arquivos inalcançáveis a partir de `main.tsx` (1.656 linhas); 112 imports não usados em 52 arquivos (heurística)           |
| Configs externalizadas         | ⚠️     | `.env.example` completo; 26 `staleTime: 60_000` e 22 `5 * 60 * 1000` repetidos                                                |
| Facilidade de refatoração      | ⚠️     | 993 arquivos de teste ajudam; mocks do cliente escondem quebras                                                               |
| Débito registrado e priorizado | ⚠️     | `docs/agentes/decisoes-e-gaps.md` (1.602 linhas) é bom; a raiz tem 32 `.md` com planos concorrentes                           |
| Guia de code review            | ❌     | `CODE_REVIEW.md` é um relatório de 28/05 sobre outro repositório, não um guia                                                 |
| Dependências atualizadas       | ⚠️     | Majors recentes; Dependabot e Renovate configurados juntos; 5 dependências sem uso                                            |

### Evidências principais

**20 maiores arquivos de produção:** `types.ts` 26.829 (gerado) · `tableColumns.ts` 4.491 (gerado) · `cnabService.ts` 1.814 · `GestaoCandidatos.tsx` 1.777 · `AvaliacaoPage.tsx` 1.614 · `AdmissoesDashboard.tsx` 1.587 · `DetalhesAdmissaoDialog.tsx` 1.447 · `RewardsSimulator.tsx` 1.405 · `TreinamentosPage.tsx` 1.376 · `TrilhaAuditoriaDesligamentos.tsx` 1.340 · `NovaVagaDialog.tsx` 1.324 · `DesligamentoDetailSheet.tsx` 1.312 · `AuditoriaAdmissoesContent.tsx` 1.230 · `OnboardingPage.tsx` 1.132 · `aprovacaoGestor.ts` 1.056 · `nineBoxConsolidacao.ts` 1.043 · `RecrutamentoPage.tsx` 1.041 · `bancoHorasComum.ts` 1.039 · `FeriasResumoTab.tsx` 1.012 · `PesquisasClimaPage.tsx` 976.

**Duplicação:**

- Moeda: canônico `src/utils/format.ts:118`; 64 `currency: 'BRL'` em 57 arquivos.
- CPF/CNPJ: `src/lib/documentos.ts:14`, `src/lib/masks.ts:97`, `src/hooks/validators.ts:31`, `src/services/encryptionService.ts:35`, `src/components/ui/cpf-input.tsx:24`.
- Data: mais de 20 `formatarData`/`dataBR` locais.
- Folha e rescisão: navegador (`src/utils/folhaCalc.ts`, `src/calculators/`, `src/utils/rescisaoCalc.ts`) e edge (`calcular-folha`, `calcular-rescisao/motor.ts`, `_shared/inss.ts`, `_shared/irrf.ts`). `src/calculators/rescisao.ts` e `src/utils/rescisaoCalc.ts` coexistem no próprio front.

**Sobras:**

- 152 scripts descartáveis em `scripts/` (`_tmp-*`, `_visual-*`, `_medir-*`), 18.869 linhas. Dois nomes de arquivo contêm o primeiro nome de uma pessoa (dado pessoal leve em repositório público).
- `.git-msg.tmp` versionado.
- `vite.config.pwa.ts` e `vite.analyze.config.ts` importam `vite-plugin-pwa` e `rollup-plugin-visualizer`, ausentes do `package-lock.json`: não rodam.
- `release.config.js`, `releaserc.json`, `stylelint.config.js` e `commitlint.config.js` sem os pacotes correspondentes instalados.

### Ações corretivas

**M1. Dividir os arquivos de maior risco** · Impacto Alto · Esforço Alto · Código
Ordem: `cnabService.ts` (por banco e por remessa/retorno/PIX), `AvaliacaoPage.tsx`, `CalculadoraRescisaoPage.tsx`, `MovimentacoesPage.tsx`, `DesligamentoDetailSheet.tsx`. Trava: `max-lines` 500 e `complexity` 20 como `warn`, com ratchet por arquivo nos moldes de `ratchet-lint-warnings.mjs`.
Aceite: nenhum arquivo manual acima de 1.000 linhas; o ratchet reprova aumento.

**M2. Formatadores e validadores únicos** · Impacto Médio · Esforço Baixo · Código
Trocar as 32 cópias por `@/utils/format` e os validadores por `@/lib/documentos`; `no-restricted-syntax` bloqueando `currency: 'BRL'` fora de `src/utils/format.ts`.
Aceite: 1 definição de `formatCurrency`; 1 `validarCPF`.

**M3. Limpeza de sobras** · Impacto Médio · Esforço Baixo · Código
Apagar os 152 scripts, `.git-msg.tmp`, os 2 configs do Vite quebrados e os arquivos sem uso (`dominioAlterdataService.ts` 400 linhas, `encryptionService.ts`, `folhaCompleta.ts`, `automacaoService.ts`, `cursorPagination.ts`, `tracedService.ts`), confirmando com o dono se há plano para eles. Adicionar `knip` ao CI em modo relatório.
Aceite: `ls scripts/_tmp-*` vazio; `knip` sem arquivos órfãos.

**M4. Dependências** · Impacto Baixo · Esforço Baixo · Config
Remover `@lovable.dev/cloud-auth-js`, `react-webcam`, `uuid`, `@tanstack/react-table` (0 imports em `src/`); mover `crypto-js`, `@types/*` e `@testing-library/dom` para `devDependencies`. Escolher Dependabot **ou** Renovate: o primeiro trava TypeScript em `<6.1`, o segundo não.
Aceite: um só robô; build e testes verdes.

**M5. Guia de revisão e consolidação de planos** · Impacto Baixo · Esforço Baixo · Documentação
Reescrever `CODE_REVIEW.md` como guia de uma página; mover planos e relatórios históricos da raiz para `docs/historico/`. Corrigir `CONTRIBUTING.md` (nome do repositório antigo; porta 8080, quando a real é 4173).
Aceite: até 10 `.md` na raiz.

### Delta vs auditoria de 13/11/2026

- `noUnusedLocals:false`: **aberto** (`tsconfig.json:14`).
- "68 functions sem padrão único de contrato": **parcial**. Hoje 76 de 79 importam `_shared/contract`, 71 `_shared/rateLimit`, 57 `_shared/sentry`, 46 usam `parseJsonBody`, 39 têm `z.object`. Continuam dois estilos de entrada (`serve(` em 53, `Deno.serve(` em 20) e não há um _handler_ comum.

### NÃO VERIFICADO

Complexidade ciclomática exata (exigiria ESLint ou Sonar); defasagem das dependências contra o registro; se o app do Renovate e o SonarCloud estão ativos. `sonar-project.properties` existe, mas nenhum workflow o usa.

---

## 14. PERFORMANCE

**Nota sugerida:** 5,5/10 — boa divisão por rota, cache de consultas razoável e orçamento de bundle que bloqueia merge. Pesam contra leituras truncadas ou sem paginação, metas de LCP sem efeito e chunk inicial pesado.

### Checklist

| Item                                     | Status           | Evidência                                                                                                                                                            |
| ---------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LCP < 3 s                                | NÃO VERIFICADO   | `lighthouserc.cjs` só **avisa** acima de 10.000 ms; nota mínima 0,5; perfil desktop sem CPU lenta                                                                    |
| N+1 eliminado                            | ⚠️               | 43 pontos suspeitos em 20 arquivos (heurística). Confirmado: `calculoLoteService.ts:358` consulta benefícios e grava 2 vezes por colaborador                         |
| Paginação server-side                    | ❌               | 45 `.range(` em 24 arquivos, contra 361 consultas sem limite                                                                                                         |
| Cache                                    | ✅               | React Query 5 min / 30 min (`src/lib/queryClient.ts:31-32`); `/assets` imutável no `vercel.json`; service worker só guarda estáticos                                 |
| Lazy loading                             | ✅               | 114 `lazy()` em `App.tsx` para 125 rotas; todas as páginas roteadas                                                                                                  |
| Imagens                                  | ✅               | Só 4 SVG pequenos versionados; `loading="lazy"` em 6 de 21 `<img>`                                                                                                   |
| Bundle monitorado (<250 KB gzip inicial) | ⚠️               | `scripts/.bundle-budget.json`: total 8.806 KB, maior chunk 908 KB, **sem gzip e sem medir o carregamento inicial**                                                   |
| Connection pooling                       | N/A nesta parte  | O front usa HTTP; pooler é do banco                                                                                                                                  |
| Rate limiting                            | ✅               | Bridge: 600 leituras e 120 escritas por minuto (`index.ts:467`)                                                                                                      |
| Debounce em buscas                       | ⚠️               | 4 usos diretos de `useDebounce` e 7 arquivos com `<SearchInput>`, para 73 campos de busca em 69 arquivos. A maioria filtra em memória; 8 arquivos buscam no servidor |
| Web Vitals                               | ⚠️               | `browserTracingIntegration` a 10% (`src/main.tsx:31`), só se o DSN estiver configurado                                                                               |
| Índices top 20                           | Fora desta parte | Auditado à parte no banco vivo                                                                                                                                       |

### Evidências principais

- **Carregamento inicial.** O grafo de imports estáticos a partir de `main.tsx` tem 185 arquivos e 31.217 linhas. `DashboardPage` é importada direto (`src/App.tsx:17`) e traz `recharts` (`HeadcountOverviewCard.tsx:7`, `MetabaseEmbed.tsx:36`), `jspdf`, `jspdf-autotable` e `papaparse` (`src/services/exportService.ts:1-3`, via `PendenciasDetailDialog.tsx:47`). Quem abre `/login` baixa gráficos e gerador de PDF.
- `src/schemas/tableColumns.ts` (4.491 linhas) entra no carregamento inicial por `src/schemas/validate.ts:2`.
- Virtualização: 0 ocorrências, embora `docs/PERFORMANCE.md` afirme "Virtual scrolling" e "Cache Redis".
- **Custo por consulta.** Cada leitura é uma chamada de edge que faz, em série, `auth.getUser()` (`index.ts:325`), limite de requisições (`:468`) e a consulta. O Dashboard dispara 17 `from()`.
- **Lote de folha.** Duas escritas por colaborador, em série. O teto de 120 escritas por minuto atinge lotes que passem de 60 colaboradores por minuto; o retry espera 1, 5 e 25 s (`client.ts:101`).
- 18 `refetchInterval` ativos, 16 deles de 60 s ou menos.
- Três famílias do Google Fonts em folha de estilo bloqueante (`index.html:30`).

### Ações corretivas

**P1. Paginação obrigatória** — ver A2. Impacto Alto.

**P2. Tirar o Dashboard e o PDF do carregamento inicial** · Impacto Alto · Esforço Baixo · Código

```ts
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
// exportService.ts, dentro de cada função:
const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
```

Aplicar o mesmo aos outros 8 arquivos com `jspdf` estático.
Aceite: `/login` não requisita `vendor-charts` nem `jspdf`.

**P3. Orçamento do que importa** · Impacto Médio · Esforço Baixo · Config
Em `check-bundle-budget.mjs`, somar em gzip os arquivos referenciados por `dist/index.html` (script e `modulepreload`) como `js_inicial_gzip_kb`, meta 250.
Aceite: o CI imprime e trava a métrica.

**P4. Lighthouse com meta real e bloqueante** · Impacto Médio · Esforço Baixo · Config
LCP `error` em 3.000 ms, depois 2.500; FCP 1.800; `performance` 0,8; incluir perfil móvel. Tornar o job obrigatório em `infra/github/ruleset-main.json`; hoje ele não está entre os 12 checks exigidos.
Aceite: PR que piora o LCP reprova; valor medido publicado no repositório.

**P5. Consultas agregadas no banco** · Impacto Médio · Esforço Médio · Migration
RPC única `dashboard_resumo(empresa_id)`; benefícios do lote em uma consulta com `.in('colaborador_id', ids)` paginada; suporte real a `head: true` na bridge.
Aceite: Dashboard com até 4 requisições de dados.

**P6. Web Vitals visíveis** · Impacto Baixo · Esforço Baixo · Código
Confirmar DSN em produção e criar painel de LCP, INP e CLS no Sentry. Corrigir `docs/PERFORMANCE.md`.
Aceite: p75 semanal consultável.

### Delta vs auditoria de 13/11/2026

- "Bundle sem baseline": **fechado em parte**. O baseline existe e roda no check obrigatório `Build` (`deploy.yml:97-101`), sem medir o inicial.
- "Lighthouse sem baseline publicada": **aberto**. Há pisos, mas frouxos e não obrigatórios.

### NÃO VERIFICADO

LCP, INP e CLS reais; tamanho atual do bundle; latência da bridge; índices.

---

## 15. QUALIDADE DE CÓDIGO

**Nota sugerida:** 7,0/10 — conjunto de gates acima da média para um time pequeno. Perde por regra de variável não usada desligada, erro de consulta ignorado em pontos de dinheiro e commit semântico que ninguém verifica.

### Checklist

| Item                          | Status | Evidência                                                                                                                                                 |
| ----------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linter sem warnings ignorados | ⚠️     | `--max-warnings=1`, mas `@typescript-eslint/no-unused-vars: 'off'` (`eslint.config.js:40`), testes fora do lint e 70 `eslint-disable` em 54 arquivos      |
| Formatter                     | ✅     | Prettier; CI confere só arquivos alterados                                                                                                                |
| Pre-commit                    | ✅     | Husky + lint-staged (`.husky/pre-commit`)                                                                                                                 |
| Style guide                   | ⚠️     | `AGENTS.md` cobre processo; não há guia de código                                                                                                         |
| God components                | ❌     | 243 funções com corpo acima de 200 linhas (heurística); 27 arquivos com 10+ `useState`; 0 `useReducer`                                                    |
| Prop drilling                 | ⚠️     | 31 de 433 interfaces de props com mais de 10 campos; máximo 27 (`FeedbacksTab.tsx`)                                                                       |
| SOLID                         | ⚠️     | Responsabilidade única violada nos arquivos grandes                                                                                                       |
| Tratamento de erro            | ⚠️     | 479 `catch`, 0 vazios, 57 só com comentário; rede global em `queryClient.ts:15-25`. Porém 75 consultas descartam `error`                                  |
| Conventional commits          | ❌     | `commitlint.config.js` existe; pacote ausente do lock, sem hook `commit-msg` e sem check no CI. O arquivo usa `module.exports` num projeto `type: module` |
| PR template                   | ✅     | `.github/PULL_REQUEST_TEMPLATE.md` com prova de verificação                                                                                               |
| Sem `console.log`             | ✅     | 1 ocorrência (`premiacoesService.ts:484`), removida no build                                                                                              |
| Sem TODO/FIXME                | ✅     | 18 resultados, todos a palavra "TODO" em português ou máscara `XX.XX`; 0 marcadores reais                                                                 |
| Sem segredos                  | ✅     | 0 padrões de chave em `src/`; gitleaks é check obrigatório                                                                                                |

### Evidências principais

- **Erro ignorado no cálculo da folha.** `calculoLoteService.ts:276, 287, 304, 316, 417, 458, 479` leem consignados, adiantamentos, ponto, horas extras, benefícios, VT e VA com `const { data } = await ...`. Se a leitura falhar, a folha é gravada **sem o desconto ou provento**. Comparar com `:145`, `:230` e `:269`, que tratam o erro. O mesmo ocorre em `cnabService.ts` (8 pontos) e `workflowService.ts` (11).
- Os 57 `catch` com comentário explicam o motivo; a amostra lida é aceitável.
- `eslint-disable` por regra: `react-refresh/only-export-components` 32, `react-hooks/set-state-in-effect` 17, `exhaustive-deps` 6, `incompatible-library` 4, `purity` 3, `preserve-manual-memoization` 3, `no-explicit-any` 2.
- Fixtures de demonstração são importadas por 22 arquivos de produção (`@/mocks/*`). Têm trava por `import.meta.env.DEV`; confirmar no build que saem do bundle.

### Ações corretivas

**Q1. Nenhuma consulta sem tratar erro** · Impacto Alto · Esforço Baixo · Código
Usar `unwrap` (`src/lib/supabaseResult.ts`, já usado no Dashboard) nos 75 pontos, começando pelos 7 da folha e 8 do CNAB. Trava:

```js
{ selector: "VariableDeclarator[init.type='AwaitExpression'] > ObjectPattern:has(Property[key.name='data']):not(:has(Property[key.name='error']))",
  message: 'Trate `error` ou use unwrap().' }
```

Restringir a regra a `src/services/**` se houver falso positivo.
Aceite: simular falha em `emprestimos_consignados` aborta o cálculo com mensagem.

**Q2. Ligar variável não usada** · Impacto Médio · Esforço Baixo · Config
`'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }]`, `noUnusedLocals: true` e limpeza dos cerca de 112 imports.
Aceite: `lint:ci` verde com a regra ligada.

**Q3. Commit semântico de verdade** · Impacto Baixo · Esforço Baixo · Config
Instalar `@commitlint/cli` e `config-conventional`, converter para `export default`, criar `.husky/commit-msg` e validar o título da PR no CI. Ou apagar o arquivo.
Aceite: título fora do padrão reprova.

**Q4. Reduzir God components** — ver M1.

### Delta vs auditoria de 13/11/2026

A auditoria anterior registrou "nenhum gap relevante". Os quatro itens acima são novos no registro. Também afirmava `babel-plugin-react-compiler` em uso: o React Compiler está **desligado por padrão** (`vite.config.ts:12-13, 87`).

### NÃO VERIFICADO

Resultado real de ESLint e Prettier; proporção de commits semânticos (clone sem histórico).

---

## 18. TIPAGEM

**Nota sugerida:** 7,0/10 — `strict`, zero `@ts-ignore`, tipos do banco amplamente usados e `any` quase eliminado. Perde porque o cliente aceita tabela e RPC inexistentes, respostas não são validadas em runtime e a geração de tipos é manual.

### Checklist

| Item                            | Status | Evidência                                                                                                                                           |
| ------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `strict: true`                  | ✅     | `tsconfig.json:19`; `noImplicitAny` e `strictNullChecks` incluídos                                                                                  |
| Opções extras                   | ❌     | `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch` em `false` (`:11-15`); `noUncheckedIndexedAccess` ausente |
| Zero `any`                      | ⚠️     | 130 no código (heurística): 128 em 3 áreas isentas de lint (`eslint.config.js:113-133`) e 2 no restante                                             |
| Tipos compartilhados front/back | ❌     | Zod 4 no front e 3.23.8/3.22.4 nas edges; schemas escritos duas vezes                                                                               |
| Enums/unions                    | ✅     | 0 `enum`, 346 `as const`, unions no domínio                                                                                                         |
| Generics                        | ✅     | `BaseService<T, C, U, RequireEmpresa>` exige `empresaId` em compilação                                                                              |
| Return types                    | ⚠️     | 1.113 funções exportadas com tipo, 760 sem (inclui componentes)                                                                                     |
| Null safety                     | ⚠️     | Cerca de 294 usos de `!.` em 88 arquivos                                                                                                            |
| Resposta validada em runtime    | ❌     | Zod em 25 arquivos, quase todo para **entrada**. Nenhum ponto encontrado que valide o retorno de tabela ou edge                                     |
| Props completas                 | ✅     | 433 interfaces de props                                                                                                                             |
| Tipos do banco gerados          | ⚠️     | `types.ts` cobre 443 tabelas e views e 196 funções; geração manual (`scripts/regenerate-supabase-types.sh`); o CI só detecta tabela nova sem tipo   |
| Zero `as` injustificado         | ❌     | 232 `as unknown as` em 113 arquivos; `cnabService.ts` tem 30                                                                                        |

### Evidências principais

- **Buraco no cliente.** A interseção em `client.ts:581` soma uma assinatura `from(table: string)`; a chamada com nome errado cai nela e compila. Prova: **22 chamadas `.rpc()`** usam funções ausentes de `types.ts`, como `admissao_anexar_documento_rh` (`ArquivosAdmissaoLista.tsx:171`) e `verificar_pin_quiosque` (`PontoKioskPage.tsx:159`), sem cast. Tabelas: 1 fora dos tipos (`vw_feedbacks_360_versao`).
- `[key: string]: unknown` (`client.ts:567`) também faz qualquer propriedade inexistente passar.
- O ratchet de `any` mostra 1, mas as 3 áreas isentas somam 128: `scripts/.any-baseline.json` dá impressão melhor que a real.
- `scripts/.types-drift-baseline.json`: 64 tabelas sem tipo; segundo `docs/agentes/decisoes-e-gaps.md:539`, a maior parte não existe em produção.
- Testes: 686 `as never` em 167 arquivos.

### Ações corretivas

**T1. Fechar o buraco do cliente** — ver A1. Impacto Alto.
Aceite extra: `supabase.from('tabela_que_nao_existe')` reprova no `tsc`.

**T2. Geração de tipos no CI** · Impacto Alto · Esforço Médio · Config
Job semanal e em PR que toque `supabase/migrations/`: gerar tipos do projeto canônico, comparar com o versionado e abrir PR quando houver diferença. Requer token de leitura da API de gestão como segredo.
Aceite: as 22 RPCs aparecem em `types.ts`; diferença reprova ou abre PR.

**T3. Validar respostas críticas** · Impacto Alto · Esforço Médio · Código
Schemas Zod de **saída** para `calcular-folha`, `calcular-rescisao`, `calcular-ferias`, `calcular-13-salario`, `folha_itens` e retorno CNAB; `edgeFunctionsService` passa a receber o schema.

```ts
invocar<S extends z.ZodType>(fn: string, body: unknown, saida: S): Promise<z.infer<S>>
```

Aceite: resposta com campo ausente gera erro claro, não `NaN` na tela.

**T4. Retirar as isenções de `any`** · Impacto Médio · Esforço Médio · Código
Remover o bloco `eslint.config.js:113-133` aos poucos. Ordem: `avaliacaoService.ts`, `TreinamentosPage.tsx`, `AvaliacaoPage.tsx`, demais.
Aceite: baseline honesto e decrescente até 0.

**T5. Opções extras do compilador** · Impacto Médio · Esforço Médio · Config
Agora: `noFallthroughCasesInSwitch`, `noImplicitReturns`, `noUnusedLocals`. Depois: `noUncheckedIndexedAccess` começando por `src/calculators` e `src/services/folha`.
Aceite: `typecheck` verde nos três projetos.

**T6. Contratos compartilhados** · Impacto Médio · Esforço Alto · Código
Pasta única de schemas usada pelo front e pelas edges via _import map_ do Deno, com Zod na mesma versão maior.
Aceite: schema de `calcular-folha` definido uma vez.

### Delta vs auditoria de 13/11/2026

- `noUnusedLocals:false`: **aberto**.
- "Tipos gerados requerem pipeline": **aberto**; há gates de drift e de `tableColumns`, não a geração.
- "Zod em 24 arquivos": hoje 25.

### NÃO VERIFICADO

Resultado de `npm run typecheck`. A aceitação de nomes inexistentes foi deduzida do tipo e das 22 chamadas, não compilada.

---

## Ordem recomendada

1. **Agora (1 a 2 dias):** A1 imediata (`returns`, `filter`), A3, Q1 na folha e no CNAB, paginação das consultas de dinheiro.
2. **Semana 1 e 2:** A2 completa, A4, P2, P3, T2.
3. **Semana 3 e 4:** A1 definitiva, T3, P4, Q2, M2, M3.
4. **Contínuo com ratchet:** M1, A5, T4, T5.

## Números medidos

`P` = lista de produção: `find src -name '*.ts' -o -name '*.tsx'`, excluindo `.test.`, `.spec.`, `__tests__`, `__mocks__`, `mocks/`, `test/`, `tests/`, `.stories.`, `setupTests`, `.d.ts`.

| Medida                                            | Valor                                                                    | Como                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| Arquivos em `src/`                                | 2.355: 1.338 produção, 1.016 teste/mocks, 1 `.d.ts`                      | `find` + `grep -E`                       |
| Linhas                                            | 481.696: 318.010 produção, 163.615 teste                                 | `cat \| wc -l`                           |
| Produção >200 / >300 / >500 / >1000 linhas        | 489 / 290 / 131 / 19                                                     | `wc -l` + `awk`                          |
| `: any`                                           | prod 73 em 17 arq.; teste 77 em 12                                       | `rg -c ':\s*any\b'` (inclui comentários) |
| `as any`                                          | prod 32 em 4; teste 17 em 7                                              | `rg -c '\bas any\b'`                     |
| `<any>` / `any[]`                                 | prod 1 / 56                                                              | `rg -c`                                  |
| `as unknown as`                                   | prod 232 em 113; teste 208 em 97                                         | `rg -c`                                  |
| `@ts-ignore` / `@ts-nocheck` / `@ts-expect-error` | prod 0 / 0 / 0; teste 0 / 0 / 1                                          | `rg -c`                                  |
| `eslint-disable`                                  | prod 70 em 54; teste 4 em 2                                              | `rg -c`                                  |
| `console.log` / `warn` / `error`                  | prod 1 / 10 / 7                                                          | `rg -c`                                  |
| TODO/FIXME/HACK/XXX                               | prod 18, todos falso positivo                                            | `rg -n` + leitura                        |
| `lazy()` / `<Route`                               | 114 / 125 em `App.tsx`                                                   | `rg -c`                                  |
| `supabase.from/rpc` por camada                    | components 146, pages 261, hooks 142, services 710                       | `rg -U` multilinha                       |
| Cadeias `from()` analisadas                       | 1.124; 841 com `select`; 281 `select *`, 209 sem limite                  | script de cadeias                        |
| Selects via bridge sem limite                     | 361 em 138 arq.; 67 em tabelas que crescem                               | script, heurística                       |
| Consultas sem `error`                             | 75 de 1.060, em 29 arquivos                                              | script                                   |
| `useQuery` / `useMutation`                        | 515 / 433                                                                | `rg -c`                                  |
| `staleTime` / `refetchInterval`                   | 111 em 79 / 19 em 16 (1 é comentário)                                    | `rg -c`                                  |
| Grafo de imports                                  | 7.770 arestas; 0 ciclos estáticos; 23 arquivos inalcançáveis             | script de grafo (Tarjan)                 |
| `catch`                                           | 479: 0 vazios, 57 só comentário, 74 relançam, 57 registram, 178 só toast | script                                   |
| Orçamento de bundle                               | 8.806 KB total, 908 KB maior chunk, 426 KB CSS                           | `scripts/.bundle-budget.json`            |

## Achados transversais

1. **Folha (lógica de negócio, integridade):** o cálculo no navegador combina corte em 100 linhas, erros ignorados e gravação item a item sem transação. Prioridade máxima.
2. **Segurança:** o cálculo no navegador grava `folha_itens` pela bridge, sem passar pela exigência de segundo fator que existe em `calcular-folha`. Conferir se a RLS de `folha_itens` exige o papel certo.
3. **Sessão expirada:** `client.ts` grava em `sessionStorage` o payload da escrita que falhou (`encerrarSessaoExpirada`), que pode conter salário e documento. A validade é de 1 h, mas o apagamento só ocorre em `lerRascunhoSessaoExpirada` (`client.ts:260`), que nenhum código de produção chama: o dado fica até a aba fechar. Avaliar em navegador compartilhado.
4. **Testes:** 282 suítes simulam o cliente de dados; falta uma suíte de contrato com o builder real. Há 239 asserções fracas registradas em `.weak-assertions-baseline.json`.
5. **Documentação:** `docs/PERFORMANCE.md` cita Redis e virtualização inexistentes; `CODE_TODOS.md` se atribui 9,5/10; `docs/agentes/arquitetura.md:22` chama o banco de "self-hosted".
6. **Privacidade:** `src/mocks/colaboradoresMock.ts` tem 13 linhas com CPF formatado e e-mails do domínio da empresa. O cabeçalho diz que são fictícios; confirmar, pois o repositório é público.
7. **CI:** o job Lighthouse não está entre os 12 checks obrigatórios.
8. **Instruções em arquivos do repositório:** `AGENTS.md` traz ordens para agentes de IA. Tratadas como dado; nenhuma foi seguida.
