# Órfãos de `src/` — varredura de 14/12/2026

Arquivos de `src/` com `export` e **inalcançáveis** a partir de `src/main.tsx` e `src/setupTests.ts`.
Barril que só re-exporta **não conta como uso**. Inclui ilhas (órfão importado só por órfão) e arquivo
usado só por teste.

Complementa [`README.md`](./README.md) (tipo `codigo-orfao` no `itens.csv`) com o veredicto por arquivo.

## Números

| | `main` (`1263954e`) | +PR #1577 | +PR #1585 |
|---|---:|---:|---:|
| Arquivos em `src/` | 2.295 | 2.297 | 2.296 |
| Produção | 1.330 | 1.330 | 1.330 |
| Teste | 965 | 967 | 966 |
| Alcançáveis | 1.293 | 1.294 | **1.301** |
| **Órfãos com export** | **36** | 35 | **28** |

**Por pasta (36 originais):** `mocks/gestaoMock` 4 · `mocks/layoutMock` 4 · `components/notifications` 3 ·
`components/ui` 3 · `components/auth` 2 · `services` 6 · `hooks` 2 · `lib` 2 · demais 1 cada.

**Categorias:** A 15 → **6** · B 6 · C 6 · D 9. Nove saíram de A pelas PRs #1577 e #1585.

**Rotas registradas sem link ou menu:** nenhuma órfã. Doze sem item no menu lateral, todas alcançáveis por
link interno ou URL (`inventario/estado/rotas.json`, `problemas: 0`).

## Critério das categorias

| | Definição |
|---|---|
| **A** | Feature perdida: tela, componente, hook ou serviço feito para uso e nunca ligado |
| **B** | Duplicata ou substituído: existe versão viva fazendo o mesmo |
| **C** | Morto: sem propósito atual |
| **D** | Intencional: tipos, barris, utilitário de teste |

B, C e D entram só como relatório: **não foram deletados, refatorados nem renomeados.**

## Tabela completa

| Arquivo | Cat | Evidência (arquivo:linha) | Destino |
|---|---|---|---|
| `src/mocks/gestaoMock/dados.ts` | A | `gate.ts:23` trava tripla; flag em `.env.example:101` | **LIGADO** — PR #1585, `client.ts:74-76` |
| `src/mocks/gestaoMock/esquema.ts` | A | idem | **LIGADO** — PR #1585 |
| `src/mocks/gestaoMock/index.ts` | A | `gestaoMockFetch` em `:91`, zero chamadores fora de `src/mocks/` | **LIGADO** — PR #1585, `client.ts:10` |
| `src/mocks/gestaoMock/gate.ts` | A | `isGestaoMockEnabled()` em `:23` | **LIGADO** — PR #1585 |
| `src/mocks/layoutMock/dados.ts` | A | `gate.ts:8`; flag em `.env.example:102` | **LIGADO** — PR #1585 |
| `src/mocks/layoutMock/postgrest.ts` | A | idem | **LIGADO** — PR #1585 |
| `src/mocks/layoutMock/index.ts` | A | `layoutMockFetch` em `:128`, zero chamadores | **LIGADO** — PR #1585, `client.ts:9` |
| `src/mocks/layoutMock/gate.ts` | A | `isLayoutMockEnabled()` em `:8` | **LIGADO** — PR #1585 |
| `src/utils/esocialEventosSST.ts` | A | gerador de CAT e ASO | **LIGADO** — PR #1577, `useESocial.ts:3`, `ESocialPage.tsx:88/255/267` |
| `src/mocks/pontoFluxoMock.ts` | A | `:87` expõe `serieFluxoEntradasDemonstrativa()` para gráfico; flag em `.env.example:104` | **BLOQUEADO** — §2.6: não é wrapper de fetch, é item próprio |
| `src/services/dominioService.ts` | A | consumidor existe (`CargosPage.tsx:273`, campo CBO em texto livre); `:97` é o único leitor de `public.cbo`; `:146` lê `public.rubricas`, **que não existe** (`42P01` ao vivo) | **BLOQUEADO** — §3 + §5/regra 8: `public.cbo` tem 0 linhas, ligar deixaria o autocomplete vazio e tiraria o texto livre que hoje funciona. Bloqueio de dado e schema, não de ligação |
| `src/services/dominioAlterdataService.ts` | A | `:1-12` usa `dominio.com/api/v1` e `api.alterdata.com.br` com `apiKey`/`clientSecret` | **BLOQUEADO** — §2.2: credencial e custo |
| `src/services/automacaoService.ts` | A | `:2` importa `whatsappService`; lê `v_colaboradores_pii_projetada` e envia WhatsApp | **BLOQUEADO** — §2.2: ação externa com PII de colaborador |
| `src/lib/useTracing.ts` | A | `:41-141` hook completo e autocontido, sem infra nova | **BLOQUEADO** — §2.4/§2.6: escolher quais serviços instrumentar é escopo inventado |
| `src/lib/tracedService.ts` | A | `:17` Proxy genérico; `:80` reexporta `useTracing` — o par é uma unidade | **BLOQUEADO** — §2.4/§2.6 |
| `src/services/encryptionService.ts` | B | criptografia sem ponto de uso vivo | Relatório — não tocar |
| `src/utils/cursorPagination.ts` | B | `src/hooks/useFeriasCursor.ts` vivo faz o mesmo | Relatório — não tocar |
| `src/components/auth/LoginForm.tsx` | B | `AuthPage` usa form próprio | Relatório — não tocar |
| `src/components/ui/stat-card.tsx` | B | páginas montam os cards inline | Relatório — não tocar |
| `src/components/notifications/NotificationItem.tsx` | B | `/notificacoes` roteada e viva; a página renderiza sem estes componentes | Relatório — não tocar |
| `src/components/notifications/NotificationList.tsx` | B | idem | Relatório — não tocar |
| `src/components/ui/timelineReveal.ts` | C | peça de apoio sem consumidor | Relatório — não tocar |
| `src/calculators/folhaCompleta.ts` | C | calculadora paralela à que roda hoje | Relatório — não tocar |
| `src/hooks/useActionStateHelper.ts` | C | helper sem consumidor | Relatório — não tocar |
| `src/hooks/validators.ts` | C | validadores duplicados em `src/schemas/` | Relatório — não tocar |
| `src/services/folha/provisoesService.ts` | C | provisões são calculadas na edge function | Relatório — não tocar |
| `src/services/cnabLayoutService.ts` | C | layout montado na edge `cnab-remessa` | Relatório — não tocar |
| `src/pages/index.ts` | D | barril de reexport | Relatório — não tocar |
| `src/components/index.ts` | D | barril | Relatório — não tocar |
| `src/components/ui/index.ts` | D | barril | Relatório — não tocar |
| `src/components/notifications/index.ts` | D | barril | Relatório — não tocar |
| `src/components/colaboradores/index.ts` | D | barril | Relatório — não tocar |
| `src/components/auth/index.ts` | D | barril | Relatório — não tocar |
| `src/types/index.ts` | D | barril de tipos | Relatório — não tocar |
| `src/assets/index.ts` | D | barril | Relatório — não tocar |
| `src/integrations/supabase/index.ts` | D | barril | Relatório — não tocar |

## Re-scan

```
main    (1263954e): arquivos_src 2295  alcancaveis 1293  orfaos 36
+#1577  (54056254): arquivos_src 2297  alcancaveis 1294  orfaos 35   esocialEventosSST orfao? false
+#1585  (7c8e18b1): arquivos_src 2296  alcancaveis 1301  orfaos 28   mocks ainda orfaos: NENHUM
```

**Na `main` os nove continuam órfãos**, porque nenhuma das duas PRs foi mergeada. O re-scan prova que a
ligação funciona nas branches: alcançáveis +1 e +8, órfãos 36 → 28.

## Por que nada foi mergeado

Os quatro checks obrigatórios vermelhos herdados da `main` deixam toda PR `blocked` (detalhe na seção 5.1 do
[`README.md`](./README.md)). Mergear exigiria o bypass do ruleset, que o `AGENTS.md §7.7-7.8` não autoriza sem
palavra do dono — e uma das PRs toca `src/integrations/supabase/client.ts`, o gateway.

## NÃO VERIFICADO

| Item | Comando / motivo |
|---|---|
| Deploy das PRs #1577 e #1585 em produção | Sem merge a Vercel não publica. `gh api repos/.../deployments` mostra só o deploy da `main` |
| Botão de SST e modo demonstração em tela de produção | Depende do deploy acima; exigiria sessão autenticada em `departamento-pessoal-v3.vercel.app`, não aberta |
| Existência do segredo `SUPABASE_DB_URL_READONLY` | `gh api repos/adm01-debug/Departamento_Pessoal_V3/actions/secrets` → **403 do proxy desta sessão** |
| Comportamento de `dominioAlterdataService` contra as APIs reais | Sem credencial; nenhum host externo foi chamado |
| As 12 rotas sem item de menu em navegação autenticada | Exigiria sessão em produção |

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
2. **`dominioService.ts`** estava como "integração Domínio sem credencial". Errado: é cache de *tabelas de
   domínio* (CBO, CNAE, IRRF, INSS), lê do próprio Supabase e não usa credencial nenhuma.
3. **`useTracing.ts` / `tracedService.ts`** citavam §7.8 (arquitetura). O certo é §2.4/§2.6 (escopo): o hook
   é autocontido, o que falta é decidir quais serviços instrumentar.
