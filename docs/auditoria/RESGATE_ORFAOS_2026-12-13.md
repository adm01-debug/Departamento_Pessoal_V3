# Órfãos superados — remoção com prova (2026-12-13)

Varredura de componentes sem importador **real** em `src/` (excluindo `*.test.*` e
`__tests__/`, que mascaram órfãos). Cada arquivo abaixo foi confrontado com o
substituto vivo que ocupa o mesmo papel; nada com capacidade exclusiva foi
removido.

| Removido                                             | Linhas | Motivo / substituto vivo                                                                                                                | Evidência                                                                                                 |
| ---------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/components/admissoes/ChipFiltroAuditoria.tsx`   | 87     | Consolidado na peça compartilhada `ui/filter-chip` (variante `brilho` cobre `tema`, `ponto`, contador e glow).                          | `AuditoriaAdmissoesContent.tsx:74` importa `FilterChip as ChipFiltro`; uso em `:917`.                     |
| `src/components/colaborador-detalhes/CampoInfo.tsx`  | 26     | Duplicata local: `DadosPessoaisTab` já define e usa o próprio `CampoInfo`.                                                              | `DadosPessoaisTab.tsx:26` (definição) e `:73`+ (uso).                                                     |
| `src/components/dashboard/SaudeResumoCard.tsx`       | 55     | Composição de layout que fundiria `WorkforceHealthScore` + `ResumoOperacionalCard`; os dois continuam montados separadamente na página. | `DashboardPage.tsx:593` e `:613`; `docs/auditoria/resgate/desligamentos-organograma-e-dashboards.md:150`. |
| `src/components/dashboard/AlertasProximasCard.tsx`   | 31     | Mesma composição: `AlertasRHWidget` e `ProximasAtividadesCard` seguem vivos e montados.                                                 | `AnalyticsSection.tsx:539`; `DashboardPage.tsx:618`.                                                      |
| `src/components/dashboard/QuickActionsMenu.tsx`      | 86     | Absorvido por `QuickActionsGrid` (8 atalhos; `BI e Metas` duplicava `/relatorios` e `Auditoria` apontava para rota inexistente).        | `QuickActionsGrid.tsx:54-58`; `QuickActionsGrid.test.tsx` já trava os 2 descartes.                        |
| `src/components/__tests__/QuickActionsMenu.test.tsx` | —      | Teste do componente removido; a cobertura equivalente vive no teste do grid.                                                            | `QuickActionsGrid.test.tsx` (`does NOT render %s`, resgate dos 2 atalhos).                                |
| `src/components/ui/data-table.tsx`                   | 102    | Scaffold shadcn sem consumidor; as telas usam `data-table-toolbar`/`data-table-pagination`.                                             | `EntityGridPageContainer.tsx:4,9`; `src/components/ui/index.ts` não reexporta.                            |
| `src/components/ui/form.tsx`                         | 131    | Scaffold shadcn sem consumidor.                                                                                                         | Nenhum import de `ui/form`.                                                                               |
| `src/components/ui/masked-input.tsx`                 | 54     | Scaffold shadcn sem consumidor.                                                                                                         | Nenhum import de `ui/masked-input`.                                                                       |
| `src/components/ui/page-header.tsx`                  | 34     | Duplicata do header usado: `layout/PageHeader` é o consumido pelas telas.                                                               | `AdminEpisFichasPage.tsx:3`; `AuditLogsPage` usa `layout/PageHeader`.                                     |
| `src/components/ui/sidebar.tsx`                      | 642    | Scaffold shadcn sem consumidor; o layout usa `AppSidebar`.                                                                              | `MainLayout.tsx:7` (`AppSidebar as Sidebar`); `layout/index.ts:2`.                                        |

**Verificação:** `npx tsc --noEmit` (rc=0), `npx tsc --noEmit -p tsconfig.tests.json` (rc=0) e
`vitest` dos testes vizinhos (`QuickActionsGrid`, `FGTSDigitalDashboard`, `ColaboradorDetalhesAbas`).

Método: para cada arquivo, busca pelo **nome do símbolo exportado** em todo `src/`
(excluindo o próprio arquivo e testes), porque import por barrel não aparece na
busca por caminho — foi assim que `EventTimeline` (vivo em `DashboardExecutivoPage`)
pareceu órfão numa primeira passada.
