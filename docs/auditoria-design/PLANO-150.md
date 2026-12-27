# PLANO DE 150 ETAPAS — Departamento_Pessoal_V3

Refinar, não refazer: nenhuma etapa muda estrutura de tela, fluxo, ordem do menu ou identidade. Onde uma etapa sobe a tabela para antes do gráfico, é só
a ordem dentro da mesma tela: nenhum bloco sai nem entra. Padrão e tokens:
[PADRAO-ALVO.md](./PADRAO-ALVO.md) · Medições: [AUDITORIA.md](./AUDITORIA.md).

A auditoria encontrou mais de 150 achados. Aqui estão as 150 de maior impacto; as outras 391 estão no
[backlog](#backlog-além-das-150), só com título.

**Como executar uma etapa**

1. Confira se as etapas em "Depende de" já estão mergeadas. Uma etapa = uma branch = uma PR.
2. As linhas citadas valem para a `main` em `8060320`. Se o arquivo mudou, procure pelo trecho entre aspas.
3. Rode o "Aceite" antes e depois. Ele falha hoje e tem de passar no fim.
4. `/avaliacao` tem layout congelado (`docs/protegido/DESEMPENHO-LAYOUT-PROTEGIDO.md`). `npm run verificar:layout` e
   `npm run verificar:tipografia` precisam continuar passando em qualquer etapa.
5. Marque `[x]` no Status, na mesma PR.

Impacto, esforço e risco: A alto, M médio, B baixo · P pequeno, M médio, G grande.

## Índice por onda

| Onda                            | Etapas      | Quantidade |
| ------------------------------- | ----------- | ---------: |
| 1 Quebras de design             | E001 a E041 |         41 |
| 2 Fundação                      | E042 a E056 |         15 |
| 3 Fontes e proporções globais   | E057 a E072 |         16 |
| 4 Componentes base              | E073 a E083 |         11 |
| 5 Telas das tarefas frequentes  | E084 a E102 |         19 |
| 6 Demais telas                  | E103 a E107 |          5 |
| 7 Estados e retorno             | E108 a E121 |         14 |
| 8 Navegação e acessibilidade    | E122 a E137 |         16 |
| 9 Responsivo, textos e formatos | E138 a E147 |         10 |
| 10 Blindagem                    | E148 a E150 |          3 |
| **Total**                       |             |    **150** |

Por tipo: Correção 91, Padronização 35, Ajuste 24.

## As 15 primeiras, se só der para fazer 15

Maior efeito por esforço, já na ordem de execução: nenhuma depende de etapa fora desta lista.

1. **E042** Ensinar o cn() a não apagar tamanho de texto nem sombra do sistema: uma função devolve o tamanho certo a todos os botões.
2. **E043** Criar as 8 cores próprias para texto, legíveis nos dois temas: vermelho e limão ficam legíveis nos dois temas.
3. **E044** Corrigir os tamanhos e pesos da escala de texto em um só lugar: a escala de letra passa a valer no sistema inteiro.
4. **E002** Fazer as barras de abas rolarem dentro da própria largura no celular: acaba com a maior parte da rolagem lateral no celular.
5. **E003** Deixar os botões do topo das telas quebrarem de linha no celular: botões do topo param de sumir no celular.
6. **E001** Fazer o cabeçalho caber na tela, com sino e avatar inteiros: nome, foto e sino inteiros em todas as telas.
7. **E011** Empilhar cada etapa do processamento da folha para acabar com a sobreposição: o cálculo da folha volta a ser legível.
8. **E012** Mostrar colaboradores como número e o valor inteiro nos 7 indicadores da folha: colaboradores deixam de aparecer como dinheiro.
9. **E020** Eliminar o vazio de 350 px entre indicadores e abas em Férias: os pedidos de férias sobem para a primeira tela.
10. **E013** Mostrar o nome da aba ativa na ficha do colaborador: a ficha mostra em que aba a pessoa está.
11. **E092** Fazer as abas Registros e Ajustes do Ponto abrirem o conteúdo que o nome promete: a aba Ajustes do Ponto abre os ajustes.
12. **E115** Pedir confirmação antes de exclusões definitivas em 1 clique: nada é apagado com um clique só.
13. **E024** Mostrar o período das faltas em dd/mm/aaaa numa linha só: o período da falta cabe em uma linha.
14. **E049** Organizar as camadas de sobreposição em 5 níveis com nome: prepara o cabeçalho de tabela que fica parado na rolagem.
15. **E081** Tabela base com linha de 48px e cabeçalho de 40px, fixo nas listas: mais registros por tela em todas as listas.

---

## Onda 1 — Quebras de design

### E001 — Fazer o cabeçalho caber na tela, com sino e avatar inteiros

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O bloco direito do cabeçalho passa da tela em 111 rotas a 1366 px (até 268 px) e em 112 rotas a 375 px (até 328 px).
- **Usuário percebe:** No notebook, o nome e a foto do usuário saem cortados na borda e 'DB Conectado' quebra em duas linhas. No celular, o sino some pela metade e a trilha fica por cima do nome da empresa.
- **Evidência:** `src/components/layout/Header.tsx:34`; `src/components/layout/Header.tsx:44`; `src/components/layout/Header.tsx:54`; `src/components/layout/Header.tsx:64`; `src/components/layout/MainLayout.tsx:55`; `src/components/ui/user-profile-menu.tsx:67` (trecho da primeira: `flex items-center justify-between h-14 px-4 lg:px-6`). Contagem: 111 rotas a 1366 px (26 px em 57 rotas, 16 px em 21, máximo 268 px em /colaboradores/editar/:id). 112 rotas a 375 px (86 px em 80 rotas, máximo 328 px).
- **Mudança:** Header.tsx.
  1. Faixa (L34): acrescentar `gap-3` depois de `justify-between`, para a busca não encostar no bloco direito.
  2. Botão de menu (L44): `lg:hidden` → `md:hidden`. O menu lateral já aparece a partir de 768 px e a gaveta é `md:hidden`, então entre 768 e 1023 px o botão não abre nada.
  3. Bloco esquerdo `flex items-center gap-4`: acrescentar `min-w-0 flex-1`. Bloco direito `flex items-center gap-3`: acrescentar `shrink-0`. Grupo voltar + trilha: `shrink-0`.
  4. Trilha (L54): `md:flex` → `hidden lg:flex`. Abaixo de 1024 px o PageLayout já mostra a própria trilha. As telas administrativas sem PageLayout ficam só com o Voltar abaixo de 1024 px até a E058.
  5. Botão de busca: acrescentar `min-w-11 overflow-hidden`. Texto (L64): `w-28 lg:w-72` → `min-w-0 max-w-72 flex-1`, mantendo `truncate`. A busca é o único item que encolhe.
  6. Selo do banco: `hidden lg:flex` → `hidden xl:flex`, mais `whitespace-nowrap shrink-0`. A latência em ms fica `hidden 2xl:flex`. O selo ganha `title` com o estado e a latência.
     user-profile-menu.tsx (L67): `hidden md:flex` → `hidden xl:flex`, com `min-w-0 max-w-44`. Nome e e-mail ganham `max-w-full truncate` e `title`.
     layout/EmpresaSelector.tsx, só na variante `header`: o bloco do nome recebe `hidden sm:block md:hidden` e o botão recebe `title` com o nome. Em 375 px e no tablet fica só o ícone. Fazer o mesmo no estado 'Cadastrar Empresa', com `aria-label="Cadastrar Empresa"` no link.
     i18n/LanguageSelector.tsx: remover `<span className="sm:hidden">` (fica só o globo) e trocar `hidden sm:inline` por `hidden 2xl:inline`.
     Não mudar nenhum item de lugar. Não mexer em sino, tema nem na marca do menu lateral.
- **Arquivos:** src/components/layout/Header.tsx; src/components/ui/user-profile-menu.tsx; src/components/layout/EmpresaSelector.tsx; src/components/i18n/LanguageSelector.tsx; testes a conferir: src/components/layout/**tests**/EmpresaSelector.header.test.tsx e src/components/ui/**tests**/user-profile-menu.test.tsx
- **Aceite:** `rg -n 'className="md:flex"|lg:hidden hover:bg-accent' src/components/layout/Header.tsx` = 0 (hoje 2). Em 375, 800, 1024, 1280, 1366 e 1920 px, em /dashboard, /colaboradores/novo, /colaboradores/editar/:id e /admin/sst/cat: `header.scrollWidth <= header.clientWidth`. Em 1366x768, sino, foto e nome aparecem inteiros e 'DB Conectado' fica em uma linha. Em 375 px, menu, empresa, tema, idioma, sino e foto aparecem inteiros. Entre 768 e 1023 px não há botão de menu sem efeito. Os dois testes citados passam. `npm run verificar:layout` e `npm run verificar:tipografia` passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** —
- **Status:** [ ]

### E002 — Fazer as barras de abas rolarem dentro da própria largura no celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A barra de abas base não tem largura máxima nem rolagem própria e estoura a tela em 19 rotas a 375 px, com até 731 px para fora em /ponto.
- **Usuário percebe:** No celular a página inteira desliza para o lado e várias abas ficam fora da tela, sem indício de que existem.
- **Evidência:** `src/components/ui/tabs.tsx:14`; `src/pages/RelatoriosPage.tsx:566`; `src/pages/FaltasPage.tsx:256`; `src/pages/RecrutamentoPage.tsx:637` (trecho da primeira: `inline-flex h-10 items-center justify-center rounded-md bg-muted p-1`). Contagem: 19 rotas a 375 px. Exemplos: /ponto 731 px (aba Gestão da Equipe), /lgpd 580, /obrigacoes-fiscais 512, /portal 406, /seguranca 382, /dashboard-executivo 329, /ferias 327, /sst 311, /recrutamento 198. São 57 usos de `<TabsList` no projeto.
- **Mudança:** src/components/ui/tabs.tsx.
  1. TabsList (L14): `inline-flex h-10 items-center justify-center` → `inline-flex h-10 max-w-full items-center justify-start overflow-x-auto overflow-y-hidden no-scrollbar`. O resto da linha fica igual. `no-scrollbar` já existe em src/index.css.
  2. TabsTrigger: acrescentar `shrink-0` depois de `inline-flex`.
     Ajustes locais, onde o pai impede a barra de encolher.
  3. RelatoriosPage L566: `flex justify-between items-center mb-6` → `flex flex-col items-start gap-3 mb-6 sm:flex-row sm:items-center sm:justify-between`.
  4. FaltasPage L256: `flex items-center gap-2` → `flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center`. O `<Tabs>` da L258 recebe `className="max-w-full"`.
  5. RecrutamentoPage L637: envolver a `AnimatedTabsList` inteira em `<div className="w-full min-w-0 md:w-auto md:shrink-0">`. O `md:shrink-0` é obrigatório: sem ele a barra é esmagada a partir de 768 px. A busca do Pipeline ao lado é da E033.
     Não editar src/components/ui/animated-tabs.tsx, porque /avaliacao usa.
     Conferir a olho as listas que passam classe própria: ConfiguracoesPage, ColaboradorDetalhesPage, ESocialPage, PlanoCargosSalariosPage, FeriasAuditTimeline, PendenciasDetailDialog e ConfigPanels. Classes locais continuam vencendo. A barra do ESocial passa a alinhar à esquerda, o que é esperado.
     Fora daqui: botões do topo e /workflows e /descontos (E003), filtros de candidatos de /admissoes (E015) e altura e raio das abas (E080).
- **Arquivos:** src/components/ui/tabs.tsx; src/pages/RelatoriosPage.tsx; src/pages/FaltasPage.tsx; src/pages/RecrutamentoPage.tsx; teste a conferir: src/pages/**tests**/RecrutamentoTablist.test.tsx
- **Aceite:** `rg -c 'max-w-full.*overflow-x-auto' src/components/ui/tabs.tsx` = 1 (hoje sem resultado). Em 375 px, `main.scrollWidth <= main.clientWidth` em /lgpd, /obrigacoes-fiscais, /portal, /seguranca, /dashboard-executivo, /relatorios, /desligamentos e /recrutamento. Medir o `main`, não o documento. Em /ponto, /ferias e /sst, a barra de abas termina dentro da tela; a sobra que resta ali vem dos botões e cartões e zera na E003. Em /admissoes, medir as abas Dashboard, Kanban e Auditoria. A barra rola com o dedo até a última aba e a primeira aparece inteira ao abrir. Em 768 e 1024 px, /seguranca não rola a página. Em 1366x768, as barras que já cabiam ficam iguais e a de /recrutamento mantém a largura de hoje. O teste citado passa. `npm run verificar:layout` e `npm run verificar:tipografia` passam.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E003 — Deixar os botões do topo das telas quebrarem de linha no celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O bloco de ações do cabeçalho de página não quebra de linha e joga botões para fora da tela em 12 rotas a 375 px, com até 338 px em /esocial.
- **Usuário percebe:** No celular, botões como 'Novo' e 'Exportar' ficam cortados ou somem, e a página desliza para o lado. No tablet, o título é espremido em até 4 linhas.
- **Evidência:** `src/components/layout/PageLayout.tsx:97`; `src/components/layout/PageLayout.tsx:69`; `src/pages/ESocialPage.tsx:238`; `src/pages/AdminTelemetriaPage.tsx:231`; `src/pages/WorkflowsPage.tsx:215`; `src/pages/FeriasPage.tsx:356` (trecho da primeira: `{actions && <div className="flex items-center gap-2">{actions}</div>}`). Contagem: Estouro a 375 px: /esocial 338, /ferias 298, /colaboradores 286, /sst 206, /workflows 165, telemetria 156, /descontos 150, /notificacoes 17, /passivo-trabalhista 13, edição de colaborador 9, /ponto 7, extintores 3. São 1 bloco base, 8 grupos internos e 5 barras de página. Em /sst o título ocupa 4 linhas a 768 e a 1024 px.
- **Mudança:** 1) PageLayout.tsx, em três pontos. L69: `flex flex-col sm:flex-row sm:items-center justify-between gap-4` → `flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4`. L70, bloco do título: `flex items-center gap-3` → `flex min-w-0 items-center gap-3 sm:flex-1 sm:basis-72`. L97: `flex items-center gap-2` → `flex flex-wrap items-center gap-2`. O título reserva 288 px. Quando os botões não cabem ao lado, descem inteiros para a linha de baixo, em vez de espremer o título. 2) Grupo dentro de `actions={}`: `flex items-center gap-2` ou `flex gap-2` → `flex flex-wrap items-center gap-2`. Linhas: ColaboradoresPage 316, ColaboradorFormPage 165, NotificacoesPage 207, PassivoTrabalhistaPage 250, ESocialPage 238, SSTPage 162, PontoPage 468, FeriasPage 174. Não mudar a ordem dos botões. 3) FeriasPage L356: `grid gap-6 lg:grid-cols-2` → `grid grid-cols-1 gap-6 lg:grid-cols-2`. Sem isso, dois cartões ainda passam 42 px da tela a 375 px. 4) AdminExtintoresPage L326 e AdminCatPage L254: `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-4`. Ícone do título (L329 `h-8 w-8` e L257 `h-7 w-7`) → `h-5 w-5 shrink-0`. Ícones dos indicadores (Extintores L444 e Cat L244): acrescentar `shrink-0`. 5) AdminTelemetriaPage L231: → `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`. L239: → `flex flex-wrap items-center gap-2`. Ícone L233: `h-7 w-7` → `h-5 w-5 shrink-0`. 6) WorkflowsPage L215: → `flex flex-col gap-3 mb-4 sm:flex-row sm:items-center sm:justify-between`. Botão 'Novo Workflow': acrescentar `w-full sm:w-auto`. 7) DescontosPage L183: → `flex flex-wrap items-center justify-between gap-2`.
  As demais telas que usam PageLayout herdam só o item 1.
- **Arquivos:** src/components/layout/PageLayout.tsx; src/pages/ColaboradoresPage.tsx; src/pages/ColaboradorFormPage.tsx; src/pages/NotificacoesPage.tsx; src/pages/PassivoTrabalhistaPage.tsx; src/pages/ESocialPage.tsx; src/pages/SSTPage.tsx; src/pages/PontoPage.tsx; src/pages/FeriasPage.tsx; src/pages/AdminExtintoresPage.tsx; src/pages/AdminCatPage.tsx; src/pages/AdminTelemetriaPage.tsx; src/pages/WorkflowsPage.tsx; src/pages/DescontosPage.tsx
- **Aceite:** `rg -nU 'actions=\{\n\s*<div className="flex (items-center )?gap-2">' src/pages/{ColaboradoresPage,ColaboradorFormPage,NotificacoesPage,PassivoTrabalhistaPage,ESocialPage,SSTPage,PontoPage,FeriasPage}.tsx` = 0 blocos (hoje 8). Em 375 px, `main.scrollWidth <= main.clientWidth` em 11 das 12 rotas e todos os botões do topo aparecem inteiros. Em /passivo-trabalhista restam só os valores da Composição (E034). Em 768 e 1024 px, nenhum botão do topo sai da tela e o título de /sst e de /esocial fica em uma linha. A sobra de /colaboradores a 768 px vem dos filtros (E085). Em 1366x768, os botões continuam ao lado do título; a única tela em que descem para a linha de baixo é /folha/calcular, cujo título passa de 2 linhas para 1. `npm run verificar:layout` e `npm run verificar:tipografia` passam, porque /avaliacao usa o PageLayout.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E002
- **Status:** [ ]

### E004 — Corrigir os 7 degradês vermelhos e laranja que somem no meio do botão

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Sete degradês usam classe que não existe (`/70/70`, `destructive-glow`, `warning-glow`) e terminam transparentes, inclusive no botão Saída do ponto.
- **Usuário percebe:** O botão de bater a Saída começa vermelho e desbota até sumir, com texto difícil de ler.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:58`; `src/pages/ESocialPage.tsx:730`; `src/pages/FaltasPage.tsx:207`; `src/pages/PassivoTrabalhistaPage.tsx:248`; `src/components/dashboard/AnalyticsSection.tsx:410`; `src/components/layout/MobileBottomNav.tsx:13` (trecho da primeira: `gradient: 'from-destructive to-destructive/70/70'`). Contagem: 7 linhas em 6 arquivos: ESocialPage 730, PassivoTrabalhistaPage 248, FaltasPage 207 e 253, AnalyticsSection 410, PontoClockRegister 58, MobileBottomNav 13.
- **Mudança:** Botões com texto ficam em vermelho sólido.
  1. PontoClockRegister L58: `from-destructive to-destructive/70/70` → `from-destructive to-destructive text-destructive-foreground`. Só a Saída muda. Os outros três botões seguem com texto escuro.
  2. ESocialPage L730: `from-destructive to-destructive/70/70` → `from-destructive to-destructive`, e `text-primary-foreground` → `text-destructive-foreground`. A variante final desse botão é da E077.
     Peças decorativas ficam com degradê válido.
  3. FaltasPage L207 e L253: `to-destructive/70/70` → `to-destructive/70`.
  4. PassivoTrabalhistaPage L248 e MobileBottomNav L13: `to-destructive-glow` → `to-destructive/70`.
  5. AnalyticsSection L410: `to-warning-glow` → `to-warning/70`.
  6. Ícone sobre fundo vermelho (FaltasPage L206 e PassivoTrabalhistaPage L247): `text-primary-foreground` → `text-destructive-foreground`.
     Não criar token novo.
- **Arquivos:** src/components/ponto/PontoClockRegister.tsx; src/pages/ESocialPage.tsx; src/pages/FaltasPage.tsx; src/pages/PassivoTrabalhistaPage.tsx; src/components/dashboard/AnalyticsSection.tsx; src/components/layout/MobileBottomNav.tsx
- **Aceite:** `rg -n '/70/70|destructive-glow|warning-glow' src -g '!**/__tests__/**'` = 0 (hoje 7). Em /ponto, a 1366x768, nos temas claro e escuro, o botão Saída fica vermelho até a borda direita e o texto tem contraste de 4,5:1 ou mais (calculado: 4,80 no claro e 7,27 no escuro). Em /faltas e /passivo-trabalhista, o ícone do título aparece sobre fundo vermelho inteiro.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E005 — Tornar legível o texto dos avisos sobre fundo claro de sucesso, alerta e informação

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Dez textos em seis arquivos usam a cor feita para fundo cheio sobre fundo de 5% a 20%: sucesso e informação dão 1,05:1 no claro e alerta dá 1,24:1 no escuro.
- **Usuário percebe:** No tema claro, 'Tudo em conformidade!' fica branco no branco. No tema escuro, 'Inconsistências Detectadas' fica preto no preto. O aviso parece vazio.
- **Evidência:** `src/pages/ProvisoesPage.tsx:213`; `src/components/ponto/PontoInconsistencyPanel.tsx:245`; `src/components/beneficios/BeneficiosDashboard.tsx:141`; `src/components/portal/PortalRegimentoCard.tsx:207`; `src/components/afastamentos/AfastamentoForm.tsx:305`; `src/pages/RecrutamentoPage.tsx:814` (trecho da primeira: `text-sm font-bold text-warning-foreground`). Contagem: 10 linhas: ProvisoesPage 213 e 223, PontoInconsistencyPanel 245, 265, 271 e 334, BeneficiosTab 134, BeneficiosDashboard 141, PortalRegimentoCard 207, AfastamentoForm 305. Mais 1 selo com `bg-slate-100` em RecrutamentoPage 814 (1,29:1 no escuro).
- **Mudança:** 1) Nas 10 linhas: `text-success-foreground`, `text-warning-foreground` e `text-info-foreground` → `text-foreground`. O fundo e a borda coloridos já dizem o estado. 2) Ícones continuam com a cor do estado. Onde o ícone herdava a cor da linha, dar a cor a ele com `text-warning`: AfastamentoForm L306 (`AlertTriangle`) e, em PontoInconsistencyPanel, o `Zap` da L266 e o `CheckCircle` do botão 'Aprovar Exceção' (L338). Ícones que já têm cor própria não mudam. 3) RecrutamentoPage L814: `rounded-lg bg-slate-100 font-medium` → `rounded-lg font-medium`. A variante `secondary` já traz fundo e texto certos. 4) Não mexer em PortalRegimentoCard L193. Ali o fundo é verde cheio e o uso está certo.
- **Arquivos:** src/pages/ProvisoesPage.tsx; src/components/ponto/PontoInconsistencyPanel.tsx; src/components/colaborador-detalhes/BeneficiosTab.tsx; src/components/beneficios/BeneficiosDashboard.tsx; src/components/portal/PortalRegimentoCard.tsx; src/components/afastamentos/AfastamentoForm.tsx; src/pages/RecrutamentoPage.tsx
- **Aceite:** `rg -n 'text-(success|warning|info)-foreground' src/pages/ProvisoesPage.tsx src/components/ponto/PontoInconsistencyPanel.tsx src/components/colaborador-detalhes/BeneficiosTab.tsx src/components/beneficios/BeneficiosDashboard.tsx src/components/portal/PortalRegimentoCard.tsx src/components/afastamentos/AfastamentoForm.tsx` = 1 linha, só PortalRegimentoCard 193 (hoje 11). `rg -n 'bg-slate-100' src/pages/RecrutamentoPage.tsx` = 0 (hoje 1). Em 1366x768, nos dois temas, os avisos de /ponto, /provisoes e /beneficios têm contraste de 4,5:1 ou mais.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E006 — Corrigir nomes e valores da lista de holerites que somem no tema escuro

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A lista de holerites usa cor fixa em 6 linhas de conteúdo, e o nome do colaborador é cinza-escuro sobre fundo escuro.
- **Usuário percebe:** No tema escuro o nome da pessoa desaparece da lista. Sobram só os valores.
- **Evidência:** `src/pages/HoleritesPage.tsx:250`; `src/pages/HoleritesPage.tsx:256`; `src/pages/HoleritesPage.tsx:259`; `src/pages/HoleritesPage.tsx:172` (trecho da primeira: `<span className="font-bold text-slate-800">`). Contagem: 11 classes de cor fixa em 7 linhas. Seis linhas são desta etapa: 172, 173, 174, 250, 256 e 259. A linha 130 (ícone do título) fica com a etapa do cabeçalho. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) L250: `text-slate-800` → `text-foreground`. 2) L256: `text-emerald-600` → `text-success`. No claro o contraste vai de 3,77:1 para cerca de 3,2:1 até a E043, que ajusta o tom de texto desse token sem editar esta tela. 3) L259: `text-rose-600` → `text-destructive-vivid`. O token já existe em tailwind.config.js e dá 4,80:1 no claro e 4,49:1 no escuro. Não usar `text-destructive` agora: no escuro ele dá 1,99:1 até a E043. 4) Fios dos totais: L172 `from-emerald-500 to-teal-500` → `from-success to-success/70`. L173 `from-rose-500 to-red-500` → `from-destructive to-destructive/70`. L174 `from-blue-500 to-indigo-500` → `from-info to-info/70`.
  Não mexer na L130.
- **Arquivos:** src/pages/HoleritesPage.tsx
- **Aceite:** `rg -n '(slate|emerald|teal|rose|red|blue|indigo)-[0-9]' src/pages/HoleritesPage.tsx` retorna só a linha 130, ou 0 se ela já tiver sido tratada (hoje 7 linhas). Em /holerites, com ao menos um holerite carregado (a captura de demonstração mostra erro de carga), a 1366x768 e no tema escuro, o nome do colaborador é lido com contraste de 4,5:1 ou mais. Proventos seguem verdes e descontos seguem vermelhos nos dois temas.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E007 — Fazer o portal de contratação do candidato respeitar o tema escuro

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O portal fixa cor clara em 42 linhas, enquanto cartões e textos seguem o tema, e deixa título a 1,41:1 no escuro e branco sobre limão a 1,25:1.
- **Usuário percebe:** O candidato com tema escuro vê um cartão escuro sobre página branca. Depois do código, os títulos quase somem.
- **Evidência:** `src/pages/ContratacaoPage.tsx:256`; `src/pages/ContratacaoPage.tsx:281`; `src/pages/ContratacaoPage.tsx:310`; `src/pages/ContratacaoPage.tsx:340`; `src/pages/ContratacaoPage.tsx:566`; `src/components/contratacao/TokenInput.tsx:40` (trecho da primeira: `items-center justify-center p-4 bg-slate-50`). Contagem: 42 linhas: 41 em ContratacaoPage e 1 em TokenInput. São 41 ocorrências de `slate`, 4 de `bg-white`, 4 de `text-white` e 1 de `text-amber-600`; algumas dividem a mesma linha.
- **Mudança:** Trocar em ContratacaoPage.tsx e TokenInput.tsx.
  1. Fundo de página `bg-slate-50` (L256, L273 e TokenInput L40) → `bg-background`.
  2. `bg-white` (L275, 291, 340 e 521) → `bg-card`.
  3. `bg-slate-50` de campo só leitura, bloco ou ícone, e todo `bg-slate-100` e `bg-slate-200` → `bg-muted`. As linhas finas `h-px bg-slate-*` → `bg-border`.
  4. `text-slate-800` e `text-slate-700` → `text-foreground`. `text-slate-600`, `500` e `400` → `text-muted-foreground`.
  5. `border-slate-*` → `border-border`.
  6. Ícone L279 e etapa atual L310: `text-white` → `text-primary-foreground`. Etapa concluída L308: `text-white` → `text-success-foreground`.
  7. Botão 'Assinar Contrato' ativo (L669): `bg-success hover:bg-success/90 text-white shadow-success/20 shadow-lg` → `bg-primary text-primary-foreground hover:bg-primary/90`. Inativo: `bg-muted text-muted-foreground`.
  8. L566: `text-amber-600` → `text-warning`.
     O contrato gerado traz fundo branco e texto escuro próprios (src/services/contratacaoService.ts L50) e continua parecendo papel. Não mexer nele.
     A área onde se desenha a assinatura continua branca. Não mexer em src/components/admissao/SignaturePad.tsx nem em src/components/ui/signature.
     Fora daqui: rodapé em 375 px (E040) e texto menor que 12 px (E066).
- **Arquivos:** src/pages/ContratacaoPage.tsx; src/components/contratacao/TokenInput.tsx; teste a conferir: src/components/**tests**/TokenInput.test.tsx
- **Aceite:** `rg -n 'slate-|bg-white|text-white|amber-' src/pages/ContratacaoPage.tsx src/components/contratacao` = 0 (hoje 42 linhas). Em /contratacao, a 1366x768 e a 375 px, no tema escuro, a página, o topo e o cartão ficam escuros e os títulos das 4 etapas têm contraste de 4,5:1 ou mais. No tema claro a tela continua clara. A área de assinatura é branca nos dois temas e o traço aparece. O teste citado passa.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E008 — Mostrar os ícones de relógio e calendário dos campos de hora e mês no tema escuro

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O CSS tem 0 declarações de color-scheme, então o navegador desenha em preto, sobre fundo escuro, o ícone dos 28 campos nativos de hora, mês e data com hora.
- **Usuário percebe:** No tema escuro, dá para ver onde clicar para escolher a hora ou o mês.
- **Evidência:** `src/index.css:79`; `src/index.css:226`; `src/pages/EscalasPage.tsx:219`; `src/pages/ProvisoesPage.tsx:286`; `src/pages/HoleritesPage.tsx:147`; `src/components/afastamentos/AfastamentoForm.tsx:416` (trecho da primeira: `--background: 240 10% 96%;`). Contagem: 28 campos em 20 arquivos: 16 de hora, 8 de mês e 4 de data com hora; 0 declarações de color-scheme. Os campos só de data não entram: o Input já os troca pelo DatePicker do sistema (src/components/ui/input.tsx:63).
- **Mudança:** Em src/index.css, duas linhas:
  1. no início do `:root` (L77): `color-scheme: light;`
  2. no início do `.dark` (L219): `color-scheme: dark;`
     Não recolorir o ícone campo a campo.
     A mudança vale para todo controle nativo (seletor aberto, lista, caixa de marcar, preenchimento automático). As barras de rolagem já têm cor própria no arquivo e devem ficar iguais.
     Olhar nos dois temas: /escalas (Nova Escala), /provisoes, /login e a prévia de documento, que abre em iframe.
- **Arquivos:** src/index.css
- **Aceite:** `rg -n '^\s*color-scheme:' src/index.css` = 2 linhas (hoje 0). No tema escuro, `getComputedStyle` do campo de mês de /provisoes dá color-scheme `dark` (hoje `normal`), e o relógio de Nova Escala (/escalas) e o calendário de /provisoes e /holerites aparecem claros. No tema claro continuam escuros. `npm run verificar:layout` e `npm run verificar:tipografia` passam.
- **Impacto:** M · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E009 — Tornar legível a linha do tempo de Afastamentos no tema escuro

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A janela Histórico de Evolução usa 47 cores soltas feitas só para o tema claro: no escuro, a data da perícia fica com contraste de cerca de 1:1 (o mínimo é 4,5:1).
- **Usuário percebe:** No tema escuro, as datas, os prazos e a perícia do afastamento passam a ser lidos, sem blocos brancos no meio da janela.
- **Evidência:** `src/components/afastamentos/AfastamentoTimeline.tsx:204`; `src/components/afastamentos/AfastamentoTimeline.tsx:130`; `src/components/afastamentos/AfastamentoTimeline.tsx:96`; `src/components/afastamentos/AfastamentoTimeline.tsx:87`; `src/components/afastamentos/AfastamentoTimeline.tsx:135`; `src/components/afastamentos/AfastamentoTimeline.tsx:30` (trecho da primeira: `text-sm font-bold text-blue-900`). Contagem: 47 cores soltas e 4 brancos fixos em 36 linhas; 19 textos de 9 a 11 px. Contraste calculado no escuro: 1,0:1 na data da perícia e no rótulo 'Novo Período', 1,1:1 em 'Período Anterior', 1,5:1 na nova data. No claro, o título em limão tem 1,25:1. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Tudo em AfastamentoTimeline.tsx, com tokens que já existem. A cor fica no fundo, na borda e no ícone; o texto usa foreground.
  1. Título (L30): tirar `text-primary` da div; pôr `text-primary` só no ícone.
  2. Prorrogação (L81-165): marcador `orange-500` → `border-warning` e `bg-warning`. Card L84: tirar `border-orange-100`. Fundos `orange-50/50` → `bg-warning/10`. Círculos `orange-100` e `orange-200/50` → `bg-warning/15`. Bordas → `border-border`; a barra da L160 → `border-warning`. Ícones → `text-warning`.
  3. Perícia (L185-230): o mesmo com info: `border-info`, fundo `bg-info/10`, círculo `bg-info/15`, ícone `text-info`. Card L188: tirar borda e fundo azuis. Círculo do Total Acumulado (L144): `bg-info/15 text-info`.
  4. `bg-white` (L130, 143, 214) → `bg-card border border-border`.
  5. Todo texto laranja ou azul → `text-foreground`; rótulo pequeno → `text-muted-foreground`. Não usar text-warning nem text-info em texto: no claro ficam em 2,1:1 e 2,9:1 até a E043.
  6. Selos L87, 191 e 208: `variant="outline"` com `border-transparent bg-warning/15` ou `border-transparent bg-info/15`. O outline já traz text-foreground e evita o fundo limão ao passar o mouse. L124: outline com `border-transparent bg-warning text-warning-foreground`, sem h-5.
  7. Texto de 9 a 11 px: em Badge, apagar a classe de tamanho (a base já é 12 px); nos demais → `text-caption`. Tirar `uppercase` e `tracking-wider` em todos. 'EXTENDIDO' → 'Estendido'; 'AGENDADO' → 'Agendado'. Não usar text-overline nem text-badge: hoje medem 10 px.
- **Arquivos:** src/components/afastamentos/AfastamentoTimeline.tsx; teste a conferir: src/components/**tests**/AfastamentoTimeline.test.tsx
- **Aceite:** `rg -n '(orange|blue)-[0-9]|bg-white|text-white' src/components/afastamentos/AfastamentoTimeline.tsx` = 0 (hoje 36 linhas). `rg -o 'text-\[(9|10|11)px\]' src/components/afastamentos/AfastamentoTimeline.tsx` = 0 (hoje 19). `rg -n 'EXTENDIDO|text-primary font-semibold' src/components/afastamentos/AfastamentoTimeline.tsx` = 0 (hoje 2). Em /afastamentos, menu da linha > Ver Linha do Tempo, com prorrogação e perícia cadastradas: todo texto tem contraste de 4,5:1 ou mais nos dois temas e nenhum bloco branco aparece no escuro. O teste AfastamentoTimeline passa.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E010 — Mostrar o nome dos 4 indicadores no cartão Saúde RH do Dashboard

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A medalha de 160 px e a grade de 2 colunas deixam os 4 rótulos ilegíveis a 1366 px, como 'P...' e 'F...'.
- **Usuário percebe:** Vê 12.5%, 1.5%, 0 e 5 sem nome. Não dá para saber qual é turnover e qual é absenteísmo.
- **Evidência:** `src/components/dashboard/WorkforceHealthScore.tsx:141`; `src/components/dashboard/WorkforceHealthScore.tsx:237`; `src/components/dashboard/WorkforceHealthScore.tsx:258`; `src/components/dashboard/WorkforceHealthScore.tsx:259` (trecho da primeira: `const size = bare ? 76 : isCompact ? 140 : 160;`). Contagem: 4 de 4 rótulos ilegíveis a 1366 px, 1 cortado a 1920 e 2 cortados a 375.
- **Mudança:** Em WorkforceHealthScore.tsx, no modo padrão.
  1. L141: `160` → `120`. Os modos `bare` (76) e compacto (140) não mudam.
  2. L237: `cn('grid gap-2.5', isCompact ? 'grid-cols-1' : 'grid-cols-2')` → `"grid grid-cols-1 gap-1"`. Uma coluna sempre, inclusive em 1920. Atualizar o comentário acima, que fala só do modo compacto.
  3. Botão de cada item: `p-2.5` → `px-2 py-1`, para compensar a altura.
  4. L258: acrescentar `title={m.label}`.
  5. L259: remover a seta `ChevronRight` e o import. Ela é invisível e reserva 12 px. O fundo no hover já indica o clique.
     Em 1024 px a coluna é mais estreita e 2 rótulos ainda podem cortar; o `title` cobre o caso e a densidade geral do Dashboard é da E084.
- **Arquivos:** src/components/dashboard/WorkforceHealthScore.tsx; teste a conferir: src/components/**tests**/WorkforceHealthScore.test.tsx
- **Aceite:** `rg -n 'ChevronRight|grid-cols-2' src/components/dashboard/WorkforceHealthScore.tsx` = 0 (hoje 3). Em /dashboard, a 375, 1280, 1366 e 1920 px, Turnover, Absenteísmo, Passivo e Férias aparecem inteiros, sem reticências (`scrollWidth <= clientWidth` em cada rótulo). Em 1366x768 o cartão fica no máximo 32 px mais alto do que hoje (de 317 para 349 px na simulação). O teste citado passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E011 — Empilhar cada etapa do processamento da folha para acabar com a sobreposição

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** As 5 etapas dividem cerca de 700 px (117 px cada) com ícone, texto, selo e seta na mesma linha, e se sobrepõem a 1366 e a 1920 px.
- **Usuário percebe:** Lê 'Fechamen' cortado e o selo 'Pendente' por cima do texto e do ícone vizinho. Não dá para saber em que etapa a folha está.
- **Evidência:** `src/components/folha/FolhaPipeline.tsx:86`; `src/components/folha/FolhaPipeline.tsx:34`; `src/components/folha/FolhaPipeline.tsx:58`; `src/components/folha/FolhaPipeline.tsx:61` (trecho da primeira: `<div className="grid grid-cols-1 lg:grid-cols-5 gap-4">`). Contagem: 5 de 5 etapas sobrepostas a 1366 e a 1920 px. O corte na borda aparece a 1366.
- **Mudança:** Em FolhaPipeline.tsx.
  1. L86: `lg:grid-cols-5` → `xl:grid-cols-5`. Entre 1024 e 1279 px cada coluna teria cerca de 70 px, então ali continua a lista de uma coluna, igual à do celular.
  2. L34: `flex items-center gap-3` → `flex min-w-0 items-center gap-3 xl:flex-col xl:items-start xl:gap-2`.
  3. Ícone da etapa: `p-3` → `p-3 xl:p-2`.
  4. Bloco de texto: `flex-1 min-w-0` → `min-w-0 flex-1 xl:w-full xl:flex-none`.
  5. Nome da etapa: `text-body` → `text-label`. Descrição segue `text-caption`. Montar a classe do nome com template string, sem `cn()`: até a E042, o `cn()` descarta o tamanho quando há cor junto.
  6. Selo (L58): tirar `text-[10px]` do `Badge` e envolver o texto em `<span className="text-caption">`. Não usar `text-badge`, que ainda vale 10 px. O selo fica abaixo do texto.
  7. Remover a seta da L61, a propriedade `isLast` e o import `ChevronRight`. A ordem das colunas já mostra a sequência.
- **Arquivos:** src/components/folha/FolhaPipeline.tsx; teste a conferir: src/components/**tests**/FolhaPipeline.test.tsx
- **Aceite:** `rg -n 'lg:grid-cols-5|text-\[10px\] shrink-0|ChevronRight' src/components/folha/FolhaPipeline.tsx` = 0 (hoje 4). Em /folha/calcular, a 1366x768 e a 1920 px, as 5 etapas mostram nome, descrição e selo inteiros, sem texto sobre texto, e cada etapa tem `scrollWidth <= clientWidth`. Em 1024 e 375 px as etapas aparecem em lista, sem corte. O teste citado passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E012 — Mostrar colaboradores como número e o valor inteiro nos 7 indicadores da folha

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Os 7 cartões têm cerca de 141 px a 1366 e cortam um valor de 9 dígitos, e o de Colaboradores mostra 'R$ 0,00' em vez de uma quantidade.
- **Usuário percebe:** Lê 'Colaboradores R$ 0,00' e o total da folha perde os últimos dígitos sem aviso.
- **Evidência:** `src/components/folha/FolhaKPIs.tsx:49`; `src/components/folha/FolhaKPIs.tsx:90`; `src/components/folha/FolhaKPIs.tsx:100`; `src/components/folha/FolhaKPIs.tsx:77`; `src/components/folha/FolhaKPIs.tsx:88` (trecho da primeira: `<AnimatedNumber value={value} format={formatCurrency} />`). Contagem: 7 de 7 cartões cortados com R$ 123.456.789,00 a 1366. 1 de 7 com formato errado. 1 ícone invertido. Esqueleto com 6 cartões e tela com 7.
- **Mudança:** Em FolhaKPIs.tsx.
  1. `FolhaKPI` ganha a propriedade `format?: (n: number) => string`, com `formatCurrency` como padrão, usada na L49. Colaboradores passa `format={(n) => formatNumber(n, { decimals: 0 })}`, com `formatNumber` de `@/utils/format`.
  2. Total Bruto (L100): `TrendingDown` → `TrendingUp`.
  3. Grade do conteúdo e do esqueleto, em uma constante única: `grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12`.
  4. A ordem dos 7 cartões não muda. Os 4 primeiros recebem `xl:col-span-3`. Os 3 últimos recebem `xl:col-span-4`. Custo Empresa recebe também `md:col-span-2`, para não sobrar buraco em duas colunas.
  5. Valor: `text-xl font-display font-bold` → `text-h3 tabular-nums whitespace-nowrap`. Não usar `cn()` com cor nessa linha.
  6. Abaixo de 768 px, ícone, título e valor ficam na mesma linha: `CardContent` → `flex items-center gap-2 p-4 md:block`. O título recebe `order-2 min-w-0 flex-1` e o valor recebe `order-3`. O bloco do ícone troca `mb-2` por `md:mb-2`.
  7. Título: `text-[11px]` → `text-caption`, com `md:mt-1` no lugar de `mt-1`.
  8. O invólucro animado recebe o `col-span` e `h-full`. O `Card` recebe `h-full`.
  9. Esqueleto: `Array(6)` → 7 cartões, cada um dentro de uma `div` com o mesmo `col-span`, porque `KPICardSkeleton` não aceita `className`.
  10. O teste (L42) passa a esperar 7 esqueletos, não 6.
      O degradê roxo do Custo Empresa não é desta etapa. Os centavos durante a contagem são da E139.
- **Arquivos:** src/components/folha/FolhaKPIs.tsx; src/components/**tests**/FolhaKPIs.test.tsx
- **Aceite:** `rg -n 'lg:grid-cols-7|lg:grid-cols-6|Array\(6\)|format=\{formatCurrency\}' src/components/folha/FolhaKPIs.tsx` = 0 (hoje 4). Em /folha/calcular com 11 colaboradores, o cartão mostra '11', sem 'R$'. Em 1366x768, 1024, 768 e 375 px, R$ 123.456.789,00 aparece inteiro nos 6 cartões de dinheiro. Nenhuma fileira termina com buraco e os cartões da mesma fileira têm a mesma altura. O esqueleto e o conteúdo usam a mesma grade, com 7 cartões. O teste citado passa.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E013 — Mostrar o nome da aba ativa na ficha do colaborador

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** As 9 abas da ficha não têm `relative z-10` nem alinhamento em linha, então o destaque cobre o nome da aba ativa e a barra chega a 74 px.
- **Usuário percebe:** A aba em que a pessoa está vira um retângulo vazio. 'Jornada & Ponto' quebra em duas linhas.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:12`; `src/pages/ColaboradorDetalhesPage.tsx:339`; `src/pages/ColaboradorDetalhesPage.tsx:342`; `src/components/ui/animated-tabs.tsx:116`; `src/components/colaboradores/AnimatedDossieTabs.tsx:49` (trecho da primeira: `import { AnimatedTabsList, AnimatedTabsTrigger } from`). Contagem: 9 abas em 1 tela, nas 3 larguras e nos 2 temas.
- **Mudança:** Usar a versão pronta que o sistema já tem.
  1. ColaboradorDetalhesPage.tsx L12: importar `AnimatedDossieTabsList` e `AnimatedDossieTabsTrigger` de `@/components/colaboradores/AnimatedDossieTabs`, sem apelido.
  2. `<AnimatedTabsList …>` → `<AnimatedDossieTabsList value={activeMainTab} onValueChange={setActiveMainTab}>`. Apagar `containerClassName`, `highlightClassName` e `listClassName`.
  3. Os 9 gatilhos: `<AnimatedTabsTrigger value="x" className="rounded-lg font-body px-6 gap-2">` → `<AnimatedDossieTabsTrigger value="x" className={ABA_DOSSIE}>`, com a constante `ABA_DOSSIE = 'shrink-0 px-3 data-[state=active]:text-foreground'`. O `text-foreground` troca o limão da versão pronta, que no tema claro dá cerca de 1,1:1.
  4. Manter valores, ícones, textos e ordem das 9 abas.
  5. Atualizar o comentário das linhas 330 a 334.
  6. Atualizar src/pages/**tests**/ColaboradorDetalhesAbas.test.tsx: import de `AnimatedDossieTabs`, `<AnimatedDossieTabsList` e os 9 `<AnimatedDossieTabsTrigger value=`.
     Não editar src/components/ui/animated-tabs.tsx, porque /avaliacao usa. Não mudar AnimatedDossieTabs.tsx, porque outras telas usam.
- **Arquivos:** src/pages/ColaboradorDetalhesPage.tsx; src/pages/**tests**/ColaboradorDetalhesAbas.test.tsx
- **Aceite:** `rg -c '<AnimatedTabsTrigger' src/pages/ColaboradorDetalhesPage.tsx` sem resultado (hoje 9). Em /colaboradores/:id, a 1366x768 e a 375 px, nos dois temas, cada uma das 9 abas, quando ativa, mostra ícone e texto na mesma linha e legíveis. A barra tem até 48 px de altura (hoje 74). Se não couber, a barra rola por dentro e a página não. O teste citado passa. `npm run verificar:layout` e `npm run verificar:tipografia` passam.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E014 — Impedir que nome longo expulse Status e Ações da lista de colaboradores

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Nome, e-mail, cargo e departamento não têm largura máxima, e um nome de 80 caracteres faz a tabela rolar 234 px e a linha chegar a 175 px.
- **Usuário percebe:** Um único nome comprido esconde o status e os botões de todo mundo. O CPF também aparece partido em duas linhas.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:191`; `src/components/colaboradores/ColaboradorTable.tsx:202`; `src/components/colaboradores/ColaboradorTable.tsx:210`; `src/components/colaboradores/ColaboradorTable.tsx:211`; `src/components/colaboradores/ColaboradorTable.tsx:224` (trecho da primeira: `font-display font-medium text-sm leading-tight truncate`). Contagem: 4 textos sem limite de largura. CPF e selo de passagem quebram em 2 linhas a 1366, com linhas de 67 a 71 px.
- **Mudança:** Em ColaboradorTable.tsx.
  1. Nome (L191): acrescentar `max-w-[220px] 2xl:max-w-[320px]` e `title={c.nome_completo}`.
  2. E-mail: o mesmo limite, com `title` igual ao texto já mascarado. Nunca pôr o e-mail aberto no `title`.
  3. Cargo (L210) e departamento (L211): acrescentar `block max-w-[160px] truncate` e `title` com o valor.
  4. CPF (L202): acrescentar `whitespace-nowrap tabular-nums` e tirar o prefixo 'CPF: '. A coluna se chama Identificação e a matrícula continua com 'MAT:'. A máscara `pii.cpf` fica como está.
  5. Selo de passagem (L224): acrescentar `whitespace-nowrap`.
  6. src/components/**tests**/ColaboradorTable.test.tsx, linhas 63 e 70: esperar o CPF sem o prefixo.
     Abaixo de 1366 px a tabela ainda rola por dentro (cerca de 72 px a 1280), bem menos do que hoje. Alinhamento das colunas, altura da linha e opacidade das ações são da E085.
- **Arquivos:** src/components/colaboradores/ColaboradorTable.tsx; src/components/**tests**/ColaboradorTable.test.tsx
- **Aceite:** `rg -c 'max-w-\[(220|160)px\]' src/components/colaboradores/ColaboradorTable.tsx` = 4 (hoje sem resultado). Em /colaboradores, a 1366x768, com nome de 80 caracteres, Status e Ações ficam visíveis sem rolagem lateral e as linhas têm até 60 px. O nome completo aparece ao passar o mouse. Todo CPF e todo selo ocupam uma linha. Em 1920 px o nome mostra até 320 px. O teste citado passa.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E015 — Encaixar a barra de filtros de candidatos na tela, com 'Limpar filtros' visível

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A linha com 1 busca, 5 filtros e 2 botões é proibida de quebrar e estoura 76 px a 1366, 162 px a 1280 e 811 px a 375.
- **Usuário percebe:** Para limpar os filtros é preciso rolar a página para o lado. No celular a aba fica quase inutilizável.
- **Evidência:** `src/components/admissoes/GestaoCandidatos.tsx:1442`; `src/components/admissoes/GestaoCandidatos.tsx:1451`; `src/components/admissoes/GestaoCandidatos.tsx:1480` (trecho da primeira: `<div className="flex flex-nowrap items-center gap-2">`). Contagem: 1 linha com 8 itens. Sobra lateral medida: 2 px a 1440, 76 a 1366, 162 a 1280, 418 a 1024 e 811 a 375.
- **Mudança:** Em GestaoCandidatos.tsx.
  1. L1442: `flex flex-nowrap items-center gap-2` → `flex flex-wrap items-center gap-2 xl:flex-nowrap xl:gap-1 2xl:gap-2`. De 1280 px em diante continua uma linha só. Abaixo disso quebra. O vão de 4 px é o que faz a linha caber em 1280 px.
  2. Busca (L1451): `relative min-w-[180px] flex-1` → `relative min-w-[180px] flex-1 basis-full md:basis-0`.
  3. Os 5 invólucros `motion.div` dos filtros recebem `className="min-w-[100px]"`.
  4. Os 5 seletores: `w-[136px] min-w-[100px]` → `w-[136px] min-w-[100px] max-w-full`. Cada um cai para 121 px a 1366 e 104 px a 1280, e tudo cabe.
  5. O bloco de botões segue `ml-auto flex shrink-0`. 'Mais filtros' e 'Limpar filtros' continuam juntos.
  6. Trocar os comentários que defendem a linha única em qualquer largura.
  7. src/components/**tests**/GestaoCandidatos.test.tsx, linhas 522 a 580: a faixa passa a exigir `flex-wrap` e `xl:flex-nowrap`, no lugar de exigir `flex-nowrap` e proibir `flex-wrap`. Manter a exigência de que os dois botões tenham o mesmo pai.
     A barra de abas da tela é da E002.
- **Arquivos:** src/components/admissoes/GestaoCandidatos.tsx; src/components/**tests**/GestaoCandidatos.test.tsx
- **Aceite:** `rg -n '"flex flex-nowrap items-center gap-2"' src/components/admissoes/GestaoCandidatos.tsx` = 0 (hoje 1). Em /admissoes, aba Gestão de Candidatos, a 1280 e a 1366x768, tudo fica em uma linha, 'Limpar filtros' aparece inteiro e `main.scrollWidth <= main.clientWidth`. Em 375 px a busca ocupa a primeira linha, os filtros quebram abaixo e a página não rola para o lado. O teste citado passa.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** E002
- **Status:** [x]

### E016 — Manter Cancelar e Criar Admissão sempre visíveis na janela Nova Admissão

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Título, campos e rodapé rolam juntos, e a janela de 692 px a 1366x768 abre com os 2 botões do rodapé 16 px abaixo da borda.
- **Usuário percebe:** Abre a janela, preenche e não acha o botão de salvar.
- **Evidência:** `src/components/admissoes/NovaAdmissaoDialog.tsx:211`; `src/components/admissoes/NovaAdmissaoDialog.tsx:364` (trecho da primeira: `className="grid max-h-[90vh] gap-3 overflow-y-auto p-5"`). Contagem: 1 janela. A 1366x768 é preciso rolar 73 px para ver os botões. A 375x812 a área também rola (33 px).
- **Mudança:** Em NovaAdmissaoDialog.tsx L364, rodapé: `flex justify-end gap-2 pt-2` → `sticky -bottom-5 z-10 -mx-5 -mb-5 flex justify-end gap-2 border-t border-border bg-background px-5 py-3`. O `-bottom-5`, o `-mx-5` e o `-mb-5` compensam o `p-5` do contêiner da L211, que não muda. Sem o `-mb-5` o rodapé sobe 20 px no fim da rolagem. O fundo é o mesmo da janela.
  Não mudar campos, ordem, textos nem animação.
  A cor do botão é da E076. O espaço entre botões em janelas no celular é da E041.
- **Arquivos:** src/components/admissoes/NovaAdmissaoDialog.tsx; teste a conferir: src/components/**tests**/NovaAdmissaoDialog.test.tsx
- **Aceite:** `rg -c 'sticky -bottom-5' src/components/admissoes/NovaAdmissaoDialog.tsx` = 1 (hoje sem resultado). Em /admissoes, ao abrir Nova Admissão a 1366x768 e a 375x812, Cancelar e Criar Admissão aparecem inteiros sem rolar. Rolando até o fim, o campo Observações fica todo visível acima do rodapé, e o rodapé continua colado na borda de baixo. Durante a rolagem nenhum campo aparece por cima dos botões. O teste citado passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E017 — Conter os cartões da jornada de integração na largura do celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A grade não define coluna no celular, e cada cartão passa 75 px da tela a 375 px, ou 447 px com nome longo.
- **Usuário percebe:** No celular, o percentual, a data de início e o botão 'Ver onboarding' ficam cortados.
- **Evidência:** `src/pages/OnboardingPage.tsx:234`; `src/components/admissoes/OnboardingCard.tsx:264` (trecho da primeira: `<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">`). Contagem: Todos os cartões da grade: 75 px para fora com nome comum e 447 px com nome de 80 caracteres.
- **Mudança:** Em OnboardingPage.tsx L234: `grid gap-4 sm:grid-cols-2 xl:grid-cols-3` → `grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3`. O `grid-cols-1` limita a coluna à largura da tela e o corte com reticências, que já existe no cartão, passa a valer.
  Não mexer em OnboardingCard.tsx.
- **Arquivos:** src/pages/OnboardingPage.tsx
- **Aceite:** `rg -c 'grid grid-cols-1 gap-4 sm:grid-cols-2' src/pages/OnboardingPage.tsx` = 1 (hoje sem resultado). Em /onboarding, a 375 px, com nome comum e com nome de 80 caracteres, `main.scrollWidth <= main.clientWidth`, e o percentual, a data e 'Ver onboarding' aparecem inteiros. Em 1366x768 e 1920 px a grade continua com 3 colunas.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E018 — Trazer o menu de ações de Desligamentos para dentro da tabela em 1366

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 1366 a tabela de 10 colunas passa 35 px da largura do card (79 px com nome extremo), corta o menu de ações e o nome quebra em mais de uma linha (linha de 81 px, até 201 px no caso extremo).
- **Usuário percebe:** O botão de três pontos volta a aparecer inteiro e o nome da pessoa cabe em uma linha.
- **Evidência:** `src/components/desligamentos/GestaoDesligamentos.tsx:346`; `src/components/desligamentos/GestaoDesligamentos.tsx:347`; `src/components/desligamentos/GestaoDesligamentos.tsx:371`; `src/components/desligamentos/GestaoDesligamentos.tsx:377`; `src/components/desligamentos/GestaoDesligamentos.tsx:395` (trecho da primeira: `<TableHead className={HEAD_CLASS}>Motivo</TableHead>`). Contagem: 1 tabela, 10 colunas; 35 px a mais em 1366 e 79 px no caso extremo; em 1920 não sobra nada fora
- **Mudança:** 1) Título Motivo (L346): `className={HEAD_CLASS}` → `className={cn(HEAD_CLASS, 'hidden 2xl:table-cell')}`. 2) Célula Motivo (L395): acrescentar `hidden 2xl:table-cell` e `title={d.motivo || undefined}`, mantendo `max-w-[200px] truncate`. 3) Nome (L371): acrescentar `block max-w-[150px] truncate` e `title={d.colaborador?.nome_completo}`. 4) Cargo (L377) e departamento (L378): acrescentar `max-w-[130px] truncate` nos dois, com `title={d.colaborador?.cargo || undefined}` e `title={d.colaborador?.departamento || undefined}`. 5) Atualizar o comentário das L344-345: abaixo de 1536 px o motivo fica no painel de detalhe (DesligamentoDetailSheet.tsx:497), que abre ao clicar na linha. Não mexer nas outras colunas nem na altura do cabeçalho (E081).
- **Arquivos:** src/components/desligamentos/GestaoDesligamentos.tsx
- **Aceite:** `rg -c "hidden 2xl:table-cell" src/components/desligamentos/GestaoDesligamentos.tsx` retorna 2 (hoje não retorna nada). Em 1366x768 a tabela não rola na horizontal, o menu de ações aparece inteiro, nome e cargo ficam em uma linha cada, e a linha tem até 80 px mesmo com nome de 80 letras. Em 1536 e 1920 a coluna Motivo aparece e a tabela não rola. Clicar na linha em 1366 mostra o motivo no detalhe, no bloco Observações.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E019 — Mostrar inteiro o Valor Total Rescisões no indicador de Desligamentos

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O valor usa truncate sem dica: em 375 'R$ 11.040,00' vira 'R$ 11. ...', em 1366 um valor de 6 dígitos vira 'R$ 123.456...' e o 5º card fica sozinho na 3ª fileira do celular.
- **Usuário percebe:** O total a pagar em rescisões pode ser lido por completo no celular e no notebook.
- **Evidência:** `src/components/desligamentos/DesligamentoKPIs.tsx:73`; `src/components/desligamentos/DesligamentoKPIs.tsx:54` (trecho da primeira: `<p className="text-lg font-display font-bold truncate">{kpi.value}</p>`). Contagem: 1 de 5 indicadores cortado; 1 card sem par em 375
- **Mudança:** 1) Grade (L54): `grid-cols-2 lg:grid-cols-5` → `grid-cols-2 lg:grid-cols-6 xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.4fr)]`, com `gap-3` mantido. 2) Guardar o vão em um campo `span` de cada item do array e aplicar no `motion.div` que envolve o Card, não no Card: Total e Pendentes `lg:col-span-3 xl:col-span-1`; Concluídos e Este Mês `lg:col-span-2 xl:col-span-1`; Valor Total Rescisões `col-span-2 xl:col-span-1`. A fileira de 5 passa a valer só a partir de 1280 px, porque em 1024 px o valor não cabe em 1/5 da largura. Em 768 px ficam 2 colunas, porque o menu aberto deixa só cerca de 462 px úteis. 3) Valor (L73): tirar `truncate`, usar `whitespace-nowrap tabular-nums` e `title={String(kpi.value)}`. 4) Quadrado do ícone (L67): acrescentar `shrink-0`. Não trocar o rótulo de 10 px (E068) nem o respiro do card (item do backlog).
- **Arquivos:** src/components/desligamentos/DesligamentoKPIs.tsx
- **Aceite:** `rg -n "font-bold truncate" src/components/desligamentos/DesligamentoKPIs.tsx` retorna 0 linhas (hoje 1). Em 375, 768, 1024, 1280 e 1366, 'R$ 123.456,78' aparece inteiro dentro do card. Em 375 e 768 nenhum card fica sozinho com espaço vazio ao lado. Em 1366 e 1920 os 5 cards ficam em uma fileira. `npx vitest run src/components/__tests__/DesligamentoKPIs.test.tsx` passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E020 — Eliminar o vazio de 350 px entre indicadores e abas em Férias

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Os 6 indicadores (149 px de altura) dividem a linha com o cartão de Insights (476 px): sobra um retângulo vazio de cerca de 790 x 350 px em 1366, as abas começam em y=694 e a primeira linha de dado em y=980.
- **Usuário percebe:** Some o buraco escuro no meio da tela, e as solicitações de férias aparecem sem rolar tanto.
- **Evidência:** `src/pages/FeriasPage.tsx:326`; `src/pages/FeriasPage.tsx:331`; `src/pages/FeriasPage.tsx:335`; `src/components/ferias/FeriasKPIs.tsx:28`; `src/components/ferias/FeriasInsights.tsx:95` (trecho da primeira: `<div className="grid lg:grid-cols-4 gap-6 mb-8">`). Contagem: 1 tela, 5 abas afetadas; 0 linhas de dado visíveis em 1366x768; vazio de cerca de 1206 x 205 px em 1920
- **Mudança:** 1) FeriasPage L326-333: remover a grade de 4 colunas e deixar `<FeriasKPIs stats={stats} />` sozinho, em largura total. 2) Mover `<FeriasInsights stats={stats} />` para logo depois de `</Tabs>`, em largura total. O cartão continua visível nas 5 abas, agora abaixo do conteúdo; o texto e os botões dele continuam iguais. 3) FeriasKPIs L28: remover `mb-8`, pois o PageLayout já dá 24 px (`space-y-6`). 4) FeriasInsights: remover `h-full` do Card e envolver a lista de insights (só o `map`, não o estado vazio) em `<div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))]">`, para 1, 2 ou 3 avisos preencherem a largura. Letras e botões do cartão ficam para a E095. A função `handleLink` não muda: ela não acha as abas hoje, e isso é defeito de função, fora desta etapa.
- **Arquivos:** src/pages/FeriasPage.tsx; src/components/ferias/FeriasKPIs.tsx; src/components/ferias/FeriasInsights.tsx
- **Aceite:** `rg -n "mb-8" src/components/ferias/FeriasKPIs.tsx` e `rg -n "lg:grid-cols-4 gap-6 mb-8" src/pages/FeriasPage.tsx` retornam 0 linhas (hoje 1 em cada). Em 1366x768 a barra de abas começa em y até 400, o vão entre indicadores e abas é de 24 px e a aba Solicitações mostra pelo menos 2 linhas inteiras sem rolar. Em 1920 não há faixa vazia ao lado dos indicadores. Nas 5 abas o cartão de Insights aparece abaixo do conteúdo e ocupa a largura toda. `npx vitest run src/components/__tests__/FeriasKPIs.test.tsx src/components/__tests__/FeriasInsights.test.tsx` passa.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [ ]

### E021 — Impedir que as abas do Plano de Cargos cubram o conteúdo no celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A lista de 5 abas quebra em 3 linhas em 375, mas a base fixa a altura em 40 px (h-10): duas linhas vazam da faixa e 'Mercado' fica escrito por cima do texto do conteúdo.
- **Usuário percebe:** No celular as abas ficam em uma faixa só, que desliza com o dedo, e o texto abaixo volta a ser legível.
- **Evidência:** `src/pages/PlanoCargosSalariosPage.tsx:52`; `src/components/ui/tabs.tsx:14` (trecho da primeira: `<TabsList className="flex-wrap">`). Contagem: 1 lista com 5 abas; 3 linhas em 375 numa faixa de 40 px
- **Mudança:** L52: `<TabsList className="flex-wrap">` → `<TabsList>`. A rolagem lateral, o alinhamento à esquerda e a largura máxima vêm da base corrigida na E002, então a página não precisa de classe própria. Não alterar ui/tabs.tsx aqui.
- **Arquivos:** src/pages/PlanoCargosSalariosPage.tsx
- **Aceite:** `rg -n '<TabsList className="flex-wrap">' src/pages/PlanoCargosSalariosPage.tsx` retorna 0 linhas (hoje 1). Em 375 as 5 abas ficam em uma linha, dentro da faixa cinza, nenhuma cruza o texto do conteúdo e 'Mercado' é alcançada deslizando a faixa. A página não rola na horizontal. Em 1366 as 5 abas aparecem inteiras, como hoje.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E002
- **Status:** [x]

### E022 — Fazer as 8 abas da Gestão da Equipe caberem na tela do notebook

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 1366 a barra de 8 abas passa cerca de 16 a 20 px do limite do conteúdo; em 375 ela estica a página em 731 px (esta parte é resolvida na base pela E002).
- **Usuário percebe:** No notebook a aba 'Arquivos fiscais' aparece inteira, sem encostar na borda da tela.
- **Evidência:** `src/pages/PontoPage.tsx:733`; `src/pages/PontoPage.tsx:755`; `src/components/ui/tabs.tsx:14` (trecho da primeira: `<TabsList className="bg-muted/30 p-1 mb-6">`). Contagem: 1 barra com 8 abas (L734 a L755), 1082 px de largura em 1062 px úteis em 1366
- **Mudança:** Nos 8 `TabsTrigger` das L734 a L755: `className="gap-2"` → `className="gap-1.5 px-2"`. São 2 px a menos entre ícone e texto e 8 px a menos de respiro por aba, 80 px no total: a barra vai de 1082 para 1002 px. A folga de 60 px cobre a troca de fonte da E046. Não pôr classe de rolagem na TabsList: ela vem da E002. Não mudar rótulos nem ordem (E092).
- **Arquivos:** src/pages/PontoPage.tsx
- **Aceite:** `rg -c '<TabsTrigger value="[a-z-]+" className="gap-2">' src/pages/PontoPage.tsx` não retorna nada (hoje 8). Na aba Gestão da Equipe: em 1366, com o menu aberto, as 8 abas aparecem inteiras e a barra termina dentro da largura dos cards acima, sem rolagem. Em 375 a página não rola na horizontal e as 8 abas são alcançadas deslizando a barra. Em 1920 nada fica cortado.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E002
- **Status:** [x]

### E023 — Mostrar o domingo inteiro no calendário semanal de Turnos em 1366

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A grade da semana tem largura mínima de 832 px dentro de um card de 776 px em 1366: 56 px do domingo ficam escondidos, sem barra de rolagem visível.
- **Usuário percebe:** A semana aparece completa, de segunda a domingo, sem o último turno cortado ao meio.
- **Evidência:** `src/components/turnos/CalendarioSemanal.tsx:370`; `src/components/turnos/CalendarioSemanal.tsx:135`; `src/components/turnos/CalendarioSemanal.tsx:248`; `src/components/turnos/CalendarioSemanal.tsx:119` (trecho da primeira: `min-h-full w-full min-w-[52rem] flex-col p-2`). Contagem: 1 das 7 colunas cortada; 56 px ocultos em 1366
- **Mudança:** 1) L370: `min-w-[52rem]` → `min-w-[48rem]` (768 px, cabe nos 776 px). 2) Constante GRADE (L135): primeira coluna `10.5rem` → `8.5rem` (136 px), o que dá 85 px por dia em 1366. 3) Célula de turno (L248): `px-1.5` → `px-1`, mantendo `@min-[121px]:px-2` da linha seguinte. Sem esta troca 'Administrativo' vira 'Administrati...' em 85 px. 4) Atualizar o comentário das L116 a L125 com os novos valores: 8.5rem, 48rem e cerca de 85 px por dia em 1366. Nomes longos de colaborador passam a terminar em reticências; o `truncate` e o `title` com o nome completo já existem, não mexer. Tamanhos de letra e altura das células ficam para a E104.
- **Arquivos:** src/components/turnos/CalendarioSemanal.tsx
- **Aceite:** `rg -n "52rem|10\.5rem" src/components/turnos/CalendarioSemanal.tsx` retorna 0 linhas (hoje 4). Em 1366x768, com o menu aberto, as 7 colunas aparecem inteiras até o domingo, sem rolagem horizontal, e 'Administrativo' não é cortado. Em 1920 a grade continua ocupando o card. Em 375 a rolagem fica dentro do card, com o nome fixo à esquerda. `npx vitest run src/components/turnos/__tests__/CalendarioSemanal.test.tsx` passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E024 — Mostrar o período das faltas em dd/mm/aaaa numa linha só

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O período sai cru do banco ('2026-12-18 → 2026-10-24') e quebra no meio em 6 de 6 linhas: 2 linhas em 1366 (altura de 73 px) e 5 em 375 (133 px).
- **Usuário percebe:** As datas da falta aparecem no formato brasileiro, inteiras, em uma linha.
- **Evidência:** `src/pages/FaltasPage.tsx:431`; `src/pages/FaltasPage.tsx:433`; `src/pages/FaltasPage.tsx:430`; `src/pages/FaltasPage.tsx:446`; `src/pages/FaltasPage.tsx:447` (trecho da primeira: `<TableCell className="font-body text-sm">`). Contagem: 6 de 6 linhas quebradas em 1366; 1 tabela de 8 colunas
- **Mudança:** 1) Importar `formatDate` de '@/utils/format'. A função trata data pura sem fuso (src/utils/format.ts, L54 a L57), então o dia não muda. 2) Período (L431-434): `{formatDate(f.data)}{f.data_fim && f.data_fim !== f.data ? ` a ${formatDate(f.data_fim)}` : ''}` e célula com `whitespace-nowrap tabular-nums`. 3) CID (L446): acrescentar `whitespace-nowrap`. 4) Para a tabela não passar a rolar em 1366: nome (L430) com `max-w-[160px] truncate` e `title={f.colaborador?.nome_completo}`; motivo (L447) `max-w-[150px]` → `max-w-[120px]` e `title={f.motivo || undefined}`. Altura de célula e botões ficam para a E081. A E141 não precisa voltar nesta coluna.
- **Arquivos:** src/pages/FaltasPage.tsx
- **Aceite:** `rg -n '\{f\.data\}|\$\{f\.data_fim\}' src/pages/FaltasPage.tsx` retorna 0 linhas (hoje 2). Em 1366 e 375 cada período aparece como '18/12/2026 a 20/12/2026' em uma linha, com o mesmo dia gravado no banco. Falta de um dia só mostra uma data. Em 1366 as 8 colunas cabem sem rolagem horizontal, o nome fica em uma linha e a linha da tabela mede até 62 px.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E025 — Fazer a tabela de Despesas caber em 1366 sem cortar a coluna Ações

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A tabela fica 30 px mais larga que o card em 1366 e corta a lixeira; o nome quebra em 3 linhas e a data em 2, com linha de 93 px e só 4 de 10 despesas visíveis.
- **Usuário percebe:** Os botões de aprovar, rejeitar e excluir aparecem inteiros e mais despesas cabem na tela.
- **Evidência:** `src/pages/DespesasPage.tsx:390`; `src/pages/DespesasPage.tsx:395`; `src/pages/DespesasPage.tsx:397`; `src/pages/DespesasPage.tsx:400`; `src/pages/DespesasPage.tsx:401` (trecho da primeira: `{d.colaborador?.nome_completo || '—'}`). Contagem: 8 colunas; 10 de 10 linhas quebradas em 1366; 6 botões de ícone com tamanho de botão de texto
- **Mudança:** 1) Nome (L390): acrescentar `max-w-[160px] truncate` e `title={d.colaborador?.nome_completo}`. 2) Categoria (L395): selo → texto simples `{d.categoria}`, sem Badge. 3) Descrição (L397): `max-w-[220px]` → `max-w-[120px]`, com o `title` que já existe. 4) Valor (L400) e Data (L401): acrescentar `whitespace-nowrap`. 5) Nos 6 botões de ícone da coluna Ações (L417, 429, 439, 452, 463 e 477): `size="sm"` → `size="icon"` com `h-8 w-8` no className, mantendo cor, `title` e `aria-label`. O formato da data fica para a E141, o nome da categoria para a E143 e a cor da situação para a E142.
- **Arquivos:** src/pages/DespesasPage.tsx
- **Aceite:** `rg -n 'max-w-\[220px\]|size="sm"' src/pages/DespesasPage.tsx` retorna 0 linhas (hoje 7). Em 1366x768 o contêiner da tabela tem scrollWidth igual a clientWidth, inclusive na linha pendente, que tem 4 botões. Cada despesa ocupa uma linha de texto e pelo menos 6 aparecem sem rolar. Em 375 só a tabela rola, dentro do card. `npx vitest run src/pages/__tests__/DespesasEnviarFolha.test.tsx` passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E026 — Fazer os totais de FGTS e INSS caberem no cartão

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 375 os cartões cortam os centavos ('R$ 17.016,0' e 'R$ 65.937,0') e o 5º cartão fica sozinho na última fileira; em 1366 um valor de 9 dígitos quebra em 2 linhas e desnivela a fileira.
- **Usuário percebe:** Os totais de FGTS e INSS podem ser lidos inteiros no celular e no notebook.
- **Evidência:** `src/components/obrigacoes/ObrigacoesKPIs.tsx:24`; `src/components/obrigacoes/ObrigacoesKPIs.tsx:27`; `src/components/obrigacoes/ObrigacoesKPIs.tsx:31` (trecho da primeira: `grid grid-cols-2 md:grid-cols-5 gap-3 mb-6`). Contagem: 2 de 5 cartões cortados em 375 com dado comum; 1 cartão sozinho
- **Mudança:** 1) Grade (L24): `grid-cols-2 md:grid-cols-5` → `grid-cols-2 lg:grid-cols-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)]`, mantendo `gap-3 mb-6`. 2) Guardar o vão em um campo `span` de cada item do array e aplicar no `motion.div`, junto com `h-full`: DCTFWeb e SEFIP `lg:col-span-3 xl:col-span-1`; Total FGTS, Total INSS e Vencidas `col-span-2 xl:col-span-1`. Assim não sobra buraco em nenhuma largura. A fileira de 5 só vale a partir de 1280 px. Em 768 px ficam 2 colunas, porque o menu aberto deixa só cerca de 462 px úteis. 3) Card (L27): acrescentar `h-full`. 4) Quadrado do ícone (L30): `shrink-0`. 5) Bloco de texto (L31): `min-w-0`; valor com `whitespace-nowrap tabular-nums`; rótulo `text-[10px]` → `text-caption`. Ordem e nomes dos cartões ficam para a E100.
- **Arquivos:** src/components/obrigacoes/ObrigacoesKPIs.tsx
- **Aceite:** `rg -n "md:grid-cols-5|text-\[10px\]" src/components/obrigacoes/ObrigacoesKPIs.tsx` retorna 0 linhas (hoje 2). Em 375, 'R$ 65.937,00' aparece inteiro e nenhum cartão fica sozinho com espaço vazio ao lado. Em 768 e 1024 os 5 valores cabem. Em 1366, 'R$ 123.456.789,00' cabe em uma linha e os 5 cartões têm a mesma altura. `npx vitest run src/components/__tests__/ObrigacoesKPIs.test.tsx` passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E027 — Impedir que Bancário e Contabilidade passem da largura do celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A linha do topo não quebra e tem seletor de largura fixa (250 e 200 px): em 375 o conteúdo rola 302 px para o lado em /financeiro-bancario e 308 px em /contabilidade, levando junto 8 blocos de cada tela.
- **Usuário percebe:** No celular os botões 'Gerar Arquivo', 'Gerar Lançamentos' e 'Exportar SPED' aparecem inteiros, sem arrastar a tela.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:269`; `src/pages/FinanceiroBancarioPage.tsx:270`; `src/pages/FinanceiroBancarioPage.tsx:277`; `src/pages/ContabilidadePage.tsx:145`; `src/pages/ContabilidadePage.tsx:146`; `src/pages/ContabilidadePage.tsx:153` (trecho da primeira: `<div className="grid gap-6">`). Contagem: 2 telas; 302 e 308 px de rolagem lateral em 375; 8 blocos fora da tela em cada uma
- **Mudança:** Nas duas páginas: 1) `grid gap-6` → `grid grid-cols-1 gap-6` (L269 e L145). 2) Linha do topo (L270 e L146): `flex items-center justify-between` → `flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between`. Abaixo de 1280 px o título fica em cima e as ações embaixo; em 1366 e 1920 a linha fica como hoje. 3) Grupo de ações (L275 e L151): `flex items-center gap-3` → `flex flex-wrap items-center gap-2`. 4) Seletor: `w-[250px]` → `w-full sm:w-[250px]` (L277) e `w-[200px]` → `w-full sm:w-[200px]` (L153). Raio, cor e degradê dos botões não mudam aqui.
- **Arquivos:** src/pages/FinanceiroBancarioPage.tsx; src/pages/ContabilidadePage.tsx
- **Aceite:** `rg -n '"grid gap-6"|"w-\[2[05]0px\]' src/pages/FinanceiroBancarioPage.tsx src/pages/ContabilidadePage.tsx` retorna 0 linhas (hoje 4). Em 375 o conteúdo principal (elemento main) tem scrollWidth igual a clientWidth nas duas rotas e em todas as abas, e todos os botões aparecem inteiros. O cabeçalho global tem causa própria (E001) e não entra na medida. Em 1366 e 1920 título e ações continuam na mesma linha.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E028 — Mostrar a coluna Ações inteira nas tabelas de Premiações em 1366

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A coluna lateral de no mínimo 212 px entra já em 1280 px e deixa 834 px para tabelas que precisam de 906 px (Campanhas, 72 px a mais) e 893 px (Pagamentos, 59 px a mais): os botões da coluna Ações ficam cortados.
- **Usuário percebe:** Os botões 'Revisar', 'Excluir rascunho' e 'Ver campanha' aparecem inteiros no notebook.
- **Evidência:** `src/pages/PremiacoesPage.tsx:761`; `src/pages/PremiacoesPage.tsx:784`; `src/components/premiacoes/PagamentosTab.tsx:367`; `src/components/premiacoes/CampanhaLateral.tsx:229`; `src/components/premiacoes/PagamentosLateral.tsx:138`; `src/components/premiacoes/CampanhaTabela.tsx:494` (trecho da primeira: `xl:grid-cols-[minmax(0,4.2fr)_minmax(212px,0.82fr)]`). Contagem: 2 tabelas; 7 linhas de classe em 4 arquivos
- **Mudança:** Trocar `xl:` por `2xl:` só nas classes que ligam a coluna lateral. 1) PremiacoesPage L761: `2xl:grid-cols-*`. 2) PremiacoesPage L784: `min-w-0 2xl:contain-size 2xl:min-h-0`, e o comentário da L782. 3) PagamentosTab L367: `2xl:grid-cols-*`, e o comentário da L366. 4) CampanhaLateral L118 e L207: `2xl:min-h-0`; L229: `2xl:flex-1 2xl:overflow-y-auto 2xl:pr-1`. 5) PagamentosLateral L138: `2xl:min-h-0`. As 5 trocas vão juntas: sem elas a lateral fica com altura zero entre 1280 e 1535 px e o conteúdo se sobrepõe. Abaixo de 1536 px a lateral desce para baixo da tabela, como já acontece hoje abaixo de 1280 px. Não mexer em outras classes `xl:` da página (L652, L653) nem do esqueleto (PagamentosTab L373).
- **Arquivos:** src/pages/PremiacoesPage.tsx; src/components/premiacoes/PagamentosTab.tsx; src/components/premiacoes/CampanhaLateral.tsx; src/components/premiacoes/PagamentosLateral.tsx
- **Aceite:** `rg -nP '(?<!2)xl:(grid-cols-\[minmax|contain-size|min-h-0|overflow-y-auto|pr-1)' src/pages/PremiacoesPage.tsx src/components/premiacoes/PagamentosTab.tsx src/components/premiacoes/CampanhaLateral.tsx src/components/premiacoes/PagamentosLateral.tsx` retorna 0 linhas (hoje 8, contando o comentário da L782). Em 1366x768 as tabelas de Campanhas e Pagamentos não têm rolagem horizontal e todos os botões da coluna Ações aparecem inteiros, com o menu de reticências na linha de rascunho. Em 1366 a lateral aparece inteira abaixo da tabela, sem sobreposição. Em 1536 e 1920 ela continua ao lado e as tabelas não rolam.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E029 — Colocar editar e excluir lado a lado em Movimentações

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A coluna Ações tem 96 px, dos quais 64 px úteis, para dois botões de 36 px: eles empilham e cada linha fica com 105 px, até em 1920.
- **Usuário percebe:** Lápis e lixeira ficam na mesma linha e cabe o dobro de registros na tela.
- **Evidência:** `src/pages/MovimentacoesPage.tsx:594`; `src/pages/MovimentacoesPage.tsx:604`; `src/pages/MovimentacoesPage.tsx:772`; `src/pages/MovimentacoesPage.tsx:785` (trecho da primeira: `<TableHead className="w-24 text-right">Ações</TableHead>`). Contagem: 2 tabelas (Transferências e Promoções); 7 de 7 linhas com botões empilhados
- **Mudança:** Nas duas tabelas: 1) coluna Ações `w-24` → `w-28` (L594 e L772). 2) Envolver os dois botões da célula em `<div className="flex justify-end gap-1">`. 3) Nos 4 botões de ícone, manter `size="icon"` e acrescentar `className="h-8 w-8"`. 4) Acrescentar `py-2` a todas as células das linhas de dados (5 em Transferências, 6 em Promoções). A linha vai de 105 para 49 px. Datas (E141) e salário (E139) não mudam aqui.
- **Arquivos:** src/pages/MovimentacoesPage.tsx
- **Aceite:** `rg -c "flex justify-end gap-1" src/pages/MovimentacoesPage.tsx` retorna 2 (hoje não retorna nada) e `rg -n "w-24 text-right" src/pages/MovimentacoesPage.tsx` retorna 0 linhas (hoje 2). Em 1366x768 e 1920, nas duas abas, lápis e lixeira ficam na mesma linha e cada registro com texto em uma linha mede até 52 px. Em 375 os botões também ficam lado a lado e só a tabela rola.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E030 — Corrigir a grade que estoura as telas de brindes no celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** O envoltório 'grid gap-6' cresce até a largura da tabela: em 375 o conteúdo rola 228 px para o lado em /promo-brindes e 26 px em /promo-brindes/vinculos, e o quadrado do ícone do item encolhe.
- **Usuário percebe:** No celular a busca e o botão 'Novo Brinde' ficam inteiros na tela; só a tabela desliza para o lado.
- **Evidência:** `src/pages/PromoBrindesPage.tsx:132`; `src/pages/VinculosPromoPage.tsx:120`; `src/pages/PromoBrindesPage.tsx:244` (trecho da primeira: `<div className="grid gap-6">`). Contagem: 2 envoltórios em 2 telas; 228 e 26 px de rolagem lateral em 375
- **Mudança:** 1) PromoBrindesPage L132 e VinculosPromoPage L120: `grid gap-6` → `space-y-6` (mesmos 24 px entre blocos). 2) PromoBrindesPage L244: acrescentar `shrink-0` ao quadrado do ícone, para ele manter 40 x 40 px. Os `grid gap-2` e `grid gap-4` de dentro das janelas não mudam.
- **Arquivos:** src/pages/PromoBrindesPage.tsx; src/pages/VinculosPromoPage.tsx
- **Aceite:** `rg -n '"grid gap-6"' src/pages/PromoBrindesPage.tsx src/pages/VinculosPromoPage.tsx` retorna 0 linhas (hoje 2). Em 375, nas duas rotas, o conteúdo principal (elemento main) não rola na horizontal, só a tabela rola dentro do card, e busca e botão terminam dentro da margem da página. O ícone do item mede 40 x 40 px. O cabeçalho global tem causa própria (E001) e não entra na medida. Em 1366 as duas telas ficam iguais a hoje.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E031 — Pôr as 3 ações da clínica em uma linha e a lupa dentro da busca

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A coluna Ações tem 128 px, dos quais 96 px úteis, para 3 botões de 36 px: a lixeira cai para baixo em 3 de 3 linhas, até em 1920, e a linha fica com 105 px; a lupa fica solta fora do campo de busca.
- **Usuário percebe:** Os três botões ficam alinhados, mais clínicas cabem na tela e a lupa aparece dentro do campo.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:482`; `src/pages/AdminClinicasPartnersPage.tsx:521`; `src/pages/AdminClinicasPartnersPage.tsx:243`; `src/pages/AdminClinicasPartnersPage.tsx:517` (trecho da primeira: `<TableHead className="w-32 text-right">Ações</TableHead>`). Contagem: 3 botões por linha; 3 de 3 linhas quebradas em 1366 e em 1920; 1 lupa fora do campo
- **Mudança:** 1) Coluna Ações (L482): `w-32` → `w-36`. 2) Envolver os 3 botões da célula (L521) em `<div className="flex justify-end gap-1">` e acrescentar `className="h-8 w-8"` a cada um. 3) Acrescentar `py-2` às 7 células da linha de dados. 4) SLA (L517) com `whitespace-nowrap`. 5) Cidade: texto dentro de `<span className="max-w-[160px] truncate" title={`${c.cidade}/${c.uf}`}>` e ícone do mapa com `shrink-0`. 6) Busca (L243-249): envolver lupa e campo em `<div className="relative w-full max-w-md">`; lupa com `absolute left-3 top-1/2 -translate-y-1/2`; campo `max-w-md` → `pl-9`. É o mesmo desenho já usado em PromoBrindesPage L134 a L145. Números dos indicadores (E060) e texto da situação (E142) não mudam aqui.
- **Arquivos:** src/pages/AdminClinicasPartnersPage.tsx
- **Aceite:** `rg -n "w-32 text-right" src/pages/AdminClinicasPartnersPage.tsx` retorna 0 linhas (hoje 1) e `rg -c "flex justify-end gap-1" src/pages/AdminClinicasPartnersPage.tsx` retorna 1 (hoje não retorna nada). Em 1366x768 e 1920 os 3 ícones ficam na mesma linha e a linha da tabela mede até 64 px quando os tipos de exame cabem em uma linha. A lupa aparece dentro do campo em 375 e 1366, sem cobrir o texto digitado.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E032 — Fazer a tabela de Processos do Recrutamento caber em 1366

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** A tabela tem largura mínima de 1120 px em 1060 px úteis: rola 60 px, corta o botão 'Ver perfil' (28 px de altura, letra de 9,5 px) e esconde o menu de três pontos.
- **Usuário percebe:** O botão 'Ver perfil' e o menu de cada candidato aparecem inteiros e com letra legível.
- **Evidência:** `src/components/recrutamento/TabelaCandidatos.tsx:77`; `src/components/recrutamento/TabelaCandidatos.tsx:81`; `src/components/recrutamento/TabelaCandidatos.tsx:88`; `src/components/recrutamento/TabelaCandidatos.tsx:403`; `src/components/recrutamento/TabelaCandidatos.tsx:418` (trecho da primeira: `w-full min-w-[1120px] table-fixed`). Contagem: 1 tabela de 9 colunas, 3 de 3 linhas cortadas; 60 px a mais em 1366
- **Mudança:** 1) L77: `min-w-[1120px]` → `min-w-[1040px]`. 2) Colunas (L81, L82 e L88): Candidato e Vaga de `w-[19.3%]` para `w-[17%]` cada; Ações de `w-[10.2%]` para `w-[14.8%]`. A soma continua 100% e a coluna Ações passa a cerca de 157 px, o que comporta botão e menu; as outras 6 colunas não mudam. 3) Botão 'Ver perfil' da tabela (L403): `h-7` → `h-8` e `text-[9.5px]` → `text-xs` (12 px, a medida do papel Apoio). Usar `text-xs` porque `text-caption` ao lado de `text-foreground` é descartado pelo cn() até a E042. 4) Botão do menu (L418): `h-7 w-7` → `h-8 w-8`. Nome e vaga já truncam com `title`. Não mexer no cartão de celular nem nas demais letras do arquivo.
- **Arquivos:** src/components/recrutamento/TabelaCandidatos.tsx
- **Aceite:** `rg -n "min-w-\[1120px\]|w-\[19\.3%\]" src/components/recrutamento/TabelaCandidatos.tsx` retorna 0 linhas (hoje 3). Em 1366x768, na aba Processos, a tabela não rola na horizontal e 'Ver perfil' e o menu de três pontos aparecem inteiros nas linhas com e sem menu. Em 1920 nada fica cortado. `npx vitest run src/components/recrutamento/__tests__/TabelaCandidatosHover.test.tsx` passa.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E033 — Empilhar a barra do Pipeline até 1536px para o filtro de vagas caber em 1366

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 1366 a barra de busca e filtro do Pipeline passa 63px da área visível e corta o filtro "Todas as Vagas", sem a seta.
- **Usuário percebe:** O filtro de vagas aparece cortado na borda direita e não dá para ver que é uma lista de escolha.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:620`; `src/pages/RecrutamentoPage.tsx:650`; `src/pages/RecrutamentoPage.tsx:651`; `src/pages/RecrutamentoPage.tsx:662`; `src/pages/RecrutamentoPage.tsx:679` (trecho da primeira: `flex flex-col md:flex-row justify-between items-start`). Contagem: 1 barra, 2 campos de alturas diferentes (h-10 e h-9), 63px além da área visível em 1366
- **Mudança:** Em src/pages/RecrutamentoPage.tsx. L620: `md:flex-row` → `2xl:flex-row` e `md:items-center` → `2xl:items-center`. L650: `md:w-auto` → `2xl:w-auto` (manter `md:flex-row md:items-center`). L651: `md:w-80` → `md:flex-1 2xl:w-80 2xl:flex-none`. L662: `h-10` → `h-9`, igual ao filtro ao lado. L679 fica como está. O corte é em 2xl porque em 1440 a área útil (cerca de 1136px) ainda não comporta tudo numa linha. As abas em 375 são da E002 e a tabela de Processos é da E032: não mexer.
- **Arquivos:** src/pages/RecrutamentoPage.tsx
- **Aceite:** `rg -c '2xl:flex-row' src/pages/RecrutamentoPage.tsx` = 1 (hoje sem resultado). `rg -c 'relative min-w-0 md:w-80' src/pages/RecrutamentoPage.tsx` sem resultado (hoje 1). Em /recrutamento, aba Pipeline: em 1366x768 o filtro aparece inteiro, com a seta, e o `<main>` tem scrollWidth igual a clientWidth. Busca e filtro têm 36px de altura. Em 1920 a barra continua numa linha só. O teste RecrutamentoTablist passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E034 — Mostrar inteiros os valores da Composição do Passivo

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Os 5 valores da lista ficam cortados: a página passa 21px da largura em 1366 e 32px em 375, chegando a 78px e 89px com valores altos.
- **Usuário percebe:** Os valores em reais saem do cartão e não dá para ler quanto a empresa deve em cada item.
- **Evidência:** `src/pages/PassivoTrabalhistaPage.tsx:513`; `src/pages/PassivoTrabalhistaPage.tsx:537`; `src/pages/PassivoTrabalhistaPage.tsx:541`; `src/pages/PassivoTrabalhistaPage.tsx:543`; `src/pages/PassivoTrabalhistaPage.tsx:548`; `src/pages/__tests__/PassivoTrabalhistaComposicao.test.tsx:97` (trecho da primeira: `flex w-full items-center justify-center gap-12`). Contagem: 5 de 5 valores cortados, 2 legendas para o mesmo gráfico
- **Mudança:** Em src/pages/PassivoTrabalhistaPage.tsx. L513: → `flex w-full flex-col items-center justify-center gap-6 2xl:flex-row`. L541: acrescentar `w-full`, mantendo `flex-1 min-w-0 space-y-3`. L543: acrescentar `gap-3`. L548: `font-bold` → `shrink-0 whitespace-nowrap text-right font-semibold tabular-nums`. Remover o `<Legend>` da L537 e o import da L34, pois a lista ao lado já é a legenda. No teste PassivoTrabalhistaComposicao.test.tsx L97: `gap-12` → `gap-6`, ajustando o comentário da linha. Manter o bloco com exatamente 2 filhos e a caixa do gráfico em 188px, que o teste exige. As cores do gráfico são da E055.
- **Arquivos:** src/pages/PassivoTrabalhistaPage.tsx; src/pages/**tests**/PassivoTrabalhistaComposicao.test.tsx
- **Aceite:** `rg -c 'Legend' src/pages/PassivoTrabalhistaPage.tsx` sem resultado (hoje 2). `rg -c 'gap-6 2xl:flex-row' src/pages/PassivoTrabalhistaPage.tsx` = 1 (hoje sem resultado). Em /passivo-trabalhista, 1366x768 e 375: os 5 valores aparecem inteiros dentro do cartão, numa linha cada, e o `<main>` tem scrollWidth igual a clientWidth, também com R$ 123.456.789,00. Em 1920 gráfico e lista ficam lado a lado. O teste PassivoTrabalhistaComposicao passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x] sem tirar a legenda do gráfico, que a main padronizou na E063

### E035 — Eliminar o buraco no meio de Medidas Disciplinares sem registros

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Sem medidas, a grade da linha do tempo reserva um vazio de 708x297px em 1366 e empurra a lista para y=842, fora da primeira tela.
- **Usuário percebe:** A tela parece quebrada: há um buraco enorme entre os indicadores e a busca.
- **Evidência:** `src/pages/MedidasDisciplinaresPage.tsx:211`; `src/pages/MedidasDisciplinaresPage.tsx:212`; `src/components/medidas-disciplinares/MedidasTimeline.tsx:41` (trecho da primeira: `grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6`). Contagem: 1 grade; vazio de 708x297px em 1366 e cerca de 1077x297px em 1920
- **Mudança:** Em src/pages/MedidasDisciplinaresPage.tsx, envolver a grade inteira das L211 a L218 em `{medidas.length > 0 && ( ... )}`. O cartão "Distribuição por Gravidade", que fica na mesma grade, também some quando não há registro: ele só mostraria zeros, que os indicadores acima já mostram. Os indicadores já têm `mb-6`, então o espaço até a busca fica em 24px. Não alterar MedidasTimeline: os testes MedidasTimeline e MedidasTableTimeline exigem que ele devolva nada quando vazio. A mensagem de vazio com ação da tabela é da E121.
- **Arquivos:** src/pages/MedidasDisciplinaresPage.tsx
- **Aceite:** `rg -c 'medidas.length > 0' src/pages/MedidasDisciplinaresPage.tsx` = 1 (hoje sem resultado). Em /medidas-disciplinares sem registros, 1366x768: 24px entre os indicadores e a busca, a mensagem de lista vazia aparece sem rolar e o cartão "Distribuição por Gravidade" não é desenhado. Com 1 medida ou mais, a tela fica igual à de hoje. Os testes MedidasTimeline e MedidasTableTimeline passam sem edição.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E036 — Quebrar em linhas os dados do documento no celular em Assinaturas

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 375 a linha do documento passa 82px da largura (100px com texto longo) e o texto fica escrito por cima do selo de status.
- **Usuário percebe:** No celular o nome do documento some depois de uma palavra e o status fica embolado com o tipo e a data.
- **Evidência:** `src/pages/AssinaturasPage.tsx:160`; `src/pages/AssinaturasPage.tsx:164`; `src/pages/AssinaturasPage.tsx:165`; `src/pages/AssinaturasPage.tsx:166`; `src/pages/AssinaturasPage.tsx:183` (trecho da primeira: `<CardContent className="p-4 flex items-center gap-4">`). Contagem: 1 modelo de linha, repetido em todos os documentos (3 na demonstração)
- **Mudança:** Em src/pages/AssinaturasPage.tsx. L160: → `p-4 flex flex-wrap items-center gap-4 sm:flex-nowrap`. L164: → `flex-1 min-w-0 basis-[calc(100%-3.5rem)] sm:basis-0`, para o texto ocupar a primeira linha ao lado do ícone e o selo e as ações descerem para a segunda. L165: acrescentar `title={doc.titulo}`. L166: → `flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground`. L183 fica como está.
- **Arquivos:** src/pages/AssinaturasPage.tsx
- **Aceite:** `rg -c 'flex-wrap' src/pages/AssinaturasPage.tsx` = 3 (hoje 1, a barra de filtros da L119). Em /assinaturas, 375: o `<main>` tem scrollWidth igual a clientWidth e nenhum texto encosta no selo. Medir no `<main>`, pois o excesso do cabeçalho global é da E001. Em 1366x768 e 1920 cada documento continua numa linha só.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E037 — Fazer os campos do diálogo de agendamento de exames caberem em 375

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 375 a grade do diálogo não tem limite de largura e corta à direita os 7 campos e os botões, e o título encosta no X.
- **Usuário percebe:** No celular os campos e botões do agendamento saem da janela e o título fica por cima do botão de fechar.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:296`; `src/pages/AdminAgendamentoExamesPage.tsx:298`; `src/pages/AdminAgendamentoExamesPage.tsx:300`; `src/pages/AdminAgendamentoExamesPage.tsx:360`; `src/pages/AdminAgendamentoExamesPage.tsx:375` (trecho da primeira: `max-w-3xl max-h-[92vh] overflow-y-auto`). Contagem: 1 diálogo, 1 grade com 7 campos, 1 linha de botões, 1 título
- **Mudança:** Em src/pages/AdminAgendamentoExamesPage.tsx. L300: → `grid grid-cols-1 gap-4 md:grid-cols-2`; `grid-cols-1` gera minmax(0,1fr), que também impede a tabela de clínicas da L375 de alargar a grade. L360: → `md:col-span-2 flex flex-wrap gap-2`. L298: `<DialogTitle className="pr-8">`. A margem lateral e o padding da janela são da E073: não mexer.
- **Arquivos:** src/pages/AdminAgendamentoExamesPage.tsx
- **Aceite:** `rg -c 'md:col-span-2 flex flex-wrap gap-2' src/pages/AdminAgendamentoExamesPage.tsx` = 1 (hoje sem resultado). `rg -c 'grid grid-cols-1 gap-4 md:grid-cols-2' src/pages/AdminAgendamentoExamesPage.tsx` = 1 (hoje sem resultado). Em /admin/sst/agendamentos, 375, com o diálogo aberto: todos os campos e botões inteiros, título sem encostar no X e diálogo com scrollWidth igual a clientWidth. Em 1366x768 os campos seguem em 2 colunas.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E038 — Empilhar os botões do rodapé do cadastro de empresa no celular

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Em 375 os 2 botões do rodapé, com 32px e 48px de respiro de cada lado, não cabem lado a lado e o "Descartar Alterações" é cortado à esquerda.
- **Usuário percebe:** No celular o botão "Descartar Alterações" aparece pela metade ("erações") no fim do cadastro da empresa.
- **Evidência:** `src/pages/EmpresaFormPage.tsx:333`; `src/pages/EmpresaFormPage.tsx:334`; `src/pages/EmpresaFormPage.tsx:338` (trecho da primeira: `flex justify-end gap-3 pt-6 border-t border-border/20`). Contagem: 1 rodapé, 2 botões, 2 rotas (/empresas/novo e /empresas/editar/:id)
- **Mudança:** Em src/pages/EmpresaFormPage.tsx. L333: `flex justify-end gap-3` → `flex flex-col-reverse gap-3 sm:flex-row sm:justify-end`. L334: `px-8` → `w-full sm:w-auto`. L338: `px-12` → `w-full sm:w-auto`. Os dois botões passam a usar o respiro padrão do Button. O gradiente do botão principal é da E076 e a opacidade da borda é da E083: não mexer.
- **Arquivos:** src/pages/EmpresaFormPage.tsx
- **Aceite:** `rg -c 'px-12|rounded-xl px-8' src/pages/EmpresaFormPage.tsx` sem resultado (hoje 2). Em /empresas/novo e /empresas/editar/mock-empresa-1, 375: os 2 botões inteiros, empilhados, com 12px entre eles e "Finalizar Cadastro" em cima. Em 1366x768: lado a lado, alinhados à direita, com o principal à direita.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E039 — Mostrar todas as 18 abas de Configurações, com nomes por extenso

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Só 12 das 18 abas aparecem em 1366 e 4 em 375, sem barra de rolagem visível, e 5 abas têm nome abreviado.
- **Usuário percebe:** Quem procura Integrações ou Banco de dados não acha, porque a aba está escondida ou se chama "Integ." e "BD".
- **Evidência:** `src/pages/ConfiguracoesPage.tsx:45`; `src/pages/ConfiguracoesPage.tsx:47`; `src/pages/ConfiguracoesPage.tsx:51`; `src/pages/ConfiguracoesPage.tsx:73`; `src/pages/ConfiguracoesPage.tsx:74`; `src/pages/ConfiguracoesPage.tsx:81` (trecho da primeira: `label: 'Campos Custom'`). Contagem: 18 abas; 6 escondidas em 1366 e 14 em 375; 5 nomes abreviados
- **Mudança:** Em src/pages/ConfiguracoesPage.tsx. L73: remover `overflow-x-auto no-scrollbar scroll-smooth`. L74: `flex-nowrap gap-1 w-max min-w-full` → `flex-wrap gap-1 w-full justify-start overflow-visible` (manter `bg-transparent h-auto flex`). L81: `px-4 py-2` → `px-3 py-1.5 sm:px-4 sm:py-2`. Nomes: L45 'Campos Custom' → 'Campos personalizados'; L47 'Integ.' → 'Integrações'; L49 'Integ. Logs' → 'Registros de integração'; L51 'BD' → 'Banco de dados'; L52 'Saúde/Sync' → 'Saúde do sistema'. Não mudar os `value` nem a ordem. Esta tela é exceção ao padrão de rolagem da E002: com 18 abas, elas quebram em linhas. O `overflow-visible` anula a rolagem que a E002 põe na base TabsList (conferido no cn()).
- **Arquivos:** src/pages/ConfiguracoesPage.tsx
- **Aceite:** `rg -c "'Integ\.|'BD'|Campos Custom|Saúde/Sync|no-scrollbar" src/pages/ConfiguracoesPage.tsx` sem resultado (hoje 6). Em /configuracoes como administrador, 1366x768 e 375: as 18 abas visíveis sem rolar para o lado, nenhuma cortada, e o conteúdo começa abaixo da última linha de abas. Em 1920 as abas também cabem inteiras. Clicar em cada aba abre o mesmo conteúdo de hoje.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** E002
- **Status:** [x]

### E040 — Fazer os botões do rodapé da contratação caberem em 375

- **Onda:** 1 Quebras de design
- **Tipo:** Correção
- **Problema:** Pelo cálculo, Voltar (cerca de 100px) mais o botão principal (cerca de 208px a 258px) somam até 358px para cerca de 295px úteis em 375.
- **Usuário percebe:** No celular, quem está sendo contratado vê o botão de avançar ou de assinar cortado na borda.
- **Evidência:** `src/pages/ContratacaoPage.tsx:605`; `src/pages/ContratacaoPage.tsx:612`; `src/pages/ContratacaoPage.tsx:659`; `src/pages/ContratacaoPage.tsx:667`; `src/pages/ContratacaoPage.tsx:475` (trecho da primeira: `<div className="flex justify-between pt-6 border-t border-slate-100">`). Contagem: 2 rodapés com 2 botões que não cabem e 1 rodapé com 1 botão no mesmo estilo; 3 botões com px-10 e text-lg **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Em src/pages/ContratacaoPage.tsx. L605 e L659: `flex justify-between` → `flex flex-col-reverse gap-3 sm:flex-row sm:justify-between`. L606 e L660 (Voltar): acrescentar `w-full sm:w-auto`. L475, L612 e L667: `px-10` → `w-full px-6 sm:w-auto sm:px-10` e remover `text-lg`, para valer o tamanho padrão do Button. Não pôr `text-heading` no botão: antes da E042 o cn() apagaria a cor do texto. As cores slate são da E007: manter as cores que ela deixar. As alturas ficam como estão.
- **Arquivos:** src/pages/ContratacaoPage.tsx
- **Aceite:** `rg -c 'flex justify-between pt-6' src/pages/ContratacaoPage.tsx` sem resultado (hoje 2). `rg -c 'px-10 rounded-2xl text-lg' src/pages/ContratacaoPage.tsx` sem resultado (hoje 3). Em /contratacao com link válido, etapas de documentos e de assinatura, 375: os 2 botões inteiros, empilhados, com 12px entre eles e o principal em cima. Em 1366x768: Voltar à esquerda e principal à direita, como hoje.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E007
- **Status:** [ ]

### E041 — Dar 8px entre os botões do rodapé das janelas em qualquer largura

- **Onda:** 1 Quebras de design
- **Tipo:** Padronização
- **Problema:** O rodapé base só separa os botões a partir de 640px, então em 375 eles ficam colados, com 0px entre Salvar e Cancelar, em 4 arquivos.
- **Usuário percebe:** No celular, Salvar e Cancelar ficam grudados e é fácil tocar no errado.
- **Evidência:** `src/components/ui/dialog.tsx:48`; `src/components/ui/alert-dialog.tsx:36`; `src/components/ui/sheet.tsx:62`; `src/components/admissoes/KitOnboardingDialog.tsx:191`; `src/components/ui/alert-dialog.tsx:69`; `src/components/ferias/FeriasRelatorioDialog.tsx:147` (trecho da primeira: `flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 mt-1`). Contagem: 4 cópias da mesma classe; 93 DialogFooter (12 com espaço próprio), 26 AlertDialogFooter e 1 rodapé escrito à mão
- **Mudança:** src/components/ui/dialog.tsx L48, src/components/ui/alert-dialog.tsx L36, src/components/ui/sheet.tsx L62 e src/components/admissoes/KitOnboardingDialog.tsx L191: `sm:space-x-2 mt-1` → `gap-2 mt-1`. alert-dialog.tsx L69: remover `'mt-2 sm:mt-0'` do cn(). src/components/ferias/FeriasRelatorioDialog.tsx L147: `<DialogFooter className="gap-2 sm:gap-0">` → `<DialogFooter>`. Efeito esperado: 11 dos 12 rodapés com espaço próprio deixam de somar dois espaços e passam de 16px para 8px no computador; o 12º, FeriasRelatorioDialog, já tem 8px e continua assim. Os rodapés de /avaliacao mudam só pela base: não editar arquivo dessa tela.
- **Arquivos:** src/components/ui/dialog.tsx; src/components/ui/alert-dialog.tsx; src/components/ui/sheet.tsx; src/components/admissoes/KitOnboardingDialog.tsx; src/components/ferias/FeriasRelatorioDialog.tsx
- **Aceite:** `rg 'sm:space-x-2' src` sem resultado (hoje 4 linhas). `rg -c 'mt-2 sm:mt-0' src/components/ui/alert-dialog.tsx` sem resultado (hoje 1). `rg -c 'sm:gap-0' src/components/ferias/FeriasRelatorioDialog.tsx` sem resultado (hoje 1). Em /cargos, janela Novo Cargo: 8px entre Salvar e Cancelar em 375 e em 1366x768. Numa confirmação de exclusão e na janela do kit de onboarding, também 8px nas duas larguras. O teste KitOnboardingDialog passa. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

## Onda 2 — Fundação

### E042 — Ensinar o cn() a não apagar tamanho de texto nem sombra do sistema

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** O cn() trata as classes de tamanho do sistema como cor e as apaga: o botão padrão sai com 16px em vez dos 13px definidos no token.
- **Usuário percebe:** Botões e campos têm letras de tamanhos diferentes lado a lado, sem motivo.
- **Evidência:** `src/lib/utils.ts:3`; `src/lib/utils.ts:5`; `src/components/ui/button.tsx:7`; `src/components/ui/button.tsx:11` (trecho da primeira: `import { twMerge } from 'tailwind-merge';`). Contagem: 1 função usada pelo sistema inteiro; 14 classes de tamanho, 1 classe numérica e as sombras do tema sem registro
- **Mudança:** Em src/lib/utils.ts, trocar o import por `import { extendTailwindMerge } from 'tailwind-merge';` e criar, acima do cn(): `const twMerge = extendTailwindMerge<'texto-numerico'>({ extend: { theme: { text: ['display-xl','display','h1','h2','h3','heading','body','body-sm','control','caption','label','overline','badge','data'], shadow: ['card','elevated','glass','glow',(v: string) => v.startsWith('glow-')] }, classGroups: { 'texto-numerico': ['text-numeric'] } } });`. O corpo do cn() não muda. `text-numeric` fica em grupo próprio porque define só o estilo dos números e hoje apaga a cor vizinha. Criar src/lib/**tests**/utils.cn.test.ts com 5 casos: `text-control text-primary-foreground` mantém as duas; `text-primary text-numeric` mantém as duas; `text-control text-xs` → `text-xs`; `shadow-card shadow-xs` → `shadow-xs`; `shadow-xs shadow-glow` → `shadow-glow`. Configuração já testada no tailwind-merge 3.7.3 do projeto. Não alterar button, input nem select.
- **Arquivos:** src/lib/utils.ts; src/lib/**tests**/utils.cn.test.ts (novo)
- **Aceite:** `rg -c 'extendTailwindMerge' src/lib/utils.ts` = 2 (hoje sem resultado). O teste novo passa nos 5 casos; hoje os 5 falham. Em /cargos, 1366x768 e 375: o botão padrão tem font-size calculado de 13px, não 16px (vira 14px com a E044), e o texto continua escuro sobre o limão. Conferir /dashboard, /colaboradores e /login: nenhum botão sem cor ou com texto cortado. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E043 — Criar as 8 cores próprias para texto, legíveis nos dois temas

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** Texto em limão tem contraste de 1,25:1 no tema claro e texto em vermelho tem 1,99:1 no escuro, quando o mínimo é 4,5:1.
- **Usuário percebe:** Links, valores e avisos coloridos quase somem: o limão no fundo branco e o vermelho no fundo escuro.
- **Evidência:** `tailwind.config.js:23`; `tailwind.config.js:26`; `src/index.css:85`; `src/index.css:241`; `src/index.css:112`; `src/pages/LoginPage.tsx:248` (trecho da primeira: `primary: { DEFAULT: 'hsl(var(--primary))', foreground:`). Contagem: Usos em src, fora dos testes e contando hover: primary 872, destructive 544, success 505, warning 364, info 298, xp 26, streak 1, coins 0
- **Mudança:** 1) src/index.css, no `:root`: `--primary-text: 68 100% 22%; --success-text: 142 71% 27%; --warning-text: 38 92% 29%; --info-text: 199 89% 33%; --destructive-text: 0 72% 46%; --coins-text: 45 93% 26%; --streak-text: 24 95% 35%; --xp-text: 262 83% 58%;`. 2) No `.dark` (L219): `--destructive-text: 0 84% 63%; --xp-text: 262 83% 69%;` e as outras 6 apontando para a cor base, ex.: `--primary-text: var(--primary);`. 3) tailwind.config.js, em `theme.extend`, ao lado da L8: `textColor` com as 8 chaves no formato `primary: { DEFAULT: 'hsl(var(--primary-text))' }`. As classes `text-*` das telas não mudam. `bg-*`, `border-*`, `text-*-foreground`, `text-primary-glow` e `text-destructive-vivid` continuam iguais (conferido em compilação isolada). 4) Fundos sempre escuros precisam da cor clara mesmo no tema claro: acrescentar a classe `dark` em src/pages/LoginPage.tsx L214 (painel esquerdo), src/components/treinamentos/TurmaCard.tsx L122 (selo sobre a capa), src/components/treinamentos/TrainingCover.tsx L233 e src/components/treinamentos/TrilhaBanner.tsx L144. Em src/components/ponto/PontoClockRegister.tsx L466: `text-primary/20` → `text-primary-glow/20`. Não editar arquivo de /avaliacao: muda só pelo token.
- **Arquivos:** src/index.css; tailwind.config.js; src/pages/LoginPage.tsx; src/components/treinamentos/TurmaCard.tsx; src/components/treinamentos/TrainingCover.tsx; src/components/treinamentos/TrilhaBanner.tsx; src/components/ponto/PontoClockRegister.tsx
- **Aceite:** `rg -c -- '--(primary|success|warning|info|destructive|coins|streak|xp)-text:' src/index.css` = 16 (hoje sem resultado). `rg -c 'textColor' tailwind.config.js` = 1 (hoje sem resultado). `rg -c 'text-primary/20' src/components/ponto/PontoClockRegister.tsx` sem resultado (hoje 1). Em 1366x768, nos temas claro e escuro, em /dashboard, /colaboradores e /ponto: texto com text-primary, text-success, text-warning, text-info e text-destructive mede 4,5:1 ou mais sobre o fundo do cartão. O botão limão continua com a cor de hoje. No tema claro, "Departamento Pessoal" no painel escuro do /login e os selos sobre capas em /treinamentos seguem claros. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E044 — Corrigir os tamanhos e pesos da escala de texto em um só lugar

- **Onda:** 2 Fundação
- **Tipo:** Padronização
- **Problema:** A escala tem 4 tamanhos abaixo do padrão (2 de 10px e 2 de 13px), 2 classes definidas em dobro e 10 classes que ninguém usa.
- **Usuário percebe:** Há letras miúdas demais em rótulos e selos, e textos parecidos com tamanhos diferentes.
- **Evidência:** `src/index.css:155`; `src/index.css:164`; `src/index.css:167`; `src/index.css:340`; `src/components/dashboard/DashboardHeader.tsx:19`; `src/components/dashboard/analytics/widgets.tsx:117` (trecho da primeira: `--text-overline: 0.625rem;`). Contagem: 4 tamanhos fora do padrão; 2 classes e 1 variável repetidas; 10 classes sem uso; 9 usos de text-h2 e 1 de text-display-xl para trocar
- **Mudança:** Em src/index.css. 1) `--text-overline` e `--text-badge`: 0.625rem → 0.75rem; `--text-control`: 0.8125rem → 0.875rem, com peso 500 em .text-control. 2) .text-h3: peso 500 → 600. Em .text-h1, .text-h3 e .text-heading, acrescentar `letter-spacing: -0.025em`, que hoje só existe nas tags h1 a h6. Em .text-badge, peso 500. 3) .text-data: uma definição só, com 1.5rem, line-height 1.1 e peso 600; apagar a repetida da L391. 4) .text-numeric: apagar a repetida da L444. 5) `--data-foreground`: apagar a repetida da L284 no `.dark`. 6) Remover .text-h2, .text-display-xl, .text-body-sm e suas variáveis. 7) Declarar cada papel de texto que fica como `@utility nome { ... }` no nível raiz, fora de `@layer base`, para vencer o tamanho padrão da tag e aceitar `sm:`. Em compilação isolada, `text-sm`, `font-bold`, `leading-none` e as cores continuam vencendo a classe da escala, como hoje. 8) Apagar as 10 classes sem uso: glass-dark, badge-xp, badge-coins, badge-streak, gradient-lime, gradient-coins, gradient-info, hover-scale, hover-glow, hover-lift. Trocar os usos: `text-h2` → `text-h3` em AssistenteIAPage:143, GuidedTour:174, MfaGate:55, 81, 195 e 239, ProtectedRoute:218 e MobileQuickActions:160; em widgets:117, que é número, `text-h2 font-display font-bold` → `text-data`; em DashboardHeader:19, `text-display-xl sm:text-display` → `text-h1`. Tirar 'display-xl', 'h2' e 'body-sm' da lista do cn() criada na E042. Em docs/DESIGN-SYSTEM-TIPOGRAFIA.md, atualizar a tabela e trocar o exemplo `text-h2` da L107 por `text-h3`. Manter `--warning-foreground: 240 20% 6%;`, que um teste exige.
- **Arquivos:** src/index.css; src/lib/utils.ts; src/pages/AssistenteIAPage.tsx; src/components/onboarding/GuidedTour.tsx; src/components/MfaGate.tsx; src/components/ProtectedRoute.tsx; src/components/layout/MobileQuickActions.tsx; src/components/dashboard/analytics/widgets.tsx; src/components/dashboard/DashboardHeader.tsx; docs/DESIGN-SYSTEM-TIPOGRAFIA.md
- **Aceite:** `rg -c '0\.625rem|0\.8125rem' src/index.css` sem resultado (hoje 4). `rg -c '^\s*(\.|@utility )text-data' src/index.css` = 1 (hoje 2). `rg -c '^\s*(\.|@utility )text-numeric' src/index.css` = 1 (hoje 2). `rg -c -- '--data-foreground:' src/index.css` = 2 (hoje 3). `rg 'text-(h2|display-xl|body-sm)\b' src` sem resultado (hoje há usos em 7 telas, mais o CSS). `rg -c '^@utility text-' src/index.css` = 12 (hoje sem resultado). `rg -c '^\s*\.(badge-(xp|coins|streak)|glass-dark|gradient-(lime|coins|info)|hover-(glow|lift|scale)) ' src/index.css` sem resultado (hoje 10). Em /dashboard, 1366x768 e 375: título em 24px, botões em 14px, rótulos em caixa alta em 12px, sem corte. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042
- **Status:** [x]

### E045 — Definir 14px como tamanho padrão do texto do sistema

- **Onda:** 2 Fundação
- **Tipo:** Padronização
- **Problema:** O body não define tamanho, então 1.663 textos medidos nas telas caem nos 16px do navegador em vez dos 14px do sistema.
- **Usuário percebe:** Mensagens como "Carregando..." e descrições aparecem maiores que o resto da tela.
- **Evidência:** `src/index.css:294`; `src/index.css:295`; `src/index.css:151`; `src/pages/AdminExtintoresPage.tsx:459`; `src/pages/AdminSecurityPage.tsx:170` (trecho da primeira: `@apply bg-background text-foreground antialiased;`). Contagem: 1 regra; 1.663 textos em 16px nas capturas e 58 parágrafos sem classe de tamanho
- **Mudança:** Em src/index.css, no bloco `body` (L293), acrescentar `font-size: var(--text-body);` e `line-height: 1.5;`. Não mexer no `html`, que fica em 16px para os espaços em rem não mudarem. Não editar as telas: quem já tem classe de tamanho não muda.
- **Arquivos:** src/index.css
- **Aceite:** `rg -cU '^\s*body \{[^}]*font-size: var\(--text-body\)' src/index.css` = 1 (hoje sem resultado). Em 1366x768 e 375, getComputedStyle(document.body).fontSize = 14px e o do html = 16px. Em /admin/sst/extintores, "Carregando..." aparece em 14px. Conferir /dashboard, /colaboradores e /folha: nenhum texto cortado ou sobreposto. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E046 — Fazer títulos usarem Outfit e textos usarem Plus Jakarta em todo o sistema

- **Onda:** 2 Fundação
- **Tipo:** Padronização
- **Problema:** As fontes estão invertidas no tailwind.config.js: font-display (993 usos) entrega a fonte de texto e font-body (1.125 usos) entrega a de título.
- **Usuário percebe:** Títulos e textos trocam de letra de uma tela para outra e o sistema parece feito por partes.
- **Evidência:** `tailwind.config.js:10`; `tailwind.config.js:11`; `src/index.css:305`; `src/pages/DesignSystemPage.tsx:133`; `index.html:29`; `src/components/settings/SystemHealthTab.tsx:276` (trecho da primeira: `display: ['"Plus Jakarta Sans"', 'sans-serif'],`). Contagem: 993 font-display e 1.125 font-body; 19 fontes escritas à mão no CSS; 2 font-black; 10 linhas com font-mono e font-bold; peso 300 baixado em 2 linhas **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) src/index.css, no `:root`: `--font-titulo: 'Outfit', system-ui, sans-serif; --font-interface: 'Plus Jakarta Sans', system-ui, sans-serif; --font-codigo: 'JetBrains Mono', ui-monospace, monospace;`. Trocar todas as linhas `font-family` com nome escrito que restarem depois da E044 (hoje são 19) por `var(--font-titulo)` (Outfit) ou `var(--font-interface)` (Plus Jakarta). 2) tailwind.config.js: `display` → `['var(--font-titulo)']`; `body` e `sans` → `['var(--font-interface)']`; `mono` → `['var(--font-codigo)']`. Não renomear classe em nenhuma tela. 3) index.html L29 e L30: tirar o peso 300 de Outfit e de Plus Jakarta. 4) SystemHealthTab L276 e L326: `font-black` → `font-bold`. 5) `font-mono` com `font-bold` → `font-semibold` em ContabilidadePage:332, RubricasPage:457, SegurancaPage:529, DepartamentosPage:115, esocial/Periodicos:82, folha/RubricasDialog:335 e settings/ConfiguracoesGeraisTab:283. Em ponto/GestaoRegistrosPonto:456, SystemHealthTab:296 e admin/telemetry/TelemetryTable:98, que são números, `font-mono` → `text-numeric`. 6) Corrigir os comentários de IndicadorPesquisa:42 e CabecalhoSolicitacoes:64 e as seções 1 e 2 de docs/DESIGN-SYSTEM-TIPOGRAFIA.md, tirando também o peso 300. O documento proíbe trocar família sem autorização: citar no PR que a aprovação desta etapa é a autorização. Não editar arquivo de /avaliacao: muda só pela configuração.
- **Arquivos:** tailwind.config.js; src/index.css; index.html; docs/DESIGN-SYSTEM-TIPOGRAFIA.md; src/components/settings/SystemHealthTab.tsx; src/components/settings/ConfiguracoesGeraisTab.tsx; src/pages/ContabilidadePage.tsx; src/pages/RubricasPage.tsx; src/pages/SegurancaPage.tsx; src/pages/DepartamentosPage.tsx; src/components/esocial/Periodicos.tsx; src/components/folha/RubricasDialog.tsx; src/components/ponto/GestaoRegistrosPonto.tsx; src/components/admin/telemetry/TelemetryTable.tsx; src/components/pesquisas/IndicadorPesquisa.tsx; src/components/horas-extras/CabecalhoSolicitacoes.tsx
- **Aceite:** `rg -c "font-family: '(Outfit|Plus Jakarta Sans)'" src/index.css` sem resultado (hoje 19). `rg -c 'wght@300' index.html` sem resultado (hoje 2). `rg 'font-black' src` sem resultado (hoje 2 linhas). `rg 'font-mono.*font-bold|font-bold.*font-mono' src` sem resultado (hoje 10 linhas). No navegador, um elemento .font-display calcula Outfit e um .font-body calcula Plus Jakarta Sans. Conferir /dashboard, /colaboradores, /ponto e /folha em 1366x768 e 375: nenhum título, aba ou botão quebra em linha nova ou fica cortado. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E044
- **Status:** [x]

### E047 — Criar a sombra shadow-card, que os cartões pedem e não existe

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** A variante padrão do Card (647 usos de <Card no sistema) pede shadow-card, que não está no tailwind.config.js, então os cartões sem outra sombra saem sem nenhuma.
- **Usuário percebe:** No tema claro os cartões brancos se confundem com o fundo e a tela parece chapada.
- **Evidência:** `src/components/ui/card.tsx:8`; `src/components/ui/card.tsx:12`; `tailwind.config.js:79`; `src/components/admissoes/KanbanCard.tsx:167`; `src/pages/PassivoTrabalhistaPage.tsx:501` (trecho da primeira: `default: 'shadow-card',`). Contagem: 647 usos de <Card; 1 sombra ausente usada em 2 variantes do Card; 95 linhas já usam shadow-xs no lugar **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Em tailwind.config.js, dentro de `theme.extend.boxShadow`, acima da L79: `card: '0 1px 2px 0 rgb(0 0 0 / 0.06)',`. O registro da sombra no cn() já vem da E042, então quem passa `shadow-xs` ou `shadow-elevated` continua com a sua. Em src/components/admissoes/KanbanCard.tsx L166 a L169, corrigir só o comentário: `shadow-card` passa a existir. A classe `shadow-float` é da E048. Não trocar classes nas telas nem editar arquivo de /avaliacao.
- **Arquivos:** tailwind.config.js; src/components/admissoes/KanbanCard.tsx
- **Aceite:** `rg -c "^\s+card: '0 1px" tailwind.config.js` = 1 (hoje sem resultado). Em /dashboard no tema claro, 1366x768 e 1920: um Card padrão tem box-shadow calculado de 0 1px 2px com preto a 6%, e o contorno se destaca do fundo. No Card clicável, passar o mouse aumenta a sombra em tom escuro. No tema escuro o visual segue igual ao de hoje a olho nu. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** E042
- **Status:** [x]

### E048 — Trocar as classes que não geram estilo por tokens que existem

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** Há 26 nomes de classe sem CSS no código; esta etapa resolve os 19 que nenhuma outra etapa cobre, em 40 linhas.
- **Usuário percebe:** Alguns cartões ficam sem sombra ou sem espaço interno, e botões mudam de cor de repente, sem transição suave.
- **Evidência:** `src/components/ui/button.tsx:20`; `src/components/ui/card.tsx:9`; `src/components/ui/module-skeleton.tsx:120`; `src/components/desligamentos/DesligamentoKPIs.tsx:63`; `src/pages/DashboardPage.tsx:353`; `src/index.css:17` (trecho da primeira: `shadow-glow-sm hover:shadow-glow`). Contagem: 26 nomes sem CSS fora de /avaliacao. Fora daqui: z-sticky (E049), bg-chart-1/3/4 (E055), to-warning-glow (E004), sm:text-display e file:text-control (E044). **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) src/index.css, no @theme, depois de --transition-duration-slower: criar só --transition-duration-base: 200ms, que o próprio index.css:1195-1196 já lê, e registrar no twMerge criado em E042, em classGroups: duration: [{ duration: ['base'] }]. 2) duration-fast, duration-slow e duration-normal → duration-base em CabecalhoBancoHoras:113, FiltrosCabecalhoBancoHoras:73, acoesCabecalhoPonto.ts:75, CentralAuditoriaTimeline:236, interacao-cards.ts:87 e DesligamentoKPIs:63. ResultadoRescisao:313 já usa duration-base e passa a valer. 3) shadow-glow-sm → shadow-glow; em button.tsx:20 e CabecalhoTurnos.tsx:149 apagar o hover:shadow-glow que fica repetido. 4) hover:shadow-glow-lg → remover nos botões; em ColaboradorDirectoryGrid.tsx:67 → hover:shadow-glow. 5) shadow-float → shadow-elevated no GuidedTour; em card.tsx:9 remover hover:shadow-float. 6) shadow-glow-lime → shadow-glow (LoginPage:228). 7) DesignSystemPage: apagar as 4 amostras de sombra (277, 279, 280 e 281) e as 6 de animação (295 e 297 a 301) que não existem. 8) module-skeleton: p-card-space → p-4 sm:p-6; space-y-section → space-y-6; na linha 120 tirar max-w-[1400px] mx-auto. 9) DashboardPage:353 p-section → p-6. 10) font-heading (RetencaoLogsPanel:117, RetencaoAuditoriaPanel:55) → remover. 11) Trocar o nome e o tempo (220 ms, 360 ms) por duration-base e 200 ms nos comentários de index.css:9, acoesCabecalhoPonto.ts:17 e 71, CabecalhoBancoHoras:94, FiltrosCabecalhoBancoHoras:101, interacao-cards.ts:15 e AprovacoesPendentes:190. Tirar shadow-float do comentário de KanbanCard:168, que a E047 deixa. 12) Testes: BancoHorasCabecalho.test:156 e 263 e PontoAcoesCabecalho.test:84, 'duration-fast' → 'duration-base'. Só conferir: file:text-control de input.tsx passa a valer com E044. Não mexer em --transition-duration-progresso, --transition-duration-tooltip nem nos usos dentro de /avaliacao.
- **Arquivos:** src/index.css; src/lib/utils.ts; tailwind.config.js (só leitura); button.tsx, card.tsx, module-skeleton.tsx e data-table-toolbar.tsx em src/components/ui; os demais arquivos listados pelo comando de aceite; comentários de CabecalhoBancoHoras, FiltrosCabecalhoBancoHoras, acoesCabecalhoPonto, interacao-cards, AprovacoesPendentes e KanbanCard; src/components/**tests**/BancoHorasCabecalho.test.tsx; src/components/**tests**/PontoAcoesCabecalho.test.tsx
- **Aceite:** rg -n 'shadow-(glow-sm|glow-lg|glow-lime|float|elegant)\b|duration-normal|p-card-space|p-section|space-y-section|font-heading|animate-(slide-up|bounce-in|float|glow-pulse|pop|wiggle)\b' src -g '!**/**tests**/**' -g '!**/avaliacao/**' = 0 (hoje 40). rg -n 'duration-(fast|slow|normal)\b' src -g '!**/**tests**/**' = 0 (hoje 13). rg -c 'transition-duration-base: 200ms' src/index.css = 1 (hoje nenhuma). Em 1366x768, na aba Banco de Horas, o botão do cabeçalho computa transition-duration de 0,2s. Vitest de BancoHorasCabecalho e PontoAcoesCabecalho passa. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044, E047
- **Status:** [x]

### E049 — Organizar as camadas de sobreposição em 5 níveis com nome

- **Onda:** 2 Fundação
- **Tipo:** Padronização
- **Problema:** Há 7 camadas escritas à mão (de z-[1] a z-[201]) fora do mapa, e a barra inferior do celular usa z-sticky, que não gera CSS.
- **Usuário percebe:** No celular, a barra de baixo pode ficar por trás do conteúdo, e avisos, menu e tour disputam quem aparece na frente.
- **Evidência:** `src/components/layout/MobileBottomNav.tsx:27`; `src/components/layout/MobileQuickActions.tsx:140`; `src/components/ui/toast.tsx:8`; `src/components/onboarding/GuidedTour.tsx:106`; `src/components/layout/MainLayout.tsx:55`; `src/components/ponto/PontoGeoMapa.tsx:557` (trecho da primeira: `z-sticky md:hidden`). Contagem: 7 linhas com z-[n] fora do mapa e de /avaliacao; mais 4 no mapa, que ficam; 1 classe sem CSS. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** tailwind.config.js, em theme.extend, criar zIndex: sticky 10, nav 40, modal 50, toast 100, tour 200, e registrar no twMerge de E042, em classGroups: z: [{ z: ['sticky', 'nav', 'modal', 'toast', 'tour'] }]. MobileBottomNav:27 z-sticky → z-nav. MainLayout:55 (gaveta do menu) z-40 → z-modal, para cobrir a barra inferior. MobileQuickActions:140 e 149 z-[60] e z-[70] → z-modal nos dois; a ordem no DOM mantém o painel sobre o fundo. toast.tsx:8 z-[100] → z-toast. GuidedTour:96 e 106 z-[200] e z-[201] → z-tour nos dois. ExtratoBancoHoras:199 z-[1] → z-sticky, com o comentário da linha 184. PontoGeoMapa: manter os números internos, que competem com os do Leaflet, e acrescentar isolate na linha 557 para eles não vazarem. As janelas base em z-50 ficam como estão: é o mesmo valor. OrigemHomologacao (/avaliacao) fica de fora.
- **Arquivos:** tailwind.config.js; src/lib/utils.ts; MobileBottomNav, MobileQuickActions e MainLayout em src/components/layout; src/components/ui/toast.tsx; src/components/onboarding/GuidedTour.tsx; src/components/banco-horas/ExtratoBancoHoras.tsx; src/components/ponto/PontoGeoMapa.tsx
- **Aceite:** rg -n 'z-\[' src -g '!**/**tests**/**' -g '!**/avaliacao/**' -g '!PontoGeoMapa.tsx' = 0 (hoje 7). rg -c 'z-nav' src/components/layout/MobileBottomNav.tsx = 1 (hoje 0). Em 375: a barra inferior computa z-index 40, a gaveta aberta cobre a barra e um aviso aparece sobre a janela aberta. Em 1366x768: com o mapa de /ponto na tela, uma lista aberta fica por cima dele. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** P · **Risco:** M
- **Depende de:** E042
- **Status:** [ ]

### E050 — Dar contraste à borda de campos e caixas de seleção

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** A borda dos campos mede 1,38:1 sobre o branco e 1,11:1 sobre o cartão escuro; o mínimo é 3:1.
- **Usuário percebe:** Os campos e as caixinhas de marcar quase somem no fundo; é difícil ver onde clicar.
- **Evidência:** `src/index.css:124`; `src/index.css:263`; `src/components/ui/checkbox.tsx:1`; `src/pages/ESocialPage.tsx:573`; `src/pages/ESocialPage.tsx:594` (trecho da primeira: `--input: 240 8% 87%;`). Contagem: 1 token em 2 temas; 38 usos de Checkbox; 2 caixas do eSocial com borda própria.
- **Mudança:** src/index.css: --input claro 240 8% 87% → 240 8% 57%; escuro 216 37% 16% → 216 20% 43%. Com 57% a borda mede 3,44 no branco e 3,13 no fundo da página. checkbox.tsx e radio-group.tsx: border-primary → border-input. ESocialPage:573 e 594: tirar border-border/40 e deixar a borda do componente. Não mexer em --border. Campo que traz border-border/NN na própria tela só ganha a borda nova na E083, que apaga essa classe. Conferir o Switch desligado, que usa bg-input e fica mais visível.
- **Arquivos:** src/index.css; src/components/ui/checkbox.tsx; src/components/ui/radio-group.tsx; src/pages/ESocialPage.tsx
- **Aceite:** rg -c -- '--input: (240 8% 57%|216 20% 43%);' src/index.css = 2 (hoje nenhuma). rg -n 'border border-primary' src/components/ui/checkbox.tsx src/components/ui/radio-group.tsx = 0 (hoje 2). rg -n 'rounded border-border/40' src/pages/ESocialPage.tsx = 0 (hoje 2). Em /esocial a 1366x768, nos dois temas, as caixas da tabela têm borda visível, com 3:1 ou mais. No formulário de /cargos, um campo sem border-border/NN mede o mesmo. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [ ]

### E051 — Escurecer o anel de foco no tema claro

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** O anel de foco usa o limão puro, que mede 1,25:1 sobre o branco; o mínimo é 3:1.
- **Usuário percebe:** Quem navega pelo teclado não vê em qual campo ou botão está.
- **Evidência:** `src/index.css:125`; `src/components/ui/select.tsx:27` (trecho da primeira: `--ring: 68 100% 48%;`). Contagem: 1 token, só no tema claro, que vale para todo componente com ring-ring; mais 14 linhas em 11 arquivos com anel ring-primary próprio, que não leem o token. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** src/index.css:125, em :root: --ring 68 100% 48% → 68 100% 29% (3,41:1 no branco e 3,11:1 no fundo da página). O tema escuro (linha 264) não muda: já mede 13:1 ou mais. Trocar também o anel escrito à mão, focus:ring-primary e focus-visible:ring-primary (com ou sem /NN) → focus:ring-ring e focus-visible:ring-ring, em ProvisoesPage:289, PesquisasClimaPage:484, DocumentosPage:300, PagamentosDialogs:217, GerenciamentoPeriodos:171, TokenInput:67, NovaVagaDialog:134, 235 e 829, PipelineCard:350, CentralAjustesTabela:261, ColaboradorFilters:43 e GestaoRegistrosPonto:253 e 267. ring-primary-foreground em CabecalhoBancoHoras:116 e OrganogramaToolbar:85 fica: é anel sobre limão e dois testes o exigem. O anel sobre o botão primário, que é limão, fica para a E137.
- **Arquivos:** src/index.css; ProvisoesPage, PesquisasClimaPage e DocumentosPage em src/pages; premiacoes/PagamentosDialogs, ferias/GerenciamentoPeriodos, contratacao/TokenInput, recrutamento/NovaVagaDialog, recrutamento/PipelineCard, ponto/CentralAjustesTabela, ponto/GestaoRegistrosPonto e colaboradores/ColaboradorFilters em src/components
- **Aceite:** sed -n '/:root {/,/\.dark {/p' src/index.css | rg -c -- '--ring: 68 100% 29%' = 1 (hoje 0). rg -nP 'focus(-visible)?:ring-primary(?!-foreground)' src -g '!**/**tests**/**' -g '!**/avaliacao/**' = 0 (hoje 14). Em /colaboradores a 1366x768, tema claro, a tecla Tab mostra anel verde-oliva visível em cada campo da barra de filtros. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E052 — Escurecer o texto secundário no tema claro

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** O texto secundário mede 4,34:1 sobre o fundo cinza (muted); o mínimo é 4,5:1.
- **Usuário percebe:** Legendas e descrições em áreas cinza ficam apagadas.
- **Evidência:** `src/index.css:91` (trecho da primeira: `--muted-foreground: 240 10% 46%;`). Contagem: 1 token; o levantamento apontou 415 ocorrências em 110 rotas (não reconferido). **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** src/index.css:91, em :root: --muted-foreground 240 10% 46% → 240 10% 44%. Passa a medir 5,67 no branco, 5,17 no fundo da página e 4,68 no muted. O tema escuro não muda.
- **Arquivos:** src/index.css
- **Aceite:** rg -c -- '--muted-foreground: 240 10% 44%' src/index.css = 1 (hoje nenhuma). Em /colaboradores a 1366x768, tema claro, um texto secundário sobre fundo muted mede 4,5:1 ou mais. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E053 — Usar texto escuro sobre verde, azul e laranja de premiação

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** O texto claro sobre esses fundos mede de 2,25:1 a 3,17:1 nos dois temas; o mínimo é 4,5:1.
- **Usuário percebe:** Palavras dentro de selos verdes e azuis são difíceis de ler.
- **Evidência:** `src/index.css:111`; `src/index.css:115`; `src/index.css:196`; `src/index.css:253`; `src/index.css:257`; `src/pages/AdminCatPage.tsx:465` (trecho da primeira: `--success-foreground: 0 0% 100%;`). Contagem: 5 declarações de 3 tokens. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** src/index.css, nas linhas 111, 115, 196, 253 e 257: valor atual → 240 20% 6%. Medidas novas: verde 6,14 no claro e 7,14 no escuro; azul 6,81 e 7,39; laranja 6,71. Os textos com *-foreground sobre fundo translúcido já saem na E005: executar depois dela, senão ficam escuros no tema escuro.
- **Arquivos:** src/index.css
- **Aceite:** rg -- '--(success|info|streak)-foreground:' src/index.css | rg -vc '240 20% 6%' não acha nada (hoje 5). Em /admin/sst/cat a 1366x768, o selo 'Transmitida' tem texto escuro sobre verde nos dois temas. Em /banco-horas, o ícone do cabeçalho continua visível. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** P · **Risco:** M
- **Depende de:** E005
- **Status:** [x]

### E054 — Tirar a transparência do texto secundário

- **Onda:** 2 Fundação
- **Tipo:** Correção
- **Problema:** Há 76 trechos de texto secundário com opacidade em 55 arquivos; em /60 o contraste cai para 2,85:1 no escuro e 2,43:1 no claro.
- **Usuário percebe:** Descrições, dicas de campo e avisos de lista vazia ficam quase invisíveis.
- **Evidência:** `src/components/recrutamento/PipelineCard.tsx:265`; `src/components/ui/command-palette.tsx:684`; `src/components/layout/Header.tsx:64`; `src/components/admissoes/KanbanColumn.tsx:134`; `src/components/treinamentos/TreinamentosTabela.tsx:152`; `src/components/admissao/SignaturePad.tsx:95` (trecho da primeira: `tracking-wider text-muted-foreground/70`). Contagem: 76 trechos pela busca, mais 8 textos em div ou constante que ela não vê. Total fora de /avaliacao: 141 linhas em 89 arquivos, contando ícones.
- **Mudança:** text-muted-foreground/NN → text-muted-foreground em todo texto e em placeholder, nas linhas do comando de aceite. Incluir os textos que a busca não vê: admissao/SignaturePad:95, TrilhaCursosSection:182, TreinamentosTabela:152, PipelineColumn:136 e 154, TrilhaAuditoriaDesligamentos:501, KanbanColumn:134 e LoginPage:634. Fazer o mesmo nos ícones que informam estado ou são botão: RubricasDialog:352, 359 e 366; RubricasPage:469, 476 e 483; CamposCustomizadosTab:303; EmpresaFormPage:242; info-tooltip:45; TrilhaSequencia:120 (a classe /60 e a sm: /70); NovaVagaDialog:738; ComplianceESocialCard:103. Ícone só decorativo e texto de item desabilitado (DesempenhoVagasDialog:500) ficam. Atualizar LoginPageAjustesVisuais.test.ts:62-63, que exige placeholder:text-muted-foreground/90. /avaliacao fica de fora.
- **Arquivos:** os 55 arquivos listados pelo comando de aceite; os arquivos citados na mudança; src/components/**tests**/LoginPageAjustesVisuais.test.ts
- **Aceite:** rg -nU '(<(p|span|TableCell|td|label|Label|h[1-6])\b[^>]_|placeholder:)text-muted-foreground/[0-9]' src -g '_.tsx' -g '!**/avaliacao/**' -g '!AvaliacaoPage.tsx' -g '!**/**tests**/**' = 0 (hoje 76 trechos). rg -n 'text-muted-foreground/[0-9]' src/components/recrutamento/PipelineColumn.tsx src/components/admissoes/KanbanColumn.tsx = 0 (hoje 5). Em /recrutamento e /admissoes a 1366x768, o texto de coluna vazia mede 4,5:1 ou mais nos dois temas. Vitest de LoginPageAjustesVisuais passa. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E052
- **Status:** [ ]

### E055 — Criar a paleta única de gráficos e tirar as cores que somem

- **Onda:** 2 Fundação
- **Tipo:** Padronização
- **Problema:** Oito arquivos têm lista própria de cores, e a série principal em limão mede 1,25:1 sobre o cartão branco, em 30 linhas de 12 arquivos.
- **Usuário percebe:** No tema claro a linha principal do gráfico desaparece, e o mesmo item muda de cor de uma tela para outra.
- **Evidência:** `src/index.css:168`; `src/pages/PassivoTrabalhistaPage.tsx:49`; `src/components/metabase/MetabaseEmbed.tsx:138`; `src/components/folha/FolhaDashboard.tsx:98`; `src/pages/DashboardExecutivoPage.tsx:408`; `src/components/workflows/WorkflowDesigner.tsx:109` (trecho da primeira: `--chart-1: 68 100% 48%;`). Contagem: 21 linhas com hex ou hsl fixo em 8 arquivos; 30 linhas com primary; 5 listas com primary; 21 linhas com destructive; 2 com accent; 3 classes sem CSS; mais 3 pontos com primary fora da busca (MiniSparkline, WorkforceHealthScore e a área de DashboardExecutivoPage).
- **Mudança:** 1) src/index.css, só em :root: --chart-1 68 100% 48% → 68 100% 29% (3,41:1); --chart-3 38 92% 50% → 38 92% 40% (3,29:1). Escuro não muda. 2) tailwind.config.js, em colors: chart: { 1: 'hsl(var(--chart-1))' … 5: 'hsl(var(--chart-5))' }. Isso acende 3 ícones da paleta lateral do WorkflowDesigner. Na linha 377, 'text-white' → t.color === 'bg-destructive' ? 'text-destructive-foreground' : 'text-primary-foreground', porque branco sobre chart-1 no escuro mede 1,25:1; com a troca, todos passam de 3:1 nos dois temas. 3) Criar src/components/ui/coresGrafico.ts com CORES_GRAFICO, na ordem chart-1, chart-2, chart-3, chart-4, info, chart-5, cada um como hsl(var(--token)). 4) Usar CORES_GRAFICO no lugar de COLORS em PassivoTrabalhistaPage, FeriasDashboard, BeneficiosDashboard e MetabaseEmbed. 5) Cor com significado: GestaoPontoAnalytics:199 → success, warning, destructive-vivid, info (No Horário, Atrasos, Faltas, Incompletos). RewardsSimulator:329 → warning e 330 → success. folhaDashboardData: Proventos chart-1, Descontos chart-3, FGTS chart-2, com o teste atualizado. 6) MetabaseEmbed, séries no JSX: #6366f1 → chart-1; #8b5cf6 → chart-4; #22c55e → chart-2. FeriasDashboard:66 grade #e2e8f0 → hsl(var(--border)). 7) TurnoverChart: COR_TOTAL → hsl(var(--chart-1)), com o comentário acima; 'Justa Causa' → chart-2, para não repetir o vermelho de 'Sem Justa Causa'. 8) hsl(var(--primary)) → hsl(var(--chart-1)) nas 30 linhas de série e gradiente, em EvolucaoSaldoCard:199, AdmissoesDashboard:1149 e 1166 e nas 5 listas (DashboardExecutivoPage:74, dashboard/analytics/widgets:39, estruturaAnimacoes:85, SSTExamesTab:15, RelatoriosAnalyticsTab:23). Também no padrão de cor de MiniSparkline:18, no ring de WorkforceHealthScore:43 e em DashboardExecutivoPage:489, hsl(var(--primary) / 0.1) → hsl(var(--chart-1) / 0.1). 9) hsl(var(--destructive)) → hsl(var(--destructive-vivid)) nas 21 linhas, menos TurnoverChart:32, que o item 7 já troca. 10) hsl(var(--accent)) → hsl(var(--chart-4)) em DashboardExecutivoPage:79 e estruturaAnimacoes:90. Fora desta etapa: PontoHorasSemanaCard (o teste PontoCardsMotion fixa o texto), o mapa de calor de MedidasAnalyticsPage:595, a sombra de AuditoriaTab:835 e o preenchimento do desenho do fluxo no WorkflowDesigner. Eixos e legendas são da E063.
- **Arquivos:** src/index.css; tailwind.config.js; novo src/components/ui/coresGrafico.ts; os arquivos citados na mudança e os listados pelos comandos de aceite; src/components/folha/**tests**/folhaDashboardData.test.ts
- **Aceite:** rg -n '#[0-9a-fA-F]{6}|hsl\([0-9]' src/pages/PassivoTrabalhistaPage.tsx src/components/ferias/FeriasDashboard.tsx src/components/metabase/MetabaseEmbed.tsx src/components/beneficios/BeneficiosDashboard.tsx src/components/ponto/GestaoPontoAnalytics.tsx src/components/premiacoes/RewardsSimulator.tsx src/components/desligamentos/TurnoverChart.tsx src/components/folha/folhaDashboardData.ts = 0 (hoje 21). rg -n '(stroke|fill|stopColor)="hsl\(var\(--primary\)\)"' src -g '_.tsx' = 0 (hoje 30). rg -n "^\s_'hsl\(var\(--primary\)\)',?$" src = 0 (hoje 5). rg -n 'hsl\(var\(--destructive\)\)|hsl\(var\(--destructive\) / 0\.2\)' src -g '_.ts_' -g '!_.test._' -g '!**/avaliacao/**' = 0 (hoje 21). rg -n "'hsl\(var\(--accent\)\)'" src = 0 (hoje 2). rg -n "(ring:|color =) 'hsl\(var\(--primary\)\)'|fill=\"hsl\(var\(--primary\) / 0\.1\)" src -g '*.tsx' = 0 (hoje 3). Vitest de folhaDashboardData, TurnoverChart, PontoCardsMotion e RewardsSimulator passa. Em /dashboard-executivo a 1366x768, tema claro, a linha principal aparece em verde-oliva; em /workflows, aba Designer, os ícones Notificação, Atraso e Webhook têm fundo colorido e desenho legível nos dois temas. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** G · **Risco:** M
- **Depende de:** —
- **Status:** [x]

### E056 — Reduzir a margem da página para 16 px no celular

- **Onda:** 2 Fundação
- **Tipo:** Ajuste
- **Problema:** A margem da página é fixa em 24 px; em 375 px de largura consome 48 px, 13% da tela.
- **Usuário percebe:** No celular, tabelas e cartões ficam espremidos entre duas faixas vazias.
- **Evidência:** `src/index.css:129`; `src/index.css:130`; `src/index.css:132`; `src/index.css:133`; `src/components/layout/MainLayout.tsx:70` (trecho da primeira: `--space-page: 1.5rem;`). Contagem: 1 token usado e 3 sem uso a apagar.
- **Mudança:** src/index.css: --space-page 1.5rem → 1rem em :root, e 1.5rem dentro de @media (min-width: 768px) { :root { --space-page: 1.5rem; } }, posto logo depois do bloco :root. O corte é 768 px, como no PADRAO-ALVO A2. Apagar --space-section, --space-element e --space-compact, que ninguém usa. Manter --space-card: a E078 passa a usá-lo. MainLayout não muda.
- **Arquivos:** src/index.css
- **Aceite:** rg -c -- '--space-(section|element|compact)' src/index.css = nenhuma (hoje 3). rg -c -- '--space-page: 1rem' src/index.css = 1 (hoje nenhuma). Em /colaboradores, o main computa padding lateral de 16px em 375 e de 24px em 768, 1366 e 1920. Em /avaliacao a 375 a página não ganha rolagem lateral. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [x] sem apagar os três tokens sem uso, que ficam

## Onda 3 — Fontes e proporções globais

### E057 — Aplicar o título padrão no PageLayout e nos cabeçalhos copiados

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Seis cabeçalhos escrevem o título à mão com peso 500, e a descrição do PageLayout não tem tamanho: sai com 16 px, maior que o corpo.
- **Usuário percebe:** O nome da tela parece fraco e a frase logo abaixo compete com ele.
- **Evidência:** `src/components/layout/PageLayout.tsx:93`; `src/components/layout/PageLayout.tsx:94`; `src/components/ponto/CentralAjustesCabecalho.tsx:51`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:67`; `src/components/layout/PageHeader.tsx:12`; `src/pages/AdminEpisFichasPage.tsx:245` (trecho da primeira: `<h1 className="text-2xl font-display font-medium tracking-tight">`). Contagem: 6 títulos: PageLayout (86 páginas), 4 cópias e PageHeader (1 página).
- **Mudança:** PageLayout:93, classe do h1 → só text-h1. PageLayout:94, text-muted-foreground font-body mt-0.5 → text-body text-muted-foreground mt-0.5. CentralAjustesCabecalho:51, CabecalhoSolicitacoes:67, CabecalhoTurnos:77 e CabecalhoBancoHoras:160: classe do h1 → text-h1, idêntica à do PageLayout, porque PadroesVisuaisSolicitacoes.test compara as duas. Nesses 4 só muda a classe: ícone, subtítulo e posição ficam. Ajustar os comentários que citam a receita antiga. AdminEpisFichasPage:244-248: a div e o PageHeader → <PageLayout title description backTo={false}> com os mesmos textos; sai o p-6 repetido; backTo={false} porque a rota /admin/sst não existe. Apagar src/components/layout/PageHeader.tsx e o bloco dele em layout.test.tsx (importação da linha 6 e linhas 23-43).
- **Arquivos:** src/components/layout/PageLayout.tsx; src/components/layout/PageHeader.tsx (apagar); src/components/ponto/CentralAjustesCabecalho.tsx; src/components/horas-extras/CabecalhoSolicitacoes.tsx; src/components/turnos/CabecalhoTurnos.tsx; src/components/banco-horas/CabecalhoBancoHoras.tsx; src/pages/AdminEpisFichasPage.tsx; src/components/**tests**/layout.test.tsx
- **Aceite:** rg -n '<h1 className="text-2xl font-(display font-)?medium' src/components = 0 (hoje 6). rg -n "from '.*PageHeader'" src = 0 (hoje 2). Em /cargos a 1366x768: h1 com 24px, peso 600, família Outfit; descrição com 14px. Em 375 o título quebra linha sem cortar. Vitest de PadroesVisuaisSolicitacoes, BancoHorasCabecalho e layout passa. O PageLayout também serve /avaliacao: npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E046
- **Status:** [x] sem apagar o PageHeader e sem reduzir a descrição do PageLayout de 16 para 14 px

### E058 — Levar 11 páginas com título próprio para o PageLayout

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Onze páginas têm 12 títulos feitos à mão, com 24 ou 30 px e peso 600 ou 700, e dez delas somam margem própria à do sistema.
- **Usuário percebe:** Ao trocar de tela, o título cresce, engrossa e o conteúdo começa mais para dentro.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:48`; `src/pages/AdminExtintoresPage.tsx:328`; `src/pages/AdminTelemetriaPage.tsx:235`; `src/pages/AdminSecurityPage.tsx:126`; `src/pages/ContratoTemplatesPage.tsx:70`; `src/pages/FeriasProgramacaoPage.tsx:54` (trecho da primeira: `text-3xl font-bold tracking-tight">Dashboard SST`). Contagem: 12 títulos em 11 páginas; 11 contêineres com margem dupla (AdminSstDashboard tem dois; Telemetria não tem).
- **Mudança:** Em cada página, o contêiner e o cabeçalho local → <PageLayout title description icon actions>. Título, descrição e botões ficam com o texto e a ordem de hoje; botões e o Dialog que abre o formulário vão em actions. O ícone que hoje está dentro ou ao lado do h1 vai em icon com h-5 w-5 text-primary-foreground; página sem ícone segue sem. Saem container mx-auto, p-6, py-6 e space-y-4: a margem fica só no p-page e o ritmo, no space-y-6 do PageLayout. AdminSstDashboard: usar PageLayout também no carregamento (linhas 32 e 33). AdminSecurity e AdminTelemetria: manter PageTitle, que dá nome à aba. backTo={false} nas 8 páginas /admin/*, cuja rota mãe não existe; ContratoTemplates e FeriasProgramacao ficam com o padrão. Importar PageLayout de '@/components/layout': estado-erro-telas-rh-2.test simula esse caminho para ContratosGerados. AdminExtintoresPage.test e AdminRegimentoInternoPage.test renderizam sem rota e o PageLayout usa useNavigate: envolver o render dos dois em MemoryRouter. AdminTelemetriaPage.test já tem. Fora desta etapa: número de indicador (E060), padrão de botão (E076), trilha (E126) e nome no menu (E147).
- **Arquivos:** AdminSstDashboardPage, AdminAsoWorkflowPage, AdminCatPage, AdminExtintoresPage, AdminRegimentoInternoPage, AdminPontoDivergenciasPage, AdminSecurityPage, AdminTelemetriaPage, ContratoTemplatesPage, ContratosGeradosPage e FeriasProgramacaoPage (.tsx em src/pages); src/pages/**tests**/AdminExtintoresPage.test.tsx e AdminRegimentoInternoPage.test.tsx
- **Aceite:** rg -n '<h1 className' src/pages/Admin{SstDashboard,AsoWorkflow,Cat,Extintores,RegimentoInterno,PontoDivergencias,Security,Telemetria}Page.tsx src/pages/{ContratoTemplates,ContratosGerados,FeriasProgramacao}Page.tsx = 0 (hoje 12). rg -n '<div className="(container mx-auto[^"]*|p-6 space-y-6|space-y-4 p-6|space-y-6 p-6)">' src/pages = 0 (hoje 12; uma delas, AdminEpisFichas, sai na E057). Em 1366x768, nas 11 rotas: h1 com 24px e primeiro bloco em x=280, igual a /auditoria. Em 1920 o conteúdo usa a largura toda. Em 375 os botões descem de linha e nada sai da tela. Vitest de AdminExtintoresPage, AdminRegimentoInternoPage, AdminTelemetriaPage, estado-erro-telas-rh-2 e estado-erro-varredura passa.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E003, E057
- **Status:** [ ]

### E059 — Exibir o título nas 3 telas que só dão nome à aba

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Correção
- **Problema:** Três telas usam PageTitle como se fosse cabeçalho, mas ele só muda a aba do navegador: há 0 título visível no conteúdo.
- **Usuário percebe:** A tela abre sem nome, com um botão solto ou um texto colado no topo.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:53`; `src/pages/AdminIdempotenciaPage.tsx:51`; `src/pages/AdminOperacaoPage.tsx:187`; `src/pages/AdminOperacaoPage.tsx:189`; `src/pages/FolhaCompliancePage.tsx:152`; `src/pages/FolhaCompliancePage.tsx:153` (trecho da primeira: `<PageTitle title="Idempotência — Saúde Operacional" />`). Contagem: 3 telas.
- **Mudança:** AdminIdempotenciaPage: a div da linha 51 e a barra do botão → <PageLayout title="Idempotência" description="Chamadas repetidas e falhas nas últimas 24 horas" backTo={false} actions={Atualizar}>; sai o p-4 md:p-6. AdminOperacaoPage: a div externa e a da linha 187 → <PageLayout title="Operação" description={o texto atual do PageTitle} backTo={false} actions={Atualizar}>. Nas duas, Atualizar fica com variant="outline" size="sm". FolhaCompliancePage: PageLayout recebe title="Compliance da Folha", description com o texto do parágrafo da linha 153 e icon ShieldCheck h-5 w-5 text-primary-foreground; apagar o parágrafo com -mt-4. Manter o PageTitle nas três. backTo={false} nas duas de /admin porque a rota /admin não existe; em /folha/compliance o Voltar leva a /folha. Manter os textos da fila DLQ, que adminOperacao-dlq-096.test lê. A trilha é da E126 e o nome igual ao do menu, da E147.
- **Arquivos:** src/pages/AdminIdempotenciaPage.tsx; src/pages/AdminOperacaoPage.tsx; src/pages/FolhaCompliancePage.tsx
- **Aceite:** grep -L 'PageLayout' src/pages/AdminIdempotenciaPage.tsx src/pages/AdminOperacaoPage.tsx não lista nada (hoje lista 2). rg -n -e '-mt-4' src/pages/FolhaCompliancePage.tsx = 0 (hoje 1). Nas 3 rotas, document.querySelectorAll('main h1').length === 1 (hoje 0), com 24px em 1366x768 e em 375, e Atualizar à direita em 1366 nas duas de /admin. Vitest de adminOperacao-dlq-096 passa.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E057
- **Status:** [x]

### E060 — Reduzir para 24 px os números de 30 e 48 px dos indicadores

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Correção
- **Problema:** Há 34 números de 30 px ou mais, um deles de 48 px, em 15 arquivos, todos maiores que o título da própria tela.
- **Usuário percebe:** O número grita mais que o nome da tela e empurra a tabela para baixo.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:60`; `src/pages/AdminAgendamentoExamesPage.tsx:255`; `src/pages/ContratosGeradosPage.tsx:276`; `src/pages/AdminSecurityPage.tsx:147`; `src/components/settings/SystemHealthTab.tsx:326`; `src/pages/ESocialPage.tsx:308` (trecho da primeira: `<span className="text-5xl font-bold">{conformidade}%</span>`). Contagem: 34 números: SST 18 em 6 páginas; administração e contratos 12 em 5 arquivos; eSocial e folha 4 em 4 arquivos. Mais 3 de 24 px com peso 700.
- **Mudança:** text-3xl ou text-5xl + peso + família → text-data, mantendo a classe de cor e o mt-1. SST: AdminSstDashboard:60 e 127, AdminAgendamentoExames, AdminClinicasPartners, AdminAsoWorkflow, AdminEpisFichas:260 e AdminRegimentoInterno. Administração: AdminOperacao:204, 215 e 226; AdminSecurity:141, 147 e 153; SegurancaPage:178; ContratosGerados:276, 282, 288 e 294, com <CardTitle className="text-3xl"> → <p className="text-data">, porque número não é título; SystemHealthTab:326 também troca text-blue-600 → text-foreground. eSocial e folha: ESocialPage:308, ESocialComplianceScore:65, ESocialAuditDialog:107 e SimuladorWhatIf:246. Igualar o peso dos que já têm 24 px: AdminExtintores:447, AdminCat:247 e AdminPontoDivergencias:259, text-2xl font-bold → text-data. Não trocar o cartão nem as cores de estado. As linhas citadas são as de antes da E057 e da E058.
- **Arquivos:** src/pages: AdminSstDashboardPage, AdminAgendamentoExamesPage, AdminClinicasPartnersPage, AdminAsoWorkflowPage, AdminEpisFichasPage, AdminRegimentoInternoPage, AdminOperacaoPage, AdminSecurityPage, SegurancaPage, ContratosGeradosPage, ESocialPage, AdminExtintoresPage, AdminCatPage e AdminPontoDivergenciasPage; src/components: settings/SystemHealthTab, esocial/ESocialComplianceScore, esocial/ESocialAuditDialog e folha/SimuladorWhatIf
- **Aceite:** rg -n 'text-(3xl|5xl)' src/pages/Admin{SstDashboard,AgendamentoExames,ClinicasPartners,AsoWorkflow,EpisFichas,RegimentoInterno,Operacao,Security}Page.tsx src/pages/{Seguranca,ContratosGerados,ESocial}Page.tsx src/components/settings/SystemHealthTab.tsx src/components/esocial/ESocialComplianceScore.tsx src/components/esocial/ESocialAuditDialog.tsx src/components/folha/SimuladorWhatIf.tsx | rg -v '<h1' = 0 (hoje 34). rg -n 'text-2xl font-bold' src/pages/Admin{Extintores,Cat,PontoDivergencias}Page.tsx = 0 (hoje 3). Em /admin/sst/dashboard e /esocial a 1366x768, nenhum número passa de 24px e a cor de alerta continua. Vitest de SystemHealthTab passa.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044, E058
- **Status:** [x]

### E061 — Unificar em 24 px os números de indicador com tamanho solto

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** O mesmo tipo de cartão mostra o número em 11 tamanhos, de 18 a 30 px, em 33 pontos do código.
- **Usuário percebe:** Os indicadores mudam de tamanho a cada tela, sem motivo.
- **Evidência:** `src/components/horas-extras/HorasExtrasKpis.tsx:90`; `src/components/banco-horas/BancoHorasKpis.tsx:329`; `src/components/treinamentos/TreinamentosKpis.tsx:83`; `src/components/dashboard/MetricCard.tsx:232`; `src/components/ponto/PontoGeoAnalytics.tsx:198`; `src/components/ponto/PontoBancoHorasCard.tsx:148` (trecho da primeira: `shrink-0 text-[21px] font-semibold leading-none`). Contagem: 13 linhas com tamanho em px, 19 com text-xl e 1 com text-3xl. FolhaKPIs fica fora: é da E012.
- **Mudança:** Tamanho + peso + família + leading-none → text-data, mantendo cor, truncate e tabular-nums. Em px: HorasExtrasKpis:90, BancoHorasKpis:120 e 329, TreinamentosKpis:83, MetricCard:232, CentralAuditoriaKpis:108, PontoEquipeStatusCard:239, CandidatosPainel:233, AnalyticsFunil:149, RewardsSimulator:297 e IndicadorPremiacoes:75. Em text-xl: TurnosKpiCards:124, PcsEquidadeTab:198, DashboardExecutivoPage:329, ProvisoesPage:269, ComunicacaoInternaPage:343, IndicadoresPessoalPage:231, ContabilidadePage:194 e 205, BeneficiosDashboard:73, RelatoriosAnalyticsTab:88, DarfTab:55, AdminIdempotenciaPage:181, PontoStreakCard:77 e 146, PontoGeoAnalytics:198, 202 e 215 e AtividadeUsuarioPanel:51. Em text-3xl: PontoGeoAnalytics:190, o percentual no centro do anel. Dois casos à parte: ContabilidadePage:216 ('Pronto para Envio') é frase, não número → text-heading; TrilhaDetalheDialog:106 é título de janela → text-heading. PontoBancoHorasCard:148: font-display text-[18px] font-semibold leading-none e os três de tamanho de letra por largura do contêiner → text-heading leading-none @[6rem]:text-2xl @[6rem]:leading-none, mantendo whitespace-nowrap, text-center e tabular-nums. Abaixo de 6rem o saldo com 24 px vaza da coluna. Não usar @[6rem]:text-data: ele traz cor própria e apagaria o verde ou vermelho do saldo. Ajustar esse comentário e o de MetricCard:230, que citam as medidas antigas. FolhaKPIs não entra: a E012 já cuida dele. As linhas citadas são as de antes da E059.
- **Arquivos:** os 33 pontos citados na mudança, em src/components e src/pages
- **Aceite:** rg -n 'text-\[(19|2[0-9])(\.5)?px\]' src --glob '!**/avaliacao/**' --glob '!**/**tests**/**' | rg -v ':\s*\*' = 0 (hoje 13). rg -n 'text-xl font-(display|bold|semibold)' src/components/turnos/TurnosKpiCards.tsx src/components/pcs/PcsEquidadeTab.tsx src/components/beneficios/BeneficiosDashboard.tsx src/components/relatorios/RelatoriosAnalyticsTab.tsx src/components/obrigacoes/DarfTab.tsx src/components/ponto/PontoStreakCard.tsx src/components/ponto/PontoGeoAnalytics.tsx src/components/auditoria/AtividadeUsuarioPanel.tsx src/pages/{DashboardExecutivo,Provisoes,ComunicacaoInterna,IndicadoresPessoal,Contabilidade,AdminIdempotencia}Page.tsx = 0 (hoje 19). rg -n 'text-3xl' src/components/ponto/PontoGeoAnalytics.tsx = 0 (hoje 1). Em 1366x768, os números dos cartões de /horas-extras, /banco-horas e /turnos medem 24px. Em 375, valor em R$ aparece inteiro. Em /ponto a 1366 e 375, o saldo de horas não encosta na borda e continua verde ou vermelho. Vitest de MetricCard, PontoDashboardCards e PontoGeoAnalytics passa.
- **Impacto:** M · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [x]

### E062 — Subir os itens do menu lateral de 13 para 14 px

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** O menu usa 13 px com letras espaçadas; por se repetir em toda tela, responde pela maior parte dos 11.251 textos de 13 px medidos em 123 rotas.
- **Usuário percebe:** O menu, usado o dia inteiro, tem letra menor que a do resto do sistema.
- **Evidência:** `src/components/layout/AppSidebar.tsx:414` (trecho da primeira: `text-[13px] tracking-wide leading-snug truncate flex-1`). Contagem: 1 linha de código; 11.251 textos de 13 px medidos em 123 rotas.
- **Mudança:** AppSidebar:414: text-[13px] tracking-wide → text-control, mantendo leading-snug truncate flex-1. O leading-snug fica para a linha do menu crescer pouco mais de 1 px, e não 3. Tirar o tracking-wide compensa a largura e evita cortar mais nomes. text-control só vale 14 px depois da E044; hoje também vale 13.
- **Arquivos:** src/components/layout/AppSidebar.tsx
- **Aceite:** rg -n 'text-\[13px\]' src/components/layout/AppSidebar.tsx = 0 (hoje 1). Em 1366x768, os itens do menu computam 14px, e a quantidade de nomes cortados (scrollWidth maior que clientWidth) não passa da de hoje; medir antes e depois com todos os grupos abertos. Em 375, a gaveta do menu mostra os mesmos itens sem rolagem lateral. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** E044
- **Status:** [x]

### E063 — Padronizar eixos e legendas dos gráficos em 12 px com uma única constante

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** São 79 definições de fonte de 9 a 11 px em gráficos de 20 arquivos, e 13 legendas ficam sem estilo, no tamanho e na cor padrão da biblioteca.
- **Usuário percebe:** Datas, valores e legendas dos gráficos ficam legíveis e iguais em todas as telas.
- **Evidência:** `src/components/ponto/PontoHorasSemanaCard.tsx:267`; `src/components/banco-horas/EvolucaoSaldoCard.tsx:168`; `src/components/folha/FolhaDashboard.tsx:81`; `src/pages/DashboardExecutivoPage.tsx:394`; `src/pages/DashboardExecutivoPage.tsx:403`; `src/components/ui/tooltipGrafico.tsx:118` (trecho da primeira: `<XAxis dataKey="eixo" tick={{ fontSize: 9 }}`). Contagem: 79 ocorrências de fontSize 9 a 11 em 20 arquivos (DashboardExecutivoPage 12, FolhaDashboard 10, TelemetryCharts 8, IndicadoresPessoalPage 7, RelatoriosAnalyticsTab 6, RewardsSimulator 6, MedidasAnalyticsPage 4, PontoHorasSemanaCard 3, GestaoPontoAnalytics 3 e outros 11) e 13 <Legend> sem wrapperStyle em 8 arquivos.
- **Mudança:** 1) Criar src/components/ui/eixoGrafico.ts exportando EIXO_GRAFICO = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' } e LEGENDA_GRAFICO = { fontSize: 12 }. O arquivo fica separado de tooltipGrafico.tsx para não gerar aviso do react-refresh no lint. 2) Nos 20 arquivos: tick={{ fontSize: 9|10|11, ... }} → tick={EIXO_GRAFICO}. A prop fontSize={9|10|11} no eixo sai e entra tick={EIXO_GRAFICO}. Quando o tick atual tem outra chave (ex.: opacity em FeriasDashboard 74 ou fill '#888' em AfastamentosPage 436), fica só EIXO_GRAFICO. 3) A legenda de PassivoTrabalhistaPage 537 já saiu na E034. Nas outras 12 (DashboardExecutivoPage 403, 484, 667; IndicadoresPessoalPage 270; SegurancaPage 344; FeriasDashboard 107; GestaoPontoAnalytics 368; MetabaseEmbed 155, 175, 190, 240; BeneficiosDashboard 106): acrescentar wrapperStyle={LEGENDA_GRAFICO}, iconSize={8} e formatter={(v) => <span className="text-muted-foreground">{v}</span>}. Manter verticalAlign e height. 4) FolhaDashboard 160 e 197 e TelemetryCharts 154 e 223: fontSize '10px' ou '11px' da legenda → LEGENDA_GRAFICO. Em FolhaDashboard 160 preservar o paddingTop com { ...LEGENDA_GRAFICO, paddingTop: '10px' }. 5) contentStyle de dica com fontSize '10px' ou '11px' (FolhaDashboard 88, 141, 196; AfastamentosPage 441) → fontSize: 12. 6) RewardsSimulator 336, 339 e 1096: fontSize 10.5 e 9 → 12 no próprio style. Peso e cor não mudam. São textos SVG e um rótulo de barra, por isso não usam classe. PontoHorasSemanaCard 284: fontSize 9 → 12. 7) tooltipGrafico.tsx 118: text-[11px] → text-caption. Atualizar também o comentário da linha 98 e o teste src/components/**tests**/TooltipGraficoRegua.test.tsx:181 para 'text-caption'. 8) Se um rótulo de eixo passar a colidir, usar interval="preserveStartEnd" naquele eixo e aumentar o width do YAxis em até 12 px. Não girar rótulo. Não mudar as cores das séries (isso é da E055).
- **Arquivos:** src/components/ui/eixoGrafico.ts (novo); src/components/ui/tooltipGrafico.tsx; src/components/**tests**/TooltipGraficoRegua.test.tsx; src/pages/{DashboardExecutivoPage,IndicadoresPessoalPage,MedidasAnalyticsPage,ProvisoesPage,AfastamentosPage,SegurancaPage}.tsx; src/components/folha/FolhaDashboard.tsx; src/components/admin/telemetry/TelemetryCharts.tsx; src/components/relatorios/RelatoriosAnalyticsTab.tsx; src/components/premiacoes/RewardsSimulator.tsx; src/components/ponto/{PontoHorasSemanaCard,GestaoPontoAnalytics,PontoCharts}.tsx; src/components/sst/SSTExamesTab.tsx; src/components/recrutamento/AnalyticsEvolucao.tsx; src/components/ferias/FeriasDashboard.tsx; src/components/desligamentos/TurnoverChart.tsx; src/components/dashboard/HeadcountOverviewCard.tsx; src/components/banco-horas/EvolucaoSaldoCard.tsx; src/components/admissoes/AdmissoesDashboard.tsx; src/components/beneficios/BeneficiosDashboard.tsx; src/components/metabase/MetabaseEmbed.tsx
- **Aceite:** rg "fontSize(=\{|: ?)['\"]?(9|10|11)" src/components src/pages -g '!**/_.test._' | wc -l → 0 (hoje 79). rg '<Legend\b' src -g '!**/_.test._' | rg -v wrapperStyle | wc -l → 0 (hoje 13). Em 1366x768 e em 375, abrir /dashboard-executivo, /ponto, /folha e /banco-horas: eixos e legendas medem 12 px, sem rótulo sobreposto nem cortado. npm run lint:ci, npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E034, E042, E044
- **Status:** [x]

### E064 — Eliminar texto abaixo de 12 px nos componentes base, na moldura e nas notificações

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Os componentes base, o menu, o cabeçalho e as notificações têm 53 textos de 9 a 11,5 px em 22 arquivos, e eles se repetem em todas as telas.
- **Usuário percebe:** Selos, menus, avisos e textos de ajuda ficam legíveis em qualquer tela do sistema.
- **Evidência:** `src/components/ui/badge.tsx:27`; `src/components/layout/MobileQuickActions.tsx:192`; `src/components/MfaGate.tsx:42`; `src/pages/NotificacoesPage.tsx:355`; `src/components/ui/user-profile-menu.tsx:88` (trecho da primeira: `sm: 'px-2 py-0.5 text-[10px]'`). Contagem: 53 em 22 arquivos: command-palette 8, user-profile-menu 7, filter-chip 4, EmpresaSwitcher 4, sync-error-state 3, notification-center 3, NotificationBell 3, NotificacoesPage 2, tooltipGrafico 2 (feitos na E063), MobileBottomNav 2, EmpresaSelector 2, ProtectedRoute 2, MfaGate 2 e 1 em cada um dos outros 9. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Trocar cada text-[9px] a text-[11.5px] por token, nesta ordem de decisão:
  1. Texto em maiúsculas (classe uppercase) → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*, porque o token já traz peso e espaçamento.
  2. Selo e contador → text-badge. Vale para ui/badge.tsx:27, ui/status-badge.tsx:48, EmpresaSwitcher 198, NotificacoesPage 355, NotificationBell 26, notification-center 50 e 63 e filter-chip 371. Os contadores redondos do sino já têm h-5 w-5 e viram h-5 min-w-5 px-1.
  3. Texto de botão, chip e aba → text-control (filter-chip 285 e 290). As alturas do chip não mudam.
  4. Todo o resto (e-mail, CNPJ, hora, ajuda, tecla de atalho, dia da semana do calendário, iniciais do avatar pequeno) → text-caption.
  5. user-profile-menu 88: text-text-[10px] (classe escrita errada, que hoje não gera estilo) → text-overline.
  6. MobileBottomNav 44 e 69: text-caption com truncate max-w-full no rótulo.
  7. O comentário que cita o valor antigo (filter-chip 28) recebe o nome do token.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Não mexer nos itens do menu lateral (E062) nem em cores. As bases Badge, StatusBadge e filter-chip também aparecem em /avaliacao: não editar arquivos de lá, só conferir com os verificadores.
- **Arquivos:** src/components/ui/{command-palette,user-profile-menu,filter-chip,sync-error-state,notification-center,user-avatar,status-badge,info-tooltip,data-table-toolbar,catalogo-combobox,calendar,badge}.tsx; src/components/layout/{EmpresaSwitcher,EmpresaSelector,MobileBottomNav,MobileQuickActions}.tsx; src/components/notifications/NotificationBell.tsx; src/pages/NotificacoesPage.tsx; src/components/{MfaGate,ProtectedRoute,RouteErrorBoundary}.tsx
- **Aceite:** rg 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{ui,layout,notifications} src/pages/NotificacoesPage.tsx src/components/{MfaGate,ProtectedRoute,RouteErrorBoundary}.tsx -g '!**/_.test._' | wc -l → 0 (hoje 53). Em 1366x768, abrir o menu do perfil, o seletor de empresa, a busca rápida e o sino: nenhum texto abaixo de 12 px e nenhum corte. Em 375, os rótulos da barra inferior cabem em uma linha. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E063
- **Status:** [ ]

### E065 — Eliminar texto abaixo de 12 px no Ponto

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** O módulo de Ponto tem 293 textos abaixo de 12 px em 39 arquivos, e em /ponto eles são 101 dos 283 textos medidos a 1366 px (36%).
- **Usuário percebe:** Horários, saldos, selos e avisos do Ponto passam a ser lidos sem esforço.
- **Evidência:** `src/components/ponto/PontoBancoHorasCard.tsx:201`; `src/components/ponto/GestaoRegistrosPonto.tsx:224`; `src/pages/PontoPage.tsx:564`; `src/pages/PontoPage.tsx:692` (trecho da primeira: `mt-1 text-[10px] leading-snug text-muted-foreground`). Contagem: 293 ocorrências (286 linhas) em 39 arquivos. Maiores: CentralAjustesPainel 20, GestaoRegistrosPonto 20, PontoGeoRegistros 20, GestaoPontoAnalytics 15, CentralAjustesDetalhesDialog 14.
- **Mudança:** Trocar cada text-[7.5px] a text-[11.5px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*.
  2. Selo (Badge) → text-badge. Altura fixa de selo abaixo de 20 px sai e fica py-0.5. Casos: CentralAjustesTabela 323 e 338, CentralAjustesPainel 314 e PontoAuditTimeline 131. Contador redondo vira h-5 min-w-5: PontoPage 608 e CentralAjustesBuscaFiltros 113.
  3. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  4. Hora, saldo e valor lidos como dado → text-body text-numeric.
  5. Apoio, legenda e data secundária → text-caption.
  6. PontoGeoDistancia 267 (número acima da coluna do gráfico): text-[10.5px] → text-caption. Manter h-[18px] e leading-none, porque PontoGeoEstrutura.test.ts:128 exige essa altura e 12 px cabem nela.
  7. Quando o mesmo elemento muda de tamanho por largura, apagar todas as variantes e deixar um token só. Casos: PontoBancoHorasCard 154 (@[6rem]:text-[11px]) e 201 (max-lg:text-[7.5px] e as três max-lg:@*), PontoEquipeStatusCard 240 (@[17rem]:text-[10px]).
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Trocar também a constante de src/components/ponto/acoesCardsPonto.ts e os comentários das linhas 20 e 21. Atualizar os testes que travam o tamanho antigo: src/components/**tests**/PontoAcoesCards.test.tsx (22, 205, 231) e PontoAcoesCabecalho.test.tsx (78, 199).
     Se um texto passar a não caber, usar min-w-0 com truncate e title, ou permitir quebra em duas linhas. Nunca reduzir a fonte. Alturas de botão são da E075.
- **Arquivos:** src/components/ponto/** (37 arquivos com ocorrência, inclui acoesCardsPonto.ts); src/pages/PontoPage.tsx; src/pages/PontoKioskPage.tsx; src/components/**tests**/PontoAcoesCards.test.tsx; src/components/**tests**/PontoAcoesCabecalho.test.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/ponto src/pages/PontoPage.tsx src/pages/PontoKioskPage.tsx -g '!**/_.test._' | wc -l → 0 (hoje 293). Em 1366x768 e em 375, /ponto não tem texto próprio abaixo de 12 px, nem corte, nem rolagem lateral da página. Os testes PontoAcoesCards, PontoAcoesCabecalho e PontoGeoEstrutura passam.
- **Impacto:** A · **Esforço:** G · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [ ]

### E066 — Eliminar texto abaixo de 12 px em Admissões, Onboarding e Contratação

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Admissões, Onboarding e Contratação têm 125 textos abaixo de 12 px em 16 arquivos, com contadores de até 8 px, e em /onboarding eles são 58 dos 201 textos medidos (29%).
- **Usuário percebe:** Etapas, prazos e pendências de quem está entrando na empresa ficam legíveis, também no celular do candidato.
- **Evidência:** `src/components/admissoes/OnboardingCard.tsx:328`; `src/components/admissoes/DetalhesAdmissaoDialog.tsx:1128`; `src/pages/OnboardingPage.tsx:949` (trecho da primeira: `shrink-0 bg-muted/70 text-[8px] text-muted-foreground`). Contagem: 125 ocorrências (124 linhas) em 16 arquivos. Maiores: AuditoriaAdmissoesContent 27, DetalhesAdmissaoDialog 15, OnboardingCard 13, OnboardingDetalheDialog 11, ContratacaoPage 10.
- **Mudança:** Trocar cada text-[8px] a text-[11.5px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*.
  2. Selo (Badge) → text-badge, com altura automática. AdmissaoChecklist 73 perde o h-4 e, por estar em maiúsculas, usa text-overline.
  3. Avatar h-4 w-4 com texto de 8 px (OnboardingCard 328 e 384) → h-6 w-6 text-caption.
  4. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  5. Apoio, prazo e data → text-caption.
  6. AdmissoesDashboard 722 (constante LEGENDA_AREA): text-[10px] leading-tight @max-[240px]:text-[9px] → text-caption leading-tight, sem a variante. Nome de área que não couber usa min-w-0 com truncate e title.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Texto longo no cartão de onboarding: min-w-0 com truncate e title. Manter 3 cartões por linha a 1366. Não mexer nas cores de ContratacaoPage (E007) nem no rodapé da Nova Admissão (E016).
- **Arquivos:** src/components/admissoes/**; src/components/admissao/**; src/components/contratacao/**; src/pages/ContratacaoPage.tsx; src/pages/OnboardingPage.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{admissoes,admissao,contratacao} src/pages/{ContratacaoPage,OnboardingPage}.tsx -g '!**/_.test._' | wc -l → 0 (hoje 125). Em 1366x768, /onboarding mantém 3 cartões por linha sem texto cortado sem title, e /admissoes não tem texto próprio abaixo de 12 px. Em 375, /contratacao não tem rolagem lateral.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [ ]

### E067 — Eliminar texto abaixo de 12 px no eSocial

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** O eSocial tem 118 textos abaixo de 12 px em 17 arquivos, e na tela principal eles são 86 dos 308 textos medidos a 1366 px (28%).
- **Usuário percebe:** Códigos de evento, situação e prazos do eSocial ficam legíveis.
- **Evidência:** `src/components/esocial/tabs.tsx:533`; `src/components/esocial/NaoPeriodicos.tsx:48`; `src/pages/ESocialPage.tsx:575` (trecho da primeira: `text-[9px] h-4 gap-1 border-primary/20`). Contagem: 118 em 17 arquivos. Maiores: NaoPeriodicos 19, tabs 13, S2206 10, Periodicos 9. Desses, 48 estão em maiúsculas e 4 são selos com altura fixa de 16 px.
- **Mudança:** Trocar cada text-[9px] a text-[11.5px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*.
  2. Selo (Badge) → text-badge. Tirar o h-4 fixo de NaoPeriodicos 48, 51 e 76 e de tabs 533, para a altura ser automática.
  3. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  4. Código do evento e valor lido como dado → text-body text-numeric.
  5. Apoio e data → text-caption.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Texto que não couber: min-w-0 com truncate e title. A densidade da tela é da E097 e os gradientes dos botões são da E076.
- **Arquivos:** src/components/esocial/** (16 arquivos); src/pages/ESocialPage.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/esocial src/pages/ESocialPage.tsx -g '!**/_.test._' | wc -l → 0 (hoje 118). Em 1366x768, percorrer as abas de /esocial: nenhum texto próprio abaixo de 12 px e nenhum selo cortado. Em 375, a página não rola para o lado.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044
- **Status:** [ ]

### E068 — Eliminar texto abaixo de 12 px em Desligamentos e na Calculadora de Rescisão

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Desligamentos e a Calculadora de Rescisão têm 109 textos abaixo de 12 px em 11 arquivos, e em /desligamentos eles são 68 dos 260 textos medidos a 1366 px (26%).
- **Usuário percebe:** Verbas, prazos e histórico de cada desligamento ficam legíveis na conferência.
- **Evidência:** `src/components/desligamentos/DesligamentoDetailSheet.tsx:1035`; `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:695`; `src/pages/CalculadoraRescisaoPage.tsx:887` (trecho da primeira: `truncate text-[9px] uppercase tracking-wide`). Contagem: 109 em 11 arquivos. Maiores: TrilhaAuditoriaDesligamentos 31, DesligamentoDetailSheet 28, ResultadoRescisao 13. Desses, 26 estão em maiúsculas.
- **Mudança:** Trocar cada text-[9px] a text-[11.5px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*. Inclui o cabeçalho da tabela em CalculadoraRescisaoPage 887.
  2. Selo → text-badge, com altura automática.
  3. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  4. Valor em R$ e data lidos como dado → text-body text-numeric.
  5. Apoio e nota → text-caption.
     Em toda troca, tirar também font-display do mesmo elemento (são 15 linhas aqui): ele passa a ser a fonte de título na E046.
     No DesligamentoDetailSheet 1035, manter truncate e acrescentar title com o texto completo. Se a linha de etapas não couber, deixar quebrar em duas linhas. Não reduzir a fonte.
- **Arquivos:** src/components/desligamentos/**; src/components/calculadoraRescisao/**; src/pages/CalculadoraRescisaoPage.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{desligamentos,calculadoraRescisao} src/pages/CalculadoraRescisaoPage.tsx -g '!**/_.test._' | wc -l → 0 (hoje 109). Em 1366x768, /desligamentos (lista, detalhe e trilha) e /calculadora-rescisao não têm texto próprio abaixo de 12 px nem valor cortado. Em 375, a página não rola para o lado.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [ ]

### E069 — Eliminar texto abaixo de 12 px no Banco de Horas e nas Horas Extras

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Metade dos textos dessas duas telas fica abaixo de 12 px a 1366 px (147 de 301 no Banco de Horas e 145 de 286 nas Horas Extras), vinda de 105 classes em 17 arquivos.
- **Usuário percebe:** Saldos, datas e pedidos de hora extra ficam legíveis sem aproximar a tela.
- **Evidência:** `src/components/banco-horas/ExtratoBancoHoras.tsx:199`; `src/components/banco-horas/AlertaSaldoNegativoCard.tsx:141` (trecho da primeira: `text-[9.5px] font-semibold uppercase`). Contagem: 105 em 17 arquivos, sem contar testes. Maiores: AlertaSaldoNegativoCard 16, ExtratoBancoHoras 15, HistoricoSolicitacoes 12, AprovacoesPendentes 11.
- **Mudança:** Trocar cada text-[9px] a text-[11.5px] por token:
  1. Texto com uppercase, inclusive o cabeçalho do extrato (ExtratoBancoHoras 199) → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*.
  2. Selo → text-badge. Tirar a altura fixa de ExtratoBancoHoras 652 (h-[19px]), HistoricoSolicitacoes 513 e AprovacoesPendentes 277 (h-[21px]).
  3. Texto de botão, filtro e campo → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  4. Saldo, hora e data lidos como dado na tabela → text-body text-numeric.
  5. Apoio → text-caption.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Trocar também as constantes em horasExtrasComum.ts 108, 181, 211 e 214 (text-[11px] → text-control). Atualizar os testes que travam o valor antigo: src/components/horas-extras/**tests**/AprovacoesPendentes.test.tsx (98 a 100 e 183) e horasExtrasComum.test.ts (439). O teste BancoHorasCabecalho.test.tsx:178 trava text-[12px]: não trocar essa classe aqui.
     Se a coluna de descrição do extrato não couber, usar min-w-0 com truncate e title. Alturas são da E075 e densidade é da E093 e da E094.
- **Arquivos:** src/components/banco-horas/**; src/components/horas-extras/** (inclui horasExtrasComum.ts e os 2 testes citados)
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{banco-horas,horas-extras} -g '!**/_.test._' | wc -l → 0 (hoje 105). Em 1366x768, /banco-horas mostra o extrato inteiro sem rolagem lateral da página, e /horas-extras não corta nome, hora nem botão. Em 375, a página não rola para o lado. Os testes dos dois módulos passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [ ]

### E070 — Eliminar texto abaixo de 12 px na ficha do Colaborador

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** A lista, a ficha e o cadastro de colaborador têm 104 textos abaixo de 12 px em 26 arquivos, com selos presos em 14 px de altura.
- **Usuário percebe:** Os dados pessoais, de trabalho e financeiros do colaborador ficam legíveis na ficha.
- **Evidência:** `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx:357`; `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:144`; `src/pages/ColaboradorDetalhesPage.tsx:314` (trecho da primeira: `text-[9px] px-1.5 py-0 h-3.5`). Contagem: 104 em 26 arquivos. Maiores: FinanceiroResumoCards 11, TrabalhoHierarquiaTab 9, DocumentosPessoaisCard 8, FeriasResumoTab 8. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Trocar cada text-[9px] a text-[11.5px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*.
  2. Selo → text-badge. Tirar h-3.5 e h-4 fixos e o py-0 em FinanceiroResumoCards 357, ColaboradorTable 224 e ColaboradorDirectoryGrid 134, para a altura ser automática.
  3. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  4. Valor em R$ e data lidos como dado → text-body text-numeric.
  5. Apoio e rótulo da linha do tempo (TrabalhoHierarquiaTab 280) → text-caption.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Atualizar o seletor do teste src/components/**tests**/TrabalhoHierarquiaTabTimeline.test.tsx:181 de p.text-\\[11px\\] para p.text-caption. Não mexer em scripts/_visual-timeline.mjs: ele mede a linha do tempo de /avaliacao, que é área protegida e continua com text-[11px].
     Texto que não couber: min-w-0 com truncate e title.
- **Arquivos:** src/components/colaborador-detalhes/**; src/components/colaboradores/**; src/pages/ColaboradorDetalhesPage.tsx; src/pages/ColaboradorFormPage.tsx; src/components/**tests**/TrabalhoHierarquiaTabTimeline.test.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{colaborador-detalhes,colaboradores} src/pages/{ColaboradorDetalhesPage,ColaboradorFormPage}.tsx -g '!**/_.test._' | wc -l → 0 (hoje 104). Em 1366x768, percorrer as abas da ficha e a lista /colaboradores: nenhum texto próprio abaixo de 12 px e nenhum selo cortado. Em 375, a página não rola para o lado. O teste TrabalhoHierarquiaTabTimeline passa.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [ ]

### E071 — Eliminar texto abaixo de 12 px nos painéis e relatórios

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** Os painéis e relatórios têm 82 textos abaixo de 12 px em 19 arquivos, e na tela inicial 142 dos 439 textos medidos a 1366 px ficam nessa faixa (32%).
- **Usuário percebe:** Os números e as legendas da tela inicial e dos relatórios ficam legíveis de relance.
- **Evidência:** `src/components/dashboard/BarChartWidget.tsx:54`; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:427`; `src/pages/IndicadoresPessoalPage.tsx:235` (trecho da primeira: `text-[9px] text-muted-foreground font-body truncate`). Contagem: 82 em 19 arquivos. Maiores: PendenciasDetailDialog 14, IndicadoresPessoalPage 10, DashboardExecutivoPage 9, AnalyticsSection 8.
- **Mudança:** Trocar cada text-[9px] a text-[11.5px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-semibold e tracking-*.
  2. Selo → text-badge, com altura automática (IndicadoresPessoalPage 235).
  3. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base.
  4. Número lido como dado em lista ou tabela → text-body text-numeric.
  5. Apoio, variação, rótulo de barra e código → text-caption. Em BarChartWidget 54 e PendenciasDetailDialog 427 manter truncate e acrescentar title.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     O MetricCard no modo dense passa de text-[10px] para text-caption. Atualizar o teste src/components/**tests**/MetricCard.test.tsx:170 e 171 para procurar '.text-caption' e ajustar o comentário.
     Eixos e legendas já saem na E063 e os componentes base na E064. Números grandes de indicador são da E061.
- **Arquivos:** src/components/dashboard/**; src/components/relatorios/**; src/pages/DashboardExecutivoPage.tsx; src/pages/IndicadoresPessoalPage.tsx; src/components/**tests**/MetricCard.test.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{dashboard,relatorios} src/pages/{DashboardExecutivoPage,IndicadoresPessoalPage}.tsx -g '!**/_.test._' | wc -l → 0 (hoje 82). Em 1366x768, /dashboard e /dashboard-executivo não têm nenhum texto abaixo de 12 px nem cartão com texto cortado. Em 375, a página não rola para o lado. O teste MetricCard passa.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E063, E064
- **Status:** [ ]

### E072 — Eliminar texto abaixo de 12 px na Folha

- **Onda:** 3 Fontes e proporções globais
- **Tipo:** Padronização
- **Problema:** A Folha tem 70 textos abaixo de 12 px em 23 arquivos, e em /folha/calcular 136 dos 301 textos medidos a 1366 px ficam nessa faixa (45%).
- **Usuário percebe:** Valores em reais, rubricas e avisos da folha ficam legíveis na conferência.
- **Evidência:** `src/components/folha/RubricasDialog.tsx:374`; `src/pages/ProvisoesPage.tsx:402`; `src/pages/ProvisoesPage.tsx:413` (trecho da primeira: `bg-success/5 text-[9px] h-5`). Contagem: 70 em 23 arquivos. Maiores: FGTSDigitalDashboard 11, ProvisoesPage 10, FolhaESocialSync 6, CalculoFolhaWizard 6, CNABDialog 5.
- **Mudança:** Trocar cada text-[9px] a text-[11px] por token:
  1. Texto com uppercase → text-overline. Manter uppercase e tirar font-bold, font-medium, font-semibold e tracking-*. Inclui os rótulos de campo de HoleritesPage 143 e 154.
  2. Selo → text-badge. Tirar altura fixa e py-0 em RubricasDialog 374, FolhaAuditoriaTable 93 e ProvisoesPage 476. FolhaAuditTimeline 66 perde o h-4 e, por estar em maiúsculas, usa text-overline.
  3. Valor em R$ (ProvisoesPage 413 e 416) → text-body text-numeric, no lugar de tabular-nums text-[10px]. Manter o alinhamento à direita.
  4. Texto de botão e aba → text-control. Se o Button é size sm, basta apagar a classe de tamanho: fica o 12 px da base. O subtítulo dentro de botão (CNABDialog 472, 490, 510; CalculoFolhaWizard 415 e 447) → text-caption.
  5. Bloco de código em ProvisoesPage 551 e todo o apoio → text-caption. O bloco mantém font-mono.
     Em toda troca, tirar também font-display do mesmo elemento: ele passa a ser a fonte de título na E046.
     Texto que não couber: min-w-0 com truncate e title.
- **Arquivos:** src/components/folha/**; src/components/obrigacoes/**; src/pages/{FolhaPage,ProvisoesPage,HoleritesPage}.tsx
- **Aceite:** rg -o 'text-\[([0-9]|1[01])(\.[0-9]+)?px\]' src/components/{folha,obrigacoes} src/pages/{FolhaPage,FolhaCompliancePage,FolhaPagamentoPage,ProvisoesPage,HoleritesPage,RubricasPage,PassivoTrabalhistaPage}.tsx -g '!**/_.test._' | wc -l → 0 (hoje 70). Em 1366x768, /folha/calcular e /provisoes não têm texto próprio abaixo de 12 px, e as colunas de valor em R$ aparecem inteiras. Em 375, a página não rola para o lado.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [ ]

## Onda 4 — Componentes base

### E073 — Dar margem no celular, altura máxima e título padrão às janelas base

- **Onda:** 4 Componentes base
- **Tipo:** Correção
- **Problema:** Em 375 px, 88 das 89 janelas medidas ocupam a tela de ponta a ponta, 151 usos das bases não têm limite de altura e o título usa 17 px, tamanho fora da escala.
- **Usuário percebe:** No celular a janela mostra bordas e cantos, rola por dentro e sempre dá para chegar ao botão Salvar.
- **Evidência:** `src/components/ui/dialog.tsx:28`; `src/components/ui/alert-dialog.tsx:24`; `src/components/ui/cascade-dialog.tsx:103`; `src/components/ui/dialog.tsx:57`; `src/components/ui/dialog.tsx:67`; `src/components/treinamentos/TreinamentosCascadeDialog.tsx:96` (trecho da primeira: `grid w-full max-w-[460px]`). Contagem: 8 molduras com w-full (5 bases e 3 janelas de admissão). 193 DialogContent e 23 AlertDialogContent usam as bases, 151 sem limite de altura. 10 títulos em 17 px, 4 descrições em 13 px, 25 DialogTitle com tamanho próprio, 44 raios próprios em 38 arquivos com DialogContent e 21 em 21 arquivos com moldura animada.
- **Mudança:** 1) Nas 5 bases (dialog:28, alert-dialog:24, TreinamentosCascadeAlertDialog:71, TreinamentosCascadeDialog:96, cascade-dialog:103): w-full → w-[calc(100%-2rem)]; acrescentar max-h-[90dvh]; shadow-lg → shadow-elevated. 2) Nas 4 bases em grid (todas menos cascade-dialog): acrescentar overflow-y-auto; gap-3 → gap-4; sm:rounded-lg → rounded-2xl; p-5 → [--espaco-janela:1rem] sm:[--espaco-janela:1.5rem] p-[var(--espaco-janela)]. Não usar p-4 sm:p-6: o sm:p-6 anularia o p-0 de cerca de 15 janelas. O X rola junto com o conteúdo quando a janela passa de 90% da altura, e isso é aceito. 3) No cascade-dialog manter overflow-hidden e rounded-2xl e somar flex flex-col. No corpo, className={contentClassName} → className={cn('min-h-0 overflow-y-auto', contentClassName)}. Não mudar o contentClassName dos usos. 4) Janelas de admissão com moldura própria: NovaAdmissaoDialog 200, KitOnboardingDialog 122 e AuditoriaAdmissoesContent 260 recebem w-[calc(100%-2rem)], rounded-2xl no lugar de sm:rounded-lg e shadow-elevated. O limite de altura fica onde há rolagem. O corpo da NovaAdmissaoDialog (211) já tem. O corpo do KitOnboardingDialog (130) recebe max-h-[90dvh] overflow-y-auto, porque a casca dele corta o que passa. A casca da AuditoriaAdmissoesContent (260) recebe max-h-[90dvh] overflow-y-auto. Nos três, gap-3 → gap-4 e p-5 → as mesmas três classes de --espaco-janela do item 2. No rodapé fixo que a E016 pôs na NovaAdmissaoDialog, -bottom-5, -mx-5, -mb-5 e px-5 → -bottom-[var(--espaco-janela)], -mx-[var(--espaco-janela)], -mb-[var(--espaco-janela)] e px-[var(--espaco-janela)]. DetalhesAdmissaoDialog 776: rounded-3xl e sm:rounded-lg → rounded-2xl. 5) Título: text-[17px] font-semibold → text-heading em dialog:57, sheet:69, alert-dialog:42 e animated-cascade-dialog:56. Descrição: text-[13px] → text-body em dialog:67, sheet:76, alert-dialog:51 e animated-cascade-dialog:63. 6) Outros text-[17px] → text-heading: PontoBancoHorasCard 195 (sai também 2xl:text-[18px]; ficam as variantes max-lg), KitOnboardingDialog 141, TrilhaAuditoriaDesligamentos 493, TreinamentoCursoCard 225 (sai também sm:text-[18px]), AnalyticsIndicadores 75, CandidatoDetalhesDialog 121. 7) Apagar text-sm, text-base, text-lg, text-xl, text-2xl, text-[18px], sm:text-[19px] e text-heading repetido nos 25 DialogTitle e no SheetTitle de DesligamentoDetailSheet 414. Em PendenciasDetailDialog 119 sair também o degradê do texto (bg-clip-text, text-transparent, bg-gradient-_, from-_, to-_) e o font-bold. Manter flex, gap, truncate e line-clamp. 8) Apagar os rounded-_ e sm:rounded-* próprios, inclusive rounded-none, em DialogContent, AlertDialogContent, CascadeDialogFrame, AnimatedCascadeDialog e TreinamentosCascadeDialog, para valer o raio 16 da base. Ajustar os comentários que citam rounded-none em NovaSolicitacaoDialog 134 e SolicitacaoDetalhesDialog 30 e 134. Em AuditoriaEventoDialog.test.tsx:165 tirar 'sm:rounded-xl' da lista.
  As bases atingem as janelas de /avaliacao: não editar os arquivos de lá, só conferir. Rodapés são da E041 e larguras são da E074.
- **Arquivos:** src/components/ui/{dialog,alert-dialog,sheet,cascade-dialog,animated-cascade-dialog}.tsx; src/components/treinamentos/{TreinamentosCascadeDialog,TreinamentosCascadeAlertDialog,TreinamentoCursoCard}.tsx; src/components/admissoes/{NovaAdmissaoDialog,KitOnboardingDialog,AuditoriaAdmissoesContent,DetalhesAdmissaoDialog}.tsx; src/components/ponto/PontoBancoHorasCard.tsx; src/components/desligamentos/{TrilhaAuditoriaDesligamentos,DesligamentoDetailSheet}.tsx; src/components/recrutamento/{AnalyticsIndicadores,CandidatoDetalhesDialog}.tsx; os arquivos listados pelos 3 últimos comandos do aceite; src/components/**tests**/AuditoriaEventoDialog.test.tsx
- **Aceite:** Devem dar 0: rg 'fixed left-(\[50%\]|1/2)._w-full max-w' src -g '_.tsx' -g '!**/avaliacao/**' -g '!**/**tests**/**' | wc -l (hoje 8); rg 'text-\[17px\]' src -g '!**/avaliacao/**' | wc -l (hoje 10); rg 'text-\[13px\]' src/components/ui/{dialog,sheet,alert-dialog,animated-cascade-dialog}.tsx | wc -l (hoje 4); rg '<DialogTitle className="[^"]_text-(sm|base|lg|xl|2xl|heading|\[)' src -g '_.tsx' -g '!**/avaliacao/**' | wc -l (hoje 25). Não devem devolver nenhuma linha: rg -U --count-matches --no-filename '<(Alert)?DialogContent[^>]_rounded-' src -g '_.tsx' -g '!**/**tests**/**' -g '!**/avaliacao/**' (hoje soma 44); rg -U --count-matches --no-filename '<(CascadeDialogFrame|AnimatedCascadeDialog|TreinamentosCascadeDialog)\b(?:=>|[^>])_?rounded-' src -g '_.tsx' -g '!**/**tests**/**' -g '!**/avaliacao/**' (hoje soma 21). Em 375x812, /cargos, Novo Cargo: a janela mede 343 px, com 16 px de margem e raio 16. Em 375x500, dá para rolar até Salvar, também em Nova Admissão e no kit de onboarding. Em 1366x768, título com 16 px, descrição com 14 px, e a janela de detalhe de /auditoria continua sem respiro interno extra. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E016, E041, E042, E044
- **Status:** [ ]

### E074 — Criar 4 larguras nomeadas de janela e migrar as larguras avulsas

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** Fora de /avaliacao, 101 janelas em 88 arquivos definem largura própria, com 17 valores diferentes, e outras 35 molduras animadas fazem o mesmo.
- **Usuário percebe:** Janelas do mesmo tipo passam a abrir sempre com a mesma largura.
- **Evidência:** `src/components/premiacoes/PagamentosDialogs.tsx:118`; `src/pages/FinanceiroBancarioPage.tsx:294`; `src/components/recrutamento/DesempenhoVagasDialog.tsx:350`; `src/components/banco-horas/AlertaSaldoNegativoCard.tsx:210` (trecho da primeira: `sm:max-w-[425px]`). Contagem: 101 DialogContent e AlertDialogContent em 88 arquivos. 30 usos de CascadeDialogFrame, AnimatedCascadeDialog e TreinamentosCascadeDialog em 27 arquivos. 5 janelas de admissão com moldura própria. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) No @theme de src/index.css: --container-modal-sm: 28.75rem (460); --container-modal-md: 35rem (560); --container-modal-lg: 45rem (720); --container-modal-xl: 60rem (960). Isso gera max-w-modal-sm, md, lg e xl. 2) Registrar modal-sm, modal-md, modal-lg e modal-xl na extensão do tailwind-merge criada em src/lib/utils.ts pela E042, no grupo max-w. 3) Criar a prop size?: 'sm' | 'md' | 'lg' | 'xl' em DialogContent, AlertDialogContent, CascadeDialogFrame, AnimatedCascadeDialog, TreinamentosCascadeDialog e TreinamentosCascadeAlertDialog. Padrão sm. No cascade-dialog, sem size, manter o literal max-w-[460px], porque NineBoxTalentosDialog.test exige essa classe. O className continua valendo por último, para não mexer em /avaliacao. 4) Trocar a classe de largura pela prop: 380 a 460, max-w-sm e max-w-md → sm (apagar a classe, sem prop); 500 a 576, max-w-lg e max-w-xl → md; 600 a 768, max-w-2xl e max-w-3xl → lg; 896 a 1000 e max-w-4xl → xl. O prefixo sm: some junto. Janela com w-[calc(100vw-1.25rem)], w-[calc(100vw_-_2rem)] ou w-[95vw] perde essa classe, porque a base já dá a margem. 5) As 5 janelas de admissão com moldura própria recebem a classe direta: DetalhesAdmissaoDialog 776 (1040) → max-w-modal-xl; KitOnboardingDialog 122, NovaAdmissaoDialog 200, AuditoriaAdmissoesContent 260 e 261 e OnboardingDetalheDialog 323 → max-w-modal-md. 6) Atualizar os testes que travam a largura antiga: PesquisasClimaJanelasCascata.test.tsx 64 e 65 (size="md" e sem max-w-md) e AuditoriaEventoDialog.test.tsx 161 (max-w-modal-lg).
- **Arquivos:** src/index.css; src/lib/utils.ts; src/components/ui/{dialog,alert-dialog,cascade-dialog,animated-cascade-dialog}.tsx; src/components/treinamentos/{TreinamentosCascadeDialog,TreinamentosCascadeAlertDialog}.tsx; os 88 arquivos do 1º comando e os 27 do 2º comando do aceite; src/components/admissoes/{DetalhesAdmissaoDialog,KitOnboardingDialog,NovaAdmissaoDialog,AuditoriaAdmissoesContent,OnboardingDetalheDialog}.tsx; src/components/**tests**/{PesquisasClimaJanelasCascata,AuditoriaEventoDialog}.test.tsx
- **Aceite:** rg -U --count-matches --no-filename '<(Alert)?DialogContent[^>]_max-w-' src -g '_.tsx' -g '!**/**tests**/**' -g '!**/avaliacao/**' → nenhuma linha (hoje soma 101 em 88 arquivos). rg -U --count-matches --no-filename '<(CascadeDialogFrame|AnimatedCascadeDialog|TreinamentosCascadeDialog)\b(?:=>|[^>])_?max-w-' src -g '_.tsx' -g '!**/avaliacao/**' -g '!**/**tests**/**' → nenhuma linha (hoje soma 30 em 27). rg 'fixed left-\[50%\].*max-w-(\[|lg)' src/components/admissoes -g '!**/**tests**/**' | wc -l → 0 (hoje 5). Em 1366x768, medir: /financeiro-bancario nova conta 560 px, /premiacoes pagamento 460 px, /recrutamento desempenho de vagas 960 px. Em 375, todas ficam com 343 px. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** G · **Risco:** M
- **Depende de:** E042, E073
- **Status:** [ ]

### E075 — Trazer a altura dos botões para 32, 36 ou 40 px

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** Fora das exceções de toque, 216 botões em 105 arquivos usam alturas soltas de 20 a 48 px, e outros 28 usam 44 px também no computador.
- **Usuário percebe:** Os botões ficam alinhados e do mesmo tamanho, e os ícones das tabelas ficam mais fáceis de acertar.
- **Evidência:** `src/components/RouteErrorBoundary.tsx:125`; `src/components/turnos/DialogoGerenciarTurnos.tsx:230`; `src/components/admissao/AdmissaoChecklist.tsx:89`; `src/pages/PremiacoesPage.tsx:472`; `src/components/medidas-disciplinares/MedidasTable.tsx:225`; `src/components/ui/button.tsx:31` (trecho da primeira: `className="flex-1 h-11 rounded-xl`). Contagem: 216 botões em 105 arquivos (h-7 153, h-6 34, h-5 2, h-12 3 e 24 com valor em px, de 20 a 46). São 231 em 112 arquivos com as exceções. 28 com h-11 sem recuo no computador em 16 arquivos. Maiores: MedidasTable 12, FeriasActions 8.
- **Mudança:** 1) Em src/components/ui/button.tsx criar o tamanho 'icon-sm': 'h-8 w-8'. 2) Botão só de ícone com h-5, h-6, h-7 ou 20 a 34 px → size="icon-sm", sem h-* e w-* no className. O ícone interno não muda. 3) Botão com texto e h-6, h-7 ou 26 a 34 px → size="sm" (32 px), sem h-*. 4) h-11 → h-11 sm:h-9 (44 px só no toque). Vale também para Nova Campanha em PremiacoesPage 490, para FinanceiroBancarioPage 428 e para os botões CSV e PDF de PremiacoesPage 472 e 479. 5) 38 px e 46 px → h-11 sm:h-10. Os de 46 px são VagasPainel 262 e CandidatosPainel 297 e 431: somar self-center e não mexer na caixa de filtro com rótulo interno ao lado. 6) CNABDialog 466, 478 e 498 têm duas linhas de texto: h-12 → h-auto min-h-10 py-1.5, para não cortar o subtítulo. 7) Campos na mesma linha do botão acompanham com h-11 sm:h-9: PremiacoesPage 430 (só a altura do trilho de abas) e 450; HoleritesPage 150 e 161. 8) Constantes fora do JSX: horasExtrasComum.ts 108 → h-8, e 181, 211 e 214 → h-9; AprovacoesPendentes 199, 333 e 349 e CabecalhoSolicitacoes 76 → h-8; AcoesDaLinha 74 → h-8 w-8; CabecalhoBancoHoras 111 e FiltrosCabecalhoBancoHoras 73 e 122 → h-9; ponto/acoesCardsPonto.ts 63 → h-8; recrutamento/analyticsVisual.ts 217 → h-8. Ajustar o comentário das linhas 20 a 23 de acoesCardsPonto.ts. 9) Atualizar os testes que travam a altura antiga: AprovacoesPendentes.test 180, horasExtrasComum.test 334 e 436, HistoricoSolicitacoes.test 282 (h-8 e w-8), BancoHorasCabecalho.test 178 e 254, PontoAcoesCards.test 203 a 205 e 231.
  Ficam como estão, por serem de toque ou protegidos: PontoKioskPage, ContratacaoPage, TokenInput, LoginPage, PontoClockRegister, MobileQuickActions e app-pagination (usado em /avaliacao). OrganogramaToolbar também fica: busca, botões e indicadores da linha já têm todos 44 px e OrganogramaToolbar.test:65 trava h-11. Blocos altos com ícone (CalculoFolhaWizard 400 e 417, SystemHealthTab 183) também ficam. data-table-toolbar e os filtros de treinamentos são da E082. Raio e estilo dos trilhos de aba são da E080.
- **Arquivos:** src/components/ui/button.tsx; os 105 arquivos do 1º comando e os 16 do 2º comando do aceite; src/pages/HoleritesPage.tsx; src/components/horas-extras/{horasExtrasComum.ts,AprovacoesPendentes.tsx,CabecalhoSolicitacoes.tsx,AcoesDaLinha.tsx}; src/components/banco-horas/{CabecalhoBancoHoras,FiltrosCabecalhoBancoHoras}.tsx; src/components/ponto/acoesCardsPonto.ts; src/components/recrutamento/analyticsVisual.ts; src/components/horas-extras/**tests**/{AprovacoesPendentes.test.tsx,horasExtrasComum.test.ts,HistoricoSolicitacoes.test.tsx}; src/components/**tests**/{BancoHorasCabecalho,PontoAcoesCards}.test.tsx
- **Aceite:** Definir X=(-g '_.tsx' -g '!**/avaliacao/**' -g '!**/**tests**/**' -g '!**/PontoKioskPage.tsx' -g '!**/ContratacaoPage.tsx' -g '!**/TokenInput.tsx' -g '!**/LoginPage.tsx' -g '!**/PontoClockRegister.tsx' -g '!**/MobileQuickActions.tsx' -g '!**/app-pagination.tsx' -g '!**/data-table-toolbar.tsx' -g '!\**/treinamentos/*Filtros.tsx'). rg -U --count-matches --no-filename '<Button\b(?:=>|[^>])*?["'"'"' ]h-(5|6|7|12|14|\[)' src "${X[@]}" → nenhuma linha (hoje soma 216). rg -UP --count-matches --no-filename '<Button\b(?:=>|[^>])_?["'"'"' ]h-11(?! sm:h-)' src "${X[@]}" → nenhuma linha (hoje soma 28). Em 1366x768, os ícones da coluna Ações de /horas-extras medem 32x32 (hoje 29x29) e, em /premiacoes, as abas, o período, CSV, PDF e Nova Campanha medem 36 px na mesma linha. Em 375, os botões que eram de 44 px continuam com 44 px. npm run verificar:layout, npm run verificar:tipografia e os 5 testes citados passam.
- **Impacto:** A · **Esforço:** G · **Risco:** M
- **Depende de:** E042, E044
- **Status:** [x]

### E076 — Remover o gradiente limão dos 45 botões que já são primários

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** Fora de /avaliacao, 45 botões em 27 arquivos pintam um gradiente limão por cima da cor primária que o botão padrão já tem.
- **Usuário percebe:** O botão principal passa a ter a mesma cor lisa em todas as telas.
- **Evidência:** `src/pages/ESocialPage.tsx:271`; `src/pages/LGPDPage.tsx:259`; `src/pages/BackupPage.tsx:94`; `src/components/settings/InlineTabs.tsx:352`; `src/pages/FeriasPage.tsx:473` (trecho da primeira: `bg-gradient-to-r from-primary to-primary-glow`). Contagem: 45 botões em 27 arquivos: ESocialPage 5, WorkflowsPage 3, ObrigacoesFiscaisPage 3, FeriasPage 3, InlineTabs 3, 2 em cada um de EmpresaFormPage, RubricasPage, LGPDPage, NovaAdmissaoDialog, CamposCustomizadosTab e MFASetup, e 1 em cada um dos outros 16. Mais 3 em /avaliacao, que ficam fora.
- **Mudança:** Em cada um dos 45 botões apagar do className: bg-gradient-to-r, from-primary*, to-primary*, hover:opacity-90, hover:from-* e hover:to-_, shadow-lg, shadow-md, shadow-primary/_, border-none, text-primary-foreground e text-white.
  O Button fica com a variante default (bg-primary liso, hover do próprio componente). Manter gap, largura, altura, raio, onClick e disabled. Se o className ficar vazio, apagar a prop.
  Em FeriasPage 179, 269 e 473 o text-white sai junto, para o texto ficar escuro sobre o limão.
  Se o botão usa variant="premium" ou "gradient-*", trocar para default só quando ele estiver na lista do comando de aceite.
  Não mexer em gradiente de ícone, cabeçalho ou cartão. Botões de cor de módulo são da E077.
- **Arquivos:** src/pages/{ESocialPage,ProvisoesPage,RelatoriosPage,PerfilPage,FeriadosPage,WorkflowsPage,ObrigacoesFiscaisPage,EmpresaFormPage,RubricasPage,ContabilidadePage,LGPDPage,GeradorDocumentosPage,FeriasPage,BackupPage}.tsx e os componentes FeriasRelatorioDialog, WorkflowDesigner, RelatoriosAgendadosTab, GerarDctfWebDialog, esocial/tabs, GuidedTour, NovaAdmissaoDialog, CalculoFolhaWizard, CNABDialog, CamposCustomizadosTab, ComissaoConfigTab, InlineTabs e MFASetup (lista exata pelo comando do aceite)
- **Aceite:** rg -U --count-matches --no-filename '<Button\b(?:[^>]|=>)_?from-primary[^ ]_ to-primary' src -g '*.tsx' -g '!**/avaliacao/**' -g '!**/**tests**/**' → nenhuma linha (hoje soma 45 em 27 arquivos). Em 1366x768, nos temas claro e escuro, o botão principal de /esocial, /ferias, /lgpd e /backup tem cor lisa igual ao de /cargos, com texto escuro. Nenhum botão muda de tamanho ou de lugar.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E077 — Voltar ao limão os botões de ação pintados com cor de módulo

- **Onda:** 4 Componentes base
- **Tipo:** Correção
- **Problema:** São 24 botões em 18 arquivos pintados de vermelho, laranja, azul ou verde só por causa do módulo, com contraste de até 2,27:1 no botão de desligamento no tema escuro.
- **Usuário percebe:** A ação principal é sempre limão, e o vermelho aparece só quando a ação apaga, bloqueia ou desliga.
- **Evidência:** `src/pages/AfastamentosPage.tsx:140`; `src/pages/BeneficiosPage.tsx:96`; `src/pages/DocumentosPage.tsx:286`; `src/pages/DesligamentosPage.tsx:149`; `src/components/desligamentos/NovoDesligamentoDialog.tsx:288`; `src/pages/FinanceiroBancarioPage.tsx:399` (trecho da primeira: `bg-gradient-to-r from-red-600 to-orange-600`). Contagem: 24 botões em 18 arquivos, nenhum em /avaliacao, mais 1 vermelho liso em PassivoTrabalhistaPage 260. Contraste medido: 2,27:1 em Desligamentos no escuro e 3,4:1 em Benefícios.
- **Mudança:** Apagar do className o gradiente, o bg-info, bg-success ou bg-destructive, os hover:* de cor e de opacidade, a sombra colorida, o border-none e o text-white. Manter tamanho, gap, onClick e disabled. Depois definir a variante:
  1. Variante default (limão): ESocialPage 730 (Reenviar), CalculadoraRescisaoPage 809, ImportacaoPage 245, AfastamentosPage 140, DesligamentosPage 149 (só abre o formulário), BeneficiosPage 96, DocumentosPage 286 e 663, FinanceiroBancarioPage 372 e 399, SSTPage 171 e 245, MedidaContestacaoDialog 276 (Aceitar), IPBlockingTab 142 (abre a janela), PortalDocumentosTab 280 e 451, SignatureCanvas 128, PagamentoBancarioWizard 86 e 209, FolhaESocialSync 178, PassivoTrabalhistaPage 260 (gera relatório).
  2. variant="destructive": NovoDesligamentoDialog 288 (confirma o desligamento) e IPBlockingTab 201 (bloqueia o endereço).
  3. PagamentosDialogs 168: variant={textos.destrutivo ? 'destructive' : 'default'}, sem a cor condicional no className.
  4. ContratacaoPage 669 (assinar): a E007 mexe nesse botão. Se ainda houver bg-success ou text-success-foreground nele, apagar e deixar a variante default. O marcador de etapa concluída da linha 308 não é botão de ação e não muda.
  5. BeneficiosPage 82: tirar a prop gradient="from-xp to-store" do cabeçalho.
     Exceção: PontoClockRegister fica, porque ali a cor indica o tipo de batida.
- **Arquivos:** src/pages/{ESocialPage,CalculadoraRescisaoPage,ImportacaoPage,AfastamentosPage,DesligamentosPage,BeneficiosPage,DocumentosPage,FinanceiroBancarioPage,SSTPage,PassivoTrabalhistaPage,ContratacaoPage}.tsx; src/components/medidas-disciplinares/MedidaContestacaoDialog.tsx; src/components/settings/IPBlockingTab.tsx; src/components/premiacoes/PagamentosDialogs.tsx; src/components/portal/PortalDocumentosTab.tsx; src/components/ui/signature/SignatureCanvas.tsx; src/components/folha/{PagamentoBancarioWizard,FolhaESocialSync}.tsx; src/components/desligamentos/NovoDesligamentoDialog.tsx
- **Aceite:** rg -U --count-matches --no-filename '<Button\b(?:[^>]|=>)_?(from-(destructive|warning|info|success|xp|red-600)|\bbg-(info|success) )' src -g '_.tsx' -g '!**/avaliacao/**' -g '!**/**tests**/**' → nenhuma linha (hoje soma 24 em 18 arquivos). rg 'bg-destructive hover' src/pages/PassivoTrabalhistaPage.tsx | wc -l → 0 (hoje 1). Em 1366x768, nos temas claro e escuro, o botão principal de /afastamentos, /beneficios, /documentos, /desligamentos e /sst é limão liso com texto escuro. Na janela de novo desligamento, o botão de confirmar é vermelho liso.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E007
- **Status:** [ ]

### E078 — Fixar o padding dos cards em 24px no computador e 16px no celular

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** 91 cabeçalhos, corpos ou rodapés de Card em 55 arquivos trocam o padding padrão por 12, 20 ou só 16px no topo.
- **Usuário percebe:** Os quadros das telas têm folgas internas diferentes. Alguns parecem apertados e outros soltos, na mesma tela.
- **Evidência:** `src/components/ui/card.tsx:66`; `src/index.css:131`; `src/pages/DespesasPage.tsx:205`; `src/components/epis/EpiCatalogoTable.tsx:39`; `src/components/dashboard/DepartmentsCard.tsx:35` (trecho da primeira: `className={cn('p-6 pt-0', className)}`). Contagem: 91 usos em 55 arquivos: 76 em CardContent (38 p-3, 10 p-5, 28 pt-4) e 15 em CardHeader. Um dos 91 é comentário (IndicadorPesquisa.tsx:6). Sem testes e sem /avaliacao. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) src/index.css:131: `--space-card: 1.25rem` → `1rem`, e `--space-card: 1.5rem` dentro do mesmo `@media (min-width: 768px)` criado na E056. 2) src/components/ui/card.tsx: CardHeader `p-6` → `p-[var(--space-card)]`. CardContent e CardFooter `p-6 pt-0` → `p-[var(--space-card)] pt-0`. Não usar `p-4 sm:p-6` na base: o `sm:p-6` venceria os `p-0` e `p-4` dos consumidores e quebraria os cards com `p-0`. 3) Consumidores, nesta ordem:
  a) card denso do dashboard (MapaEstruturaCard, DepartmentsCard, ResumoOperacionalCard, TipoVinculoCard, SystemStatusCard, HeadcountOverviewCard, ProximasAtividadesCard, MetricCard) e de turnos (ColunaLateralTurnos): `p-3` ou `p-5` → `p-4`, mantendo o `pt-*` e o `pb-*` ao lado;
  b) `pt-4 px-0` em volta de tabela (EPIs, Exames, Medidas) → `p-0`;
  c) CardContent de Card sem CardHeader com `p-3`, `p-5` ou `pt-4` → `p-4`, apagando `pb-3 px-4` ao lado. Não deixar sem classe, porque a base tem `pt-0`;
  d) CardContent de Card com CardHeader → apagar `p-3`, `p-5` ou `pt-4`, junto com `px-5 pb-5` ao lado;
  e) `pt-4` em CardHeader → apagar e manter o `pb-*`;
  f) AnalyticsPainel.tsx:71 `px-4 pb-2.5 pt-4` → `p-4 pb-2`;
  g) PontoUltimasBatidasCard.tsx:147 `p-3 pb-0` → `p-4 pb-0`, e o `-mx-3` da tabela logo abaixo → `-mx-4`.
  Atualizar o comentário de IndicadorPesquisa.tsx:6, para o comando de aceite chegar a zero. 4) `p-8` fica: são capas e estados vazios. Não editar arquivos de /avaliacao.
- **Arquivos:** src/index.css, src/components/ui/card.tsx e os 55 arquivos listados pelo comando de aceite
- **Aceite:** `rg -nP '<Card(Content|Header|Footer)\b[^>]*[" ](p-3|p-5|pt-4)(?=[" ])' src -g '*.tsx' -g '!**/avaliacao/**' -g '!**/AvaliacaoPage.tsx' -g '!**/__tests__/**' -g '!*.test.tsx' | wc -l` dá 0 (hoje 91). Em 1366x768 o card padrão mede 24px de padding e um card com `p-0` continua em 0. Em 375 o card padrão mede 16px. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** M · **Risco:** A
- **Depende de:** E056
- **Status:** [ ]

### E079 — Fixar o título de card em text-heading (16px, peso 600)

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** 252 títulos de card trocam o tamanho padrão e o mesmo papel aparece de 10 a 20px.
- **Usuário percebe:** O título de um quadro é grande numa tela e pequeno na outra. Fica difícil saber o que é mais importante.
- **Evidência:** `src/components/ui/card.tsx:49`; `src/components/settings/ConfiguracoesGeraisTab.tsx:143`; `src/components/colaborador-detalhes/ASOTab.tsx:71`; `src/components/admissao/AdmissaoChecklist.tsx:32`; `src/components/descontos/FinancialSummaryCards.tsx:26` (trecho da primeira: `text-base font-medium leading-snug tracking-tight`). Contagem: 252 usos fora do padrão: 109 text-sm, 80 text-base, 31 text-lg, 17 text-h3, 6 text-xl, 6 text-xs, 2 text-[10px] e 1 text-[13px]. Há ainda 9 com text-2xl ou text-3xl. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) src/components/ui/card.tsx:49: `text-base font-medium leading-snug tracking-tight` → `text-heading`. 2) Em cada `<CardTitle>` apagar a classe de tamanho (`text-xs`, `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-h3`, `text-[Npx]`) e o peso (`font-medium`, `font-semibold`, `font-bold`). Manter cor, ícone, flex e gap. 3) Exceção fechada, com 19 casos em que o CardTitle é só o rótulo de um número logo abaixo. Trocar `<CardTitle>` por `<p>` com `text-label text-muted-foreground`, mantendo flex, gap e ícone: ui/stat-card.tsx:21; folha/MetricasFolhaDashboard.tsx:160; AdminCatPage.tsx:243; AdminSstDashboardPage.tsx:122; AdminRegimentoInternoPage.tsx 360, 370 e 380; AdminAsoWorkflowPage.tsx 176, 184, 195 e 206; AdminClinicasPartnersPage.tsx 208, 216, 224 e 232; AdminAgendamentoExamesPage.tsx 252, 260, 268 e 276. Tirar o import de CardTitle onde sobrar. 4) src/components/descontos/FinancialSummaryCards.tsx linhas 26, 48 e 68: o CardTitle guarda o número → `<p className="text-data">`. 5) Não mexer: ContratosGeradosPage (feito na E060), LoginPage:314 e TokenInput:48 (capas) e arquivos de /avaliacao. Nenhum teste fixa a classe do título.
- **Arquivos:** src/components/ui/card.tsx, src/components/ui/stat-card.tsx, src/components/descontos/FinancialSummaryCards.tsx e os arquivos listados pelo comando de aceite
- **Aceite:** `rg -n '<CardTitle[^>]*text-(xs|sm|base|lg|xl|h3|\[\d)' src -g '*.tsx' -g '!**/avaliacao/**' -g '!**/AvaliacaoPage.tsx' -g '!**/__tests__/**' -g '!*.test.tsx' | wc -l` dá 0 (hoje 252). Em 1366x768, os títulos de card de /configuracoes, /admissoes, /colaboradores/:id e /backup medem 16px com peso 600. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E060
- **Status:** [ ]

### E080 — Corrigir raio e altura na base das abas e apagar as sobrescritas

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** 38 barras de abas trocam raio, altura ou fundo da base, com alturas de 32 a 48px.
- **Usuário percebe:** As abas mudam de altura e de formato de uma tela para outra, como se fossem de sistemas diferentes.
- **Evidência:** `src/components/ui/tabs.tsx:14`; `src/components/ui/tabs.tsx:29`; `src/components/ferias/FeriasAuditTimeline.tsx:104`; `src/pages/FaltasPage.tsx:259`; `src/components/integracoes/ConfigPanels.tsx:136` (trecho da primeira: `inline-flex h-10 items-center justify-center rounded-md bg-muted p-1`). Contagem: 38 TabsList com raio, altura ou fundo próprio. 82 TabsTrigger em 25 arquivos com raio próprio (sem contar rounded-none).
- **Mudança:** 1) src/components/ui/tabs.tsx:14: `rounded-md` → `rounded-lg`, mantendo `h-10` e `bg-muted p-1`. Linha 29: `rounded-xs` → `rounded-sm`. Preservar a rolagem criada na E002. 2) Nas barras de preenchimento, apagar `rounded-*`, `h-*` e `bg-*` do `TabsList`, mantendo grid, largura e margem. Em ESocialPage:318 apagar também `flex-wrap`: com 40px de altura, a segunda linha ficaria escondida. A barra passa a rolar pela base. 3) Nos `TabsTrigger`, apagar `rounded-sm|md|lg|xl|full`. `rounded-none` fica. Apagar também o `h-6` dos 4 gatilhos de FaltasPage (260 a 269) e o `py-2` dos 6 de SegurancaPage (187 a 207), que não combinam com a barra de 40px. 4) Exceções que não mudam, por serem abas sublinhadas ou já tratadas: ColaboradorDetalhesPage linhas 499, 555, 632, 682 e 716; ConfigPanels linhas 136 e 359; TreinamentosTabsList:51; ConfiguracoesPage:74 (E039). 5) Nenhum teste precisa mudar. Conferir a olho o indicador deslizante de OnboardingPage:766. Não editar arquivos de /avaliacao.
- **Arquivos:** src/components/ui/tabs.tsx e os arquivos listados pelos dois comandos de aceite
- **Aceite:** `rg -nU '<TabsList\b[^>]*(rounded-|[" ]h-\d|bg-)' src -g '*.tsx' -g '!*.test.tsx' -g '!**/avaliacao/**' -g '!**/AvaliacaoPage.tsx' | rg -c '<TabsList'` dá 9, só as exceções citadas (hoje 38). `rg -nU '<TabsTrigger\b(?:[^>]|=>)*?[" ]rounded-(sm|md|lg|xl|full|2xl|xs)' src -g '*.tsx' -g '!*.test.tsx' -g '!**/avaliacao/**' -g '!**/AvaliacaoPage.tsx' | wc -l` dá 0 (hoje 115). Em 1366x768, as abas de /ferias, /faltas e /admissoes medem 40px, com raio de 12px na barra e 8px na aba. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E002, E039
- **Status:** [ ]

### E081 — Tabela base com linha de 48px e cabeçalho de 40px, fixo nas listas

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** 46 cabeçalhos de tabela em 9 arquivos têm altura própria e a base usa 48px de cabeçalho com 16px de folga na célula, o que deixa menos de 8 linhas visíveis em 1366x768.
- **Usuário percebe:** Cabem poucas linhas na tela. Ao rolar, o nome das colunas some e a pessoa esquece o que cada número significa.
- **Evidência:** `src/components/ui/table.tsx:1`; `src/components/layout/EntityPageContainer.tsx:141`; `src/pages/CargosPage.tsx:201`; `src/components/turnos/DialogoGerenciarTurnos.tsx:139`; `src/components/ponto/PontoGeoRegistros.tsx:154`; `src/pages/JornadasPage.tsx:290` (trecho da primeira: `<div className="relative w-full overflow-auto">`). Contagem: 46 TableHead com altura própria em 9 arquivos e 7 com padding vertical próprio em 5. 166 TableCell com padding vertical próprio em 67 arquivos.
- **Mudança:** 1) src/components/ui/table.tsx: TableHead `h-12 px-4` → `h-10 px-4`. TableCell `p-4` → `h-12 px-4 py-1`. Em célula, a altura vale como mínimo, e um botão de 36px cabe em 48. O arquivo está em uma linha só: formatar com prettier, porque o CI confere os arquivos tocados. 2) Apagar a altura própria dos 46 TableHead: HoleritesPage 5, DocumentosDigitaisCard 5, DocumentosPessoaisCard 6, FinanceiroResumoCards 6, GestaoDesligamentos 1, DialogoGerenciarTurnos 6, PontoGeoRegistros 9, PontoUltimasBatidasCard 6, Periodicos 2. 3) Apagar o padding vertical dos 7 TableHead: EntityPageContainer:141, ColaboradorTable:158, ColaboradorDocuments:225, InlineTabs 513, 674 e 775 e ConfiguracoesGeraisTab:274. Apagar o `py-4` das células CargosPage:201, ColaboradorDocuments:248, InlineTabs 523, 685 e 786 e ConfiguracoesGeraisTab:283. As outras células com padding menor ficam. 4) Cabeçalho fixo opcional: criar em Table a prop `cabecalhoFixo` (padrão false). Ligada, o wrapper ganha `md:max-h-[75vh]` e os th ganham `sticky top-0 z-sticky bg-card`. Só `sticky` não funciona, pois o wrapper tem `overflow-auto` sem altura. Ligar em EntityPageContainer e nas tabelas de Jornadas, Escalas, Faltas, Feriados e Controle de Acesso. 5) Alinhamento: em Jornadas (Carga, Intervalo), Escalas (Dias Trab., Dias Folga) e Faltas (Dias), usar `text-right tabular-nums` no cabeçalho e na célula. Em Jornadas, Escalas, Faltas e Feriados, cabeçalho `Ações` com `text-right` e botões com `justify-end`. Escrever `Ações` nos cabeçalhos vazios de EscalasPage:271 e FeriadosPage:189. 6) Em FaltasPage, o período, o nome e o motivo são da E024: não mexer. Não editar arquivos de /avaliacao nem ligar o cabeçalho fixo neles. TodosCiclosTable e CompetenciasTab recebem a altura mínima de 48px pela base: só conferir.
- **Arquivos:** src/components/ui/table.tsx, src/components/layout/EntityPageContainer.tsx, src/pages/CargosPage.tsx, src/pages/JornadasPage.tsx, src/pages/EscalasPage.tsx, src/pages/FaltasPage.tsx, src/pages/FeriadosPage.tsx, src/pages/ControleAcessoPage.tsx, src/components/colaboradores/ColaboradorTable.tsx, src/components/colaborador-detalhes/ColaboradorDocuments.tsx, src/components/settings/InlineTabs.tsx, src/components/settings/ConfiguracoesGeraisTab.tsx e os 9 arquivos com altura própria
- **Aceite:** `rg -nU '<TableHead\b[^>]*[" ]h-' src -g '*.tsx' -g '!**/avaliacao/**' | wc -l` dá 0 (hoje 46). `rg -nU '<TableHead\b[^>]*[" `]py-' src -g '*.tsx' -g '!**/avaliacao/**' | rg -c ' py-'` não acha nada (hoje 7). Em 1366x768, em /centros-custo, /departamentos, /vales, /seguros-vida, /controle-acesso e /feriados: cabeçalho de 40px, linha de 48 ou 49px e pelo menos 8 linhas visíveis quando houver dados. Ao rolar a tabela nas telas com cabeçalho fixo, ele continua visível. Em 375 a tabela rola só dentro dela. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E024, E049
- **Status:** [ ]

### E082 — Baixar as barras de busca e filtro de tabela de 44 para 36px

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** Os 8 controles da barra de busca e filtros medem 44px no computador, contra os 36px do padrão, e outros 13 repetem isso nos filtros de Treinamentos.
- **Usuário percebe:** A busca e os filtros ficam maiores que os outros botões da página e tiram espaço da lista.
- **Evidência:** `src/components/ui/data-table-toolbar.tsx:54`; `src/components/ui/data-table-toolbar.tsx:82`; `src/components/ui/data-table-toolbar.tsx:176`; `src/components/treinamentos/TreinamentosFiltros.tsx:65` (trecho da primeira: `pl-10 h-11 rounded-xl bg-card/50`). Contagem: 8 linhas com h-11 e 11 com rounded-xl em data-table-toolbar, usado em 7 páginas e 2 contêineres. Mais 13 linhas com h-11 em 6 arquivos de filtros de Treinamentos.
- **Mudança:** 1) data-table-toolbar.tsx: `h-11` → `h-11 sm:h-9` nas linhas 54, 82, 103, 113, 126, 153, 165 e 176. `w-11` → `w-11 sm:w-9` nas linhas 113 e 153. `rounded-xl` → `rounded-lg` nas 11 linhas, inclusive nos três `SelectContent` (85, 131 e 196). 2) Em src/components/treinamentos, a mesma troca de altura e de raio em 13 linhas: TreinamentosFiltros 65 e 107; CertificadosFiltros 67 e 120; TrilhasFiltros 56, 112 e 163; InscricoesFiltros 65 e 118; TurmasFiltros 70 e 123; TreinamentosCatalogoFiltros 70 e 108. A E075 deixou esses filtros para esta etapa.
  O celular continua com 44px para o toque. Não mudar ordem, textos nem comportamento. Nenhum teste fixa essas classes.
- **Arquivos:** src/components/ui/data-table-toolbar.tsx; em src/components/treinamentos: TreinamentosFiltros.tsx, CertificadosFiltros.tsx, TrilhasFiltros.tsx, InscricoesFiltros.tsx, TurmasFiltros.tsx, TreinamentosCatalogoFiltros.tsx
- **Aceite:** `rg -nP 'h-11(?! sm:h-9)' src/components/ui/data-table-toolbar.tsx src/components/treinamentos/*Filtros.tsx | wc -l` dá 0 (hoje 21). `rg -n 'rounded-xl' src/components/ui/data-table-toolbar.tsx src/components/treinamentos/*Filtros.tsx | wc -l` dá 0 (hoje 24). Em 1366x768, busca, filtros e botões de /auditoria, /cargos e /treinamentos medem 36px e começam na mesma altura. Em 375 a busca mede 44px. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E083 — Reduzir 13 opacidades de borda a uma só: border-border

- **Onda:** 4 Componentes base
- **Tipo:** Padronização
- **Problema:** A borda aparece com 13 opacidades diferentes em 1.537 usos, de 5% a 85%.
- **Usuário percebe:** Em algumas telas o contorno dos quadros e campos quase some. Em outras aparece bem.
- **Evidência:** `src/components/ui/card.tsx:9`; `src/components/ui/card.tsx:13`; `src/pages/FaltasPage.tsx:211`; `src/pages/DocumentosPage.tsx:306` (trecho da primeira: `hover:shadow-float border-border/30`). Contagem: 1.537 usos em 425 arquivos. Os maiores: /30 566, /40 406, /50 206, /60 155, /20 102. Entre eles, 96 em campos de formulário em 43 arquivos. Mais 24 usos de divide-border/NN.
- **Mudança:** 1) Começar por src/components/ui/card.tsx: linhas 9 e 13 `border-border/30` → `border-border`; linha 11 `border-border/20` → `border-border`. 2) Em `Input`, `Textarea` e `SelectTrigger`: apagar `border-border/NN` (96 casos em 43 arquivos), para valer o `border-input` da E050. 3) Em `<Card>`: apagar `border border-border/NN`, pois o Card já traz a borda. 4) No resto: `border-border/NN` → `border-border` e `divide-border/NN` → `divide-border`, inclusive com prefixo (`hover:`, `dark:`, `disabled:`). Em src/index.css:565 (.glass), mesma troca. A linha 569 sai junto com o `.glass-dark` na E044. 5) Fazer por script, um módulo por commit, e olhar cada módulo no tema escuro. 6) Ajustar os 10 testes que fixam a classe: RecrutamentoTablist, CalendarioMensal, analyticsExportarAnimacao, AuditoriaAdmissoesContent, PerformanceAuditTimeline, AprovacoesPendentes, AuditoriaEventoDialog, TreinamentosTabsList, PontoCentralAjustesTabelaSelecao e GestaoCandidatos.
  Não editar arquivos de /avaliacao.
- **Arquivos:** src/components/ui/card.tsx, src/index.css, os arquivos listados pelo comando de aceite e os 10 testes citados
- **Aceite:** `rg -o '(border|divide)-border/[0-9]+' src -g '*.tsx' -g '*.ts' -g '!*.test.*' -g '!**/__tests__/**' -g '!**/avaliacao/**' -g '!AvaliacaoPage.tsx' | wc -l` dá 0 (hoje 1561). `rg -c 'border-border/' src/index.css` não acha nada (hoje 2). Em 1366x768, nos temas claro e escuro, os cards de /faltas e os campos de /documentos têm contorno visível e contínuo. npm run verificar:layout e npm run verificar:tipografia passam.
- **Impacto:** M · **Esforço:** G · **Risco:** M
- **Depende de:** E044, E050
- **Status:** [x]

## Onda 5 — Telas das tarefas frequentes

### E084 — Ajustar proporção e densidade do dashboard inicial

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Os 4 indicadores do topo ocupam uma grade de 5 colunas e deixam 20% da largura vazia em 1366px.
- **Usuário percebe:** Sobra um buraco à direita dos números do topo. A nota de saúde aparece duas vezes e o cabeçalho ocupa espaço demais.
- **Evidência:** `src/pages/DashboardPage.tsx:531`; `src/pages/DashboardPage.tsx:527`; `src/components/dashboard/DashboardHeader.tsx:19`; `src/components/dashboard/DashboardHeader.tsx:59`; `src/components/dashboard/QuickActionsGrid.tsx:87`; `src/components/dashboard/SaudeResumoCard.tsx:23` (trecho da primeira: `grid shrink-0 gap-3 grid-cols-1 sm:grid-cols-5`). Contagem: 4 indicadores em 5 colunas, 8 ações em 6 colunas, 2 medidores da mesma nota, 3 textos com text-display e 4 minigráficos só com zeros.
- **Mudança:** DashboardPage.tsx: linha 531 `gap-3 grid-cols-1 sm:grid-cols-5` → `gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`. Linhas 514 e 527: apagar `max-w-[1400px] mx-auto`. Linhas 312, 544, 558, 569 e 578: apagar `emptySparkline` e a prop `sparkline`, que é opcional. Linha 363: `text-display font-display font-bold` → `text-h3`.
  DashboardHeader.tsx: na linha 19 a E044 já troca o tamanho; aqui saem `font-display font-bold tracking-tight` e o emoji, ficando `text-h1`. Botão Sincronizar: `h-10` → `h-9`. Botão Configurações: `variant="premium"` com `shadow-glow` e `h-10` → `variant="outline"` com `h-9`. Caixa da linha 59 → texto simples `Competência MM/AAAA` em `text-caption text-muted-foreground`, ao lado do subtítulo, sem borda, fundo ou sombra, mantendo o `aria-label`. Tirar o import de Calendar.
  QuickActionsGrid.tsx:87: `lg:grid-cols-6 gap-2` → `lg:grid-cols-4 gap-3`.
  SaudeResumoCard.tsx:23: apagar o medidor repetido e as 6 props dele, no componente e em DashboardPage. Apagar o ramo `bare` de WorkforceHealthScore, que fica sem uso.
  AnalyticsSection.tsx:628: `text-display font-display font-bold` → `text-data`, mantendo `text-destructive`.
  ProximasAtividadesCard.tsx: linha 87, apagar `transition-shadow hover:shadow-glow`. Linha 134, apagar o texto `Ver todas`, que não tem link.
  Não trocar cards de lugar.
  Testes: DashboardEntrada.test.ts:171, trocar a grade esperada; DashboardWidgets.test.tsx, tirar as asserções do medidor `saude-rh` no SaudeResumoCard; PontoAcoesCabecalho.test.tsx, tirar a asserção que exige `shadow-glow` em Configurações, mantendo as do Gerar AEJ; analyticsExportarAnimacao.test.tsx:140, tirar `h-10` da lista.
- **Arquivos:** src/pages/DashboardPage.tsx; em src/components/dashboard: DashboardHeader.tsx, QuickActionsGrid.tsx, SaudeResumoCard.tsx, WorkforceHealthScore.tsx, AnalyticsSection.tsx, ProximasAtividadesCard.tsx; em src/components/**tests**: DashboardEntrada.test.ts, DashboardWidgets.test.tsx, PontoAcoesCabecalho.test.tsx; src/components/recrutamento/**tests**/analyticsExportarAnimacao.test.tsx
- **Aceite:** `rg -n 'sm:grid-cols-5|max-w-\[1400px\]|emptySparkline' src/pages/DashboardPage.tsx | wc -l` dá 0 (hoje 8). `rg -n 'text-display' src/components/dashboard src/pages/DashboardPage.tsx | wc -l` dá 0 (hoje 3). `rg -n 'hover:shadow-glow|Ver todas' src/components/dashboard/ProximasAtividadesCard.tsx | wc -l` dá 0 (hoje 2). Em 1366x768: 4 indicadores na largura toda, 8 ações em 2 linhas de 4, competência sem caixa e nota de saúde uma única vez. Em 1920 o conteúdo usa a mesma largura das outras telas. Em 375 os indicadores ficam em 1 coluna.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E010, E042, E044
- **Status:** [ ]

### E085 — Mostrar mais pessoas por tela e ações sempre visíveis em Colaboradores

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em 1366x768 aparecem 4 de 13 colaboradores inteiros e os botões de ação ficam com 40% de opacidade.
- **Usuário percebe:** É preciso rolar muito para achar alguém. Os botões da linha parecem desligados até passar o mouse.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:237`; `src/components/colaboradores/ColaboradorTable.tsx:144`; `src/components/colaboradores/ColaboradorTable.tsx:78`; `src/components/colaboradores/ColaboradorFilters.tsx:35`; `src/components/colaboradores/ColaboradorFilters.tsx:62`; `src/components/colaboradores/ColaboradorKpiCards.tsx:55` (trecho da primeira: `opacity-40 group-hover:opacity-100`). Contagem: 1 grupo de ações apagado, 1 moldura dupla na tabela, 2 colunas de texto centralizadas, 3 seletores com largura fixa e 1 indicador sozinho na última linha do celular.
- **Mudança:** ColaboradorTable.tsx:
  1. Linha 237: apagar `opacity-40 group-hover:opacity-100 transition-opacity`. Ícones em `text-muted-foreground`, com a cor atual só no hover.
  2. Linha 144: deixar só `relative`, pois o contêiner da página já tem borda, fundo e sombra.
  3. Identificação e Posição à esquerda: nas linhas 78 e 79 tirar `text-center`; nas células das linhas 200 e 208 tirar `text-center` e, dentro delas, `items-center` → `items-start`. Vínculo, Status e Ações ficam centralizados.
     ColaboradorFilters.tsx: linha 35 `mb-6` → `mb-4` e `p-4` → `p-3`. Seletores: linha 48 `w-[140px]` → `w-full md:w-[140px]`; linhas 62 e 76 `w-[180px]` → `w-full md:w-[180px]`.
     ColaboradorKpiCards.tsx: o 5º card (`i === 4`) recebe `col-span-2 md:col-span-1`, para fechar a linha no celular.
     A altura dos botões do topo é da E075, a altura da linha é da E081 e o corte de nome, cargo e CPF é da E014. As ações desta tela ficam resolvidas aqui e a E132 não precisa voltar nela.
- **Arquivos:** em src/components/colaboradores: ColaboradorTable.tsx, ColaboradorFilters.tsx, ColaboradorKpiCards.tsx
- **Aceite:** `rg -c 'opacity-40 group-hover' src/components/colaboradores/ColaboradorTable.tsx` não acha nada (hoje 1). `rg -nP '"w-\[1[48]0px\]' src/components/colaboradores/ColaboradorFilters.tsx | wc -l` dá 0 (hoje 3). Em 1366x768: a primeira pessoa começa até y=425, a linha mede até 57px, aparecem pelo menos 6 pessoas e os botões são legíveis sem passar o mouse. Em 375 os seletores ocupam a largura toda e nenhum indicador fica sozinho.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E014, E075, E081
- **Status:** [ ]

### E086 — Ajustar resumo, títulos e números da ficha do colaborador

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** O resumo do topo mostra 4 campos sem a matrícula, tem um selo verde fixo sem significado e 3 títulos de card em 18px.
- **Usuário percebe:** Falta a matrícula no resumo. Há um escudo verde que não quer dizer nada e valores longos vazam do quadro.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:302`; `src/pages/ColaboradorDetalhesPage.tsx:298`; `src/pages/ColaboradorDetalhesPage.tsx:376`; `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:209`; `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx:349`; `src/components/colaborador-detalhes/BeneficiosTab.tsx:172` (trecho da primeira: `flex-1 grid grid-cols-2 md:grid-cols-4 gap-6`). Contagem: 3 títulos em text-lg, 2 linhas de ShieldCheck, 3 valores sem corte em TrabalhoHierarquiaTab, 3 colunas de dinheiro centralizadas e 2 à esquerda.
- **Mudança:** ColaboradorDetalhesPage.tsx:
  1. Linha 285: `gap-8` → `gap-6`.
  2. Apagar o bloco das linhas 297 a 299 (escudo verde fixo) e o import `ShieldCheck` (linha 20).
  3. Linha 302: `md:grid-cols-4` → `md:grid-cols-5`, com `Matrícula` como primeiro campo (`colaborador.matricula` ou `—`), no mesmo molde dos outros. Rótulo `Documento` → `CPF`.
  4. Selo de status (linha 305) → `<ColaboradorStatus status={colaborador.status} />`, de `@/components/ui/status-badge`.
  5. Linhas 376, 420 e 445: `font-display font-bold text-lg` → `text-heading`.
  6. Na grade da linha 373, envolver Pendências e Próximos Eventos em `<div className="space-y-6">` na terceira coluna. O buraco só aparece quando há pendência.
     TrabalhoHierarquiaTab.tsx: linhas 209, 233 e 319 `text-sm whitespace-nowrap` → `min-w-0 truncate text-sm`. Nas linhas 209 e 233, `title={typeof valor === 'string' ? valor : undefined}`. Na 319, `title={nome}`. A linha 317, da mensagem de falha, não muda.
     FinanceiroResumoCards.tsx: Bruto, Descontos e Líquido `text-center` → `text-right tabular-nums` nas células (349, 350 e 353) e nos cabeçalhos (446 a 448).
     BeneficiosTab.tsx: `text-right tabular-nums` em Valor e Desconto (149, 150, 172 e 175).
     A data no formato brasileiro fica para a E141. As abas principais são da E013.
- **Arquivos:** src/pages/ColaboradorDetalhesPage.tsx; em src/components/colaborador-detalhes: TrabalhoHierarquiaTab.tsx, FinanceiroResumoCards.tsx, BeneficiosTab.tsx
- **Aceite:** `rg -n 'font-bold text-lg|ShieldCheck' src/pages/ColaboradorDetalhesPage.tsx | wc -l` dá 0 (hoje 5). `rg -n 'text-sm whitespace-nowrap' src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx | wc -l` dá 0 (hoje 3). Em 1366x768: 5 campos numa linha, com matrícula e CPF, sem escudo verde. Com pendência, Próximos Eventos fica 24px abaixo de Pendências, na mesma coluna. Na aba Carreira nenhum valor sai do quadro. Em Financeiro e Benefícios os valores alinham à direita. Em 375 os campos ficam em 2 colunas.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E013, E042, E044, E081
- **Status:** [x]

### E087 — Deixar as ações da folha visíveis e a linha com até 49px

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Os botões de cada folha têm opacidade zero até passar o mouse e a linha mede 69px.
- **Usuário percebe:** Não dá para ver que existem ações na linha. No celular, o botão Exportar nem aparece.
- **Evidência:** `src/pages/FolhaPage.tsx:229`; `src/pages/FolhaPage.tsx:93`; `src/pages/FolhaPage.tsx:290`; `src/pages/FolhaPage.tsx:206` (trecho da primeira: `opacity-0 group-hover:opacity-100`). Contagem: 1 grupo de ações invisível, 1 botão escondido no celular, 1 cabeçalho sem nome e 3 valores centralizados no card do celular.
- **Mudança:** Em src/pages/FolhaPage.tsx:
  1. Linha 229: `flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity` → `flex items-center justify-end gap-1`. Os 2 botões de ícone desse grupo passam de `size="icon"` para `size="icon-sm"` (32px, criado na E075).
  2. Linha 206: `<TableHead className="w-[120px]" />` → `<TableHead className="font-display font-semibold w-[120px] text-right">Ações</TableHead>`.
  3. Linha 93: `hidden sm:flex gap-1.5` → `flex gap-1.5`.
  4. Linha 290: `text-center` → `text-right`, com `tabular-nums` nos três valores.
     Os textos de 10 e 11px são da E072. A altura base da linha é da E081. As ações desta tela ficam resolvidas aqui e a E132 não precisa voltar nela.
- **Arquivos:** src/pages/FolhaPage.tsx
- **Aceite:** `rg -n 'opacity-0 group-hover|hidden sm:flex' src/pages/FolhaPage.tsx | wc -l` dá 0 (hoje 2). Em 1366x768, em /folha, os ícones aparecem sem passar o mouse, a coluna se chama Ações e a linha mede até 49px (hoje 69). Em 375 o botão Exportar aparece e os valores do card alinham à direita, sem rolagem lateral.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E072, E075, E081
- **Status:** [x] sem a mudança 3 (botão da linha 93 no celular), que ficou de fora

### E088 — Organizar as ações e a trilha do cálculo da folha

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em 1366px, 12 botões e 1 seletor espremem o título em 2 linhas, 3 botões disputam destaque e a hora da trilha sai cortada.
- **Usuário percebe:** O título fica apertado, há três botões chamativos ao mesmo tempo e não dá para ler a hora de cada evento.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:245`; `src/pages/FolhaPagamentoPage.tsx:335`; `src/components/folha/FolhaAuditTimeline.tsx:78`; `src/components/folha/FolhaESocialSync.tsx:178`; `src/components/folha/PagamentoBancarioWizard.tsx:86` (trecho da primeira: `flex items-center gap-2 flex-wrap`). Contagem: 12 botões e 1 seletor em 3 linhas, 3 botões preenchidos, 0px entre 2 cards da coluna esquerda e a trilha com hora cortada.
- **Mudança:** FolhaPagamentoPage.tsx:
  1. Tirar a barra da linha 245 da prop `actions` e colocá-la como primeiro filho do PageLayout, logo abaixo do título, em largura total, com `flex flex-wrap items-center gap-2 [&>button]:h-9`. Mesmos itens, mesma ordem, nada em menu. Isso também evita que o `lg:shrink-0` da E003 empurre a barra para fora da tela. Não mudar o componente PageLayout.
  2. Linha 335: `lg:col-span-2` → `lg:col-span-2 space-y-6`.
  3. Botão preenchido único: Assistente de Cálculo.
     PagamentoBancarioWizard.tsx:86, `Pagar Salários`: a E077 já tirou o gradiente. Aqui entra `variant="outline"`, sem `shadow-lg`.
     FolhaESocialSync.tsx:177, `Conciliar`: a E077 já tirou o azul. Aqui entra `variant="outline"`.
     FolhaAuditTimeline.tsx:
  4. ScrollArea: `h-[300px]` → `h-[300px] [&>[data-radix-scroll-area-viewport]>div]:!block`. O Radix põe `display: table` nesse div, e por isso a mensagem longa estica a linha e corta a hora.
  5. Linha 64: `flex-1 space-y-1` → `min-w-0 flex-1 space-y-1`.
  6. Hora: acrescentar `shrink-0 whitespace-nowrap`.
  7. Linha 78: tirar `max-w-[300px]`, manter `truncate` e pôr `title={log.mensagem}`.
  8. Linha 67: trocar `{log.tipo_evento}` por um mapa de rótulos com os 4 tipos de `AuditoriaEvento` (useFolhaAuditoria.ts:8): CALCULO → Cálculo, CONFERENCIA → Conferência, ESOCIAL → eSocial, AJUSTE → Ajuste. Outro código aparece como veio.
     Teste: FolhaAuditTimeline.test.tsx:57 passa a esperar `Cálculo`.
     Não mover cards entre colunas. O pipeline é da E011 e os indicadores são da E012.
- **Arquivos:** src/pages/FolhaPagamentoPage.tsx; em src/components/folha: FolhaAuditTimeline.tsx, FolhaESocialSync.tsx, PagamentoBancarioWizard.tsx; src/components/**tests**/FolhaAuditTimeline.test.tsx
- **Aceite:** `rg -n 'max-w-\[300px\]|className="lg:col-span-2"|bg-info hover|from-success to-primary hover' src/components/folha/FolhaAuditTimeline.tsx src/pages/FolhaPagamentoPage.tsx src/components/folha/FolhaESocialSync.tsx src/components/folha/PagamentoBancarioWizard.tsx | wc -l` dá 0 (hoje 4). Em 1366x768, em /folha/calcular: título em 1 linha, ações em até 2 linhas, 1 só botão preenchido, 24px entre os cards da esquerda e a trilha com dia e hora inteiros. Em 375 os botões quebram linha, sem rolagem lateral.
- **Impacto:** M · **Esforço:** M · **Risco:** M
- **Depende de:** E003, E011, E042, E072, E077
- **Status:** [x]

### E089 — Dar largura total à tabela de Holerites e pôr os filtros em uma linha

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Um quadro com só 2 filtros ocupa 1 de 4 colunas e deixa a tabela com cerca de 790px dos 1062px disponíveis em 1366px.
- **Usuário percebe:** A lista fica espremida ao lado de um quadro quase vazio, que só tem dois campos.
- **Evidência:** `src/pages/HoleritesPage.tsx:133`; `src/pages/HoleritesPage.tsx:135`; `src/pages/HoleritesPage.tsx:150`; `src/pages/HoleritesPage.tsx:168` (trecho da primeira: `grid grid-cols-1 lg:grid-cols-4 gap-6`). Contagem: 2 filtros em 1 coluna de 4. 5 linhas com grade lateral ou campo de 44px.
- **Mudança:** Em src/pages/HoleritesPage.tsx:
  1. Linha 133: `grid grid-cols-1 lg:grid-cols-4 gap-6` → `space-y-6`.
  2. Apagar o Card de filtros (135), o título `Filtros` e os imports que sobrarem (Filter, Calendar, Search, CardHeader e CardTitle).
  3. No lugar, acima dos indicadores, usar `<div className="flex flex-wrap items-end gap-4">` com os mesmos 2 filtros: Competência em `w-full sm:w-44` e Colaborador em `w-full sm:w-72`.
  4. Campos (150 e 161): a E075 já deixou `h-11 sm:h-9`. Aqui sai o `rounded-xl`, para valer o raio da base.
  5. Rótulos → `<Label htmlFor>` com `useId` e `text-label`, sem maiúsculas.
  6. Apagar o contêiner `lg:col-span-3 space-y-6` (168), deixando os filhos no `space-y-6` de fora.
  7. Linha 248: apagar o `py-4` da célula, pois a altura vem da E081.
     O padding dos indicadores é da E078. Os rótulos desta tela ficam resolvidos aqui e a E135 não precisa tratá-los.
- **Arquivos:** src/pages/HoleritesPage.tsx
- **Aceite:** `rg -n 'lg:grid-cols-4|lg:col-span-[13]|"rounded-xl h-11' src/pages/HoleritesPage.tsx | wc -l` dá 0 (hoje 5). Em 1366x768, em /holerites: o quadro da tabela mede cerca de 1062px e os 2 filtros ficam em uma linha, com campos de 36px. Clicar no rótulo leva ao campo. Em 375 os filtros empilham em largura total, com 44px de altura.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** E006, E072, E075, E078, E081
- **Status:** [x]

### E090 — Compactar os 3 cartões e destacar uma só ação na Gestão Bancária

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Os 3 cartões de operação medem 182px e cada botão usa uma cor, o que empurra o histórico para y=617 em 768px.
- **Usuário percebe:** Os três botões coloridos competem entre si. O de gerar fica apagado sem dizer o motivo e o histórico quase não aparece.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:399`; `src/pages/FinanceiroBancarioPage.tsx:428`; `src/pages/FinanceiroBancarioPage.tsx:463`; `src/pages/FinanceiroBancarioPage.tsx:515` (trecho da primeira: `from-info to-primary text-primary-foreground font-body h-11`). Contagem: 3 cartões de 182px, 2 botões com gradiente (1 na tela e 1 dentro da janela), 2 botões com cor própria, 2 colunas de número à esquerda e 1 seletor sem rótulo.
- **Mudança:** Em src/pages/FinanceiroBancarioPage.tsx:
  1. Linhas 372 e 399 já ficam no primário padrão pela E077: só conferir. A 372 está dentro da janela Configurar Banco.
  2. Linhas 428 e 463: apagar as classes de `success` e `warning`, deixando `variant="outline"` neutro.
  3. Altura dos 3 botões: `h-11 sm:h-9`, já aplicada pela E075: só conferir.
  4. Nos 3 cartões, CardHeader com `p-4` e CardContent com `p-4 pt-0`. Título e descrição ficam na mesma coluna, ao lado do ícone.
  5. Colunas `Seq.` e `Pagamentos`: `text-right tabular-nums` no cabeçalho e na célula.
  6. No seletor do topo, sem mudar de lugar, incluir `<Label htmlFor>` visível com o texto `Competência`, com `useId`.
  7. Sem folha escolhida, mostrar `Escolha a competência para gerar` em `text-caption text-muted-foreground mt-1`, abaixo dos botões Gerar Arquivo e Gerar CSV PIX. O texto some quando houver folha.
     O ajuste do celular é da E027.
- **Arquivos:** src/pages/FinanceiroBancarioPage.tsx
- **Aceite:** `rg -n 'from-info to-primary text|text-success font-body|text-warning font-body' src/pages/FinanceiroBancarioPage.tsx | wc -l` dá 0 (hoje 4). Em 1366x768, em /financeiro-bancario, sem competência escolhida: cartões de até 150px (hoje 182), aviso visível, 1 só botão preenchido na tela, primeira linha do histórico até y=580 (hoje 617) e números alinhados à direita. Em 375 os cartões empilham e os botões medem 44px.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** E027, E075, E077, E078, E081
- **Status:** [x]

### E091 — Trazer o registro de ponto para o topo e equilibrar os cartões

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** O aviso de certificação ocupa 70px, as abas só começam em y=256 em 1366x768 e o relógio usa 48px, o dobro do padrão.
- **Usuário percebe:** Quem abre a tela para bater o ponto vê primeiro um aviso grande. No celular, precisa rolar até achar o botão de entrada.
- **Evidência:** `src/pages/PontoPage.tsx:546`; `src/components/ponto/PontoClockRegister.tsx:322`; `src/components/ponto/PontoStreakCard.tsx:98`; `src/components/ponto/PontoStreakCard.tsx:93`; `src/components/ponto/PontoUltimasBatidasCard.tsx:200`; `src/components/ponto/PontoWeekSummary.tsx:26` (trecho da primeira: `mb-6 bg-primary/5 border border-primary/20 rounded-2xl p-4`). Contagem: 2 números em 48px, 1 animação sem fim, 1 linha de tabela de 30px, 1 aviso de 70px e 3 cartões com 428, 428 e 250px de altura.
- **Mudança:** PontoPage.tsx:
  1. Linha 546: manter o aviso no lugar, em uma linha `flex items-center gap-2 text-caption text-muted-foreground`, com ícone de 16px, sem fundo, borda, padding nem `mb-6`. A primeira frase perde maiúsculas e negrito. Segunda frase e selos só a partir de `md`.
  2. Linha 616: `space-y-6` → `data-[state=active]:flex flex-col gap-6`, apagando os `mt-6` das linhas 672 e 678.
  3. Linha 619: envolver `PontoIndicadoresKpi` em `<div className="order-last lg:order-none">`, para o relógio vir antes no celular. Os indicadores não recebem foco, então a ordem do teclado não muda.
     PontoClockRegister.tsx:322: `text-5xl font-display font-bold` → `text-data`, `mb-8` → `mb-4`, e apagar `bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent`, que deixaria o número sem a cor do token. As animações das linhas 374 (confirmação) e 449 (leitura do rosto) ficam, porque só aparecem durante a ação.
     PontoStreakCard.tsx: linha 98 `text-5xl font-display font-bold` → `text-data`, mantendo `text-warning`. Linhas 91 a 93: `motion.div` → `div`, sem a animação sem fim, com a chama parada.
     PontoWeekSummary.tsx: `className="flex-1"` no `motion.div` da linha 25 e `h-full` no Card da 26.
     PontoUltimasBatidasCard.tsx:200: apagar `h-[1.9rem]`, para valer a linha de 48px da E081.
     Não mudar a ordem nem a cor dos botões de batida. Textos abaixo de 12px são da E065 e as abas da equipe são da E022.
- **Arquivos:** src/pages/PontoPage.tsx; em src/components/ponto: PontoClockRegister.tsx, PontoStreakCard.tsx, PontoWeekSummary.tsx, PontoUltimasBatidasCard.tsx
- **Aceite:** `rg -n 'text-5xl|repeat: Infinity|h-\[1.9rem\]' src/components/ponto/PontoClockRegister.tsx src/components/ponto/PontoStreakCard.tsx src/components/ponto/PontoUltimasBatidasCard.tsx | wc -l` dá 2, só as animações das linhas 374 e 449 do relógio (hoje 6). `rg -c 'mb-6 bg-primary/5' src/pages/PontoPage.tsx` não acha nada (hoje 1). Em 1366x768, em /ponto: abas até y=210 (hoje 256), as três colunas terminam na mesma linha e as linhas da tabela de batidas medem de 44 a 49px. Em 375x812, o relógio e os 4 botões aparecem com até 100px de rolagem e os indicadores vêm depois.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044, E065, E081
- **Status:** [ ]

### E092 — Fazer as abas Registros e Ajustes do Ponto abrirem o conteúdo que o nome promete

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Correção
- **Problema:** Em /ponto, 2 das 8 abas da Gestão da Equipe estão trocadas (Registros abre as solicitações de ajuste e Ajustes abre os registros) e os 3 itens do cartão de pendências levam todos à mesma aba Visão Geral.
- **Usuário percebe:** Ao clicar em Registros aparecem os registros de ponto. Ao clicar numa pendência, a tela abre direto na lista daquela pendência.
- **Evidência:** `src/pages/PontoPage.tsx:768`; `src/pages/PontoPage.tsx:769`; `src/pages/PontoPage.tsx:773`; `src/pages/PontoPage.tsx:661`; `src/components/ponto/PontoPendenciasCard.tsx:100` (trecho da primeira: `<TabsContent value="registros" className="space-y-4">`). Contagem: 2 abas com conteúdo trocado; 3 linhas e 1 botão com destino genérico
- **Mudança:** 1) PontoPage.tsx L768-774: trocar só o conteúdo e o espaçamento dos dois TabsContent. value="registros" passa a ter className="space-y-6" com <GestaoRegistrosPonto />. value="ajustes" passa a ter className="space-y-4" com <PontoAdjustmentRequests />. Os rótulos, ícones, values e a ordem das abas (L740-745) não mudam. 2) PontoPendenciasCard.tsx L36: de `onRevisar?: () => void` para `onRevisar?: (destino: 'ajustes' | 'registros') => void`. Acrescentar o campo `destino` em cada item: 'Solicitações de ajuste' → 'ajustes'; 'Marcações incompletas' e 'Sem batida hoje' → 'registros'. Linha (L100): `onClick={() => onRevisar?.(destino)}`. Botão 'Revisar pendências' (L127): 'ajustes' se ajustesPendentes > 0, senão 'registros'. 3) PontoPage.tsx: criar ao lado de irParaGestao (L97) o handler `irParaPendencia(destino)`, que chama setAbaAtiva(destino) e setAbaPrincipal('gestao'). Usar só em L661. Os demais cartões seguem com irParaGestao. 4) PontoDashboardCards.test.tsx L166-182: manter a contagem de 1 chamada e conferir o destino recebido.
- **Arquivos:** src/pages/PontoPage.tsx; src/components/ponto/PontoPendenciasCard.tsx; src/components/**tests**/PontoDashboardCards.test.tsx
- **Aceite:** `rg -nU 'value="registros"[^>]*>\s*<GestaoRegistrosPonto' src/pages/PontoPage.tsx` encontra a aba (hoje nada). `rg -n 'onRevisar=\{irParaGestao\}' src/pages/PontoPage.tsx` = 0 (hoje 1). Em 1366x768: a aba Registros mostra a gestão de registros e a aba Ajustes mostra as solicitações; clicar em 'Solicitações de ajuste' abre Ajustes e em 'Sem batida hoje' abre Registros.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [x]

### E093 — Compactar o extrato e deixar um só botão limão no Banco de Horas

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /banco-horas a 1366x768 as linhas do extrato esticam até 70px, só 4 de 8 lançamentos aparecem, a busca tem 108px e corta o texto, o menu da linha tem 22px e há 2 botões limão no cabeçalho.
- **Usuário percebe:** A lista de lançamentos fica mais curta, o texto da busca aparece inteiro, o menu da linha fica fácil de clicar e o botão principal é um só: Lançar horas.
- **Evidência:** `src/components/banco-horas/ExtratoBancoHoras.tsx:568`; `src/components/banco-horas/ExtratoBancoHoras.tsx:347`; `src/components/banco-horas/ExtratoBancoHoras.tsx:577`; `src/components/banco-horas/ExtratoBancoHoras.tsx:711`; `src/components/banco-horas/CabecalhoBancoHoras.tsx:112`; `src/components/banco-horas/LancamentoBancoHorasDialog.tsx:70` (trecho da primeira: `<Table className="h-full w-full table-fixed">`). Contagem: 8 linhas de 70px, 4 visíveis; 1 busca de 108px; 1 menu de 22px por linha; 2 botões limão
- **Mudança:** ExtratoBancoHoras.tsx: L568 `h-full w-full table-fixed` → `w-full table-fixed`; L611 acrescentar `h-12` na linha (48px); L577 coluna Ações `w-[34px]` → `w-[48px]`; L711 botão `h-[22px] w-[22px] rounded-[6px]` → `h-8 w-8 rounded-lg`; L347 busca `min-w-[104px]` → `min-w-[180px]` (o grupo busca + ordem desce para a linha de baixo quando não couber). Atualizar no comentário a largura de Ações (48) e as 4 somas (cada uma sobe 14px).
  CabecalhoBancoHoras.tsx L110-117 (CLASSES_EXPORTAR): Exportar vira botão neutro `h-9 rounded-lg px-4 text-control border border-border bg-transparent text-foreground hover:bg-muted focus-visible:ring-ring`. Saem bg-primary, primary-glow, shadow-glow e o anel primary-foreground. Ajustar o comentário acima.
  FiltrosCabecalhoBancoHoras.tsx L73: altura, raio e texto do gatilho → `h-9 rounded-lg text-control`.
  LancamentoBancoHorasDialog.tsx L70: `size="sm"` e a classe atual → variant padrão, `h-9 rounded-lg text-control`. É o único primário.
  BancoHorasCabecalho.test.tsx: trocar as expectativas de lime do Exportar (L134-157) e as de `rounded-[10px]` e `text-[12px]` pelas novas. A de altura (`h-[34px]`) já terá sido trocada na E075; conferir que ficou h-9.
  As alturas finais desta tela são estas, mesmo que a E075 já tenha passado por esses botões. Não mexer em BancoHorasPage.tsx (o items-stretch é decisão registrada: a sobra fica entre a última linha e a paginação) nem em textos menores que 12px, que são da E069.
- **Arquivos:** src/components/banco-horas/ExtratoBancoHoras.tsx; CabecalhoBancoHoras.tsx; FiltrosCabecalhoBancoHoras.tsx; LancamentoBancoHorasDialog.tsx (mesma pasta); src/components/**tests**/BancoHorasCabecalho.test.tsx
- **Aceite:** `rg -n 'h-full w-full table-fixed|min-w-\[104px\]|h-\[22px\] w-\[22px\] rounded|w-\[34px\]" />' src/components/banco-horas/ExtratoBancoHoras.tsx` = 0 (hoje 4). `rg -n 'border-primary bg-primary' src/components/banco-horas/CabecalhoBancoHoras.tsx` = 0 (hoje 1). Em 1366x768: linhas de 48px (as 8 somam 384px, hoje 560px), texto da busca inteiro e só 'Lançar horas' em limão. O teste BancoHorasCabecalho passa.
- **Impacto:** M · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E069, E075
- **Status:** [x]

### E094 — Encurtar o vazio de aprovações e alinhar a tabela de Horas Extras

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /horas-extras a 1366x768, sem pendências o aviso 'Nenhuma aprovação pendente' ocupa 314px; com pendências a tabela só começa em y=665 e mostra 2 de 10 solicitações, com as horas à esquerda e o botão principal de 31px.
- **Usuário percebe:** O histórico de solicitações sobe na tela, as horas ficam alinhadas para comparar e, no celular, o gestor vê os pedidos a aprovar antes dos números.
- **Evidência:** `src/components/horas-extras/AprovacoesPendentes.tsx:465`; `src/components/horas-extras/HistoricoSolicitacoes.tsx:440`; `src/components/horas-extras/HistoricoSolicitacoes.tsx:165`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:76`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:58`; `src/pages/HorasExtrasPage.tsx:151` (trecho da primeira: `<EmptyState`). Contagem: 1 vazio de 314px; 2 de 10 linhas visíveis; 1 coluna de horas à esquerda; 1 botão de 31px
- **Mudança:** CabecalhoSolicitacoes.tsx: botão L76 → `h-9 shrink-0 gap-2 rounded-lg px-4 text-control`, ícone h-4 w-4 (altura final desta tela, mesmo que a E075 já tenha passado); ícone do módulo L58 `h-[34px] w-[34px] rounded-[11px]` → `h-10 w-10 rounded-lg`; descrição `text-[11px]` → `text-body`. O h1 já é tratado na E057.
  AprovacoesPendentes.tsx L459-470: manter o MotionCard e trocar o EmptyState por uma linha `flex items-center gap-3 px-4 py-6`, com ClipboardCheck h-5 w-5 text-muted-foreground, 'Nenhuma aprovação pendente' em text-body font-medium e a frase atual em text-caption text-muted-foreground. Remover o import de EmptyState (uso único). Os botões dos cartões não mudam aqui.
  HistoricoSolicitacoes.tsx: CLASSE_CABECALHO L162 → `h-10 px-3 text-overline text-muted-foreground` (sem fixar na rolagem); CLASSE_CELULA L165 → `px-3 py-1`; linha com h-12; motivo `max-w-[260px]` → `max-w-[200px]` (o texto inteiro já está no title), para a tabela caber em 1062px; coluna Horas com `text-right` no título (L440) e na célula (L493-498). Corrigir o comentário L164.
  HorasExtrasPage.tsx: envolver <HorasExtrasKpis> em `<div className="order-last sm:order-none">`. Muda só a ordem visual no celular; a partir de 640px nada muda.
  PadroesVisuaisSolicitacoes.test.tsx L117-118: h-[34px]/w-[34px] → h-10/w-10.
  Textos menores que 12px são da E069.
- **Arquivos:** src/components/horas-extras/CabecalhoSolicitacoes.tsx; AprovacoesPendentes.tsx; HistoricoSolicitacoes.tsx (mesma pasta); src/pages/HorasExtrasPage.tsx; src/components/horas-extras/**tests**/PadroesVisuaisSolicitacoes.test.tsx
- **Aceite:** `rg -n '<EmptyState' src/components/horas-extras/AprovacoesPendentes.tsx` = 0 (hoje 1). `rg -n 'h-\[34px\] w-\[34px\]' src/components/horas-extras/CabecalhoSolicitacoes.tsx` = 0 (hoje 1). `rg -n 'order-last' src/pages/HorasExtrasPage.tsx` = 1 (hoje 0). Em 1366x768 sem pendências: ao menos 4 linhas de 48px visíveis, Horas à direita e sem rolagem lateral. Em 375x812 com pendências: o primeiro cartão com Aprovar e Rejeitar aparece sem rolar. Testes de src/components/horas-extras passam.
- **Impacto:** M · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E057, E069, E075
- **Status:** [x]

### E095 — Compactar a lista de Férias e manter alertas e botões dentro dos cartões

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /ferias as linhas têm de 85 a 87px, o alerta de pagamento passa 42px da tela em 375, o botão do insight sai do cartão em 1366 e o botão da aba Períodos tem py-6 px-8.
- **Usuário percebe:** A lista mostra mais pedidos por tela, nenhum botão fica cortado no celular e 'Em dobra' só fica vermelho quando existe caso.
- **Evidência:** `src/components/ferias/FeriasAlertasPagamentoCard.tsx:74`; `src/components/ferias/FeriasInsights.tsx:150`; `src/components/ferias/FeriasAlertasCriticosCard.tsx:78`; `src/components/ferias/GerenciamentoPeriodos.tsx:201`; `src/components/ferias/FeriasTable.tsx:65`; `src/components/ferias/FeriasDashboard.tsx:66` (trecho da primeira: `py-3 flex items-center justify-between gap-3`). Contagem: 1 tabela com linhas de 85 a 87px; 1 lista de alertas com 42px de estouro em 375; 3 cartões fixos em 3 colunas; 1 botão gigante; 1 grade em hex
- **Mudança:** FeriasTable.tsx: células `px-3 py-1` e títulos `px-3`. Título e célula Dias `text-center` → `text-right tabular-nums` e número simples em text-body font-semibold, sem a pílula h-7 (L108). Nome (L96): `block max-w-[160px] truncate text-body font-medium` com title do nome completo. Status (L113): continua em coluna, `flex flex-col gap-1` → `flex flex-col items-start`; StatusBadge com `size="sm"`; selo de pagamento com `whitespace-nowrap py-0`. Os dois selos somam 40px e cabem na linha de 48px. Não pôr os selos lado a lado: a tabela passaria de 1062px. Nome com cargo e período seguem em 2 linhas.
  FeriasAlertasCriticosCard.tsx: L78 → `grid grid-cols-1 sm:grid-cols-3 gap-3`; L79 vermelho só se resumo.emDobra > 0, senão `border-border bg-card` e ícone e rótulo text-muted-foreground. A área rolável de L102 fica como está, porque a consulta traz até 500 linhas.
  FeriasAlertasPagamentoCard.tsx: L74 → `py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`; L76 → `flex flex-wrap items-center gap-2`; ícone `h-4 w-4 shrink-0`; Badge `whitespace-nowrap`; botão `shrink-0`.
  FeriasInsights.tsx: L150 acrescentar `flex-wrap gap-2`; texto dos botões L157 e L173 `text-[10px]` → `text-caption`. A altura de 32px deles vem da E075.
  GerenciamentoPeriodos.tsx L201: `py-6 px-8` → `h-9 px-4 text-control`, sem shadow-lg shadow-primary/20.
  FeriasDashboard.tsx L66: a E055 já troca `#e2e8f0` por `hsl(var(--border))` e cuida das cores das séries: só conferir.
  O text-white e o degradê do botão da FeriasPage L473 saem na E076.
- **Arquivos:** src/components/ferias/FeriasTable.tsx; FeriasAlertasCriticosCard.tsx; FeriasAlertasPagamentoCard.tsx; FeriasInsights.tsx; GerenciamentoPeriodos.tsx; FeriasDashboard.tsx (mesma pasta)
- **Aceite:** `rg -n 'grid grid-cols-3' src/components/ferias/FeriasAlertasCriticosCard.tsx` = 0 (hoje 1). `rg -n 'py-6 px-8' src/components/ferias/GerenciamentoPeriodos.tsx` = 0 (hoje 1). `rg -n '#e2e8f0' src/components/ferias/FeriasDashboard.tsx` = 0 (hoje 1). Em 1366x768: linhas da aba Solicitações com até 48px, tabela sem rolagem lateral e botões do insight dentro do cartão. Em 375: 'Confirmar pagamento' inteiro e cada selo em 1 linha. Testes FeriasTable e FeriasInsights passam.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E020, E042, E044, E055, E075, E076, E081
- **Status:** [ ]

### E096 — Subir a lista de Afastamentos e trocar as cores soltas por cores do sistema

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /afastamentos a 1366x768 a lista só começa em y=530, o cartão de perícias vazio ocupa 482px, o selo do CID sai sempre laranja e 10 linhas da página usam cor em hex ou cor crua.
- **Usuário percebe:** A lista aparece mais cedo, o cartão vazio encolhe, o laranja deixa de chamar atenção onde não há alerta e, no celular, nenhum texto aparece por trás do botão do formulário.
- **Evidência:** `src/components/afastamentos/AfastamentoStats.tsx:35`; `src/components/afastamentos/AfastamentoStats.tsx:45`; `src/pages/AfastamentosPage.tsx:384`; `src/pages/AfastamentosPage.tsx:176`; `src/components/afastamentos/AfastamentoTable.tsx:99`; `src/components/afastamentos/AfastamentoForm.tsx:439` (trecho da primeira: `<div className="space-y-6 mb-8">`). Contagem: 1 lista em y=530; 1 vazio de 482px; 5 selos com cor crua; 10 linhas da página com cor fixa
- **Mudança:** AfastamentoStats.tsx: L35 `space-y-6 mb-8` → `space-y-4`. L45 → `flex items-center gap-3 p-4 text-left`; caixa do ícone `p-3 mb-3` → `p-2`, ícone h-5 w-5; valor → `text-data tabular-nums text-foreground` (a cor fica só no ícone); rótulo → `text-caption text-muted-foreground`, sem caixa-alta. Valor e rótulo ficam em um `<div className="min-w-0">` ao lado do ícone. L61: p-6 → p-4.
  AfastamentosPage.tsx: L176 tirar as classes orange e o focus:ring-1, deixando a borda padrão do Input. L384: `h-[400px]` → `max-h-[400px] overflow-y-auto pr-4`, em div no lugar da ScrollArea (o import continua, há outro uso em L228). Itens do filtro de situação: L199 `text-green-600` → `text-success`; L205 `text-orange-600` → `text-warning`; L211 `text-gray-600` → `text-muted-foreground`; L217 `text-blue-600` → `text-info`. L431: `hsl(var(--border))`. L436: o fill `#888` já saiu na E063 (`tick={EIXO_GRAFICO}`): só conferir. L446: `hsl(var(--muted))`. L450: fill `hsl(var(--chart-1))`, com fillOpacity 1 no mês atual e 0.4 nos demais. L465: `text-orange-600` → `text-foreground`.
  AfastamentoTable.tsx: L32-36 mapa por token com os status reais: ativo `bg-info/10 text-info`; aguardando_inss e prorrogado `bg-warning/10 text-warning`; encerrado `bg-muted text-muted-foreground`; cancelado `bg-destructive/10 text-destructive`. Manter as chaves aprovado e finalizado (success e muted), pendente (warning) e rejeitado (destructive). L98-103: CID sempre `bg-muted text-muted-foreground border-border`, sem a condição. L126-128: dias em 1 linha, título e célula `text-right tabular-nums`, texto '{n} dias'. Ícone copiado: text-green-500 → text-success.
  AfastamentoForm.tsx: L324 `h-auto py-2.5` → `h-auto min-h-9 py-1.5`. L439 `sticky bottom-0 bg-background pt-2` → `sticky -bottom-[var(--espaco-janela)] z-10 -mb-[var(--espaco-janela)] bg-background pb-[var(--espaco-janela)] pt-2`: a E073 deu à janela 16px de respiro no celular e 24px no computador, e o texto vazava por essa faixa.
  O botão 'Novo Afastamento' é da E077; a fonte do eixo é da E063; o texto do status é tratado depois, na etapa de StatusBadge.
- **Arquivos:** src/components/afastamentos/AfastamentoStats.tsx; AfastamentoTable.tsx; AfastamentoForm.tsx (mesma pasta); src/pages/AfastamentosPage.tsx
- **Aceite:** `rg -n 'orange-|#f0f0f0|#888|#f5f5f5|#ef4444|#fca5a5|text-(green|gray|blue)-600' src/pages/AfastamentosPage.tsx | rg -v 'gradient|from-'` = 0 (hoje 10). `rg -n 'window.location.search|bg-(blue|green|gray|orange|red)-(100|500)' src/components/afastamentos/AfastamentoTable.tsx` = 0 (hoje 8). Em 1366x768: a lista começa acima de y=440 e o cartão de perícias vazio tem até 160px. Em 375, rolando a janela Novo Afastamento, nenhum texto aparece abaixo do botão 'Concluir Registro'. Testes AfastamentoTable, AfastamentoStats e AfastamentoForm passam.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E043, E044, E055, E063, E073, E077, E081
- **Status:** [x]

### E097 — Subir a lista de eventos do eSocial e deixar um só botão principal

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /esocial a 1366x768 a lista começa em y=572 e só 2 eventos aparecem inteiros, porque a descrição ocupa 3 linhas, os 4 indicadores têm 108px e há 2 botões limão disputando atenção.
- **Usuário percebe:** Aparecem 3 eventos sem rolar, fica claro que a ação principal é Novo Evento e o título das pendências deixa de ser cortado.
- **Evidência:** `src/pages/ESocialPage.tsx:294`; `src/pages/ESocialPage.tsx:304`; `src/pages/ESocialPage.tsx:271`; `src/pages/ESocialPage.tsx:586`; `src/components/esocial/ESocialPendenciasCard.tsx:129`; `src/components/esocial/ESocialComplianceScore.tsx:88` (trecho da primeira: `<div className="grid gap-4 md:grid-cols-4">`). Contagem: 4 indicadores de 108px; 1 descrição em 3 linhas; 2 botões limão; 2 eventos visíveis; 1 título cortado por pendência
- **Mudança:** ESocialPage.tsx: L294 → `grid grid-cols-2 gap-4 md:grid-cols-4`. Card do indicador com `h-full`. L304 `pt-6` → `p-4`. L269 'Gerar Eventos Periódicos' com `variant="outline"` e a mesma classe dos dois botões vizinhos; só 'Novo Evento' segue primário. CardTitle 'Eventos eSocial' com `whitespace-nowrap` e o bloco dele com `shrink-0`. Descrição da página → 'Valide e acompanhe eventos. Transmitir exige integração e homologação.' (o aviso sobre a transmissão precisa continuar na tela). Lista: L586 `p-3.5` → `p-3`; linha Selecionar Todos `px-3.5` → `px-3`; o `space-y-3` que envolve a lista → `space-y-2`. Os filtros ficam onde estão: as 5 peças somam 773px e não cabem em uma fileira de 742px.
  ESocialPendenciasCard.tsx L129: `text-xs font-medium truncate` → `text-control font-medium line-clamp-2` com title={insight.title}. Caixa do ícone com `shrink-0`.
  ESocialComplianceScore.tsx L86 e L88: acrescentar `shrink-0` nos dois ícones.
  Fora daqui: o número de 30px é da E060, os textos menores que 12px são da E067 e o degradê é da E076.
- **Arquivos:** src/pages/ESocialPage.tsx; src/components/esocial/ESocialPendenciasCard.tsx; src/components/esocial/ESocialComplianceScore.tsx
- **Aceite:** `rg -n 'className="grid gap-4 md:grid-cols-4"|<CardContent className="pt-6">' src/pages/ESocialPage.tsx` = 0 (hoje 2). `rg -n 'font-medium truncate' src/components/esocial/ESocialPendenciasCard.tsx` = 0 (hoje 1). `rg -n 'homologação' src/pages/ESocialPage.tsx` ainda encontra a descrição. Em 1366x768: ao menos 3 eventos inteiros visíveis e, no topo da página e do cartão, só 'Novo Evento' em limão. Em 375: indicadores em 2 colunas. Testes ESocialPageBotaoSST e ESocialPendenciasCard passam.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** E003, E042, E044, E057, E060, E067, E076
- **Status:** [ ]

### E098 — Dar a largura toda à tabela de Exames e pôr o gráfico em faixa abaixo dela

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /exames o gráfico lateral de 224px de altura reserva um quarto da largura ao longo de 1067px de tabela, o que quebra nome e médico em até 3 linhas: cada linha tem 81px e só 4 de 11 exames aparecem em 1366x768.
- **Usuário percebe:** Some o quarto de largura vazio à direita, cada exame cabe em uma linha, o texto da busca aparece inteiro e a barra Retorno do gráfico passa a aparecer.
- **Evidência:** `src/pages/ExamesPage.tsx:217`; `src/pages/ExamesPage.tsx:219`; `src/components/exames/ExameTable.tsx:105`; `src/components/exames/ExameTable.tsx:127`; `src/components/exames/ExameTipoChart.tsx:18` (trecho da primeira: `<div className="grid grid-cols-1 lg:grid-cols-4 gap-4">`). Contagem: 11 linhas de 81px, 4 visíveis; 843px de coluna vazia; 1 barra invisível; 1 botão 12px abaixo dos filtros
- **Mudança:** ExamesPage.tsx: L217 → `space-y-4` e L218 tirar `lg:col-span-3`. A tabela usa a largura toda e o ExameTipoChart (L290-292) fica logo abaixo, em qualquer largura. L219: `sm:items-center` → `sm:items-start`. No DataTableToolbar (L220) passar `className="mb-0 w-full sm:flex-1"`: a busca cresce até 448px, o texto 'Buscar por colaborador ou médico...' cabe inteiro e somem os 24px de margem extra.
  ExameTipoChart.tsx: lista L46 `space-y-2.5` → `grid gap-4 grid-cols-[repeat(auto-fit,minmax(160px,1fr))]`, para 1 a 5 tipos preencherem a faixa sem buraco; o texto de vazio ganha `col-span-full`. L18 `bg-accent` → `bg-info`.
  ExameTable.tsx (só a tabela de desktop): nome em `<span className="block max-w-[200px] truncate" title={nome}>`; tipo, datas, validade e selo de resultado com `whitespace-nowrap`; médico L127 → `block max-w-[140px] truncate cursor-default`, com a dica '{médico}, CRM {crm}' ou '{médico}, CRM não informado'. Células py-1.
  A altura da linha e do cabeçalho vem da E081 e a dos botões, da E075.
- **Arquivos:** src/pages/ExamesPage.tsx; src/components/exames/ExameTable.tsx; src/components/exames/ExameTipoChart.tsx
- **Aceite:** `rg -n 'lg:grid-cols-4|lg:col-span-3|sm:items-center justify-between' src/pages/ExamesPage.tsx` = 0 (hoje 3). `rg -n "'bg-accent'" src/components/exames/ExameTipoChart.tsx` = 0 (hoje 1). Em 1366x768: tabela com cerca de 1062px e sem rolagem lateral, linhas de até 48px, ao menos 6 exames visíveis, busca com o texto inteiro e o topo de 'Novo Exame' igual ao dos filtros. Em 1920 não sobra coluna vazia. Em 375 os cartões seguem iguais. Testes ExameTable e ExameTipoChart passam.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** E042, E075, E081, E082
- **Status:** [x]

### E099 — Mostrar mais colaboradores por tela em Provisões

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /provisoes a 1366x768 a tabela só começa em y=509 e cada linha tem 67px, então aparecem 3 de 22 colaboradores, com dinheiro em 3 tamanhos (10, 12 e 16px) na mesma linha.
- **Usuário percebe:** Cabe pelo menos o dobro de colaboradores na tela e os valores ficam do mesmo tamanho, fáceis de comparar.
- **Evidência:** `src/pages/ProvisoesPage.tsx:280`; `src/pages/ProvisoesPage.tsx:289`; `src/pages/ProvisoesPage.tsx:233`; `src/pages/ProvisoesPage.tsx:402`; `src/pages/ProvisoesPage.tsx:413` (trecho da primeira: `bg-muted/20 p-4 rounded-2xl border border-border/30`). Contagem: 22 linhas de 67px, 3 visíveis; 4 indicadores de 107px; 1 barra de 70px; 3 tamanhos de dinheiro
- **Mudança:** Tudo em ProvisoesPage.tsx.
  1. Barra de referência (L280): tirar `bg-muted/20 p-4 rounded-2xl border` e levar o bloco (referência, CSV, PDF e Base 1/12) para a linha das abas: `<div className="flex flex-wrap items-center justify-between gap-3">` com a TabsList (L195) à esquerda e o bloco à direita, em `flex flex-wrap items-center gap-2`. Trocar o `defaultValue="relatorio"` do Tabs (L194) por aba controlada: `const [aba, setAba] = useState('relatorio')`, `value={aba} onValueChange={setAba}`. Mostrar o bloco só quando aba === 'relatorio'.
  2. O `<input type="month">` cru (L285-290) vira `<Input type="month" id="provisoes-referencia" className="h-9 w-40">`, com `<Label htmlFor="provisoes-referencia">Referência</Label>`. Importar Input e Label, que a página ainda não usa.
  3. Indicadores (L257-277): ícone à esquerda e valor com rótulo à direita, `flex items-center gap-3 p-4`; tirar o mb-1. No celular continuam em 1 coluna, porque o valor em reais a 24px não cabe em meia tela.
  4. Tabela: nome e salário na mesma linha, `flex items-baseline gap-2`, nome com `max-w-[220px] truncate` e title, salário em text-caption sem caixa-alta. Principal, INSS e FGTS em `text-body tabular-nums`. Total em `text-body font-semibold tabular-nums text-foreground`, no lugar de text-primary. Células py-1.
     O gráfico de tendência fica onde está. O tamanho do número é da E061, a altura da linha é da E081 e o degradê do botão é da E076.
- **Arquivos:** src/pages/ProvisoesPage.tsx
- **Aceite:** `rg -n 'bg-muted/20 p-4 rounded-2xl|<input$' src/pages/ProvisoesPage.tsx` = 0 (hoje 2). `rg -n 'font-display font-bold tabular-nums text-primary' src/pages/ProvisoesPage.tsx` = 0 (hoje 1). Em 1366x768, sem o gráfico de tendência (menos de 2 meses calculados) e sem o aviso de salário faltando: ao menos 7 linhas inteiras de até 48px. Na aba Logs a barra de referência não aparece. Em 375 nada estoura a lateral.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044, E061, E072, E076, E081
- **Status:** [ ]

### E100 — Alinhar valores à direita e destacar guias vencidas em Obrigações Fiscais

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /obrigacoes-fiscais as 3 tabelas com dinheiro alinham o valor à esquerda, 'Vencidas' é o último dos 5 indicadores, 2 abas têm um segundo botão limão e em FGTS Digital a primeira linha só começa em y=729, com 0 linhas inteiras visíveis.
- **Usuário percebe:** O que está vencido aparece primeiro, os valores ficam alinhados para comparar e a guia do FGTS Digital aparece sem rolar.
- **Evidência:** `src/components/obrigacoes/GuiasTable.tsx:47`; `src/components/obrigacoes/GuiasTable.tsx:50`; `src/components/obrigacoes/ObrigacoesKPIs.tsx:20`; `src/pages/ObrigacoesFiscaisPage.tsx:541`; `src/pages/ObrigacoesFiscaisPage.tsx:648`; `src/components/obrigacoes/DarfTab.tsx:50` (trecho da primeira: `<TableHead className="font-display">Valor</TableHead>`). Contagem: 3 tabelas com dinheiro à esquerda; 2 abas com primário duplicado; 2 rótulos ambíguos; 0 de 1 linha visível em FGTS Digital
- **Mudança:** 1) Valores: `text-right` no título e `text-right tabular-nums` na célula em GuiasTable (L47, L67), FgtsDigitalTable (coluna Valor, L68 e L89) e DctfTable em DeclaracoesTable.tsx (Valor Total, L34 e L56). Coluna Ações à direita em GuiasTable, FgtsDigitalTable (título `text-right`, div `flex gap-1` → `flex justify-end gap-1`) e SefipTable (título L90 e célula L110 com `text-right`). Células py-1. 2) GuiasTable L50: 'Pagamento' → 'Código de barras'. O data-testid não muda. 3) ObrigacoesKPIs.tsx: ordem Guias vencidas, FGTS, INSS, DCTFWeb, SEFIP. Rótulos: 'Vencidas' → 'Guias vencidas'; 'Total FGTS' → 'FGTS, todas as guias'; 'Total INSS' → 'INSS, todas as guias'. O campo `span` criado na E026 anda junto com cada item (vencidas, FGTS e INSS `col-span-2 xl:col-span-1`; DCTFWeb e SEFIP `md:col-span-3 xl:col-span-1`). Só a parte xl da grade muda, para seguir a nova ordem: `xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]`. Atualizar os 3 rótulos em ObrigacoesKPIs.test.tsx (L34, L40 e L46). 4) ObrigacoesFiscaisPage.tsx: 'Registrar guia GFD' (L541) e 'Gerar DCTFWeb' (L647) com `variant="outline"`. Os nomes ficam iguais, pois os testes os procuram. 5) FGTSDigitalDashboard.tsx: as 2 faixas informativas (`flex flex-col gap-2`) ficam lado a lado, `grid gap-3 md:grid-cols-2`, com os mesmos textos. CardHeader py-4 → py-3 e CardContent space-y-4 → space-y-3. 6) DarfTab.tsx L50: o aviso entra na mesma grade, em `md:col-span-2`, sem mt-4; cartão do valor `text-center` → `text-left`.
  Fora daqui: altura dos botões (E075), degradê (E076), e o texto e a confirmação do botão Paga, que têm etapa própria depois.
- **Arquivos:** src/components/obrigacoes/GuiasTable.tsx; FgtsDigitalTable.tsx; DeclaracoesTable.tsx; ObrigacoesKPIs.tsx; DarfTab.tsx (mesma pasta); src/components/folha/FGTSDigitalDashboard.tsx; src/pages/ObrigacoesFiscaisPage.tsx; src/components/**tests**/ObrigacoesKPIs.test.tsx
- **Aceite:** `rg -n '>Pagamento<' src/components/obrigacoes/GuiasTable.tsx` = 0 (hoje 1). `rg -n "'Total FGTS'|'Total INSS'|'Vencidas'" src/components/obrigacoes/ObrigacoesKPIs.tsx` = 0 (hoje 3). `rg -l 'text-right tabular-nums' src/components/obrigacoes | wc -l` = 3 (hoje 0). Em 1366x768: 'Guias vencidas' é o primeiro indicador, valores à direita nas 3 tabelas, 1 botão limão por aba, linhas de até 48px e ao menos 1 linha visível em FGTS Digital. Em 375 os totais cabem no cartão e nenhum indicador fica com buraco ao lado. Testes de obrigações passam.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E026, E075, E076, E081
- **Status:** [ ]

### E101 — Mostrar 8 documentos por tela, com paginação, em Documentos

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em /documentos as linhas têm 69px e só 6 de 66 documentos aparecem em 1366x768; os 66 vêm de uma vez, sem paginação, e deixam 4.447px abaixo da dobra.
- **Usuário percebe:** A lista fica mais curta e dividida em páginas, o nome longo cabe em uma linha e os ícones ficam embaixo da palavra Ações.
- **Evidência:** `src/pages/DocumentosPage.tsx:374`; `src/pages/DocumentosPage.tsx:372`; `src/pages/DocumentosPage.tsx:396`; `src/pages/DocumentosPage.tsx:380`; `src/pages/DocumentosPage.tsx:368` (trecho da primeira: `<TableCell className="font-body font-medium flex items-center gap-2">`). Contagem: 66 linhas de 69px, 6 visíveis; 396 botões de 36px (6 por linha); 0 páginas
- **Mudança:** Tudo em DocumentosPage.tsx.
  1. Nome (L374-377): tirar o flex da TableCell e pôr em `<div className="flex items-center gap-2">`; o texto em `<span className="block max-w-[240px] truncate 2xl:max-w-[420px]" title={nome}>`.
  2. Dono (L380): `block max-w-[150px] truncate text-body font-medium 2xl:max-w-[240px]` com title; o CPF fica embaixo em text-caption.
  3. Ações: `flex gap-1` (L396) → `flex justify-end gap-1`; os 6 botões passam de `size="icon"` para `size="icon-sm"` (32px, criado na E075); coluna `w-[140px]` (L368) → `w-[240px]`. Títulos `px-3` e células `px-3 py-1`, para a tabela caber em 1062px.
  4. Paginação com o componente único do sistema, <AppPagination> de @/components/ui/app-pagination: `const POR_PAGINA = 25`; estado `pagina`; `totalPaginas = Math.max(1, Math.ceil(filtered.length / POR_PAGINA))`; `paginaAtual = Math.min(pagina, totalPaginas)` (cobre a exclusão do último item da página); `filtered.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA)` no map. Logo abaixo da tabela: `<AppPagination page={paginaAtual} total={filtered.length} pageSize={POR_PAGINA} onPageChange={setPagina} label={`Mostrando ${inicio} a ${fim} de ${filtered.length}`} />`. Sem onPageSizeChange, então não aparece seletor de quantidade. Chamar setPagina(1) ao mudar busca, tipo ou colaborador e no botão Limpar.
  5. Botão do cabeçalho: texto 'Upload' → 'Enviar documento'. A cor e o degradê são da E077.
     Fora daqui: borda dos filtros (E083) e o rótulo do tipo, que tem etapa própria depois.
- **Arquivos:** src/pages/DocumentosPage.tsx
- **Aceite:** `rg -c 'AppPagination' src/pages/DocumentosPage.tsx` = 2 ou mais (hoje nada). `rg -n 'font-medium flex items-center gap-2">|<div className="flex gap-1">' src/pages/DocumentosPage.tsx` = 0 (hoje 2). Em 1366x768: linhas de até 48px, ao menos 8 documentos visíveis, nome longo em 1 linha, ícones alinhados à direita e tabela sem rolagem lateral. Com 66 documentos há 3 páginas, e filtrar volta à primeira.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044, E075, E077, E081, E083
- **Status:** [ ]

### E102 — Destacar o Registrar Ponto na primeira tela do portal

- **Onda:** 5 Telas das tarefas frequentes
- **Tipo:** Ajuste
- **Problema:** Em 375px o cartão de perfil do portal ocupa 300px e empurra 'Registrar Ponto' para y=704, em contorno e com 32px de altura, e os 8 atalhos empilhados somam cerca de 670px.
- **Usuário percebe:** Quem abre o portal no celular vê logo um botão grande para bater o ponto e encontra os atalhos sem rolar tanto.
- **Evidência:** `src/components/portal/PortalOverviewTab.tsx:110`; `src/components/portal/PortalOverviewTab.tsx:111`; `src/components/portal/PortalOverviewTab.tsx:191`; `src/components/portal/PortalOverviewTab.tsx:314`; `src/components/portal/PortalFinanceiroTab.tsx:31`; `src/components/portal/PortalPesquisasTab.tsx:81` (trecho da primeira: `<CardContent className="p-6 flex flex-col sm:flex-row gap-6 items-center">`). Contagem: 1 cartão de 300px; 1 botão de 32px; 8 atalhos em 1 coluna; 3 competências em AAAA-MM; 2 listas com código interno; 1 vazio sem cartão
- **Mudança:** PortalOverviewTab.tsx:
  1. L110 → `flex flex-row flex-wrap items-center gap-4 p-4 sm:flex-nowrap sm:gap-6 sm:p-6`. L111 `w-20 h-20` → `h-12 w-12 shrink-0 sm:h-20 sm:w-20`; iniciais `text-heading sm:text-h1`. Bloco do texto (L121): `flex-1 text-center sm:text-left` → `min-w-0 flex-1 text-left`. Botão Editar Perfil: acrescentar `w-full sm:w-auto`, para ele descer para a linha de baixo no celular em vez de espremer o nome.
  2. Botão Registrar Ponto (L185-190): tirar variant="outline", size="sm" e text-xs; usar `w-full h-11 sm:h-10 rounded-lg text-control gap-1`. É o único primário da aba.
  3. Os 3 cartões (Ponto, Notificações, Férias): Card `flex h-full flex-col`, CardContent `flex flex-1 flex-col p-4` e botão com `mt-auto`, com o conteúdo de cima em mb-3 no lugar do mt-3.
  4. Atalhos: L314 → `grid grid-cols-2 gap-3 lg:grid-cols-4`; L332 → `flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center`; descrição (L343) e a seta do fim com `hidden sm:block`, senão a seta invisível cria uma linha vazia no celular.
  5. Comunicado (L297-299): mapa local aviso 'Aviso', mural 'Mural', evento 'Evento', urgente 'Urgente', politica 'Política', saude 'Saúde'. Valor fora do mapa: trocar _ por espaço e usar inicial maiúscula.
     PortalDocumentosTab.tsx L343-345: só na exibição, comprovante_endereco 'Comprovante de endereço', aso 'ASO', ctps 'CTPS'; o resto como está. Não mexer na comparação doc.tipo === 'Contrato' (L353).
     PortalFinanceiroTab.tsx: L31 → formatCompetencia(h.competencia) de @/utils/format; valor líquido com `tabular-nums`. Atualizar PortalFinanceiroTab.test.tsx L46 para '06/2026'.
     PortalPesquisasTab.tsx L81: `<Card>` com EmptyState `className="py-8"`, ícone MessageSquareHeart, title com a frase atual e description 'Quando o RH abrir uma pesquisa, ela aparece aqui.'.
     Os botões em degradê de Documentos são da E077. Competência e tipos do portal ficam prontos aqui: as etapas gerais desses temas, mais adiante, não precisam repetir.
- **Arquivos:** src/components/portal/PortalOverviewTab.tsx; PortalDocumentosTab.tsx; PortalFinanceiroTab.tsx; PortalPesquisasTab.tsx (mesma pasta); src/components/**tests**/PortalFinanceiroTab.test.tsx
- **Aceite:** `rg -n 'w-20 h-20|grid gap-3 md:grid-cols-2' src/components/portal/PortalOverviewTab.tsx` = 0 (hoje 2). `rg -n '\{h\.competencia\}' src/components/portal/PortalFinanceiroTab.tsx` = 0 (hoje 1). `rg -c 'EmptyState' src/components/portal/PortalPesquisasTab.tsx` = 2 ou mais (hoje nada). Em 375x812: 'Registrar Ponto' acima de y=640, preenchido e com 44px; nome do perfil sem corte; os 8 atalhos em 4 fileiras com o rótulo inteiro. Em 1366: os 3 botões da Visão Geral terminam na mesma linha e os atalhos seguem em 4 colunas. Testes do portal passam.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E042, E044, E075, E076, E077
- **Status:** [ ]

## Onda 6 — Demais telas

### E103 — Devolver a largura inteira ao formulário de benefício

- **Onda:** 6 Demais telas
- **Tipo:** Ajuste
- **Problema:** Em /beneficios/novo e na edição uma grade repetida dentro da seção espreme os campos em cerca de 440 dos 896px do formulário, e Elegibilidade fica 27px abaixo do campo vizinho.
- **Usuário percebe:** O formulário usa os dois lados, os campos ficam alinhados e a descrição ganha espaço para escrever.
- **Evidência:** `src/pages/BeneficioFormPage.tsx:114`; `src/components/forms/FormSection.tsx:20`; `src/pages/BeneficioFormPage.tsx:145`; `src/pages/BeneficioFormPage.tsx:146`; `src/pages/BeneficioFormPage.tsx:151`; `src/pages/BeneficioFormPage.tsx:170` (trecho da primeira: `<div className="grid grid-cols-1 md:grid-cols-2 gap-6">`). Contagem: 1 grade duplicada em 2 rotas; 2 caixas de seleção nativas de 13px; 1 rótulo fora do padrão; 1 descrição de uma linha
- **Mudança:** Tudo em BeneficioFormPage.tsx.
  1. Remover a div da L114 e o fechamento dela: os campos viram filhos diretos de FormSection, que já é grade de 2 colunas com gap-4.
  2. L145: `flex flex-col gap-2 pt-8` → `space-y-2`, com role="group" e aria-labelledby="beneficio-elegibilidade".
  3. L146-148: o label em caixa-alta vira `<Label asChild><span id="beneficio-elegibilidade">Elegibilidade</span></Label>`, igual aos outros rótulos.
  4. As 2 caixas nativas (obrigatorio_por_lei e ativo, esta só na edição) viram o Checkbox de @/components/ui/checkbox dentro de Controller: `checked={!!field.value}` e `onCheckedChange={(v) => field.onChange(v === true)}`, mantendo os ids. O Checkbox não funciona com register; sem Controller o valor não é salvo. Textos em `<Label htmlFor=... className="font-normal">`.
  5. L170: `md:col-span-2` → `space-y-2 sm:col-span-2`. A Descrição passa de FormField a Label + `<Textarea id="descricao" rows={3} {...register('descricao')} />`, com o mesmo texto de exemplo.
     A mensagem 'Benefício não encontrado' fica como está: tem etapa própria depois.
- **Arquivos:** src/pages/BeneficioFormPage.tsx
- **Aceite:** `rg -n 'grid grid-cols-1 md:grid-cols-2 gap-6|type="checkbox"|pt-8' src/pages/BeneficioFormPage.tsx` = 0 (hoje 4). Em 1366x768: 2 campos por linha ocupam os 896px do formulário e os rótulos de Valor e Elegibilidade ficam no mesmo topo (até 1px de diferença). Em 375: 1 campo por linha, sem rolagem lateral. Ao editar, marcar Benefício Obrigatório, salvar e reabrir, a marcação continua.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E104 — Ajustar proporção e densidade de /turnos

- **Onda:** 6 Demais telas
- **Tipo:** Ajuste
- **Problema:** 56% dos textos do calendário têm menos de 12px (27 com 8px e 74 com 9px), e em 1920 sobram cerca de 52px vazios de cada lado da grade.
- **Usuário percebe:** É preciso apertar os olhos para ler o horário de cada pessoa. O atalho 'Ver todos' é difícil de acertar.
- **Evidência:** `src/components/turnos/CalendarioSemanal.tsx:279`; `src/components/turnos/CalendarioSemanal.tsx:145`; `src/components/turnos/ColunaLateralTurnos.tsx:72`; `src/components/turnos/ColunaLateralTurnos.tsx:87`; `src/components/turnos/BarraFiltrosEscalas.tsx:105`; `src/components/turnos/__tests__/CalendarioSemanal.test.tsx:181` (trecho da primeira: `text-[8px] leading-tight tabular-nums text-foreground/80`). Contagem: 36 linhas com texto de 8, 9, 10, 11 ou 13px em 3 arquivos
- **Mudança:** Calendário: nome do turno → 'text-caption font-semibold truncate' com title do nome completo; horário → 'text-caption tabular-nums', col-span-2, sem truncate e sem col-start-2, quebrando em 2 linhas quando não couber; 'gap-y-1' → 'gap-y-0.5'; remover os degraus @min-[121px]:text-*. Altura única da célula: 'min-h-[2.4rem]' → 'min-h-16' e, na linha, 'max-h-[3.5rem]' → 'max-h-16' (nome mais horário em 2 linhas pedem cerca de 62px). Texto visível 'Sem escala' da CelulaVazia (só do calendário semanal) → '—', mantendo o aria-label 'sem escala cadastrada'. 'Folga' → text-caption. Apagar LARGURA_MAX_GRADE e o uso na linha 370. Coluna lateral: títulos (72 e 187) → text-heading; AcaoVerTodos → Button variant ghost 'h-8 px-1.5 text-label', sem a seta, para o título caber inteiro. Barra: repassar aria-label 'Buscar colaborador' por uma prop nova e opcional do SearchInput; os 4 controles ficam com h-9: busca e 'Mais filtros' trocam h-[38px] por h-9 e os 2 SelectTrigger recebem 'h-9' no cn, depois de CLASSE_CONTROLE_FILTRO, sem mexer em horasExtrasComum.ts (um teste trava essa constante). h-[32px] → h-8. Na busca, apagar as sobrescritas de fonte do input ('[&_input]:text-[11px]' e '[&_input]:placeholder:text-[11px]'), que já usa text-control. Nos 3 arquivos, o restante de 8 a 11px → text-caption (texto), text-label (rótulo) ou text-badge (selo), e 13px → text-body. Atualizar no teste as asserções de min-h-[2.4rem] (linhas 119 a 122), do seletor do horário, de col-start-2 e dos degraus @min (linhas 170 a 182). Não mexer na constante GRADE: a largura das colunas é da E023.
- **Arquivos:** src/components/turnos/CalendarioSemanal.tsx; src/components/turnos/ColunaLateralTurnos.tsx; src/components/turnos/BarraFiltrosEscalas.tsx; src/components/ui/search-input.tsx; src/components/turnos/**tests**/CalendarioSemanal.test.tsx
- **Aceite:** rg -n 'text-\[(8|9|10|11|13)px\]' src/components/turnos/CalendarioSemanal.tsx src/components/turnos/ColunaLateralTurnos.tsx src/components/turnos/BarraFiltrosEscalas.tsx = 0 (hoje 36) e rg -n 'LARGURA_MAX_GRADE' src/components/turnos = 0 (hoje 2). Os testes de src/components/turnos passam. npm run verificar:layout e npm run verificar:tipografia passam. Em 1366x768 o domingo aparece inteiro, todas as células têm a mesma altura, 'Turnos cadastrados' aparece sem corte e os 4 controles da barra têm a mesma altura. Em 1920 a grade ocupa a largura do card. Em 375 a grade rola só dentro do card. Nenhum alvo de clique tem menos de 24px.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E023, E042, E044
- **Status:** [ ]

### E105 — Ajustar proporção e densidade de /cargos

- **Onda:** 6 Demais telas
- **Tipo:** Ajuste
- **Problema:** Um único indicador de 105px ocupa a linha toda e empurra a lista para y=389, então só 5 de 13 cargos aparecem em 1366x768.
- **Usuário percebe:** Abre a tela e quase não vê cargos. A descrição sai cortada e o nível aparece como 'Lvl'.
- **Evidência:** `src/pages/CargosPage.tsx:179`; `src/pages/CargosPage.tsx:177`; `src/pages/CargosPage.tsx:205`; `src/pages/CargosPage.tsx:212`; `src/pages/CargosPage.tsx:215` (trecho da primeira: `grid grid-cols-1 md:grid-cols-4 gap-3 mb-6`). Contagem: 1 cartão solto, 1 bloco de ações vazio, 5 ajustes na linha da tabela e 7 linhas com texto de 10 ou 11px
- **Mudança:** stats: a grade com 1 cartão → '<p className="text-caption text-muted-foreground">{total} cargos</p>', com '1 cargo' no singular, só quando não há isLoading nem error. O total continua visível porque a paginação some quando há 1 página. Remover a prop actions vazia e os imports Card e CardContent se sobrarem. Descrição: 'text-[10px] max-w-[250px]' → 'text-caption max-w-[420px]' com title do texto completo. 'Lvl' → 'Nível'. CBO 'text-[11px]' → text-caption. Selos 'text-[10px]' → text-badge. Ajuda do campo CBO na janela 'text-[11px]' → text-caption. Salário: 'font-bold text-success' → 'font-medium text-foreground tabular-nums'; valor ausente '-' → '—'. Célula do cargo: remover py-4, para valer a linha de 48px da tabela base.
- **Arquivos:** src/pages/CargosPage.tsx
- **Aceite:** rg -n 'Lvl|Outras ações específicas|md:grid-cols-4' src/pages/CargosPage.tsx = 0 (hoje 3) e rg -n 'text-\[1[01]px\]' src/pages/CargosPage.tsx = 0 (hoje 7). Em 1366x768 a tabela começa acima de y=290 e mostra pelo menos 8 cargos. Em 1920 a descrição usa até 420px. Em 375 a página não rola para o lado.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E042, E044, E081, E082
- **Status:** [ ]

### E106 — Ajustar proporção e densidade de /sst

- **Onda:** 6 Demais telas
- **Tipo:** Ajuste
- **Problema:** Cinco indicadores de 154px, a faixa do índice e os gráficos empurram a tabela para y=903, então nenhuma das 11 linhas aparece em 1366x768.
- **Usuário percebe:** Entra para ver os exames e só enxerga números e gráficos. A lista fica escondida embaixo.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:54`; `src/components/sst/SSTKPIs.tsx:65`; `src/components/sst/SSTKPIs.tsx:82`; `src/components/sst/GerarPgrButton.tsx:80`; `src/components/sst/SSTExamesTab.tsx:78` (trecho da primeira: `grid grid-cols-2 md:grid-cols-5 gap-4`). Contagem: 5 indicadores, 1 faixa, 2 gráficos, 2 abas e 7 textos de 10px
- **Mudança:** SSTKPIs: conteúdo do cartão 'p-5 flex flex-col items-center text-center' → 'p-4 flex items-center gap-3 text-left'; caixa do ícone 'p-3 mb-3' → 'p-2 shrink-0' e ícone h-5 w-5; altura até 96px. Rótulo do indicador → 'text-caption text-muted-foreground mt-1', sem caixa-alta, para caber em uma linha. O 5º cartão recebe 'col-span-2 md:col-span-1'. Faixa do índice: 'p-6' → 'p-4', 'rounded-3xl' → 'rounded-2xl' no card e 'rounded-lg' no ícone, 'gap-8' → 'gap-4'. Bloco externo: 'space-y-6 mb-8' → 'space-y-4 mb-6'. Em SSTKPIs e SSTEPIsTab, os demais 'text-[10px]' → text-caption (texto) ou text-badge (selo); o selo de 9px sai na E111. SSTExamesTab: mover a tabela para antes da grade de gráficos, na mesma aba e com os mesmos gráficos (a margem 'mb-4' da grade vira 'mt-4'). Gráfico por departamento: eixo de valores com allowDecimals={false}. GerarPgrButton: variant default → outline, igual ao botão de LTCAT, para sobrar só 'Registrar Incidente' como primário. SSTEPIsTab: cartões com h-full na mesma linha; coluna Qtd com 'text-right tabular-nums' no título e na célula. O degradê de 'Registrar Incidente' sai na E077. A quebra dos botões no celular é da E003. O valor do índice é da E111.
- **Arquivos:** src/components/sst/SSTKPIs.tsx; src/components/sst/SSTExamesTab.tsx; src/components/sst/SSTEPIsTab.tsx; src/components/sst/GerarPgrButton.tsx
- **Aceite:** rg -n 'rounded-3xl|items-center text-center' src/components/sst/SSTKPIs.tsx = 0 (hoje 3), rg -n '<Button variant="default">' src/components/sst/GerarPgrButton.tsx = 0 (hoje 1) e rg -n 'text-\[10px\]' src/components/sst/SSTKPIs.tsx src/components/sst/SSTEPIsTab.tsx = 0 (hoje 7). Em 1366x768 cada indicador tem até 96px e a aba Exames mostra pelo menos 4 linhas da tabela sem rolar. O cabeçalho tem 1 botão primário. Em 375 nenhum indicador fica sozinho em meia linha. Em 1920 os 5 indicadores ficam em uma linha.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E003, E042, E044, E063, E077, E081
- **Status:** [ ]

### E107 — Usar a largura da tela em Perfil, Portal e Notificações

- **Onda:** 6 Demais telas
- **Tipo:** Padronização
- **Problema:** O Perfil usa 672px colado à esquerda e deixa 415px vazios em 1366 e 969px em 1920; Meus Dados, Notificações e Importação têm outras três larguras.
- **Usuário percebe:** O conteúdo fica espremido em um canto, com metade da tela vazia.
- **Evidência:** `src/pages/PerfilPage.tsx:236`; `src/components/portal/PortalMeusDadosTab.tsx:70`; `src/pages/NotificacoesPage.tsx:329`; `src/pages/ImportacaoPage.tsx:76` (trecho da primeira: `max-w-2xl space-y-6`). Contagem: 4 telas com 4 combinações de largura e alinhamento
- **Mudança:** Regra do PADRAO-ALVO: formulário com max-w-4xl centralizado e lista com 100% da largura. Perfil: 'max-w-2xl space-y-6' → 'max-w-4xl mx-auto space-y-6'. Meus Dados: 'max-w-2xl space-y-4' → 'max-w-4xl mx-auto space-y-6'. Importação: 'max-w-xl mx-auto space-y-4' → 'max-w-4xl mx-auto space-y-6'. Notificações (lista): 'space-y-2 max-w-4xl' → 'space-y-2'. No Perfil, linhas com ícone, texto e botão recebem 'flex-wrap gap-3', com 'shrink-0' no ícone e 'min-w-0' no texto. Manter a ordem e o número de cartões. Não criar grade de colunas.
- **Arquivos:** src/pages/PerfilPage.tsx; src/components/portal/PortalMeusDadosTab.tsx; src/pages/NotificacoesPage.tsx; src/pages/ImportacaoPage.tsx
- **Aceite:** rg -n 'max-w-2xl space-y|max-w-xl mx-auto|space-y-2 max-w-4xl' src/pages/PerfilPage.tsx src/pages/ImportacaoPage.tsx src/pages/NotificacoesPage.tsx src/components/portal/PortalMeusDadosTab.tsx = 0 (hoje 4). Em 1920 os formulários têm 896px e sobras iguais dos dois lados. Em 1366 a lista de notificações termina alinhada à barra de filtros. Em 375 nenhuma das 4 telas rola para o lado.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

## Onda 7 — Estados e retorno

### E108 — Mostrar erro com 'Tentar novamente' nas telas que hoje exibem lista vazia ou zero

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Nenhum dos 64 arquivos conferidos usa o aviso de erro padrão do sistema, e a maioria mostra 'Nenhum…' ou 0 quando a consulta falha.
- **Usuário percebe:** A internet cai e a tela diz que não há faltas, exames ou alertas. A pessoa acredita que está tudo zerado.
- **Evidência:** `src/pages/FaltasPage.tsx:100`; `src/pages/FolhaPage.tsx:50`; `src/pages/AdminOperacaoPage.tsx:413`; `src/pages/AdminCatPage.tsx:144`; `src/pages/AdminPontoDivergenciasPage.tsx:319`; `src/pages/MedidasDisciplinaresPage.tsx:64` (trecho da primeira: `const { data: faltas = [], isLoading } = useQuery({`). Contagem: 62 páginas e 2 componentes (TurnosConteudo e MedidasKanban) **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Receita única: importar EstadoErroConsulta de '@/components/ui/estado-erro-consulta'. Ler isError e refetch da consulta. Nas páginas com useQuery, usar sempre o nome isError (também onde hoje se lê error, como FolhaCompliance e Contabilidade), pois um teste procura essa palavra. Ordem dos ramos: carregando → erro → vazio → dados. Usar variante 'tela' na consulta principal da página e 'compacto' em aba, cartão ou lista secundária. Título 'Não foi possível carregar <nome da lista>'. onTentarNovamente={() => void refetch()}. Indicadores que dependem da consulta com falha mostram '—' em vez de 0. FolhaPage lê error e refetch de useFolha, que já devolve os dois. Hooks que não devolvem erro ou refetch passam a devolver query.error e query.refetch: useJornadas (falta refetch), useProgramacaoFerias (falta error), usePcsPlanos (faltam os dois), useHorasExtras (falta error) e useContratoTemplates (faltam os dois). Casos próprios: AdminOperacao trata as 6 consultas, uma por cartão. AdminTelemetria troca a tabela pelo erro, sem o elogio de desempenho. FinanceiroBancario guarda a falha em estado, além do aviso rápido, e o botão chama loadData. Recrutamento usa falhaCandidatos, que já existe. ObrigacoesFiscais trata FGTS, INSS, DCTFWeb e SEFIP; FGTS Digital troca o aviso feito à mão pelo componente. FolhaCompliance e Contabilidade já avisam e ganham o botão. No teste src/tests/estado-erro-varredura.test.ts, baixar a cota de 45 para 2 nos dois lugares (COTA_PENDENTES e o toBe). Sobram FolhaPagamentoPage e PassivoTrabalhistaPage. Trabalhar por módulo, nesta ordem: SST e admin, ponto e ausências, folha e fiscal, benefícios, documentos, talentos. Fora daqui: Dashboard SST (E110), Holerites (E112), formulários e dossiês (E109) e /avaliacao.
- **Arquivos:** As 62 páginas listadas no comando de aceite; src/components/turnos/TurnosConteudo.tsx; src/components/medidas-disciplinares/MedidasKanban.tsx; src/hooks/useJornadas.ts; src/hooks/ferias/useProgramacaoFerias.ts; src/hooks/usePcs.ts; src/hooks/useHorasExtras.ts; src/hooks/useContratoTemplates.ts; src/tests/estado-erro-varredura.test.ts
- **Aceite:** rg --files-without-match EstadoErroConsulta src/pages/{AdminAgendamentoExames,AdminAsoWorkflow,AdminClinicasPartners,AdminEpisFichas,AdminExtintores,AdminCat,AdminRegimentoInterno,AdminPontoDivergencias,AdminSecurity,AdminOperacao,AdminIdempotencia,AdminTelemetria,Afastamentos,Assinaturas,Beneficios,CalculadoraRescisao,CanalContabilidade,CanalEtica,CentrosCusto,ComunicacaoInterna,Contabilidade,ContratoTemplates,Convenios,Descontos,Despesas,Documentos,EPIs,Escalas,Exames,Faltas,Feriados,FeriasProgramacao,FinanceiroBancario,Folha,FolhaCompliance,GeradorDocumentos,HorasExtras,Jornadas,LGPD,Lotacoes,MedidasDisciplinares,Movimentacoes,Notificacoes,ObrigacoesFiscais,Pensoes,Perfil,PesquisasClima,PlanoCargosSalarios,PlanosSaude,PromoBrindes,Provisoes,Recrutamento,Relatorios,Rubricas,SST,Seguranca,SegurosVida,Sindicatos,Times,Vales,VinculosPromo,Workflows}Page.tsx src/components/turnos/TurnosConteudo.tsx src/components/medidas-disciplinares/MedidasKanban.tsx | wc -l = 0 (hoje 64). O teste estado-erro-varredura passa com cota 2. Com as consultas bloqueadas, cada tela mostra 'Tentar novamente', sem 'Nenhum…' e sem indicador 0. O clique refaz a consulta. Em 1366x768 e 375 o aviso cabe na tela sem rolagem lateral.
- **Impacto:** A · **Esforço:** G · **Risco:** B
- **Depende de:** E058
- **Status:** [ ]

### E109 — Bloquear formulários e dossiês quando o registro não existe ou a leitura falha

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Em 4 telas de edição ou detalhe a falha de leitura não é tratada, e 2 delas abrem o formulário vazio com o botão de salvar ativo.
- **Usuário percebe:** Abre um colaborador que não existe e vê um formulário em branco com 'Matrícula N/A', pronto para salvar.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:52`; `src/pages/ColaboradorFormPage.tsx:159`; `src/pages/EmpresaFormPage.tsx:40`; `src/pages/ColaboradorDetalhesPage.tsx:208`; `src/pages/BeneficioFormPage.tsx:110` (trecho da primeira: `const { data: colaborador, isLoading } = useQuery({`). Contagem: 4 telas
- **Mudança:** Nas 4 telas, só no modo edição ou detalhe, seguir esta ordem. 1) loadingEmpresas (de useEmpresas) ou isLoading da consulta → Spinner atual; em BeneficioForm, trocar isPending por isLoading, para não girar para sempre sem empresa. 2) Sem empresaAtual → EmptyState 'Selecione uma empresa'. Este passo e o loadingEmpresas não valem para EmpresaForm, que não usa a empresa atual. 3) isError → EstadoErroConsulta variante 'tela' com onTentarNovamente={() => void refetch()}. 4) Consulta concluída sem registro (buscarPorId devolve null) → EmptyState com título 'Colaborador não encontrado', 'Empresa não encontrada' ou 'Benefício não encontrado', texto 'O registro pode ter sido removido ou pertencer a outra empresa.' e secondaryAction 'Voltar para Colaboradores' (/colaboradores), 'Voltar para Empresas' (/empresas) ou 'Voltar para Benefícios' (/beneficios). 5) Registro carregado → tela atual. Nos casos 1 a 4 não renderizar formulário nem botão de salvar. O modo 'novo' não muda.
- **Arquivos:** src/pages/ColaboradorFormPage.tsx; src/pages/EmpresaFormPage.tsx; src/pages/ColaboradorDetalhesPage.tsx; src/pages/BeneficioFormPage.tsx
- **Aceite:** rg --files-without-match EstadoErroConsulta src/pages/ColaboradorFormPage.tsx src/pages/EmpresaFormPage.tsx src/pages/ColaboradorDetalhesPage.tsx src/pages/BeneficioFormPage.tsx | wc -l = 0 (hoje 4). Em 1366x768 e 375, /colaboradores/editar/00000000-0000-4000-8000-000000000000 mostra 'Colaborador não encontrado' e o botão de voltar, sem 'Salvar Alterações'. Com a consulta bloqueada, as 4 telas mostram 'Tentar novamente'. /colaboradores/novo abre o formulário normal.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E110 — Encerrar o esqueleto infinito do Dashboard SST

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** A condição da linha 30 trata falha e falta de dados como carregamento, então os 8 blocos cinza nunca saem da tela.
- **Usuário percebe:** A tela fica carregando para sempre, sem aviso e sem botão para tentar de novo.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:20`; `src/pages/AdminSstDashboardPage.tsx:22`; `src/pages/AdminSstDashboardPage.tsx:30`; `src/pages/AdminSstDashboardPage.tsx:35` (trecho da primeira: `const { data, isLoading } = useQuery({`). Contagem: 1 condição em 1 tela
- **Mudança:** Ler também isError e refetch da consulta e loadingEmpresas de useEmpresas. Trocar 'if (isLoading || !data)' por quatro ramos separados, nesta ordem. 1) loadingEmpresas ou isLoading → esqueleto atual. 2) Sem empresaAtual → EmptyState 'Selecione uma empresa', texto 'O painel de SST mostra os dados de uma empresa por vez.'. 3) isError → EstadoErroConsulta variante 'tela', título 'Não foi possível carregar o Dashboard SST', com onTentarNovamente={() => void refetch()}. 4) Sem data → EmptyState 'Sem dados de SST para esta empresa'. O título da página aparece nos quatro ramos.
- **Arquivos:** src/pages/AdminSstDashboardPage.tsx
- **Aceite:** rg -n 'isLoading \|\| !data' src/pages/AdminSstDashboardPage.tsx = 0 (hoje 1). Com a consulta bloqueada, em 1366x768 e 375 o esqueleto some e aparece 'Tentar novamente'. Sem empresa aparece 'Selecione uma empresa'. Com dados, o painel abre como hoje.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E058
- **Status:** [ ]

### E111 — Parar de exibir '100% Adequado' e 'Estável' sem nenhum ASO

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Com 0 ASO cadastrado o índice vale 100 em 2 telas, e o selo 'ESTÁVEL' é fixo, seja qual for o número.
- **Usuário percebe:** A empresa não cadastrou nenhum exame e o sistema diz que está tudo certo.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:42`; `src/components/sst/SSTKPIs.tsx:97`; `src/components/sst/SSTKPIs.tsx:110`; `src/pages/AdminSstDashboardPage.tsx:43`; `src/pages/AdminSstDashboardPage.tsx:60` (trecho da primeira: `totalAsos > 0 ? (validos / totalAsos) * 100 : 100;`). Contagem: 2 cálculos em 2 telas e 1 selo fixo
- **Mudança:** Nos 2 cálculos: ': 100' → ': null'. Índice nulo, nas 2 telas: mostrar '—' com o texto 'Sem ASO cadastrado', barra com valor 0, sem selo e com text-muted-foreground. Em /sst, com ASO: '{n}% Adequado' → '{n}% dos ASOs válidos', com n arredondado. Selo só em /sst, pela meta de 95% que a tela já exibe: n ≥ 95 → 'Na meta', com ícone CheckCircle e tom success; n < 95 → 'Abaixo da meta', com ícone AlertTriangle e tom warning, ou destructive se houver vencidos. Selo em text-badge. Ícone, texto e barra do índice trocam as cores green-* pelo mesmo tom do selo: preenchimento da barra pela prop indicatorClassName do Progress e trilho em bg-muted. Bolinhas da legenda: green-500 → bg-success e red-500 → bg-destructive. Não criar outra faixa de corte nem selo no Dashboard SST. As cores dos 5 indicadores ficam fora desta etapa. No teste SSTKPIs, trocar 'ESTÁVEL' por 'Abaixo da meta' (25 válidos de 32) e cobrir o caso sem ASO.
- **Arquivos:** src/components/sst/SSTKPIs.tsx; src/pages/AdminSstDashboardPage.tsx; src/components/**tests**/SSTKPIs.test.tsx
- **Aceite:** rg -n ': 100;' src/components/sst/SSTKPIs.tsx src/pages/AdminSstDashboardPage.tsx = 0 (hoje 2) e rg -n 'ESTÁVEL|% Adequado' src/components/sst/SSTKPIs.tsx = 0 (hoje 2). O teste SSTKPIs passa. Em 1366x768 e 375: empresa sem ASO mostra '—' e 'Sem ASO cadastrado', sem verde no índice, em /sst e /admin/sst/dashboard. Com 9 válidos de 10 o selo é 'Abaixo da meta'.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E043, E106, E110
- **Status:** [ ]

### E112 — Não mostrar R$ 0,00 quando os holerites falham ao carregar

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Quando a consulta falha, os 3 indicadores mostram R$ 0,00 e o botão de distribuir holerites continua disponível.
- **Usuário percebe:** Parece que a folha do mês está zerada, e ainda dá para distribuir holerites que não foram conferidos.
- **Evidência:** `src/pages/HoleritesPage.tsx:187`; `src/pages/HoleritesPage.tsx:131`; `src/pages/HoleritesPage.tsx:206`; `src/components/folha/DistribuirHoleritesButton.tsx:119` (trecho da primeira: `<AnimatedNumber value={kpi.value} format={formatCurrency} />`). Contagem: 3 indicadores e 1 botão em 1 tela
- **Mudança:** Indicadores: com isError, mostrar '—' no lugar do AnimatedNumber. DistribuirHoleritesButton: prop nova e opcional 'motivoDesabilitado?: string'; 'disabled={!folha}' → 'disabled={!folha || !!motivoDesabilitado}'. Envolver o DialogTrigger em '<span className="inline-flex" title={motivoDesabilitado}>', porque o Button desligado usa pointer-events-none e não mostra a própria dica. O title atual do botão não muda. HoleritesPage passa 'Os holerites não carregaram. Tente novamente antes de distribuir.' quando isError, e undefined nos outros casos. Aviso de erro: remover a div 'py-10' e usar variante 'compacto' (que já tem p-6) no EstadoErroConsulta que já existe. Manter o título e o data-testid 'holerites-erro', que um teste usa. O cartão de descontos disciplinares não muda.
- **Arquivos:** src/pages/HoleritesPage.tsx; src/components/folha/DistribuirHoleritesButton.tsx
- **Aceite:** rg -l 'motivoDesabilitado' src/pages/HoleritesPage.tsx src/components/folha/DistribuirHoleritesButton.tsx | wc -l = 2 (hoje 0). Os testes estado-erro-telas-rh e DistribuirHoleritesButton passam. Com a consulta de holerites bloqueada, em 1366x768 e 375 os 3 indicadores mostram '—', nenhum 'R$ 0,00' aparece neles e 'Distribuir em massa' fica desligado. Em 1366, parar o mouse sobre o botão mostra o motivo. Ao tentar de novo com sucesso, valores e botão voltam.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E089
- **Status:** [ ]

### E113 — Trocar o 'Pronto para Envio' fixo por uma situação verdadeira

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** O cartão 'Status SPED' mostra 'Pronto para Envio' em texto fixo, mesmo com 0 lançamentos, durante a carga ou após falha.
- **Usuário percebe:** O sistema afirma que o SPED está pronto quando não há nada para enviar.
- **Evidência:** `src/pages/ContabilidadePage.tsx:215`; `src/pages/ContabilidadePage.tsx:216`; `src/pages/ContabilidadePage.tsx:89` (trecho da primeira: `Status SPED`). Contagem: 1 cartão em 1 tela
- **Mudança:** Rótulo 'Status SPED' → 'SPED'. Valor fixo → calculado com o que a tela já carrega: loading, contabilQuery.isError ou sem empresaId → '—'; lancamentos.length igual a 0 → 'Sem lançamentos'; 1 → '1 lançamento para exportar'; mais de 1 → '{n} lançamentos para exportar'. Só neste cartão, 'text-xl font-display font-bold' → 'text-heading', porque o valor virou frase e precisa caber em uma linha em 1366. Manter o ícone do cartão. Não afirmar que o arquivo foi validado ou enviado.
- **Arquivos:** src/pages/ContabilidadePage.tsx
- **Aceite:** rg -n 'Pronto para Envio|Status SPED' src/pages/ContabilidadePage.tsx = 0 (hoje 2). Em 1366x768 e 375: empresa sem lançamentos mostra 'Sem lançamentos'; com 12 mostra '12 lançamentos para exportar'; com a consulta bloqueada mostra '—'. O texto cabe no cartão sem corte.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E044, E108
- **Status:** [ ]

### E114 — Mostrar um único aviso, com botão, em Indicadores e Passivo sem dados

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Sem dados, as duas telas mostram um aviso sem botão e, abaixo dele, 9 cartões zerados ou vazios em Indicadores e 8 no Passivo, que ainda afirma 'Nenhum risco crítico detectado!'.
- **Usuário percebe:** A tela vazia cabe sem rolar e diz o próximo passo. No Passivo, falha de leitura aparece como falha, e não como falta de dados.
- **Evidência:** `src/pages/IndicadoresPessoalPage.tsx:202`; `src/pages/IndicadoresPessoalPage.tsx:212`; `src/pages/PassivoTrabalhistaPage.tsx:307`; `src/pages/PassivoTrabalhistaPage.tsx:319`; `src/pages/PassivoTrabalhistaPage.tsx:570`; `src/pages/PassivoTrabalhistaPage.tsx:131` (trecho da primeira: `{semDados && (`). Contagem: 2 telas; 9 cartões vazios em Indicadores (4 números e 5 quadros) e 8 no Passivo (5 números e 3 quadros); 0 botões no aviso. Em 1366x768 o conteúdo tem 1.302 e 1.401 px em uma área de 712; sem os cartões, cabe. No Passivo, consulta com erro cai no mesmo aviso (L125 ignora o erro).
- **Mudança:** IndicadoresPessoalPage:
  1. Envolver os números (L211) e a grade de quadros (L252 até o fim dela) em `{!semDados && !isError && (<>…</>)}`. O aviso de atraso e a linha de atualização do rodapé ficam.
  2. EmptyState da L203: `secondaryAction={{ label: 'Ver colaboradores', onClick: () => navigate('/colaboradores') }}`, com useNavigate. Usar secondaryAction, porque action sempre traz o ícone de +. Texto: 'O recálculo automático roda todos os dias às 05:00. Os números aparecem aqui assim que houver movimentação no período.'
  3. Descrição da L163 → 'Movimentação, afastamentos e férias, com recálculo automático diário'.
     PassivoTrabalhistaPage (a E108 deixou esta tela de fora):
  4. Nas consultas de colaboradores (L125) e férias (L133), ler `error` e lançar se vier. Não lançar o de provisoes_mensais, que só alimenta o alerta de divergências. Ler `isError` do useQuery e mostrar `<EstadoErroConsulta titulo="Não foi possível carregar o passivo" onTentarNovamente={() => void refetch()} />`.
  5. Criar `const semDados = !isLoading && !isError && !data`. Trocar o bloco manual da L307 por EmptyState em `{semDados && …}`, com ícone FileWarning, os textos atuais e a mesma secondaryAction.
  6. Envolver o restante, da grade de números (L319) ao Radar de Risco, em `{!semDados && !isError && (<>…</>)}`.
  7. Radar (L565): `isLoading ? <ChartSkeleton /> :` antes da condição atual.
  8. Em src/tests/estado-erro-varredura.test.ts, baixar a cota de 2 para 1 nos dois lugares.
     Não mudar cálculo.
- **Arquivos:** src/pages/IndicadoresPessoalPage.tsx; src/pages/PassivoTrabalhistaPage.tsx; src/tests/estado-erro-varredura.test.ts; src/pages/**tests**/IndicadoresPessoalPage.test.tsx (no caso vazio, conferir o botão e a ausência dos números); teste a conferir: src/pages/**tests**/PassivoTrabalhistaComposicao.test.tsx
- **Aceite:** `rg -n -i 'views de indicadores|refresh diário' src/pages/IndicadoresPessoalPage.tsx` = 0 (hoje 2). `rg -l "'/colaboradores'" src/pages/IndicadoresPessoalPage.tsx src/pages/PassivoTrabalhistaPage.tsx` = 2 arquivos (hoje 0). `rg -c '<EstadoErroConsulta' src/pages/PassivoTrabalhistaPage.tsx` = 1 (hoje sem resultado). `rg -c '<ChartSkeleton' src/pages/PassivoTrabalhistaPage.tsx` = 2 (hoje 1). Sem dados, em 1366x768, cada tela mostra 1 aviso e 1 botão 'Ver colaboradores', sem cartão zerado e sem rolagem. Com a consulta bloqueada, o Passivo mostra 'Tentar novamente' e nenhum R$ 0,00. Com dados, nada muda. Os 3 testes passam.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E108
- **Status:** [ ]

### E115 — Pedir confirmação antes de exclusões definitivas em 1 clique

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Em 7 telas, 7 ações apagam o registro no primeiro clique, e uma delas apaga em massa as notificações lidas com mais de 30 dias.
- **Usuário percebe:** Um toque errado apaga uma medida disciplinar, um exame ou um certificado, sem pergunta.
- **Evidência:** `src/pages/MedidasDisciplinaresPage.tsx:274`; `src/pages/ExamesPage.tsx:267`; `src/pages/EPIsPage.tsx:383`; `src/components/esocial/tabs.tsx:257`; `src/components/turnos/DialogoConflitos.tsx:102`; `src/pages/NotificacoesPage.tsx:218` (trecho da primeira: `onExcluir={(id) => excluir.mutate(id)}`). Contagem: 7 ações em 7 telas (a 7ª é PesquisasClimaPage, linhas 376 a 381) **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Medidas, Exames, EPIs e Pesquisas: o clique guarda o registro em um estado 'excluirAlvo'. Um único ConfirmDialog na página, com abertoExterno={!!excluirAlvo} e onAbertoExternoChange que limpa o alvo ao fechar, chama mutateAsync(excluirAlvo.id). Usar sempre pendente={!!excluirAlvo && mutation.isPending}: o ConfirmDialog abre sozinho quando pendente é verdadeiro. Com um só diálogo por página, não abre um por linha durante o envio. As tabelas e o CardPesquisa não mudam. Em Pesquisas, a função excluirPesquisa mantém o nome e o bloquearEscritaPesquisas e passa a só guardar o alvo. Títulos: 'Excluir a <tipo> de <nome> em <data>?', 'Excluir o exame <tipo> de <nome>?', 'Excluir o EPI <nome>?', 'Excluir a pesquisa <título>?'. Descrição: 'O registro sai da lista e não pode ser recuperado.'. eSocial: mesmo padrão com um diálogo em tabs.tsx, título 'Remover o certificado <subject>?', descrição 'O certificado é apagado e não pode ser recuperado. Para voltar a usar, envie o arquivo de novo.', confirmar 'Remover'; o tipo da prop excluirCertificado passa a '(payload: { id: string }) => void | Promise<void>' e useESocial expõe mutateAsync. Turnos: a confirmação fica dentro da própria janela, sem abrir outra. O primeiro clique troca a linha por 'Excluir esta escala?' com 'Cancelar' e 'Excluir' (variant destructive); só o segundo chama a função confirmarExclusao, que chama onExcluir. Fechar a janela zera esse estado. Notificações: ConfirmDialog com o botão 'Limpar Antigas' como trigger, título 'Apagar as notificações lidas com mais de 30 dias?', descrição 'Elas saem da lista e não podem ser recuperadas.', confirmar 'Apagar', pendente={limpandoAntigas}; useNotificacoes expõe limparAntigas como mutateAsync, com aviso de erro no onError, e limpandoAntigas. Na linha 394, pendente recebe também '&& excluirNotificacao.variables === n.id'. Atualizar o teste de certificados (linhas 21 e 22): clicar em 'Remover' no diálogo antes de esperar a chamada.
- **Arquivos:** src/pages/MedidasDisciplinaresPage.tsx; src/pages/ExamesPage.tsx; src/pages/EPIsPage.tsx; src/pages/PesquisasClimaPage.tsx; src/pages/NotificacoesPage.tsx; src/hooks/useNotificacoes.ts; src/components/esocial/tabs.tsx; src/hooks/useESocial.ts; src/components/turnos/DialogoConflitos.tsx; src/components/esocial/**tests**/ESocialConfigTab.certificados.test.tsx
- **Aceite:** rg -n 'onExcluir=\{\(id\) => excluir(Epi)?\.mutate\(id\)\}|excluir\.mutateAsync\(pesquisa\.id\)|onClick=\{\(\) => (excluirCertificado\(\{ id: c\.id \}\)|onExcluir\(escala\.id\)|limparAntigas\(\))\}' src/pages/MedidasDisciplinaresPage.tsx src/pages/ExamesPage.tsx src/pages/EPIsPage.tsx src/pages/PesquisasClimaPage.tsx src/pages/NotificacoesPage.tsx src/components/esocial/tabs.tsx src/components/turnos/DialogoConflitos.tsx = 0 (hoje 7). Os testes ESocialConfigTab.certificados, useNotificacoes e PesquisasClima passam. Em 1366x768 e 375, nas 7 telas, o primeiro clique mostra a pergunta, com o nome do item nas exclusões individuais por diálogo. Cancelar não grava nada e só um diálogo aparece durante o envio.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E116 — Pedir confirmação antes de desvincular, encerrar ou cancelar

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Oito ações em 8 telas tiram benefício, seguro, consignado, curso ou bloqueio de IP no primeiro clique.
- **Usuário percebe:** Tira o benefício ou o seguro de uma pessoa sem querer e só nota depois.
- **Evidência:** `src/components/colaborador-detalhes/BeneficiosTab.tsx:201`; `src/components/beneficios/AdesoesBeneficioDialog.tsx:305`; `src/pages/SegurosVidaPage.tsx:703`; `src/components/convenios/ConsignadosPanel.tsx:386`; `src/components/settings/IPBlockingTab.tsx:269`; `src/pages/PesquisasClimaPage.tsx:373` (trecho da primeira: `onClick={() => desvincularBeneficio(b.id)}`). Contagem: 8 ações em 8 telas (as outras 2: TrilhaCursosSection linha 175 e SegurancaPage linha 546) **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Em cada arquivo, o clique guarda o registro em um estado 'alvo'. Um único ConfirmDialog por ação, com abertoExterno={!!alvo} e onAbertoExternoChange que limpa o alvo ao fechar, chama mutateAsync. Usar sempre pendente={!!alvo && mutacao.isPending}: o ConfirmDialog abre sozinho quando pendente é verdadeiro, e as mutações mudarStatus (suspender, reativar) e alterarStatus (publicar) servem também a outros botões. Textos (título; botão; descrição). Benefício do colaborador: 'Desvincular <benefício> deste colaborador?'; 'Desvincular'; 'O vínculo é apagado. Para voltar, será preciso vincular de novo.'. Adesão: 'Encerrar a adesão de <nome>?'; 'Encerrar'; 'O histórico fica guardado, com a data de hoje como fim.'; se já houver data de fim, citar essa data. Seguro de vida: 'Desvincular <nome> do seguro de vida?'; 'Desvincular'; 'A pessoa sai deste seguro. Para voltar, será preciso vincular de novo.'. Consignado: 'Cancelar o consignado de <nome>?'; 'Cancelar consignado', com textoCancelar 'Voltar'; 'Não é possível reativar por esta tela.'. Curso: 'Tirar <curso> da trilha?'; 'Desvincular'; 'O curso continua cadastrado e pode ser vinculado de novo.'; reversivel. IP, nas 2 telas: 'Desbloquear o IP <endereço>?'; 'Desbloquear'; 'O endereço volta a poder acessar o sistema.'; reversivel. Pesquisa: 'Encerrar a pesquisa <título>?'; 'Encerrar'; 'Ela deixa de receber respostas e não pode ser reaberta por esta tela.'. Em Pesquisas, a função encerrar(pesquisa) mantém o nome e o bloqueio de escrita e passa a só guardar o alvo; assim valem o cartão e a janela de acompanhamento, e um teste exige a chamada 'encerrar(pesquisa)'. As travas bloquearEscrita rodam antes de abrir o diálogo. Em BeneficiosTab, desvincularBeneficio já é mutateAsync; guardar o pendente em estado local, com try/finally e sem engolir o erro. Testes: ConsignadosPanel (linha 152) e AdesoesBeneficioDialog (linhas 194 e 206) passam a clicar no botão de confirmação antes de esperar a gravação.
- **Arquivos:** src/components/colaborador-detalhes/BeneficiosTab.tsx; src/components/beneficios/AdesoesBeneficioDialog.tsx; src/pages/SegurosVidaPage.tsx; src/components/convenios/ConsignadosPanel.tsx; src/components/treinamentos/TrilhaCursosSection.tsx; src/components/settings/IPBlockingTab.tsx; src/pages/SegurancaPage.tsx; src/pages/PesquisasClimaPage.tsx; src/components/convenios/**tests**/ConsignadosPanel.test.tsx; src/components/**tests**/AdesoesBeneficioDialog.test.tsx
- **Aceite:** rg -n 'onClick=\{\(\) => (desvincularBeneficio\(b\.id\)|encerrar\.mutate\(a\)|desbloquear\.mutate\(ip\.id\)|unblockMutation\.mutate\(ip\.id\)|mudarStatus\.mutate\(\{ id: c\.id, status: .cancelado. \}\))\}|v\.seguro_vida_id && desvincular\.mutate|^ +desvincular\.mutate\(id\);|alterarStatus\.mutate\(\{ id: pesquisa\.id, status: .encerrada. \}\)' src/components/colaborador-detalhes/BeneficiosTab.tsx src/components/beneficios/AdesoesBeneficioDialog.tsx src/components/settings/IPBlockingTab.tsx src/pages/SegurancaPage.tsx src/components/convenios/ConsignadosPanel.tsx src/pages/SegurosVidaPage.tsx src/components/treinamentos/TrilhaCursosSection.tsx src/pages/PesquisasClimaPage.tsx = 0 (hoje 8). Os testes ConsignadosPanel, AdesoesBeneficioDialog e PesquisasClimaJanelasCascata passam. Em 1366x768 e 375, nas 8 ações, o primeiro clique abre o diálogo com a pessoa ou o item, cancelar não grava nada e só um diálogo aparece durante o envio. Suspender um consignado e publicar uma pesquisa não abrem esses diálogos.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E115
- **Status:** [ ]

### E117 — Confirmar a rejeição de férias, faltas, horas extras e workflows

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Em 4 telas, 5 ações de rejeitar ou cancelar gravam no primeiro clique, em botões de 28 a 31px na maioria ao lado de Aprovar.
- **Usuário percebe:** Erra o alvo por poucos pixels e recusa as férias de alguém sem aviso.
- **Evidência:** `src/pages/FeriasPage.tsx:420`; `src/pages/FeriasPage.tsx:421`; `src/pages/FaltasPage.tsx:467`; `src/pages/WorkflowsPage.tsx:530`; `src/pages/HorasExtrasPage.tsx:170`; `src/components/horas-extras/SolicitacaoDetalhesDialog.tsx:228` (trecho da primeira: `onRejeitar={(id) => rejeitar(id)}`). Contagem: 5 ações em 4 telas, com 6 pontos de clique **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Nas 4 páginas, o clique guarda o registro em um estado 'rejeitarAlvo' (em Férias também 'cancelarAlvo'). Um único ConfirmDialog por ação na página, com abertoExterno={!!alvo} e onAbertoExternoChange que limpa o alvo ao fechar, chama a versão mutateAsync e usa textoConfirmar 'Rejeitar'. Usar sempre pendente={!!alvo && <mutação de rejeitar ou cancelar>.isPending}: o ConfirmDialog abre sozinho quando pendente é verdadeiro. useFeriasAprovacao passa a expor rejeitando e cancelando (o isLoading atual soma também as aprovações e não serve). useHorasExtras passa a expor rejeitando. Títulos: 'Rejeitar as férias de <nome> (<início> a <fim>)?'; 'Cancelar as férias de <nome> (<início> a <fim>)?', com confirmar 'Cancelar férias' e textoCancelar 'Voltar'; 'Rejeitar a falta de <nome> em <data>?'; 'Rejeitar as horas extras de <nome> em <data>?'; 'Rejeitar <nome do processo>?'. Descrição: 'A solicitação muda de situação assim que você confirmar.'. FeriasTable e FeriasActions não mudam, pois a página procura o registro pelo id. Em Workflows, manter o stopPropagation. Horas Extras, na lista: a linha 170 passa a onRejeitar={setRejeitarAlvo}, e a confirmação chama rejeitar({ id }) do hook direto, sem o try/catch, para o diálogo seguir aberto se falhar. Na janela de detalhes, confirmar dentro dela, sem abrir outra: o primeiro clique em 'Rejeitar' troca os botões de decisão por 'Rejeitar as horas extras de <nome>?' com 'Voltar' e 'Confirmar rejeição'; só este chama a função confirmarRejeicao, que chama onRejeitar(registro); fechar a janela ou trocar de solicitação zera o estado. Os botões Aprovar e Rejeitar iniciais mantêm as classes, que um teste compara. Não criar campo de motivo. Aprovar não muda. No teste DialogosSolicitacao (linhas 86 a 89), clicar em 'Confirmar rejeição' antes de esperar onRejeitar.
- **Arquivos:** src/pages/FeriasPage.tsx; src/hooks/useFeriasAprovacao.ts; src/pages/FaltasPage.tsx; src/pages/WorkflowsPage.tsx; src/pages/HorasExtrasPage.tsx; src/hooks/useHorasExtras.ts; src/components/horas-extras/SolicitacaoDetalhesDialog.tsx; src/components/horas-extras/**tests**/DialogosSolicitacao.test.tsx
- **Aceite:** rg -n 'onRejeitar=\{\(id\) => rejeitar\(id\)\}|onCancelar=\{\(id\) => cancelar\(id\)\}|onClick=\{\(\) => rejeitar\.mutate\(f\.id\)\}|rejeitar\.mutate\(e\.id\)|onClick=\{\(\) => onRejeitar\(registro\)\}' src/pages/FeriasPage.tsx src/pages/FaltasPage.tsx src/pages/WorkflowsPage.tsx src/components/horas-extras/SolicitacaoDetalhesDialog.tsx = 0 (hoje 5) e rg -c 'onRejeitar=\{rejeitarSolicitacao\}' src/pages/HorasExtrasPage.tsx = 1 (hoje 2). Os testes de src/components/horas-extras e useFeriasAprovacao passam. Em 1366x768 e 375, nas 4 telas, clicar em 'Rejeitar' ou em 'Cancelar' (férias) abre a confirmação e nada é gravado antes de confirmar. Em Horas Extras vale na lista e na janela de detalhes, e rejeitar pela janela não abre o diálogo da lista.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** —
- **Status:** [ ]

### E118 — Pedir confirmação antes de marcar uma guia como paga

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** Nas 3 tabelas de guias, o botão 'Paga' dá baixa em 1 clique e depois some, sem opção de desfazer na tela.
- **Usuário percebe:** Um clique errado dá baixa em uma guia de FGTS ou INSS que não foi paga.
- **Evidência:** `src/components/obrigacoes/GuiasTable.tsx:108`; `src/components/obrigacoes/FgtsDigitalTable.tsx:133`; `src/pages/ObrigacoesFiscaisPage.tsx:529`; `src/pages/ObrigacoesFiscaisPage.tsx:626`; `src/pages/ObrigacoesFiscaisPage.tsx:637` (trecho da primeira: `onClick={() => onMarcarPaga(g.id, tabela)}`). Contagem: 3 tabelas (FGTS, FGTS Digital e INSS) em 2 componentes
- **Mudança:** Na página, os 3 onMarcarPaga passam a guardar em um estado 'baixaAlvo' a origem, o id, a competência, o valor e o vencimento da guia, achada pelo id na lista já carregada. O vencimento é data_vencimento em FGTS e INSS e vencimento em FGTS Digital; o valor é valor_total nas três. Um único ConfirmDialog reversivel (só para o botão não ficar vermelho), com abertoExterno={!!baixaAlvo} e onAbertoExternoChange que limpa o alvo ao fechar: título 'Marcar a guia de <competência> como paga?'; descrição 'Valor <R$> · vencimento <dd/mm/aaaa>. A baixa não pode ser desfeita por esta tela.'; em FGTS e INSS acrescentar 'O pagamento fica com a data de hoje.'; textoConfirmar 'Marcar como paga'. onConfirm chama mutateAsync da mutação da origem; pendente={!!baixaAlvo && (marcarPaga.isPending || marcarPagaFgtsDigital.isPending)}. Valor ou vencimento ausente aparece como '—'. A mutação marcarPaga, que hoje não tem onError, ganha o mesmo aviso de erro que marcarPagaFgtsDigital já tem. Nas 2 tabelas, o rótulo do botão 'Paga' → 'Marcar como paga', com aria-label 'Marcar a guia de <competência> como paga'. O selo de situação 'Paga' não muda. A altura do botão é da E075. Atualizar o teste GuiasTable (linhas 54 a 60) para buscar 'Marcar como paga'.
- **Arquivos:** src/pages/ObrigacoesFiscaisPage.tsx; src/components/obrigacoes/GuiasTable.tsx; src/components/obrigacoes/FgtsDigitalTable.tsx; src/components/**tests**/GuiasTable.test.tsx
- **Aceite:** rg -n 'onMarcarPaga=\{\(id(, t)?\) => marcarPaga' src/pages/ObrigacoesFiscaisPage.tsx = 0 (hoje 3). Os testes GuiasTable e ObrigacoesFiscaisPage passam. Em 1366x768 e 375, nas 3 tabelas, o clique abre a confirmação com competência, valor e vencimento. Cancelar não grava nada. Se a gravação falhar, aparece o aviso de erro e o diálogo continua aberto. A coluna Ações não corta o botão em 1366.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E075, E100
- **Status:** [ ]

### E119 — Travar os 32 botões e 2 chaves que aceitam clique duplo durante o envio

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** 32 botões e 2 chaves (Switch), em 20 arquivos, continuam ativos enquanto o envio está em andamento, então dois cliques geram dois registros.
- **Usuário percebe:** Em internet lenta, clicar duas vezes em Salvar cria a falta, o plano ou a denúncia em dobro. Depois do ajuste, o botão mostra que está salvando e ignora o segundo clique.
- **Evidência:** `src/pages/FaltasPage.tsx:406`; `src/pages/PlanosSaudePage.tsx:127`; `src/pages/CanalEticaPage.tsx:191`; `src/components/relatorios/RelatoriosAgendadosTab.tsx:250`; `src/pages/MedidasDisciplinaresPage.tsx:247`; `src/components/colaborador-detalhes/BeneficiosTab.tsx:122` (trecho da primeira: `disabled={!form.colaborador_id || !form.data}`). Contagem: 30 botões com .mutate( sem trava, 2 botões type=submit sem trava e 2 Switch, em 20 arquivos. Já travados por variável e fora do escopo: AdesoesBeneficioDialog:242, ResponderPesquisaDialog:224, EmpresasPage:153. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) Botão de texto que salva formulário: <Button onClick={() => x.mutate()} disabled={!campo}> → <MutationButton mutation={x} onClick={...} disabled={!campo} pendingLabel="Salvando…"> (src/components/ui/MutationButton.tsx já existe). Pontos: FaltasPage 403; PlanosSaudePage 127 e 638; SegurosVidaPage 128 e 665; CanalEticaPage 189; EPIsPage 472; MedidasDisciplinaresPage 245; RelatoriosAgendadosTab 248; NotificacoesPage 223; WorkflowsPage 715 (mutation={aprovar}). Texto de espera "Enviando…" em NotificacoesPage 223 e WorkflowsPage 715. 2) Botão de ícone ou de linha: acrescentar disabled={x.isPending && x.variables === id} (comparar o mesmo valor passado ao mutate; se for objeto, comparar x.variables?.id), para travar só a linha clicada. Pontos: FaltasPage 452, 462, 475; SegurosVidaPage 697; ConsignadosPanel 361, 372, 382; IPBlockingTab 264; ComunicacaoInternaPage 243; DespesasPage 427; LGPDPage 547; NotificacoesPage 368; SegurancaPage 245, 423, 542; WorkflowsPage 512 e 524. Em CanalContabilidadePage 370 e 376, que agem na mesma conversa, usar disabled={mudarStatus.isPending} nos dois. Não usar MutationButton em botão só de ícone: apareceriam spinner e ícone juntos. 3) Switch de RubricasPage 490 e CamposCustomizadosTab 307: disabled={toggleAtivo.isPending && toggleAtivo.variables?.id === id da linha}. 4) Os 2 submit: BeneficiosTab 122 usa formState.isSubmitting do useForm que já existe (onVincular já aguarda o envio, não mudar); FinanceiroBancarioPage 370 usa estado local salvando, ligado antes do try e desligado no finally de handleSaveConfig. Os dois ficam com disabled e texto "Salvando…". 5) Botões que a E116 ou a E117 já trocaram por ConfirmDialog: não acrescentar disabled nem mudar o pendente. O diálogo único já trava o envio com pendente={!!alvo && x.isPending}. Só conferir. Vale para os pontos do item 2 que hoje rejeitam, desvinculam, cancelam ou desbloqueiam (FaltasPage, SegurosVidaPage 697, ConsignadosPanel, IPBlockingTab 264, SegurancaPage 542 e WorkflowsPage 524).
- **Arquivos:** src/pages/{FaltasPage,PlanosSaudePage,SegurosVidaPage,CanalEticaPage,EPIsPage,MedidasDisciplinaresPage,FinanceiroBancarioPage,CanalContabilidadePage,ComunicacaoInternaPage,DespesasPage,LGPDPage,NotificacoesPage,SegurancaPage,WorkflowsPage,RubricasPage}.tsx; src/components/relatorios/RelatoriosAgendadosTab.tsx; src/components/colaborador-detalhes/BeneficiosTab.tsx; src/components/convenios/ConsignadosPanel.tsx; src/components/settings/{IPBlockingTab,CamposCustomizadosTab}.tsx
- **Aceite:** `rg -UP --multiline-dotall -n '<Button\b(?=(?:(?!</Button>).)*?\.mutate\()(?!(?:(?!</Button>).)*?(?:isPending|[pP]endente|podeIncluir|podeEnviar|isEncerrando))' src -g '*.tsx' -g '!**/__tests__/**' -g '!**/avaliacao/**' -g '!AvaliacaoPage.tsx' | rg -c '<Button'` sem resultado (hoje 30). `rg -UP --multiline-dotall -n '<Switch\b(?=(?:(?!/>).)*?\.mutate\()(?!(?:(?!/>).)*?isPending)' src -g '*.tsx' -g '!**/__tests__/**' | rg -c '<Switch'` sem resultado (hoje 2). `rg -n -A3 'type="submit"' src/components/colaborador-detalhes/BeneficiosTab.tsx src/pages/FinanceiroBancarioPage.tsx | rg -c 'isSubmitting|salvando'` = 2 ou mais (hoje sem resultado). Com rede lenta emulada a 1366x768, dois cliques em Salvar em /faltas, /planos-saude e /canal-etica geram 1 requisição de gravação. Em /seguros-vida, clicar na ação de uma linha não trava as outras.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E116, E117
- **Status:** [ ]

### E120 — Fazer os 4 campos base mostrarem o erro com borda vermelha pelo aria-invalid

- **Onda:** 7 Estados e retorno
- **Tipo:** Correção
- **Problema:** 0 dos 4 componentes base de campo (Input, Textarea, Select e DatePicker) mudam de aparência com aria-invalid, embora 16 usos em 7 arquivos já informem o erro.
- **Usuário percebe:** Ao salvar um formulário com erro, só aparece um texto pequeno e o campo continua igual aos outros. Depois do ajuste, o campo errado fica com a borda vermelha.
- **Evidência:** `src/components/ui/input.tsx:8`; `src/components/ui/textarea.tsx:8`; `src/components/ui/select.tsx:27`; `src/components/ui/date-picker.tsx:60`; `src/components/forms/FormField.tsx:36` (trecho da primeira: `border border-input bg-background`). Contagem: 0 de 4 componentes com estilo de erro; 16 usos de aria-invalid em 7 arquivos fora de testes. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Acrescentar à classe base de cada campo, sem tirar nada: input.tsx (INPUT_CLASSNAME) e textarea.tsx recebem aria-invalid:border-destructive-vivid aria-invalid:focus-visible:ring-destructive-vivid. select.tsx (SelectTrigger) recebe aria-invalid:border-destructive-vivid aria-invalid:focus:ring-destructive-vivid, porque ele usa focus: e não focus-visible:. date-picker.tsx (botão da linha 60) recebe as mesmas duas classes do Input. Incluir 'aria-invalid'?: React.AriaAttributes['aria-invalid'] e 'aria-describedby'?: string em DatePickerProps (não usar boolean: o DateInput de input.tsx repassa as props do Input por ...rest e o typecheck quebraria). O valor já chega ao botão por ...rest. Usar destructive-vivid e não destructive: o token já existe em src/index.css:38 e dá 4,36:1 no claro e 4,49:1 no escuro; destructive dá só 1,99:1 sobre o card escuro. Não mudar texto de erro, altura, raio nem a validação das telas. Os campos são usados também em /avaliacao: a mudança só aparece quando há aria-invalid, então o visual normal de lá não muda.
- **Arquivos:** src/components/ui/input.tsx; src/components/ui/textarea.tsx; src/components/ui/select.tsx; src/components/ui/date-picker.tsx
- **Aceite:** `rg -l 'aria-invalid:border-destructive-vivid' src/components/ui | wc -l` = 4 (hoje 0). npm run typecheck, npm run verificar:layout e npm run verificar:tipografia passam. A 1366x768, em /recrutamento, abrir Nova Vaga e clicar em Continuar com tudo vazio: título, departamento, tipo de contratação e senioridade ficam com borda vermelha nos temas claro e escuro, e a borda some quando o erro do campo sai. A 375 o mesmo, sem mudar a altura do campo.
- **Impacto:** M · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E121 — Criar TableEmpty e trocar os 37 textos "Nenhum…" soltos das tabelas de telas

- **Onda:** 7 Estados e retorno
- **Tipo:** Padronização
- **Problema:** 37 tabelas em 27 páginas mostram só uma linha cinza "Nenhum…" quando estão vazias, e outras 2 não mostram mensagem nenhuma.
- **Usuário percebe:** Ao abrir uma tela sem registros, a pessoa vê uma linha cinza solta e não sabe o que fazer. Depois do ajuste, vê um ícone, uma explicação curta e o botão certo para começar ou limpar o filtro.
- **Evidência:** `src/pages/FaltasPage.tsx:504`; `src/pages/PlanosSaudePage.tsx:564`; `src/pages/ConveniosPage.tsx:372`; `src/pages/ContabilidadePage.tsx:330`; `src/pages/RecrutamentoPage.tsx:788`; `src/components/ui/empty-state.tsx:87` (trecho da primeira: `Nenhuma falta registrada`). Contagem: 37 tabelas em 27 páginas de src/pages, 2 tabelas sem mensagem, 14 vazios de lista ou card, 5 componentes citados e 6 textos "Carregando" nas telas de SST. As cerca de 32 tabelas restantes de src/components ficam no backlog.
- **Mudança:** BASE
  a) Em src/components/ui/table.tsx criar e exportar TableEmpty({ colSpan, icon, titulo, descricao, acao, filtrado, onLimpar }): TableRow sem hover com um TableCell colSpan. Dentro dele, um div com sticky left-4 max-w-[calc(100vw-6rem)] envolve o EmptyState com className="py-12", para o vazio ficar centralizado na parte visível quando a tabela rola para o lado no celular. Com filtrado: ícone Search, título "Nenhum resultado com este filtro" e botão outline "Limpar filtro" ligado a onLimpar.
  b) Em empty-state.tsx, action e secondaryAction ganham icon opcional (LucideIcon ou null; padrão Plus e ArrowRight, como hoje; null não desenha ícone). EmptySearch passa icon null em "Limpar busca". EmptyList só escreve "Comece criando o primeiro!" quando recebe onCreate; sem ele, a descrição é "Quando houver registros, eles aparecem aqui."
  TELAS
  c) Trocar o TableRow cru pelo TableEmpty nas 27 páginas do comando de aceite. O título é o texto que a tela já mostra hoje, sem ponto final.
  d) As 2 tabelas sem mensagem: ContabilidadePage:330 com título "Nenhuma conta cadastrada" e descrição "Peça o plano de contas à contabilidade."; RecrutamentoPage:788 com título "Nenhum candidato neste processo". Nas duas, colSpan igual ao número de colunas da tabela.
  e) Vazios de lista ou card passam a usar EmptyState com className="py-12": AssinaturasPage:209, ContratosGeradosPage:343, ContratoTemplatesPage:97, ComunicacaoInternaPage:490, RubricasPage:426, FolhaCompliancePage:222, CanalContabilidadePage:319 e 519, AdminClinicasPartnersPage:470, AdminAgendamentoExamesPage:441, AdminEpisFichasPage:393, AdminExtintoresPage:461, AdminCatPage:431, AdminRegimentoInternoPage:498. O "Carregando" destas 6 telas vira 3 Skeleton h-12: AdminClinicasPartnersPage:466, AdminAgendamentoExamesPage:439, AdminEpisFichasPage:391, AdminExtintoresPage:459, AdminCatPage:429, AdminRegimentoInternoPage:495.
  f) Nos componentes: descontos/EmprestimosTable:153, descontos/AdiantamentosTable:107, medidas-disciplinares/MedidasTable:377, ferias/GerenciamentoPeriodos:245 e ferias/FeriasColetivasTab:124. Os de Descontos e Medidas recebem a ação por prop da página.
  g) Ajustar os 4 testes que conferem o texto com ponto final: EmprestimosTable, EmprestimosFinanceiros, AdiantamentosTable e GerenciamentoPeriodos (src/components/**tests**).
  REGRAS
  Ação de criar abre a mesma janela que já existe na tela e só aparece para quem já vê o botão de criar no topo (podeGerir, podeGerirComunicados). Como o botão principal já está no topo, usar secondaryAction (outline). Usar o verbo do próprio botão da tela: "Registrar falta", "Novo plano". Tela com filtro ou busca ativa usa a variante filtrado: Faltas (statusFilter, botão "Ver todas"), ASO (filtroStatus), Comunicação, Notificações, Assinaturas, Contratos Gerados, Rubricas, Clínicas, Promo Brindes, Vínculos, Compliance da Folha. Listas automáticas ficam só com descrição, sem botão: ASO ("Os ASOs chegam pela clínica após o exame."), lançamentos contábeis, logs de Provisões, Segurança, histórico de Notificações e execuções de Workflows. Em Locais de Trabalho não passar onAdd ao EntityPageContainer, para não duplicar o botão. Não mexer em src/components/avaliacao nem em AvaliacaoPage. O vazio da linha do tempo de Medidas é da E035, e o estado de erro é da E108.
- **Arquivos:** src/components/ui/table.tsx; src/components/ui/empty-state.tsx; as 27 páginas listadas pelo comando de aceite; src/pages/{RecrutamentoPage,DescontosPage,MedidasDisciplinaresPage,AssinaturasPage,ContratosGeradosPage,ContratoTemplatesPage,RubricasPage,FolhaCompliancePage,CanalContabilidadePage,AdminClinicasPartnersPage,AdminAgendamentoExamesPage,AdminEpisFichasPage,AdminExtintoresPage,AdminCatPage,AdminRegimentoInternoPage}.tsx; src/components/descontos/{EmprestimosTable,AdiantamentosTable}.tsx; src/components/medidas-disciplinares/MedidasTable.tsx; src/components/ferias/{GerenciamentoPeriodos,FeriasColetivasTab}.tsx; src/components/**tests**/{EmprestimosTable,EmprestimosFinanceiros,AdiantamentosTable,GerenciamentoPeriodos}.test.tsx
- **Aceite:** `rg -UoP "<TableCell[^>]*colSpan(?:(?!</TableCell>)[\s\S])*?Nenhum" src/pages -g '!**/__tests__/**' -g '!AvaliacaoPage.tsx' --count-matches` sem resultado (hoje 37 em 27 arquivos). `rg -c 'export.*TableEmpty|TableEmpty,' src/components/ui/table.tsx` = 1 ou mais (hoje sem resultado). `rg -n 'Carregando' src/pages/Admin{ClinicasPartners,AgendamentoExames,EpisFichas,Extintores,Cat,RegimentoInterno}Page.tsx` sem resultado (hoje 6). npm run verificar:layout e npm run verificar:tipografia passam, e os 4 testes ajustados também. A 1366x768, com lista vazia, /faltas, /planos-saude e /centros-custo mostram ícone, título, descrição e ação sem rolagem vertical dentro da tabela. Em /faltas, com um filtro sem resultado, aparece "Ver todas" e o botão volta a lista. A 375 o vazio fica centralizado e o botão não é cortado.
- **Impacto:** M · **Esforço:** G · **Risco:** B
- **Depende de:** E035, E081, E108
- **Status:** [ ]

## Onda 8 — Navegação e acessibilidade

### E122 — Rolar o menu lateral até o item da tela aberta

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Ajuste
- **Problema:** O menu abre sempre no topo com todos os grupos abertos (97 destinos) e 0 chamadas de rolagem, então o item da tela atual fica fora da vista em 1366x768.
- **Usuário percebe:** Ao abrir Configurações por um link, o menu mostra o começo da lista e parece que nada está selecionado. Depois do ajuste, o menu já aparece na altura do item marcado.
- **Evidência:** `src/components/layout/AppSidebar.tsx:643`; `src/components/layout/AppSidebar.tsx:761`; `src/components/layout/AppSidebar.tsx:453` (trecho da primeira: `initial[group.id] = true;`). Contagem: 1 menu, usado em todas as telas internas; 97 destinos; 0 scrollIntoView no arquivo.
- **Mudança:** Em AppSidebar: criar navRef no <nav> da linha 761 e um useEffect que depende de currentPath, collapsed e visibleGroups. O efeito: 1) acha em visibleGroups o item cujo path é igual a currentPath ou é prefixo dele seguido de "/", ficando com o path mais longo quando houver mais de um; se não achar, termina. 2) Garante o grupo desse item aberto com setOpenGroups na forma de função (devolve o mesmo objeto quando já está aberto), sem pôr openGroups nas dependências. 3) Em requestAnimationFrame, cancelado na limpeza do efeito, busca dentro de navRef o link com aquele href e chama scrollIntoView?.({ block: 'nearest' }), sem behavior smooth. O `?.` evita erro nos testes, porque o jsdom não tem scrollIntoView. Não fechar os outros grupos, não mudar ordem, rótulos nem o clique de abrir e fechar: a parte "abrir só o grupo atual" foi descartada porque muda o menu.
- **Arquivos:** src/components/layout/AppSidebar.tsx
- **Aceite:** `rg -c 'scrollIntoView' src/components/layout/AppSidebar.tsx` = 1 ou mais (hoje sem resultado). A 1366x768, abrir /configuracoes direto pela URL: o item Configurações aparece inteiro dentro da área visível do menu. Clicar em um item já visível não faz o menu pular. Fechar o grupo de outra tela e navegar mantém esse grupo fechado.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E123 — Apontar o botão Voltar das subtelas para uma rota que existe

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** Em 7 telas o Voltar leva ao endereço sem o último trecho (/admin, /admin/sst, /empresas/editar, /beneficios/:id), que não existe, e só 1 tela do sistema informa o destino certo.
- **Usuário percebe:** Ao editar uma empresa e clicar em Voltar, aparece Página não encontrada. Depois do ajuste, o Voltar leva à lista de onde a pessoa veio.
- **Evidência:** `src/components/layout/PageLayout.tsx:44`; `src/App.tsx:300`; `src/App.tsx:284`; `src/pages/EmpresaFormPage.tsx:116`; `src/pages/AdminClinicasPartnersPage.tsx:199` (trecho da primeira: `const parentPath = '/' + segments.slice(0, -1).join('/');`). Contagem: 7 telas hoje, mais as 11 telas de /admin que as etapas E057, E058 e E059 passam para o PageLayout. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Acrescentar a prop backTo ao <PageLayout> de cada tela.
  SST → backTo="/sst": AdminAgendamentoExamesPage, AdminClinicasPartnersPage e, já convertidas pelas E057 e E058, AdminSstDashboardPage, AdminAsoWorkflowPage, AdminCatPage, AdminExtintoresPage, AdminRegimentoInternoPage, AdminEpisFichasPage.
  Ponto → backTo="/ponto": AdminPontoDivergenciasPage.
  Administração → backTo="/configuracoes": AdminDiagnosticoMigracaoPage, AdminManutencaoObservabilidadePage, AmbientesDrPage, AdminSecurityPage, AdminTelemetriaPage, AdminIdempotenciaPage, AdminOperacaoPage. Onde a E057, a E058 ou a E059 deixou backTo={false}, trocar esse valor pelo desta lista, sem repetir a prop.
  Cadastro → BeneficioFormPage backTo="/beneficios" e EmpresaFormPage backTo="/empresas".
  Se alguma tela tiver mais de um PageLayout (carregando ou erro), pôr em todos. Não mexer na regra do PageLayout nem nas telas cujo pai existe (/folha, /ferias, /contabilidade, /configuracoes, /promo-brindes, /medidas-disciplinares).
- **Arquivos:** src/pages/{AdminAgendamentoExamesPage,AdminClinicasPartnersPage,AdminDiagnosticoMigracaoPage,AdminManutencaoObservabilidadePage,AmbientesDrPage,BeneficioFormPage,EmpresaFormPage,AdminSstDashboardPage,AdminAsoWorkflowPage,AdminCatPage,AdminExtintoresPage,AdminRegimentoInternoPage,AdminEpisFichasPage,AdminPontoDivergenciasPage,AdminSecurityPage,AdminTelemetriaPage,AdminIdempotenciaPage,AdminOperacaoPage}.tsx
- **Aceite:** `rg -l '<PageLayout' src/pages -g 'Admin*Page.tsx' -g 'AmbientesDrPage.tsx' -g 'BeneficioFormPage.tsx' -g 'EmpresaFormPage.tsx' -g '!AdministracaoPapeisPage.tsx' | xargs rg --files-without-match 'backTo='` sem resultado (hoje 7). A 1366x768 e a 375, clicar no Voltar ao lado do título (aria-label "Voltar à página anterior") em /empresas/editar/:id, /beneficios/:id/editar, /admin/sst/clinicas e /admin/manutencao abre /empresas, /beneficios, /sst e /configuracoes, sem Página não encontrada.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E057, E058, E059
- **Status:** [ ]

### E124 — Liberar os 192px do menu recolhido e lembrar a escolha

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** Ao recolher o menu ele encolhe para 64px, mas a coluna que o contém fica fixa em 256px e deixa 192px vazios, 14% de uma tela de 1366.
- **Usuário percebe:** Recolher o menu não dá mais espaço para a tabela: sobra uma faixa vazia, e ao recarregar o menu volta aberto. Depois do ajuste, o conteúdo ocupa o espaço e a escolha fica guardada.
- **Evidência:** `src/components/layout/MainLayout.tsx:23`; `src/components/layout/MainLayout.tsx:50`; `src/components/layout/AppSidebar.tsx:639`; `src/components/layout/AppSidebar.tsx:688` (trecho da primeira: `const [sidebarOpen] = useState(true);`). Contagem: 1 layout, presente em todas as telas internas; 2 estados soltos para a mesma informação; 0 gravação da escolha. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) Em MainLayout, trocar sidebarOpen por um estado único: const [menuRecolhido, setMenuRecolhido] = useState(() => leitura de localStorage 'dp-menu-recolhido' === '1', dentro de try/catch, padrão false). Gravar no mesmo item a cada troca, também com try/catch. Não usar o hook useLocalStorage: ele mostra um aviso de erro na tela quando o navegador bloqueia a gravação. 2) AppSidebar deixa de ter estado próprio e recebe collapsed?: boolean (padrão false) e onToggleCollapsed?: () => void. O botão da linha 711 chama onToggleCollapsed e só aparece quando a prop existe. 3) A coluna do desktop usa menuRecolhido ? 'w-16' : 'w-64' e passa as duas props. O menu da gaveta do celular não recebe as props: fica sempre aberto por inteiro. 4) Movimento igual nos dois contêineres: duration-500 ease-in-out (MainLayout:50) e duration-300 ease-in-out (AppSidebar:687) → transition-[width] duration-base ease-out. Usar useCallback no toggle, porque a Sidebar é memo.
- **Arquivos:** src/components/layout/MainLayout.tsx; src/components/layout/AppSidebar.tsx
- **Aceite:** `rg -c '\[sidebarOpen\] = useState\(true\)' src/components/layout/MainLayout.tsx` sem resultado (hoje 1). `rg -c 'dp-menu-recolhido' src/components/layout/MainLayout.tsx` = 1 ou mais (hoje sem resultado). A 1366x768, recolher o menu faz o main começar em x=64 (hoje 256) e, ao recarregar, ele continua recolhido. A 1920 o mesmo. A 375, com a escolha recolhida gravada, a gaveta abre com os nomes dos itens.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E048
- **Status:** [ ]

### E125 — Trocar a chave da transição de tela de location.key para location.pathname

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** A transição de tela usa location.key como chave (1 uso real), que muda a cada parâmetro da URL e desmonta a tela inteira mesmo sem trocar de rota.
- **Usuário percebe:** Em Férias, fechar a janela aberta pelo atalho de solicitar férias muda o endereço e faz a tela piscar e recarregar, perdendo o que estava aberto. Depois do ajuste, só há transição ao trocar de tela.
- **Evidência:** `src/components/layout/PageTransition.tsx:236`; `src/components/layout/PageTransition.tsx:175`; `src/components/layout/__tests__/PageTransition.outlet.test.tsx:9`; `src/pages/FeriasPage.tsx:101` (trecho da primeira: `key={location.key}`). Contagem: 1 uso real e 2 comentários; vale para todas as rotas do layout. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Em PageTransition.tsx:236, key={location.key} → key={location.pathname}. Ajustar os dois comentários que citam a chave antiga (PageTransition.tsx:175 e o teste, linha 9). Acrescentar ao teste PageTransition.outlet.test.tsx um caso: navegar de /a para /a?x=1 não remonta a tela (contador de montagens continua 1) e navegar de /a para /b remonta. Não mudar duração, curva nem a composição com useOutlet.
- **Arquivos:** src/components/layout/PageTransition.tsx; src/components/layout/**tests**/PageTransition.outlet.test.tsx
- **Aceite:** `rg -n 'key=\{location\.key\}' src/components/layout` sem resultado (hoje 3 linhas). npx vitest run src/components/layout/**tests**/PageTransition.outlet.test.tsx passa com o caso novo. A 1366x768, em /ferias, mudar um parâmetro da URL não refaz a animação de entrada nem perde a aba aberta. Ir de /ferias para /faltas continua com a transição.
- **Impacto:** A · **Esforço:** P · **Risco:** M
- **Depende de:** —
- **Status:** [ ]

### E126 — Usar os nomes do menu na trilha, sem links mortos e sem trilha repetida

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** 20 das 21 telas de segundo nível do menu mostram nome errado na trilha, há 25 links para endereços que não existem e a trilha aparece 2 vezes nas telas com PageLayout.
- **Usuário percebe:** No topo aparece Admin, Sst, Aso em vez do nome da tela, e clicar em Admin abre Página não encontrada. Depois do ajuste, a trilha usa os mesmos nomes do menu e só é clicável o que existe.
- **Evidência:** `src/components/layout/Breadcrumbs.tsx:82`; `src/components/layout/Breadcrumbs.tsx:91`; `src/components/layout/Breadcrumbs.tsx:97`; `src/components/layout/Breadcrumbs.tsx:115`; `src/components/layout/PageLayout.tsx:68`; `src/components/layout/Header.tsx:54` (trecho da primeira: `const path = '/' + segments.slice(0, i + 1).join('/');`). Contagem: 20 de 21 telas com nome errado, 25 links mortos, 22 rotas internas sem rótulo, 2 trilhas por tela com PageLayout.
- **Mudança:** 1) Em Breadcrumbs.tsx, importar menuGroups de './AppSidebar' e montar um mapa caminho → { rótulo, grupo } (a primeira ocorrência vence, porque /sst aparece 2 vezes). 2) Se o caminho começa com /admin e está no menu, os níveis anteriores ao último (/admin, /admin/sst, /admin/ponto) viram um único <span> com o nome do grupo do menu. Exemplo: /admin/sst/aso → "SST / Saúde Ocupacional" e "ASO Workflow". 3) Nos demais caminhos, para cada nível, nesta ordem: caminho completo no menu → rótulo do menu, com Link se não for o último; UUID, número ou filho desconhecido de rota conhecida → "Detalhes" em <span>, sem Link; segmento em routeLabels → esse rótulo em <span>, sem Link; resto → texto atual com inicial maiúscula, em <span>. 4) Acrescentar a routeLabels só a rota sem item de menu: programacao 'Programação'. Editar fica como texto. 5) Como os nomes do menu são mais longos, cada item recebe truncate max-w-48 e title com o nome completo, para a trilha não estourar o cabeçalho em 1366. 6) aria-label="Home" → aria-label="Início". 7) Apagar o Breadcrumbs da linha 68 e o import em PageLayout.tsx: fica só a trilha do cabeçalho global. No celular, onde a E001 esconde essa trilha, o botão Voltar continua na tela. 8) Não mover menuGroups de arquivo, porque o inventário de rotas lê o AppSidebar. 9) Atualizar src/components/**tests**/Breadcrumbs.test.tsx: nome do link "Início"; mocks de react-router-dom, framer-motion, lucide-react e @/lib/utils com importOriginal, porque o arquivo passa a carregar o AppSidebar; e o teste novo do aceite.
- **Arquivos:** src/components/layout/Breadcrumbs.tsx; src/components/layout/PageLayout.tsx; src/components/**tests**/Breadcrumbs.test.tsx
- **Aceite:** `rg -c '<Breadcrumbs' src/components/layout/PageLayout.tsx` sem resultado (hoje 1). `rg -c 'aria-label="Home"' src/components/layout/Breadcrumbs.tsx` sem resultado (hoje 1). Teste novo percorre os 21 caminhos do menu com 2 ou mais níveis: o último item da trilha é o rótulo do menu e todo href existe em inventario/estado/rotas.json (hoje 20 falham); rota de 1 nível continua sem trilha. A 1366x768, /admin/sst/aso e /folha/compliance mostram 1 trilha só, com nomes acentuados, o cabeçalho não passa da largura por causa da trilha e nenhum item abre Página não encontrada.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E001, E057, E058, E123
- **Status:** [ ]

### E127 — Trocar a gaveta do menu no celular pelo componente Sheet

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** A gaveta do menu no celular é uma div feita à mão (1 ponto) que não fecha ao escolher um item, não fecha com Esc e não prende o foco.
- **Usuário percebe:** No celular, tocar em um item do menu troca a tela por trás, mas o menu continua cobrindo tudo. Depois do ajuste, o menu fecha sozinho.
- **Evidência:** `src/components/layout/MainLayout.tsx:55`; `src/components/layout/MainLayout.tsx:57`; `src/components/ui/sheet.tsx:51`; `src/components/ui/sheet.tsx:26` (trecho da primeira: `<div className="fixed inset-0 z-40 md:hidden"`). Contagem: 1 gaveta, usada em todas as telas internas abaixo de 768px. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) Em MainLayout, trocar o bloco mobileSidebarOpen && (<div className="fixed inset-0 z-40 md:hidden">…) por <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}><SheetContent side="left" ocultarFechar aria-describedby={undefined} className="w-64 max-w-none p-0 md:hidden"><SheetTitle className="sr-only">Menu principal</SheetTitle><MemoizedSidebar …/></SheetContent></Sheet>. A largura, o conteúdo e o fundo escurecido continuam os mesmos. 2) Fechar ao trocar de tela: useEffect com useLocation().pathname chamando setMobileSidebarOpen(false). Fechar também quando a tela passa de 768px (celular deitado): ouvir change de window.matchMedia('(min-width: 768px)'), senão o menu some e o fundo escuro fica. O onSearchOpen atual, que fecha a gaveta e abre a busca, continua. 3) Em sheet.tsx: "Close" → "Fechar"; data-[state=closed]:duration-300 e data-[state=open]:duration-500 → duration-base nos dois; ease-in-out → ease-out; nova prop opcional ocultarFechar em SheetContent, padrão false, que não desenha o X. Só a gaveta usa essa prop, para o X não cobrir o topo do menu. 4) A camada vem da E049: não escrever z-index novo aqui. 5) A volta do foco ao botão Abrir menu é entregue pela E128.
- **Arquivos:** src/components/layout/MainLayout.tsx; src/components/ui/sheet.tsx
- **Aceite:** `rg -c 'fixed inset-0 z-40 md:hidden' src/components/layout/MainLayout.tsx` sem resultado (hoje 1). A E049 pode já ter trocado o z, então conferir também `rg -c '<SheetContent' src/components/layout/MainLayout.tsx` = 1 (hoje sem resultado). `rg -c '>Close<' src/components/ui/sheet.tsx` sem resultado (hoje 1). npm run verificar:layout e npm run verificar:tipografia passam. A 375: tocar em um item abre a tela e fecha o menu; Esc e toque fora fecham; Tab não sai da gaveta; a gaveta cobre a barra inferior; abrir a busca pelo menu deixa o cursor no campo de busca; girar o celular com o menu aberto não deixa a tela escura. A 1366x768 nada muda no menu fixo.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E001, E048, E049, E124
- **Status:** [ ]

### E128 — Devolver o foco ao botão que abriu a janela, nas 4 janelas base

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** De 89 janelas medidas, 50 perdem o lugar ao fechar: em 28 o foco cai no início da página e em 22 vai para outro elemento.
- **Usuário percebe:** Quem usa o teclado fecha uma janela na terceira linha da lista e precisa recomeçar do topo da página. Depois do ajuste, volta para o mesmo botão.
- **Evidência:** `src/components/ui/dialog.tsx:25`; `src/components/ui/sheet.tsx:47`; `src/components/ui/alert-dialog.tsx:21`; `src/components/ui/cascade-dialog.tsx:100`; `src/components/treinamentos/TreinamentosCascadeDialog.tsx:87` (trecho da primeira: `<DialogPrimitive.Content`). Contagem: 4 componentes base sem devolução de foco; 50 de 89 janelas medidas com defeito. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) Criar src/hooks/useDevolverFoco.ts com a lógica que já funciona em TreinamentosCascadeDialog (linhas 78 a 92). Assinatura: useDevolverFoco({ onOpenAutoFocus, onCloseAutoFocus }) devolve { onOpenAutoFocus, onCloseAutoFocus }. Ao abrir, guarda em ref o document.activeElement, se for HTMLElement e não for o body, e depois chama o onOpenAutoFocus recebido. Ao fechar, chama primeiro o onCloseAutoFocus recebido; se ele chamou preventDefault, termina. Se o foco já está dentro de outra janela aberta (closest('[role="dialog"], [role="alertdialog"]') fora da que fecha), faz preventDefault e não mexe. Senão, se o elemento guardado ainda está na página (isConnected), faz preventDefault e devolve o foco a ele; se sumiu, deixa o comportamento atual. 2) Usar o hook em DialogContent, SheetContent, AlertDialogContent e no conteúdo do cascade-dialog. Nos três primeiros, tirar as duas props de ...props antes de repassar. 3) Preservar quem já trata o foco: TreinamentosPage, TreinamentosCascadeAlertDialog, TrilhaCursosSection, PontoGeoRegistros:206, CentralAuditoriaCabecalho:132, AnalyticsVagas:159, DesempenhoVagasDialog:345, AuditoriaEventoDialog:78. Não trocar o código desses arquivos. As bases servem também a /avaliacao: a mudança é só de foco, sem efeito visual.
- **Arquivos:** src/hooks/useDevolverFoco.ts (novo); src/components/ui/{dialog,sheet,alert-dialog,cascade-dialog}.tsx
- **Aceite:** `rg -l 'useDevolverFoco' src/components/ui | wc -l` = 4 (hoje 0). npm run verificar:layout e npm run verificar:tipografia passam. A 1366x768, em /cargos, /times (terceira linha) e /exames: abrir a janela pelo teclado, apertar Esc, esperar a animação de saída e conferir que document.activeElement é o botão que abriu. Fechar com Cancelar dá o mesmo resultado. A 375, fechar o menu com Esc devolve o foco ao botão Abrir menu. Em /treinamentos o comportamento atual continua.
- **Impacto:** M · **Esforço:** M · **Risco:** M
- **Depende de:** E073, E127
- **Status:** [ ]

### E129 — Fazer a busca global achar as 97 telas do menu, com ou sem acento

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** A busca global conhece 24 destinos fixos e deixa de fora 73 dos 97 do menu, além de não achar "ferias" quando o nome tem acento.
- **Usuário percebe:** Digitar rescisao, epi ou sindicato na busca não encontra a tela. Depois do ajuste, qualquer tela do menu aparece, com ou sem acento.
- **Evidência:** `src/components/ui/command-palette.tsx:327`; `src/components/ui/command-palette.tsx:503`; `src/components/layout/Header.tsx:65` (trecho da primeira: `const t = text.toLowerCase();`). Contagem: 24 comandos de navegação fixos; 73 de 97 destinos ausentes; 0 normalização de acento. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) Em command-palette.tsx, gerar os comandos de categoria navigation a partir de menuGroups (importar de '@/components/layout/AppSidebar'), sem repetir caminho (/sst aparece 2 vezes) e mais o item Meu Portal (/portal). id 'nav-' + path, label = rótulo do menu, description = nome do grupo, ícone do item, gradient 'from-primary to-primary-glow'. Para os 24 que já existem, manter description e keywords atuais, casando pelo path. As ações rápidas ficam como estão. 2) Esconder item adminOnly quando !isAdmin (useAuth), com a mesma regra de visibleGroups do menu. 3) Criar normalizar(t) = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() e usar no texto e no termo dentro de fuzzyMatch. 4) Ordenar o resultado: rótulo que começa com o termo, palavra do rótulo que começa com o termo, rótulo que contém, palavra-chave ou descrição que contém e, por último, letras em sequência. Manter o limite de 6 com busca e 8 sem busca. 5) Exportar a função pura filtrarComandos(comandos, termo) para o teste. 6) Header.tsx:65: "Busque por colaboradores, departamentos, processos..." → "Buscar telas e colaboradores".
  Fora do escopo, só relatar no PR: a busca monta /empresas/:id/editar para empresas, e a rota real é /empresas/editar/:id.
- **Arquivos:** src/components/ui/command-palette.tsx; src/components/layout/Header.tsx; src/components/**tests**/command-palette.busca.test.ts (novo)
- **Aceite:** `rg -c "normalize\('NFD'\)" src/components/ui/command-palette.tsx` = 1 ou mais (hoje sem resultado). `rg -c 'menuGroups' src/components/ui/command-palette.tsx` = 1 ou mais (hoje sem resultado). Teste novo: para cada um dos 97 destinos, buscar o rótulo sem acento traz o item entre os 6 primeiros (hoje faltam 73); com perfil não administrador, nenhum item adminOnly aparece. A 1366x768, Ctrl+K e "rescisao" mostra a Calculadora de Rescisão, e o texto do campo do cabeçalho cabe inteiro.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E001
- **Status:** [ ]

### E130 — Gravar a aba aberta na URL em 41 telas com um hook único

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Padronização
- **Problema:** 41 telas com abas, fora /avaliacao, não gravam a aba aberta no endereço: nenhuma das 175 abas medidas mudou a URL.
- **Usuário percebe:** Ao recarregar a página ou mandar o link para um colega, a tela volta sempre para a primeira aba. Depois do ajuste, o link abre na aba certa.
- **Evidência:** `src/pages/ESocialPage.tsx:317`; `src/pages/FeriasPage.tsx:335`; `src/pages/ConfiguracoesPage.tsx:72`; `src/pages/FeriasPage.tsx:101` (trecho da primeira: `<Tabs value={activeTab} onValueChange={setActiveTab}`). Contagem: 41 páginas de src/pages com <Tabs, sem contar AvaliacaoPage (protegida); 0 usam a URL para gravar a aba. Configurações já lê ?tab=, mas não grava. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** A E125 precisa vir antes: sem ela, cada clique em aba remontaria a tela.
  1. Criar src/hooks/useAbaNaUrl.ts sobre useSearchParams: useAbaNaUrl(padrao: string, abasValidas: readonly string[]) devolve [aba, setAba]. Lê ?tab= (nome que Configurações já usa); valor ausente ou fora de abasValidas vira o padrão. setAba grava com { replace: true }, preserva os outros parâmetros e remove tab quando volta ao padrão.
  2. Em cada página, só na barra de abas principal: <Tabs defaultValue="x"> → <Tabs value={aba} onValueChange={setAba}>, ou trocar o useState da aba pelo hook. Não mudar classes, ordem nem rótulos.
  3. Abas internas ficam com o estado local de hoje: as 5 de ColaboradorDetalhesPage (498, 554, 631, 681, 715) e a de PontoPage 732.
  4. ConfiguracoesPage: passar em abasValidas só as abas que o perfil pode ver, mantendo a regra adminOnly que já existe na linha 55.
  5. FaltasPage 258: o filtro de situação é a barra principal e usa o mesmo hook.
  6. Código que hoje troca de aba por programa (mudarAba em Treinamentos, selecionarAba em Premiações, trocarAba em Onboarding) continua com a mesma lógica e chama setAba.
  7. Não tocar em AvaliacaoPage nem em src/components/avaliacao.
  8. Teste do hook: aba válida, inválida, retorno ao padrão e preservação de outro parâmetro.
  9. Testes que hoje renderizam a página sem roteador passam a envolver a tela em MemoryRouter: ComunicacaoInternaPage, SegurosVidaPage, PremiacoesPage, PremiacoesPainelRoi, RecrutamentoTablist, RecrutamentoPageNovaVaga, ConveniosPage e AdmissoesConsolidacao. Nos 3 que trocam o react-router-dom por um duble (ColaboradorFormPage, OnboardingJornada e BeneficiosPageAcoes), o duble passa a ter um useSearchParams que guarda estado.
- **Arquivos:** src/hooks/useAbaNaUrl.ts (novo); src/hooks/**tests**/useAbaNaUrl.test.tsx (novo); as 41 páginas listadas por rg -l '<Tabs' src/pages -g '!**/**tests**/**' -g '!AvaliacaoPage.tsx'; src/pages/**tests**/{ComunicacaoInternaPage,SegurosVidaPage,PremiacoesPage,PremiacoesPainelRoi,RecrutamentoTablist,RecrutamentoPageNovaVaga,ConveniosPage,AdmissoesConsolidacao,ColaboradorFormPage,OnboardingJornada}.test.tsx; src/components/**tests**/BeneficiosPageAcoes.test.tsx
- **Aceite:** `rg -l 'useAbaNaUrl' src/pages -g '!**/__tests__/**' -g '!AvaliacaoPage.tsx' | wc -l` = 41 (hoje 0). npx vitest run src/hooks/**tests**/useAbaNaUrl.test.tsx src/pages/**tests** src/components/**tests**/BeneficiosPageAcoes.test.tsx passa. A 1366x768, em /ferias, /esocial, /ponto e /beneficios: clicar na segunda aba muda a URL para ?tab=..., recarregar mantém a aba e o Voltar do navegador sai da tela em vez de percorrer abas. /configuracoes?tab= com aba de administrador, em perfil comum, abre a aba padrão. A tela não pisca ao trocar de aba.
- **Impacto:** A · **Esforço:** G · **Risco:** M
- **Depende de:** E125
- **Status:** [ ]

### E131 — Aplicar a preferência de movimento reduzido no app inteiro

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** 345 arquivos usam animação, mas a preferência de movimento reduzido só é aplicada em 5 pontos locais, e a função que liga o modo no documento nunca é chamada.
- **Usuário percebe:** Quem pediu menos movimento no celular ou no computador continua vendo cartões deslizarem no Dashboard. Depois do ajuste, eles só aparecem, sem se mover.
- **Evidência:** `src/lib/motionMode.ts:58`; `src/lib/motionMode.ts:104`; `src/main.tsx:11` (trecho da primeira: `export const MOTION_REDUCED_MODE: MotionReducedMode`). Contagem: 0 MotionConfig na raiz; 5 MotionConfig locais; 0 chamadas de sincronizarModoMovimentoDocumento; 345 arquivos citam framer-motion. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Em src/main.tsx: 1) importar MotionConfig de 'framer-motion' e MOTION_REDUCED_MODE e sincronizarModoMovimentoDocumento de '@/lib/motionMode'. 2) Chamar sincronizarModoMovimentoDocumento() uma vez, antes do createRoot. 3) Envolver <App /> com <MotionConfig reducedMotion={MOTION_REDUCED_MODE}>. Em produção o valor é 'user' (respeita o sistema); em desenvolvimento continua 'never', a menos que dp-force-motion seja 'off'. Não remover os 5 MotionConfig locais (Treinamentos, Pesquisas de Clima, Premiações, Recrutamento e TurnoverChart) e não mudar duração, curva ou variante de nenhuma animação. O framer-motion já é carregado na entrada pelo layout, então não entra dependência nova.
- **Arquivos:** src/main.tsx
- **Aceite:** `rg -c '<MotionConfig' src/main.tsx` = 1 (hoje sem resultado). `rg -c 'sincronizarModoMovimentoDocumento\(\)' src/main.tsx` = 1 (hoje sem resultado). npm run verificar:layout e npm run verificar:tipografia passam. No build de produção, com prefers-reduced-motion: reduce emulado a 1366x768 e a 375, os cartões de /dashboard entram só com opacidade: a posição vertical do primeiro cartão não varia durante a entrada. Sem a preferência, a animação continua como hoje.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E132 — Mostrar no toque e no teclado as 29 ações que só surgem com o mouse

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** 29 pontos de ação (editar, excluir, ver, copiar) em 20 arquivos ficam invisíveis até o mouse passar por cima, então não aparecem no toque nem ao navegar com Tab.
- **Usuário percebe:** No celular e no tablet não dá para ver os botões de editar e excluir em Locais de Trabalho ou nas Notificações. Depois do ajuste, eles ficam à vista.
- **Evidência:** `src/pages/LocaisTrabalhoPage.tsx:227`; `src/pages/AuditoriaPage.tsx:255`; `src/pages/NotificacoesPage.tsx:366`; `src/pages/PerfilPage.tsx:311`; `src/components/esocial/tabs.tsx:516`; `src/components/workflows/WorkflowDesigner.tsx:501` (trecho da primeira: `opacity-0 group-hover:opacity-100 transition-opacity`). Contagem: 36 linhas no comando de aceite: 29 de ação e 7 decorativas (setas e brilho de foto), que ficam como estão. AvaliacaoPage:1249 é protegida e está fora.
- **Mudança:** REGRA 1, ação em linha de tabela, lista ou item de formulário: sempre visível. Remover opacity-0, group-hover:opacity-100 e o transition-opacity ou transition-all que os acompanha. 20 pontos: LocaisTrabalhoPage 227 e 237; DepartamentosPage 148; RecrutamentoPage 834, 847 e 857; NotificacoesPage 366; ComunicacaoInternaPage 267 e 278; AuditoriaPage 255; FolhaPage 229 (já resolvida na E087: só conferir); ferias/programacao/CardProgramacao 115; ferias/GerenciamentoPeriodos 272; premiacoes/PainelAuditoriaRoi 219; premiacoes/CampaignWizard 231; folha/RubricasDialog 410; colaborador-detalhes/ColaboradorDocuments 280; settings/InlineTabs 552; settings/ConfiguracoesGeraisTab 306 e 328. Botão neutro que não tem cor própria recebe text-muted-foreground hover:text-foreground; Excluir mantém text-destructive.
  REGRA 2, ação sobre cartão, foto ou desenho: visível no toque e no foco, discreta com mouse. opacity-0 group-hover:opacity-100 → opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100. 9 pontos: ui/notification-center 128; dashboard/AnalyticsSection 369, 494, 533 e 561; PerfilPage 311 (o nome acessível deste botão é da E136); colaboradores/ColaboradorDirectoryGrid 81, que é um grupo e usa pointer-fine:group-focus-within:opacity-100 no lugar de focus-visible; esocial/tabs 516, que usa pointer-fine:group-hover/json:opacity-100; WorkflowDesigner 501, onde o <g> também recebe role="button", tabIndex={0}, aria-label="Remover conexão" e onKeyDown que chama removeConnection(conn.id) com Enter ou Espaço.
  Não mudar tamanho, ícone nem texto dos botões. Não mexer nos 7 decorativos: EmpresaFormPage 168, ColaboradorFormPage 212, PortalOverviewTab 345, MorningBriefing 69, WorkforceHealthScore 259, analytics/widgets 178, AnalyticsSection 622.
- **Arquivos:** src/pages/{LocaisTrabalhoPage,DepartamentosPage,RecrutamentoPage,NotificacoesPage,ComunicacaoInternaPage,AuditoriaPage,FolhaPage,PerfilPage}.tsx; src/components/ferias/programacao/CardProgramacao.tsx; src/components/ferias/GerenciamentoPeriodos.tsx; src/components/premiacoes/{PainelAuditoriaRoi,CampaignWizard}.tsx; src/components/folha/RubricasDialog.tsx; src/components/colaborador-detalhes/ColaboradorDocuments.tsx; src/components/settings/{InlineTabs,ConfiguracoesGeraisTab}.tsx; src/components/ui/notification-center.tsx; src/components/dashboard/AnalyticsSection.tsx; src/components/colaboradores/ColaboradorDirectoryGrid.tsx; src/components/esocial/tabs.tsx; src/components/workflows/WorkflowDesigner.tsx
- **Aceite:** `rg -n '[" ]opacity-0 (transition-opacity )?group-hover(/json)?:opacity-100' src/pages src/components -g '*.tsx' -g '!**/__tests__/**' -g '!AvaliacaoPage.tsx' -g '!**/avaliacao/**' | wc -l` = 7, só os decorativos (hoje 36). A 375 com toque emulado, os botões de /notificacoes e dos cartões de /colaboradores aparecem sem passar o mouse; em /locais-trabalho e /auditoria, aparecem ao rolar a tabela para o lado. A 1366x768, os botões de linha estão sempre visíveis e, com Tab, os botões dos cartões do /dashboard e a foto do /perfil aparecem ao receber foco.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E133 — Tornar os 10 cartões clicáveis do dashboard acessíveis por teclado

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** 10 cartões e itens clicáveis do dashboard são divs só com clique de mouse: não recebem foco com Tab nem abrem com Enter.
- **Usuário percebe:** Quem navega pelo teclado não consegue abrir Workflows, Passivo ou um indicador pelo cartão. Depois do ajuste, Tab chega ao cartão, um contorno aparece e Enter abre a tela.
- **Evidência:** `src/components/dashboard/AnalyticsSection.tsx:291`; `src/components/dashboard/AnalyticsSection.tsx:607`; `src/components/dashboard/MetricCard.tsx:190`; `src/components/dashboard/analytics/widgets.tsx:212`; `src/components/dashboard/analytics/widgets.tsx:267`; `src/components/dashboard/analytics/widgets.tsx:165` (trecho da primeira: `onClick={() => navigate('/workflows')}`). Contagem: 10 pontos: 5 em AnalyticsSection, 2 em MetricCard e 3 em analytics/widgets. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) AnalyticsSection 291, 306, 321, 336 e 607: tirar o onClick do MotionCard, acrescentar relative focus-within:ring-2 focus-within:ring-ring à classe do cartão e envolver o texto do título em <Link to="mesma rota" className="outline-hidden after:absolute after:inset-0">. 2) widgets 212 e 267 (alerta de RH e cadastro incompleto): o mesmo, com relative e focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring no motion.div, porque a lista rola e cortaria o anel; o Link fica no texto do alerta e no nome do colaborador. Remover o const navigate que ficar sem uso nesses dois widgets. 3) widgets 165 (PendenciaItem) abre janela, não tela: motion.div → motion.button type="button" com w-full text-left e focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring, mantendo o onClick. 4) MetricCard 189 e 270: tirar o onClick. Quando houver target, o span do título vira <a href={target} className="truncate outline-hidden after:absolute after:inset-0"> e o cartão, que já é relative, recebe focus-within:ring-2 focus-within:ring-ring. Usar <a>, não Link, porque o MetricCard é montado sem Router nos testes; o destino e o tipo de navegação continuam os de hoje. O span do InfoTooltip passa a ter relative z-10 e perde o stopPropagation. No cartão padrão, repetir no <a> o title que hoje mostra o valor inteiro, porque o link passa a cobrir o número. Sem target, nada muda. 5) Não mudar tamanho, cor, texto nem ordem dos cartões. 6) Em AnalyticsSection.test.tsx, o duble de react-router-dom só tem useNavigate: acrescentar Link (um <a href={to}>), senão a tela não renderiza no teste.
- **Arquivos:** src/components/dashboard/AnalyticsSection.tsx; src/components/dashboard/MetricCard.tsx; src/components/dashboard/analytics/widgets.tsx; src/components/**tests**/AnalyticsSection.test.tsx
- **Aceite:** `rg -UPo '<MotionCard[^>]*onClick=\{' src/components/dashboard/AnalyticsSection.tsx | rg -c onClick` sem resultado (hoje 5). `rg -UPo '<motion\.div[^>]*onClick=\{' src/components/dashboard/analytics/widgets.tsx | rg -c onClick` sem resultado (hoje 3). `rg -c 'window\.location\.assign' src/components/dashboard/MetricCard.tsx` sem resultado (hoje 2). npx vitest run src/components/**tests**/AnalyticsSection.test.tsx src/components/**tests**/MetricCard.test.tsx src/components/**tests**/DashboardEntrada.test.ts passa. A 1366x768, em /dashboard, Tab chega a cada cartão com destino, o anel de foco aparece inteiro em volta do cartão e Enter abre a tela. Clicar em qualquer parte do cartão continua abrindo, e o ícone de informação ainda mostra a explicação. A 375 e a 1920 o tamanho dos cartões não muda.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E051, E084, E132
- **Status:** [ ]

### E134 — Abrir o detalhe de provisões e de execuções de workflow pelo teclado

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** Em 2 tabelas (Logs e Auditoria de Provisões e Execuções de Workflows) o detalhe só abre clicando na linha, que não recebe foco: pelo teclado há 0 caminhos.
- **Usuário percebe:** Quem não usa mouse consegue abrir o detalhe, e um botão de olho deixa claro que há mais informação na linha.
- **Evidência:** `src/pages/ProvisoesPage.tsx:461`; `src/pages/WorkflowsPage.tsx:465`; `src/pages/WorkflowsPage.tsx:440`; `src/pages/PlanosSaudePage.tsx:516`; `src/pages/SegurosVidaPage.tsx:559` (trecho da primeira: `onClick={() => setSelectedLog(log)}`). Contagem: 7 tabelas do sistema abrem algo ao clicar na linha; 2 não têm outro caminho. Mais 2 (Planos de Saúde e Seguros de Vida) já têm botão Ver/Ocultar, mas ele não informa se está aberto: 0 aria-expanded. Workflows tem 8 cabeçalhos para 7 colunas. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) Botão de detalhe: `<Button variant="ghost" size="icon-sm">` (32px, criado na E075) com Eye `h-4 w-4` (importar de lucide-react), title 'Ver detalhes' e aria-label próprio da linha. O onClick chama stopPropagation e abre o mesmo detalhe da linha. 2) ProvisoesPage, tabela: nova última coluna, com cabeçalho `<span className="sr-only">Ações</span>` e aria-label `Ver detalhes da execução de ${log.competencia}`, com a competência no mesmo formato da coluna. O colSpan do vazio (L452, hoje 4) passa a 7. 3) ProvisoesPage, janela manual: no botão Fechar do topo (L520), `autoFocus`, para o foco entrar nela. No fundo (L506), `role="dialog" aria-modal="true" aria-label="Detalhes da Auditoria"` e `onKeyDown` que fecha no Escape. 4) WorkflowsPage: o botão entra na célula Ações (L509), dentro de `flex items-center gap-1`, sempre visível e antes de Aprovar e Rejeitar, que continuam só quando canAct. aria-label `Ver detalhes da execução de ${e.workflow?.nome || 'workflow'}`. Apagar o segundo cabeçalho 'SLA' (L440), que não tem coluna; colSpan do vazio (L446) 6 → 7. 5) PlanosSaudePage (L507) e SegurosVidaPage (L550): só acrescentar `aria-expanded={expandedPlano === p.id}` e `aria-expanded={expandedSeguro === r.id}` ao botão Ver/Ocultar.
  Se a E121 já trocou o vazio por TableEmpty, ajustar o colSpan nele. O clique na linha continua valendo para o mouse.
- **Arquivos:** src/pages/ProvisoesPage.tsx; src/pages/WorkflowsPage.tsx; src/pages/PlanosSaudePage.tsx; src/pages/SegurosVidaPage.tsx; testes a conferir: src/pages/**tests**/PlanosSaudePage.test.tsx e src/pages/**tests**/SegurosVidaPage.test.tsx
- **Aceite:** `rg -n 'Ver detalhes da execução' src/pages/ProvisoesPage.tsx src/pages/WorkflowsPage.tsx` = 2 linhas (hoje 0). `rg -n 'aria-expanded=' src/pages/PlanosSaudePage.tsx src/pages/SegurosVidaPage.tsx` = 2 linhas (hoje 0). `rg -c '>SLA</TableHead>' src/pages/WorkflowsPage.tsx` = 1 (hoje 2). Em /provisoes (Logs e Auditoria) e /workflows (Execuções), só com Tab e Enter, o detalhe abre e fecha pelo botão e pelo Esc. Em /workflows há 7 cabeçalhos para 7 colunas. Em 1366 px o botão de olho aparece inteiro. Os 2 testes passam.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E075, E117, E119
- **Status:** [ ]

### E135 — Ligar os rótulos soltos aos campos de cadastro e consulta

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** 11 rótulos em 4 arquivos não têm ligação com o campo, 5 desses campos ficam sem nome nenhum, e na jornada semanal o segundo horário de cada dia não tem nome.
- **Usuário percebe:** Clicar no nome do campo não leva o cursor até ele. Em CPF, Salário Base, CEP e na importação do ponto, o leitor de tela lê o campo sem dizer para que serve.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:235`; `src/pages/ColaboradorFormPage.tsx:331`; `src/components/ponto/ImportarAFDTDialog.tsx:156`; `src/components/lgpd/TrilhaAcessoPiiTab.tsx:256`; `src/pages/GovernancaDadosPage.tsx:407` (trecho da primeira: `<label className="text-sm font-medium">CPF</label>`). Contagem: 11 rótulos soltos: ColaboradorFormPage 3 (235, 331, 451), ImportarAFDTDialog 2 (156, 170), TrilhaAcessoPiiTab 3 (256, 275, 294), GovernancaDadosPage 3 (407, 424, 441). Os 6 dos dois últimos já têm aria-label e só falta o clique. Mais 1 campo de hora sem nome por dia em JornadasPage. O título de grupo de BeneficioFormPage:146 é da E103. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) ColaboradorFormPage: trocar os 5 <label className="text-sm font-medium"> (235, 263, 274, 331, 451) por <Label> de @/components/ui/label. Em 235, 331 e 451 pôr htmlFor e passar o mesmo id a CPFInput, CurrencyInput e CEPInput (os três já aceitam id): colaborador-cpf, colaborador-salario-base, colaborador-cep. Em 263 e 274 manter o htmlFor atual. 2) ImportarAFDTDialog: <label> → <Label htmlFor>, com as mesmas classes, e id no SelectTrigger (156) e no input de arquivo (170), ids por useId. 3) TrilhaAcessoPiiTab e GovernancaDadosPage: htmlFor no <Label> e id no SelectTrigger correspondente, ids por useId, mantendo o aria-label atual. 4) JornadasPage, segundo Input de hora da linha do dia (value={l.saida}): aria-label={`Saída de ${label}`}. No primeiro, manter o id e acrescentar aria-label={`Entrada de ${label}`}. 5) EspelhosAssinadosPanel:161: htmlFor no rótulo e id no SelectTrigger, mantendo o aria-label, que um teste usa. Não mudar a ordem dos campos nem as classes. Os filtros de Holerites já são tratados na E089.
- **Arquivos:** src/pages/ColaboradorFormPage.tsx, src/components/ponto/ImportarAFDTDialog.tsx, src/components/ponto/EspelhosAssinadosPanel.tsx, src/components/lgpd/TrilhaAcessoPiiTab.tsx, src/pages/GovernancaDadosPage.tsx, src/pages/JornadasPage.tsx
- **Aceite:** rg -n '<label className' src/pages/ColaboradorFormPage.tsx src/components/ponto/ImportarAFDTDialog.tsx = 0 (hoje 7). rg -n '<Label className="text-xs[^"]*">(Ação|Tabela|Operador|Sensibilidade|Base legal)</Label>' src/components/lgpd/TrilhaAcessoPiiTab.tsx src/pages/GovernancaDadosPage.tsx = 0 (hoje 6). Em 1366x768 e 375, clicar em CPF, Salário Base e CEP em /colaboradores/novo põe o cursor no campo. Em /jornadas, cada horário tem nome próprio na árvore de acessibilidade.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E089
- **Status:** [ ]

### E136 — Dar nome aos botões de ícone e aos controles de linha sem nome

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** 7 pontos com botão só de ícone e 9 grupos de caixas e chaves de linha não têm nome acessível, entre eles mostrar senha, trocar foto e selecionar evento do eSocial.
- **Usuário percebe:** Quem usa leitor de tela ouve só "botão" ou "caixa de seleção", sem saber o que ela faz nem de qual linha é.
- **Evidência:** `src/pages/LoginPage.tsx:531`; `src/components/dashboard/AnalyticsSection.tsx:461`; `src/pages/PerfilPage.tsx:309`; `src/components/folha/FolhaComposicao.tsx:109`; `src/pages/ESocialPage.tsx:592`; `src/pages/RubricasPage.tsx:492` (trecho da primeira: `onClick={() => setShowPassword(!showPassword)}`). Contagem: 7 pontos de botão (LoginPage:531, AnalyticsSection:461, PendenciasDetailDialog:499, PerfilPage:309, GuidedTour:198, FolhaKPIs:41, FolhaComposicao:109) e 9 grupos de controle (ESocialPage:570 e 592, RubricasPage:490, PortalMeusDadosTab com 4 chaves, GestaoRegistrosPonto:384 e 421, CamposCustomizadosTab:307, PendenciasDetailDialog:233, esocial/tabs.tsx:342). **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Só acrescentar nome, sem mudar visual. Botões: LoginPage → aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} e aria-pressed={showPassword}, sem mudar a posição do botão, que fica depois do campo (os testes e2e pegam o primeiro item com 'senha'). AnalyticsSection → type="button" e aria-label={`Marcar como lida: ${n.titulo}`}. PerfilPage → aria-label="Trocar foto do perfil". PendenciasDetailDialog:499 → aria-label={`Página ${i + 1}`} e aria-current={page === i + 1 ? 'page' : undefined}. GuidedTour:198 → aria-label={`Passo ${i + 1} de ${tourSteps.length}`} e aria-current={i === currentStep ? 'step' : undefined}. FolhaKPIs (bloco TooltipProvider das linhas 38 a 46) e FolhaComposicao (106 a 115) → trocar o bloco TooltipProvider inteiro por <InfoTooltip content={...} /> de @/components/ui/info-tooltip, com o mesmo texto, que já traz aria-label="Mais informações"; em FolhaComposicao passar className="ml-1". Remover os imports de Tooltip e Info que ficarem sem uso. Controles: ESocialPage:570 → aria-label="Selecionar todos os eventos"; :592 → aria-label={`Selecionar evento ${e.tipo_evento}`}. RubricasPage → aria-label={`Rubrica ${r.descricao} ativa`}. PortalMeusDadosTab (164, 178, 190, 197) → id por useId no texto da preferência ao lado e aria-labelledby com esse id na Switch. GestaoRegistrosPonto:384 → aria-label="Selecionar todos os registros"; :421 → aria-label={`Selecionar registro de ${r.colaborador?.nome_completo ?? 'colaborador'} em ${formatDate(r.data)}`}. CamposCustomizadosTab:307 → aria-label={`Campo ${c.nome} ativo`}. PendenciasDetailDialog:233 → aria-label com o título da pendência. esocial/tabs.tsx:342 → aria-label="Ambiente de envio do eSocial" no RadioGroup.
- **Arquivos:** src/pages/LoginPage.tsx, src/pages/PerfilPage.tsx, src/pages/ESocialPage.tsx, src/pages/RubricasPage.tsx, src/components/dashboard/AnalyticsSection.tsx, src/components/dashboard/analytics/PendenciasDetailDialog.tsx, src/components/onboarding/GuidedTour.tsx, src/components/folha/FolhaKPIs.tsx, src/components/folha/FolhaComposicao.tsx, src/components/portal/PortalMeusDadosTab.tsx, src/components/ponto/GestaoRegistrosPonto.tsx, src/components/settings/CamposCustomizadosTab.tsx, src/components/esocial/tabs.tsx
- **Aceite:** rg -n '<TooltipTrigger>' src/components/folha/FolhaKPIs.tsx src/components/folha/FolhaComposicao.tsx = 0 (hoje 2). rg -c 'Mostrar senha' src/pages/LoginPage.tsx = 1 (hoje 0). Em 1366x768, a lista de button, checkbox, switch e radiogroup sem nome acessível fica vazia em /login, /dashboard, /perfil, /folha/calcular, /esocial, /rubricas e /portal. Nenhuma diferença visual nessas telas em 1366 e 375, fora o balão de ajuda da folha, que passa a ser o padrão do sistema.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E012, E072
- **Status:** [ ]

### E137 — Dar ao anel de foco uma cor visível dentro do botão primário e do destrutivo

- **Onda:** 8 Navegação e acessibilidade
- **Tipo:** Correção
- **Problema:** O anel de foco do Button é interno e tem a cor do próprio botão primário, contraste 1,00:1, em um componente com cerca de 1.450 usos.
- **Usuário percebe:** Quem navega com a tecla Tab não vê em qual botão está, justamente no botão principal da tela.
- **Evidência:** `src/components/ui/button.tsx:7` (trecho da primeira: `focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none`). Contagem: 1 classe base em button.tsx. 5 variantes com fundo colorido sem anel próprio (default, destructive, premium, gradient-xp, gradient-success). Anel sobre o limão: 1,00:1 no escuro e 2,74:1 no claro depois da E051. Anel sobre o vermelho no claro: 1,40:1. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Em src/components/ui/button.tsx, manter o anel interno da linha 7 e trocar só a cor por variante. Em default, premium, gradient-xp e gradient-success acrescentar focus-visible:ring-primary-foreground (15,6:1 sobre o limão). Em destructive acrescentar focus-visible:ring-destructive-foreground (4,8:1 no claro e 7,3:1 no escuro). Em secondary acrescentar focus-visible:ring-foreground (hoje 2,82:1 no claro). outline, ghost, link e glass ficam com ring-ring. É o mesmo recurso já usado em OrganogramaToolbar:85 e CabecalhoBancoHoras:116. Não trocar ring-inset por ring-offset: a regra global :focus-visible de src/index.css liga o anel interno em todo elemento, então o anel continuaria dentro. O anel interno também evita corte em contêiner com overflow-hidden. Não mexer em Input, Textarea, Select nem em src/index.css.
- **Arquivos:** src/components/ui/button.tsx
- **Aceite:** rg -c 'focus-visible:ring-(primary|destructive)-foreground' src/components/ui/button.tsx = 5 (hoje 0). npm run verificar:layout e npm run verificar:tipografia passam. O teste PontoAcoesCabecalho continua verde. Em 1366x768 e 375, nos dois temas, Tab até o botão primário de /colaboradores, /folha e de uma janela mostra um anel escuro de 2 px por dentro da borda, com contraste de pelo menos 3:1 e sem corte. O mesmo vale para o botão vermelho de uma confirmação de exclusão, com anel claro.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E051
- **Status:** [ ]

## Onda 9 — Responsivo, textos e formatos

### E138 — Usar 16 px nos campos de formulário no celular

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** Nenhum dos 174 campos medidos em 375 px chega a 16 px de texto, e por isso o iPhone amplia a tela a cada toque.
- **Usuário percebe:** No iPhone, tocar em um campo dá um zoom na página e é preciso arrastar para voltar.
- **Evidência:** `src/components/ui/input.tsx:8`; `src/components/ui/textarea.tsx:8`; `src/components/ui/select.tsx:27` (trecho da primeira: `px-3 py-1.5 text-control file:border-0`). Contagem: 0 de 174 campos com 16 px em 375. 3 componentes base. 48 campos com tamanho próprio no JSX (44 Input e 4 Textarea) em 36 arquivos, fora de /avaliacao e testes. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Nos 3 componentes base, trocar o text-control do campo por text-base md:text-control font-medium (16 px abaixo de 768 e 14 px acima, peso 500 nos dois). Em input.tsx, manter file:text-control. Em select.tsx, só o SelectTrigger (linha 27); os itens da lista não mudam. A altura h-9 e o padding não mudam. Depois, nos 48 usos de <Input> e <Textarea> que passam tamanho de texto, remover só a classe de tamanho para herdar a base. Achá-los com: rg -UPn '(?s)<(Input|Textarea)\b(?:(?!/>).)_?className=(?:(?!/>).)_?\btext-(xs|sm|caption|label|control|\[\d)' src -g '_.tsx' -g '!**/avaliacao/**' -g '!AvaliacaoPage.tsx' -g '!_.test.tsx'. Em recrutamento/NovaVagaDialog, tirar também o text-control da constante CAMPO (linha 134). Não mexer nos SelectTrigger com tamanho próprio: são botões, não causam o zoom, e vários têm de 58 a 88 px de largura. LoginPage:337 já tem 18 px e fica como está. Se um teste fixar a classe antiga, atualizar o teste. Não usar maximum-scale na viewport.
- **Arquivos:** src/components/ui/input.tsx, src/components/ui/textarea.tsx, src/components/ui/select.tsx, src/components/recrutamento/NovaVagaDialog.tsx e os arquivos listados pelo comando da mudança
- **Aceite:** rg -c 'text-base md:text-control' src/components/ui/input.tsx src/components/ui/textarea.tsx src/components/ui/select.tsx = 1 em cada (hoje 0). O comando da mudança = 0 (hoje 48). npm run verificar:layout e npm run verificar:tipografia passam. Em 375, getComputedStyle(campo).fontSize = 16px em /admissoes (Nova Admissão), /colaboradores/novo e /despesas. Em 1366x768 e 1920, 14px e altura de 36 px sem mudança.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E042, E044, E050, E120
- **Status:** [ ]

### E139 — Mostrar sempre dois centavos nos valores em reais

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** 6 valores montados à mão perdem os centavos, e os cartões de dinheiro de /folha, /provisoes e /holerites arredondam o número animado.
- **Usuário percebe:** O desconto da folha aparece como "R$ 23.387,6", e o total do cartão, sem centavos, não bate com a tabela.
- **Evidência:** `src/pages/MovimentacoesPage.tsx:782`; `src/pages/ImportacaoPage.tsx:217`; `src/pages/PlanosSaudePage.tsx:505`; `src/pages/FolhaPage.tsx:42`; `src/pages/HoleritesPage.tsx:187` (trecho da primeira: `Number(p.salario_novo).toLocaleString('pt-BR')`). Contagem: 6 montagens manuais em 4 páginas (Movimentacoes 782, Importacao 217, PlanosSaude 505, 664 e 667, Pensoes 327), 1 formatador local sem centavos e 3 números animados de dinheiro sem decimals.
- **Mudança:** 1) Em Movimentacoes, Importacao e PlanosSaude, trocar a expressão inteira `x ? \`R$ ${Number(x).toLocaleString('pt-BR')}\` : '—'`por formatCurrency(x) de @/utils/format. Em PensoesPage:324-328, manter a parte do percentual e trocar o resto por formatCurrency(r.valor_fixo). 2) FolhaPage: apagar a função local formatCurrency (perto da linha 42) e importar a de @/utils/format. 3) FolhaPage:164, ProvisoesPage:270 e HoleritesPage:187: acrescentar decimals={2} ao AnimatedNumber, entre value e format. Contagens de pessoas continuam sem decimals. 4) Trocar as montagens que já dão 2 casas pela função única: ValesPage:277, ConveniosPage:224, SegurosVidaPage:415 (const fmt) e DescontosPage:157, esta com formatCurrency(v ?? 0) para manter R$ 0,00 no vazio. 5) Células de tabela com esses valores: whitespace-nowrap text-numeric text-right, e text-right no cabeçalho da mesma coluna. Efeito esperado: valor zero passa de traço para R$ 0,00 e valor ausente aparece como "—". 6) FolhaKPIs:49, depois da E012: acrescentar`decimals={format === formatCurrency ? 2 : 0}` ao AnimatedNumber. Colaboradores continua inteiro. O resto desse cartão é da E012.
- **Arquivos:** src/components/folha/FolhaKPIs.tsx, src/pages/MovimentacoesPage.tsx, src/pages/ImportacaoPage.tsx, src/pages/PlanosSaudePage.tsx, src/pages/PensoesPage.tsx, src/pages/FolhaPage.tsx, src/pages/ProvisoesPage.tsx, src/pages/HoleritesPage.tsx, src/pages/ValesPage.tsx, src/pages/ConveniosPage.tsx, src/pages/SegurosVidaPage.tsx, src/pages/DescontosPage.tsx
- **Aceite:** rg -n 'R\$ \$\{Number\(.*toLocaleString\(.pt-BR.\)\}' src/pages = 0 (hoje 6). rg -n 'minimumFractionDigits: 0 \}' src/pages/FolhaPage.tsx = 0 (hoje 1). rg -n 'AnimatedNumber value=\{kpi\.value\} format=' src/pages = 0 (hoje 3). rg -c 'decimals=' src/components/folha/FolhaKPIs.tsx = 1 (hoje sem resultado). Em 1366x768, todo valor em reais de /folha, /provisoes, /holerites, /movimentacoes e /planos-saude tem duas casas, numa linha só e sem corte. Em 375 nenhum cartão corta o valor.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** E012, E044, E089
- **Status:** [ ]

### E140 — Mostrar a competência em MM/AAAA

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** A competência sai como 2026-12 em cerca de 30 pontos de tela, 10 deles só nas páginas de folha, provisões, bancário, contabilidade e guias.
- **Usuário percebe:** O mês da folha aparece ao contrário ("2026-12") em uma tela e certo ("12/2026") em outra.
- **Evidência:** `src/pages/FolhaPage.tsx:212`; `src/pages/FolhaPage.tsx:180`; `src/pages/ProvisoesPage.tsx:466`; `src/pages/ValesPage.tsx:716`; `src/components/descontos/AdiantamentosTable.tsx:38` (trecho da primeira: `font-semibold">{f.competencia}</TableCell>`). Contagem: 10 ocorrências de {x.competencia} cru em FolhaPage, ProvisoesPage, FinanceiroBancarioPage, ContabilidadePage e components/obrigacoes, mais cerca de 20 em outros arquivos, e 1 campo de busca que exige AAAA-MM. 6 arquivos de teste esperam o formato antigo.
- **Mudança:** Aplicar formatCompetencia de @/utils/format só no texto exibido. value, chave, consulta, exportação e nome de arquivo seguem AAAA-MM. Pontos: FolhaPage 212, 246, 287; ProvisoesPage 466; FinanceiroBancarioPage 283; ContabilidadePage 159; FolhaCompliancePage 185 e 238; ValesPage 716; AdminOperacaoPage 287; DespesasPage 408; AdiantamentosTable 38 e 83; PortalFinanceiroTab 31 (já feita na E102: só conferir); EnviarParaFolhaDialog 107; GuiasTable 66; FgtsDigitalTable 87; DeclaracoesTable 47 e 103; FGTSDigitalDashboard 190; DistribuirHoleritesButton 130; MedidaIntegracoesCard 297 e 315; DescontosDisciplinaresPendentesCard 144 e 168; LancamentosDialog 113; CalculoFolhaWizard 142, 207 e 378. Cuidado: formatCompetencia devolve "—" se receber MM/AAAA. Onde o mesmo componente pode receber os dois formatos (CalculoFolhaWizard e DescontosDisciplinaresPendentesCard:144), usar /^\d{4}-\d{2}/.test(v) ? formatCompetencia(v) : v. Não mexer onde já chega MM/AAAA ou nome do mês: FolhaPagamentoPage, FolhaPipeline, FolhaAuditTimeline, ReabrirFolhaDialog, ObrigacoesFiscaisPage, DarfTab, GerarDctfWebDialog, EspelhosAssinadosPanel, HoleritesTab, FinanceiroResumoCards, PassivoTrabalhistaPage e FGTSDigitalDashboard 88, 105 e 163. Busca de /folha: dica passa a "Filtrar por competência (MM/AAAA)". Antes de chamar useFolha, converter MM/AAAA em AAAA-MM com /^(\d{2})\/(\d{4})$/ e aceitar também AAAA-MM. Células: whitespace-nowrap. Atualizar o texto esperado nos testes: em src/components/**tests**, PortalFinanceiroTab:46 (já atualizado na E102), GuiasTable:33-34, DeclaracoesTable:31, 32 e 62, MedidaIntegracoesCard:110, 112 e 236 (a linha 113 é número de lote e não muda) e DistribuirHoleritesButton:56; em src/pages/**tests**, DespesasEnviarFolha:137 e 156.
- **Arquivos:** src/pages/FolhaPage.tsx, ProvisoesPage.tsx, FinanceiroBancarioPage.tsx, ContabilidadePage.tsx, FolhaCompliancePage.tsx, ValesPage.tsx, AdminOperacaoPage.tsx, DespesasPage.tsx (todos em src/pages); em src/components, AdiantamentosTable, PortalFinanceiroTab, EnviarParaFolhaDialog, GuiasTable, FgtsDigitalTable, DeclaracoesTable, FGTSDigitalDashboard, DistribuirHoleritesButton, MedidaIntegracoesCard, DescontosDisciplinaresPendentesCard, LancamentosDialog, CalculoFolhaWizard; e os 6 testes citados
- **Aceite:** rg -n '\{[a-z]+\.competencia\}' src/pages/{Folha,Provisoes,FinanceiroBancario,Contabilidade}Page.tsx src/components/obrigacoes = 0 (hoje 10). rg -n 'AAAA-MM\)' src/pages/FolhaPage.tsx = 0 (hoje 1). Os 6 testes citados passam com o formato novo. Em 1366x768, nenhum texto visível de /folha, /provisoes, /descontos, /vales, /contabilidade, /financeiro-bancario e /obrigacoes-fiscais casa com \b20\d{2}-\d{2}\b. Digitar 12/2026 na busca de /folha acha a folha de dezembro, e 2026-12 continua achando.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E025
- **Status:** [ ]

### E141 — Mostrar datas em dd/mm/aaaa onde hoje sai AAAA-MM-DD

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** Mais de 20 pontos imprimem a data crua do banco, como 2026-12-23, em 20 arquivos de tela.
- **Usuário percebe:** A data de admissão, da despesa ou do reajuste aparece ao contrário, no formato de computador, e em Despesas ainda quebra em duas linhas.
- **Evidência:** `src/pages/DespesasPage.tsx:401`; `src/pages/MovimentacoesPage.tsx:603`; `src/pages/ColaboradorDetalhesPage.tsx:311`; `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx:147` (trecho da primeira: `<TableCell className="text-xs">{d.data_despesa}</TableCell>`). Contagem: 4 células inteiras com a data crua (evidências) e mais cerca de 20 trechos dentro de frase, período ou selo, nos arquivos listados. 9 arquivos de teste esperam o formato antigo.
- **Mudança:** Trocar {x.data} por {formatDate(x.data)} de @/utils/format, que não recua um dia por fuso e devolve "—" no vazio. Remover o || '—' ou || '-' que sobrar. Pontos: DespesasPage 401; SindicatosPage 196 (texto livre: formatar só se casar com /^\d{4}-\d{2}-\d{2}/, senão mostrar como está); MovimentacoesPage 603 e 784; ColaboradorDetalhesPage 311 e também 252, que é o PDF da ficha, lido por gente; FeriasForm 260; NovaProgramacaoDialog 129; AssinarAvisoDialog 57; dashboard/AnalyticsSection 176; HistoricoSalarialTab 147; HistoricoContratosTab 160; AquisitivosTab 35 e 37; DocumentosPessoaisTab 290 e 291; ComplianceTab 49; ExperienciaTab 94; DocumentosPessoaisCard 328 e 331; ASOTab 184 e 185; EstrangeiroTab 95; EstagiarioTab 121 (sem data final, manter '...'); ImportarAFDTDialog 210; PontoInconsistencyPanel 193 e 311 (o campo também recebe o texto 'Alertas IA': formatar só se casar com /^\d{4}-\d{2}-\d{2}$/). Células de tabela só com data ganham whitespace-nowrap tabular-nums. Não tocar em value de input type="date", consulta, planilha exportada ou nome de arquivo. Não tocar em FeriasActions:53, porque esse texto é gravado no banco. Os quadros de evento do eSocial (components/esocial) ficam fora. Atualizar o texto esperado em src/components/**tests**: ASOTab, HistoricoSalarialTab, HistoricoContratosTab, DocumentosPessoaisTab, ExperienciaTab, ComplianceTab, AquisitivosTab, NovaProgramacaoDialog e AssinarAvisoDialog. O período de /faltas é da E024 e competências são da E140.
- **Arquivos:** src/pages/DespesasPage.tsx, SindicatosPage.tsx, MovimentacoesPage.tsx, ColaboradorDetalhesPage.tsx; em src/components: FeriasForm, NovaProgramacaoDialog, AssinarAvisoDialog, dashboard/AnalyticsSection, ImportarAFDTDialog, PontoInconsistencyPanel e os 10 arquivos citados de colaborador-detalhes; os 9 testes citados
- **Aceite:** rg -n '\{(d\.data_despesa|t\.data_vigencia|h\.data_vigencia|colaborador\.data_admissao)\}' src -g '_.tsx' -g '!_.test.tsx' = 0 (hoje 4). Os 9 testes citados passam com o formato novo. Em 1366x768, nenhum texto visível de /despesas, /movimentacoes, /sindicatos, /ferias e das abas de /colaboradores/:id casa com \b\d{4}-\d{2}-\d{2}\b. O dia exibido é o mesmo gravado no banco. A data fica numa linha só.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E024, E025
- **Status:** [ ]

### E142 — Mostrar a situação em português e na cor certa pelo StatusBadge

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** 9 telas têm mapa próprio de cor de situação, cerca de 30 selos imprimem o valor cru do banco e 3 pintam qualquer situação de verde.
- **Usuário percebe:** Aparece "em_analise" ou "concluido" na tela, e um registro com erro pode surgir em verde, como se estivesse certo.
- **Evidência:** `src/pages/CanalEticaPage.tsx:229`; `src/components/obrigacoes/DeclaracoesTable.tsx:49`; `src/components/obrigacoes/DeclaracoesTable.tsx:109`; `src/components/esocial/tabs.tsx:102`; `src/pages/FinanceiroBancarioPage.tsx:520`; `src/components/ui/status-badge.tsx:70` (trecho da primeira: `{r.status || 'pendente'}</Badge>`). Contagem: 10 ocorrências de statusColor(s) no código, 9 a remover (a de WorkforceHealthScore:64 não é situação). Cerca de 30 selos crus. 3 StatusBadge com variant="success" fixo. 15 situações hoje no statusConfig. 7 arquivos de teste esperam o texto cru.
- **Mudança:** A) status-badge.tsx. Completar statusConfig por cor. Verde (success): ativa, aprovada, vigente, concluido, concluida, pago, quitado, reembolsada, resolvido, realizado, efetivado, assinado, assinada, publicado, conciliado, contabilizado, transmitido, transmitida, entregue, sucesso, processado, processada, processado_com_sucesso ('Processado'), confirmada, validado, validada, gozado. Azul (info): enviado, enviada, gerado, gerada, calculado, planejado, planejada, em_andamento, em_curso, em_aquisicao ('Em aquisição'), em_processamento, revisando, agendado, confirmado, respondido, programada, em_gozo, aprovado_gestor ('Aprovado pelo gestor'), aprovado_rh ('Aprovado pelo RH'), aprovado_financeiro ('Aprovado pelo financeiro'), integrado_folha ('Na folha'), simulado ('Simulado (teste)'). Amarelo (warning): em_analise ('Em análise'), aberto, solicitada, suspenso, manutencao, vencendo, aguardando_inicio ('Aguardando início'). Vermelho (destructive): rejeitada, recusado, recusada, erro, falhou, vencido, vencida, estornado, faltou. Neutro: cancelado, cancelada, arquivado, encerrado, encerrada, finalizado, utilizado, pausado, inativa, desativado, expirado. Rótulos com acento e só a inicial maiúscula. Situação fora do mapa: trocar _ por espaço, inicial maiúscula, cor neutra, nunca 'pendente'. Acrescentar duas props opcionais: label (troca o texto) e tom (StatusVariant que vence a cor do mapa). O comportamento de variant não muda. B) Remover os 9 mapas locais e usar <StatusBadge status={x}> em DespesasPage, AdminAgendamentoExamesPage, CanalEticaPage, LGPDPage, CanalContabilidadePage, AfastamentoTable, FgtsDigitalTable, GuiasTable e DeclaracoesTable. Em AfastamentoTable, ativo recebe tom='info', como hoje. Em FGTS, passar label 'Calculada (não transmitida)' para calculada e gerada. Guia vencida usa status='vencida'. Situação nula em FGTS e guias continua '—'. C) Trocar os selos crus: AdminExtintoresPage 487, AdminClinicasPartnersPage 519 (labels Ativa, Inativa, Suspensa), EmprestimosTable 79, FeriasColetivasTab 152, AquisitivosTab 43, AfastamentosTab 81, ExperienciaTab 125, SSTDocumentosTecnicosTab 211 e 280, SSTResumoTab 105, ProvisoesPage 485 e 538, ComunicacaoInternaPage 585, SegurosVidaPage 857, ValesPage 722, AdminEpisFichasPage 412, ColaboradorDetalhesPage 306 (já trocado por ColaboradorStatus na E086: só conferir), AdminRegimentoInternoPage 516, AdiantamentosTable 50, AdmissaoChecklist 132, ListaEscalas 194, DialogoDetalhesEscala 142, LogsIntegracoesTab 63, GerarPgrButton 138. Em MedidaWorkflowTimeline 104, trocar o selo por dois StatusBadge size="sm" com a seta entre eles. Apagar as funções e mapas de cor que ficarem sem uso. D) eSocial: em tabs.tsx:102, tabs.tsx:450 e ESocialPage:642, passar tom no lugar de variant: enviado, sucesso, transmitido e processado_com_sucesso → 'success'; erro → 'error'; simulado e processando → 'info'; demais → 'warning'. A função statusVariant (ESocialPage:175) é a fonte única e é passada também ao ESocialLogsTab. statusIcon segue a mesma regra. E) Tirar variant="success" de FinanceiroBancarioPage 520 e 563 e ContabilidadePage 300. F) "Ativo" sempre verde pelo StatusBadge: ConveniosPage 334 e 481, ValesPage 410, PensoesPage 331, SegurosVidaPage 854, LotacoesPage 189, CentrosCustoPage 180, LocaisTrabalhoPage 214, DepartamentosPage 135, CargosPage 222. G) DeclaracoesTable:109: emoji → CheckCircle h-4 w-4 text-success com o texto "Disponível". H) Testes a atualizar para o rótulo novo: AquisitivosTab:72-73, LogsIntegracoesTab:101-102, AfastamentoTable:103, DeclaracoesTable:37-38, MedidaWorkflowTimeline:106, SSTResumoTab:37 (todos em src/components/**tests**) e src/components/sst/**tests**/SSTDocumentosTecnicosTab.test.tsx:77. Fora: selos próprios como DesligamentoStatusBadge e tudo de /avaliacao.
- **Arquivos:** src/components/ui/status-badge.tsx e seu teste, os arquivos citados nos itens B a G e os 7 testes do item H
- **Aceite:** rg -n '\bstatusColors?\b\s*[:=]' src -g '*.tsx' = 1, só WorkforceHealthScore (hoje 10). rg -n "'default' : 'destructive'" src/components/esocial/tabs.tsx = 0 (hoje 1). rg -n '\|\| statusColors\.pendente|✅' src/components/obrigacoes/DeclaracoesTable.tsx = 0 (hoje 3). rg -n 'StatusBadge.*variant="success"' src/pages/FinanceiroBancarioPage.tsx src/pages/ContabilidadePage.tsx = 0 (hoje 3). Os testes do item H passam. npm run verificar:layout e npm run verificar:tipografia passam. Em 1366x768, nenhuma situação com underline, toda em maiúsculas ou sem acento em /canal-etica, /descontos, /despesas, /provisoes, /esocial e /colaboradores/:id. Registro com erro nunca aparece verde, e envio simulado do eSocial não aparece vermelho.
- **Impacto:** A · **Esforço:** G · **Risco:** M
- **Depende de:** E025, E042, E043, E044, E064, E113
- **Status:** [ ]

### E143 — Dar rótulo em português a tipo, categoria e prioridade nas tabelas

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** Mais de 20 colunas mostram o código do banco, como doenca_ocupacional ou cracha, e o cartão de férias mostra o identificador interno do colaborador.
- **Usuário percebe:** A tabela mostra "Discriminacao" ou "alimentacao" sem acento, e no pagamento de férias aparece um código no lugar do nome da pessoa.
- **Evidência:** `src/pages/CanalEticaPage.tsx:224`; `src/pages/ControleAcessoPage.tsx:240`; `src/pages/JornadasPage.tsx:285`; `src/pages/AdminCatPage.tsx:457`; `src/components/ferias/FeriasAlertasPagamentoCard.tsx:84`; `src/components/ferias/FeriasAlertasPagamentoCard.tsx:120` (trecho da primeira: `<TableCell className="capitalize">{r.categoria}</TableCell>`). Contagem: Cerca de 25 pontos em 22 arquivos, 4 deles em Jornadas, Controle de Acesso, Feriados e Escalas. Mais 7 textos técnicos em 3 arquivos de férias.
- **Mudança:** 1) Criar src/constants/rotulos.ts com ROTULOS e rotulo(valor?: string | null, vazio = '—'). A função procura a chave exata, depois em minúsculas. Sem correspondência, troca _ por espaço e põe só a inicial maiúscula. Mover para lá o ROTULO_TIPO de CustoBeneficiosPorTipo.tsx (8 chaves) e importá-lo de volta. Usar os textos que já existem nos selects de cada tela: assedio Assédio, discriminacao Discriminação, conflito_interesse Conflito de interesse, seguranca Segurança, alimentacao Alimentação, farmacia Farmácia, educacao Educação, saude Saúde, odontologico Odontológico, alimenticia Alimentícia, doenca_grave Doença grave, media Média, critica Crítica, tipico Típico, trajeto Trajeto, doenca_ocupacional Doença ocupacional, cracha Crachá, qrcode QR Code, nfc NFC, padrao Padrão, flexivel Flexível, periodico Periódico, retorno_trabalho Retorno ao trabalho, mudanca_funcao Mudança de função, VA Vale alimentação, VR Vale refeição, INSERT Inclusão, UPDATE Alteração, DELETE Exclusão, EXECUTE_CALC Cálculo. Tipos de afastamento continuam em tiposAfastamento.ts. 2) Envolver só o texto exibido em rotulo(...) e tirar a classe capitalize: CanalEticaPage 224, 226 e 270; ConveniosPage 331; ValesPage 405; PlanosSaudePage 502; PensoesPage 322; SegurosVidaPage 843; BeneficiosPage 171; BeneficiosDashboard 24 (name do gráfico); BeneficioFormPage 129 (label); PromoBrindesPage 255; ComunicacaoInternaPage 580 e 588; AuditoriaPage 242 e 323; SSTExamesTab 124; AdminAsoWorkflowPage 261 e 307; AdminCatPage 457; ControleAcessoPage 240; JornadasPage 285; EscalasPage 278; FeriadosPage 201; WorkflowsPage 400; ContabilidadePage 334 e 335; NotificacoesPage 429; DespesasPage 392 (tipoLabels[...] || rotulo(d.tipo)) e 395 (categoria). Valor, filtro e exportação seguem com o código. As outras abas de auditoria (components/admin e ponto) não mudam: os testes delas esperam INSERT, UPDATE e DELETE. 3) Férias: FeriasAlertasPagamentoCard recebe a prop opcional nomesColaboradores?: Record<string, string>, e a linha 84 mostra nomesColaboradores?.[row.colaborador_id] ?? 'Colaborador não encontrado'. FeriasPage monta esse mapa (id → nome_completo) com a mesma consulta de DespesasPage:100-102 (colaboradorService.list, chave ['colaboradores', empresaAtual?.id]) e o passa na linha 357. Não usar useColaboradores no cartão: ele é paginado e o teste do cartão não o simula. Linha 102 'timestamp' → 'data e hora'. Linha 112 'Ex.: 3540.50' → 'Ex.: 3540,50'. Linha 120 → 'Cole o endereço do comprovante'. FeriasPage 229 → 'Ex.: 5000,00'. FeriasReconciliacaoHistoricoCard 46 → 'A conferência automática roda todo dia às 03:15.' e 56 → 'Sem conferência recente. Avise o suporte.' Os dois campos de valor são type="number" e já entregam ponto ao código, então a leitura não muda. Situação fica na E142.
- **Arquivos:** src/constants/rotulos.ts (novo) e teste, src/components/beneficios/CustoBeneficiosPorTipo.tsx, as páginas e componentes citados, src/components/ferias/FeriasAlertasPagamentoCard.tsx, src/components/ferias/FeriasReconciliacaoHistoricoCard.tsx, src/pages/FeriasPage.tsx
- **Aceite:** rg -n "\{(j\.tipo|r\.metodo|f\.tipo|r\.tipo \|\| '-')\}" src/pages/{Jornadas,ControleAcesso,Feriados,Escalas}Page.tsx = 0 (hoje 4). rg -n 'storage://|Colaborador: \{row\.colaborador_id\}' src/components/ferias/FeriasAlertasPagamentoCard.tsx = 0 (hoje 2). Teste novo: rotulo('doenca_ocupacional') = 'Doença ocupacional', rotulo('novo_valor') = 'Novo valor', rotulo(null) = '—'. O teste de FeriasAlertasPagamentoCard segue verde. Em 1366x768, nenhuma coluna de tipo, categoria ou prioridade das rotas citadas mostra underline ou palavra sem acento.
- **Impacto:** A · **Esforço:** G · **Risco:** B
- **Depende de:** E025, E142
- **Status:** [ ]

### E144 — Mostrar seguradora e apólice no lugar do código interno do seguro

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** Em Seguros de Vida, aba Colaboradores, a coluna Seguro imprime o código interno do registro em 3 de 3 linhas ('seguro-vida-1').
- **Usuário percebe:** Dá para saber em qual seguradora e apólice cada pessoa está.
- **Evidência:** `src/pages/SegurosVidaPage.tsx:695`; `src/pages/SegurosVidaPage.tsx:641` (trecho da primeira: `<TableCell>{v.seguro_vida_id}</TableCell>`). Contagem: 1 coluna, 3 de 3 linhas. A janela 'Vincular ao Seguro', na mesma aba, já mostra seguradora e apólice para o mesmo seguro.
- **Mudança:** Em src/pages/SegurosVidaPage.tsx:
  1. Perto de `fmt` (L415), criar `nomeDoSeguro(id: string | null)`: procura o seguro em `data`, a lista de apólices que a tela já carrega (L203), e devolve `Seguradora · nº da apólice`. Sem número: `Seguradora · sem número`. Sem correspondência: '—'.
  2. L695: `<TableCell>{v.seguro_vida_id}</TableCell>` → `<TableCell><span className="block max-w-xs truncate" title={nomeDoSeguro(v.seguro_vida_id)}>{nomeDoSeguro(v.seguro_vida_id)}</span></TableCell>`.
     Não criar consulta nova. Não mudar as abas Apólices e Sinistros.
  3. No teste da página, fazer `segurosColaboradoresService.listar` devolver um vínculo com `seguro_vida_id: 'seg-1'`, abrir a aba Colaboradores com `fireEvent.mouseDown` (a aba não abre com fireEvent.click) e conferir 'Seguradora A · AP-1'.
- **Arquivos:** src/pages/SegurosVidaPage.tsx; src/pages/**tests**/SegurosVidaPage.test.tsx
- **Aceite:** `rg -nF '<TableCell>{v.seguro_vida_id}</TableCell>' src/pages/SegurosVidaPage.tsx` = 0 (hoje 1). No modo demonstração, em /seguros-vida, aba Colaboradores, a primeira linha mostra 'Porto Seguro Vida · AP-2026-0001' e nenhuma mostra 'seguro-vida-'. O teste da página passa, com o caso novo.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E145 — Aplicar a máscara de CPF nos 9 campos sem formatação

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** 9 dos 12 campos de CPF usam um campo comum, sem pontos nem traço, embora exista o componente CPFInput.
- **Usuário percebe:** O exemplo mostra 000.000.000-00, mas o CPF digitado fica uma fila de 11 números, difícil de conferir.
- **Evidência:** `src/components/admissoes/NovaAdmissaoDialog.tsx:306`; `src/components/colaborador-detalhes/DependentesTab.tsx:114`; `src/components/medidas-disciplinares/MedidaFormFields.tsx:187`; `src/pages/CalculadoraRescisaoPage.tsx:616`; `src/pages/PensoesPage.tsx:221`; `src/hooks/usePiiMask.ts:17` (trecho da primeira: `handleChange('cpf', e.target.value);`). Contagem: 9 de 12 campos: NovaAdmissaoDialog, DependentesTab, MedidaFormFields (2), CandidatoFormDialog, CalculadoraRescisaoPage, PensoesPage, PlanosSaudePage:101, SegurosVidaPage:106. Os 3 que já formatam: ColaboradorFormPage, ContratacaoPage e AssinarContratoPage. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** 1) cpf-input.tsx: aceitar e repassar ao Input as props opcionais aria-invalid e aria-describedby, fixar inputMode="numeric" e cortar o valor enviado em 11 dígitos (raw = e.target.value.replace(/\D/g, '').slice(0, 11)), porque hoje dígitos a mais passam para onChange. 2) Trocar <Input> por <CPFInput> nos 9 campos, mantendo id e className. onChange passa a receber a string só com dígitos: onChange={(v) => ...}. Em NovaAdmissaoDialog manter o setErroCpf(null) e as props de erro. Em CandidatoFormDialog:150 usar trocar('cpf', v === '' ? null : v) e tirar soDigitos do import, que fica sem uso. 3) O valor gravado passa a ser sempre 11 dígitos, então as telas que o mostram precisam formatar. Em PensoesPage:321, DependentesTab:184, PlanosSaudePage:143 e SegurosVidaPage:144, trocar pii.cpf(x) por (pii.canViewPii ? formatarCpfDigitacao(x) : pii.cpf(x)), com formatarCpfDigitacao de @/lib/masks. Não mudar usePiiMask.ts: o mesmo método alimenta o arquivo contábil exportado (RelatorioContabilDialog) e a mudança alteraria o arquivo. 4) MedidasTable 166 e 171 (testemunhas) e rescisaoPDF.ts:167 (form.cpf ? formatarCpfDigitacao(form.cpf) : '—'). Registros antigos com pontos continuam certos, pois a função remove a pontuação antes. Não alterar banco nem registros já gravados.
- **Arquivos:** src/components/ui/cpf-input.tsx, src/components/admissoes/NovaAdmissaoDialog.tsx, src/components/colaborador-detalhes/DependentesTab.tsx, src/components/medidas-disciplinares/MedidaFormFields.tsx, src/components/medidas-disciplinares/MedidasTable.tsx, src/components/recrutamento/CandidatoFormDialog.tsx, src/pages/CalculadoraRescisaoPage.tsx, src/pages/PensoesPage.tsx, src/pages/PlanosSaudePage.tsx, src/pages/SegurosVidaPage.tsx, src/utils/rescisaoPDF.ts
- **Aceite:** rg -o '<CPFInput' nos 8 arquivos dos campos (4 componentes e 4 páginas, sem cpf-input.tsx) soma 9 (hoje 0). git diff não mostra src/hooks/usePiiMask.ts. Os testes CPFInput, NovaAdmissaoDialog, CandidatoFormDialog, DependentesTab e PensoesPage seguem verdes. npm run verificar:layout e npm run verificar:tipografia passam. Digitar 12345678901 em cada campo mostra 123.456.789-01 em 1366x768 e 375, e o valor enviado tem 11 dígitos. Tabelas de /pensoes e dependentes, testemunhas em /medidas-disciplinares e PDF da rescisão mostram 000.000.000-00. Perfil sem permissão continua vendo o CPF mascarado.
- **Impacto:** A · **Esforço:** M · **Risco:** M
- **Depende de:** E120
- **Status:** [ ]

### E146 — Mostrar o sinal de menos em saldos negativos abaixo de 1 hora

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Correção
- **Problema:** A função que escreve as horas perde o sinal entre -1 e -59 minutos, e -15 minutos sai como 0h15.
- **Usuário percebe:** No cartão "Saldos negativos", uma pessoa que deve 15 minutos aparece com "0h15", como se tivesse crédito.
- **Evidência:** `src/components/horas-extras/horasExtrasComum.ts:244`; `src/components/horas-extras/horasExtrasComum.ts:246` (trecho da primeira: `const h = Math.trunc(totalMinutos / 60);`). Contagem: 1 função compartilhada por /banco-horas, /horas-extras e exportação. 1 de 3 linhas do cartão sai sem sinal.
- **Mudança:** Em formatarHoras, separar o sinal: const sinal = totalMinutos < 0 ? '-' : ''; const absoluto = Math.abs(totalMinutos); const h = Math.trunc(absoluto / 60); const m = absoluto % 60; return `${sinal}${h}h${String(m).padStart(2, '0')}`. Usar o hífen comum '-', porque a mesma função alimenta o CSV e os testes atuais esperam '-12h30' e '-6h00'. Não editar os testes existentes. Acrescentar 1 teste em src/components/**tests**/BancoHorasComum.test.ts: formatarHorasBanco(-0.25) = '-0h15'.
- **Arquivos:** src/components/horas-extras/horasExtrasComum.ts, src/components/**tests**/BancoHorasComum.test.ts
- **Aceite:** rg -n 'Math.trunc\(totalMinutos / 60\)' src/components/horas-extras/horasExtrasComum.ts = 0 (hoje 1). O teste novo passa e os atuais (BancoHorasComum.test.ts:90 e BancoHorasExtrato.test.tsx:141) seguem verdes sem edição. Em /banco-horas a 1366x768, as 3 linhas do cartão "Saldos negativos" têm sinal de menos. Saldo zero continua 0h00, sem sinal.
- **Impacto:** A · **Esforço:** P · **Risco:** B
- **Depende de:** —
- **Status:** [ ]

### E147 — Usar o mesmo nome no menu, no título da tela e na aba do navegador

- **Onda:** 9 Responsivo, textos e formatos
- **Tipo:** Padronização
- **Problema:** 46 telas do menu têm título ou nome de aba diferente do nome do menu, e /descontos chega a ter três nomes.
- **Usuário percebe:** A pessoa clica em "Descontos & Consignados", a página diz "Hub de Descontos Estratégicos" e a aba do navegador diz "Saúde Financeira".
- **Evidência:** `src/components/layout/AppSidebar.tsx:181`; `src/pages/DescontosPage.tsx:169`; `src/pages/DescontosPage.tsx:165`; `src/components/layout/AppSidebar.tsx:125`; `src/pages/PremiacoesPage.tsx:408`; `src/pages/DespesasPage.tsx:202` (trecho da primeira: `label: 'Descontos & Consignados', path: '/descontos'`). Contagem: 46 telas divergentes ao comparar os títulos escritos em PageTitle e PageLayout com o menu, sem contar /avaliacao, /ponto, /dashboard e o segundo item de /sst. 5 delas têm o título certo num caso e outro no principal ou na aba: /movimentacoes, /times, /jornadas, /faltas e /onboarding.
- **Mudança:** O nome do menu é o oficial. 1) No menu, corrigir 8 rótulos, sem mudar ordem nem rota: 'Premiações 10/10' → 'Premiações', 'Canal Ética' → 'Canal de Ética', 'Controle Acesso' → 'Controle de Acesso', 'Pesquisas Clima' → 'Pesquisas de Clima', 'Gerador Docs' → 'Gerador de Documentos', 'Comunicação' → 'Comunicação Interna', 'Compliance Folha' → 'Compliance da Folha', 'Diagnóstico Migração' → 'Diagnóstico da Migração'. A trilha (Breadcrumbs.tsx) usa esses mesmos nomes. 2) Em cada tela, PageTitle title e todo PageLayout title recebem exatamente o rótulo do menu, inclusive nos retornos de erro e carregamento. Quando o título antigo trazia informação útil, ela vai para a description (exemplo: 'Equipamentos de Proteção Individual' na descrição de EPIs). Telas (41): /afastamentos, /admin/sst/agendamentos, /assinaturas, /assistente-ia, /backup, /financeiro-bancario, /beneficios, /cargos-salarios, /admin/sst/clinicas, /controle-acesso, /descontos, /despesas, /epis, /escalas, /exames, /governanca-dados, /holerites, /admin/idempotencia, /importacao, /lgpd, /portal, /admin/operacao, /administracao-papeis, /pesquisas-clima, /planos-saude, /premiacoes, /provisoes, /recrutamento, /medidas-disciplinares/analytics, /relatorios, /calculadora-rescisao, /rubricas, /sst (usar 'SST'), /admin/security, /workflows, /esocial, /movimentacoes, /times, /jornadas, /faltas e /onboarding (manter o undefined quando os kits estão abertos). 3) Tirar o '10/10' de RecrutamentoPage:459 (descrição) e AfastamentosPage:295 (item de menu do PDF), e trocar DescontosPage:176 por 'Saúde financeira da equipe'. 4) Criar src/components/layout/**tests**/nomes-menu.test.ts, que lê AppSidebar, as rotas de App.tsx e os títulos literais de PageTitle e PageLayout de cada página e falha se um divergir. Exceções: /dashboard, /ponto (saudação) e /avaliacao. Rota com dois itens no menu aceita qualquer um dos dois. Página sem título literal é ignorada. Se a E058 ou a E059 tiver criado título diferente, corrigi-lo aqui. 5) Trocar /Hub de Premiações/i por /Premiações/i em e2e/authenticated/premiacoes-auditoria.spec.ts:9. 6) Rodar npm run inventario:rotas e commitar o que ele gerar: o rótulo do menu está em inventario/estado/rotas.json e o CI reprova se ficar velho.
- **Arquivos:** src/components/layout/AppSidebar.tsx, src/components/layout/Breadcrumbs.tsx, as 41 páginas em src/pages das rotas listadas, src/components/layout/**tests**/nomes-menu.test.ts (novo), e2e/authenticated/premiacoes-auditoria.spec.ts, inventario/ (gerado pelo comando)
- **Aceite:** rg -n '10/10' src/components/layout/AppSidebar.tsx src/pages/{Premiacoes,Descontos,Recrutamento,Afastamentos}Page.tsx = 0 (hoje 5). O teste nomes-menu passa com 0 divergências (antes da mudança acusa as 46). node --test scripts/tests/inventario-*.test.mjs passa. Em 1366x768, menu, título da página e aba do navegador são iguais em /descontos, /premiacoes, /despesas, /esocial, /jornadas e /calculadora-rescisao, e nenhum dos 8 rótulos do menu quebra linha. Em 375 nenhum título novo estoura a largura.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E057, E058, E059, E126
- **Status:** [ ]

## Onda 10 — Blindagem

### E148 — Fazer o verificador de tipografia reprovar tamanho fora da escala

- **Onda:** 10 Blindagem
- **Tipo:** Correção
- **Problema:** O verificador diz que a escala está em conformidade, mas tem 0 regras de tamanho, e 2.388 textos abaixo de 12 px passam hoje.
- **Usuário percebe:** Sem essa trava, as letras miúdas corrigidas nas etapas anteriores voltam aos poucos nas próximas telas.
- **Evidência:** `scripts/verificar-tipografia.mjs:121`; `scripts/verificar-tipografia.mjs:74`; `.github/workflows/ci.yml:496`; `package.json:45` (trecho da primeira: `famílias oficiais, escala e valores numéricos em conformidade`). Contagem: 0 regras de tamanho. 2.388 text-[menos de 12px] em 431 arquivos, 79 fontSize abaixo de 12 em 20 arquivos e 63 textos de 30 px ou mais, medidos antes das etapas de limpeza. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Criar scripts/estilo-catraca.mjs com as regras e a função pura contarEstilo(texto, caminho), sem efeito ao importar. O verificar-tipografia.mjs roda e encerra o processo ao ser importado, por isso a função não pode ficar nele. Em scripts/verificar-tipografia.mjs, importar esse módulo e acrescentar uma catraca com teto por arquivo, lida de scripts/.estilo-baseline.json (novo), no modelo de scripts/ratchet-any.mjs. Quatro regras sobre src/**/*.{ts,tsx}, sem testes e sem mocks: 1) minusculo: text-[N px] com N menor que 12. 2) fonte-grafico: fontSize menor que 12, fora de arquivos de PDF (/pdf/i no caminho). 3) solto: qualquer outro text-[Npx] ou text-[Nrem]. 4) grande: text-3xl ou maior, fora de LoginPage, DesignSystemPage e páginas públicas de assinatura e verificação. Regra: contagem do arquivo maior que o teto = erro com arquivo, regra, teto e valor atual. Arquivo fora da lista tem teto 0. Contagem menor não falha, só avisa. Opção --write grava a contagem atual e se recusa a subir teto que já existe. Gerar o arquivo no momento da execução, já com as etapas de limpeza prontas. Os arquivos de /avaliacao entram congelados na contagem que tiverem, sem edição. Cada erro entra na lista erros, que já é impressa com 'x ' no começo, porque é assim que inventario-tipografia.test.mjs lê a saída. Acrescentar nesse teste um caso que importa contarEstilo, passa um texto com text-[10px] e espera 1 ocorrência de minusculo. O CI já executa esse teste, então não tocar em .github nem em package.json (os dois exigem o dono). Não ampliar MARCADOR_NUMERICO.
- **Arquivos:** scripts/estilo-catraca.mjs (novo), scripts/verificar-tipografia.mjs, scripts/.estilo-baseline.json (novo), scripts/tests/inventario-tipografia.test.mjs
- **Aceite:** Inserir text-[10px] em um componente faz npm run verificar:tipografia sair com código 1 e node --test scripts/tests/inventario-tipografia.test.mjs falhar (hoje os dois passam). Desfeita a inserção, ambos passam. npm run verificar:layout passa. git diff não mostra nada em .github, package.json ou src.
- **Impacto:** A · **Esforço:** M · **Risco:** B
- **Depende de:** E044, E060, E061, E063, E064, E065, E066, E067, E068, E069, E070, E071, E072
- **Status:** [ ]

### E149 — Barrar cor crua nova com a mesma catraca do verificador

- **Onda:** 10 Blindagem
- **Tipo:** Padronização
- **Problema:** Nada impede cor fora dos tokens, e o código tem 446 classes de cor crua do Tailwind, 371 hexadecimais e 115 rgb().
- **Usuário percebe:** Telas novas nascem com verdes, azuis e cinzas diferentes do resto e ficam ilegíveis no tema escuro.
- **Evidência:** `src/pages/HoleritesPage.tsx:172`; `src/pages/ProvisoesPage.tsx:247`; `src/components/ui/info-tooltip.tsx:57`; `src/components/ui/cep-input.tsx:100`; `scripts/verificar-tipografia.mjs:121` (trecho da primeira: `gradient: 'from-emerald-500 to-teal-500'`). Contagem: Medido hoje em src, sem testes: 446 classes de cor crua do Tailwind, 371 hexadecimais (sem mocks), 115 rgb() ou rgba() e 58 text-white. As etapas de cor reduzem esses números antes desta. **NÃO VERIFICADO VISUALMENTE.**
- **Mudança:** Reaproveitar a catraca por arquivo da E148, no mesmo módulo scripts/estilo-catraca.mjs e no mesmo scripts/.estilo-baseline.json, com 4 regras novas: 1) cor-tailwind: (bg|text|border|from|to|via|ring|fill|stroke|divide|shadow|outline|accent)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-NN(N). 2) cor-hex: # seguido de 3 ou 6 dígitos hexadecimais. 3) cor-rgb: rgb( ou rgba( com número. 4) texto-branco: text-white. Isentar, com comentário do motivo: arquivos de PDF, src/services/contratacaoService.ts (e-mail), src/main.tsx (tela antes do CSS), o arquivo da paleta única criado na E055, testes e mocks. Ignorar linhas que são só comentário. Teto = contagem no momento da execução. O --write aceita criar regra que ainda não existe no arquivo de tetos, mas continua recusando subir teto existente. Arquivo novo tem teto 0. /avaliacao entra congelada, sem edição. A mensagem de erro indica o token a usar (exemplo: 'use text-success, bg-info/10 ou border-border'). Acrescentar em scripts/tests/inventario-tipografia.test.mjs um caso de contagem por regra. Esta etapa não troca nenhuma cor. Não tocar em .github nem em package.json.
- **Arquivos:** scripts/estilo-catraca.mjs, scripts/verificar-tipografia.mjs, scripts/.estilo-baseline.json, scripts/tests/inventario-tipografia.test.mjs
- **Aceite:** Inserir bg-emerald-500 em um componente faz npm run verificar:tipografia sair com código 1 e node --test scripts/tests/inventario-tipografia.test.mjs falhar (hoje os dois passam). O mesmo vale para #ff0000, rgb(255 0 0) e text-white. Desfeita a inserção, ambos passam. npm run verificar:layout passa. git diff não mostra nada em .github, package.json ou src.
- **Impacto:** M · **Esforço:** M · **Risco:** B
- **Depende de:** E055, E076, E077, E148
- **Status:** [ ]

### E150 — Atualizar a vitrine /design-system para os tokens em vigor

- **Onda:** 10 Blindagem
- **Tipo:** Padronização
- **Problema:** A referência visual tem 2 títulos principais, amostras de 30 e 36 px que o sistema não usa e o nome de outro produto.
- **Usuário percebe:** Quem abre a página de referência vê "Task Gifts" e aprende tamanhos de letra que nenhuma tela deveria usar.
- **Evidência:** `src/pages/DesignSystemPage.tsx:81`; `src/pages/DesignSystemPage.tsx:82`; `src/pages/DesignSystemPage.tsx:134`; `src/pages/DesignSystemPage.tsx:135`; `src/components/ui/button.tsx:24` (trecho da primeira: `text-3xl font-display font-bold tracking-tight">Design System`). Contagem: 4 linhas fora do padrão na vitrine (81, 82, 134, 135), 2 h1 no conteúdo e 1 variante de botão com o token de texto errado, usada também em 2 janelas.
- **Mudança:** 1) Linha 81: h1 com className="text-h1". 2) Linha 82: "Departamento Pessoal: guia visual". 3) Dentro do CardContent da seção Tipografia (linhas 132 a 147): apagar os dois blocos de exemplo, Display e Body, e pôr uma amostra por papel, todas em <p>, cada uma com nome, tamanho e uso em português: text-display (30 px, só vitrine e login), text-h1 (24), text-h3 (18), text-heading (16), text-body (14), text-control (14), text-caption (12), text-label (12), text-overline (12), text-badge (12), text-data (24). Usar frase em português no lugar de "The quick brown fox". 4) button.tsx:24, variante gradient-success: text-success-foreground → text-primary-foreground, porque o fundo é o limão da marca. Depois da E053 os dois tokens têm a mesma cor, então o visual não muda: é só o token certo para o fundo. O nome da variante não muda. Conferir as 2 janelas que a usam: CentralAjustesDetalhesDialog:287 e PendenciasDetailDialog:171. As amostras de sombra inexistente já saem na E048.
- **Arquivos:** src/pages/DesignSystemPage.tsx, src/components/ui/button.tsx
- **Aceite:** rg -n 'text-3xl|text-4xl|Task Gifts' src/pages/DesignSystemPage.tsx = 0 (hoje 4). rg -n 'to-primary-glow text-success-foreground' src/components/ui/button.tsx = 0 (hoje 1). npm run verificar:layout e npm run verificar:tipografia passam. Em 1366x768, /design-system tem 1 só h1 dentro do main, e o botão Gradient Success tem contraste de pelo menos 4,5:1 nos dois temas. Em 375 não há rolagem lateral.
- **Impacto:** B · **Esforço:** P · **Risco:** B
- **Depende de:** E044, E046, E048, E053
- **Status:** [ ]

---

## Backlog além das 150

391 achados com evidência registrada na auditoria, em ordem de impacto e esforço. "⚿" = toca a área protegida e precisa de
autorização. "○" = passou por um agente só, sem a segunda conferência.

### Impacto alto (31)

- Mover o link Pular para conteúdo para o início da página
- Abrir as áreas de envio de arquivo pelo teclado · `/documentos`, `/portal`
- Ligar a mensagem de erro ao campo nos formulários que não usam FormField · `/colaboradores/novo`, `/empresas/novo`, `/afastamentos`
- Ajustar proporção e textos de /descontos · `/descontos`
- Tornar visíveis e nomear as caixas de seleção e o campo de mês de /esocial · `/esocial`
- Fazer os chips de categoria do gerador filtrarem de verdade · `/gerador-documentos`
- Paginar os registros de acesso · `/controle-acesso`
- Mostrar o menu de ações na tabela Todos os Ciclos em 1366 · `/avaliacao` ⚿
- Esconder números zerados quando a análise de reincidência falha · `/medidas-disciplinares/analytics`
- Acelerar a entrada do conteúdo ao trocar de aba · `/recrutamento`, `/treinamentos`, `/pesquisas-clima`
- Manter Salvar visível nos formulários longos · `/admin/sst/clinicas`, `/admin/sst/cat`
- Conter a grade de verificações de /admin/diagnostico-migracao em 375px · `/admin/diagnostico-migracao`
- Tornar a área de envio da importação usável por teclado e com texto verdadeiro · `/importacao`
- Explicar o vazio filtrado em Divergências de ponto e oferecer limpar filtros · `/admin/ponto/divergencias` ○
- Mostrar os 12 meses da programação de férias sem rolagem lateral
- Fazer a lista de conversas rolar por dentro no Canal Contabilidade
- Eliminar texto abaixo de 12 px nos Turnos e Escalas · `/turnos`
- Dar versão clara aos cartões da Central de Ajustes e da Auditoria de Ponto · `/ponto`
- Encurtar animações de entrada, página, menu e janela para até 250ms
- Remover o raio avulso de 735 botões e fixar rounded-lg
- Remover raio e altura avulsos de Input, Select e DatePicker · `/desligamentos`, `/admissoes`, `/organograma`
- Tornar os cartões de escolha e atalho acessíveis por teclado · `/gerador-documentos`, `/portal`, `/folha`
- Manter uma só trilha e um só Voltar por tela · `/contabilidade/canal`, `/colaboradores/:id`, `/empresas/editar/:id`
- Trocar cores fixas por cores do tema na folha e na contabilidade · `/holerites`, `/folha/compliance`, `/folha/calcular`
- Ajustar proporção e densidade de /admin/operacao · `/admin/operacao`
- Ajustar proporção e densidade de /admin/security · `/admin/security`
- Eliminar texto abaixo de 12 px no Recrutamento · `/recrutamento`
- Eliminar texto abaixo de 12 px nas Premiações · `/premiacoes`
- Eliminar texto abaixo de 12 px nos Treinamentos · `/treinamentos`
- Usar o campo de moeda nos valores em reais · `/admissoes`, `/movimentacoes`, `/planos-saude`
- Guardar busca e filtros das listagens na URL · `/esocial`, `/auditoria`, `/faltas`

### Impacto médio (273)

- Reescrever o documento oficial de tipografia com os papéis finais
- Deixar um único h1 por tela · `/onboarding`
- Trocar fonte de código por text-numeric em horários e números · `/ponto`, `/admin/sst/agendamentos`, `/admin/manutencao`
- Eliminar texto abaixo de 12 px nas Medidas Disciplinares · `/medidas-disciplinares`, `/medidas-disciplinares/analytics`, `/ciencia-medida/:token`
- Trocar text-white por texto escuro sobre limão e verde · `/ferias`, `/holerites`, `/workflows`
- Fazer o aviso flutuante usar a cor de popover em vez de preto puro
- Usar variant destructive nos botões destrutivos montados à mão · `/seguros-vida`, `/admissoes`, `/ponto`
- Aumentar o contraste da barra 'Orçado' do Dashboard Executivo · `/dashboard-executivo`
- Trocar a grade de gráfico em hex por --border · `/folha/calcular`, `/ferias`, `/afastamentos`
- Diferenciar 'muito lenta' de 'erro' no gráfico de telemetria · `/admin/telemetria`
- Padronizar as cores da aba Trabalho e Hierarquia do colaborador · `/colaboradores/:id`
- Migrar os indicadores de SST para tokens · `/sst`
- Trocar slate por muted no tom neutro do FilterChip
- Fazer a dica do ícone de informação usar a cor de popover · `/folha/calcular`
- Trocar as cores de estado do MetabaseEmbed por tokens · `/dashboard`
- Padronizar as cores da linha do tempo do candidato · `/recrutamento`
- Fazer a janela de biometria e o quiosque usarem as cores do tema · `/ponto`, `/ponto/kiosk`
- Trocar os gradientes crus dos selos de cabeçalho por tokens · `/onboarding`, `/premiacoes`, `/holerites`
- Dar contraste no tema claro às cores de competência do Recrutamento · `/recrutamento`
- Usar tokens nas linhas e nós do desenhador de workflow · `/workflows`
- Uniformizar em 24px o espaço entre seções das páginas · `/auditoria`, `/centros-custo`, `/movimentacoes`
- Alinhar as 6 janelas próprias de Avaliação à janela base · `/avaliacao` ⚿
- Trocar alturas calculadas por subtração por uma altura que acompanhe a tela · `/contabilidade/canal`, `/assistente-ia`
- Fixar o valor do MetricCard em text-data e torná-lo o KPI oficial · `/dashboard`, `/dashboard-executivo`
- Extrair os KPIs escritos direto em Relatórios e Workflows para MetricCard · `/relatorios`, `/workflows`
- Unificar os três selos de status de Treinamentos em StatusBadge · `/treinamentos`
- Eliminar StatusBadge homônimos de Desligamentos e Arquivos Fiscais · `/desligamentos`, `/ponto`, `/onboarding`
- Usar EstadoErroConsulta nos erros próprios de Treinamentos, Onboarding e Relógios · `/treinamentos`, `/onboarding`, `/ponto`
- Igualar as pílulas de etapa de Admissões e Desligamentos · `/admissoes`, `/desligamentos`
- Trocar links de texto feitos com button cru por Button link · `/dashboard`, `/colaboradores/:id`, `/admissoes`
- Aumentar para 24px os botões de ícone minúsculos · `/sst`, `/recrutamento`, `/colaboradores`
- Remover as variantes de gamificação do Button · `/dashboard`, `/ponto`, `/design-system`
- Usar no menu o mesmo ícone da tela · `/integracoes`, `/importacao`, `/exames`
- Trocar emoji por ícone nas abas de SST e Relatórios · `/sst`, `/relatorios`
- Trocar emoji por ícone nos cartões de Integrações e Workflows · `/integracoes`, `/workflows`
- Trocar emoji por ícone no registro de ponto · `/ponto`
- Trocar emoji de situação por ícone ou selo nas tabelas · `/ferias`, `/obrigacoes-fiscais`, `/epis`
- Retirar emoji de avisos, tour e saudação do Dashboard · `/dashboard`, `/comunicacao-interna`, `/notificacoes`
- Ligar 'pendente' nos ConfirmDialog que fecham sem mostrar envio · `/desligamentos`, `/descontos`, `/ferias/programacao`
- Corrigir concordância e promessa falsa do vazio padrão (EmptyList) · `/folha`, `/notificacoes`, `/ferias`
- Colocar a ação de criar nas listas vazias que têm EmptyList sem botão · `/usuarios`, `/documentos`, `/afastamentos`
- Unificar a tela de erro: SyncErrorState vira EstadoErroConsulta · `/colaboradores`, `/cargos`, `/departamentos`
- Completar hover e foco dos controles de formulário e abas
- Levar o foco ao conteúdo quando a rota muda
- Parar as animações CSS contínuas com movimento reduzido
- Nomear busca e filtros nos componentes compartilhados · `/turnos`, `/avaliacao`
- Nomear busca e filtros da tela de Desempenho · `/avaliacao` ⚿
- Nomear os controles e o estado do menu lateral recolhido
- Trocar os Badges de filtro da linha do tempo por botões · `/dashboard`
- Incluir scope="col" no cabeçalho de tabela padrão
- Dar título acessível aos 4 diálogos que não têm · `/folha`, `/workflows`, `/ponto`
- Repassar o valor da barra de progresso ao leitor de tela
- Anunciar carregamento no Spinner e silenciar o Skeleton
- Aumentar a área de toque dos controles com menos de 24px · `/dashboard`, `/esocial`, `/desligamentos`
- Devolver o indicador de foco onde o contorno foi removido · `/premiacoes`, `/dashboard e telas com ajuda`
- Acompanhar com texto os alertas indicados só por ponto colorido · `/epis`, `/exames`, `/medidas-disciplinares`
- Trocar "Supabase" por linguagem de usuário nos avisos de Avaliação · `/avaliacao` ⚿
- Trocar as descrições de marketing das telas pelo que a tela faz · `/colaboradores`, `/dashboard`, `/premiacoes`
- Reescrever o quadro de validação da folha em português direto · `/folha/calcular`
- Trocar Headcount por "Colaboradores" e Turnover por "Rotatividade" · `/dashboard`, `/dashboard-executivo`, `/indicadores-pessoal`
- Tirar nomes de tabela, função e fornecedor dos textos para usuário comum · `/provisoes`, `/colaboradores/:id`, `/ferias`
- Escrever milhar em português nos eixos e cartões (R$ 12 mil) · `/passivo-trabalhista`, `/provisoes`, `/dashboard-executivo`
- Trocar chaves do banco por nomes na legenda dos gráficos de Benefícios e SST · `/beneficios`, `/sst`
- Aplicar máscara de CNPJ nos campos sem formatação · `/configuracoes`, `/sindicatos`, `/admin/sst/clinicas`
- Corrigir os exemplos "E:" e "Ex:" para "Ex.:" · `/sindicatos`, `/jornadas`, `/configuracoes`
- Dizer o que falhou nas 9 mensagens de erro genéricas · `/colaboradores/:id`, `/medidas-disciplinares`, `/comunicacao-interna`
- Tirar a coordenada de GPS do aviso de ponto registrado · `/ponto`
- Acender só um item do menu por tela · `/cargos-salarios`, `/dashboard-executivo`, `/configuracoes/contratos-templates`
- Dar título de aba às telas que não têm · `/admin/sst/aso`, `/admin/sst/cat`, `/admin/sst/epis`
- Dar saída e título à tela Acesso Restrito
- Abrir as notificações sem recarregar o sistema · `/notificacoes`
- Usar na barra inferior os mesmos nomes do menu · `/dashboard`, `/colaboradores`, `/passivo-trabalhista`
- Nomear e alinhar à direita a coluna de ações · `/convenios`, `/seguros-vida`, `/pensoes`
- Dar estado vazio e cores distintas aos gráficos de benefícios · `/beneficios`
- Ajustar proporção e densidade de /beneficios · `/beneficios`
- Ajustar proporção e densidade de /despesas · `/despesas`
- Ajustar proporção de /planos-saude · `/planos-saude`
- Ajustar proporção e leitura de /promo-brindes/vinculos · `/promo-brindes/vinculos`
- Trocar as ações em texto dos consignados por ações compactas · `/convenios`
- Trocar a cor do ícone do cabeçalho de /assinaturas para ele aparecer · `/assinaturas`
- Avisar quando o filtro de /esocial não encontra eventos · `/esocial`
- Mostrar por inteiro a opção Criptografada no diálogo Nova entrada · `/governanca-dados`
- Dar a linha inteira ao título do comunicado no celular · `/comunicacao-interna`
- Ajustar proporção e densidade de /comunicacao-interna · `/comunicacao-interna`
- Diferenciar por cor as prioridades do canal de ética · `/canal-etica`
- Ajustar proporção e densidade de /canal-etica · `/canal-etica`
- Ajustar proporção e densidade de /auditoria · `/auditoria`
- Ajustar proporção e densidade de /governanca-dados · `/governanca-dados`
- Ajustar proporção e densidade de /lgpd · `/lgpd`
- Ajustar proporção e densidade de /contratos-gerados · `/contratos-gerados`
- Ajustar proporção e densidade de /configuracoes/contratos-templates · `/configuracoes/contratos-templates`
- Ajustar proporção e densidade de /gerador-documentos · `/gerador-documentos`
- Explicar o que fazer quando o link de ciência é inválido · `/ciencia-medida/:token`
- Conter o cabeçalho do painel analítico no celular · `/dashboard`
- Parar de cortar o quarto alerta de RH ao meio · `/dashboard`, `/dashboard-executivo`
- Dar prioridade ao nome da pessoa no organograma · `/organograma`
- Descobrir o campo de pergunta do Assistente no celular · `/assistente-ia`
- Ajustar proporção e densidade de /dashboard-executivo · `/dashboard-executivo`
- Ajustar botão principal, competência e KPIs de /passivo-trabalhista · `/passivo-trabalhista`
- Ajustar destaque e textos de /organograma · `/organograma`
- Ajustar ações e ícones de /perfil · `/perfil`
- Ajustar densidade, datas e tabela de /notificacoes · `/notificacoes`
- Corrigir acentos perdidos na agenda de férias · `/ferias`
- Impedir que códigos e valores partam em duas linhas nas tabelas · `/times`, `/sindicatos`, `/lotacoes`
- Padronizar o rodapé das janelas de cadastro com Cancelar e Salvar · `/times`, `/sindicatos`, `/lotacoes`
- Orientar a criar o primeiro plano quando não existe nenhum · `/cargos-salarios`
- Ajustar proporção e densidade de /cargos-salarios · `/cargos-salarios`
- Ajustar proporção e densidade de /departamentos · `/departamentos`
- Ajustar proporção e densidade de /centros-custo · `/centros-custo`
- Ajustar proporção e formato de /sindicatos · `/sindicatos`
- Unificar título, descrição e ícone do cabeçalho das páginas · `/ferias`, `/ferias/programacao`, `/afastamentos`
- Mostrar inteira a Taxa de conclusão no card SLA & Alertas · `/admissoes`
- Mostrar 'Limpar' e 'Mais filtros' inteiros nas barras de filtro · `/onboarding`, `/desligamentos`
- Conter o seletor e as datas da calculadora no celular · `/calculadora-rescisao`
- Usar as iniciais quando a foto do colaborador falhar · `/colaboradores/:id`
- Diferenciar 'nenhum cadastro' de 'filtro sem resultado' · `/colaboradores`
- Dar nome às abas e aos campos do cadastro · `/colaboradores/novo`, `/colaboradores/editar/:id`
- Ajustar proporção e densidade de /onboarding · `/onboarding`
- Ajustar proporção e densidade de /calculadora-rescisao · `/calculadora-rescisao`
- Impedir que os ícones dos botões de ponto sejam esmagados · `/ponto`
- Reescrever em português os rótulos de jogo e o 'Entrada Às' de /ponto · `/ponto`
- Centralizar os dígitos e fazer matrículas longas caberem no quiosque · `/ponto/kiosk`
- Centralizar na altura o conteúdo do quiosque · `/ponto/kiosk`
- Manter o tamanho dos ícones dos KPIs de divergências no celular · `/admin/ponto/divergencias`
- Parar de cortar as letras nos seletores de duas linhas · `/horas-extras`, `/turnos`, `/banco-horas`
- Truncar nomes longos no histórico de horas extras · `/horas-extras`
- Levar a ação principal para o cabeçalho da página · `/escalas`, `/controle-acesso`, `/jornadas`
- Não quebrar horários em várias linhas · `/jornadas`, `/escalas`
- Ajustar proporção e densidade de /faltas · `/faltas`
- Nomear as colunas e os campos da grade semanal de jornada · `/jornadas`
- Trocar o esqueleto eterno e a mensagem errada de /turnos sem dados · `/turnos`
- Ajustar proporção e densidade de /controle-acesso · `/controle-acesso`
- Reservar o lima cheio para a ação principal em /escalas · `/escalas`
- Trazer os gráficos da folha para o tema e nomear as séries em português · `/folha/calcular`
- Trocar termos em inglês e de sistema por português do DP · `/folha/calcular`, `/folha/compliance`, `/provisoes`
- Ajustar proporção e densidade de /folha/compliance · `/folha/compliance`
- Ajustar proporção e densidade de /rubricas · `/rubricas`
- Tornar 'Importar Retorno' usável e visível pelo teclado · `/financeiro-bancario`
- Impedir que e-mail longo empurre o selo para fora do cartão de contato · `/contabilidade/canal`
- Dar nome aos botões e chaves que hoje só têm ícone · `/folha/calcular`, `/obrigacoes-fiscais`, `/rubricas`
- Ajustar datas, salário e espaçamento de /movimentacoes · `/movimentacoes`
- Ajustar proporção e densidade de /medidas-disciplinares · `/medidas-disciplinares`
- Ajustar proporção e densidade de /medidas-disciplinares/analytics · `/medidas-disciplinares/analytics`
- Mostrar o nome completo das abas em 1366 · `/avaliacao`, `/premiacoes` ⚿
- Reposicionar o marcador da aba ativa quando a largura muda · `/avaliacao`, `/premiacoes` ⚿
- Evitar sobreposição dos nomes das etapas do ciclo no celular · `/avaliacao` ⚿
- Mostrar iniciais quando a foto do colaborador não carrega · `/avaliacao` ⚿
- Dizer o que cada filtro 'Todos' filtra em Desempenho · `/avaliacao` ⚿
- Mostrar os nomes completos dos parâmetros do simulador · `/premiacoes`
- Parar de cortar a perna das letras g e ç nos selos · `/treinamentos`, `/pesquisas-clima`
- Impedir que o rótulo do filtro invada a seta em Treinamentos · `/treinamentos`
- Encurtar o botão do card de certificado · `/treinamentos`
- Remover sino e menu repetidos em Pesquisas de Clima · `/pesquisas-clima`
- Ajustar proporção e textos cortados de /pesquisas-clima · `/pesquisas-clima`
- Trocar os rótulos cortados da pizza de ASOs por legenda · `/sst`
- Segurar 'Novo agendamento' dentro do cartão em 375 · `/admin/sst/agendamentos`
- Alinhar busca, filtros e botão de criar em /epis e /exames · `/epis`, `/exames`
- Ajustar proporção e densidade de /admin/sst/cat · `/admin/sst/cat`
- Ajustar proporção de /admin/sst/regimento · `/admin/sst/regimento`
- Ajustar busca e KPIs de /admin/sst/clinicas · `/admin/sst/clinicas`
- Impedir que selos quebrem em 2 linhas e ícones encolham em 375px · `/admin/operacao`, `/admin/diagnostico-migracao`
- Criar o estado vazio de alertas e logins em /seguranca · `/seguranca`
- Ajustar proporção e densidade de /admin/diagnostico-migracao · `/admin/diagnostico-migracao`
- Reduzir o lima decorativo e igualar os cartões de /backup · `/backup`
- Traduzir termos em inglês e trocar emojis por ícones nas telas admin · `/admin/telemetria`, `/admin/idempotencia`, `/admin/operacao`
- Nomear e igualar a altura dos filtros de /admin/telemetria · `/admin/telemetria`
- Dar nome aos controles que só mostram ícone no cadastro de empresa e no login · `/empresas/novo`, `/empresas/editar/mock-empresa-1`, `/login`
- Igualar a distância entre rótulo e campo no componente Label · `/login`, `/workflows`, `/empresas/novo`
- Colocar botão de ação nos estados vazios de usuários e workflows · `/usuarios`, `/workflows`
- Exibir o CNPJ da empresa com pontuação · `/empresas`, `/empresas/editar/mock-empresa-1`
- Ajustar proporção e densidade de /empresas · `/empresas`
- Ajustar largura e contorno de /importacao · `/importacao`
- Dar leitura aos textos apagados do login · `/login`
- Dizer por que 'Encerrar' está desabilitado · `/folha/calcular` ○
- Renomear 'Férias Pendentes' para o que o cartão conta · `/dashboard` ○
- Tornar visível a barra 'Retorno' no gráfico de exames · `/exames` ○
- Tirar a barra solta e os segundos da lista de agendamentos · `/admin/sst/agendamentos` ○
- Dizer o que cada botão da Calculadora de Rescisão faz · `/calculadora-rescisao` ○
- Deixar um único botão primário em eSocial e Banco de Horas · `/esocial`, `/banco-horas` ○
- Carregar as guias por aba, sem travar a tela de Obrigações · `/obrigacoes-fiscais` ○
- Abrir a correção de salários em Provisões sem recarregar o sistema · `/provisoes` ○
- Mostrar o andamento da exportação do SPED · `/contabilidade` ○
- Dar um único aviso ao aprovar ajustes de ponto em lote · `/ponto` ○
- Dizer hora e situação da batida no lugar de "+50 XP" · `/ponto` ○
- Mostrar tipo e hora na tela de sucesso do quiosque · `/ponto/kiosk` ○
- Parar de empurrar o campo do quiosque quando a voz fala · `/ponto/kiosk` ○
- Dar saída da aba Financeiro para o holerite completo · `/portal`, `/holerites` ○
- Escrever Assinar e Assinado nos contratos do portal · `/portal` ○
- Tirar o quadro de assinatura de dentro da caixa rolável do contrato · `/contratacao` ○
- Mostrar o nome da etapa da contratação no celular · `/contratacao` ○
- Tirar o nome da ferramenta do texto sob a assinatura · `/contratacao` ○
- Dizer o que falta quando o botão de assinar está apagado · `/assinar-contrato/:token`, `/ciencia-medida/:token`, `/contratacao` ○
- Pôr os 5 indicadores e as 5 etapas de Premiações em uma linha
- Limitar a largura do formulário de colaborador a 896px
- Padronizar os títulos de seção de 20 px em text-h3 · `/configuracoes`, `/folha`, `/relatorios`
- Eliminar texto abaixo de 12 px em Configurações e Administração · `/configuracoes`, `/auditoria`, `/workflows`
- Eliminar texto abaixo de 12 px em SST, EPIs e Exames · `/sst`, `/epis`, `/exames`
- Eliminar texto abaixo de 12 px no Portal, Benefícios, Descontos, Documentos e Contratos · `/portal`, `/beneficios`, `/descontos`
- Eliminar texto abaixo de 12 px nos cadastros de empresa, cargos e organograma · `/cargos`, `/departamentos`, `/organograma`
- Eliminar texto abaixo de 12 px em Pesquisas de Clima e Comunicação · `/pesquisas-clima`, `/comunicacao-interna`
- Trocar emerald/amber por success/warning nas telas administrativas · `/admin/diagnostico-migracao`, `/admin/idempotencia`, `/admin/sst/extintores`
- Padronizar as cores de status no módulo de Férias · `/ferias`, `/ferias/programacao`
- Trocar as cores fixas de ponto (situação da equipe, etapas e vermelho) por tokens · `/ponto`, `/jornadas`
- Alinhar as molduras Cascade, Treinamentos e Admissões à janela base · `/treinamentos`, `/admissoes`, `/onboarding`
- Reduzir as sombras a card, elevated e glow · `/premiacoes`, `/treinamentos`, `/ponto`
- Trocar 71 breakpoints de tela arbitrários por md, lg, xl e 2xl · `/premiacoes`, `/ponto`, `/banco-horas`
- Trocar medidas em pixel de Horas Extras pela escala · `/horas-extras`
- Trocar medidas em pixel de Banco de Horas pela escala · `/banco-horas`
- Trocar os três KpiCard do dossiê do colaborador por MetricCard · `/colaboradores/:id`
- Unificar os KPIs gêmeos de EPIs, Medidas e Exames no MetricCard · `/epis`, `/medidas-disciplinares`, `/exames`
- Alinhar os KPIs centralizados de SST e Férias ao MetricCard · `/sst`, `/ferias`
- Unificar os KPIs de Folha, Obrigações e Desligamentos no MetricCard · `/folha`, `/obrigacoes-fiscais`, `/desligamentos`
- Levar os KPIs soltos de Descontos, Programação de Férias, Idempotência e Saúde do Sistema ao MetricCard · `/descontos`, `/ferias/programacao`, `/admin/idempotencia`
- Reduzir a um só os três KPIs de Recrutamento · `/recrutamento`
- Padronizar os KPIs de Contratos e remover verde e âmbar crus · `/contratos-gerados`, `/configuracoes/contratos-templates`
- Unificar os KPIs de Ponto e Jornada, hoje em 20, 21 e 22px · `/banco-horas`, `/horas-extras`, `/ponto`
- Unificar os KPIs de Premiações, Pesquisas e Treinamentos · `/premiacoes`, `/pesquisas-clima`, `/treinamentos`
- Trocar os 11 estados vazios locais pelo EmptyState · `/admissoes`, `/onboarding`, `/treinamentos`
- Trocar Loader2 girando direto pelo Spinner · `/esocial`, `/login`, `/contratacao`
- Trocar os 12 selects nativos pelo Select do sistema · `/integracoes`, `/ponto`, `/premiacoes`
- Trocar checkbox e radio nativos pelos componentes do sistema · `/jornadas`, `/ponto`, `/beneficios/novo`
- Unificar o seletor de filtro com rótulo embutido · `/admissoes`, `/desligamentos`, `/ponto`
- Adotar SearchInput nas 43 buscas montadas à mão · `/desligamentos`, `/treinamentos`, `/folha`
- Unificar as pílulas de filtro no FilterChip · `/treinamentos`, `/premiacoes`, `/pesquisas-clima`
- Adotar AppPagination como única paginação · `/rubricas`, `/lgpd`, `/canal-etica`
- Trocar os avatares locais por UserAvatar · `/admissoes`, `/onboarding`, `/recrutamento`
- Fundir os dois seletores de empresa em um componente
- Fixar o raio do Card em 16px · `/sst`, `/recrutamento`, `/admissoes`
- Padronizar o ícone dos botões em 16px pela base
- Eliminar o toast de erro em dobro · `/colaboradores/:id`, `/onboarding`, `/admin/ambientes-dr`
- Citar o item nas confirmações genéricas · `/pensoes`, `/rubricas`, `/faltas`
- Trocar os AlertDialog manuais por ConfirmDialog com trava de envio · `/folha/calcular`, `/integracoes`, `/ponto`
- Mostrar vazio nos gráficos e cards que ficam em branco · `/beneficios`, `/relatorios`, `/dashboard-executivo`
- Dar um h1 às 7 telas que não têm título principal · `/admin/idempotencia`, `/admin/operacao`, `/folha/compliance`
- Fazer o CardTitle seguir a ordem dos títulos
- Trocar os 3 modais feitos à mão pelo Dialog ou Sheet do sistema · `/provisoes`
- Dar nome às buscas escritas direto nas telas · `/notificacoes`, `/colaboradores`, `/documentos`
- Dar nome aos filtros Select das telas · `/auditoria`, `/notificacoes`, `/rubricas`
- Rotular os campos que só têm texto de exemplo · `/ponto/kiosk`, `/admin/sst/epis`, `/admin/sst/regimento`
- Trocar os itens de notificação clicáveis por botões e indicar não lida em texto · `/notificacoes`
- Trocar Timeline, Upload, Insights e Kanban pelos termos em português · `/colaboradores/:id`, `/dashboard-executivo`, `/esocial`
- Trocar Workflow e Analytics por termos em português no menu e nos títulos · `/workflows`, `/admin/sst/aso`, `/medidas-disciplinares/analytics`
- Trocar as formatações de moeda locais pela função central · `/ferias`, `/convenios`, `/vales`
- Mostrar percentuais e decimais com vírgula · `/dashboard-executivo`, `/dashboard`, `/indicadores-pessoal`
- Aplicar máscara de telefone, CEP e PIS nos campos sem formatação · `/admissoes`, `/portal`, `/perfil`
- Escrever botões só com a primeira letra maiúscula
- Levar a rolagem ao topo ao avançar e restaurá-la ao voltar
- Alinhar valores à direita nas tabelas de dinheiro · `/beneficios`, `/descontos`, `/despesas`
- Colocar o botão de novo registro na linha das abas ou do título · `/convenios`, `/vales`, `/seguros-vida`
- Ajustar proporção, valores e abas de /relatorios · `/relatorios`
- Padronizar lugar e altura do botão principal e da busca · `/times`, `/sindicatos`, `/lotacoes`
- Ajustar proporção e densidade de /admin/ponto/divergencias · `/admin/ponto/divergencias`
- Padronizar o rodapé dos diálogos com Cancelar e Salvar · `/jornadas`, `/escalas`, `/faltas`
- Mostrar no celular os dados que a tabela esconde à direita · `/rubricas`, `/provisoes`
- Ajustar proporção e densidade de /avaliacao · `/avaliacao` ⚿
- Ajustar proporção e densidade de /treinamentos · `/treinamentos`
- Ajustar proporção e densidade de /recrutamento · `/recrutamento`
- Ajustar proporção e densidade de /epis · `/epis`
- Ajustar proporção e densidade de /seguranca · `/seguranca`
- Ajustar proporção e densidade do cadastro de empresa · `/empresas/novo`, `/empresas/editar/mock-empresa-1`
- Ajustar proporção e densidade de /administracao-papeis · `/administracao-papeis`
- Ajustar proporção e alinhamento das abas de /configuracoes · `/configuracoes`
- Ajustar proporção e alinhamento dos cartões de /integracoes · `/integracoes`
- Ajustar textos, ícones e controles de /workflows · `/workflows`
- Eliminar os tamanhos intermediários 12,5 / 13 / 13,5 / 14,5 / 15 / 17,5 px · `/recrutamento`, `/premiacoes`, `/admissoes`
- Trocar os rótulos em maiúsculas montados à mão por text-overline · `/admissoes`, `/ponto`, `/afastamentos`
- Eliminar texto abaixo de 12 px na Avaliação fora das âncoras protegidas · `/avaliacao`, `/avaliacao/ninebox-preview` ⚿
- Migrar as 18 tabelas HTML cruas para Table · `/calculadora-rescisao`, `/passivo-trabalhista`, `/recrutamento`
- Unificar o visual do botão em envio com MutationButton
- Carregar listas com esqueleto no formato da tabela, não com spinner ou texto · `/faltas`, `/sindicatos`, `/times`
- Dar nome e resumo em texto aos gráficos · `/dashboard-executivo`, `/indicadores-pessoal`, `/relatorios`
- Escrever títulos de card, modal, aba, tabela e campo só com a primeira letra maiúscula
- Padronizar mensagens de erro com "Não foi possível…" e o próximo passo

### Impacto baixo (87)

- Padronizar em text-display os textos grandes das telas públicas · `/login`, `/verificar-contrato`, `/verificar-ciencia`
- Ajustar os números de destaque do Desempenho dentro da área congelada · `/avaliacao`, `/avaliacao/ninebox-preview` ⚿
- Ajustar os textos do desenho de fluxos para 12 px e fonte oficial · `/workflows`
- Subir para 12 px os tamanhos soltos de CSS no mapa e na tabela de cenários · `/ponto`, `/premiacoes`
- Trocar text-white fixo dos selos de ícone do painel analítico · `/dashboard`, `/dashboard-executivo`
- Remover do CSS os tokens de módulo, ranking e menu que ninguém usa
- Trocar o vermelho manual pela variante destructive nas confirmações de Avaliação · `/avaliacao` ⚿
- Migrar a aba Saúde do Sistema para tokens · `/configuracoes`
- Trocar emerald/amber por tokens nos cartões de contrato · `/contratos`, `/assinar-contrato/:token`
- Trocar as cores restantes de Ponto e Medidas por tokens · `/ponto`, `/medidas-disciplinares`
- Dar 2 larguras nomeadas ao painel lateral e padding padrão · `/desligamentos`, `/contratos-gerados`
- Remover tetos de largura avulsos das telas de painel · `/dashboard`, `/design-system`, `/onboarding`
- Criar um único selo de variação para os KPIs · `/banco-horas`, `/ponto`, `/recrutamento`
- Usar Input no seletor de mês de Provisões · `/provisoes`
- Usar um só texto na paginação · `/treinamentos`, `/admissoes`, `/onboarding`
- Usar Button na tela de erro e na Trilha de Desligamentos · `/desligamentos`
- Remover raio e altura avulsos dos selos Badge · `/dashboard`, `/admissoes`, `/recrutamento`
- Excluir os componentes de interface sem uso
- Fixar o ícone dos menus suspensos em 16px · `/admissoes`, `/onboarding`, `/recrutamento`
- Definir um tamanho de ícone para título de card e de diálogo · `/auditoria`, `/backup`, `/contratos-gerados`
- Trocar ícones em pixels e traços avulsos pela escala · `/horas-extras`, `/banco-horas`, `/ponto`
- Trocar a fonte fixa em style no gráfico do simulador · `/premiacoes`
- Dar retorno de sucesso às 3 ações silenciosas · `/rubricas`, `/configuracoes`, `/notificacoes`
- Trocar o ícone '+' fixo do vazio por ícone da ação · `/medidas-disciplinares/analytics`, `/indicadores-pessoal`, `/contabilidade`
- Dar resposta de pressionado a todas as variantes de Button e ao FilterChip
- Tirar aparência de clicável dos selos (Badge)
- Unificar o hover de linha de tabela em um token · `/horas-extras`, `/recrutamento`, `/banco-horas`
- Usar um único sistema de toast (sonner) · `/colaboradores/novo`, `/empresas/novo`
- Trocar o verde fixo de 'encontrado' em CEP e CNPJ por token · `/colaboradores/novo`, `/empresas/novo`
- Nomear as 28 colunas de cabeçalho vazio · `/folha`, `/convenios`, `/auditoria`
- Tratar os 12 SVGs desenhados à mão · `/dashboard`, `/esocial`, `/ponto`
- Traduzir os rótulos invisíveis que ainda estão em inglês
- Tirar "10/10" do nome da aba e da matriz em Avaliação · `/avaliacao` ⚿
- Renomear a aba "Dashboard" interna para "Visão geral" · `/admissoes`, `/beneficios`, `/ferias`
- Traduzir as telas de Operação e Idempotência · `/admin/operacao`, `/admin/idempotencia`
- Unificar o tamanho de arquivo em uma função com vírgula · `/documentos`, `/backup`, `/admissoes`
- Trocar todos os underscores do valor, não só o primeiro · `/folha`, `/workflows`, `/recrutamento`
- Corrigir "Todos Status" para "Todos os status" · `/colaboradores`, `/afastamentos`, `/esocial`
- Usar "Tentar novamente" em todo botão de nova tentativa · `/admissoes`, `/ponto`, `/integracoes`
- Corrigir os textos sem acento em Desligamentos e Ponto · `/desligamentos`, `/ponto`
- Usar "colaborador" e "departamento" em vez de "funcionário" e "setor" · `/integracoes`, `/assistente-ia`, `/medidas-disciplinares/analytics`
- Escrever "e" no lugar de "&" em menus e títulos · `/turnos`, `/recrutamento`, `/despesas`
- Escrever "E-mail" em todos os rótulos · `/login`, `/portal`, `/sindicatos`
- Usar travessão para valor vazio em todas as tabelas · `/seguros-vida`, `/convenios`, `/pensoes`
- Separar os grupos no menu recolhido
- Tirar da busca global os atalhos falsos e o ESC sobre o X
- Reduzir o 404 gigante e deixar a mensagem como título
- Ajustar o espaço do rodapé à barra inferior
- Ajustar proporção e densidade de /assinaturas · `/assinaturas`
- Usar a mesma cor no ícone do cabeçalho em todo o grupo · `/documentos`, `/auditoria`, `/lgpd`
- Igualar título e largura das telas públicas de assinatura e verificação · `/assinar-contrato/:token`, `/ciencia-medida/:token`, `/verificar-contrato`
- Igualar a altura do período e do botão atualizar · `/dashboard-executivo`, `/indicadores-pessoal`
- Ajustar proporção e duplicação de /assistente-ia · `/assistente-ia`
- Trocar os textos de exportação e filtro de Afastamentos por linguagem direta · `/afastamentos`
- Colocar botão no vazio da jornada de onboarding · `/onboarding`
- Ajustar proporção da entrada do portal do candidato · `/contratacao`
- Manter os cartões do Ponto dentro da tela do celular com letra ampliada · `/ponto`
- Dar superfície de card à lista de feriados e botão no padrão · `/feriados`
- Ajustar proporção e densidade de /contabilidade · `/contabilidade`
- Evitar que um avatar cubra as iniciais do vizinho · `/treinamentos`
- Reservar espaço para o X no título das janelas no celular · `/premiacoes`
- Ajustar proporção de /admin/sst/extintores · `/admin/sst/extintores`
- Tirar os segundos das datas · `/admin/sst/agendamentos`, `/admin/sst/epis`, `/admin/sst/cat`
- Deixar um só botão primário no diálogo de agendamento e trocar jargão · `/admin/sst/agendamentos`, `/admin/sst/clinicas`, `/admin/sst/regimento`
- Alinhar à direita os números de 'Consultas lentas' em /admin/manutencao · `/admin/manutencao`
- Manter o ícone dos cartões de módulo em /design-system no celular · `/design-system`
- Usar o botão primário padrão na tela 'Instabilidade Detectada' · `/admin/manutencao`
- Tirar nomes de tabela do banco dos títulos e vazios · `/admin/manutencao`, `/admin/ambientes-dr`
- Trazer o ícone do título para a paleta em Papéis e Configurações · `/administracao-papeis`, `/configuracoes`
- Desativar a aba Conciliação do eSocial enquanto estiver indisponível · `/esocial` ○
- Mostrar carregamento e vazio nas mensagens do Canal Contabilidade · `/contabilidade/canal` ○
- Usar ícones diferentes nos quatro botões do quiosque · `/ponto/kiosk` ○
- Dar largura total ao campo de código na verificação pública · `/verificar-contrato`, `/verificar-ciencia` ○
- Baixar a altura do gráfico e dos indicadores em Desligamentos
- Remover alturas de linha e espaçamentos de letra com valor solto · `/recrutamento`, `/treinamentos`, `/banco-horas`
- Unificar danger-primary e status-rejeitada em destructive-vivid · `/horas-extras`, `/escalas`, `/turnos-escalas`
- Trocar raios arbitrários e de 24px pela escala 8/12/16 · `/premiacoes`, `/pesquisas-clima`, `/horas-extras`
- Trocar container queries arbitrárias de Treinamentos e Ponto pelas nomeadas · `/treinamentos`, `/ponto`, `/desligamentos`
- Levar as janelas de Recrutamento à escala de espaço · `/recrutamento`
- Levar auditoria de Admissões e painéis de Desligamentos à escala de espaço · `/admissoes`, `/desligamentos`
- Levar Auditoria de Premiações, Rescisão e Hierarquia à escala de espaço · `/premiacoes`, `/calculadora-rescisao`, `/colaboradores/:id`
- Dar nome às tabelas
- Trocar as funções de data locais por formatDate e formatDateTime · `/indicadores-pessoal`, `/desligamentos`, `/recrutamento`
- Usar uma só forma de reticências nos textos de espera e busca
- Padronizar as mensagens de sucesso como "Despesa registrada."
- Padronizar o rodapé das janelas de cadastro · `/despesas`, `/convenios`, `/vales`
- Definir a descrição dos diálogos sem DialogDescription · `/seguros-vida`, `/afastamentos`, `/integracoes`

---

## Propostas além do refinamento

Mudam estrutura, fluxo, menu ou identidade. Só títulos, para decisão do dono.

- Hospedar as fontes no próprio domínio
- Escolher uma cor de identidade por módulo ou nenhuma
- Trocar o limão por tom mais escuro no tema claro
- Usar cor só para estado nos indicadores
- Elevar o contraste das bordas no tema escuro
- Aposentar os gradientes decorativos
- Unificar as molduras e animações de janela num só componente
- Substituir animações de entrada em cascata por um só fade
- Encurtar a abertura de 0,9 s das janelas em cascata
- Adotar um único estilo de abas principais
- Adotar um controle segmentado único no lugar das pílulas
- Criar um mapa único de status por domínio
- Criar um registro único de telas com rota, rótulo e ícone
- Criar lint contra px arbitrário, z-index solto e classe inexistente
- Criar lint contra tabela, seletor e botão sem componente padrão
- Criar lint para envio sem trava e consulta sem tratamento de erro
- Adicionar regras de acessibilidade ao lint
- Adicionar verificação automática de acessibilidade aos testes Playwright
- Permitir ordenar tabelas por coluna
- Permitir rolar tabelas largas pelo teclado
- Mostrar tabelas como cartões no celular
- Oferecer 'ver como tabela' em cada gráfico
- Dar alternativa por teclado ao arrastar em kanban e fluxos
- Exigir motivo ao rejeitar férias, faltas, horas extras e fluxos
- Oferecer desfazer em desvínculos e arquivamentos
- Criar um primeiro uso guiado
- Renomear Dashboard para Painel
- Definir termo oficial para Compliance e Onboarding
- Criar guia de redação com checagem automática
- Revisar com o jurídico as afirmações legais das telas
- Traduzir de verdade ou retirar o seletor de idioma
- Reagrupar os itens do menu
- Unificar os itens de menu que abrem /sst
- Criar favoritos e recentes no menu
- Reduzir a área fixa do menu
- Incluir no menu Segurança, Programação de férias e Quiosque
- Fazer a notificação abrir o registro correspondente
- Tirar Manutenção do Sistema do dashboard
- Dividir o conteúdo entre o dashboard e o executivo
- Reunir os cadastros de estrutura numa área única com abas
- Migrar Times, Sindicatos, Lotações e Centros de Custo ao modelo padrão de tela
- Usar em Locais de Trabalho a mesma janela dos outros cadastros
- Mostrar o nome do departamento pai
- Padronizar a moldura do Organograma
- Fixar a barra de salvar do cadastro no celular
- Voltar à ficha depois de salvar a edição
- Unificar as barras de filtro de Pessoas
- Recolher gráficos vazios em Admissões
- Mostrar a lista de desligamentos antes do gráfico
- Abrir Férias na lista
- Anexar comprovante de pagamento de férias
- Mostrar turnos por dia ou em lista no celular
- Rever a densidade de Ponto, Horas Extras e Banco de Horas
- Unir os indicadores repetidos da Gestão da Equipe
- Separar feriados passados e próximos
- Incluir busca e filtro em Controle de Acesso
- Levar os relógios de ponto para tela própria
- Agrupar ações da Folha em 'Mais ações'
- Agrupar ações de Documentos em 'Mais ações'
- Unir Provisões e a aba equivalente de Contabilidade
- Mostrar totais no rodapé de Provisões
- Tornar o cartão Vencidas clicável
- Mostrar o nome do banco ao lado do código
- Reduzir as 8 abas de Obrigações Fiscais
- Mostrar eSocial em tabela e conformidade em aba própria
- Unificar as telas de seguro de vida
- Unificar as telas de consignado
- Mostrar custo por tipo antes dos gráficos em Benefícios
- Manter um só controle de remoção em Benefícios
- Incluir busca por colaborador em Vales e Convênios
- Unificar o filtro de período em Premiações
- Retirar as pílulas de status repetidas em Pesquisas de Clima
- Levar 'Excluir rascunho' para o menu em Campanhas
- Manter um só controle de progresso no PDI
- Mostrar Todos os Ciclos acima dos gráficos (área protegida, exige o dono)
- Unificar as telas de exames
- Unificar as telas de EPI
- Levar o painel de SST ao topo de /sst
- Usar os indicadores de vencidos como filtros em SST
- Mostrar alertas ativos no topo de Operação
- Mostrar a lista de alertas acima do painel técnico de acesso
- Unificar as duas centrais de segurança
- Mostrar atividade por usuário depois da trilha em Auditoria
- Unificar as entradas do Canal de Ética
- Trocar as 18 abas de Configurações por menu lateral
- Mostrar nome e e-mail no lugar do código em Papéis
- Unir Integrações, Webhooks e Registros
- Permitir arrastar e soltar na importação
- Escolher o período antes de exportar relatórios
- Juntar ou esconder abas vazias do Portal
- Aplicar a marca da empresa nas telas públicas e na redefinição de senha
