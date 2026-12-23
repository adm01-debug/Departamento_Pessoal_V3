<!-- prettier-ignore-start -->

# AUDITORIA COMPLETA DE DESIGN — Departamento_Pessoal_V3

Data: 23/12/2026 · Código auditado: `main` em `8060320` · Documento único: relatório (seções 1 a 8) e todos os achados, um a um (seção 9).

Como cada correção deve ser feita está no [PLANO-150.md](./PLANO-150.md); os tamanhos, cores e espaços decididos, no [PADRAO-ALVO.md](./PADRAO-ALVO.md).
O GitHub não formata arquivos deste tamanho; a versão resumida, que abre formatada, é a [AUDITORIA.md](./AUDITORIA.md).
Este documento é o retrato daquela data: as linhas de código citadas valem para o commit acima.

**Como foi medido.** As 123 rotas foram abertas no navegador em 375, 1366 e 1920 px, com dados, sem dados e com conteúdo extremo (nome de 80 caracteres, valor de 9 dígitos), em tema escuro e claro, mais 175 abas e 89 janelas: 1.460 capturas. As telas internas rodaram localmente com dados fictícios, porque a versão publicada exige login. Na Vercel foram vistas só as páginas públicas (login, redefinir senha e as duas verificações). Cada achado por tema e por tela passou por um segundo agente que tentou derrubá-lo. Nada do código da aplicação foi alterado.
Os achados de percurso (9.20 a 9.22) não passaram por essa segunda conferência.

## Índice

- [1. Resumo para o dono](#1-resumo-para-o-dono)
- [2. O que importa neste sistema (Fase 0)](#2-o-que-importa-neste-sistema-fase-0)
- [3. Inventário em números](#3-inventário-em-números)
- [4. Espaços vazios e quebras, por tela e largura](#4-espaços-vazios-e-quebras-por-tela-e-largura)
- [5. Na cadeira do usuário (Fase 2)](#5-na-cadeira-do-usuário-fase-2)
- [6. Cobertura](#6-cobertura)
- [7. Fora de escopo](#7-fora-de-escopo)
- [8. Não verificado](#8-não-verificado)
- [9. Todos os achados, um a um](#9-todos-os-achados-um-a-um)

---

## 1. Resumo para o dono

O sistema tem boa base (93% das cores já seguem o padrão do sistema, e há um botão e um cartão oficiais), mas **o tamanho das coisas está
invertido**: letra pequena demais nos dados, linha de tabela alta demais, título e número grandes demais. Na prática, a pessoa rola a
tela para ver 4 funcionários onde caberiam pelo menos 6.

### Nota por dimensão

A nota é julgamento; o número ao lado é medição.

| Dimensão | Nota | Número que sustenta |
| --- | --- | --- |
| Quebras de design | 5 | 35 de 123 telas rolam para o lado no celular (375 px); 2 em 1366 px; nenhuma em 1920 px |
| Espaços vazios | 6 | 12 das 119 telas que abriram sem erro deixam 100 px ou mais sem uso à direita em 1920 px (4 em 1366 px); 12 têm card com sobra interna grande |
| Escala e proporção | 4 | 2 de 54 telas com tabela têm espaço para 8 linhas em 1366 × 768; a linha mede 69 px (alvo 48) |
| Fontes | 6 | 2 famílias com os nomes trocados no código; 11 dos 13 pesos de letra carregados são usados |
| Texto | 4 | 36% dos textos na tela estão na escala; 14% têm menos de 12 px |
| Cor e contraste | 6 | 93% das cores seguem o padrão do sistema; texto legível em 98% no tema escuro e 90% no claro |
| Espaçamento | 7 | 79% dos valores na escala |
| Forma (raio, sombra, borda) | 4 | borda no padrão em 4% dos usos; sombra em 41%; raio em 90% |
| Layout | 6 | 73% das páginas usam o cabeçalho padrão; 54% das janelas têm largura padrão |
| Componentes | 4 | 13% dos indicadores usam o cartão oficial; 28% das buscas usam o campo oficial |
| Ícones | 6 | 61% dos ícones de botão no tamanho certo; uma biblioteca só; 118 emojis no lugar de ícone |
| Estados e retorno | 5 | 50 de 99 telas mostram erro com "tentar novamente"; nenhuma das 37 tabelas vazias oferece ação |
| Acessibilidade | 5 | 99% dos botões de ícone têm nome; 2 de 46 áreas clicáveis que não são botão funcionam no teclado; 14 de 123 telas têm um só título principal |
| Textos e formatos | 4 | 40% das telas têm o mesmo nome no menu e no título; competência em MM/AAAA em 15% dos pontos; CPF, CNPJ e afins com máscara em 28% |
| Navegação | 4 | 0 de 42 telas com abas guardam a aba no endereço; 5% das trilhas de 2º nível têm o nome certo |

Média das 123 telas na avaliação individual: **5,5**.

### Os 10 piores problemas

1. **Em metade das telas com tabela cabem no máximo 4 linhas em 1366 × 768; o alvo é 8.** Linha de 69 px e, na mediana, 413 px gastos antes do primeiro registro. (E081, E085)
2. **Vermelho ilegível no tema escuro e limão ilegível no claro.** Contraste de 1,99:1 e 1,25:1; o mínimo é 4,5:1. São 544 e 872 usos. (E043)
3. **Letra de 6 a 11 px em cerca de 2.390 pontos do código**, muitos deles nos dados que a pessoa precisa ler (ponto, banco de horas, eSocial). (E065, E069, E067)
4. **Botão com tamanho de letra errado no sistema inteiro**, por um conflito em um único ponto do código. Aparece também na versão publicada. (E042)
5. **35 telas rolam para o lado no celular**, na maioria das vezes por barra de abas ou botões do cabeçalho. (E002, E003)
6. **Cálculo da folha com etapas sobrepostas** e quantidade de colaboradores exibida como dinheiro. (E011, E012)
7. **Férias com cerca de 350 px vazios no topo**, empurrando a lista de pedidos para fora da tela. (E020)
8. **Lista que falha ao carregar diz que está vazia.** Nenhuma das 62 telas conferidas usa o aviso de erro padrão, e a maioria mostra lista vazia ou zero. A pessoa conclui que não há registro. (E108)
9. **Informação que engana:** "100% Adequado" sem nenhum exame, "Pronto para Envio" fixo na contabilidade, R$ 0,00 quando o holerite falha. (E111, E113, E112)
10. **Aba e trilha de navegação não ajudam a se localizar:** atualizar a página perde a aba aberta e a trilha chama tela conhecida de "Detalhes". (E130, E126)

### O que o usuário vai perceber depois

- Abre Colaboradores e vê pelo menos 6 pessoas sem rolar (hoje 4). Nas outras listas, a linha mais baixa faz caber mais registros por tela.
- Lê tudo sem aproximar o rosto da tela: nada menor que 12 px, vermelho e verde legíveis nos dois temas.
- No celular, abas deslizam com o dedo e nenhum botão some para fora da tela.
- Sabe quando algo falhou e tem um botão para tentar de novo, em vez de uma lista vazia sem explicação.
- Botão, campo, janela e tabela com o mesmo tamanho em todas as telas. O que ele já sabe usar continua no mesmo lugar.

---

## 2. O que importa neste sistema (Fase 0)

Sistema interno de Departamento Pessoal/RH, multiempresa, para o ciclo CLT completo: admissão digital, cadastro, ponto, férias/ausências, folha, holerites, CNAB/PIX, guias, eSocial, SST, desligamento, avaliação de desempenho e portal do colaborador. Marca: Promo Brindes.

Uso real (seed 20261117190000, conferido em 17/11/2026): 6 admin, 2 user, 1 gestor, 1 rh. É ferramenta de uso contínuo por poucos operadores em notebook ou monitor de escritório, e de uso eventual no celular pelo colaborador e pelo candidato. O peso maior vai para telas densas de lista e processo.

**Frequência de uso é inferência** (não há telemetria): vem de atalhos do painel, barra do celular, ordem do menu, testes de ponta a ponta e ciclo legal do Departamento Pessoal.

### Admin (administrador; na prática também opera o DP)

Onde usa: Notebook ou monitor de escritório, uso contínuo no dia. Pico no fechamento da folha. Celular só para consulta.

Origem: Enum app_role e contagem em supabase/migrations/20261117190000_permissions_matriz_seed.sql (6 de 10 vínculos). AdminRoute.tsx exige papel admin + MFA nas rotas admin; AppSidebar.tsx mostra os itens adminOnly só para isAdmin. É o único papel com folha.create na matriz.

| Tarefa | Frequência | Passo a passo | Procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Ver o que exige ação no dia | Diária (inferida) | /login > Entrar > /dashboard → /dashboard: ler KPIs e Painel de Comando → Clicar no item do painel (admissões, férias, afastamentos, exames) > tela do módulo → No módulo, tratar o registro | Pendências do dia e vencimentos | Abrir o item pendente |
| Calcular, conferir e encerrar a folha | Mensal, com várias entradas na semana de fechamento (inferida) | /folha > abrir 'Assistente de Cálculo' ou o ícone de detalhes da competência > /folha/calcular → /folha/calcular: escolher competência e, se preciso, 'Lançamentos' e 'Importar Ponto' ( > /importacao) → Calcular pelo assistente ou por 'Servidor' (pede MFA) → Conferir KPIs e pipeline → 'Encerrar' > Confirmar encerramento | Líquido total e status da competência | Calcular a folha |
| Pagar salários (CNAB/PIX) | Mensal (inferida) | /folha/calcular > 'Pagar Salários' ou 'Exportar Bancário' → ou /financeiro-bancario > escolher competência > 'Gerar Arquivo' (CNAB) ou 'Gerar CSV PIX' → Conferir o histórico de remessas → 'Importar Retorno' do banco | Total a pagar e status da remessa | Gerar arquivo de remessa |
| Consultar ou corrigir cadastro de colaborador | Diária (inferida) | /colaboradores > buscar por nome, matrícula ou CPF → Ícone Visualizar > /colaboradores/:id → 'Editar Perfil' > /colaboradores/editar/:id → 'Salvar Alterações' > volta a /colaboradores | Nome, status e cargo da pessoa | Abrir a ficha |
| Dar, trocar ou retirar acesso de usuário | Eventual (inferida) | /usuarios > 'Convidar usuário' > e-mail e perfil > enviar → /configuracoes, aba Perfis > atribuir ou remover papel → /usuarios > desativar acesso > confirmar | Quem tem acesso e com qual perfil | Convidar usuário |
| Resolver divergências de ponto (AFDT) | Semanal a mensal, antes da folha (inferida) | /admin/ponto/divergencias > filtrar por não resolvidas → Escolher 'Associar', 'Criar batida' ou 'Ignorar' → Confirmar na janela | Divergências não resolvidas | Associar batida ao colaborador |
| Conduzir ASO e exames | Semanal (inferida) | /admin/sst/agendamentos > 'Novo agendamento' > buscar clínica > agendar → /admin/sst/aso > 'Abrir' > avançar a etapa do ASO | Próximos exames e etapa do ASO | Novo agendamento |

### Rh (analista de DP/RH)

Onde usa: Escritório, notebook 1366 ou monitor grande, uso contínuo e repetitivo. Precisa de densidade e tabela legível.

Origem: Matriz em 20261117190000_permissions_matriz_seed.sql: cria, lê e edita colaboradores, admissões e desligamentos; só lê folha; lê auditoria. FeriasPage.tsx:71 e FeriasActions.tsx:37 liberam gestão a admin ou rh. PermissionRoute guarda /colaboradores* e /auditoria.

| Tarefa | Frequência | Passo a passo | Procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Conduzir uma admissão até o eSocial | Diária a semanal (inferida) | /admissoes > 'Nova Admissão' > preencher > salvar → Abrir o processo (Gestão de Candidatos ou Kanban) > copiar link do portal para o candidato → Validar ou rejeitar cada documento → Gerar contrato > acompanhar assinatura → Enviar eSocial ou ir a /esocial → Seguir para /onboarding | Etapa parada e quem está atrasado | Nova Admissão |
| Cadastrar, buscar e editar colaborador | Diária (inferida) | /colaboradores > buscar e filtrar → 'Novo Colaborador' > /colaboradores/novo > abas > 'Cadastrar agora' > volta à lista → ou Visualizar > /colaboradores/:id > 'Editar Perfil' > salvar | Nome, matrícula e status | Abrir a ficha (na lista) e salvar (no formulário) |
| Tratar ponto e ajustes da equipe | Diária (inferida) | /ponto > aba 'Gestão da Equipe' → Aba Ajustes > abrir solicitação > aprovar ou rejeitar (há decisão em lote) > confirmar → Aba Registros > conferir batidas → No fim do período: espelhos e arquivos fiscais | Inconsistências e ajustes pendentes | Aprovar ajuste |
| Registrar e aprovar férias | Semanal (inferida) | /ferias > 'Solicitar Férias' > preencher > enviar → Aba Solicitações > 'Assinar Aviso e Aprovar (RH)' depois do gestor → 'Enviar Contabilidade' > baixar recibo → Planejamento: 'Programação Anual' > /ferias/programacao | Solicitações pendentes e férias vencidas | Solicitar Férias |
| Conduzir desligamento e rescisão | Semanal a mensal (inferida) | /desligamentos > 'Novo Desligamento' > salvar → Abrir o processo > checklist → Aba rescisão > calcular > baixar TRCT → Homologar > registrar pagamento → Simulação avulsa em /calculadora-rescisao | Processo atrasado e prazo legal | Novo Desligamento |
| Conferir e distribuir holerites | Mensal (inferida) | /holerites > escolher competência > filtrar colaborador → Conferir totais e baixar PDF da linha → 'Distribuir em massa' > 'Distribuir agora' | Líquido por colaborador na competência | Distribuir em massa |
| Gerar e transmitir eventos eSocial | Semanal, com pico mensal (inferida) | /esocial > escolher mês → 'Gerar Eventos Periódicos' ou 'Novo Evento' > 'Criar Evento' → Selecionar eventos > 'Transmitir Lote' → Conferir em Logs de Transmissão | Eventos com erro ou pendentes | Gerar Eventos Periódicos |
| Lançar faltas e afastamentos | Semanal (inferida) | /faltas > 'Registrar Falta' > salvar > aprovar, rejeitar ou marcar desconto → /afastamentos > 'Novo Afastamento' > salvar | Ausências pendentes de decisão | Registrar Falta |

### Gestor (líder de equipe)

Onde usa: Notebook ou celular, uso eventual e curto: entra para decidir pendências e sai.

Origem: Matriz: lê e edita colaboradores e admissões; lê desligamentos, folha e auditoria. papeisAvaliacao.ts:84 dá a decisão da avaliação só ao gestor; usePontoDashboard.ts:110 inclui gestor. Não vê itens adminOnly, mas vê todo o resto do menu.

| Tarefa | Frequência | Passo a passo | Procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Aprovar ajustes de ponto | Semanal (inferida) | /ponto > 'Gestão da Equipe' > aba Ajustes → Abrir a solicitação → Aprovar ou rejeitar > confirmar | Quem pediu, dia e motivo | Aprovar |
| Aprovar férias do time | Mensal (inferida) | /ferias > aba Solicitações → 'Aprovar (Gestor)' ou 'Rejeitar' na linha → ou /ferias/programacao > aprovar no quadro anual | Período pedido e choque com o time | Aprovar (Gestor) |
| Decidir horas extras | Semanal (inferida) | /horas-extras > cartões 'Aprovações pendentes' → 'Ver detalhes' se houver dúvida → Aprovar ou Rejeitar | Horas pedidas, data e motivo | Aprovar |
| Aprovar ou devolver avaliação de desempenho | Por ciclo (inferida) | /avaliacao > aba Feedbacks > fila de aprovação do gestor → Abrir a avaliação → 'Aprovar avaliação' ou 'Devolver para correção' | Nota e parecer da avaliação | Aprovar avaliação |
| Consultar a equipe | Semanal (inferida) | /colaboradores > buscar → Visualizar > /colaboradores/:id → Estrutura do time em /organograma | Situação e dados da pessoa | Abrir a ficha |
| Acompanhar vagas e candidatos | Eventual, quando há vaga (inferida) | /recrutamento > aba Pipeline → Abrir ou arrastar candidato entre etapas → Conferir em Candidatos | Candidatos por etapa | Mover candidato de etapa |

### Colaborador (papel 'user', usa o Portal)

Onde usa: Celular na rua ou no trabalho, uso rápido: bater ponto todo dia e ver holerite uma vez por mês. Quiosque compartilhado para quem não tem login.

Origem: Papel user no enum app_role (2 vínculos). PortalPage.tsx carrega só dados do próprio login e colaborador. A migration 20261203340000 fechou /colaboradores para user. Não existe layout próprio: entra em /dashboard e vê o menu geral sem os itens adminOnly.

| Tarefa | Frequência | Passo a passo | Procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Bater o ponto | Até 4 vezes ao dia (inferida) | /portal > 'Registrar Ponto' > /ponto → Aba 'Meu Ponto' > Entrada, Saída Almoço, Retorno Almoço ou Saída → Ver a confirmação no card 'Hoje' | Hora atual e próxima batida | Registrar a batida |
| Bater ponto no quiosque | Até 4 vezes ao dia por pessoa (inferida) | /ponto/kiosk > digitar matrícula > Confirmar → Digitar PIN → Escolher Entrada, Saída Almoço, Retorno ou Saída | Hora e campo de matrícula | Confirmar |
| Ver o contracheque | Mensal (inferida) | /portal > aba Financeiro → Ler competência e líquido dos últimos holerites (até 3) → Atalho do portal para /holerites | Líquido do último mês | Abrir a aba Financeiro |
| Acompanhar férias | Eventual (inferida) | /portal > card Férias: período e status → 'Solicitar Férias' > /ferias → Em /ferias o botão de solicitar não aparece para este perfil | Período e status das férias | Consultar status |
| Enviar, assinar e baixar documentos | Eventual (inferida) | /portal > aba Documentos → 'Enviar Novo' > escolher arquivo → Na linha: Assinar ou Baixar | Documento pendente de assinatura | Enviar Novo |
| Ler avisos e responder pesquisa | Semanal (inferida) | /portal > card Notificações > 'Ver todas' > /notificacoes → Comunicados > /comunicacao-interna > 'Marcar como lido' → Aba Pesquisas > 'Responder' | O que ainda não foi lido | Abrir o aviso |
| Atualizar dados e senha | Rara (inferida) | /portal > aba Meus Dados > salvar → ou /perfil > 'Salvar Alterações' → /perfil > 'Alterar Senha' | Dados atuais | Salvar |

### Externo sem login (candidato, signatário e quem verifica documento)

Onde usa: Celular, uso único, sem treinamento. Precisa de texto grande o bastante, passos claros e erro que explica.

Origem: Rotas públicas em App.tsx: /contratacao, /assinar-contrato/:token, /ciencia-medida/:token, /verificar-*. Não é papel do banco: o acesso é por código ou link.

| Tarefa | Frequência | Passo a passo | Procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Preencher dados da admissão | Uma vez por admissão | /contratacao > digitar código de acesso > 'Acessar Portal' → Passo Dados > preencher > salvar > passo Documentos | Em que passo está | Salvar e continuar |
| Enviar documentos | Uma vez por admissão | /contratacao, passo Documentos > enviar RG/CNH, CPF, comprovante e selfie (CTPS opcional) → Concluir > passo Contrato | O que falta enviar | Enviar arquivo |
| Ler e assinar o contrato | Uma vez por admissão | /contratacao, passo Contrato > assinar > passo Assinatura (conclusão) → ou link recebido > /assinar-contrato/:token > ver o contrato > 'Assinar' | Texto do contrato | Assinar |
| Dar ciência de medida disciplinar | Rara | Abrir o link > /ciencia-medida/:token → Ler a medida → Registrar ciência ou recusa | Medida aplicada e motivo | Registrar ciência |
| Verificar autenticidade | Rara | /verificar-contrato ou /verificar-ciencia > colar o hash → 'Verificar' > ler o resultado | Válido ou não | Verificar |

### Contabilidade (NÃO existe como perfil de login; tarefas do RH/admin com o escritório externo)

Onde usa: Escritório, operado por RH/admin, mensal. Valores à direita e comparação entre colunas importam mais que gráfico.

Origem: app_role = admin, gestor, rh, user, supervisor, coordenador: não há contabilidade. A contabilidade aparece como contato e autor de mensagem em CanalContabilidadePage.tsx:391. supervisor e coordenador existem no enum sem nenhum usuário (seed 20261117190000). O enum separado dp_user_role tem colaborador, gestor, rh, auditoria, admin e dpo, usado só no subsistema dp_*.

| Tarefa | Frequência | Passo a passo | Procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Gerar lançamentos contábeis da folha | Mensal (inferida) | /contabilidade > 'Selecionar Folha' → 'Gerar Lançamentos' → Conferir o Diário de Lançamentos | Débito, crédito e valor | Gerar Lançamentos |
| Exportar SPED | Mensal a anual (inferida) | /contabilidade > conferir status SPED → 'Exportar SPED' | Status do SPED | Exportar SPED |
| Trocar mensagens com o escritório | Semanal (inferida) | /contabilidade/canal > escolher conversa ou 'Nova' → Escrever e enviar → Marcar como resolvido ou arquivar | Última resposta e status | Enviar mensagem |
| Controlar guias e obrigações | Mensal (inferida) | /obrigacoes-fiscais > escolher competência → 'Gerar Guia' > escolher tipo > gerar → 'Paga' na linha após o pagamento | Guia vencida e vencimento | Gerar Guia |
| Calcular provisões | Mensal (inferida) | /provisoes > escolher referência → 'Calcular Provisões' → Conferir total por colaborador > exportar CSV ou PDF | Total provisionado | Calcular Provisões |

### Reconhecimento técnico

- Stack: React 19.3.1, TypeScript 6.0.3 strict, Vite 8, Tailwind CSS 4 via @tailwindcss/postcss com config JS, shadcn/ui (style default, base slate, components.json) sobre Radix, lucide-react, framer-motion 15, Recharts 3, TanStack Query 5, react-router-dom 7, react-hook-form + zod 4, tailwind-merge 3.7, Supabase (Auth, Postgres/RLS, Edge Functions). Testes Vitest e Playwright. PWA e Capacitor. Deploy na Vercel. Rotas em src/App.tsx (789 linhas): 122 telas + 404, sendo 25 com AdminRoute e 29 com PermissionRoute.
- Tokens: Variáveis CSS (HSL, claro e escuro) e bloco @theme em src/index.css (linha 16), que carrega o config por @config "../tailwind.config.js" (linha 4). tailwind.config.js mapeia fontFamily (linha 9), colors (17), borderRadius (73), boxShadow (78) e keyframes (95). cn() em src/lib/utils.ts:4. Fontes vêm do Google Fonts por link em index.html:29-30: Plus Jakarta Sans e Outfit (300 a 700) e JetBrains Mono (400 a 600). Não há @fontsource nem @font-face local no src. Documentação: docs/DESIGN-SYSTEM-TIPOGRAFIA.md e docs/ESCALA-GLOBAL-DESIGN-SYSTEM.md. Vitrine viva em /design-system.
- Componentes: 651 arquivos de componente, 129 compartilhados (tabela na seção 6).
- Referências de mercado com medidas e links: [PADRAO-ALVO.md, parte D](./PADRAO-ALVO.md#d-referências-de-mercado-proporção-não-cópia).

---

## 3. Inventário em números

### Linha de base (o placar que vai medir o progresso)

| Tema | O que mede | % no padrão | Conta |
| --- | --- | --- | --- |
| Fontes e texto | Tamanho de texto no código dentro da escala (12/14/16/18/24) | 54,2% | 3.289 de 6.067 classes de tamanho em src, sem testes e comentários |
| Fontes e texto | Tamanho definido por papel nomeado (text-h1, text-caption…) | 3,2% | 197 de 6.067 classes de tamanho |
| Fontes e texto | Tamanho na tela dentro da escala (12/14/16/18/24) | 36,4% | 8.352 de 22.914 textos renderizados a 1366 px (13 px sozinho = 49,1%) |
| Fontes e texto | Texto na tela com 12 px ou mais | 86,2% | 19.762 de 22.914 textos renderizados a 1366 px |
| Fontes e texto | Título de página em 24 px | 81,3% | 100 de 123 rotas; 4 das 23 fora são tela de erro por dado fictício |
| Fontes e texto | Páginas com PageLayout | 72,9% | 86 de 118 arquivos em src/pages |
| Fontes e texto | Pesos permitidos (400/500/600/700) | 99,9% | 2.844 de 2.846 classes de peso (2 font-black) |
| Fontes e texto | Cortes de fonte carregados que são usados | 84,6% | 11 de 13 cortes do index.html (peso 300 sem uso em 2 famílias) |
| Fontes e texto | Altura de linha com valor nomeado | 95,6% | 732 de 766 classes leading-* |
| Fontes e texto | Espaçamento entre letras com valor nomeado | 91,1% | 490 de 538 classes tracking-* |
| Fontes e texto | Rótulo em maiúsculas via text-overline | 7% | 32 de 457 (32 text-overline + 425 linhas uppercase com tracking à mão) |
| Fontes e texto | Campos com 16 px ou mais no celular | 0% | 0 de 174 campos medidos a 375 px |
| Cor | Cor: usos que já passam por token semântico | 93,1% | 15.127 / (15.127 + 447 crua + 146 branco/preto + 378 hex + 158 rgb/hsl) = 15.127 / 16.256, contagem por rg sem testes. Conservador: o hex inclui comentários e exceções legítimas. |
| Cor | Contraste de texto AA, tema escuro 1366 | 98,3% | 22.064 / 22.445 textos medidos em 123 rotas; texto sobre gradiente não é medido |
| Cor | Contraste de texto AA, tema claro 1366 | 89,7% | 20.036 / 22.333 textos medidos em 123 rotas; inclui falsos negativos de /documentos e /dashboard (troca de tema durante a captura) |
| Cor | Contraste de texto AA, celular 375 escuro | 97,2% | 8.459 / 8.700 textos medidos |
| Cor | Borda no padrão (border-border sem opacidade) | 4,3% | 73 / 1.693 usos de border-border |
| Cor | Botão default sem gradiente nem cor de módulo | 83,5% | (413 - 47 com gradiente limão - 21 com cor de módulo) / 413 = 345 / 413 |
| Espaço, forma e layout | espaço (valor na escala 0/4/8/12/16/24/32/48/64) | 78,8% | 9.958 / 12.633 usos de p/m/gap/space; aceitando 6px em selo/botão chega a no máximo 88,0% |
| Espaço, forma e layout | raio (valor em 8/12/16/full/0) | 89,6% | 3.387 / 3.781 usos; pelo nome canônico (sm/lg/2xl/full/none) cai para 57,6% (2.176) |
| Espaço, forma e layout | sombra (nome card/elevated/glow/none) | 41,3% | 325 / 786 usos; conta pelo nome, embora shadow-card hoje não renderize |
| Espaço, forma e layout | borda (border-border cheia) | 4,3% | 73 / 1.693 usos de border-border |
| Espaço, forma e layout | z-index (0/10/40/50) | 91,3% | 115 / 126 usos |
| Espaço, forma e layout | movimento (150-250ms em classe) | 58,4% | 80 / 137 classes duration-* (200 62, 150 10, [220ms] 5, [150ms] 2, [180ms] 1) |
| Espaço, forma e layout | breakpoints de tela (sm/md/lg/xl/2xl) | 93,4% | 1.297 / 1.388 prefixos de tela; incluindo container queries, 1.297 / 1.490 = 87,0% |
| Espaço, forma e layout | largura de modal (exata em 460/560/720/960) | 53,8% | (139 + 6 + 5 + 0) / 279 janelas |
| Espaço, forma e layout | altura de botão (32/36/40) | 80,5% | 1.149 / 1.428 usos de Button fora de components/ui |
| Espaço, forma e layout | altura de campo (32/36/40) | 96,1% | (639 Input + 304 Select) / (664 + 317) = 943 / 981 |
| Espaço, forma e layout | padding de card (24px ou 0 intencional) | 56,4% | 368 / 653 CardContent (padrão 268 + p-6 23 + pt-6 29 + p-0 48) |
| Componentes e ícones | KPI no componente oficial | 12,9% | 13 MetricCard / (13 + 88 instâncias JSX de 19 componentes locais); grades por map ficaram fora, então o real é menor |
| Componentes e ícones | Estado vazio oficial | 33,6% | 42 usos / (42 + 11 componentes locais + 72 células com texto solto) |
| Componentes e ícones | Indicador de carregando oficial | 57,9% | 212 Spinner / (212 + 154 Loader2 com animate-spin) |
| Componentes e ícones | Tabela oficial | 90,4% | 170 Table / (170 + 18 <table> fora de ui) |
| Componentes e ícones | Select oficial | 96,4% | 321 SelectTrigger / (321 + 12 <select>) |
| Componentes e ícones | Checkbox oficial | 69,8% | 37 Checkbox / (37 + 16 nativos) |
| Componentes e ícones | Busca oficial | 28,3% | (7 SearchInput + 10 DataTableToolbar) / (17 + 43 arquivos com lupa montada à mão) |
| Componentes e ícones | Paginação oficial | 59,3% | 16 AppPagination / (16 + 8 DataTablePagination + 3 próprias) |
| Componentes e ícones | Avatar oficial | 43,9% | 18 UserAvatar / (18 + 18 Avatar direto + 5 componentes em span ou div) |
| Componentes e ícones | Cabeçalho de página oficial | 77,1% | 91 de 118 arquivos *Page.tsx usam PageLayout ou um container Entity; o denominador inclui login e páginas públicas |
| Componentes e ícones | Button sem raio sobrescrito | 49,6% | 722 / 1.457 por AST |
| Componentes e ícones | Button com altura na escala 32/36/40px | 79,8% | (1.457 - 295) / 1.457 |
| Componentes e ícones | Input sem raio sobrescrito | 81% | (672 - 128) / 672 |
| Componentes e ícones | Select sem raio sobrescrito | 61,7% | (321 - 123) / 321 |
| Componentes e ícones | Card no raio de 16px | 91,4% | (643 - 49 xl - 6 3xl) / 643 |
| Componentes e ícones | Título de card sem tamanho sobrescrito | 23,3% | 80 / 343 |
| Componentes e ícones | Título de diálogo sem tamanho sobrescrito | 85,4% | 199 / 233 |
| Componentes e ícones | Ícone de botão em 16px | 61,2% | 666 / 1.089 ícones dentro de Button |
| Componentes e ícones | Ícone em tamanho da escala | 98,4% | (2.954 - 40 em px arbitrário - 7 em h-4.5) / 2.954 |
| Componentes e ícones | Ícone do menu igual ao da tela | 58,8% | 40 de 68 itens de menu cuja tela tem ícone no PageLayout |
| Estados e retorno | erro de leitura com nova tentativa | 50,5% | 50/99 telas que leem dados têm EstadoErro*/SyncErrorState/refetch na página ou nos componentes importados (script sobre src/pages; Contratação ficou fora por não estar conferida) |
| Estados e retorno | carregamento por esqueleto | 23,4% | 22/94 telas com carregamento usam só esqueleto; 52 usam só spinner, 8 só texto, 12 misturam |
| Estados e retorno | vazio de tabela com ação | 0% | 0/37 linhas vazias (TableCell colSpan) em src/pages têm botão |
| Estados e retorno | mutação com sucesso e erro declarados | 75,2% | 325/432 useMutation com toast de sucesso e de erro no próprio hook |
| Estados e retorno | botão de envio com trava | 81,4% | 140/172 botões com .mutate/mutateAsync inline ou type=submit têm disabled ligado ao envio (LoginForm, só usado em teste, fora) |
| Estados e retorno | botão de envio pelo componente padrão | 1,7% | 3/172 usam MutationButton |
| Estados e retorno | confirmação que cita o item | 62,3% | 43/69 ConfirmDialog interpolam o item no título ou na descrição |
| Estados e retorno | confirmação pelo componente único | 74,2% | 69 ConfirmDialog / (69 + 24 AlertDialog manuais) |
| Estados e retorno | confirmação com trava de envio | 92,8% | 64/69 ConfirmDialog recebem 'pendente' |
| Estados e retorno | estado de erro nos campos base | 0% | 0/4 (Input, Textarea, SelectTrigger, DatePicker) reagem a aria-invalid |
| Acessibilidade | Imagens com alt | 100% | 17/17 (AST) |
| Acessibilidade | Botões de ícone com nome | 98,9% | 450/455 (AST) |
| Acessibilidade | Labels ligadas ao campo | 98,4% | 1035/1052: 1010 com htmlFor + 25 envolvendo o campo |
| Acessibilidade | Diálogos com título | 98,1% | 212/216 (AST) |
| Acessibilidade | Campos com nome acessível | 90,5% | 1109/1226: 897 htmlFor + 198 aria + 14 envolvidos |
| Acessibilidade | Rotas sem campo órfão na tela | 68,3% | 84/123 (cap/cheio) |
| Acessibilidade | Diálogos que devolvem o foco | 43,8% | 39/89 janelas medidas |
| Acessibilidade | Rotas sem salto de título | 39,8% | 49/123 (cap/cheio) |
| Acessibilidade | Diálogos com descrição | 36,6% | 79/216 (AST) |
| Acessibilidade | Rotas com exatamente um H1 | 11,4% | 14/123 (cap/cheio) |
| Acessibilidade | Clicáveis não-botão com teclado | 4,3% | 2/46 (AST, sem contar stopPropagation) |
| Acessibilidade | Cabeçalho de coluna com scope | 2,3% | 25/1083 (AST) |
| Acessibilidade | Tabelas com nome | 2,1% | 4/190: 3 caption + 1 aria-label |
| Acessibilidade | Gráficos com alternativa | 0% | 0/51 (AST) |
| Textos e formatos | Mesmo nome no menu e no título da tela | 40,2% | 39/97 rotas do menu com rótulo idêntico ao h1 capturado |
| Textos e formatos | Breadcrumb correto em pt-BR | 31,3% | 10/32 rotas internas com 2 ou mais segmentos, com o rótulo calculado pela regra de Breadcrumbs.tsx; exclui 5 rotas públicas |
| Textos e formatos | Capitalização em frase | 42% | 819/1.948 textos com 2 ou mais palavras significativas (1.103 em Title Case, 26 mistos) |
| Textos e formatos | Moeda pela função central | 37,4% | 34 arquivos que usam formatCurrency de @/utils/format / (34 + 57 arquivos com formatação BRL própria); um arquivo pode contar nos dois lados |
| Textos e formatos | Competência em MM/AAAA | 14,7% | 5/34 pontos de exibição formatados; os outros 29 imprimem o valor cru |
| Textos e formatos | Máscara em CPF, CNPJ, telefone, CEP e PIS | 28,2% | 11/39 campos: CPF 3/12, CNPJ 1/6, telefone 4/15, CEP 3/5, PIS 0/1 |
| Textos e formatos | Máscara em campo de valor em reais | 9,8% | 5/51 campos de valor usam CurrencyInput |
| Textos e formatos | Reticências com caractere único | 26,5% | 87/328 textos |
| Textos e formatos | Placeholder de exemplo com Ex.: | 40,9% | 36/88 (34 com Ex: e 18 com E:) |
| Textos e formatos | Toast de sucesso sem exclamação | 73,5% | 453/616 |
| Textos e formatos | Valor ausente com travessão | 71,8% | 366/510 linhas |
| Textos e formatos | Grafia E-mail | 41,7% | 15/36 textos |
| Textos e formatos | Erro que orienta o próximo passo | 34,4% | 255/741 mensagens têm mais que a frase curta de falha (486 são só Erro ao X) |
| Navegação | Item ativo único no menu | 91,8% | 89 de 97 rotas do menu acendem um só item (startsWith simulado sobre todos os caminhos) |
| Navegação | Item do menu sem repetição | 99% | 97 destinos únicos / 98 itens |
| Navegação | Aba na URL | 0% | 0 de 42 telas com Tabs gravam a aba na URL; no navegador, 0 de 175 abas mudaram a URL |
| Navegação | Filtro na URL | 0% | 0 de 30 telas com busca ou filtro em useState |
| Navegação | Título da aba do navegador | 81,4% | 96 de 118 telas (91 com PageTitle e 5 pelo contêiner) |
| Navegação | Mesmo nome no menu e na aba do navegador | 64,6% | 51 de 79 telas comparadas |
| Navegação | Nome certo na trilha | 4,8% | 1 de 21 telas de 2º nível do menu |
| Navegação | Foco volta ao botão de origem | 43,8% | 39 de 89 janelas |
| Navegação | Janela some em até 600ms após Esc | 88,8% | 79 de 89 janelas |
| Navegação | Busca global cobre o menu | 24,7% | 24 de 97 destinos |
| Navegação | Trilha e Voltar únicos por tela | 27,1% | (118 - 86) / 118: as 86 telas com PageLayout podem repetir trilha e Voltar. É teto de risco: a repetição só aparece a partir do 2º nível |

### Fontes e texto

| Medida | Valor | Onde |
| --- | --- | --- |
| Ranking 1: 72 px | text-7xl, relógio do totem | /ponto/kiosk · src/pages/PontoKioskPage.tsx:349 (vitrine) |
| Ranking 2: 60 px | text-6xl, 404 | 404 · src/pages/NotFoundPage.tsx:13 (vitrine) |
| Ranking 3: 48 px | text-5xl, relógio | /ponto · src/components/ponto/PontoClockRegister.tsx:322 |
| Ranking 4: 48 px | text-5xl, sequência de pontualidade | /ponto · src/components/ponto/PontoStreakCard.tsx:98 |
| Ranking 5: 48 px | text-5xl, conformidade | /admin/sst/dashboard · src/pages/AdminSstDashboardPage.tsx:60 |
| Ranking 6: 48 px | text-5xl, emoji do tour | tour guiado · src/components/onboarding/GuidedTour.tsx:170 |
| Ranking 7: 36 px | text-display-xl, título de página | /dashboard · src/components/dashboard/DashboardHeader.tsx:19 |
| Ranking 8-9: 36 px | text-4xl, código do totem (2 campos) | /ponto/kiosk · src/pages/PontoKioskPage.tsx:371 e 400 (vitrine) |
| Ranking 10: 36 px | text-4xl, chamada do login | /login · src/pages/LoginPage.tsx:245 (vitrine) |
| Ranking 11: 36 px | text-4xl, progresso do ciclo | /avaliacao · src/components/avaliacao/CicloAtivoPanel.tsx:376 (protegida) |
| Ranking 12: 36 px | amostra do design system | /design-system · src/pages/DesignSystemPage.tsx:134 |
| Ranking 13-18: 30 px (h1 à mão) | text-3xl/700 | AdminPontoDivergenciasPage.tsx:237; AdminCatPage.tsx:256; AdminExtintoresPage.tsx:328; AdminAsoWorkflowPage.tsx:166; AdminSstDashboardPage.tsx:33 e 48 |
| Ranking 19-20: 30 px (h1 público) | text-3xl/700 | VerificarContratoPage.tsx:81; VerificarCienciaPage.tsx:98 |
| Ranking 21-30: 30 px (números e chamadas) | text-3xl / text-display | ESocialPage.tsx:308; ESocialComplianceScore.tsx:65; ESocialAuditDialog.tsx:107; SegurancaPage.tsx:178; AdminAgendamentoExamesPage.tsx:255; AdminClinicasPartnersPage.tsx:211; ContratosGeradosPage.tsx:276; SimuladorWhatIf.tsx:246; AnalyticsSection.tsx:628; TokenInput.tsx:48 |
| Classes de tamanho com 30 px ou mais | 63 no código (30 px: 51; 36: 6; 48: 4; 60: 1; 72: 1) | src, sem testes |
| Tamanho do título de página (h1) por rota, 1366 px | 36 px: /dashboard. 30 px (9): /admin/sst/cat, /admin/sst/extintores, /admin/sst/dashboard, /admin/ponto/divergencias, /design-system, /verificar-contrato e /verificar-ciencia (cada uma com e sem código). 20 px: /avaliacao/ninebox-preview. 60 px: /rota-inexistente (404). Sem h1 (11): /admin/idempotencia, /admin/operacao, /folha/compliance, /contratacao, /redefinir-senha, /assinar-contrato, /ciencia-medida e as 4 que abriram em tela de erro (/admin/manutencao, /admin/sst/aso, /contratos-gerados, /configuracoes/contratos-templates). 24 px: todas as outras 100 | 123 rotas capturadas (campo h dos .json, sem o h1 da marca) |
| Rotas com título de 30 px | 9 | /admin/ponto/divergencias, /admin/sst/cat, /admin/sst/dashboard, /admin/sst/extintores, /design-system, /verificar-ciencia (2), /verificar-contrato (2) |
| Rotas sem h1 próprio | 11, das quais 4 são tela de erro por dado fictício (não é defeito) | reais: /admin/idempotencia, /admin/operacao, /folha/compliance, /contratacao (h3 30 px), /assinar-contrato/:token, /ciencia-medida/:token, /redefinir-senha |
| Classe do título no PageLayout | text-2xl font-display font-medium = 24 px, peso 500, Jakarta | src/components/layout/PageLayout.tsx:93 |
| Páginas que usam PageLayout | 86 de 118 arquivos | src/pages |
| Quem faz título à mão | 6 h1 de 30 px internos, 6 h1 de 24 px, 4 cabeçalhos copiados e PageHeader (1 uso) | ver achados de título |
| Razão título ÷ corpo | 24÷13 = 1,85 na maioria; 30÷13 = 2,31; /dashboard 36÷12 = 3,0; alvo 24÷14 = 1,71 | corpo = tamanho mais frequente na rota |
| Razão título ÷ descrição | 24÷16 = 1,5 (descrição sem tamanho herda 16 px); alvo 24÷14 = 1,71 | src/components/layout/PageLayout.tsx:94 |
| h1 repetido na mesma tela | 105 de 123 rotas têm 2 ou mais h1 | src/components/layout/AppSidebar.tsx:700 |
| Classes de tamanho no código | 6.067: 3.113 Tailwind, 2.757 com valor solto, 197 papéis nomeados | src, sem testes e sem comentários |
| Tamanhos distintos no código | 35 (de 6 a 72 px) | src |
| Usos por tamanho (código) | 6:2 · 7,5:1 · 8:23 · 8,5:21 · 9:204 · 9,5:66 · 10:1.199 · 10,5:125 · 11:679 · 11,5:89 · 12:1.756 · 12,5:51 · 13:139 · 13,5:7 · 14:1.129 · 15:12 · 16:138 · 17:11 · 18:160 · 20:69 · 24:106 · 30:51 | src |
| Textos renderizados por tamanho | 8:43 · 9:268 · 10:1.975 · 11:687 · 12:3.391 · 13:11.251 · 14:2.948 · 16:1.663 · 18:94 · 20:76 · 24:256 · 30:42 · 36:8 · 48:2 | 22.914 textos, todas as rotas a 1366 px |
| Textos renderizados abaixo de 12 px | 3.152 de 22.914 (13,8%) | todas as rotas a 1366 px |
| Telas com mais texto abaixo de 12 px | /turnos 56% · /horas-extras 51% · /banco-horas 49% · /premiacoes 49% · /folha/calcular 45% · /ponto 36% · /dashboard 32% · /treinamentos 30% · /onboarding 29% · /esocial 28% | 1366 px |
| Ranking <12 px por módulo (text-[Npx], soma 2.388) | ponto 293 · avaliação 241 · recrutamento 206 · premiações 205 · treinamentos 154 · admissões/onboarding 125 · eSocial 118 · desligamentos 109 · turnos 106 · banco de horas/horas extras 105 · colaboradores 104 · administração 102 · painéis 82 · férias/afastamentos 80 · folha 70 · SST/EPI/exames 57 · base 53 · portal/benefícios/documentos 52 · cadastros 50 · pesquisas/comunicação 45 · medidas 31 | src/components/<pasta> + páginas do módulo |
| Textos abaixo de 10 px | 319 (o menor é 6 px) | src; 6 px em TrainingCover.tsx:189 |
| fontSize abaixo de 12 em gráficos recharts | 79 em 20 arquivos (menor: 9) | DashboardExecutivoPage 12, FolhaDashboard 10, TelemetryCharts 8, IndicadoresPessoalPage 7, RelatoriosAnalyticsTab 6, RewardsSimulator 6 |
| Legendas de gráfico sem tamanho (herdam 16 px) | 13 | <Legend> sem wrapperStyle |
| Pesos no código | medium 1.130 · semibold 985 · bold 662 · normal 67 · black 2 · light 0 | src |
| Pesos renderizados | 400: 14.932 · 500: 6.456 · 700: 888 · 600: 638 | 1366 px |
| Famílias no código | font-body 1.109 · font-display 979 · font-mono 210 · font-heading 2 | src |
| Cortes de fonte carregados | 13 (JetBrains 400/500/600; Outfit e Jakarta 300-700); peso 300 tem 0 usos nas duas famílias | index.html:30 |
| font-display (exibição da fonte) | swap, correto | index.html:30 |
| Fallback das famílias | só sans-serif | tailwind.config.js:10; src/index.css:295 e 305 |
| Alturas de linha | 766 usos: tight 291, none 177, snug 169, relaxed 85; 34 com valor solto | src |
| Espaçamento entre letras | 538 usos em 18 valores: wider 197, wide 102, widest 96, tight 67; 48 com valor solto | src |
| Rótulos em maiúsculas | 579 linhas com uppercase, 425 com tracking à mão, contra 32 usos de text-overline | 186 arquivos |
| Combinações de título | h1: 11 · h2: 22 · h3: 30 · h4: 17 receitas diferentes de tamanho+peso | 241 tags h1-h5 |
| Tamanhos de CardTitle | 11 tamanhos em 344 usos (81 no padrão) | src |
| Campos com 16 px ou mais no celular | 0 de 174 | todas as rotas a 375 px (139 em 13 px) |

### Cor

| Medida | Valor | Onde |
| --- | --- | --- |
| Paleta crua do Tailwind (slate/blue/emerald...) | 447 usos em 71 arquivos (inventário dizia 443) | src/**, sem testes. Top: AfastamentoTimeline 47, ContratacaoPage 41, TrabalhoHierarquiaTab 24, SSTKPIs 24, filter-chip 18, AfastamentoTable 18, SystemHealthTab 15 |
| Branco/preto fixo | 146 usos em 63 arquivos | TrainingCover 23, LoginPage 9, ContratacaoPage 8, TurmaCard 7, AnalyticsSection 6 |
| Hex no código | 378 em 49 arquivos (inclui comentários e alguns números de PR do tipo #546) | CentralAjustesPainel 49, competenciasComum 45, PontoEquipeStatusCard 37, SeletorCor 29, WorkflowDesigner 27 |
| rgb()/hsl() literais | 158 em 36 arquivos | vagasGradients 50, jornadaEtapas 20, TrilhaBanner 11 |
| Usos de cor semântica | 15.127 usos, 759 classes distintas | inventário |
| Tokens de cor sem nenhum uso real | 16 nomes: tasks, gravacoes, sales, zapp, loggi (cada um com -foreground), rank-gold/silver/bronze, sidebar-primary (+foreground), sidebar-ring; mais finance/store/level-foreground | src/index.css e tailwind.config.js |
| Contraste medido, escuro 1366 | 22.064 de 22.445 textos aprovados (98,3%); 381 falhas | 123 rotas |
| Contraste medido, claro 1366 | 20.036 de 22.333 aprovados (89,7%); 2.297 falhas, parte por artefato de captura em /documentos e /dashboard | 123 rotas |
| Contraste medido, celular 375 escuro | 8.459 de 8.700 aprovados (97,2%) | 123 rotas |
| Par que mais reprova no claro | muted-foreground sobre muted 4,34:1, 415 ocorrências em 110 rotas | menu, atalho de teclado, abas |
| Par que mais reprova no escuro | muted-foreground/60 da busca do cabeçalho 2,9:1, 111 rotas | src/components/layout/Header.tsx:64 |
| text-muted-foreground com opacidade | 163 usos (/70 42, /60 36, /80 32, /40 18, /50 17, /30 13, outros 5); cerca de 113 em texto e 42 em ícone | src/** |
| Borda de campo (--input) contra o fundo | 1,25:1 no claro e 1,22:1 no escuro (mínimo 3:1) | src/index.css:124 e :263 |
| Anel de foco (--ring) no claro | 1,13:1 no fundo e 1,25:1 no cartão; no escuro 15:1 | src/index.css:125 |
| border-border com opacidade | 1.693 usos, 73 puros | src/**; /30 é o mais comum. /30 sobre cartão: 1,10:1 claro e 1,03:1 escuro |
| Botão default repintado com gradiente limão | 47 | 26 arquivos aproximadamente; lista no achado |
| Botão de ação com cor de módulo | 21 | 15 arquivos |
| Arquivos com gráfico (recharts) | 25, com 8 paletas próprias em hex | Passivo, Férias, Metabase, Benefícios, Ponto, Folha, Telemetria, Premiações |
| Vermelhos concorrentes | destructive 1.085 classes, destructive-vivid 223, danger cerca de 46, status-rejeitada 3, mais hex #EF4444/#FF4545 | src/** |

### Espaço, forma e layout

| Medida | Valor | Onde |
| --- | --- | --- |
| Usos de espaçamento (p/m/gap/space) | 12.633 usos, 360 classes, 33 valores em px | src/**/*.tsx/ts sem testes |
| Espaço fora da escala 4/8/12/16/24/32/48/64 | 2.675 usos; 6px=1.165, 10px=540, 2px=456, 20px=167, 14px=116, 40px=61, 36px=41 | NovaVagaDialog 61, AuditoriaAdmissoesContent 42, DesempenhoVagasDialog 41, TrilhaAuditoriaDesligamentos 40, DesligamentoDetailSheet 38, premiacoes/AuditoriaTab 37 |
| Espaço arbitrário [Npx] | 234 usos | horas-extras (AprovacoesPendentes 34, HistoricoSolicitacoes 21, Cabecalho 7) e banco-horas (Extrato 29, Filtros 19, Alerta 18, Kpis 14) |
| Raios | 3.781 usos, 37 classes, 17 valores em px; 12px tem dois nomes (rounded-xl 1.199 e rounded-lg 898) | src inteiro; rounded-[10px] 43, [14px] 17, [11px] 12, [9px] 11, [8px] 11 |
| Sombras | 786 usos, 90 classes; 54 usos arbitrários em 40 formas | premiacoes/AuditoriaTab 18, CertificadosSegmentos 5, InscricoesSegmentos 5 |
| Card base sem sombra (shadow-card inexistente) | 648 usos de <Card>; box-shadow computado = none nos dois temas | src/components/ui/card.tsx:8 e :12; medido com o CSS gerado em navegador |
| Opacidades de border-border | 13 opacidades + cheia em 1.693 usos: /30 582, /40 422, /50 225, /60 177, /20 109, cheia 73, /10 44, /70 31, /25 11, /80 9, /5 4, /55 3, /45 2, /85 1 | GestaoCandidatos 25, premiacoes/AuditoriaTab 25, AuditoriaAdmissoesContent 23, TrilhaAuditoriaDesligamentos 22 |
| z-index | 126 usos, 16 valores; z-10 61, z-50 46; arbitrários de 1 a 600 | PontoGeoMapa (401/500/600), GuidedTour (200/201), MobileQuickActions (60/70), toast (100), OrigemHomologacao (120) |
| Durações em classe | 137 usos, 17 nomes/valores; 7 usos em classe inexistente (fast 4, base 1, slow 1, normal 1) | duration-200 62, duration-300 26, duration-500 7 |
| Durações em Framer Motion | 94 usos, 23 valores distintos (0 a 12 s) | src/**/*.tsx |
| Curvas de animação | ao menos 10 curvas distintas (ease-out, ease-in-out, linear, easeIn e 6+ cubic-bezier) | PageTransition, index.css, cascade-motion, entradaDashboard, estruturaAnimacoes, Trilha |
| Breakpoints de tela | 1.388 usos, 28 prefixos; 71 usos em 20 larguras arbitrárias | AuditoriaTab 21, PontoAdjustmentRequests 18, BancoHorasKpis 5, TrilhasFiltros 5 |
| Prefixos contando container queries | 1.490 usos, 55 prefixos; 173 arbitrários em 30 arquivos | CertificadosFiltros 17, TurmasPainel 15, TurmasFiltros 13, PontoBancoHorasCard 10 |
| Janelas (Dialog/Alert/Cascade) | 279 janelas em 6 molduras, 21 larguras: 380 1, 384 3, 425 2, 440 2, 448 33, 460 139, 500 6, 512 22, 520 5, 540 2, 560 6, 576 6, 600 3, 620 2, 672 20, 720 5, 768 12, 896 7, 900 1, 940 1, 1000 1 | src/pages e src/components |
| Janelas com moldura própria (DialogPrimitive.Content) | 11: 480 (3), 512 (4), 520, 560, 672, 1040 | avaliacao (6) e admissoes (5) |
| Proposta de 4 tamanhos | sm 460 (380-460) = 180 janelas; md 560 (500-576) = 47; lg 720 (600-768) = 42; xl 960 (896-1040) = 10 | agrupamento das 279 janelas |
| DialogContent sem limite de altura | 151 de 193; 21 deles com 6 campos ou mais | GovernancaDadosPage:658 (10 campos), PensoesPage:186 (9), SSTProgramasTab:372 (8), ContasBancariasTab:138 (8) |
| Largura do modal em tela 375 | 375px (encosta nas duas bordas) em 42 de 42 aberturas medidas | *__inter.json |
| Painéis laterais (Sheet) | 4 usos, 3 larguras: 384 (2), 512, 576 | sheet.tsx:33/35, ContratosGeradosPage:481, DesligamentoDetailSheet:400 |
| Alturas de botão | 1.428 botões, 19+ alturas: 36 623, 32 505, 28 162, 44 42, 24 35, 40 21, 48 8, 56 6, 96 5, 34 4 | 28px: MedidasTable 10, FeriasActions 8; 44px: LoginPage 5, settings/InlineTabs 4 |
| Alturas de campo | Input 664 (36 em 609, 32 em 19, 44 em 16, 40 em 11); Select 317 (36 em 282, 40 em 16, 32 em 6) | src/**/*.tsx |
| Padding de CardContent | 653 usos: padrão 268, p-4 138, p-0 48, pt-6 29, p-3 29, p-6 23, pt-4 18, p-5 10, p-8 5 | src/**/*.tsx |
| Páginas com padding próprio dentro do main | 12 páginas; 48px no lugar de 24px | 9 páginas Admin*, ContratosGerados, ContratoTemplates, FeriasProgramacao |
| Sobra lateral direita (1366/1920) | perfil 415/969; importacao 260/537; beneficios/novo 83/360; admin/security 25/133; dashboard 0/108; design-system 0/208 | capturas *__d1366 e *__d1920 |
| Larguras máximas max-w | 84 valores em 420 usos | src/**/*.tsx |
| Larguras e alturas arbitrárias | 366 classes em 1.018 usos | AprovacoesPendentes 33, ExtratoBancoHoras 31, GestaoCandidatos 24 |

### Componentes e ícones

| Medida | Valor | Onde |
| --- | --- | --- |
| Arquivos de produção lidos por AST / elementos JSX | 1.354 / 34.066 | src/ (sem testes) |
| Desenhos diferentes de cartão de indicador (KPI) | cerca de 27; valor de 11px a 30px | oficial: src/components/dashboard/MetricCard.tsx:136 (13 usos); 19 componentes locais somam 88 instâncias JSX, fora as grades geradas por map |
| Selo de status | 1 oficial (cerca de 16 usos), 8 selos de domínio duplicados, 86 mapas de status em 67 arquivos (contagem por regex) | oficial: src/components/ui/status-badge.tsx:35 |
| Estado vazio | 42 usos oficiais; 11 componentes locais; 72 células de tabela com texto solto | oficial: src/components/ui/empty-state.tsx; células em 50 arquivos |
| Estado de erro | 41 usos de EstadoErroConsulta, 4 de SyncErrorState, 7 versões locais | RelogiosPanel, CertificadosPainel, TreinamentosTabela, TreinamentosCatalogo, OnboardingPage, InscricoesPainel, TurmasPainel |
| Carregando | Spinner 212 usos; Loader2 girando direto 154 em 92 arquivos; 2 PageLoader; Skeleton 112 | src/components/ui/spinner.tsx; src/App.tsx:138 |
| Diálogo | DialogContent 193; 17 larguras sobrescritas além da base; ConfirmDialog 69; AlertDialog montado à mão 22; CascadeDialogFrame 28; AnimatedCascadeDialog 21; Sheet 4 | src/components/ui/dialog.tsx:28 (base 460px) |
| Tabela | Table 170 usos; <table> crua 18 | 17 arquivos fora de ui |
| Select | Radix 321 gatilhos; <select> nativo 12 | 6 arquivos |
| Checkbox | Checkbox 37 usos; <input type=checkbox> 16; radio nativo 1 | src/pages e src/components |
| Busca com lupa | SearchInput 7 usos, DataTableToolbar 10; lupa montada à mão em 43 arquivos; 19 combinações de altura, raio e recuo | src/components/ui/search-input.tsx |
| Seletor de filtro com rótulo embutido | FiltroSelect definido 6 vezes, mais CampoFiltro e ConteudoFiltro; alturas 24, 36, 40 e 44px | admissões, desligamentos, ponto, recrutamento, treinamentos (2), horas extras |
| Pílula de filtro | 7 implementações; alturas de 32, 34, 36 e 38px | src/components/ui/filter-chip.tsx é a oficial |
| Abas | TabsList 55, 38 com raio, altura ou fundo sobrescrito; AnimatedTabsList 5 | src/components/ui/tabs.tsx:14 |
| Paginação | AppPagination 16; DataTablePagination 8; 3 próprias | CandidatosPainel:495, AuditoriaTab:401, CentralAuditoriaTimeline:229 |
| Data | DatePicker 13; Input date 96; Calendar direto 3; mês nativo cru 1 | src/components/ui/date-picker.tsx:60 |
| Avatar | UserAvatar 18; Avatar montado à mão 18; 9 componentes locais | oficial: src/components/ui/user-avatar.tsx |
| Cabeçalho de página | PageLayout em 86 de 118 arquivos de página, mais 5 pelo contêiner Entity (91 no total); 27 sem nenhum dos dois; PageHeader 1 uso; h1 cru 31 | src/components/layout/PageLayout.tsx:93 |
| Seletor de empresa | 3 implementações, 2 em uso e 1 morta | empresa/EmpresaSelector (menu), layout/EmpresaSelector (cabeçalho), layout/EmpresaSwitcher (0 usos) |
| <button> cru | 137 em 96 arquivos; 123 fora de components/ui; 19 são links de texto | src/ |
| <input> cru | 36 em 28 arquivos | 17 checkbox/radio, 11 arquivo, restante texto, número, mês e faixa |
| Cartão feito com div (borda, raio, bg-card, padding) | 63 em 36 arquivos | CentralAjustesDetalhesDialog 8, DesligamentoDetailSheet 5; inclui barras e diálogos legítimos |
| Button: total e variantes | 1.457; outline 521, ghost 442, padrão 418, destructive 18, secondary 9, link 7 | 452 arquivos |
| Button: variantes de gamificação fora da vitrine | premium 1, gradient-success 2, gradient-xp 0, glass 0 | DashboardHeader:46, PendenciasDetailDialog:171, CentralAjustesDetalhesDialog:287 |
| Button com degradê escrito na className | 68 em 44 arquivos | ex.: SSTPage:171, FeriasPage:179 |
| Button com raio sobrescrito | 735 em 271 arquivos | rounded-xl 389, rounded-lg 304 |
| Button com altura fora de 32/36/40px | 295 em 145 arquivos | h-7 166, h-11 46, h-6 36, h-12 8, h-[32px] 7, h-14 6 |
| Input / Select com raio sobrescrito | 128 em 63 arquivos / 123 em 64 arquivos | src/ |
| Card com raio sobrescrito | 2xl redundante 301; xl 49; 3xl 6 | 643 usos de Card |
| CardTitle com tamanho sobrescrito | 263 de 343, em 10 tamanhos diferentes | text-sm 110, base 81, lg 31, h3 17, xl 6, xs 6, 3xl 5, 2xl 4 |
| Style inline | 171 em 95 arquivos; a maioria dinâmica (largura, posição, cor de série) | fonte fixa só em RewardsSimulator:336 e :339 |
| Ícones lucide | 2.954 usos, 249 nomes | h-4 1.345, h-3.5 526, h-3 445, h-5 348, h-8 62 |
| Ícones com tamanho fora da escala | 40 em px arbitrário em 19 arquivos; mais 7 em h-4.5, só na área protegida | horas-extras 16, banco-horas 9 |
| strokeWidth divergente | 3 ícones lucide (1 em área protegida) | CentralAjustesPaginacao:71, MaisTurmasCard:57, CicloAtivoPanel:150 |
| Ícone por contexto | Button: h-4 666, h-3.5 244, h-3 131, h-5 24; menu suspenso: 47 e 47; CardTitle: h-4 95, h-5 56; DialogTitle: h-5 29, h-4 6 | src/ |
| Emoji como ícone | 118 ocorrências em 110 linhas | SST, Relatórios, Integrações, Workflows, Telemetria, Ponto, Dashboard e outros |
| Ícone do menu diferente do ícone da tela | 28 de 68 telas comparáveis; 98 itens usam só 50 ícones | src/components/layout/AppSidebar.tsx |

### Estados e retorno

| Medida | Valor | Onde |
| --- | --- | --- |
| Telas que leem dados e mostram erro com 'tentar de novo' em algum ponto | 50 de 99 | src/pages + componentes importados (até 3 níveis); 49 telas não mostram nada quando a leitura principal falha |
| Telas em que o próprio arquivo da página trata o erro | 45 de 118 | src/pages/*Page.tsx |
| Telas com carregamento só por spinner / só esqueleto / só texto / misto | 52 / 22 / 8 / 12 (94 telas) | src/pages, fora de botões |
| Ocorrências de spinner fora de botão × esqueleto × texto 'Carregando' cru | 238 × 244 × 47 | src/pages + src/components (sem ui) |
| Formas distintas de carregar | Spinner, Loader2 solto, spinner por borda CSS, Skeleton, família module-skeleton (9 exports), 8 esqueletos locais, animate-pulse manual, texto cru, 2 PageLoader | src/components/ui/spinner.tsx, skeleton.tsx, module-skeleton.tsx, src/App.tsx:138 |
| Componentes de carregamento sem nenhum uso | 3 | DashboardSkeleton (module-skeleton.tsx:118), ListPageSkeleton (:148), LoadingSpinner (spinner.tsx:25) |
| Vazio de tabela em texto cru (TableCell colSpan) | 75 no sistema, 37 em src/pages; 0 das 37 com botão | src/pages e src/components |
| Mutações com toast de sucesso e de erro no próprio useMutation | 325 de 432 | src/**; 94 sem onError caem na rede global de src/lib/queryClient.ts:15 |
| Chamadas com toast de erro em dobro (local + rede global) | ~24 | colaborador-detalhes, OnboardingPage, AmbientesDrPage, RelogiosPanel |
| Mutações sem nenhum retorno de sucesso | 3 | RubricasPage.tsx:178, CamposCustomizadosTab.tsx:118, useNotificacoes.ts:100 |
| Botões que disparam mutation ou submit e travam durante o envio | 140 de 172 | src/**/*.tsx; 32 aceitam clique duplo (mais 2 Switch) |
| Uso do MutationButton (padrão do projeto) | 3 de 172 | CentralAjustesPaginacao.tsx:76/86, ContratoTemplatesPage.tsx:118 |
| ConfirmDialog que cita o item no título/descrição | 43 de 69 | 24 dos 26 genéricos são exclusão/inativação |
| ConfirmDialog com 'pendente' | 64 de 69 | src/components e src/pages |
| Confirmações montadas à mão com AlertDialog | 24 (12 sem trava de envio) | fora do ConfirmDialog e do useNavigationGuard; 3 em área protegida |
| Ações destrutivas/definitivas em 1 clique, sem confirmação | 20 pontos | 7 exclusões, 8 desvínculos/encerramentos, 5 rejeições em 4 telas |
| Grafia do rótulo de envio | Salvando... 40 × Salvando… 11; Enviando... 4 × Enviando… 8; Carregando... 12 × Carregando… 16 | src/** |
| Ações só no hover, sem versão para toque/teclado | 29 pontos | opacity-0 group-hover:opacity-100 em botões/grupos de ação |
| Matriz ui — Button | tem hover, focus-visible, disabled; falta active em 7 de 10 variantes e falta loading | src/components/ui/button.tsx |
| Matriz ui — Input, Textarea, SelectTrigger, DatePicker | tem foco e disabled; falta hover e falta erro (aria-invalid) | input.tsx:8, textarea.tsx:8, select.tsx:27, date-picker.tsx:60 |
| Matriz ui — Checkbox, Switch, RadioGroupItem | tem focus-visible e disabled; falta hover, active e erro | checkbox.tsx:1, switch.tsx:1, radio-group.tsx:1 |
| Matriz ui — Slider, Tabs, FilterChip, Badge | Slider: anel de 1px e sem hover; Tabs: sem hover; FilterChip: sem disabled/active; Badge: hover e foco em selo não clicável | slider.tsx:23, tabs.tsx:29, filter-chip.tsx:267, badge.tsx:6 |
| Matriz ui — Dropdown, Command, Dialog/Sheet close, Calendar, SelectItem | completos para o uso atual | dropdown-menu.tsx, command.tsx, dialog.tsx, sheet.tsx, calendar.tsx |
| Sistemas de toast no ar ao mesmo tempo | 2 (sonner e Radix) | src/providers/ToastProvider.tsx:5; Radix usado por cep-input, cnpj-input e usePendencias |

### Acessibilidade

| Medida | Valor | Onde |
| --- | --- | --- |
| Telas com 2 H1 visíveis (marca do menu + título) | 104 de 123 (14 com 1; 4 com 0; 1 com 3) | cap/cheio/*.json, d1366, campo h |
| Telas com salto de nível de título (H1 para H3 ou pior) | 74 de 123 | cap/cheio/*.json, d1366 |
| Títulos no código | h1 31, h2 54, h3 100, h4 41, h5 1, CardTitle (h3) 343 em 194 arquivos | AST de 781 .tsx fora de testes |
| Campos sem nome acessível | 117 de 1226 (109 sem nada, 8 com label solto ao lado) | AST, fora de components/ui |
| SelectTrigger sem nome | 43 de 317 | AST |
| Input sem nome / SearchInput sem nome | 42 de 664 / 7 de 7 | AST |
| Switch sem nome / Checkbox sem nome | 6 de 45 / 3 de 37 | AST |
| Label sem htmlFor e sem envolver o campo | 17 de 1052 | AST |
| Campos sem rótulo na tela renderizada | 70 campos em 39 de 123 rotas (lista cortada em 10 por rota) | cap/cheio, semLabel |
| Botões de ícone sem nome (elemento button) | 5 no código, mais 2 TooltipTrigger sem nome (7 botões 12x12 em /folha/calcular) | AST e cap/cheio |
| Elementos não-botão clicáveis | 54: 8 só stopPropagation, 46 com ação, 2 com teclado completo | AST, divclic |
| Ações que só aparecem com o mouse (opacity-0 + group-hover) | 29 pontos interativos sem regra de foco; 4 já corretos | grep em src, sem testes |
| Tabelas sem nome (caption ou aria-label) | 186 de 190 | AST |
| Cabeçalhos com scope="col" | 25 de 1083 | AST |
| Cabeçalhos de coluna vazios | 28 em 26 arquivos | AST, descontados a definição em ui/table e 1 th com checkbox |
| Tabelas com aria-sort | 0 | grep |
| Diálogos sem título acessível | 4 de 216 | AST |
| Diálogos sem descrição | 137 de 216 (136 também sem aria-describedby) | AST |
| Diálogos medidos que perdem o foco ao fechar | 50 de 89 (28 no início da página, 22 em outro elemento) | cap/cheio/*__inter.json, 123 rotas |
| Gráficos recharts sem nome ou alternativa | 51 de 51 em 24 arquivos | AST, ResponsiveContainer |
| SVG à mão sem role nem aria | 12 | AST |
| Arquivos que importam framer-motion / pontos com MotionConfig | 324 / 5 | grep |
| Animações infinitas | 10 em framer-motion; classes: animate-spin 180, animate-pulse 81, animate-bounce 4 | AST e grep |
| Contraste do anel de foco no tema claro | 1,13:1 no fundo e 1,25:1 no card (mínimo 3:1) | contraste.txt; --ring em index.css:125 |
| Contraste da borda de campo | claro 1,25 (fundo) e 1,38 (card); escuro 1,22 e 1,11 | contraste.txt; --input |
| Alvos menores que 24px (sem o link de pular) | 110 itens (lista cortada em 10 por rota) | cap/cheio, alvoMenor24 |
| Telas sem título próprio na aba do navegador | 22 de 118 páginas | grep de PageTitle/Helmet/EntityPageContainer |
| Imagens sem alt / iframes sem title / lang | 0 de 17 / 0 de 2 / pt-BR correto | AST e index.html |

### Textos e formatos

| Medida | Valor | Onde |
| --- | --- | --- |
| Textos de interface extraídos por AST | 14.894 (8.740 JSX, 616 toast.success, 327 toast.error, 414 mensagens de safeErrorMessage, 482 placeholders) | src/**/*.tsx e .ts, sem testes |
| Rotas do menu com nome do menu igual ao h1 | 39 de 97 (7 sem h1: 4 por falha de dado fictício, 3 por falta real) | AppSidebar.tsx x h1 capturado em tela |
| Tabela menu / h1: divergências por sigla ou preposição omitida | Controle Acesso / Controle de Presença & Acesso; Gerador Docs / Gerador de Documentos; Canal Ética / Canal de Ética; Pesquisas Clima / Pesquisas de Clima & eNPS; Diagnóstico Migração / Diagnóstico da Migração; Compliance Folha / (sem h1); Canal Contabilidade; Vínculos Promo | AppSidebar.tsx:129,170,185,189,221,247,327,355 |
| Tabela menu / h1: dois nomes para a mesma tela | Clínicas Parceiras / Clínicas Credenciadas; Descontos & Consignados / Hub de Descontos Estratégicos; Premiações 10/10 / Hub de Premiações; Despesas / Reembolsos & Despesas; Rescisão / Calculadora de Rescisão; Bancário (CNAB/Pix) / Gestão Bancária; Avaliação & Performance / Gestão de Desempenho; Reincidência (Analytics) / Analytics de Reincidência; Divergências de Ponto / Divergências AFDT; Segurança (Alertas) / Central de Segurança; Agendamento de Exames / Autoagendamento de Exames; Telemetria / Telemetria de Queries; EPIs / Equipamentos de Proteção Individual; Exames / Exames Ocupacionais | menu, h1 e PageTitle |
| Tabela menu / h1: h1 acrescenta palavra | Afastamentos / Gestão de Afastamentos; Faltas / Gestão de Faltas; Escalas / Escalas de Trabalho; Jornadas / Jornadas de Trabalho; Holerites / Holerites Digitais; Assinaturas / Assinaturas Digitais; Importação / Importação em Massa; Movimentações / Movimentações de Pessoal; Onboarding / Jornada de Onboarding; Planos de Saúde / Planos de Saúde e Seguros; Provisões / Provisões Mensais; Recrutamento / Recrutamento & Seleção; Relatórios / Relatórios Analíticos; Rubricas / Rubricas da Folha; Times / Times e Equipes; Workflows / Workflows de Aprovação; eSocial / Central eSocial; Horas Extras / Solicitações de Hora Extra; Backup e Exportação / Backup; Comunicação / Comunicação Interna; Cargos & Salários (PCS) / Plano de Cargos e Salários | menu e h1 capturado |
| Tabela rota / breadcrumb (rotas com 2 ou mais segmentos) | 10 de 32 corretos. /folha/compliance = Folha de Pagamento > Detalhes; /ferias/programacao = Férias > Detalhes; /medidas-disciplinares/analytics = Medidas Disciplinares > Detalhes; /admin/sst/clinicas = Admin > Sst > Clinicas; /admin/security = Admin > Security; /admin/diagnostico-migracao = Admin > Diagnostico migracao; /promo-brindes/vinculos = Promo brindes > Vinculos | src/components/layout/Breadcrumbs.tsx:97 |
| Capitalização: Title Case x frase x misto | 1.103 / 819 / 26. Botão 240/350/4; rótulo de campo 259/174/6; título de card e modal 390/230/13; cabeçalho de tabela 73/48/0; aba 44/14/3; título de página 57/3; menu 40/0 | textos com 2 ou mais palavras significativas |
| Reticências: três pontos x caractere único | 241 textos em 163 arquivos x 87 textos em 64 arquivos (Salvando... 40 x Salvando… 11) | src |
| Implementações locais de moeda | cerca de 38, além de formatCurrency de src/utils/format.ts:118. currency: 'BRL' aparece 65 vezes em 58 arquivos. Nomes: formatCurrency, fmt, brl, fmtMoney, fmtCurrency, formatCurrencyBRL, formatPreco, formatValue, maskCurrency | 17 em pages, 26 em components, restante em utils, services, hooks e lib |
| Implementações locais de data | cerca de 35, além de formatDate, formatDateTime e formatDateLong | src |
| Implementações de tamanho de arquivo | 6 funções e 5 cálculos soltos no JSX | lib/utils.ts:26, backupService.ts:105, arquivosFiscaisService.ts:54, DocumentosPage.tsx:259, ArquivosAdmissaoLista.tsx:38, FileUploadField.tsx:24; soltos em DespesasPage, DocumentoTimeline, GerarAEJDialog, GerarAFDDialog, MedidaContestacaoDialog |
| Moeda com centavos incompletos na tela (R$ 23.387,6) | 2 funções com minimumFractionDigits: 0 e 7 pontos com toLocaleString sem dígitos | FolhaPage:42, DashboardPage:307; MovimentacoesPage:782, ImportacaoPage:217, PlanosSaudePage:505,664,667, PensoesPage:327 e contratacaoService:75 |
| Competência exibida crua (AAAA-MM) | 29 pontos em 23 arquivos; 5 pontos formatados | folha, obrigações, provisões, descontos, portal, vales, contabilidade, bancário |
| Data exibida crua (AAAA-MM-DD) | 32 expressões em 17 arquivos | ficha do colaborador, movimentações, despesas, sindicatos, férias, importação AFDT |
| Decimal com ponto (33.3%, 0.00%) | 47 linhas com toFixed(1 a 3) em componentes de tela | DashboardExecutivoPage, IndicadoresPessoalPage, PontoPage, AdminIdempotenciaPage, relatórios e telemetria |
| Expressões que imprimem campo status, tipo, categoria ou ação direto do registro | 183 em 128 arquivos (inclui casos com rótulo aplicado antes); cerca de 70 confirmadas sem rótulo | src/**/*.tsx |
| replace de underscore só na primeira ocorrência | 5 usos | WorkflowsPage:275, FolhaPage:214, TodosCiclosTable:221,326, CandidatoTimeline:122 |
| Campos sem máscara | CPF 9 de 12; CNPJ 5 de 6; telefone 11 de 15; CEP 2 de 5; PIS 1 de 1; moeda 46 de 51 | inputs de formulário |
| Abreviação de exemplo em placeholder | Ex.: 36; Ex: 34; E: 18 | 482 placeholders |
| Emojis em texto de interface | 46 ocorrências em 21 arquivos | SST, relatórios, integrações, ponto, telemetria, workflows, dashboard |
| Selo 10/10 em texto de tela | 7 (2 em área protegida) | AppSidebar:125, PremiacoesPage:408, DescontosPage:176, AfastamentosPage:295, RecrutamentoPage:459, AvaliacaoPage:1139, NineBoxMatriz:117 |
| Termos em inglês (ocorrências/arquivos) | Workflow(s) 36/15, Turnover 19/9, Dashboard 19/11, Compliance 15/12, Headcount 11/7, Pipeline 10/7, Upload 8/7, Timeline 7/6, Analytics 7/6, Hub 5/3, Insights 5/4, Kanban 3/3 | textos de tela |
| Mensagens de erro | 741 no total; Erro ao 347, Não foi possível 100, Falha 68; 486 só dizem a falha, sem próxima ação; 9 sem dizer o quê | toast.error e safeErrorMessage |
| Toasts de sucesso | 616: 163 com exclamação, 153 com ponto, 300 sem pontuação; 88 com "com sucesso" | toast.success |
| Valor ausente: hífen x travessão | 144 linhas com hífen x 366 com travessão | src/**/*.tsx |
| Email x E-mail | 21 textos em 15 arquivos x 15 textos em 15 arquivos | textos de tela |
| Campos cujo único nome é o placeholder | 14 em 9 arquivos (fora buscas e filtros) | SimuladorWhatIf, PontoGeofencingPainel, CampaignWizard, AdminEpisFichasPage, AdminPontoDivergenciasPage, AdminRegimentoInternoPage, CanalContabilidadePage, PontoKioskPage, VerificarContratoPage |
| Acento faltando em texto visível | 2 textos, além dos breadcrumbs gerados pelo endereço | TrilhaAuditoriaDesligamentos.tsx:508, usePonto.ts:65 |

### Navegação

| Medida | Valor | Onde |
| --- | --- | --- |
| Itens do menu lateral | 98 itens, 97 destinos únicos (só /sst repete), 8 grupos + Meu Portal | src/components/layout/AppSidebar.tsx |
| Tamanho dos grupos | Administração 20, Remuneração 17, Gestão de Pessoas 14, Tempo 12, SST 11, Documentos 10, Principal 7, Estrutura 6 | src/components/layout/AppSidebar.tsx |
| Área útil da lista do menu em 1366x768 | cerca de 326px (42% da altura): 238px fixos em cima e cerca de 198px embaixo; 9 dos 98 itens visíveis | capturas d1366 |
| Altura estimada da lista com todos os grupos abertos | 98 x 32px = 3.136px, sem contar os títulos de grupo | AppSidebar.tsx:397 e 643 |
| Rotas do menu que acendem dois itens ao mesmo tempo | 8 de 97 | AppSidebar.tsx:463 e 506 |
| Ícones distintos no menu | 50 para 98 itens; 15 ícones usados 3 vezes ou mais (FileCheck 5x) | AppSidebar.tsx |
| Itens visíveis a todos que levam a Acesso Restrito sem permissão | 24 (23 exigem auditoria.read, 1 exige colaboradores.read) | AppSidebar.tsx x App.tsx |
| Telas protegidas sem item de menu | 9: /beneficios/novo, /colaboradores/novo, /empresas/novo, /ferias/programacao, /folha/calcular, /notificacoes, /perfil, /ponto/kiosk, /seguranca | inventario/estado/rotas.json |
| Cabeçalho em 375px | transborda em 112 rotas; 86px em 80 delas e até 275px em /colaboradores/:id | capturas d375 |
| Topo do 1º bloco de conteúdo em 1366 | mediana 184px, mínimo 87, máximo 667 (119 telas) | capturas d1366 |
| Topo do 1º bloco de conteúdo em 375 | mediana 238px, máximo 1055 (/medidas-disciplinares/analytics) | capturas d375 |
| Links mortos na trilha | 25: 16 para /admin, 8 para /admin/sst, 1 para /admin/ponto | src/components/layout/Breadcrumbs.tsx:82 |
| Telas de 2º nível do menu com nome igual na trilha | 1 de 21 (Telemetria) | Breadcrumbs.tsx:6-97 |
| Telas com PageLayout (2ª trilha e 2º Voltar) | 86 de 118 | src/components/layout/PageLayout.tsx |
| Telas com abas | 42 arquivos; 0 gravam a aba na URL; 1 lê (/configuracoes) | src/pages |
| Abas clicadas no navegador | 175 abas em 45 telas; 0 mudaram a URL | capturas __inter.json (123 arquivos) |
| Telas com filtro ou busca só em useState | 30; 0 na URL | src/pages |
| Janelas abertas e fechadas com Esc | 89: 79 sumiram em até 600ms e 10 demoraram mais, mas fecharam | capturas __inter.json |
| Retorno do foco ao fechar | 89 medidas: 39 no botão de origem, 22 em outro elemento, 28 no início da página | capturas __inter.json |
| Saída padrão da janela em cascata | 0,28 + 0,55 + 0,12 x (blocos - 1): mínimo 0,83s | src/components/ui/cascade-motion.ts:49-52 |
| Cobertura da busca Ctrl K | 24 de 97 destinos do menu | src/components/ui/command-palette.tsx |
| Buscas sem acento que não acham nada | 14 de 14 termos testados (admissoes, beneficios, relatorios, usuarios, integracoes...) | command-palette.tsx:327, função replicada em node sobre os 28 comandos |
| Telas sem título na aba do navegador | 22 de 118: 15 internas e 7 públicas | src/pages |
| Menu x título da aba | 51 iguais e 28 diferentes em 79 comparadas | AppSidebar.tsx x PageTitle |

### Título, corpo e altura até o primeiro dado, por rota (1366 × 768)

Medidas em px. "Corpo" é o tamanho de letra mais frequente na tela. "Linhas que cabem" = espaço entre a primeira linha e o fim da tela.

| Rota | Título | Corpo | Título ÷ corpo | Início do conteúdo | Início da 1ª linha da tabela | Altura da linha | Linhas que cabem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/admin/ambientes-dr` | 24 | 13 | 1,85 | 187 | — | — | — |
| `/admin/diagnostico-migracao` | 24 | 13 | 1,85 | 243 | — | — | — |
| `/admin/idempotencia` | sem título | 13 | — | 164 | — | — | — |
| `/admin/manutencao` | sem título | 13 | — | 112 | — | — | — |
| `/admin/operacao` | sem título | 13 | — | 136 | — | — | — |
| `/admin/ponto/divergencias` | 30 | 13 | 2,31 | 184 | — | — | — |
| `/admin/security` | 24 | 13 | 1,85 | 160 | 589 | 76 | 2 |
| `/admin/sst/agendamentos` | 24 | 13 | 1,85 | 187 | 458 | 69 | 4 |
| `/admin/sst/aso` | sem título | 13 | — | 112 | — | — | — |
| `/admin/sst/cat` | 30 | 13 | 2,31 | 184 | 446 | 33 | 9 |
| `/admin/sst/clinicas` | 24 | 13 | 1,85 | 187 | 464 | 105 | 2 |
| `/admin/sst/dashboard` | 30 | 13 | 2,31 | — | — | — | — |
| `/admin/sst/epis` | 24 | 13 | 1,85 | 200 | — | — | — |
| `/admin/sst/extintores` | 30 | 13 | 2,31 | 192 | — | — | — |
| `/admin/sst/regimento` | 24 | 13 | 1,85 | 180 | — | — | — |
| `/admin/telemetria` | 24 | 13 | 1,85 | 156 | — | — | — |
| `/administracao-papeis` | 24 | 13 | 1,85 | 218 | 533 | 65 | 3 |
| `/admissoes` | 24 | 13 | 1,85 | 234 | — | — | — |
| `/afastamentos` | 24 | 13 | 1,85 | 337 | — | — | — |
| `/assinar-contrato/demo-token-123` | sem título | 12 | — | 278 | — | — | — |
| `/assinaturas` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/assistente-ia` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/auditoria` | 24 | 13 | 1,85 | 162 | 479 | 65 | 4 |
| `/auth/callback` | 24 | 12 | 2,00 | 334 | — | — | — |
| `/avaliacao` | 24 | 13 | 1,85 | 162 | 739 | 49 | 0 |
| `/avaliacao/ninebox-preview` | 20 | 13 | 1,54 | 253 | — | — | — |
| `/backup` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/banco-horas` | 24 | 13 | 1,85 | 145 | 484 | 70 | 4 |
| `/beneficios` | 24 | 13 | 1,85 | 234 | 969 | 53 | 0 |
| `/beneficios/beneficio-plano-saude/editar` | 24 | 13 | 1,85 | — | — | — | — |
| `/beneficios/novo` | 24 | 13 | 1,85 | — | — | — | — |
| `/calculadora-rescisao` | 24 | 13 | 1,85 | 162 | 1097 | 62 | 0 |
| `/canal-etica` | 24 | 13 | 1,85 | 222 | 271 | 65 | 7 |
| `/cargos-salarios` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/cargos` | 24 | 13 | 1,85 | 162 | 389 | 67 | 5 |
| `/centros-custo` | 24 | 13 | 1,85 | 162 | 283 | 69 | 7 |
| `/ciencia-medida/demo-token-123` | sem título | 14 | — | 362 | — | — | — |
| `/colaboradores` | 24 | 13 | 1,85 | 100 | 439 | 67 | 4 |
| `/colaboradores/editar/mock-1` | 24 | 13 | 1,85 | 112 | — | — | — |
| `/colaboradores/mock-1` | 24 | 13 | 1,85 | 187 | — | — | — |
| `/colaboradores/novo` | 24 | 13 | 1,85 | 112 | — | — | — |
| `/comunicacao-interna` | 24 | 13 | 1,85 | 194 | — | — | — |
| `/configuracoes` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/configuracoes/contratos-templates` | sem título | 13 | — | 112 | — | — | — |
| `/contabilidade` | 24 | 13 | 1,85 | 238 | 567 | 117 | 1 |
| `/contabilidade/canal` | 24 | 13 | 1,85 | 243 | — | — | — |
| `/contratacao` | sem título | 10 | — | 414 | — | — | — |
| `/contratos-gerados` | sem título | 13 | — | 112 | — | — | — |
| `/controle-acesso` | 24 | 14 | 1,71 | 136 | 351 | 56 | 7 |
| `/convenios` | 24 | 13 | 1,85 | 278 | 327 | 69 | 6 |
| `/dashboard-executivo` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/dashboard` | 36 | 12 | 3,00 | 169 | — | — | — |
| `/departamentos` | 24 | 13 | 1,85 | 87 | 284 | 66 | 7 |
| `/descontos` | 24 | 13 | 1,85 | 162 | 504 | 65 | 4 |
| `/design-system` | 30 | 13 | 2,31 | 236 | — | — | — |
| `/desligamentos` | 24 | 13 | 1,85 | 234 | 947 | 81 | 0 |
| `/despesas` | 24 | 13 | 1,85 | 136 | 351 | 93 | 4 |
| `/documentos` | 24 | 12 | 2,00 | 222 | 271 | 69 | 7 |
| `/empresas` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/empresas/editar/mock-empresa-1` | 24 | 13 | 1,85 | 259 | — | — | — |
| `/empresas/novo` | 24 | 13 | 1,85 | 259 | — | — | — |
| `/epis` | 24 | 13 | 1,85 | 162 | 505 | 86 | 3 |
| `/escalas` | 24 | 13 | 1,85 | 222 | 271 | 69 | 7 |
| `/esocial` | 24 | 13 | 1,85 | 210 | — | — | — |
| `/exames` | 24 | 13 | 1,85 | 162 | 441 | 81 | 4 |
| `/faltas` | 24 | 13 | 1,85 | 162 | 403 | 73 | 5 |
| `/feriados` | 24 | 13 | 1,85 | 162 | 211 | 56 | 9 |
| `/ferias` | 24 | 14 | 1,71 | 186 | 980 | 56 | 0 |
| `/ferias/programacao` | 24 | 13 | 1,85 | 172 | — | — | — |
| `/financeiro-bancario` | 24 | 13 | 1,85 | 238 | 617 | 56 | 2 |
| `/folha` | 24 | 13 | 1,85 | 162 | 412 | 69 | 5 |
| `/folha/calcular` | 24 | 13 | 1,85 | 245 | — | — | — |
| `/folha/compliance` | sem título | 12 | — | 100 | — | — | — |
| `/gerador-documentos` | 24 | 13 | 1,85 | 208 | — | — | — |
| `/governanca-dados` | 24 | 13 | 1,85 | 294 | 415 | 65 | 5 |
| `/holerites` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/horas-extras` | 24 | 13 | 1,85 | 149 | 665 | 50 | 2 |
| `/importacao` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/indicadores-pessoal` | 24 | 13 | 1,85 | 518 | — | — | — |
| `/integracoes` | 24 | 13 | 1,85 | 162 | 977 | 65 | 0 |
| `/jornadas` | 24 | 13 | 1,85 | 162 | 283 | 69 | 7 |
| `/lgpd` | 24 | 13 | 1,85 | 162 | 370 | 61 | 6 |
| `/locais-trabalho` | 24 | 13 | 1,85 | 162 | 284 | 65 | 7 |
| `/login` | 24 | 12 | 2,00 | 334 | — | — | — |
| `/lotacoes` | 24 | 13 | 1,85 | 222 | 271 | 69 | 7 |
| `/medidas-disciplinares` | 24 | 13 | 1,85 | 162 | 842 | 181 | 0 |
| `/medidas-disciplinares/analytics` | 24 | 13 | 1,85 | 667 | 1350 | 32 | 0 |
| `/movimentacoes` | 24 | 13 | 1,85 | 210 | 331 | 105 | 4 |
| `/notificacoes` | 24 | 13 | 1,85 | 194 | — | — | — |
| `/obrigacoes-fiscais` | 24 | 13 | 1,85 | 162 | 370 | 61 | 6 |
| `/onboarding` | 24 | 13 | 1,85 | 214 | — | — | — |
| `/organograma` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/passivo-trabalhista` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/pensoes` | 24 | 13 | 1,85 | 222 | 271 | 69 | 7 |
| `/perfil` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/pesquisas-clima` | 24 | 13 | 1,85 | 150 | — | — | — |
| `/planos-saude` | 24 | 13 | 1,85 | 210 | 331 | 69 | 6 |
| `/ponto` | 24 | 13 | 1,85 | 162 | 1997 | 30 | 0 |
| `/ponto/kiosk` | 24 | 16 | 1,50 | 276 | — | — | — |
| `/portal` | 24 | 13 | 1,85 | 234 | — | — | — |
| `/premiacoes` | 24 | 13 | 1,85 | 152 | — | — | — |
| `/promo-brindes` | 24 | 13 | 1,85 | 222 | 271 | 73 | 6 |
| `/promo-brindes/vinculos` | 24 | 13 | 1,85 | 247 | 372 | 69 | 5 |
| `/provisoes` | 24 | 13 | 1,85 | 234 | 509 | 67 | 3 |
| `/recrutamento` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/redefinir-senha` | sem título | 16 | — | 296 | — | — | — |
| `/relatorios` | 24 | 13 | 1,85 | 226 | — | — | — |
| `/rota-inexistente` | 60 | 13 | 4,62 | — | — | — | — |
| `/rubricas` | 24 | 13 | 1,85 | 162 | 306 | 61 | 7 |
| `/seguranca` | 24 | 13 | 1,85 | 162 | — | — | — |
| `/seguros-vida` | 24 | 13 | 1,85 | 278 | 327 | 69 | 6 |
| `/sindicatos` | 24 | 13 | 1,85 | 162 | 283 | 69 | 7 |
| `/sst` | 24 | 13 | 1,85 | 340 | 903 | 56 | 0 |
| `/times` | 24 | 13 | 1,85 | 162 | 283 | 69 | 7 |
| `/treinamentos` | 24 | 13 | 1,85 | 154 | 431 | 82 | 4 |
| `/turnos` | 24 | 13 | 1,85 | 202 | — | — | — |
| `/usuarios` | 24 | 13 | 1,85 | 498 | — | — | — |
| `/vales` | 24 | 13 | 1,85 | 278 | 327 | 69 | 6 |
| `/verificar-ciencia` | 30 | 16 | 1,88 | 375 | — | — | — |
| `/verificar-ciencia/demo-token-123` | 30 | 16 | 1,88 | 320 | — | — | — |
| `/verificar-contrato` | 30 | 16 | 1,88 | 375 | — | — | — |
| `/verificar-contrato/demo-token-123` | 30 | 16 | 1,88 | 320 | — | — | — |
| `/workflows` | 24 | 13 | 1,85 | 162 | — | — | — |

### Contraste de cada par de cores

Calculado por script. Negrito = abaixo de 4,5:1, reprovado para texto.

| Tema | Cor do texto | Fundo da página | Card | Suave | Menu | Selo (10% sobre o card) |
| --- | --- | --- | --- | --- | --- | --- |
| Claro | `foreground` | 16,55 | 18,22 | 15,03 | 18,22 | 14,81 |
| Claro | `muted-foreground` | 4,81 | 5,29 | **4,37** | 5,29 | 4,65 |
| Claro | `primary` | **1,13** | **1,25** | **1,03** | **1,25** | **1,21** |
| Claro | `destructive` | **4,36** | 4,80 | **3,96** | 4,80 | **4,11** |
| Claro | `destructive-vivid` | **4,36** | 4,80 | **3,96** | 4,80 | **4,11** |
| Claro | `success` | **2,89** | **3,18** | **2,63** | **3,18** | **2,86** |
| Claro | `warning` | **1,94** | **2,14** | **1,76** | **2,14** | **1,98** |
| Claro | `info` | **2,59** | **2,85** | **2,35** | **2,85** | **2,57** |
| Claro | `danger-primary` | **4,36** | 4,80 | **3,96** | 4,80 | **4,11** |
| Claro | `xp` | 5,15 | 5,67 | 4,68 | 5,67 | 4,89 |
| Claro | `coins` | **1,73** | **1,90** | **1,57** | **1,90** | **1,78** |
| Claro | `streak` | **2,64** | **2,90** | **2,40** | **2,90** | **2,61** |
| Claro | `aqua` | **3,01** | **3,32** | **2,74** | **3,32** | **2,97** |
| Claro | `primary-foreground` sobre `primary` | 15,61 | | | | |
| Claro | `destructive-foreground` sobre `destructive` | 4,80 | | | | |
| Claro | `success-foreground` sobre `success` | **3,18** | | | | |
| Claro | `warning-foreground` sobre `warning` | 8,52 | | | | |
| Claro | `info-foreground` sobre `info` | **2,85** | | | | |
| Claro | `xp-foreground` sobre `xp` | 5,67 | | | | |
| Claro | `coins-foreground` sobre `coins` | 9,59 | | | | |
| Claro | `secondary-foreground` sobre `secondary` | 15,03 | | | | |
| Escuro | `foreground` | 14,23 | 12,93 | 12,07 | 14,49 | 10,09 |
| Escuro | `muted-foreground` | 6,16 | 5,60 | 5,23 | 6,27 | 4,85 |
| Escuro | `primary` | 15,01 | 13,63 | 12,73 | 15,28 | 10,70 |
| Escuro | `destructive` | **2,19** | **1,99** | **1,85** | **2,23** | **1,93** |
| Escuro | `destructive-vivid` | 4,95 | **4,49** | **4,20** | 5,04 | **4,13** |
| Escuro | `success` | 6,82 | 6,19 | 5,78 | 6,94 | 5,36 |
| Escuro | `warning` | 9,01 | 8,19 | 7,64 | 9,17 | 6,93 |
| Escuro | `info` | 7,10 | 6,45 | 6,03 | 7,23 | 5,53 |
| Escuro | `danger-primary` | 4,95 | **4,49** | **4,20** | 5,04 | **4,13** |
| Escuro | `xp` | **3,30** | **3,00** | **2,80** | **3,36** | **2,79** |
| Escuro | `coins` | 9,85 | 8,95 | 8,35 | 10,03 | 7,48 |
| Escuro | `streak` | 6,45 | 5,85 | 5,47 | 6,56 | 5,21 |
| Escuro | `aqua` | 8,88 | 8,06 | 7,53 | 9,04 | 6,74 |
| Escuro | `primary-foreground` sobre `primary` | 15,61 | | | | |
| Escuro | `destructive-foreground` sobre `destructive` | 7,27 | | | | |
| Escuro | `success-foreground` sobre `success` | **2,33** | | | | |
| Escuro | `warning-foreground` sobre `warning` | 9,37 | | | | |
| Escuro | `info-foreground` sobre `info` | **2,24** | | | | |
| Escuro | `xp-foreground` sobre `xp` | 5,67 | | | | |
| Escuro | `coins-foreground` sobre `coins` | 9,59 | | | | |
| Escuro | `secondary-foreground` sobre `secondary` | 11,22 | | | | |

### Imagens, avatares e menu

| Medida | Valor | Onde |
| --- | --- | --- |
| Largura do menu lateral | 256 px aberto, 64 px recolhido | `src/components/layout/AppSidebar.tsx:688` |
| Tamanhos de avatar escritos na tela | 7 (20, 24, 28, 32, 36, 40 e 64 px) | usos de `Avatar` com `h-*`/`w-*` em `src` |
| Logotipo Gov.br no login | 16 px de altura, proporção preservada | `src/pages/LoginPage.tsx:616` |
| Imagem distorcida | nenhum auditor relatou caso nas capturas; não houve medição por script | capturas em 375, 1366 e 1920 px |

---

## 4. Espaços vazios e quebras, por tela e largura

"sem defeito" = tela vista e aprovada naquela largura. O defeito do cabeçalho e do menu, comum a todas as telas, está na etapa E001 e não se repete aqui.

| Tela | Vazio 1366 | Vazio 1920 | Quebra 375 | Quebra 1366 | Quebra 1920 | Conteúdo extremo |
| --- | --- | --- | --- | --- | --- | --- |
| `/beneficios` | Dashboard: conteúdo passa 889px da dobra (sem sobra); os 2 cards de gráfico têm cerca de 360px em branco quando não há adesões. Aba Auditoria: 280px vazios abaixo. | Dashboard passa 577px da dobra; mesmos 2 cards em branco. | Barra de abas corta 'Auditoria' e a página rola 54px para o lado. | sem defeito de corte | sem defeito | Nomes longos quebram linha sem sobrepor; legenda da pizza com nomes técnicos ocupa mais que o gráfico. |
| `/beneficios/novo` | 83px à direita e 182px abaixo; além disso a metade direita do formulário (cerca de 440 de 896px) fica vazia. | 360px à direita e 494px abaixo; metade direita do formulário vazia. | sem defeito | Campos espremidos em meia largura; Elegibilidade 27px abaixo do rótulo vizinho. | Igual a 1366. | Não se aplica (campos vazios). |
| `/beneficios/beneficio-plano-saude/editar` | 83px à direita e 154px abaixo; metade direita do formulário vazia. | 360px à direita e 466px abaixo; metade direita vazia. | sem defeito | Mesma meia largura do cadastro. | Igual a 1366. | Nome longo cabe no campo com rolagem interna. |
| `/descontos` | Sem sobra (passa 51px da dobra). | 261px abaixo; aceitável para 5 linhas. | Botão 'Novo Empréstimo' sai 134px da tela (150px em Adiantamentos); tabela rola 467px. | sem defeito de corte | sem defeito | Valores e nomes quebram em 2 linhas; nada sobrepõe. |
| `/despesas` | Sem sobra. | sem defeito (10 de 10 visíveis) | sem defeito de página; tabela rola 765px dentro do card. | Tabela 30px mais larga que o card: a coluna Ações fica cortada; nome em 3 linhas e data em 2. | sem defeito | Valor grande quebra em 2 linhas no indicador e o ícone encolhe para cerca de 4px. |
| `/convenios` | 166px abaixo com 4 linhas; aceitável. | 478px abaixo com 4 linhas. | Barra de abas passa 69px da tela. | Consignados: ações em texto quebram em 2 linhas (linha de até 97px). | sem defeito | Os 2 ícones de ação empilham e a linha cresce. |
| `/vales` | sem defeito (tabela passa 317px da dobra) | sem defeito | sem defeito de página; tabela rola dentro do card. | sem defeito de corte | sem defeito | 'R$' separa do número em 2 linhas e os 2 ícones empilham (linha de cerca de 105px). |
| `/planos-saude` | sem defeito | sem defeito | Aba 'Seguros de Vida (11)' sai 21px da tela. | Card colado nas abas (8px contra 24px das outras telas). | Igual a 1366. | Ícones empilham e o valor quebra em 2 linhas. |
| `/seguros-vida` | Apólices sem sobra; Colaboradores 235px e Sinistros 274px abaixo com 3 linhas cada, aceitável. | sem defeito em Apólices | sem defeito de página; apólice e valor quebram em 2 a 3 linhas. | Ações soltas no meio da última coluna (cerca de 60px à direita; cerca de 145px na aba Colaboradores). | Mesmo desalinhamento, mais largo. | Apólice e valores quebram em 2 linhas; ícones não empilham (bom). |
| `/pensoes` | 222px abaixo com 4 linhas; aceitável. | 534px abaixo com 4 linhas; aceitável. | sem defeito de página; tabela rola 328px dentro do card. | Ações soltas, cerca de 60px antes da borda direita. | Ações cerca de 130px antes da borda direita. | Os 2 ícones empilham; linha passa de 69 para cerca de 105px. |
| `/promo-brindes` | 60px; sem defeito | 372px abaixo com 6 linhas; aceitável. | Página rola 228px para o lado: busca, botão e tabela saem da tela; o quadrado do ícone fica espremido. | sem defeito | sem defeito | sem defeito: valor à direita não quebra e a descrição corta em 1 linha. |
| `/promo-brindes/vinculos` | Sem sobra (passa 155px da dobra). | 157px; sem defeito | Botão 'Novo Vínculo' e coluna Ações saem 26px da tela. | Título do card alinhado 8px à direita das colunas; coluna de 100px só com uma seta. | Igual a 1366. | Não exercitado: nomes de time e brinde não vieram na demonstração. |
| `/documentos` | sem defeito: tabela ocupa a largura (sobra direita 0) | sem defeito: tabela ocupa a largura (sobra 0) | sem rolagem lateral da página; a tabela rola dentro do card e a coluna Tipo aparece cortada | sem quebra; título da célula Nome fica cerca de 8px acima das outras células | sem quebra; mesmo desalinhamento da célula Nome | nome longo quebra em 3 linhas e leva a linha a cerca de 95px; não trunca |
| `/gerador-documentos` | 153px livres embaixo | 497px livres embaixo com 4 cards por fileira; aceitável para 8 modelos | sem quebra | cards de 208px e 192px na mesma fileira (2 fileiras desiguais), botões desalinhados | mesma desigualdade de altura | sem quebra observada |
| `/assinaturas` | 211px livres embaixo | 523px livres embaixo; cards de lista esticados de ponta a ponta | QUEBRA: metadados passam por cima do selo e do olho, data sai do card (82px de rolagem lateral, 100px com texto longo) | sem quebra | sem quebra | piora a sobreposição em 375 (100px); em 1366 o título trunca sem dica |
| `/contratos-gerados` | conteúdo recuado 24px a mais de cada lado (título em x=303 em vez de 280) | mesmo recuo de 24px por lado | sem quebra na versão vazia | chips de status e período caem em 2 fileiras | sem quebra | não verificado: dado fictício cai na tela de erro |
| `/configuracoes/contratos-templates` | conteúdo recuado (título em x=312); painel vazio de contratos vencendo ocupa cerca de 250px | container centralizado com margem extra, diferente das outras telas | sem quebra na versão vazia | sem quebra | sem quebra | não verificado: dado fictício cai na tela de erro |
| `/esocial` | sem sobra; pelo contrário, os cards empurram a lista para y=572 | sem defeito de sobra | QUEBRA: 3 botões do cabeçalho saem 338px da tela (8 elementos fora); abas em 3 linhas; indicadores empilhados 1 por linha | título Eventos eSocial em 2 linhas e filtros em 2 fileiras; triângulo do painel lateral esmagado | sem quebra | títulos dos avisos laterais truncados sem dica |
| `/auditoria` | vão entre a busca (máx. 448px) e os filtros; vão de cerca de 64px antes do card | o mesmo vão cresce com a largura | sem rolagem lateral da página | sem quebra; busca de 44px ao lado de filtros de 36px | sem quebra | sem quebra observada |
| `/lgpd` | 224px livres embaixo com 3 linhas; aba Conformidade usa cerca de 20% da largura | 536px livres embaixo; Conformidade com vazio grande à direita | QUEBRA: 7 abas saem 580px da tela; 5 indicadores em 2 colunas deixam 1 sozinho | sem quebra | sem quebra | altura dos cards de indicador fica desigual |
| `/governanca-dados` | sem defeito de sobra | sem defeito de sobra | QUEBRA: abas saem 28px; no diálogo Nova entrada a opção Criptografada fica cortada | sem quebra; lupa cerca de 2px fora do centro do campo | sem quebra | sem quebra observada em 1366 |
| `/canal-etica` | 303px livres embaixo; botão sozinho em faixa de 60px acima da tabela | 615px livres embaixo | sem quebra | sem quebra | sem quebra | sem quebra observada |
| `/comunicacao-interna` | 22px livres embaixo | 334px livres embaixo | QUEBRA: título do comunicado espremido em 3 a 5 linhas pelos selos na mesma linha | sem quebra; protocolo cortado em ETICA-20 em todas as linhas | mesmo corte de protocolo | em 375 o título longo piora o aperto |
| `/assinar-contrato/:token` | sem defeito: card centralizado de cerca de 577px | sem defeito: card centralizado | sem quebra | sem quebra | sem quebra | não verificado: só o estado de link inválido renderiza |
| `/verificar-contrato` | sem defeito: bloco centralizado de cerca de 672px | sem defeito | sem quebra | sem quebra | sem quebra | não se aplica |
| `/verificar-contrato/:hash` | sem defeito | sem defeito | sem quebra | sem quebra | sem quebra | não verificado para resultado válido |
| `/ciencia-medida/:token` | só um alerta de cerca de 90px no meio da tela | o mesmo alerta com mais vazio ao redor | sem quebra | sem quebra | sem quebra | não verificado: só o estado de link inválido renderiza |
| `/verificar-ciencia` | sem defeito: bloco centralizado | sem defeito | sem quebra | sem quebra | sem quebra | não se aplica |
| `/verificar-ciencia/:hash` | sem defeito | sem defeito | sem quebra | sem quebra | sem quebra | não verificado para resultado válido |
| `/dashboard` | Grade de KPI com 5 colunas e 4 cards (1 coluna vazia, ~20% da largura). Cards com vão interno: Passivo 241 de 363px, Indicadores 135 de 363px, '64 Atenção' 134 de 377px. Ações Rápidas 6+2 (4 células vazias) | Conteúdo limitado a 1400px (108px mortos de cada lado, demais telas usam 1616px). Mesma coluna vazia nos KPIs; Painel x Saúde com alturas 308 x 265px | Linha 'Fallback / Recharts / Atualizar' vaza 38px do conteúdo; rótulos da Saúde viram 'Turno…', 'Absent…' | Rótulos Turnover/Absenteísmo/Passivo/Férias somem no card Saúde (sobra '', '.', 'P…', 'F…'); 4º alerta cortado ao meio na lista de 192px | Rótulo 'Absenteís…' ainda cortado; sparkline dos KPIs é uma linha reta sem informação | Valor de KPI vira 'R$ 123.45…' com title; layout não estoura além do já listado |
| `/dashboard-executivo` | 6 KPIs em 5 colunas: 6º card sozinho, 4 células vazias e uma linha extra de 127px. Aba Estrutura com metade direita vazia em um trecho de 555px | 217px livres abaixo do conteúdo; mesma linha 5+1 de KPIs | Barra de 5 abas vaza 329px: 'Estratégia & Orçamento' e 'Análise Detalhada' fora da tela | Sem corte além do cabeçalho global; 4 células vazias nos KPIs | sem defeito | Cards de KPI crescem de 117 para 209px e R$ quebra em 2 linhas |
| `/indicadores-pessoal` | Estado vazio de ~330px empurra os KPIs para y=519; abaixo, 4 KPIs com traço e 5 cards vazios (página de 1334px) | Mesmo padrão; conteúdo passa 254px da dobra só com blocos vazios | sem defeito | sem defeito | sem defeito | Sem estouro (dados fictícios vieram sem indicadores) |
| `/passivo-trabalhista` | Composição: rosca fixa ocupa a largura do card e deixa ~50px para a lista | Composição com 118 de 456px sem uso; demais áreas ocupadas | Valores da Composição vazam 32px; ações do cabeçalho passam 13px da borda e o selo de competência quebra em 2 linhas | Valores R$ da Composição cortados na borda da tela (vazam 21px); rótulos em 3 linhas; legenda duplicada sobre a rosca | sem corte; legenda duplicada permanece | Vazamento sobe para 78/89px; KPI vira 'R$ 123.456.…' sem title |
| `/relatorios` | Distribuição Salarial com ~220px totalmente em branco; aba Exportar com 7 cards em 3 colunas (2 células vazias) | 82px livres abaixo; mesmo card em branco | Seletor de formato 65px fora da tela à direita das abas; aba Agendamentos rola 89px | sem defeito | sem defeito | KPIs com alturas 132/132/117/132 (faltou h-full) |
| `/organograma` | sem defeito (lista usa a largura toda) | Vão de ~900px entre nome/cargo e e-mail; busca com 778px | Nome cortado para 'Thia…', 'Car…' enquanto o cargo aparece inteiro; barra de ações em 2 linhas | sem defeito | sem defeito | A 375 o cargo longo vaza 248px (cortado pelo contêiner) e empurra o e-mail; a 1366 o cargo toma o lugar do nome |
| `/assistente-ia` | sem defeito (chat 547px, sugestões 541px) | Coluna de sugestões com 446px ao lado do chat de 860px; ~400px de vão entre sugestões e campo | Na abertura o campo de pergunta fica coberto pela barra inferior (barra começa em y=745, campo em y=717–761) | sem defeito | sem defeito | sem defeito |
| `/portal` | Meus Dados com 309px mortos à direita; Pesquisas com 466px e Regimento com 443px livres abaixo | Meus Dados segue em 672px; Visão Geral preenche bem | Barra de 6 abas vaza 406px: só 2 abas e meia visíveis | sem defeito | sem defeito | sem defeito a 1366 |
| `/notificacoes` | Lista limitada a 896px enquanto filtros e KPIs usam 1062px: 166px mortos à direita | 720px mortos à direita da lista | Botão 'Marcar Lidas' cortado: vaza 17px | sem defeito | sem defeito | KPI com rótulo longo fica 32px mais alto que os vizinhos |
| `/perfil` | 415px mortos à direita (formulário de 672px colado à esquerda) | 969px mortos à direita (60% da largura útil) | Selo 'Pronto para Instalar' em 3 linhas; ícones encolhem de 24 para ~10px | sem defeito | sem defeito | sem defeito a 1366 |
| `/ferias` | Área morta de ~790x325px abaixo dos KPIs (y336 a 661): KPIs com 149px ao lado do card Insights com 476px. Repete nas 5 abas. Card Pagamento Art. 145 com 832px de altura e 519 vazios. | ~1206x205px mortos no mesmo ponto. | Barra de ações sem quebra: Atualizar/Relatório/Simulador saem 298px da tela. Abas cortadas (327px). Card Art. 145 vaza 42px e corta 'Confirmar pagamento'. Alertas críticos em 3 colunas espremidas. | 'Ver Histórico' sai do card verde de Insights até a borda; selo 'Violação Grave' em 2 linhas. | sem quebra | Barra de ações estoura 52px em 1366; card Art. 145 estoura 261px em 375. |
| `/ferias/programacao` | Colunas de mês com mínimo de 400px quase vazias; sobra 221px abaixo; padding duplo de 24px em cada lado. | Só 5,8 dos 12 meses visíveis; sobra 533px abaixo. | Sem estouro, mas margem de 48px por lado (útil 279px) e 3 filtros com 3 larguras diferentes. | 3,8 dos 12 meses visíveis; o resto só com rolagem lateral, sem indicação. | 5,8 dos 12 meses visíveis | Nomes truncados em 137px sem title (12 casos). |
| `/afastamentos` | Card 'Próximas Perícias' com 482px para 1 linha de texto (377 vazios). | mesmo card: 377px vazios | KPI ímpar sozinho deixa meia linha vazia; card de perícias ocupa 482px com 1 linha; rodapé fixo do formulário deixa vazar texto por baixo. | sem quebra | sem quebra | Rótulos longos dos KPIs dobram em até 6 linhas em 375, sem estourar. |
| `/times` | Sobra 210px abaixo, proporcional a 4 registros. | Sobra 522px abaixo, proporcional a 4 registros. | Coluna 'Grupo no Zapp' cortada ('Gr no Za') e Ações fora da vista; linhas de 93 a 113px. | sem quebra | sem quebra | Nome dobra em 2 linhas em 1366; em 375 a linha chega a 213px. |
| `/sindicatos` | Sobra 348px abaixo, proporcional a 2 registros. | Sobra 660px abaixo. | Só 2 das 5 colunas visíveis; CNPJ partido em 2 linhas; Ações fora da vista. | sem quebra | sem quebra | Em 1366, CNPJ e data partem no hífen ('60.887.096/0001-' / '60'). |
| `/lotacoes` | Faixa de 60px só para o botão 'Nova Lotação', com o lado do título vazio; sobra 222px abaixo. | mesma faixa de 60px; sobra 534px abaixo | Endereço cortado na borda ('Florianópolis/SC'), código partido 'LOT-' / '003'; Status e Ações fora da vista. | sem quebra | sem quebra | sem estouro em 1366 |
| `/locais-trabalho` | Coluna 'Ações' aparece vazia; sobra 290px abaixo. | mesma coluna vazia; sobra 602px abaixo | Botão atualizar sozinho numa linha de 44px; CEP, Status e Ações fora da vista. | sem quebra | sem quebra | 'Campinas/SP' encosta na borda em 375; nome dobra em 2 linhas em 1366. |
| `/departamentos` | Última coluna vazia (~200px): o botão 'DETALHES' só surge com o mouse em cima. | mesma coluna vazia; sobra 270px abaixo | 'CC-' / '010' e 'SUB-' / 'DEPTO' partidos em toda linha; Status fora da vista; no formulário, Criar e Cancelar colados. | sem quebra | sem quebra | sem estouro |
| `/centros-custo` | ~75px livres à direita de Ações enquanto a descrição é cortada. | sem defeito relevante (sobra 246px abaixo) | Descrição reduzida a 'Centro'; código partido 'CC-' / '010'; Status e Ações fora da vista. | 8 descrições cortadas com '...' sem como ler o resto. | sem quebra | sem estouro |
| `/cargos` | ~793x82px mortos ao lado do único KPI ('Total cargos'), que ocupa 1 de 4 colunas. | ~1200x82px mortos no mesmo ponto | CBO cortado na borda; Nível, Salário, Status e Ações fora da vista; no formulário, Salvar e Cancelar colados. | sem quebra com dado normal | sem quebra | Em 1366, 'R$' separa do valor, CBO parte em '2524-' / '05' e 'Lvl' / '1'. |
| `/cargos-salarios` | 364px vazios abaixo de uma única frase alinhada à esquerda, em 4 das 5 abas. | 676px vazios abaixo da mesma frase | QUEBRA: as 5 abas dobram em 3 linhas fora do fundo cinza; 'Mercado' fica escrito por cima de 'Selecione um plano para ver os fatores.' | sem quebra | sem quebra | mesma sobreposição das abas em 375 |
| `/colaboradores` | sem área morta ao lado (sobraDir 0) | sem área morta (sobraDir 0; 11 de 13 linhas visíveis) | QUEBRA: main rola 286px na horizontal; 'Exportar Dados' cortado e 'Novo Colaborador' fora da tela; colunas Status e Ações fora (tabela rola 227px); 5º KPI órfão; tabela só começa em y=848 | CPF quebra em 2 linhas e leva a linha a 67px; selo '2ª passagem' também quebra | sem defeito | QUEBRA: nome de 80 caracteres empurra Status e Ações para fora (rola 234px), linha com 175px, 1 linha visível |
| `/colaboradores/:id` | cerca de 724px mortos à direita de 'Próximos Eventos'; card Pendências com 239px vazios (376px de altura) | cerca de 1093px mortos à direita de 'Próximos Eventos' | visão geral sem estouro no main; sub-abas de Financeiro (164px) e Documentação (388px) empurram a página | QUEBRA: aba ativa vira retângulo vazio; 'Jornada & Ponto' em 2 linhas, barra com 74px; na aba Carreira, 'CC-050 Recursos Hum' cortado (33px) | aba ativa continua invisível | aba Histórico com card de 555px e 381px vazios; datas em formato 2021-03-15 quebram em 2 linhas na tabela de documentos |
| `/colaboradores/novo` | sem área morta em Dados Gerais; abas Financeiro e Documentação sobram 269px embaixo | formulário esticado a 1616px (campos com cerca de 698px); sobram 244px embaixo | sem estouro; abas viram só ícone, sem nome | sem estouro; última linha (Nome da Mãe/Pai) fica 68px abaixo da dobra | sem defeito de corte | sem defeito |
| `/colaboradores/editar/:id` | igual ao cadastro: 269px embaixo nas abas curtas | formulário esticado a 1616px | QUEBRA: main rola 9px e 'Salvar Alterações' é cortado (3 botões na mesma linha) | sem defeito de corte | sem defeito de corte | sem defeito |
| `/admissoes` | sem área morta lateral; 2 painéis de gráfico vazios somam cerca de 190px de altura | 345px vazios embaixo no Dashboard | QUEBRA: barra de abas estoura 186px (Kanban e Auditoria fora); botão 'Nova Admissão' encosta na borda da tela | QUEBRA: 'Taxa de conclusão' cortada ao meio no card SLA; aba Gestão de Candidatos estoura 76px ('Limpar filtros' fora, coluna Ações encostada na borda) | 'Taxa de conclusão' cortada ao meio também aqui | nome longo trunca com reticências, sem quebra |
| `/onboarding` | 232px vazios embaixo com 3 cards | 544px vazios embaixo com 3 cards | QUEBRA: cards saem 75px da tela (447px com nome longo); percentual, data e 'Ver onboarding' cortados | 'Limpar filtros' cortado na barra de filtros; nomes curtos já truncados ('Fernanda Cost...') | sem defeito | 1366: trunca com título; 375: estoura 447px |
| `/desligamentos` | sem área morta lateral; gráfico quase plano ocupa 233px antes da lista | sem área morta | QUEBRA: 'Valor Total Rescisões' vira 'R$ 11. ...'; abas estouram 45px; tabela rola 770px; filtros com larguras desiguais | QUEBRA: menu Ações cortado na borda direita (tabela rola 35px); na Trilha, 'Mais filtros' cortado | sem defeito de corte; 2 de 3 linhas visíveis | valor de 6 dígitos truncado no KPI também em 1366 ('R$ 123.456...'); linha chega a 201px |
| `/calculadora-rescisao` | card de resultado com 486px vazios (de 785px) | card de resultado com 501px vazios (de 785px) | QUEBRA: seletor 'Importar Colaborador' passa 5px da borda do card e 'Selecionar data' vaza dos campos de data; tabela rola 214px | sem estouro; botões de calcular em y=886, abaixo da dobra | sem defeito de corte | 1366 sem mudança; 375 linha chega a 148px |
| `/contratacao` | sem defeito: cartão de 448px centralizado, tela pública de um campo só | sem defeito: cartão centralizado | texto de exemplo do código cortado ('Insira seu código') | sem estouro | sem estouro | sem defeito na tela de código; etapas seguintes não capturadas |
| `/ponto` | Buraco de 178px sob 'Últimos 7 dias' (linha da grade 428/428/250) + 165px vazios dentro do card 'Hoje'; sem sobra no fim (conteúdo 2149px, rola 1381px) | Mesmo buraco de 178px na 3ª coluna e 165px no card 'Hoje'; rola 1069px | Ações do cabeçalho não quebram linha: 'Mais ações' fica 7px fora da tela; aba Gestão da Equipe estoura 731px (8 abas); nome longo estoura 303px; ícone de 'Retorno Almoço' some | Botão 'Saída' ilegível (degradê acaba transparente); ícones dos botões de almoço esmagados (~5px e 0px); barra de 8 abas passa 16px do limite | Botão 'Saída' ilegível; ícones ok | x375: cards da equipe 303px fora da tela; x1366: truncam, 3 sem title |
| `/ponto/kiosk` | 260px vazios abaixo do cartão (acaba em y=508) | 572px vazios abaixo (53% da altura): conteúdo colado no topo | Sem rolagem; dígitos 18px à esquerda do centro; cabem ~4 dígitos | Dígitos 18px fora do centro do campo | Dígitos 18px fora do centro do campo | Matrícula com 5+ dígitos fica cortada em 375 (57,6px por dígito) |
| `/admin/ponto/divergencias` | 173px abaixo + 24px de recuo extra de cada lado (1014 de 1062px úteis) | 485px abaixo + 24px extras de cada lado | Ícones dos KPIs esmagados (32px viram ~6px, 0 e 20px); alturas 96/112; área útil 279 de 327px; busca encosta na borda do card | Sem defeito | Sem defeito | Lista veio vazia na captura; linhas não vistas |
| `/horas-extras` | Sem sobra (rola 422px); vazio: card 'Nenhuma aprovação pendente' com 314px | Sem sobra (rola 110px) | Tabela com 483px de rolagem interna; página sem estouro | Letras cortadas embaixo nos 3 seletores de duas linhas ('Aprovadas e rejeitadas') | Mesmo corte nos seletores | Nome longo não trunca (coluna de 499px): rolagem de 53px e coluna Ações cortada |
| `/jornadas` | 210px abaixo; ~80px mortos à direita de Ações | 522px abaixo; ~180px mortos à direita de Ações | Horário quebra em 3 linhas ('08:00 / — / 17:00'), linha de 93px; 379px de rolagem interna | Sem defeito | Sem defeito | Sem mudança em x1366 (a captura não alongou os nomes) |
| `/escalas` | 84px abaixo; faixa de 60px só para o botão 'Nova Escala' | 396px abaixo; ~110px mortos à direita das ações | 344px de rolagem interna; cabeçalho 'Dias Trab.' em 2 linhas; página sem estouro | Sem defeito | Sem defeito | Nome longo quebra em 2 linhas e força o horário a quebrar em todas as linhas (73px) |
| `/banco-horas` | Card 'Saldo total' com 704px de largura e ~500px vazios; linhas esticadas para 70px | 116px abaixo; linhas esticadas para 70px | Tabela com 55px de rolagem interna, linha de 38px; página sem estouro | Busca espremida: texto cortado em 'Buscar mov' | Sem defeito | Nomes truncam com title: ok |
| `/turnos` | Sem sobra (rola 157px) | 203px abaixo; grade centralizada com ~52px mortos de cada lado dentro do card | Calendário mostra 1,5 dia, com rolagem interna; página sem estouro | Domingo cortado: a 7ª coluna fica ~50px fora do card, sem indicação de rolagem | Sem defeito | Nomes truncam com title: ok |
| `/faltas` | Sem sobra (rola 72px) | 312px abaixo | Barra de abas 88px fora: 'Injustificadas' inacessível; período em 5 linhas (linha de 133px); 5º KPI sozinho deixa um vão | Data e nome quebram em 2 linhas; CID em 2 linhas | Sem defeito | Nome longo: 3 linhas, linha de 93px, 3 visíveis; Motivo truncado sem title |
| `/feriados` | Sem sobra (rola 601px) | Sem sobra (rola 289px) | 145px de rolagem interna: coluna Tipo cortada ('naciona') e ações fora da vista | Sem defeito | Sem defeito | x1366 ok; x375 linha de 213px |
| `/controle-acesso` | Faixa de 60px só para o botão; sem sobra (rola 4398px) | Mesma faixa de 60px; rola 4086px | 4 KPIs empilhados empurram a tabela para y=701; 334px de rolagem interna; página sem estouro | Sem defeito | Sem defeito | Nomes longos: linha de 93px, página de 8349px |
| `/folha` | 81px abaixo do conteúdo; última coluna da tabela aparece em branco (ações escondidas) | 393px abaixo (só 4 folhas na massa; aceitável) | sem rolagem lateral; com valor de 9 dígitos o KPI quebra em 2 linhas e encosta na borda | sem defeito | sem defeito | 1366 sem corte; 375 KPI em 2 linhas |
| `/folha/calcular` | cerca de 480px mortos abaixo da coluna esquerda (termina em y≈1060; a direita vai a y≈1540) | mesmo vão na coluna esquerda; sem sobra no fim da página | sem rolagem lateral; KPI de 9 dígitos cortado; 7º cartão órfão; ações do topo em 5 fileiras, quase todas só com ícone | QUEBRA: 5 etapas do processamento sobrepostas e trilha de auditoria cortada à direita | QUEBRA: as mesmas duas | 1366: R$ 123.456.789 cortado nos 7 cartões (cerca de 141px cada) |
| `/folha/compliance` | sem defeito (lista longa) | sem defeito | sem rolagem lateral; filtros em 4 fileiras | filtro 'Todas competências' cortado para 'Todas…' | mesmo corte no filtro | sem corte adicional |
| `/holerites` | cerca de 248px mortos abaixo do cartão de filtros, na coluna esquerda | cerca de 440px na mesma coluna | sem rolagem lateral | sem corte no estado visto (erro) | sem corte no estado visto (erro) | tabela não renderizou na captura; só o estado de erro foi visto |
| `/rubricas` | sem defeito | sem defeito | sem rolagem do documento; 9 colunas rolam dentro do cartão sem aviso, escondendo Ativo e Ações | sem defeito | sem defeito | sem defeito em 1366 |
| `/provisoes` | sem defeito | sem defeito | sem rolagem do documento; coluna Total escondida à direita sem aviso; 4 KPIs empilhados (cerca de 500px) antes da tabela | sem corte | sem corte | R$ quebra em 2 linhas na captura; o teste usou espaço comum, e na tela real o espaço é fixo (não vira linha) |
| `/obrigacoes-fiscais` | 216px (FGTS), 394px (Certificados); DARF usa 1 de 3 colunas | 528px abaixo (3 guias na massa) | QUEBRA: documento rola 512px para o lado (8 abas) e R$ 17.016,00 / R$ 65.937,00 cortados com dado comum | sem corte com dado comum | sem defeito | 1366: valores grandes em 2 linhas e cartões com altura diferente (cerca de 96 contra 70px); 375 cortados |
| `/financeiro-bancario` | 40px abaixo; sem defeito | 352px abaixo (2 remessas na massa) | QUEBRA: documento rola 302px; seletor, 'Configurar Banco' e os botões dos 3 cartões cortados | sem defeito | sem defeito | 1366 sem corte; 375 rola 319px |
| `/contabilidade` | 85px abaixo; 48px entre KPIs e abas (o dobro do resto) | 397px abaixo (sem lançamentos) | QUEBRA: documento rola 308px; 'Gerar Lançamentos' e 'Exportar SPED' fora da tela; texto espremido em 4 linhas | sem defeito | sem defeito | rótulo longo quebra em 2 linhas sem corte; valores não vistos (tabela vazia) |
| `/contabilidade/canal` | os 259px medidos à direita são o painel vazio 'Selecione uma conversa' (normal num canal de mensagens) | idem, 444px | sem rolagem lateral; painel vazio ocupa cerca de metade da altura e a conversa abre abaixo da lista | selo 'Ativo' do 3º contato a cerca de 2px da borda do cartão | sem defeito | nomes longos não alteraram a lista na captura; com 30 conversas o painel cresce além da tela (reproduzido em teste isolado) |
| `/recrutamento` | Colunas do quadro vazias têm 518px de altura só com 'Solte aqui' e 'Arraste candidatos para esta etapa' | 5 colunas fixas de 272px deixam cerca de 210px mortos à direita | Lista de abas estoura 198px e faz a página inteira rolar na horizontal; Processos e Analytics ficam fora da tela | Barra do Pipeline estoura 63px: filtro 'Todas as Vagas' cortado, sem a seta. Aba Processos: tabela de 1120px em 1060px, botão 'Ver perfil' cortado e menu ⋮ fora da vista | sem defeito | Nomes longos truncam com title; sem quebra nova |
| `/treinamentos` | sem área morta relevante; cabeçalho e KPIs empurram a 1ª linha para y=431 | sem defeito | sem estouro; 4 filtros empilhados e página 1613px mais alta que a tela | Selos de categoria cortam a perna de g e ç; rótulos dos filtros invadem a seta (Catálogo e Certificados); 'Visualizar certifica…' cortado nos 6 cards | Selos continuam cortando g e ç | Nome longo truncado com title; sem estouro |
| `/pesquisas-clima` | Vão interno de cerca de 40px nos cards da 1ª linha antes da barra | Uma célula vazia na grade de 3 colunas; aceitável | No diálogo, 'Criar pesquisa' e 'Cancelar' encostam (0px) | 'Participação mé…' cortado por 8px e 'Atualizado em 28 de jun. de 2…' por 10px | sem defeito | Etiqueta de tipo trunca sem title; o resto trunca com title |
| `/premiacoes` | 5 KPIs em grade de 3 deixam uma célula vazia e gastam 192px | sem defeito (5 KPIs na mesma linha) | Aba Simulador cortada e Auditoria só com rolagem interna; botão PDF sozinho em outra linha; no diálogo o título encosta no X | Coluna Ações cortada em Campanhas e Pagamentos; aba 'Simulador …' truncada; rótulos 'Colaborad' e 'Salári/médi' cortados no simulador; etapa 'Conciliado' cai para outra linha | Marcador da aba ativa cobre só parte da aba após a janela mudar de largura | R$ 123.456.789,00 cabe nos KPIs; nomes truncam com title |
| `/avaliacao` | Metas e PDI: faixa de 64px só com um botão à direita; aba Feedbacks sem registros deixa a metade de baixo vazia | sem defeito | Rótulos das 5 etapas do ciclo se sobrepõem ('PlanejamentoAvaliaçõesFeedbacks') | 3 de 7 abas truncadas ('Metas &…', 'Feedba…', 'Compe…'); tabela Todos os Ciclos passa 39px e esconde o menu de ações; fotos quebradas nos cards de PDI | Marcador da aba ativa com largura antiga (cerca de 95px numa aba de 175px) após a janela mudar de largura | Nome longo de ciclo não trunca na tabela: rolagem interna sobe de 39 para 259px |
| `/avaliacao/ninebox-preview` | sem defeito | Conteúdo limitado a 1024px, 296px de cada lado; aceitável em página de teste | sem defeito | sem defeito | sem defeito | sem defeito |
| `/medidas-disciplinares` | Buraco de 708x297px à esquerda de Distribuição por Gravidade quando não há medidas | Mesmo buraco com cerca de 1077x297px | sem estouro; busca ocupa 226 dos 327px e o botão de filtro cai sozinho na linha de baixo | Botão Nova Medida 12px abaixo da linha da busca (32px de altura contra 44px) | Mesmo desalinhamento do botão | Rótulo longo deixa KPIs com 168 e 104px de altura (só com texto forçado) |
| `/medidas-disciplinares/analytics` | Bloco de erro ocupa 362px e empurra os KPIs para y=667 | KPIs em y=651; mapa mensal ocupa só parte da largura | sem estouro; mapa mensal rola 645px dentro do card | sem defeito | sem defeito | Mapa mensal rola por dentro (278px); sem quebra |
| `/movimentacoes` | sem defeito | 435px livres abaixo da lista com 3 registros; aceitável | Tabela rola 221px dentro do card; colunas Data e Ações fora da vista | Lápis e lixeira empilhados: linha de 105px em vez de 48px | Mesmos botões empilhados apesar da sobra de largura | Data quebra em duas linhas ('2026-' / '10-24'); em 375 a linha chega a 213px |
| `/admin/sst/dashboard` | Só título e 8 blocos cinza; sobra 332px abaixo; margem lateral 24px (main) + 24px (p-6) | Sobra 644px abaixo e 132px de cada lado (container ~1352px) | Sem estouro; 8 blocos cinza empilhados | Esqueleto infinito: nunca aparece dado nem erro (dados cheios e vazios) | Mesmo esqueleto infinito | Não observável: a tela nunca saiu do esqueleto |
| `/sst` | Sem área morta grande no fim; na aba EPIs, 5 cards em 3 colunas deixam 1 vaga vazia; sem dados, os 2 gráficos viram cartões em branco | Usa a largura; tabela começa abaixo de 900px | Ações do cabeçalho 206px para fora (Registrar Incidente fora da tela) e abas 311px para fora; rótulos da pizza cortados dos dois lados | Rótulo da pizza cortado (retorno_trabalho 18%) | Sem estouro | Nome de departamento longo cortado pela esquerda no gráfico, sem dica com o nome completo |
| `/admin/sst/clinicas` | Sem sobra relevante (conteúdo passa 10px da dobra) | Sobra 302px abaixo com 3 registros | Tabela rola 404px na horizontal (dentro do cartão); lupa encolhe fora do campo; 4 KPIs empilhados ocupam ~500px | Lixeira cai para uma segunda linha em todas as linhas: linha de 105px | Lixeira continua na segunda linha | Cidade quebra em 2 linhas e SLA '10 min' quebra no meio |
| `/admin/sst/agendamentos` | Sem área morta relevante com 3 registros | Sobra embaixo por poucos registros; largura usada | Novo agendamento sai 11px do cartão e encosta no título; no diálogo, campos e Buscar clínicas cortados à direita e título sobre o X | Sem estouro | Sem estouro | Sem corte na tabela; linha cresce |
| `/admin/sst/aso` | Vista vazia: KPIs 30px + cartão com uma frase; 48px de margem lateral | Não observado com dados; o código limita a largura (container) | Não observado (a captura cheia deu tela de erro por dado fictício) | Sem estouro na vista vazia | Não observado | Não observado |
| `/epis` | Coluna lateral de 25% com cartão de 174px ao lado de tabela de 609px: 435px mortos | Mesma coluna morta à direita | Ícone de filtro sozinho em uma linha (~60px perdidos) | 'CA CA 34567' e '240 unidade' quebram em 2 linhas; busca de 225px corta a dica | Sem estouro | Um cartão de KPI cresce sozinho e desalinha a fila |
| `/admin/sst/epis` | Sobra 148px abaixo; 24px extras de margem lateral; vão >40px entre cabeçalho e KPIs | Sobra 460px abaixo | Sem estouro | Sem estouro | Sem estouro | Nome longo quebra no cartão sem estourar |
| `/admin/sst/extintores` | Vista vazia: sobra 347px abaixo; cartão com uma linha de texto à esquerda | Sobra 671px abaixo e 132px de cada lado | Novo Extintor passa 3px; título em 3 linhas; chama encolhe para ~10px e ícone do hidrostático vira ponto | Cartões de KPI com 96 e 108px | Sem estouro | Tabela com dados não observada |
| `/admin/sst/cat` | 48px de margem lateral; sem sobra crítica | Largura usada; margem dupla | Cabeçalhos da tabela colados (NúmeroColaboradorData), rola 325px; ícones dos KPIs viram pontos; título em 3 linhas; formulário em 2 colunas corta a data | Números dos KPIs em alturas diferentes (y=254 e 274) | Sem estouro | Nome longo comprime as colunas sem recuo |
| `/admin/sst/regimento` | 3 dos 4 KPIs com ~40px mortos (fila de 154px por causa de um botão) | Sobra 300px abaixo | Sem estouro; título da versão cortado (Demonstração — …) sem dica; 4 KPIs empilhados | Sem estouro | Sem estouro | Título longo cortado sem title |
| `/exames` | Coluna lateral de 25%: cartão de 224px ao lado de 1067px de tabela = 843px mortos | Mesma coluna morta | Ícone de filtro sozinho em uma linha; cartões de 124px | Dica da busca cortada; nome, tipo, resultado e médico quebram (médico em 3 linhas) | Sem estouro | Nome quebra em 5 linhas (linha ~130px) |
| `/admin/telemetria` | 273px livres abaixo do estado vazio (0 registros); lateral ok | 585px livres abaixo (0 registros); sem limite de largura estranho | rolagem horizontal da página de 156px: grupo CSV/PDF/Limpar/Atualizar; os dois últimos botões ficam cortados, título em 2 linhas, ícone de 28px espremido para ~11px | sem defeito | sem defeito | sem defeito nos KPIs; tabela com linhas não capturada (demo devolve 0) |
| `/admin/idempotencia` | 343px livres abaixo; padding duplo: conteúdo começa a 48px do menu e sobram 41px à direita | 655px livres abaixo | sem rolagem; conteúdo com 295px dos 327 úteis por padding duplo | título não aparece e 'Atualizar' fica sozinho à esquerda (y=104) | igual a 1366 | não capturado (0 linhas) |
| `/admin/operacao` | 6 cartões vazios de ~160px empilhados; o 1o dado real (Backups) só em y=1364 de 2030px | mesma pilha em largura total, cada cartão com uma frase no centro | sem rolagem; badges quebram em 2 linhas ('sem worker', 'últimos 7 dias', '0 não resolvidos') e ícones de 16px encolhem para ~9px | título não aparece, 'Atualizar' sozinho à esquerda; 'Buscar' 32px ao lado de campos de 36px | igual a 1366 | sem defeito no que foi capturado |
| `/admin/ambientes-dr` | sem defeito | sem defeito (2 colunas) | sem defeito (0px de rolagem) | trilha repetida no cabeçalho e na página | trilha repetida | sem defeito: nomes e notas longas quebram dentro do cartão |
| `/admin/manutencao` | não medido: a demo derruba a tela (dado fictício sem 'rotinas') | não medido | não medido | não medido; por código, colunas numéricas alinhadas à esquerda e 'Limpar' 32px ao lado de campos 36px | não medido | não medido |
| `/admin/security` | padding duplo 24+24px; bloco vazio '{}' ocupa ~40px em cada alerta de 116px | 132px à esquerda e 133px à direita por causa do container | sem rolagem da página; conteúdo com 279px dos 327 úteis | badge 'Nova' cai para a 2a linha, desalinhado 8px, linha da tabela com 76px | sem defeito além da margem | sem defeito |
| `/admin/diagnostico-migracao` | cartão Infra com 202px vazios de 374; cartão Cron com 145px vazios de 260; monitor reserva 48px sem amostra | mesmo desequilíbrio de altura entre as 2 colunas | rolagem horizontal da página de 240px: cartões da grade saem à direita; badges OK/Alerta/Falha em 2 linhas | detalhe do cron cortado em 68px sem title; trilha repetida | trilha repetida | truncate funciona a partir de 768px, mas sem title para ler o resto |
| `/backup` | 309px livres abaixo do histórico vazio | 621px livres abaixo do histórico vazio | sem defeito | sem defeito | sem defeito | rótulo longo quebra em 2 linhas e os KPIs ficam com alturas ~93 e ~77px |
| `/seguranca` | 3o cartão deixa quadrante vazio de ~519x402px ao lado de 'Atividade de Login'; 'Alertas Recentes' com 180px vazios de 618 | mesmo quadrante vazio, mais largo | rolagem horizontal da página de 382px por causa das 6 abas | eixos e legenda do gráfico em 16px | igual a 1366 | KPIs com alturas ~194 e ~126px quando o rótulo quebra |
| `/design-system` | sem defeito | 208px de cada lado (limite de 1200px), aceitável em vitrine | sem rolagem; cartão 'Colaboradores' perde o ícone (espremido a 0) e o texto encosta na borda | 'Gradient Success' com texto branco sobre lima, quase ilegível | igual a 1366 | não se aplica |
| `/empresas` | 409px livres abaixo; 1 cartão de 343px numa área de 1062px (2/3 vazios, com 1 empresa de demonstração) | 721px livres abaixo; cartão único à esquerda | sem rolagem horizontal | sem defeito na área da página | sem defeito | nome longo trunca (truncate no título); sem defeito |
| `/empresas/novo` | 25px livres abaixo; formulário em largura total (1062px) | 337px livres abaixo; campo CNPJ com cerca de 1370px | QUEBRA: 'Descartar Alterações' sai pela esquerda da tela no rodapé; 7 elementos fora da tela; abas só com ícone | rodapé de ações fica na dobra na aba Endereço | sem quebra; campos esticados | sem defeito nos campos |
| `/empresas/editar/mock-empresa-1` | 25px livres abaixo; mesma tela do cadastro | 337px livres abaixo; campos esticados | QUEBRA: mesmo rodapé cortado à esquerda; abas só com ícone | sem quebra horizontal | sem quebra; campo UF com largura desproporcional a 2 letras | sem defeito nos campos |
| `/usuarios` | estado vazio ocupa cerca de 340px (y 166 a 498) e empurra o cartão de bloqueios; página passa 42px da tela | 270px livres abaixo | sem rolagem horizontal; botões da janela colados (0px) | sem defeito | sem defeito | tabela com dados não capturada (demonstração não alimenta a lista) |
| `/administracao-papeis` | sem vazio: conteúdo passa 1511px da tela | sem vazio: passa 1071px da tela | sem rolagem da página; UUID quebra em 4 linhas (cerca de 100px por linha) e Ações ficam fora da vista, dentro da rolagem da tabela | sem corte; data e UUID do histórico quebram em 2 linhas | sem defeito | UUID de 36 caracteres é o conteúdo normal e já força 2 a 4 linhas |
| `/configuracoes` | aba Empresa passa 78px da tela; aba Ponto usa 448 de 1062px | 234px livres abaixo; campos com 775 a 1170px | sem rolagem da página; só 4 de 18 abas visíveis, sem indicação de mais | 6 de 18 abas escondidas à direita, sem indicação | todas as abas cabem | sem defeito nas 9 abas capturadas |
| `/integracoes` | sem vazio no fim; 2 vagas vazias na grade (719px) ao lado do 7º cartão | sem vazio no fim (passa 640px) | QUEBRA: página rola 31px na horizontal; aba 'Justificativas' cortada | cartões da 1ª linha com 214, 198 e 178px | cartões com 178, 162 e 158px | rótulo longo injetado em botão vaza (195px de rolagem em 375); os rótulos reais cabem |
| `/workflows` | 338px livres abaixo dos cartões | 650px livres abaixo | QUEBRA: página rola 165px na horizontal; 'Novo Workflow' fica inteiro fora da tela | sem quebra; tabela de Execuções com cabeçalho SLA repetido | sem quebra | rótulo longo só aumenta o cartão de indicador (69 para 99px); aceitável |
| `/importacao` | faixas de cerca de 243px à esquerda e à direita (cartão de 576px); 66px abaixo | cerca de 520px de cada lado; 378px abaixo | sem defeito de corte | sem defeito | sem quebra; coluna de 576px desligada do título alinhado à esquerda | nome longo quebra em 5 linhas e o botão se mantém; sem defeito |
| `/login` | composição preenchida; sem defeito | cerca de 495px vazios à direita dentro do painel escuro; aceitável em vitrine | sem defeito | sem defeito | sem defeito | sem alteração visível; sem defeito |
| `/auth/callback` | a captura redireciona e mostra o login | a captura redireciona e mostra o login | a captura mostra o login; sem defeito | a captura mostra o login; sem defeito | a captura mostra o login; sem defeito | não se aplica (texto fixo) |
| `/redefinir-senha` | cartão de 448x176px centralizado; próprio do tipo de tela | cartão de 448x176px centralizado; próprio do tipo de tela | sem defeito (margem de 16px) | sem defeito | sem defeito | sem defeito |
| `/rota-inexistente` | conteúdo centralizado; sem defeito | conteúdo centralizado; sem defeito | sem defeito | sem defeito | sem defeito | sem defeito |

---

## 5. Na cadeira do usuário (Fase 2)

### Percurso das tarefas

**Ver o que exige ação no dia** · nota 5

- Salta primeiro × deveria: Salta o botão limão 'Configurações' e o 'Bom dia!' de 36px. Deveriam saltar as pendências do dia e os vencimentos (Painel de Comando e Alertas, este só em y~713).
- Visível em 1366: Dashboard: 4 KPIs e o Painel de Comando; Alertas/Próximas atividades cortados na dobra. Férias: 0 linhas (abas em y~695; na aba da tabela, a 1a linha fica em y~980). Exames: 4 de 11 linhas (81px cada). Afastamentos: lista começa em y~530 (sem dados na captura). Admissões: lista de pendências em y~550.
- Painel de Comando mistura 4 botões de manutenção com as pendências
- Saúde RH aparece duas vezes na mesma tela
- Rótulos da Saúde RH cortados em 'P...' e 'F...'
- Próximas Atividades têm brilho ao passar o mouse, mas não abrem nada
- Férias: ~350px vazios entre KPIs e abas e mais 1 clique para chegar em Solicitações
- Admissões: abre no painel e exige 1 clique para a lista de candidatos
- Ações do painel dão retorno por toast; os itens levam à tela do módulo sem filtro aplicado

**Calcular, conferir e encerrar a folha** · nota 4

- Salta primeiro × deveria: Salta um bloco de 13-14 botões em 3 linhas e, depois, 'Colaboradores R$ 0,00'. Deveriam saltar o líquido total e a etapa em que a competência está.
- Visível em 1366: /folha: 4 de 4 linhas (69px cada). /folha/calcular: 7 KPIs e 2 gráficos; o pipeline começa em ~705px, praticamente fora da tela.
- Pipeline ilegível em 1366: texto, selo e ícone se sobrepõem
- É preciso rolar além dos gráficos para saber a etapa
- 'Encerrar' desabilitado sem dizer por quê
- Data e mensagem da trilha cortadas à direita
- 'Importar Ponto' leva a uma tela que só importa colaboradores (sem saída)
- O olho da lista abre a tela de cálculo sem levar a competência clicada
- Ícones de ação de /folha só aparecem ao passar o mouse
- Ponto bom: confirmação de encerrar mostra o líquido e o erro de cálculo oferece 'Recalcular'

**Pagar salários (CNAB/PIX)** · nota 6

- Salta primeiro × deveria: Saltam 3 cartões com botões apagados. Deveriam saltar a competência a escolher e o total a pagar.
- Visível em 1366: 2 de 2 remessas (56px; caberiam cerca de 3). Seletor de competência no canto direito, longe dos botões que dependem dele.
- Dois botões desabilitados sem explicação
- Total a pagar não aparece antes de gerar o arquivo
- Banco mostrado só como 'Banco 341'
- Ponto bom: loading no botão, toast de sucesso e retorno do banco com contagem de confirmados e rejeitados

**Consultar ou corrigir cadastro de colaborador** · nota 5

- Salta primeiro × deveria: Lista: nome e status, correto. Ficha: a aba atual parece vazia e o selo verde chama atenção antes do cargo. Deveriam saltar nome, status e cargo.
- Visível em 1366: Lista: 4 de 13 linhas (67px; 1a linha em y=439). Edição: 10 a 12 campos de Dados Gerais; o cartão vai até y~862.
- Rótulo da aba ativa some na ficha, em tema claro e escuro
- Barra de abas com 74px e 'Jornada & Ponto' em 2-3 linhas
- CPF quebra em duas linhas na lista
- Salvar volta para a lista e não para a ficha: 1 busca e 1 clique a mais para conferir a correção
- Ao trocar de aba a tela desloca ~206px na horizontal (estouro do cabeçalho, já mapeado)
- Ponto bom: salvar tem loading, toast e aviso de alteração não salva

**Dar, trocar ou retirar acesso de usuário** · nota 5

- Salta primeiro × deveria: Em papéis salta um código longo (UUID). Deveriam saltar o nome da pessoa e o perfil.
- Visível em 1366: /usuarios: vazio na captura (quadro de y 226 a 390). /administracao-papeis: 3 de 12 linhas (65px) e 2a tabela só em y~1500. Convite: 2 campos, sem rolagem.
- Tarefa espalhada em 3 telas, sem ligação de Usuários para a aba Perfis
- Quem administra não reconhece a pessoa pelo código
- 12 abas em uma linha em Configurações para achar 'Perfis'
- Ponto bom: convite curto e desativação com confirmação clara

**Resolver divergências de ponto (AFDT)** · nota 5

- Salta primeiro × deveria: Salta um ícone verde grande de 'tudo certo'. Deveria saltar quantas divergências faltam resolver, em todos os tipos.
- Visível em 1366: 0 linhas (sem registros na captura); KPIs e um cartão 'Filtros' de 132px vêm antes da tabela.
- Vazio parece 'tudo resolvido', mas a tela já abre filtrada só em 'Sem batida'
- Sem botão para limpar filtros
- KPIs contam só o que passou no filtro
- Ponto bom: Associar e Ignorar abrem janela curta, com toast ao concluir

**Conduzir ASO e exames** · nota 5

- Salta primeiro × deveria: Salta '(Haversine)' no subtítulo e 4 números de 30px. Deveriam saltar os próximos exames e a etapa do ASO.
- Visível em 1366: Agendamentos: 3 de 3 linhas (69px). Clínicas: 2 de 3 linhas (105px). ASO: 0 (vazio). Janela de agendamento: 8 campos.
- Agendar exige digitar latitude e longitude
- Dois botões primários na mesma janela
- Agendamento sem clínica mostra '/' solto e hora com segundos
- Ações de clínica quebram em 2 linhas
- Lista de ASO vazia não diz de onde o ASO vem
- 'Realizado' muda o status em 1 clique, sem confirmação

**RH: conduzir uma admissão até o eSocial** · nota 6

- Salta primeiro × deveria: Salta: 4 indicadores e dois gráficos quase vazios (~190px cada). Deveria: etapa parada e quem está atrasado, que só aparece em y=549, cortado na dobra.
- Visível em 1366: Gestão de Candidatos: 3 linhas (62 a 70px, 1ª em y=560). Kanban: 3,2 de cerca de 9 colunas. Nova Admissão: 11 campos, rodapé fora da dobra. Exames: 4 de 11 linhas.
- Ações Prioritárias e SLA ficam abaixo dos gráficos
- Botão Limpar e último chip de status cortados à direita em Gestão de Candidatos
- Coluna Prazo quebra 'atrasado / 12d' em duas linhas
- No diálogo Nova Admissão é preciso rolar para achar o botão de salvar
- Em Exames, o nome do médico ocupa 3 linhas (linha de 81px) e o gráfico lateral come 254px
- Quem atua no dia a dia dá 1 clique a mais: a tela abre no painel, não na lista

**RH: cadastrar, buscar e editar colaborador** · nota 6

- Salta primeiro × deveria: Lista: nome e status aparecem bem; a matrícula fica pequena sob o CPF. Ficha: saltam foto, salário e CPF; a matrícula não está no resumo e a aba aberta fica sem nome.
- Visível em 1366: Lista: 4 de 13 linhas (67 a 71px, 1ª em y=439). Cadastro: 8 campos inteiros mais uma linha na dobra, em 5 abas.
- CPF quebra em duas linhas na lista
- Ícones Ver, Editar e Excluir ficam a 40% de opacidade até passar o mouse
- Na ficha, a aba ativa vira um retângulo escuro sem texto
- Faixa de abas da ficha com 74px e 'Jornada & Ponto' em duas linhas
- 5 controles no topo da lista fazem a descrição quebrar

**RH: tratar ponto e ajustes da equipe** · nota 4

- Salta primeiro × deveria: Salta: 'Olá, Usuária' e um selo de ambiente certificado de 70px. Deveria: inconsistências e ajustes pendentes, que na aba Meu Ponto estão em y=895.
- Visível em 1366: Ponto: 0 ajustes ao abrir. Banco de Horas: 4 de 8 linhas (70px). Horas Extras: 3 aprovações com botões visíveis e 2 de 10 linhas, bom exemplo.
- Aba Registros abre a Central de Ajustes e aba Ajustes abre o controle de registros: nomes trocados
- 'Revisar pendências' leva à Visão Geral, e ainda falta achar a aba certa
- 3 cliques até o primeiro ajuste, com uma tentativa errada provável
- 8 sub-abas passam da borda direita em 1366
- Banco de Horas tem dois botões limão e busca truncada em 'Buscar mov'
- Aprovar e rejeitar têm confirmação, trava e aviso: retorno bom

**RH: registrar e aprovar férias** · nota 4

- Salta primeiro × deveria: Salta: cartão de insights e um vazio de cerca de 350px. Deveria: solicitações pendentes e férias vencidas. Vencidas é o último dos 6 indicadores.
- Visível em 1366: 0 linhas de solicitação; as abas começam em y=694. Solicitar Férias: 7 campos, todos visíveis. Programação: 3,2 de 12 meses.
- Rolagem obrigatória para chegar às abas em toda visita
- 1 clique a mais para abrir Solicitações, porque a tela abre no painel
- Aprovar, enviar e cancelar são ícones de 28px só com dica ao passar o mouse
- Botões do cartão de insights não trocam de aba (fora de escopo)
- Alerta do Art. 145 mostra código no lugar do nome (fora de escopo)

**RH: conduzir desligamento e rescisão** · nota 5

- Salta primeiro × deveria: Salta: 5 indicadores e, bem posicionado, o aviso '2 processos precisam de atenção'. A lista com próxima ação e prazo só começa em y=947.
- Visível em 1366: 0 de 3 linhas (81px cada). Novo Desligamento: 8 campos sem rolar. Calculadora: botão Calcular em y=886, fora da dobra.
- Gráfico de rotatividade de 234px fica entre o aviso e a lista
- Nome do colaborador em até 3 linhas
- Coluna Ações cortada em 35px, exige rolagem lateral
- Novo Desligamento sem botão Cancelar
- 'Calcular Local' e 'Calcular Servidor' não dizem qual usar

**RH: conferir e distribuir holerites** · nota 6

- Salta primeiro × deveria: Salta: os totais de proventos, descontos e líquido, que é o esperado. O líquido por colaborador vem abaixo, em y=406.
- Visível em 1366: Lista não vista (erro por dado fictício). Área útil da tabela: cerca de 790px de 1062px.
- Coluna de filtros de 248px para só 2 campos
- Bloco 'Descontos disciplinares pendentes' vazio ocupa 98px antes da lista
- Distribuir em massa bem destacado; geração de PDF avisa sucesso e erro

**RH: gerar e transmitir eventos eSocial** · nota 5

- Salta primeiro × deveria: Salta: dois botões limão e os 4 indicadores. Deveria: eventos com erro ou pendentes; 'Com erro' não tem destaque.
- Visível em 1366: 2 linhas de evento (87px, 1ª em y=572). Criar Evento: 1 campo.
- Dois botões primários disputam atenção: Gerar Eventos Periódicos e Novo Evento
- Aba 'Conciliação (indisponível)' é clicável e não leva a nada útil
- Caixas de seleção quase invisíveis, o que esconde o envio em lote
- Conformidade repetida no indicador e na lateral

**RH: lançar faltas e afastamentos** · nota 6

- Salta primeiro × deveria: Faltas: indicadores e lista próximos, bom. Afastamentos: indicadores (152px) e distribuição (105px) vêm antes de quem está afastado.
- Visível em 1366: Faltas: 5 de 6 linhas (73px). Afastamentos: lista em y=530, vazia na captura.
- Período da falta quebra no meio da data
- Aprovar, rejeitar e aplicar desconto são ícones de 28px
- Exclusão com confirmação clara do efeito: bom

**Contabilidade: gerar lançamentos contábeis da folha** · nota 5

- Salta primeiro × deveria: Salta: 3 indicadores. Deveria: débito, crédito e valor; débito e crédito dividem uma célula em texto apagado, no diário que começa em y=567.
- Visível em 1366: 0 lançamentos na captura; caberiam cerca de 3 linhas.
- Gerar Lançamentos fica apagado sem dizer que falta escolher a folha
- Plano de Contas vazio não mostra mensagem
- Geração tem indicador de andamento no botão: bom

**Contabilidade: exportar SPED** · nota 3

- Salta primeiro × deveria: Salta: 'Pronto para Envio', que é texto fixo e aparece mesmo com 0 lançamentos.
- Visível em 1366: Status e botão visíveis sem rolar.
- Clique em Exportar SPED não muda nada na tela até o arquivo sair
- Botão aceita novo clique durante a exportação
- Erro genérico, sem dizer o que falta
- Status sempre positivo (fora de escopo)

**Contabilidade: trocar mensagens com o escritório** · nota 6

- Salta primeiro × deveria: Salta: assunto e status da conversa. Deveria incluir a última resposta e quem falou por último, ausentes da lista.
- Visível em 1366: Lista de 343px e painel; Nova solicitação: 5 campos, todos visíveis.
- Abre sem conversa selecionada: 1 clique sempre
- Ao abrir a conversa, o painel fica em branco até as mensagens chegarem
- Enviar não avisa, mas a mensagem aparece na conversa
- Campo de anexo com aparência do navegador

**Contabilidade: controlar guias e obrigações** · nota 5

- Salta primeiro × deveria: Salta: contagem de DCTFWeb e SEFIP. Deveria: guia vencida, que é o último dos 5 indicadores e não leva à guia.
- Visível em 1366: 3 de 3 linhas (61px, tabela em y=370); cabem cerca de 6.
- Botão 'Auto' não diz o que faz
- 'Paga' baixa a guia em 1 clique, sem confirmar nem desfazer
- Mês escolhido no topo não vale para os totais, que somam todo o histórico
- Tela inteira espera as 6 consultas
- Abre sempre em FGTS, mesmo com vencida em INSS

**Contabilidade: calcular provisões** · nota 6

- Salta primeiro × deveria: Salta: Total Provisionado, que é o correto.
- Visível em 1366: 3 de 22 linhas (67px, tabela em y=509).
- 'Corrigir' recarrega o sistema e abre a lista geral, sem mostrar quem está sem salário
- 2 linhas por colaborador, sem subtotal
- Gráfico 'Últimos Meses' usa os meses mais antigos (fora de escopo)

**Gestor: aprovar ajustes de ponto** · nota 4,5

- Salta primeiro × deveria: Salta o banner "Ambiente Certificado MTP 671/21" e os KPIs pessoais; deveria saltar o número de ajustes pendentes com o caminho direto até eles.
- Visível em 1366: 0 solicitações na abertura (a 1ª tabela da página começa em y=1997); são precisos 2 a 3 cliques até a lista.
- O card Pendências abre a Gestão na aba Visão Geral, não na lista de ajustes
- As solicitações ficam na aba "Registros"; a aba "Ajustes" abre o controle de registros
- Aprovar em lote gera um aviso por item mais o aviso final
- 8 abas de gestão: "Arquivos fiscais" encosta na borda em 1366
- Positivo: a decisão pede confirmação com nome e efeito

**Gestor: aprovar férias do time** · nota 4

- Salta primeiro × deveria: Salta o botão Solicitar Férias e o cartão Insights IA; deveriam saltar as solicitações pendentes.
- Visível em 1366: 0 de 12 linhas (1ª linha em y=980); cerca de 330px vazios sob os 6 KPIs. Na aba Solicitações o conteúdo só começa em y≈766.
- Um clique na aba Solicitações e uma rolagem antes da primeira decisão
- Ações da linha são ícones de 28px sem texto (espa-33 já cobre)
- Rejeitar sem confirmar (esta-8 já cobre)
- A tela abre em "Dashboard", com dobra e pagamento, e não na fila do gestor
- Na Programação, aprovar é feito cartão a cartão, mês a mês

**Gestor: decidir horas extras** · nota 7

- Salta primeiro × deveria: Em 1366 os KPIs vêm antes, mas as 3 pendências com Aprovar/Rejeitar aparecem sem rolar: adequado. Em 375 os KPIs empilhados tomam a primeira tela.
- Visível em 1366: 3 de 8 pendências, mais 2 de 10 linhas do histórico.
- Em 375 o primeiro cartão pendente começa em y≈697 e os botões Aprovar/Rejeitar em y≈855
- "Ver todas (8)" e a pílula "8 solicitações" repetem o mesmo número
- Rejeitar sem confirmar (esta-8 já cobre)

**Gestor: aprovar ou devolver avaliação** · nota 5,5

- Salta primeiro × deveria: Salta o ciclo ativo com a trilha; para o gestor deveria saltar a fila "Aguardando gestor".
- Visível em 1366: 0 de 6 linhas da tabela de ciclos inteiras (tabela em y=739); a aba Feedbacks não tinha dado de exemplo, então a fila com itens não foi vista.
- Dois cliques até a fila: aba Feedbacks e filtro Aguardando gestor
- Rótulos das abas cortados: "Metas &…", "Feedba…", "Compe…"
- Em 375 os nomes das etapas da trilha se sobrepõem
- Positivo: botão bloqueado continua visível com o motivo no title
- Área protegida: layout congelado

**Gestor: consultar a equipe** · nota 5,5

- Salta primeiro × deveria: Na lista saltam KPIs e o botão Novo Colaborador; deveriam saltar a busca e as pessoas. No dossiê a aba ativa aparece como caixa preta, sem nome.
- Visível em 1366: 4 de 13 pessoas na lista (linha de 67px, 1ª em y=439); organograma com 3 departamentos e 3 pessoas inteiros.
- No dossiê não se lê em que aba se está
- CPF quebra em duas linhas e aumenta a altura da linha
- No organograma em 375 o nome é cortado ("Willia…") e o cargo aparece inteiro
- Expandir tudo e Recolher tudo são dois botões limão com o mesmo peso

**Gestor: acompanhar vagas e candidatos** · nota 6

- Salta primeiro × deveria: Saltam as colunas coloridas do pipeline, adequado; com o pipeline vazio, sobra só "Solte aqui".
- Visível em 1366: 3 colunas inteiras e parte da 4ª; 3 vagas inteiras na aba Vagas; 3 candidatos na aba Candidatos.
- O filtro "Todas as Vagas" passa 63px da borda direita em 1366
- Ações do candidato só aparecem com o mouse (esta-29 já cobre)
- Nova Vaga continua como botão principal na aba Candidatos, junto de Novo candidato

**Colaborador: bater o ponto** · nota 4

- Salta primeiro × deveria: Em 375 saltam o selo de certificação e os KPIs; deveriam saltar o relógio e o botão da batida.
- Visível em 1366: Os 4 botões ficam em y≈640–745, na borda da dobra. Em 375 ficam em y≈1070–1180: mais de uma tela de rolagem.
- Mais de uma tela de rolagem, quatro vezes por dia, no celular
- No portal o botão Registrar Ponto é o mais apagado do cartão (contorno, 32px, texto 12px)
- Os 4 botões têm o mesmo peso; nada indica qual é a próxima batida
- O retorno é "Ponto Confirmado! +50 XP", sem hora nem tipo; a mensagem de foto em conferência nunca é vista
- O ícone de Saída/Retorno Almoço encolhe em 375 (comp-53 já cobre)

**Colaborador: ponto no quiosque** · nota 6

- Salta primeiro × deveria: O relógio e o campo de matrícula saltam primeiro: correto.
- Visível em 1366: 1 campo por passo e 4 botões grandes no passo final, tudo sem rolar.
- A tela de sucesso não diz tipo nem hora da batida
- Os 4 botões usam o mesmo ícone de relógio, só muda a cor
- Durante a leitura do GPS (até 8 s) os botões só apagam, sem texto
- O aviso de voz empurra o campo a cada fala
- Em 375 o campo mostra cerca de 4 dígitos

**Colaborador: ver o contracheque** · nota 4

- Salta primeiro × deveria: No portal, competência e líquido saltam: bom. Em /holerites em 375 saltam Distribuir em massa, os filtros e três totais zerados.
- Visível em 1366: Até 3 holerites na aba Financeiro. Em 375 a lista de /holerites só começa em y≈1003.
- Na aba Financeiro não há baixar, abrir nem link para o holerite completo
- Competência crua "2026-09" (padrão já coberto por reda-21)
- "Distribuir em massa", ação de RH, é o botão principal da página

**Colaborador: acompanhar férias** · nota 3,5

- Salta primeiro × deveria: Saltam 6 KPIs da empresa; deveriam saltar o próprio saldo e a situação do pedido.
- Visível em 1366: 0 linhas. Em 375 os KPIs ocupam y 234–714 e as abas só vêm depois.
- Solicitar Férias no portal leva a uma tela sem esse botão para o colaborador
- As abas passam 327px da largura em 375
- Botões do cabeçalho cortados à direita em 375

**Colaborador: enviar, assinar e baixar documentos** · nota 5

- Salta primeiro × deveria: Saltam os 3 atalhos do topo; deveria saltar o documento que espera assinatura.
- Visível em 1366: Cerca de 4,5 documentos.
- Pendência de assinatura é só um lápis de 32px, sem texto
- Depois de assinar, o lápis some e nada diz "Assinado"
- Baixar não mostra andamento
- A lista vazia não oferece o botão de enviar

**Colaborador: ler avisos e responder pesquisa** · nota 5

- Salta primeiro × deveria: Saltam contadores em caixas; deveria saltar o primeiro aviso não lido.
- Visível em 1366: 3 notificações e 3 comunicados. Em 375 o primeiro comunicado começa em y≈603.
- Em 375 o título do comunicado vira coluna de até 5 linhas ao lado dos selos
- O comunicado do portal abre a lista, não o comunicado
- O texto corta em 3 linhas e não há como abrir o restante
- A aba Pesquisas fica fora da tela em 375, sem sinal de que existe

**Colaborador: atualizar dados e senha** · nota 5,5

- Salta primeiro × deveria: Em /perfil saltam Notificações e Aplicativo; deveriam saltar os dados pessoais.
- Visível em 1366: Em 375 o primeiro campo editável começa em y≈743; em 1366 sobram 415px à direita (espa-36 já cobre).
- Dois caminhos parecidos: Meus Dados (solicitar) e Perfil (editar)
- A janela de Meus Dados chama "Salvar Alterações" o que o botão anterior chamava de solicitar
- A aba Meus Dados fica fora da tela em 375
- Alterar Senha leva ao topo do Perfil e exige rolar até Segurança

**Candidato: preencher dados da admissão (375px)** · nota 6,5

- Salta primeiro × deveria: Saltam o código de acesso e o botão: correto. Dentro do fluxo (só código, sem token válido na captura), 4 ícones sem nome abrem a tela.
- Visível em 1366: 1 campo na entrada; 6 campos no passo Dados, em uma coluna no celular.
- Em 375 o nome da etapa some: fica só "Etapa 1 de 4"
- Nome e CPF são exigidos, mas não têm marca de obrigatório
- Positivo: aviso ao salvar e volta ao topo

**Candidato: enviar documentos (375px)** · nota 5,5

- Salta primeiro × deveria: Salta a lista de documentos com selo Obrigatório: correto (visto só no código).
- Visível em 1366: 5 documentos em cartões empilhados.
- O rodapé Voltar + Tudo Pronto passa da largura útil em 375 (calculado)
- Tudo Pronto não mostra andamento
- Nenhum contador do tipo "2 de 4 obrigatórios enviados"
- Positivo: cada arquivo mostra estado e permite trocar

**Candidato: ler e assinar o contrato (375px)** · nota 5,5

- Salta primeiro × deveria: Em /assinar-contrato saltam datas, hash e validade do token; deveria saltar "Ler contrato completo".
- Visível em 1366: 2 campos, 1 aceite e 2 botões em um cartão só, sem rolar.
- Em /contratacao o quadro de assinatura fica dentro da caixa rolável do contrato
- Botão de assinar apagado sem dizer o que falta
- Texto "Certificado digitalmente via Lovable Cloud" sob a assinatura
- Positivo: comprovante completo, com QR e recibo em PDF

**Candidato: dar ciência de medida (375px)** · nota 6,5

- Salta primeiro × deveria: Saltam empresa, pessoa e tipo da medida: correto (visto no código; na captura só o link inválido).
- Visível em 1366: Cartão único com 2 respostas e 1 confirmação.
- Link inválido não diz o próximo passo
- Alerta em vermelho escuro difícil de ler (R2 já cobre)
- Botão final apagado sem dizer o que falta
- Positivo: explica que dar ciência não é concordar

**Candidato: verificar autenticidade (375px)** · nota 6

- Salta primeiro × deveria: Saltam o título e o campo de consulta: correto.
- Visível em 1366: 1 campo e 1 botão.
- Em 375 o campo tem cerca de 192px para um código de 64 caracteres; só uns 15 aparecem
- Erro de digitação recebe o mesmo título "Contrato não validado" de um contrato falso
- "hash SHA-256" em uma tela e "código" na outra

### Achados por tela

| Tela | Nota | O que salta × o que deveria | Hierarquia e estados | Linhas visíveis em 1366 |
| --- | --- | --- | --- | --- |
| `/beneficios` | 5 | Salta o botão roxo 'Novo Benefício' e os gráficos em branco; deveria saltar o custo mensal e a lista de planos. | Carregando ok. Custo por tipo tem erro e vazio corretos. Gráficos sem estado vazio; lista sem estado de erro. | Dashboard 0 de 13 (tabela começa em 969px); aba Gestão 6 de 7 (linha 65px, topo 351) |
| `/beneficios/novo` | 5 | Salta o quadrado limão com seta quase ilegível ao lado de outra seta de voltar; deveria saltar o campo Nome. | Botão desabilita ao salvar; ok. | não se aplica (formulário) |
| `/beneficios/beneficio-plano-saude/editar` | 4,5 | Salta a seta duplicada e o campo Tipo em branco; deveria saltar os dados do plano. | 'Benefício não encontrado.' sem botão de voltar à lista. | não se aplica (formulário) |
| `/descontos` | 4,5 | Salta a faixa 'FINANCIAL WELLNESS HUB 10/10 ATIVADO'; deveria saltar o saldo devedor e a lista. | Vazio em itálico sem ação; sem estado de erro. | Empréstimos 4 de 5 (topo 504, linha 65px); Adiantamentos 4 de 6 |
| `/despesas` | 4 | Salta o ícone vermelho do valor pendente (32px), que não é erro; deveria saltar quantas despesas aguardam aprovação. | Vazio sem ação; carregamento é só um giro solto; sem estado de erro. | 4 de 10 (topo 351, linha 93px) |
| `/convenios` | 5,5 | Salta o selo limão 'Ativo', repetido em toda linha e igual ao botão; deveria saltar o convênio. | Consignados tem erro e vazio próprios (bom); as outras 2 abas não têm erro nem ação no vazio. | Convênios 4 de 4; Vinculados 6 de 27; Consignados 4 de 5 |
| `/vales` | 6 | Salta a coluna de selos limão 'Ativo'; deveria saltar colaborador e valor. | Vazio só com texto; sem estado de erro nas 3 abas. | VA/VR 6 de 11; VT 6 de 11 (linha 69px); Recargas 7 de 8 (linha 56px) |
| `/planos-saude` | 5,5 | Salta a lista, o que é correto, mas os valores 'R$ 74,4' parecem errados. | Vazio 'Nenhum plano' sem ação; sem estado de erro. | Planos 6 de 11 (topo 331, linha 69px); Seguros 8 de 11 (linha 53px) |
| `/seguros-vida` | 5,5 | Salta a lista, correto; na aba Colaboradores salta o código interno do seguro. | Vazio só com texto; sem estado de erro. | Apólices 6 de 11; Colaboradores 3 de 3; Sinistros 3 de 3 |
| `/pensoes` | 6,5 | Salta o selo limão 'Ativa'; deveria saltar colaborador e percentual. | Vazio só com texto; sem estado de erro. | 4 de 4 (topo 271, linha 69px); caberiam 7 |
| `/promo-brindes` | 6,5 | Salta a lista de itens; correto. É a melhor tabela do grupo. | Vazio com ícone, mas sem ação e com o mesmo texto para busca sem resultado; sem estado de erro. | 6 de 6 (topo 271, linha 73px) |
| `/promo-brindes/vinculos` | 5 | Saltam ícones azul e laranja sem nome ao lado; deveriam saltar time e brinde. | Nome ausente vira célula muda, sem traço; vazio com ícone mas sem ação; sem estado de erro. | 5 de 8 (topo 372, linha 69px) |
| `/documentos` | 5 | salta o botão em degradê laranja-limão e os 6 ícones por linha; deveria saltar o nome do documento | vazio manda criar o primeiro mas não tem botão, inclusive quando o filtro não acha nada; falha de leitura aparece como lista vazia; carregando com spinner | 6 de 66 (linha 69px, tabela começa em y=271, cabeçalho não fixo, sem paginação) |
| `/gerador-documentos` | 6 | saltam os ícones em 7 cores (Recibo de Entrega em vermelho); deveria saltar o nome do modelo | chips de categoria parecem filtro e não fazem nada; nenhum fica ativo; falha ao carregar colaboradores não é avisada | não se aplica (8 cards visíveis) |
| `/assinaturas` | 4 | saltam os ícones de 32px dos indicadores, maiores que o número de 24px; deveria saltar o que está pendente | ícone do cabeçalho invisível (limão sobre limão); vazio sem ação; erro devolvido pelo hook não é mostrado | toda a lista cabe em 1366x768 |
| `/contratos-gerados` | 6 | saltam os números de 30px e dois botões limão de filtro ativos; deveria saltar a lista | erro com nova tentativa ok; carregando com esqueleto ok; vazio só texto, diz filtros mesmo sem filtro; Enviado e Assinado têm o mesmo selo | não verificado (tabela com dados não renderizou) |
| `/configuracoes/contratos-templates` | 5 | saltam dois painéis de indicadores; a biblioteca de modelos, tarefa da tela, fica abaixo da dobra | carregando e vazio são só texto; falha de leitura aparece como nenhum modelo | 0 modelos visíveis sem rolar (versão vazia) |
| `/esocial` | 3 | saltam números de 30px e dois botões limão; deveria saltar a lista de eventos e o que deu erro | log de transmissão que deu certo sai vermelho; status fora de enviado/erro fica laranja com texto cru; filtro sem resultado não mostra mensagem; caixas de seleção quase invisíveis | 2 eventos |
| `/auditoria` | 5 | salta o card Atividade por usuário; deveria saltar a trilha | erro bem escrito; vazio manda criar o primeiro registro de auditoria, o que ninguém faz; ícone ver detalhes só aparece com o mouse | 4 de 38 (tabela começa em y=479, linha 65px, cabeçalho não fixo) |
| `/lgpd` | 5 | saltam 5 indicadores com ícones de cores diferentes; deveria saltar solicitação com prazo vencendo | falha de leitura vira nenhum consentimento; vazio sem ação; status da solicitação cru; prazo legal impresso como veio do banco | 3 de 3 (linha 61px, tabela em y=370) |
| `/governanca-dados` | 6 | salta o ícone verde do cabeçalho; deveria saltar o botão Nova entrada e a lista | boa: vazio com ação, sem resultado com limpar, erro com nova tentativa, esqueleto | 5 de 12 (linha 65px, tabela em y=415, cabeçalho não fixo) |
| `/canal-etica` | 5 | salta Nova Denúncia; deveria saltar a denúncia crítica ainda aberta | prioridades baixa, média e alta com a mesma cor; textos sem acento; vazio sem ação; falha de leitura vira nenhuma denúncia | 3 de 3 (linha 65px) |
| `/comunicacao-interna` | 5 | salta o selo Ativo em limão, igual a botão; deveria saltar o comunicado não lido | não lido bem marcado pela barra lateral; vazio sem ação; editar e excluir invisíveis sem mouse; falha de leitura vira nenhum comunicado | 3 comunicados |
| `/assinar-contrato/:token` | 7 | salta Link inválido, que é o certo | link inválido com orientação ao RH; título não é h1; formulário e sucesso não vistos | não se aplica |
| `/verificar-contrato` | 7 | salta o título de 30px; deveria dividir atenção com o campo | campo e botão com a mesma altura; ordem correta | não se aplica |
| `/verificar-contrato/:hash` | 7 | salta o alerta de resultado, que é o certo | não encontrado visto; válido com QR não visto | não se aplica |
| `/ciencia-medida/:token` | 5 | salta o alerta vermelho, mas ele não diz o que fazer | link inválido sem orientação nem ação; título da tela em 14px sem h1; formulário e sucesso não vistos | não se aplica |
| `/verificar-ciencia` | 7 | salta o título de 30px | ordem correta | não se aplica |
| `/verificar-ciencia/:hash` | 7 | salta o alerta de resultado, que é o certo | não encontrado visto; válido não visto | não se aplica |
| `/dashboard` | 5 | Salta a saudação de 36px com emoji, a pílula de competência sozinha na linha e o botão limão Configurações; deveria saltar KPI e alertas do dia | Página de 4162px a 1366 (5,4 telas) e 8690px a 375. Medidor de saúde repetido 2 vezes; bloco Manutenção do Sistema ocupa a primeira dobra. Vazio bom: assistente de 3 passos. Skeleton presente | sem tabela |
| `/dashboard-executivo` | 5,5 | Salta o selo colorido de variação e o card órfão da 2ª linha; deveria saltar a faixa única de KPIs | Skeleton nos KPIs; gráficos sem estado vazio (só eixos) e Projeção de Fluxo de Caixa vazia mesmo com dados. Menu marca 2 itens ativos | sem tabela |
| `/indicadores-pessoal` | 5,5 | Salta 'Sem indicadores no período' com texto técnico sobre 'views'; deveria dizer o que falta e o que fazer | Vazio duplicado e sem ação; erro com EmptyState próprio; select 36px ao lado de botão 32px | sem tabela |
| `/passivo-trabalhista` | 4 | Salta o botão vermelho Relatório PDF e a legenda colorida de 16px; deveria saltar o Passivo Total | Vazio de ~340px sem ação seguido de R$ 0,00 e gráficos zerados; 'Nenhum risco crítico' em verde mesmo sem dado | Tabela Radar de Risco abaixo da dobra, sem linhas nos dados de teste |
| `/relatorios` | 5 | Saltam os emojis das abas e 'R$ 0k / R$ 0.0k'; deveriam saltar os totais em reais | 4 gráficos sem carregamento nem vazio; seletor CSV aparece em abas onde não tem efeito | Histórico da aba Agendamentos começa em y=684: 1 linha |
| `/organograma` | 6,5 | Saltam 2 botões limão de 44px (Expandir/Recolher) e as molduras claras; deveria saltar a árvore | Vazio com texto claro, mas sem botão; Expandir/Recolher continuam ativos na aparência | sem tabela; ~7 linhas da árvore (3 pessoas) na primeira dobra |
| `/assistente-ia` | 7 | Saltam ícone e saudação; 4 perguntas aparecem 2 vezes (centro e lateral) | Vazio guiado bom; carregamento 'Pensando...' presente; limpar conversa não existe abaixo de 1024px | sem tabela |
| `/portal` | 7 | Salta o card do perfil com barra de completude; adequado. Botão Enviar Novo em laranja-limão destoa | Erro com 'Tentar novamente' muito bom; Pesquisas vazia é só uma frase solta sem card | sem tabela; 5 documentos visíveis na aba Documentos |
| `/notificacoes` | 6 | Saltam 5 ícones limão idênticos; deveriam saltar as não lidas | Vazio com erro de gênero ('Nenhum notificação encontrado') e convite a criar que não existe; ações da linha só aparecem no hover | Histórico: 1ª linha em y=415, 55px por linha: 6 linhas cabem (3 com dados) |
| `/perfil` | 6 | Salta 'Ativar Agora' (push) no topo, junto de outro limão 'Salvar Alterações'; deveriam vir os Dados Pessoais | Formulário com rótulos e estado de salvamento; trocar foto só aparece no hover | sem tabela |
| `/ferias` | 3,5 | Salta o buraco preto entre KPIs e abas; deveriam saltar os alertas legais e a lista de solicitações. | Vazio das solicitações sem botão; Coletivas e Períodos vazios sem ação; card 'Em dobra' vermelho mesmo com 0. | 0 de 12 (tabela começa em y980/2930; linha de 87px) |
| `/ferias/programacao` | 5 | Salta o quadro cortado no 4º mês; deveria saltar a distribuição do ano e quem falta aprovar. | Carregando só em texto; sem estado de erro; vazio mostra 12 colunas '0 colaboradores' sem orientação. | não se aplica (quadro): 3,8 de 12 colunas |
| `/afastamentos` | 4,5 | Salta o botão vermelho-laranja, que parece erro ou excluir; deveria saltar a lista de afastados. | Vazio sem botão e com concordância errada; mesmo texto quando há filtro; sem estado de erro. | 0 (sem dado fictício; a lista só começa em y530) |
| `/times` | 6,5 | Salta 'Novo Time' e a lista: correto. | Vazio é 1 linha de texto sem ação; falha de leitura aparece como 'Nenhum time cadastrado'. | 4 de 4 (69px cada; caberiam 7) |
| `/sindicatos` | 6 | Salta a lista; a data-base aparece como 2026-05-01. | Vazio sem ação; sem estado de erro. | 2 de 2 (69px) |
| `/lotacoes` | 6 | Saltam 4 selos 'Ativa' em limão, da mesma cor do botão principal; deveria saltar o nome da lotação. | Vazio sem ação; coluna de ações sem título; sem estado de erro. | 4 de 4 (69px) |
| `/locais-trabalho` | 5,5 | Salta 'Novo Local'; Editar e Excluir não aparecem. | Erro e carregando tratados; vazio sem botão. | 3 de 3 (65px) |
| `/departamentos` | 5,5 | Salta 'SUB-DEPTO' azul repetido em toda linha; deveria saltar o nome e o centro de custo. | Erro, carregando e vazio com ação: bons. Ícone do vazio quase invisível no escuro. | 7 de 8 (66px) |
| `/centros-custo` | 6 | Saltam 8 selos 'Ativo' em limão; deveriam saltar nome e código. | Vazio sem ação; sem estado de erro. | 7 de 8 (69px) |
| `/cargos` | 5 | Salta a coluna de salários em verde negrito; deveria saltar o nome do cargo. | Erro, carregando e vazio com ação: bons. Ícone do vazio quase invisível no escuro. | 5 de 13 (67px; tabela começa em y389) |
| `/cargos-salarios` | 4 | Salta 'Novo plano': correto, mas o texto manda selecionar um plano que não existe. | Vazio orienta errado (selecionar em vez de criar); sem estado de erro; aba Mercado com 2 botões primários. | 1 de 1 na aba Mercado (65px); demais abas sem dados |
| `/colaboradores` | 5,5 | Salta: cabeçalho, KPIs e filtros (439px antes da 1ª linha). Deveria: a lista de pessoas | Vazio sem botão e com texto errado; filtro de status/departamento/cargo sem resultado mostra 'não há cadastrados'; ações da linha a 40% de opacidade | 4 de 13 (linha 67px, sem cabeçalho fixo) |
| `/colaboradores/:id` | 4,5 | Salta: retângulo vazio na barra de abas e foto quebrada. Deveria: nome, cargo, status e pendências | Registro inexistente mostra só 'Colaborador não encontrado', sem botão de volta; foto sem alternativa quando falha | não se aplica (ficha) |
| `/colaboradores/novo` | 6,5 | Salta: 'Cadastrar agora'. Deveria: o primeiro campo, com o botão logo depois | CPF, Salário Base e CEP com rótulo solto do campo; 'Alterar Foto' só aparece ao passar o mouse | não se aplica (formulário) |
| `/colaboradores/editar/:id` | 5,5 | Salta: 'Salvar Alterações'. Coerente com a tarefa | QUEBRA de estado: registro inexistente abre formulário em branco, sem título, 'Matrícula N/A' e botão Salvar ativo | não se aplica (formulário) |
| `/admissoes` | 6 | Salta: KPIs e painéis vazios. Deveria: admissões atrasadas e próximas (2ª linha) | Vazios têm texto, mas sem ação; erro com 'Tentar novamente' existe no código; janela Nova Admissão esconde os botões do rodapé | 3 de 3 na aba Gestão (topo 559, linha 57px); caberiam no máximo 3 na dobra |
| `/onboarding` | 6 | Salta: chip 'Todos' e 'Iniciar Onboarding'. Deveria: quem está atrasado ou sem próxima ação | Vazio orienta por texto, sem botão | 3 cards por linha, cabem 6 na dobra |
| `/desligamentos` | 5 | Salta: faixa vermelha de atenção (correto) e botão vermelho de texto ilegível. Deveria: atenção e, em seguida, a lista | Vazio com botão 'Criar desligamento', mas texto com erro de concordância; botão principal com contraste 2,27:1 | 0 de 3 (tabela começa em y=947, linha 81px) |
| `/calculadora-rescisao` | 6,5 | Salta: painel vazio à direita e botão laranja/vermelho. Deveria: importar o colaborador e calcular | Espera explica o que virá; histórico vazio orienta o próximo passo; botões 'Local' e 'Servidor' não dizem a diferença | 0 de 3 (tabela começa em y=1097, linha 62px) |
| `/contratacao` | 6 | Salta: campo do código e botão (correto). No tema escuro, também o choque do cartão escuro em fundo claro | Erros de código inválido/expirado têm mensagem; título não é h1; etapas internas usam cartão branco fixo com texto claro no tema escuro (lido no código) | não se aplica |
| `/ponto` | 4,5 | Salta a faixa 'Ambiente certificado' e os KPIs; deveria ser o registro de ponto, que começa em y~640 a 1366 | 4 botões cheios com o mesmo peso; '48px' duas vezes (relógio e sequência); 35% dos textos <12px (mín. 8px). Carregando, erro e vazio existem e são bons | 0 de 5 (tabela começa em y=1997, linha de 30px) |
| `/ponto/kiosk` | 7 | Relógio de 72px e campo de matrícula: correto para totem | Um único primário, foco automático no campo; sem lista, vazio não se aplica | Sem tabela |
| `/admin/ponto/divergencias` | 5 | Título de 30px em negrito e card 'Filtros' de 132px; deveriam ser as pendências | Vazio com ícone de sucesso, sem ação; falha de consulta aparece igual ao vazio; um botão cheio 'Criar batida' por linha (código) | 0 (lista vazia na captura) |
| `/horas-extras` | 6 | Aprovações pendentes e KPIs: correto | Um primário, porém menor (31px) que o das outras telas; 50% dos textos <12px; sem estado de erro | 2 de 10 (topo 665, linha 50px); 8 em 1920 |
| `/jornadas` | 6 | A tabela: correto | Primário dentro do card, h-8; vazio é só texto; erro não tratado; carregando é spinner solto com outro título | 4 de 4 (topo 283, linha 69px; caberiam 7) |
| `/escalas` | 6 | Selos 'Ativa' em lima cheio, do mesmo peso do botão principal; deveria ser o nome da escala | Um primário; vazio é só texto; erro não tratado | 6 de 6 (topo 271, linha 69px; caberiam 7) |
| `/banco-horas` | 6 | Dois botões lima lado a lado (Exportar e Lançar horas); deveria ser o saldo da equipe | Vazio e erro bons; 48% dos textos <12px; saldo negativo abaixo de 1h aparece sem sinal | 4 de 8 (topo 484, linha 70px); 8 em 1920 |
| `/turnos` | 6 | Calendário colorido: correto | Títulos dos cards laterais (10px) menores que os itens (13px); 56% dos textos <12px; resumo vazio fica em esqueleto para sempre; erro ignorado | 6 de 9 colaboradores (linha 57px) |
| `/faltas` | 4,5 | 5 números coloridos do mesmo peso; deveriam ser as pendentes de decisão | Datas em aaaa-mm-dd; ícone do cabeçalho com degradê que some; vazio é só texto; erro não tratado | 5 de 6 (topo 403, linha 73px) |
| `/feriados` | 7 | Lista de datas: correto | Vazio com ação, mas com frase errada ('Não há feriado cadastrados') e dois primários; erro cai no vazio | 9 de 20 (topo 211, linha 56px) |
| `/controle-acesso` | 6 | KPIs: aceitável; a lista mais recente vem logo depois | Um primário; erro bem tratado; vazio é só texto; sem ícone e sem descrição no cabeçalho | 7 de 86 (topo 351, linha 56px), sem paginação |
| `/folha` | 6,5 | Salta 'Assistente de Cálculo' (certo). Os valores saem com 1 casa decimal (R$ 23.387,6), o que tira confiança | 1 primário em uso normal, 2 no vazio (Assistente + Criar folha). Vazio com concordância errada ('Nenhum folha encontrado'). Erro de leitura não tratado | 4 de 4 (1ª linha em y=412, 69px por linha; caberiam cerca de 5) |
| `/folha/calcular` | 3,5 | Saltam 13 botões em 3 fileiras e a grade branca dos gráficos; deveria saltar o líquido da folha e a próxima etapa | 3 botões cheios concorrendo (Assistente, Pagar Salários, Conciliar em azul). KPI de colaboradores mostra 'R$ 0,00' | não tem tabela principal |
| `/folha/compliance` | 4,5 | Salta o botão CSV em verde-limão; deveria ser o título da tela, que não existe | Tela sem título. Erro sem 'Tentar novamente'. Vazio não oferece limpar filtros | cerca de 3,3 eventos (cartões de 131 a 171px) |
| `/holerites` | 5 | Salta a caixa de erro, com 3 KPIs em R$ 0,00 acima dela, que são zeros falsos | Erro com 'Tentar novamente' (bom), mas KPIs zerados e 'Distribuir em massa' ativo. Vazio sem ação | não medido: a tabela não carregou na demonstração |
| `/rubricas` | 7 | Salta 'Nova Rubrica' e depois a tabela (certo) | 1 primário. Vazio sem ação. Erro de leitura aparece como 'Nenhuma rubrica cadastrada' | 7 de 15 (61px por linha); meta 8 ou mais |
| `/provisoes` | 5 | Salta 'Calcular Provisões'; os totais dos KPIs não batem em centavos com a tabela | 1 primário. Vazio bom, com ação. Erro de leitura sem tratamento. Detalhe do log em janela artesanal | 3 de 22 (1ª linha em y=509, 67px por linha) |
| `/obrigacoes-fiscais` | 5 | Salta 'Gerar Guia'; deveria ser '4 Vencidas', que tem o mesmo peso dos demais | 2 primários nas abas FGTS Digital e DCTFWeb. 'transmitida' e 'processado' aparecem em amarelo de pendência. Vazio só com texto | 3 de 3 (y=370, 61px); na aba FGTS Digital 0 de 1 (y=729) |
| `/financeiro-bancario` | 4,5 | Saltam três botões de 44px, dois deles desligados; deveria saltar o seletor de competência, que vem antes | Primário em gradiente azul-limão, fora do padrão. Erro de leitura vira 'Nenhuma remessa gerada'. Situação de lote sempre verde | 2 de 2 (1ª linha em y=617; caberiam cerca de 2 a 3) |
| `/contabilidade` | 4,5 | Salta 'Pronto para Envio', texto fixo que aparece mesmo com 0 lançamentos | Plano de Contas vazio não mostra mensagem nenhuma. Erro de leitura só vai para o log | nenhuma linha real; os 117px medidos são a linha de vazio. 1ª linha em y=567 |
| `/contabilidade/canal` | 6 | Salta 'Nova' (certo) | 1 primário por aba. Vazios só com texto. Diálogo cabe em 1366 e em 375 e devolve o foco | 3 de 3 conversas (65px cada; cabem cerca de 5) |
| `/recrutamento` | 5,5 | Salta o botão limão Nova Vaga e o quadro; correto. Na aba Candidatos há dois primários limão (Nova Vaga e Novo candidato) | Quadro vazio igual ao cheio, sem orientação; aba Candidatos sem mensagem de vazio nem de erro; ações da linha invisíveis sem mouse | Candidatos 3 de 3 (69px por linha); Processos 3 de 3 (56px); Pipeline 3,8 colunas |
| `/treinamentos` | 6,5 | KPIs de 26px e ícones de 42px saltam antes da lista, que é o que importa | Cabeçalho cresce de 154 para 186px ao trocar para Catálogo e a tela pula 32px. Vazio não aparece porque o modo demonstração mantém 6 treinamentos | 4 de 6 (82px por linha, topo em 431) |
| `/pesquisas-clima` | 6,5 | KPIs e botão Nova pesquisa; correto, mas há um terceiro sino na mesma tela | Dois menus ⋯ iguais por card. Vazio não aparece porque o modo demonstração mantém 5 pesquisas | não se aplica (3 cards por linha) |
| `/premiacoes` | 4,5 | Botão Nova Campanha de 200x44 e cards vermelhos saltam; a tabela só começa perto de y=600 | Botão Histórico da aba Auditoria invisível sem mouse. Vazio não aparece porque o modo demonstração mantém os dados | Campanhas 0 a 1 (115 a 170px por linha); Auditoria 6 de 10 (61px) |
| `/avaliacao` | 6 | Painel do ciclo ativo; correto | Dois primários limão empilhados em Metas e PDI; filtros mostram só 'Todos' sem dizer de quê | 0 de 6 em Ciclos (topo 739); Competências 5 de 8 (69px) |
| `/avaliacao/ninebox-preview` | 7,5 | Selo 'Somente dev' e título; correto | Página só de desenvolvimento, não vai para produção; estado inicial explicado | não se aplica |
| `/medidas-disciplinares` | 4 | O buraco preto no meio da tela e o card vermelho Justa Causa com zero; deveria ser a lista | Vazio com texto, sem botão; falha de carga aparece como zero medidas | 0 (topo da tabela em 842) |
| `/medidas-disciplinares/analytics` | 4,5 | Mensagem de erro; correto, mas logo abaixo há seis zeros que parecem dados reais | Erro e 'Sem medidas aplicadas no período' ao mesmo tempo; botão Tentar novamente com ícone de adicionar | 0 de 4 do mapa (topo 1350) |
| `/movimentacoes` | 5 | Botão Nova Transferência e a lista; correto | Vazio só com 'Nenhuma transferência'; falha de carga aparece como lista vazia | Transferências 3 de 3; Promoções 4 de 4; cabem no máximo 4 |
| `/admin/sst/dashboard` | 2 | Salta: blocos cinza parados. Deveria: índice de conformidade e vencimentos | Carregando existe; erro e sem dados não existem (if isLoading // !data) | Não há tabela |
| `/sst` | 4 | Salta: 5 ícones coloridos de 48px e botão laranja-vermelho. Deveria: vencidos e a lista de quem precisa de exame | Carregando ok; vazio só texto; erro ausente; com 0 ASO mostra 100% Adequado / ESTÁVEL | 0 de 11 (tabela começa em y=903; linha 56px); 3 de 11 em 1920 |
| `/admin/sst/clinicas` | 5,5 | Salta: números de 30px dos KPIs. Deveria: lista de clínicas e situação | Carregando só texto; vazio sem ação; erro ausente; formulário com 1131px em janela de 691px esconde Salvar | 2 de 3 (início 464; linha 105px); máximo ~3 |
| `/admin/sst/agendamentos` | 5,5 | Salta: KPIs de 30px coloridos. Deveria: próximos agendamentos | Carregando só texto; vazio sem ação; erro ausente; 2 botões primários no diálogo | 3 de 3 (início 458; linha 69px); cabem ~4 |
| `/admin/sst/aso` | 6 | Salta: título de 30px e quatro zeros. Deveria: ASOs aguardando assinatura | Esqueleto ok; vazio 'Nenhum ASO encontrado' sem orientação; erro ausente | Não medido com dados; área da lista começa em ~463 |
| `/epis` | 5,5 | Salta: KPIs. Deveria: estoque baixo e CA vencido na lista | Esqueleto ok; entregas sem carregando nem erro; erro do catálogo ausente | 3 de 5 (início 505; linha 86px); entregas 4 de 10 (61px); 5 de 5 em 1920 |
| `/admin/sst/epis` | 6,5 | Salta: números de 30px. Deveria: fichas pendentes de assinatura | Carregando só texto; vazio sem ação; erro ausente; campos do item sem rótulo | 3 de 3 cartões (74px + 12px); cabem ~5 |
| `/admin/sst/extintores` | 5,5 | Salta: título de 30px com chama. Deveria: vencidos e recarga em 30 dias | Carregando só texto; vazio sem ação; erro aparece como 'Nenhum extintor cadastrado' | Tabela com dados não observada |
| `/admin/sst/cat` | 5,5 | Salta: título de 30px e escudo vermelho. Deveria: CAT em atraso e prazo legal | Carregando só texto; vazio sem ação; erro aparece como 'Nenhuma CAT registrada'; diálogo 813px em 691px esconde Salvar | 8 ou mais cabem (início 446; linha 33px, abaixo dos 44px) |
| `/admin/sst/regimento` | 6 | Salta: números de 30px. Deveria: versão vigente e pendentes | Vazio sem ação; erro aparece como lista vazia; diálogo sem rótulos nem Cancelar | Lista de versões com linha de 66px; tabela de pendentes com dados não observada |
| `/exames` | 5 | Salta: avisos e KPIs. Deveria: exames vencidos na lista | Esqueleto e vazio ok; erro ausente; ao fechar a edição o foco se perde | 4 de 11 (início 441; linha 81px); 10 de 11 em 1920 |
| `/admin/telemetria` | 6 | Salta: título com ícone de 28px e 4 botões. Deveria: KPI de queries muito lentas | Vazio bom (ícone + texto); carregando com skeleton; erro não existe: falha aparece como 'Isso é bom!' | não medido (0 linhas na demo) |
| `/admin/idempotencia` | 5 | Salta: botão 'Atualizar' solto. Deveria: título da tela e saúde das chamadas | Vazio é só um texto de 16px, sem ícone; erro de consulta cai no vazio | não medido (0 linhas na demo) |
| `/admin/operacao` | 4 | Salta: números de 30px e ícones de 32px, todos zero. Deveria: alertas de segurança ativos (hoje em y=1180) | Erro de consulta vira 'Sistema saudável'; só Backups e Auditoria tratam erro | 0 linhas de dado na 1a dobra |
| `/admin/ambientes-dr` | 8 | Salta: badge Produção e cartões com RPO estourado, o que está correto | Melhor do grupo: carregando, vazio e erro com nova tentativa; o vazio mostra nome de tabela do banco | ~6 cartões de ~146px; runbook começa em y~1307 com 12 ambientes fictícios |
| `/admin/manutencao` | 6 | não medido na tela real; na tela de erro salta o botão branco/preto 'Ir ao início', fora da cor primária | Por código: vazio, carregando e erro com nova tentativa em todos os blocos | não medido |
| `/admin/security` | 4 | Salta: 'Críticos 0' vermelho de 30px. Deveria: o primeiro alerta aberto (y=713 de 768) | Carregando é texto puro; vazio ok; erro cai em 'Nenhum alerta aberto' | 0 alertas completos; 1 linha da tabela RLS (1/1) |
| `/admin/diagnostico-migracao` | 5 | Salta: botão lima. Deveria: 'Falha 3' | Sem amostra o latency aparece em vermelho '—', parecendo falha | não se aplica (listas em cartão) |
| `/backup` | 6 | Salta: 7 blocos lima (ícone do título, 3 caixas, 3 faixas) disputando com o botão. Deveria: ação de backup e data do último | Vazio com texto em py-8, simples; sem outro defeito visto | não medido (histórico vazio) |
| `/seguranca` | 5 | Salta: números de 30px com ícone decorativo de 48px atrás. Deveria: alertas não resolvidos | Sem dados, 'Alertas Recentes' fica em branco e as tabelas de Alertas e Logins ficam só com cabeçalho; sem estado de erro | Alertas 5 de 12 (linha 65px, sem cabeçalho fixo); Logins 3/3; Firewall 3/3; Geo 3/3 |
| `/design-system` | 5 | Salta: faixa de 6 gradientes. Deveria: tokens de cor e texto em uso | Não se aplica (página estática) | não se aplica |
| `/empresas` | 7 | Salta 'Nova Empresa' (44px, limão); deveria competir com nome e CNPJ da empresa, que aparece sem máscara | Carregando, erro e vazio existem; status 'Ativa' em cinza com ícone de pessoas, sem cara de selo | 1 de 1 cartão (sem tabela) |
| `/empresas/novo` | 5 | Dois botões limão com a mesma ação ('Cadastrar Empresa' no topo e 'Finalizar Cadastro' no rodapé); deveria haver um só | Carregamento só com spinner; sem estado de erro visto na captura | não se aplica (formulário começa em y=259) |
| `/empresas/editar/mock-empresa-1` | 5 | 'Salvar Alterações' no topo e 'Finalizar Cadastro' no rodapé, este com texto errado para edição | Carregamento com spinner; CNPJ sem máscara no subtítulo | não se aplica (formulário) |
| `/usuarios` | 6 | Salta o ícone grande do vazio; deveria saltar 'Convidar usuário' | Vazio sem botão e com erro de concordância; erro do cartão de bloqueios é artefato da demonstração | 0 (lista vazia na captura) |
| `/administracao-papeis` | 5 | Salta o ícone índigo/violeta e o aviso técnico de 100px; deveria saltar a lista de usuários e seus papéis | Vazio só com texto; 'Administrador' em vermelho de erro; Vigente, Vencido e Revogado quase iguais | 3 de 12 (tabela começa em y=533, linha de 65px); histórico 0 de 12 |
| `/configuracoes` | 5 | Salta a faixa de 18 abas; deveria saltar a seção ativa e o Salvar | Botão Salvar com 3 tamanhos entre abas; faixa superior muda de cor por aba | não se aplica (formulários); tabelas curtas nas abas Benefícios e Comissão |
| `/integracoes` | 5 | Saltam os emojis e as faixas coloridas; deveria saltar a situação de cada integração | Situações pouco claras ('Pronto', 'Configurável', 'Sob demanda', 'Configurando', 'Inativo'); vazio dos coletores é só texto | 0 de 12 (tabela começa em y=977, linha de 65px) |
| `/workflows` | 5 | Salta 'Novo Workflow'; correto. Os 5 indicadores coloridos zerados competem com ele | Carregamento com spinner; vazio sem botão; pipeline mostra 'Vazio' em 4 colunas | 3 de 3 na aba Execuções (linha de 56px) |
| `/importacao` | 6 | Salta o ícone de planilha; a borda tracejada da área de envio quase some no escuro | Etapas prévia, importando e concluído existem no código, não capturadas | não capturado (tabela só aparece após enviar arquivo) |
| `/login` | 8 | Saltam 'Entrar' e o título da vitrine; correto | Erro, bloqueio, 2 etapas e recuperação existem no código; só o estado inicial foi visto | não se aplica |
| `/auth/callback` | 8 | Pelo código: spinner e 'Finalizando autenticação segura...'; correto | Carregamento com texto; erro vira aviso no login (AuthCallbackPage.tsx:42-47) | não se aplica |
| `/redefinir-senha` | 7 | Salta 'Voltar para o login'; correto, mas nada identifica o sistema | Só 'Link expirado' foi visto; formulário de nova senha lido no código | não se aplica |
| `/rota-inexistente` | 7 | Salta o ícone e o título; o '404' de 60px aparece apagado, em 30% de opacidade | não se aplica; oferece Voltar e Dashboard | não se aplica |

### Conferência com as 10 heurísticas de Nielsen

| Heurística | Situação medida | Etapas |
| --- | --- | --- |
| 1. Visibilidade do estado | 49 de 99 telas não mostram erro de leitura; 32 de 172 botões aceitam clique duplo no envio | E108, E119 |
| 2. Linguagem do usuário | valores crus do banco em cerca de 35 selos; competência AAAA-MM em 29 pontos | E142, E143, E140 |
| 3. Controle e liberdade | todas as 89 janelas fecham no Esc; em 28 de 89 o foco cai no início da página e em 22 vai para outro elemento; Voltar leva a rota inexistente em 7 telas | E128, E123 |
| 4. Consistência | 19 cartões de indicador próprios, fora do oficial; menu e título divergem em 60% das telas | E147, E061 |
| 5. Prevenção de erro | 15 ações destrutivas ou de encerramento em um clique, sem confirmação; 9 de 12 campos de CPF sem máscara | E115, E116, E145 |
| 6. Reconhecer em vez de lembrar | aba ativa sem nome na ficha do colaborador; 9 de 98 itens do menu visíveis por vez | E013, E122 |
| 7. Eficiência | 4 de 13 colaboradores visíveis na lista; busca global cobre 24 de 97 telas | E085, E129 |
| 8. Estética e foco | 69 botões (45 com degradê limão, 24 com cor de módulo) disputando com o principal | E076, E077 |
| 9. Ajuda a sair do erro | nenhuma das 62 telas conferidas usa o aviso de erro padrão, e a maioria mostra lista vazia ou zero quando a leitura falha; campos não mostram o próprio erro | E108, E120 |
| 10. Orientação | 37 tabelas vazias sem próximo passo | E121 |

---

## 6. Cobertura

### Rotas

"parcial" = a tela foi aberta, mas algum estado não pôde ser visto (motivo na seção 8).

| Rota | Tipo | Uso | Peso (1–5) | Situação | Etapas próprias |
| --- | --- | --- | --- | --- | --- |
| `/beneficios` | painel | trabalho | 3 | auditada | E002, E005, E055, E063, E076, E077, E081, E082 |
| `/beneficios/novo` | formulário | trabalho | 2 | auditada | E103, E143 |
| `/beneficios/beneficio-plano-saude/editar` | formulário | trabalho | — | auditada | E103 |
| `/descontos` | lista/tabela | trabalho | 3 | auditada | E003, E081, E108, E121, E125, E140, E141, E142 |
| `/despesas` | lista/tabela | trabalho | 3 | auditada | E025, E078, E108, E119, E121, E141, E142, E143 |
| `/convenios` | lista/tabela | trabalho | 2 | auditada | E002, E081, E108, E116, E119, E121, E125, E139 |
| `/vales` | lista/tabela | trabalho | 3 | auditada | E081, E108, E121, E125, E139, E140, E141, E142 |
| `/planos-saude` | lista/tabela | trabalho | 2 | auditada | E002, E081, E108, E119, E121, E125, E134, E139 |
| `/seguros-vida` | lista/tabela | trabalho | 2 | auditada | E081, E108, E116, E119, E121, E125, E134, E139 |
| `/pensoes` | lista/tabela | trabalho | 2 | auditada | E073, E081, E108, E121, E139, E142, E145 |
| `/promo-brindes` | lista/tabela | trabalho | 2 | auditada | E030, E082, E108, E121, E143 |
| `/promo-brindes/vinculos` | lista/tabela | trabalho | 1 | auditada | E030, E081, E108, E121, E126 |
| `/documentos` | lista/tabela | trabalho | 4 | auditada | E074, E076, E077, E083, E101, E108, E121, E143 |
| `/gerador-documentos` | catálogo | trabalho | 3 | auditada | E108 |
| `/assinaturas` | lista/tabela | trabalho | 3 | auditada | E036, E108, E121 |
| `/contratos-gerados` | lista/tabela | trabalho | 2 | parcial | E058, E060, E075, E121 |
| `/configuracoes/contratos-templates` | configuração | trabalho | 2 | parcial | E058, E108, E121, E126 |
| `/esocial` | lista/tabela | trabalho | 4 | auditada | E003, E004, E060, E067, E076, E077, E097, E115 |
| `/auditoria` | lista/tabela | trabalho | 2 | auditada | E078, E082, E121, E132, E134, E143 |
| `/lgpd` | lista/tabela | trabalho | 2 | auditada | E002, E076, E082, E108, E119, E121, E125, E142 |
| `/governanca-dados` | lista/tabela | trabalho | 1 | auditada | E002, E073, E125 |
| `/canal-etica` | lista/tabela | trabalho | 2 | auditada | E108, E119, E121, E142, E143 |
| `/comunicacao-interna` | lista/tabela | trabalho | 3 | auditada | E108, E119, E121, E125, E132, E143 |
| `/assinar-contrato/:token` | formulário | trabalho | 3 | parcial | só as globais |
| `/verificar-contrato` | formulário | vitrine | 1 | auditada | só as globais |
| `/verificar-contrato/:hash` | formulário | vitrine | 1 | parcial | só as globais |
| `/ciencia-medida/:token` | formulário | trabalho | 2 | parcial | só as globais |
| `/verificar-ciencia` | formulário | vitrine | 1 | auditada | só as globais |
| `/verificar-ciencia/:hash` | formulário | vitrine | 1 | parcial | só as globais |
| `/dashboard` | painel | trabalho | 5 | auditada | E004, E010, E048, E055, E061, E071, E084, E132 |
| `/dashboard-executivo` | painel | trabalho | 3 | auditada | E002, E055, E061, E063, E071, E125 |
| `/indicadores-pessoal` | painel | trabalho | 2 | parcial | E055, E063, E071, E114 |
| `/passivo-trabalhista` | painel | trabalho | 3 | parcial | E003, E004, E034, E055, E114 |
| `/relatorios` | painel | trabalho | 3 | auditada | E002, E055, E061, E063, E071, E076, E108, E119 |
| `/organograma` | painel | trabalho | 3 | auditada | só as globais |
| `/assistente-ia` | conversa | trabalho | 3 | auditada | só as globais |
| `/portal` | painel | trabalho | 5 | auditada | E002, E005, E053, E077, E102, E107, E125, E136 |
| `/notificacoes` | lista/tabela | trabalho | 4 | auditada | E003, E054, E107, E108, E115, E119, E121, E125 |
| `/perfil` | formulário | trabalho | 3 | auditada | E076, E107, E108, E132, E136 |
| `/ferias` | painel | trabalho | 5 | auditada | E002, E003, E009, E020, E055, E075, E076, E080 |
| `/ferias/programacao` | painel | trabalho | 3 | auditada | E058, E108, E121, E126, E132, E141 |
| `/afastamentos` | lista/tabela | trabalho | 4 | parcial | E005, E009, E063, E076, E077, E096, E108, E121 |
| `/times` | lista/tabela | trabalho | 2 | auditada | E081, E108, E121, E128, E147 |
| `/sindicatos` | lista/tabela | trabalho | 2 | auditada | E081, E108, E121, E141 |
| `/lotacoes` | lista/tabela | trabalho | 2 | auditada | E073, E081, E108, E121, E142 |
| `/locais-trabalho` | lista/tabela | trabalho | 2 | parcial | E081, E082, E121, E132, E142 |
| `/departamentos` | lista/tabela | trabalho | 2 | auditada | E041, E046, E081, E082, E128, E132, E142 |
| `/centros-custo` | lista/tabela | trabalho | 2 | auditada | E081, E108, E121, E142 |
| `/cargos` | lista/tabela | trabalho | 2 | auditada | E041, E073, E081, E082, E105, E128, E142 |
| `/cargos-salarios` | configuração | trabalho | 2 | parcial | E021, E081, E108, E125 |
| `/colaboradores` | lista/tabela | trabalho | 5 | auditada | E003, E014, E048, E070, E082, E085, E132, E134 |
| `/colaboradores/:id` | detalhe | trabalho | 5 | auditada | E002, E005, E013, E070, E079, E081, E086, E109 |
| `/colaboradores/novo` | formulário | trabalho | 4 | auditada | E048, E075, E125, E135 |
| `/colaboradores/editar/:id` | formulário | trabalho | 4 | auditada | E003, E075, E109, E125, E126, E135 |
| `/admissoes` | painel | trabalho | 5 | auditada | E002, E003, E015, E016, E053, E055, E066, E075 |
| `/onboarding` | lista/tabela | trabalho | 3 | auditada | E017, E066, E075, E125 |
| `/desligamentos` | lista/tabela | trabalho | 4 | auditada | E002, E018, E019, E048, E054, E055, E068, E076 |
| `/calculadora-rescisao` | formulário | trabalho | 3 | auditada | E048, E068, E077, E108, E145, E147 |
| `/contratacao` | formulário | trabalho | 3 | parcial | E007, E040, E066, E079 |
| `/ponto` | painel | trabalho | 5 | auditada | E002, E003, E004, E005, E022, E048, E049, E055 |
| `/ponto/kiosk` | formulário | trabalho | 4 | parcial | E065, E126 |
| `/admin/ponto/divergencias` | lista/tabela | trabalho | 3 | parcial | E058, E108, E147 |
| `/horas-extras` | lista/tabela | trabalho | 4 | auditada | E048, E057, E061, E069, E094, E108, E117 |
| `/jornadas` | lista/tabela | trabalho | 2 | auditada | E008, E081, E108, E121, E135, E143 |
| `/escalas` | lista/tabela | trabalho | 2 | auditada | E008, E073, E081, E108, E121, E143 |
| `/banco-horas` | lista/tabela | trabalho | 4 | auditada | E008, E048, E053, E054, E057, E061, E063, E069 |
| `/turnos` | painel | trabalho | 3 | auditada | E008, E023, E048, E057, E061, E075, E081, E104 |
| `/faltas` | lista/tabela | trabalho | 4 | auditada | E002, E004, E024, E081, E108, E117, E119, E121 |
| `/feriados` | lista/tabela | trabalho | 2 | auditada | E076, E081, E108, E143 |
| `/controle-acesso` | lista/tabela | trabalho | 2 | auditada | E081, E121, E143 |
| `/folha` | lista/tabela | trabalho | 5 | auditada | E048, E060, E061, E072, E074, E082, E087, E108 |
| `/folha/calcular` | painel | trabalho | 5 | auditada | E011, E012, E055, E063, E072, E076, E077, E088 |
| `/folha/compliance` | lista/tabela | trabalho | 2 | auditada | E059, E072, E108, E121, E126, E140 |
| `/holerites` | lista/tabela | trabalho | 4 | parcial | E006, E008, E072, E075, E089, E112, E121, E135 |
| `/rubricas` | lista/tabela | trabalho | 3 | auditada | E076, E082, E108, E121, E136 |
| `/provisoes` | lista/tabela | trabalho | 3 | auditada | E005, E008, E055, E061, E072, E076, E099, E108 |
| `/obrigacoes-fiscais` | lista/tabela | trabalho | 4 | auditada | E002, E026, E076, E100, E108, E118, E121, E125 |
| `/financeiro-bancario` | painel | trabalho | 4 | auditada | E027, E074, E077, E083, E090, E108, E119, E121 |
| `/contabilidade` | lista/tabela | trabalho | 3 | parcial | E008, E027, E076, E108, E113, E121, E125, E140 |
| `/contabilidade/canal` | conversa | trabalho | 3 | parcial | E108, E119, E121, E125, E142 |
| `/recrutamento` | painel | trabalho | 3 | auditada | E002, E005, E032, E033, E054, E061, E074, E075 |
| `/treinamentos` | lista/tabela | trabalho | 3 | parcial | E061, E116, E125 |
| `/pesquisas-clima` | lista/tabela | trabalho | 2 | parcial | E041, E048, E108, E115, E116 |
| `/premiacoes` | lista/tabela | trabalho | 2 | parcial | E028, E053, E055, E074, E075, E125, E132, E147 |
| `/avaliacao` | painel | trabalho | 4 | auditada | E041, E125, E128, E147 |
| `/avaliacao/ninebox-preview` | vitrine | vitrine | 1 | auditada | só as globais |
| `/medidas-disciplinares` | lista/tabela | trabalho | 3 | parcial | E035, E075, E077, E082, E108, E115, E119, E121 |
| `/medidas-disciplinares/analytics` | painel | trabalho | 2 | parcial | E055, E126, E147 |
| `/movimentacoes` | lista/tabela | trabalho | 3 | auditada | E029, E108, E121, E125, E139, E141 |
| `/admin/sst/dashboard` | painel | trabalho | 2 | parcial | E058, E060, E110, E111 |
| `/sst` | painel | trabalho | 3 | auditada | E002, E003, E076, E077, E080, E106, E108, E111 |
| `/admin/sst/clinicas` | lista/tabela | trabalho | 2 | auditada | E031, E058, E060, E108, E121, E123, E126, E142 |
| `/admin/sst/agendamentos` | lista/tabela | trabalho | 3 | auditada | E037, E058, E060, E108, E121, E123, E142, E147 |
| `/admin/sst/aso` | lista/tabela | trabalho | 3 | parcial | E058, E060, E108, E121, E143 |
| `/epis` | lista/tabela | trabalho | 3 | auditada | E073, E082, E108, E115, E119, E121, E125, E143 |
| `/admin/sst/epis` | lista/tabela | trabalho | 2 | auditada | E057, E058, E108, E121, E142 |
| `/admin/sst/extintores` | lista/tabela | trabalho | 2 | parcial | E003, E058, E108, E121 |
| `/admin/sst/cat` | lista/tabela | trabalho | 2 | auditada | E003, E053, E058, E108, E121 |
| `/admin/sst/regimento` | lista/tabela | trabalho | 2 | auditada | E058, E108, E121, E143 |
| `/exames` | lista/tabela | trabalho | 3 | auditada | E082, E098, E108, E115, E121, E128, E143, E147 |
| `/admin/telemetria` | lista/tabela | trabalho | 1 | parcial | E003, E058, E108, E126 |
| `/admin/idempotencia` | painel | trabalho | 1 | parcial | E058, E059, E108, E126 |
| `/admin/operacao` | painel | trabalho | 1 | auditada | E059, E060, E108, E126, E140 |
| `/admin/ambientes-dr` | painel | trabalho | 1 | auditada | E123, E126 |
| `/admin/manutencao` | painel | trabalho | 1 | parcial | E123, E126 |
| `/admin/security` | lista/tabela | trabalho | 1 | auditada | E058, E060, E108, E126, E147 |
| `/admin/diagnostico-migracao` | painel | trabalho | 1 | auditada | E123, E126 |
| `/backup` | configuração | trabalho | 1 | auditada | E076, E079, E147 |
| `/seguranca` | painel | trabalho | 2 | auditada | E002, E046, E055, E060, E063, E108, E116, E119 |
| `/design-system` | vitrine | vitrine | 1 | auditada | E048, E150 |
| `/empresas` | catálogo | trabalho | 2 | auditada | E082 |
| `/empresas/novo` | formulário | trabalho | 1 | auditada | E038, E125 |
| `/empresas/editar/mock-empresa-1` | formulário | trabalho | — | auditada | E038 |
| `/usuarios` | lista/tabela | trabalho | 3 | parcial | E041 |
| `/administracao-papeis` | configuração | trabalho | 1 | auditada | E041, E125, E128, E147 |
| `/configuracoes` | configuração | trabalho | 3 | parcial | E039, E046, E060, E076, E077, E079, E080, E116 |
| `/integracoes` | configuração | trabalho | 2 | auditada | E002, E074, E080 |
| `/workflows` | painel | trabalho | 3 | auditada | E003, E055, E076, E108, E117, E119, E121, E125 |
| `/importacao` | formulário | trabalho | 3 | parcial | E054, E077, E107, E139 |
| `/login` | formulário | vitrine | 4 | auditada | E048, E136 |
| `/auth/callback` | vitrine | vitrine | 1 | parcial | só as globais |
| `/redefinir-senha` | formulário | vitrine | 2 | parcial | só as globais |
| `/rota-inexistente` | vitrine | vitrine | — | auditada | só as globais |

### Componentes compartilhados

Os 129 componentes de `ui/`, `layout/` ou usados por mais de uma pasta. Todos passaram pelas varreduras de código dos 8 temas; "visto" = faz parte de ao menos uma tela capturada (o estado específico do componente pode não ter aparecido).

| Componente | Usado por | Código | Visto em tela | Etapas que citam |
| --- | --- | --- | --- | --- |
| `src/components/PageTitle.tsx` | 93 arquivos | auditado | sim | — |
| `src/components/admissoes/NovaAdmissaoDialog.tsx` | 3 arquivos | auditado | sim | E016, E145 |
| `src/components/avaliacao/ColoredFilterChip.tsx` | 8 arquivos | auditado | sim | — |
| `src/components/avaliacao/FeedbackAcoesRodape.tsx` | 4 arquivos | auditado | sim | — |
| `src/components/avaliacao/FeedbackDetalheDialog.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/avaliacao/entradaCards.tsx` | 27 arquivos | auditado | sim | — |
| `src/components/colaborador-detalhes/DadosPessoaisTab.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/colaborador-detalhes/ExperienciaTab.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/colaborador-detalhes/FalhaConsulta.tsx` | 14 arquivos | auditado | sim | — |
| `src/components/colaborador-detalhes/FormacaoTab.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/colaborador-detalhes/documentos/FileUploadField.tsx` | 4 arquivos | auditado | sim | — |
| `src/components/colaboradores/ColaboradorActiveFilterChips.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/colaboradores/ColaboradorFilters.tsx` | 2 arquivos | auditado | sim | E085 |
| `src/components/colaboradores/ColaboradorHistory.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/dashboard/AnalyticsSection.tsx` | 2 arquivos | auditado | sim | E004, E133, E136 |
| `src/components/dashboard/AnimatedNumber.tsx` | 11 arquivos | auditado | sim | — |
| `src/components/dashboard/DepartmentsCard.tsx` | 2 arquivos | auditado | sim | E078 |
| `src/components/dashboard/DonutChart.tsx` | 9 arquivos | auditado | sim | — |
| `src/components/dashboard/HeadcountOverviewCard.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/dashboard/MetricCard.tsx` | 43 arquivos | auditado | sim | E061, E133 |
| `src/components/dashboard/QuickActionsGrid.tsx` | 2 arquivos | auditado | sim | E084 |
| `src/components/dashboard/WorkforceHealthScore.tsx` | 3 arquivos | auditado | sim | E010 |
| `src/components/dashboard/analytics/widgets.tsx` | 5 arquivos | auditado | sim | E044, E133 |
| `src/components/dashboard/anelDonut.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/descontos/NewLoanDialog.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/descontos/emprestimoEdicao.tsx` | 4 arquivos | auditado | sim | — |
| `src/components/ferias/CalendarioFerias.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ferias/FeriasRelatorioDialog.tsx` | 2 arquivos | auditado | sim | E041 |
| `src/components/ferias/FeriasSaldoReport.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ferias/GerenciamentoPeriodos.tsx` | 2 arquivos | auditado | sim | E095 |
| `src/components/folha/CalculoFolhaWizard.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/folha/SimuladorWhatIf.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/forms/FormSection.tsx` | 2 arquivos | auditado | sim | E103 |
| `src/components/horas-extras/FiltroSelectConteudo.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/layout/AppSidebar.tsx` | 2 arquivos | auditado | sim | E062, E122, E124, E147 |
| `src/components/layout/BackButton.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/layout/Breadcrumbs.tsx` | 2 arquivos | auditado | sim | E126 |
| `src/components/layout/EmpresaSelector.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/layout/EmpresaSwitcher.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/layout/EntityGridPageContainer.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/layout/EntityPageContainer.tsx` | 4 arquivos | auditado | sim | E081 |
| `src/components/layout/Header.tsx` | 2 arquivos | auditado | sim | E001, E054, E126, E129 |
| `src/components/layout/MainLayout.tsx` | 1 arquivos | auditado | sim | E001, E049, E056, E124, E127 |
| `src/components/layout/MobileBottomNav.tsx` | 1 arquivos | auditado | sim | E004, E049 |
| `src/components/layout/MobileQuickActions.tsx` | 1 arquivos | auditado | sim | E049, E064 |
| `src/components/layout/PageHeader.tsx` | 1 arquivos | auditado | sim | E057 |
| `src/components/layout/PageLayout.tsx` | 2 arquivos | auditado | sim | E003, E057, E123, E126 |
| `src/components/layout/PageTransition.tsx` | 1 arquivos | auditado | sim | E125 |
| `src/components/notifications/NotificationBell.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/obrigacoes/FgtsDigitalTable.tsx` | 2 arquivos | auditado | sim | E118 |
| `src/components/pesquisas/BarraAdesao.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/pesquisas/ResponderPesquisaDialog.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ponto/AssinarEspelhoDialog.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ponto/GestaoPontoAnalytics.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ponto/PontoTodayCard.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ponto/PontoWeekSummary.tsx` | 2 arquivos | auditado | sim | E091 |
| `src/components/premiacoes/IndicadorPremiacoes.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/premiacoes/PagamentosDialogs.tsx` | 2 arquivos | auditado | sim | E074 |
| `src/components/treinamentos/CertificadoDetalheDialog.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/treinamentos/TrainingCover.tsx` | 5 arquivos | auditado | sim | — |
| `src/components/treinamentos/TreinamentosCascadeDialog.tsx` | 11 arquivos | auditado | sim | E073, E128 |
| `src/components/ui/MutationButton.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ui/alert-dialog.tsx` | 25 arquivos | auditado | sim | E041, E073, E128 |
| `src/components/ui/alert.tsx` | 15 arquivos | auditado | sim | — |
| `src/components/ui/animated-cascade-dialog.tsx` | 17 arquivos | auditado | sim | — |
| `src/components/ui/animated-tabs.tsx` | 5 arquivos | auditado | sim | E013 |
| `src/components/ui/app-pagination.tsx` | 16 arquivos | auditado | sim | — |
| `src/components/ui/avatar.tsx` | 17 arquivos | auditado | sim | — |
| `src/components/ui/badge.tsx` | 280 arquivos | auditado | sim | E064 |
| `src/components/ui/button.tsx` | 454 arquivos | auditado | sim | E042, E048, E075, E137, E150 |
| `src/components/ui/calendar.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/ui/card.tsx` | 336 arquivos | auditado | sim | E047, E048, E078, E079, E083 |
| `src/components/ui/cascade-dialog.tsx` | 25 arquivos | auditado | sim | E073, E128 |
| `src/components/ui/cascade-table.tsx` | 8 arquivos | auditado | sim | — |
| `src/components/ui/catalogo-combobox.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/ui/cep-input.tsx` | 3 arquivos | auditado | sim | E149 |
| `src/components/ui/checkbox.tsx` | 26 arquivos | auditado | sim | E050 |
| `src/components/ui/cnpj-input.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/ui/collapsible.tsx` | 5 arquivos | auditado | sim | — |
| `src/components/ui/command-palette.tsx` | 1 arquivos | auditado | sim | E054, E129 |
| `src/components/ui/command.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/ui/confirm-dialog.tsx` | 65 arquivos | auditado | sim | — |
| `src/components/ui/cpf-input.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ui/currency-input.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/ui/data-table-pagination.tsx` | 7 arquivos | auditado | sim | — |
| `src/components/ui/data-table-toolbar.tsx` | 9 arquivos | auditado | sim | E082 |
| `src/components/ui/date-picker.tsx` | 9 arquivos | auditado | sim | E120 |
| `src/components/ui/dialog.tsx` | 190 arquivos | auditado | sim | E041, E073, E128 |
| `src/components/ui/dropdown-menu.tsx` | 41 arquivos | auditado | sim | — |
| `src/components/ui/empty-state.tsx` | 27 arquivos | auditado | sim | E121 |
| `src/components/ui/entrada-cards.tsx` | 49 arquivos | auditado | sim | — |
| `src/components/ui/estado-erro-consulta.tsx` | 28 arquivos | auditado | sim | — |
| `src/components/ui/filter-chip.tsx` | 4 arquivos | auditado | sim | — |
| `src/components/ui/flow-hover-button.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ui/info-tooltip.tsx` | 6 arquivos | auditado | sim | E149 |
| `src/components/ui/input.tsx` | 215 arquivos | auditado | sim | E120, E138 |
| `src/components/ui/label.tsx` | 192 arquivos | auditado | sim | — |
| `src/components/ui/module-skeleton.tsx` | 24 arquivos | auditado | sim | E048 |
| `src/components/ui/notification-center.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ui/phone-input.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/ui/popover.tsx` | 24 arquivos | auditado | sim | — |
| `src/components/ui/progress.tsx` | 18 arquivos | auditado | sim | — |
| `src/components/ui/radio-group.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/ui/revelacaoGrafico.tsx` | 3 arquivos | auditado | sim | — |
| `src/components/ui/scroll-area.tsx` | 16 arquivos | auditado | sim | — |
| `src/components/ui/search-input.tsx` | 7 arquivos | auditado | sim | — |
| `src/components/ui/select.tsx` | 165 arquivos | auditado | sim | E051, E120, E138 |
| `src/components/ui/separator.tsx` | 11 arquivos | auditado | sim | — |
| `src/components/ui/sheet.tsx` | 4 arquivos | auditado | sim | E041, E127, E128 |
| `src/components/ui/signature/SignatureCanvas.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/ui/skeleton.tsx` | 40 arquivos | auditado | sim | — |
| `src/components/ui/slider.tsx` | 1 arquivos | auditado | sim | — |
| `src/components/ui/sliding-indicator.tsx` | 4 arquivos | auditado | sim | — |
| `src/components/ui/sonner.tsx` | 1 arquivos | auditado | não (sem uso em rota) | — |
| `src/components/ui/spinner.tsx` | 146 arquivos | auditado | sim | — |
| `src/components/ui/stat-card.tsx` | 1 arquivos | auditado | não (sem uso em rota) | — |
| `src/components/ui/status-badge.tsx` | 15 arquivos | auditado | sim | E142 |
| `src/components/ui/switch.tsx` | 22 arquivos | auditado | sim | — |
| `src/components/ui/sync-error-state.tsx` | 4 arquivos | auditado | sim | — |
| `src/components/ui/table.tsx` | 144 arquivos | auditado | sim | E081 |
| `src/components/ui/tabs.tsx` | 55 arquivos | auditado | sim | E002, E021, E022, E080 |
| `src/components/ui/textarea.tsx` | 67 arquivos | auditado | sim | E120, E138 |
| `src/components/ui/theme-toggle.tsx` | 2 arquivos | auditado | sim | — |
| `src/components/ui/toast.tsx` | 3 arquivos | auditado | sim | E049 |
| `src/components/ui/toaster.tsx` | 2 arquivos | auditado | não (sem uso em rota) | — |
| `src/components/ui/tooltip.tsx` | 39 arquivos | auditado | sim | — |
| `src/components/ui/tooltipGrafico.tsx` | 20 arquivos | auditado | sim | E063 |
| `src/components/ui/user-avatar.tsx` | 17 arquivos | auditado | sim | — |
| `src/components/ui/user-profile-menu.tsx` | 1 arquivos | auditado | sim | E001, E064 |

---

## 7. Fora de escopo

Defeitos de funcionamento encontrados no caminho. Não viraram etapa.

| Gravidade | O que acontece | Efeito | Onde |
| --- | --- | --- | --- |
| alta | Configurar MFA leva a laço | O administrador sem segundo fator é mandado ao Perfil. O Perfil manda a Configurações, que exige o segundo fator. Ele nunca chega ao cadastro e fica fora das telas protegidas. Provas: PerfilPage.tsx:440, App.tsx:393-396 e ConfiguracoesPage.tsx:109. | `src/components/MfaGate.tsx:244` |
| alta | 'Ponto Confirmado!' aparece mesmo quando o registro falha | O colaborador vê a confirmação e vai embora. A batida pode não ter sido gravada e a jornada fica sem registro. O código espera o envio na linha 246, mas não olha o resultado. PontoPage.tsx:423-425 trata o erro e devolve vazio. | `src/components/ponto/PontoClockRegister.tsx:250` |
| alta | Endereço informado pelo candidato se perde | O candidato preenche CEP e endereço, mas só nome, CPF, nascimento, e-mail e telefone são enviados. O RH precisa pedir o endereço de novo. | `src/pages/ContratacaoPage.tsx:134` |
| alta | Contratação avança sem os documentos obrigatórios | O candidato passa à assinatura sem enviar documento algum. A função do banco lida na migration 20261002103000 (linhas 198-216) também não confere a lista. A versão ativa em produção não foi consultada. | `src/pages/ContratacaoPage.tsx:611` |
| alta | Guia vence um dia antes na tela | No horário do Brasil, a guia do dia 20 aparece como dia 19. Na linha 63 ela já conta como vencida no próprio dia do vencimento. O mesmo ocorre em ObrigacoesFiscaisPage.tsx:371 e FgtsDigitalTable.tsx:94. | `src/components/obrigacoes/GuiasTable.tsx:73` |
| alta | Números do eSocial no dashboard são fixos | O painel mostra sempre 98% de aceitação e 148 de 150 eventos, para qualquer empresa. O RH pode achar que está em dia com o governo sem estar. O bloco é exibido por AnalyticsSection.tsx:500. | `src/components/dashboard/analytics/widgets.tsx:304` |
| alta | Selos legais fixos na tela de Ponto | A tela afirma homologação, biometria ativa (569), ambiente certificado (554) e criptografia (557) sem consultar nada. A biometria aparece ativa mesmo quando a empresa não a usa. | `src/pages/PontoPage.tsx:566` |
| alta | Relato do Canal de Ética abre sem a descrição | A lista não busca a descrição e a janela de tratamento a usa na linha 276, sem nova busca. Quem apura a denúncia vê o campo em branco. | `src/pages/CanalEticaPage.tsx:53` |
| alta | Atalho 'Holerites' do portal leva a tela bloqueada para o colaborador | A rota exige a permissão auditoria.read (App.tsx:712). A carga inicial de permissões só a dá a admin, gestor e RH. O colaborador clica no próprio contracheque e recebe acesso restrito. O atalho de comunicados tem o mesmo problema. As permissões reais de produção não foram consultadas. | `src/components/portal/PortalDocumentosTab.tsx:272` |
| média | Telas de RH dependem da permissão de auditoria | Vales, holerites, despesas, pensões, jornadas, exames e outras telas (25 rotas localizadas) usam a mesma chave da auditoria. Não dá para liberar uma sem liberar todas. O dono precisa decidir a regra de acesso. | `src/App.tsx:688` |
| média | Quiosque: Cancelar mantém a matrícula anterior | A próxima pessoa encontra os dados da anterior na tela. Os outros botões Cancelar limpam os dados. | `src/pages/PontoKioskPage.tsx:472` |
| média | 'Último registro' mostra a primeira batida da empresa | A lista traz todos os colaboradores em ordem crescente. O colaborador vê a batida de outra pessoa como se fosse a dele. | `src/pages/PontoPage.tsx:626` |
| média | Indicadores da equipe usam só os registros do próprio usuário | O gestor lê assiduidade, inconsistências e horas extras como se fossem da equipe. São apenas as dele. | `src/pages/PontoPage.tsx:200` |
| média | Botão do espelho 671 não faz nada em Meu Ponto | O botão troca uma aba interna que só existe dentro de Gestão. Quem está em Meu Ponto clica e nada muda na tela. | `src/pages/PontoPage.tsx:488` |
| média | Falha na captura facial fica sem tratamento | Se a captura falhar, ninguém trata o erro. A janela pode ficar presa com a câmera aberta e o ponto não é registrado. | `src/components/ponto/PontoClockRegister.tsx:161` |
| média | Trilha de auditoria da folha busca a competência no formato errado | A tela envia mês/ano, mas a própria página converte para ano-mês ao consultar o banco (linha 171). O histórico da folha tende a aparecer vazio mesmo com alterações feitas. | `src/pages/FolhaPagamentoPage.tsx:361` |
| média | Detalhe da folha não abre a folha clicada | O usuário clica numa folha antiga e cai na tela de cálculo sem a competência escolhida. Pode conferir o mês errado. O mesmo ocorre na linha 283. | `src/pages/FolhaPage.tsx:259` |
| média | 'Importar Ponto' leva à importação de colaboradores | O RH tenta trazer o ponto para a folha e chega à tela que cadastra colaboradores por planilha. Pode enviar o arquivo errado. | `src/pages/FolhaPagamentoPage.tsx:271` |
| média | Folha afirma ser validada pela Portaria 671 | A portaria trata de registro de ponto, não de cálculo de folha. A frase dá uma garantia que o sistema não comprova. | `src/pages/FolhaPagamentoPage.tsx:367` |
| média | Tendência de provisões mostra os meses mais antigos | O gráfico se chama 'Últimos Meses', mas pega os seis primeiros do histórico. Depois de seis meses de uso, os dados recentes não aparecem. | `src/pages/ProvisoesPage.tsx:163` |
| média | Projeção do passivo usa índice diferente do texto | O texto da linha 495 fala em 2% e a conta usa 1,5%. O valor projetado fica menor do que o critério anunciado. | `src/pages/PassivoTrabalhistaPage.tsx:234` |
| média | Projeção de custos em Relatórios é inventada | O gráfico multiplica o custo atual por fatores fixos em meses fixos. A diretoria pode decidir com base numa curva que não vem dos dados. | `src/components/relatorios/RelatoriosAnalyticsTab.tsx:188` |
| média | '12% da folha' em Benefícios é texto fixo | O percentual é igual para toda empresa e todo mês. O gestor recebe um número falso sobre o peso dos benefícios. | `src/components/beneficios/BeneficiosDashboard.tsx:143` |
| média | Alertas de Margem mostram sempre zero | O RH entende que ninguém passou do limite de desconto. O cartão não calcula nada. | `src/components/descontos/FinancialSummaryCards.tsx:68` |
| média | Aba Auditoria de Benefícios nunca consulta o histórico | A aba é aberta sem benefício nem colaborador (BeneficiosPage.tsx:287). A consulta não dispara e o histórico não aparece. | `src/components/beneficios/BeneficioHistorico.tsx:35` |
| média | Tipos do cadastro de benefício não batem com os do relatório de custo | O cadastro grava 'saude' e o relatório espera 'plano_saude'. O nome correto não aparece e o custo pode sair separado em dois tipos. Os valores reais do banco não foram consultados. | `src/hooks/useBeneficios.ts:46` |
| média | Indicadores de Férias contam só a página atual | Aprovadas e vencidas (162) somam só os dez registros da página. O RH pode não ver férias vencidas, que geram pagamento em dobro. | `src/pages/FeriasPage.tsx:159` |
| média | Insights de Férias traz justificativas fixas | O texto afirma um percentual que não foi calculado. O RH pode redistribuir férias com base nele. | `src/components/ferias/FeriasInsights.tsx:44` |
| média | Botões do Insights de Férias não trocam de aba | O botão procura uma marca que não existe na tela. O sistema avisa que está navegando e o usuário continua no mesmo lugar. | `src/components/ferias/FeriasInsights.tsx:90` |
| média | Falha no cálculo oficial de férias não avisa | Se o servidor falhar, fica na tela o cálculo local, sem aviso. O RH pode usar um valor não confirmado. | `src/pages/FeriasPage.tsx:142` |
| média | Colaborador não consegue pedir férias pelo portal | O portal oferece 'Solicitar Férias', mas a tela de destino só libera o pedido a administrador e RH. O dono precisa decidir se o colaborador pode pedir. | `src/pages/FeriasPage.tsx:71` |
| média | Alerta de pagamento de férias mostra código no lugar do nome | O RH vê um código interno e não sabe quem precisa receber. O prazo legal de pagamento pode ser perdido. | `src/components/ferias/FeriasAlertasPagamentoCard.tsx:84` |
| média | Datas de afastamento aparecem um dia antes | O início e o fim do afastamento aparecem com um dia a menos no horário do Brasil. SegurosVidaPage.tsx:547 tem o mesmo erro. O padrão se repete em outras telas, onde o tipo da coluna precisa ser conferido. | `src/components/afastamentos/AfastamentoTable.tsx:121` |
| média | Importação mostra como importadas linhas que podem ter falhado | A tela final conta as linhas válidas da prévia, não as gravadas. O RH pode achar que todos entraram no cadastro. | `src/pages/ImportacaoPage.tsx:46` |
| média | Ignorar divergências em massa conta falhas como sucesso | O acesso ao banco devolve o erro em vez de interromper. O sistema informa que tudo foi ignorado mesmo com falhas. A ação também não pede confirmação (303). | `src/pages/AdminPontoDivergenciasPage.tsx:216` |
| média | Busca global abre empresa em endereço inexistente | O usuário acha a empresa na busca, clica e cai em página não encontrada. A rota certa é empresas/editar/:id (App.tsx:300). | `src/components/ui/command-palette.tsx:493` |
| média | Pendências do dashboard somem quando a consulta falha | O erro não é lido. O gestor vê a tela sem pendências e entende que não há nada a aprovar. | `src/pages/DashboardPage.tsx:242` |
| média | Limpeza de dados roda em um clique, sem confirmação | Um clique do administrador no dashboard apaga registros antigos e processa a fila de anonimização da LGPD. Isso não tem volta. | `src/components/dashboard/MorningBriefing.tsx:308` |
| média | Gestor direto é sempre 'Nenhum associado' | A ficha nega o gestor mesmo quando ele existe. O RH pode recadastrar ou encaminhar aprovações à pessoa errada. | `src/pages/ColaboradorDetalhesPage.tsx:402` |
| média | Tela de login faz afirmações sem comprovação | O texto e o '200+ empresas' (288) são fixos, não vêm dos dados do sistema. | `src/pages/LoginPage.tsx:637` |
| média | Exames não oferecem 'Mudança de Risco' | O nome atual na NR-7 é mudança de riscos ocupacionais. O registro pode divergir do atestado e do eSocial. Confirmar com o responsável de SST. | `src/pages/ExamesPage.tsx:33` |
| média | Comunicado longo não pode ser lido inteiro | O texto é cortado em três linhas e não há botão para abrir o resto. O colaborador perde parte do aviso. | `src/pages/ComunicacaoInternaPage.tsx:236` |
| média | Modo demonstração não alimenta as telas | As consultas passam por callBridge (280), que usa esta chamada direta. O demoAwareFetch só entra no cliente criado na linha 85. A demonstração mostra telas vazias ou com erro e atrapalha venda e revisão visual. | `src/integrations/supabase/client.ts:128` |
| baixa | Totais de FGTS e INSS somam todo o histórico | O cartão parece mostrar o valor a pagar, mas soma todas as guias carregadas. O valor não serve para planejar o caixa do mês. | `src/pages/ObrigacoesFiscaisPage.tsx:358` |
| baixa | Total de rubricas conta só a página | O cartão mostra menos rubricas do que existem. O total real já é buscado na linha 106. | `src/pages/RubricasPage.tsx:386` |
| baixa | Indicadores de ASO mudam com o filtro | Ao filtrar por um status, os outros cartões vão a zero. O RH pode achar que não há ASO pendente. | `src/pages/AdminAsoWorkflowPage.tsx:92` |
| baixa | Indicadores de divergência de ponto seguem o filtro inicial | A tela abre filtrada em 'sem batida' (60) e a consulta aplica esse filtro (85). O cartão 'sem colaborador' começa em zero mesmo com casos abertos. | `src/pages/AdminPontoDivergenciasPage.tsx:150` |
| baixa | 'Eventos S-1200' mostra o total de enviados | O número exibido na linha 76 é o de todos os eventos enviados. O RH superestima as remunerações já informadas. | `src/components/esocial/ESocialComplianceScore.tsx:75` |
| baixa | Faltas: cartão e aba usam critérios diferentes | O cartão Justificadas conta por tipo e a aba filtra por status. Os números não fecham entre si. | `src/pages/FaltasPage.tsx:187` |
| baixa | Turnos: variação de 0% aparece como alta | Quando nada mudou, o cartão sugere crescimento. | `src/components/turnos/TurnosKpiCards.tsx:80` |
| baixa | Backup: 'Tabelas Cobertas' é número fixo | A tela diz 10, mas a função de backup lista dezenas de tabelas (backup-automatico/index.ts:130-149). O dono tem visão errada da proteção. | `src/pages/BackupPage.tsx:114` |
| baixa | 'Tentativas (24h)' não filtra 24 horas | O serviço traz as últimas 100 tentativas de qualquer data (securityService.ts:80-85). O número engana na análise de ataque. | `src/pages/SegurancaPage.tsx:139` |
| baixa | Filtro de colaborador oferece status que não existe | 'Inativo' não existe no cadastro de status do banco. Quem usa essa opção não acha os desligados. | `src/components/colaboradores/ColaboradorFilters.tsx:54` |
| baixa | Ficha anuncia CBO, mas só mostra o cargo | O RH não encontra o código da ocupação onde a tela diz que ele está. | `src/pages/ColaboradorDetalhesPage.tsx:389` |
| baixa | Progresso dos fluxos é fixo em 0, 50 ou 100 | Um fluxo no primeiro passo e outro no penúltimo mostram a mesma barra. | `src/pages/WorkflowsPage.tsx:487` |
| baixa | Área de logo da empresa não funciona | A área parece clicável, mas não abre envio de imagem. O usuário não consegue cadastrar o logo por ela. | `src/pages/EmpresaFormPage.tsx:169` |
| baixa | Importação promete arrastar arquivo e não aceita | A área só responde a clique. Quem arrasta a planilha não consegue importar. | `src/pages/ImportacaoPage.tsx:84` |
| baixa | Erro nas leituras de comunicado vira lista vazia | Em caso de falha, parece que ninguém leu o comunicado. | `src/pages/ComunicacaoInternaPage.tsx:109` |
| baixa | Categorias de denúncia diferem entre as duas telas | Uma tela grava 'outro' e a outra grava 'outros' (CanalEticaPage.tsx:154). A contagem por categoria sai dividida. | `src/pages/ComunicacaoInternaPage.tsx:528` |
| baixa | Tela de manutenção pode quebrar com resposta incompleta | Se a resposta vier sem a lista de rotinas, a tela inteira cai em erro. | `src/hooks/useManutencaoRotinas.ts:92` |
| baixa | Documento sem arquivo não avisa no portal | O colaborador clica em baixar e nada acontece. Ele não sabe que o arquivo não existe. | `src/components/portal/PortalDocumentosTab.tsx:192` |
| baixa | 'Sair do Portal' só recarrega a página | O candidato acha que saiu, mas continua no mesmo endereço. Num computador compartilhado, os dados podem ficar expostos. | `src/pages/ContratacaoPage.tsx:728` |
| baixa | Menu mostra sempre 'Usuário' como perfil | Administrador, gestor e RH veem o mesmo rótulo. Não dá para saber com qual perfil se está logado. | `src/components/layout/AppSidebar.tsx:862` |
| baixa | Seletor de idioma não traduz o sistema | O usuário troca o idioma e as telas seguem em português. Só o próprio seletor usa a tradução (LanguageSelector.tsx:22). | `src/components/layout/Header.tsx:108` |
| baixa | Atalhos do dashboard recarregam o sistema inteiro | A abertura fica mais lenta e a tela pisca. O mesmo ocorre em MetricCard.tsx:190. | `src/components/dashboard/DashboardHeader.tsx:49` |
| baixa | Contatos da contabilidade não podem ser editados nem excluídos | Um e-mail digitado errado fica na lista. A tela não oferece correção nem exclusão. | `src/pages/CanalContabilidadePage.tsx:503` |
| baixa | Agendamento de exame exige latitude e longitude | O RH precisa descobrir coordenadas para prosseguir. Pode desistir ou digitar qualquer número. | `src/pages/AdminAgendamentoExamesPage.tsx:353` |
| baixa | Dois sistemas de aviso montados ao mesmo tempo | Avisos podem surgir em lugares e estilos diferentes. O aviso em dobro não foi reproduzido. | `src/providers/ToastProvider.tsx:5` |
| baixa | Documento de escala descreve recurso que não existe | O html não define esse tamanho (src/index.css:661). O conversor de px para rem citado na linha 13 não está ligado em postcss.config.js. O comando verificar:escala também não existe. Quem segue o documento erra os tamanhos e gera retrabalho. | `docs/ESCALA-GLOBAL-DESIGN-SYSTEM.md:12` |

---

## 8. Não verificado

- Telas internas na versão publicada: exigem login e não há credencial de teste no ambiente. Foram vistas localmente, com o mesmo código e dados fictícios.
- Build, testes e servidor: não executados nesta consolidação, por regra do guia. Medidas depois das mudanças são estimativas.
- Produção com login: só as rotas públicas foram vistas. O resto exige acesso.
- Perfis de colaborador, gestor e RH: não houve login. Os bloqueios de acesso foram concluídos pelo código.
- Valores reais do banco: não consultados. Inclui permissões, tipos de benefício, status, categorias, formato de CPF e data-base de sindicatos.
- Versão ativa das funções do banco: não consultada. A regra de documentos da contratação foi lida só na migration 20261002103000.
- Permissão do botão de distribuir holerites em massa: não conferida.
- /admin/manutencao, /admin/sst/aso, /contratos-gerados e /configuracoes/contratos-templates: abriram em erro por causa do dado fictício.
- Telas com dados reais: não vistas em Holerites, Indicadores, Afastamentos, Divergências de Ponto, Extintores, Regimento, Medidas Disciplinares, Telemetria, Idempotência, Backup e Usuários. Faltou dado de demonstração.
- Contabilidade: lançamentos, plano de contas e conversa não foram vistos com dados.
- Dashboard SST: só o esqueleto de carregamento foi visto.
- Kanban de Admissões, Assistente IA em conversa e Radar de Risco: não vistos com dados.
- Vazio real de Treinamentos, Pesquisas, Premiações e Desempenho: não visto. A demonstração mantém dados.
- Contratação em 4 etapas, assinatura de contrato, ciência e verificação válida: não capturadas. Exigem link válido.
- Quiosque (PIN e confirmação) e Calculadora de Rescisão com resultado: não capturados. Exigem interação com dados.
- 9 das 18 abas de Configurações, etapas da Importação, estados do Login, retorno de autenticação e redefinição de senha: avaliados só pelo código.
- Turnos (Mês, Lista e janelas) e as 4 abas de Cargos e Salários: não capturados por completo.
- Janelas, abas internas e painéis não capturados: avaliados só pelo código. Foco e Esc foram medidos em 89 janelas abertas no navegador.
- Estados de erro e carregamento: concluídos pelo código, sem provocar a falha.
- Tema claro, celular de 375 px e larguras de 768 a 1023 px: cobertura parcial de imagens.
- Leitor de tela real, zoom de 200%, ordem completa de Tab e iPhone real: sem aparelho ou teste disponível.
- Contraste sobre gradiente e anel de foco: calculado pelos tokens, não medido na imagem.
- Contagens por busca de texto: são aproximadas. O medidor para em 10 itens por rota.
- Clique duplo e aviso em dobro: não reproduzidos.
- Datas com um dia a menos em Adiantamentos, Extintores, Assinar Contrato, Vales e alerta de férias: o padrão existe no código. A tabela de cada tela não foi conferida uma a uma.
- Aba ativa em branco na ficha do colaborador em 375 px: causa não investigada.
- Campo Tipo em branco, horário AM/PM e botão 'Choose File': podem vir do dado fictício ou do navegador.
- Textos protegidos de /avaliacao e testes que buscam textos: não conferidos. Mudança de texto pode quebrá-los.
- Base legal de Portaria 671, REP-P, NR-7 e criptografia: não validada com o jurídico.

---

## 9. Todos os achados, um a um

São 788 achados: 322 viraram etapa do plano, 393 estão no backlog (391 itens no plano, porque dois deles juntam mais de um achado), 62 repetem outro achado ou já são cobertos por uma etapa, 5 viraram proposta e 6 caíram na segunda conferência.
"Só pelo código" marca o que não foi visto em tela.

- **Etapa E###:** a versão final da correção, já revista, é a do [PLANO-150.md](./PLANO-150.md).
- **Backlog:** a correção é uma sugestão. Quando houver "Ressalva da conferência", ela corrige o que está acima dela e vale mais.

| Grupo | Achados | No plano | Backlog | Repetidos ou cobertos | Propostas | Refutados |
| --- | --- | --- | --- | --- | --- | --- |
| Fontes e texto | 54 | 30 | 22 | 2 | 0 | 0 |
| Cor e contraste | 58 | 20 | 27 | 9 | 0 | 2 |
| Espaço, forma e layout | 39 | 19 | 16 | 4 | 0 | 0 |
| Componentes e ícones | 64 | 12 | 49 | 3 | 0 | 0 |
| Estados e retorno | 32 | 12 | 18 | 2 | 0 | 0 |
| Acessibilidade | 45 | 12 | 30 | 3 | 0 | 0 |
| Textos e formatos | 49 | 11 | 35 | 3 | 0 | 0 |
| Navegação | 34 | 12 | 12 | 6 | 2 | 2 |
| Telas de início, login e perfil | 26 | 10 | 12 | 4 | 0 | 0 |
| Telas de pessoas | 33 | 17 | 12 | 4 | 0 | 0 |
| Telas de ponto e jornada | 36 | 16 | 19 | 1 | 0 | 0 |
| Telas de ausências e estrutura | 33 | 19 | 13 | 1 | 0 | 0 |
| Telas de folha | 37 | 24 | 11 | 2 | 0 | 0 |
| Telas de benefícios | 28 | 15 | 11 | 2 | 0 | 0 |
| Telas de documentos | 31 | 11 | 19 | 0 | 0 | 1 |
| Telas de saúde e segurança | 30 | 15 | 11 | 4 | 0 | 0 |
| Telas de talentos | 35 | 11 | 23 | 1 | 0 | 0 |
| Telas de administração | 22 | 7 | 14 | 1 | 0 | 0 |
| Telas de configuração e acesso | 22 | 6 | 14 | 1 | 0 | 1 |
| Percurso do administrador | 27 | 17 | 5 | 3 | 2 | 0 |
| Percurso do RH | 25 | 15 | 8 | 1 | 1 | 0 |
| Percurso do gestor e do colaborador | 28 | 11 | 12 | 5 | 0 | 0 |

### 9.1 Fontes e texto (54)

#### tipo-1 · Corrigir os tokens da escala de texto em src/index.css

- **Correção** · impacto alto · todas
- **Problema:** A própria escala oficial tem tamanhos abaixo de 12 px (sobretítulo e selo em 10 px), controle em 13 px, seção com peso 500 e .text-data declarada duas vezes, a segunda com valor fixo que anula o token.
- **Usuário percebe:** Mesmo as telas que seguem o padrão mostram rótulos e selos miúdos.
- **Evidência:** `src/index.css:155` e 167, 164, 392. Contagem: 0.625/0.8125rem: 4; blocos .text-data: 2; usos text-h2: 9; display-xl: 1; body-sm: 0; overline: 35; control: 10
- **Destino:** Etapa E044

#### tipo-2 · Definir 14 px como tamanho de texto do body

- **Correção** · impacto médio · todas
- **Problema:** O body não define tamanho; todo texto sem classe herda 16 px do navegador, maior que o corpo oficial de 14 px.
- **Usuário percebe:** Frases de apoio aparecem maiores que o conteúdo principal ao lado.
- **Evidência:** `src/index.css:295`; `src/pages/AdminExtintoresPage.tsx:459`; `src/pages/AdminSecurityPage.tsx:170`. Contagem: 1.663 textos em 16 px; 58 parágrafos sem classe de tamanho
- **Destino:** Etapa E045

#### tipo-3 · Centralizar as famílias de fonte em variáveis com fallback do sistema

- **Padronização** · impacto baixo · todas · **só pelo código**
- **Problema:** O nome da fonte está escrito à mão em cerca de 20 linhas do CSS e o único substituto é sans-serif.
- **Usuário percebe:** Enquanto a fonte carrega (ou se falhar), o texto muda de largura e a tela dá um salto.
- **Evidência:** `src/index.css:305` e 295; `tailwind.config.js:10`. Contagem: 19 literais em src/index.css (9 Outfit, 10 Plus Jakarta) e 4 chaves na config
- **Destino:** Etapa E046

#### tipo-4 · Alinhar os pesos carregados aos pesos usados

- **Correção** · impacto baixo · todas, /configuracoes, /seguranca, /departamentos, /folha/rubricas · **só pelo código**
- **Problema:** O peso 300 é baixado em duas famílias sem nenhum uso, enquanto font-black (900) e JetBrains Mono em 700 são usados sem ter sido carregados: o navegador engrossa a letra artificialmente.
- **Usuário percebe:** Alguns números e códigos aparecem borrados ou grossos demais, e a primeira abertura baixa arquivo à toa.
- **Evidência:** `index.html:30`; `src/components/settings/SystemHealthTab.tsx:326`; `src/pages/RubricasPage.tsx:457`; `src/pages/SegurancaPage.tsx:529`. Contagem: 2 font-black; 10 linhas font-mono + font-bold; 2 linhas do index.html com 300
- **Destino:** Etapa E046

#### tipo-5 · Reescrever o documento oficial de tipografia com os papéis finais

- **Correção** · impacto médio · sistema inteiro · **só pelo código**
- **Problema:** O documento diverge do CSS (diz que o sobretítulo tem 11 px, o CSS tem 10) e ainda manda usar 17 px em janelas, selo de 10 px e controle de 13 px.
- **Usuário percebe:** Quem cria tela nova seguindo o documento repete os tamanhos errados.
- **Evidência:** `docs/DESIGN-SYSTEM-TIPOGRAFIA.md:56` e 57, 58, 111, 33. Contagem: 5 linhas no padrão do aceite + 1 linha do peso 300
- **Correção sugerida:** Atualizar a tabela: h1 24/600, h3 18/600, heading 16/600, body 14, control 14/500 (16 px no celular), caption, label, overline e badge 12, data 24/600; remover peso 300, h2, body-sm e display-xl; janelas → .text-heading; listar as vitrines que podem passar de 24 px (login, totem, 404, verificação pública, portal do candidato) e a exceção dos PDFs (pt).
- **Ressalva da conferência:** O aceite não cobre o peso 300 nem .text-body-sm; ampliar. Executar depois do tipo-1.
- **Destino:** Backlog

#### tipo-6 · Fazer o verificador de tipografia reprovar tamanho fora da escala

- **Correção** · impacto alto · sistema inteiro · **só pelo código**
- **Problema:** O script informa que a escala está em conformidade, mas só confere família e fonte monoespaçada; nenhum tamanho é checado e ele não faz parte do ci:verify.
- **Usuário percebe:** Texto miúdo corrigido hoje volta na próxima tela criada.
- **Evidência:** `scripts/verificar-tipografia.mjs:121` e 74; `package.json:45`. Contagem: 2.388 text-[&lt;12px] fora de testes em 431 arquivos; 79 fontSize &lt;12 em 20 arquivos; 0 regras de tamanho
- **Destino:** Etapa E148

#### tipo-7 · Aplicar text-h1 e text-body no cabeçalho do PageLayout

- **Padronização** · impacto alto · 86 páginas com PageLayout
- **Problema:** O título usa peso 500 em Jakarta em vez do papel oficial, e a descrição não tem tamanho, ficando em 16 px, maior que o corpo de 14 px.
- **Usuário percebe:** O título parece fraco e a descrição logo abaixo compete com ele.
- **Evidência:** `src/components/layout/PageLayout.tsx:93` e 94. Contagem: 86 páginas com PageLayout
- **Destino:** Etapa E057

#### tipo-8 · Trocar os 4 cabeçalhos copiados e o PageHeader pelo título padrão

- **Padronização** · impacto médio · /ponto, /horas-extras, /turnos, /banco-horas, /admin/epis/fichas
- **Problema:** Quatro módulos copiaram as classes do título do PageLayout e o PageHeader é uma segunda versão usada por uma única página; nenhum acompanha uma mudança central.
- **Usuário percebe:** Depois de qualquer ajuste, o título dessas telas fica diferente do resto.
- **Evidência:** `src/components/ponto/CentralAjustesCabecalho.tsx:51`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:67`; `src/components/turnos/CabecalhoTurnos.tsx:77`; `src/components/banco-horas/CabecalhoBancoHoras.tsx:160`; `src/components/layout/PageHeader.tsx:12`. Contagem: 4 cópias em h1; 13 linhas com a receita em src, contando comentários, KPI, vitrine e avaliacao
- **Destino:** Etapa E057

#### tipo-9 · Reduzir de 30 para 24 px o título das telas administrativas de SST e ponto

- **Correção** · impacto médio · /admin/ponto/divergencias, /admin/sst/cat, /admin/sst/extintores, /admin/sst/aso, /admin/sst/dashboard
- **Problema:** Cinco páginas montam o título à mão com 30 px e peso 700, 25% maior que as outras.
- **Usuário percebe:** Ao trocar de tela, o título cresce sem motivo.
- **Evidência:** `src/pages/AdminPontoDivergenciasPage.tsx:237`; `src/pages/AdminCatPage.tsx:256`; `src/pages/AdminExtintoresPage.tsx:328`; `src/pages/AdminAsoWorkflowPage.tsx:166`; `src/pages/AdminSstDashboardPage.tsx:48`. Contagem: 6
- **Destino:** Etapa E058

#### tipo-10 · Unificar o peso dos títulos de 24 px feitos à mão

- **Padronização** · impacto baixo · /admin/security, /admin/telemetria, /admin/regimento-interno, /contratos-gerados, /configuracoes/contratos-templates, /ferias/programacao
- **Problema:** Seis páginas usam o tamanho certo, mas com peso 700 ou 600 escrito à mão, enquanto o PageLayout usa 500.
- **Usuário percebe:** Alguns títulos aparecem bem mais pretos que os outros.
- **Evidência:** `src/pages/AdminSecurityPage.tsx:133`; `src/pages/AdminTelemetriaPage.tsx:235`; `src/pages/AdminRegimentoInternoPage.tsx:308`; `src/pages/ContratosGeradosPage.tsx:255`; `src/pages/ContratoTemplatesPage.tsx:73`; `src/pages/FeriasProgramacaoPage.tsx:57`. Contagem: 8 no grep do aceite (6 do achado + PontoKioskPage:297 + LoginPage:232)
- **Destino:** Etapa E058

#### tipo-11 · Exibir o título nas 3 páginas que só definem o nome da aba

- **Correção** · impacto alto · /admin/idempotencia, /admin/operacao, /folha/compliance
- **Problema:** As páginas usam PageTitle, que só muda o nome da aba do navegador, como se desenhasse o título; a tela abre sem nome.
- **Usuário percebe:** A pessoa entra e não vê em que tela está; em Compliance da Folha o texto encosta no topo.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:53`; `src/pages/AdminOperacaoPage.tsx:189`; `src/pages/FolhaCompliancePage.tsx:152` e 153. Contagem: 3 páginas
- **Destino:** Etapa E059

#### tipo-12 · Reduzir o título do Dashboard de 36 para 24 px

- **Correção** · impacto médio · /dashboard
- **Problema:** O título do Dashboard é o maior das telas de trabalho: 36 px sobre corpo de 12 px, razão 3,0. Há ainda uma saudação e um valor de 30 px na mesma área.
- **Usuário percebe:** A primeira tela do dia parece de outro sistema e empurra os indicadores para baixo.
- **Evidência:** `src/components/dashboard/DashboardHeader.tsx:19`; `src/pages/DashboardPage.tsx:363`; `src/components/dashboard/AnalyticsSection.tsx:628`. Contagem: 3
- **Destino:** Etapa E084

#### tipo-13 · Deixar um único h1 por tela

- **Correção** · impacto médio · todas as rotas internas, /onboarding · **só pelo código**
- **Problema:** O nome da empresa no menu lateral é marcado como h1, então toda tela interna tem dois títulos principais; o Onboarding tem um terceiro no painel de kits.
- **Usuário percebe:** Quem usa leitor de tela ouve o nome da empresa como título de todas as páginas.
- **Evidência:** `src/components/layout/AppSidebar.tsx:700`; `src/pages/OnboardingPage.tsx:705`. Contagem: 105 de 123 rotas
- **Correção sugerida:** AppSidebar:700 &lt;h1> → &lt;p> com as mesmas classes; OnboardingPage:705 &lt;h1> → &lt;h2 className="text-h3">.
- **Ressalva da conferência:** A parte do menu já está em aces-4 e nave-32. Só a troca em OnboardingPage:705 é exclusiva deste: levá-la ao aces-4 e fundir.
- **Destino:** Backlog

#### tipo-14 · Padronizar em text-display os textos grandes das telas públicas

- **Padronização** · impacto baixo · /login, 404, /verificar-contrato, /verificar-ciencia, /contratacao
- **Problema:** As telas de vitrine usam 30, 36 e 60 px com receitas diferentes; só elas podem passar de 24 px, mas devem usar o papel único de 30 px.
- **Usuário percebe:** Cada página pública tem um título de tamanho diferente.
- **Evidência:** `src/pages/LoginPage.tsx:245`; `src/pages/NotFoundPage.tsx:13`; `src/pages/VerificarContratoPage.tsx:81`; `src/pages/VerificarCienciaPage.tsx:98`; `src/components/contratacao/TokenInput.tsx:48`; `src/pages/ContratacaoPage.tsx:697`. Contagem: 6
- **Correção sugerida:** text-3xl/text-4xl/text-6xl + pesos → text-display. O totem (/ponto/kiosk) fica como exceção listada no documento, por ser lido à distância.
- **Ressalva da conferência:** NotFoundPage conflita com nave-26 (404 vira text-caption e a mensagem vira h1): tirar daqui, restam 5. TokenInput:48 é CardTitle: a base text-base vence .text-display (está em @layer base), então depende do E042 ou de trocar CardTitle por h1 (aces-5).
- **Destino:** Backlog

#### tipo-15 · Trazer para text-data os números de 30 e 48 px das telas de SST

- **Correção** · impacto médio · /admin/sst/dashboard, /admin/sst/agendamentos, /admin/sst/clinicas, /admin/sst/aso, /admin/epis/fichas, /admin/regimento-interno
- **Problema:** Os indicadores usam 30 px e um deles 48 px, maiores que o título da página.
- **Usuário percebe:** O número grita mais que o nome da tela e ocupa espaço da tabela.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:60` e 127; `src/pages/AdminAgendamentoExamesPage.tsx:255`; `src/pages/AdminClinicasPartnersPage.tsx:211`; `src/pages/AdminAsoWorkflowPage.tsx:179`; `src/pages/AdminEpisFichasPage.tsx:260`; `src/pages/AdminRegimentoInternoPage.tsx:365`. Contagem: 18 números (21 linhas no grep, com 3 h1 do tipo-9)
- **Destino:** Etapa E060

#### tipo-16 · Trazer para text-data os números de 30 px de administração e contratos

- **Correção** · impacto médio · /admin/operacao, /admin/security, /seguranca, /contratos-gerados, /configuracoes
- **Problema:** Os cartões de indicador usam 30 px em cinco lugares, com três receitas de peso e fonte.
- **Usuário percebe:** Os mesmos cartões têm número maior aqui do que no resto do sistema.
- **Evidência:** `src/pages/AdminOperacaoPage.tsx:204`; `src/pages/AdminSecurityPage.tsx:141`; `src/pages/SegurancaPage.tsx:178`; `src/pages/ContratosGeradosPage.tsx:276`; `src/components/settings/SystemHealthTab.tsx:326`. Contagem: 12
- **Destino:** Etapa E060

#### tipo-17 · Trazer para text-data os números de 30 px do eSocial e do simulador da folha

- **Correção** · impacto médio · /esocial, /folha
- **Problema:** Indicadores do eSocial, a nota de conformidade, a auditoria e o resultado do simulador usam 30 px.
- **Usuário percebe:** O número fica maior que o título da tela.
- **Evidência:** `src/pages/ESocialPage.tsx:308`; `src/components/esocial/ESocialComplianceScore.tsx:65`; `src/components/esocial/ESocialAuditDialog.tsx:107`; `src/components/folha/SimuladorWhatIf.tsx:246`. Contagem: 4 no código; 5 na tela /esocial
- **Destino:** Etapa E060

#### tipo-18 · Reduzir o relógio e a sequência de pontualidade da tela Ponto

- **Correção** · impacto médio · /ponto
- **Problema:** Dois textos de 48 px e um de 30 px convivem com rótulos de 8 a 10 px na mesma tela: seis vezes de diferença.
- **Usuário percebe:** O zero da sequência chama mais atenção que o botão de bater o ponto.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:322`; `src/components/ponto/PontoStreakCard.tsx:98`; `src/components/ponto/PontoGeoAnalytics.tsx:190`. Contagem: 3
- **Destino:** Retirado da lista: coberto por E091 (relógio e sequência em text-data) e E060 (PontoGeoAnalytics:190, número de 30 px)

#### tipo-19 · Unificar em 24 px os números de indicador com tamanho solto

- **Padronização** · impacto médio · /horas-extras, /banco-horas, /dashboard, /treinamentos, /turnos, /folha, /dashboard-executivo, /ponto, /recrutamento, /provisoes, /relatorios
- **Problema:** O mesmo tipo de cartão mostra o número em 18, 19, 20, 21, 22, 23, 25 ou 26 px conforme o módulo.
- **Usuário percebe:** Os indicadores mudam de tamanho a cada tela, sem significado.
- **Evidência:** `src/components/horas-extras/HorasExtrasKpis.tsx:90`; `src/components/banco-horas/BancoHorasKpis.tsx:329`; `src/components/treinamentos/TreinamentosKpis.tsx:83`; `src/components/dashboard/MetricCard.tsx:232`; `src/components/ponto/CentralAuditoriaKpis.tsx:108`; `src/components/turnos/TurnosKpiCards.tsx:124`; `src/components/folha/FolhaKPIs.tsx:48`; `src/pages/DashboardExecutivoPage.tsx:329`. Contagem: 14 linhas no grep do aceite: 2 são comentário e 2 não estão na mudança
- **Destino:** Etapa E061

#### tipo-20 · Ajustar os números de destaque do Desempenho dentro da área congelada

- **Ajuste** · impacto baixo · /avaliacao, /avaliacao/ninebox-preview · **só pelo código**
- **Problema:** O painel do ciclo usa 36 px e a matriz Nine-Box 26 e 28 px, fora do papel de número de destaque.
- **Usuário percebe:** O percentual do ciclo é maior que o título da página.
- **Evidência:** `src/components/avaliacao/CicloAtivoPanel.tsx:376`; `src/components/avaliacao/NineBoxKpis.tsx:64`; `src/components/avaliacao/NineBoxQuadrante.tsx:70`. Contagem: 3
- **Correção sugerida:** As 3 linhas → text-data, mantendo cor e posição. Nenhuma delas é âncora da baseline.
- **Ressalva da conferência:** NineBoxKpis:64 e NineBoxQuadrante:70 usam cn() com cor: sem o E042 o twMerge apaga text-data e o número cai para o tamanho herdado. Declarar a dependência.
- **Destino:** Backlog

#### tipo-21 · Padronizar os títulos de seção de 20 px em text-h3

- **Padronização** · impacto médio · /configuracoes, /folha, /relatorios, /ponto, /contratacao, /portal, /importacao · **só pelo código**
- **Problema:** Títulos de seção usam text-xl (20 px, peso 700), entre o tamanho de seção (18) e o de página (24).
- **Usuário percebe:** O título da seção quase empata com o título da página.
- **Evidência:** `src/components/folha/PagamentoBancarioWizard.tsx:100`; `src/components/relatorios/RelatoriosAgendadosTab.tsx:112`; `src/components/ponto/GestaoPontoAnalytics.tsx:225`; `src/components/settings/InlineTabs.tsx:423`. Contagem: 23 no grep do aceite; 22 pontos listados em 12 arquivos; 62 usos de text-xl em .tsx
- **Correção sugerida:** text-xl font-display font-bold → text-h3 em: CalculoFolhaWizard 206/376, PagamentoBancarioWizard 100/228/250, InlineTabs 423/657/758, ConfiguracoesGeraisTab 143/202, SystemHealthTab 160/337, RelatoriosAgendadosTab 112, GestaoPontoAnalytics 225, PontoGeoAnalytics 215, ContratacaoPage 260/349/491/627, PortalOverviewTab 122, ImportacaoPage 270, PendenciasDetailDialog 527.
- **Ressalva da conferência:** contagem: 30 → 22 títulos. Acrescentar PcsEquidadeTab:198 (é valor → text-data). PontoGeoAnalytics:215 também é valor em metros → text-data. SystemHealthTab:337 e ImportacaoPage:270 são &lt;p>, invisíveis ao aceite original. DesignSystemPage:54,137 é vitrine e fica fora.
- **Destino:** Backlog

#### tipo-22 · Trocar 17 px e 13 px das janelas por text-heading e text-body

- **Padronização** · impacto alto · todas as janelas, painéis laterais e confirmações · **só pelo código**
- **Problema:** Os quatro componentes-base de janela usam título de 17 px e descrição de 13 px, dois tamanhos que não existem na escala.
- **Usuário percebe:** O título da janela não combina com o dos cartões e a explicação fica miúda.
- **Evidência:** `src/components/ui/dialog.tsx:57` e 67; `src/components/ui/sheet.tsx:69`; `src/components/ui/alert-dialog.tsx:42`; `src/components/ui/animated-cascade-dialog.tsx:56`; `src/pages/AuditoriaPage.tsx:281`. Contagem: 11 linhas text-[17px]; 4 descrições em 13 px; 262 linhas com título de janela
- **Destino:** Etapa E073

#### tipo-23 · Padronizar o título de cartão em text-heading

- **Padronização** · impacto alto · todas · **só pelo código**
- **Problema:** O CardTitle nasce com 16 px e peso 500 e é sobrescrito em três de cada quatro usos, gerando 11 tamanhos, de 10 a 30 px.
- **Usuário percebe:** Cartões lado a lado têm títulos de tamanhos diferentes.
- **Evidência:** `src/components/ui/card.tsx:49`; `src/pages/ContratosGeradosPage.tsx:276`. Contagem: 344 usos; 246 sobrescritos na mesma linha (sm 110, base 81, lg 31, outros 24)
- **Destino:** Etapa E079

#### tipo-24 · Subir os itens do menu lateral de 13 para 14 px

- **Padronização** · impacto alto · todas as rotas internas
- **Problema:** Os itens do menu usam 13 px com espaçamento extra; por se repetirem em toda tela, explicam quase todos os textos fora da escala.
- **Usuário percebe:** O menu, usado o dia inteiro, é menor que o texto comum.
- **Evidência:** `src/components/layout/AppSidebar.tsx:414`. Contagem: 1 linha; 11.251 textos de 13 px em 123 rotas
- **Destino:** Etapa E062

#### tipo-25 · Eliminar os tamanhos intermediários 12,5 / 13 / 13,5 / 14,5 / 15 / 17,5 px

- **Padronização** · impacto médio · /recrutamento, /premiacoes, /admissoes, /turnos, /desligamentos, /treinamentos, /avaliacao
- **Problema:** Seis tamanhos entre 12 e 18 px diferem em meio ou um ponto; ninguém percebe a hierarquia, só a irregularidade.
- **Usuário percebe:** O texto parece desalinhado de um bloco para outro.
- **Evidência:** `src/components/recrutamento/VagaCard.tsx:211`; `src/components/treinamentos/TreinamentosTabela.tsx:59`; `src/components/premiacoes/RewardsSimulator.tsx:249`. Contagem: 204 linhas, 121 arquivos
- **Correção sugerida:** 12,5 → text-caption; 13/13,5/14,5 → text-body (texto) ou text-control (clicável, inclusive calendar.tsx e date-picker.tsx); 15 → text-heading; 17,5 → text-h3. Em src/components/avaliacao, não mexer no h3 de 13 px ancorado na baseline.
- **Ressalva da conferência:** Marcar area_protegida=true: 33 usos de 13 px estão em src/components/avaliacao. Faltou atualizar os testes que travam text-[13px]: AuditoriaTab.test.tsx:113-114 e analyticsExportarAnimacao.test.tsx:56. date-picker.tsx:60 também está no comp-48.
- **Destino:** Backlog

#### tipo-26 · Trocar os rótulos em maiúsculas montados à mão por text-overline

- **Padronização** · impacto médio · /admissoes, /ponto, /afastamentos, /premiacoes, /horas-extras
- **Problema:** Cada tela monta seu rótulo em maiúsculas com tamanho, peso e espaçamento próprios; o papel text-overline existe e quase não é usado.
- **Usuário percebe:** Cabeçalhos de tabela e etiquetas parecem de sistemas diferentes.
- **Evidência:** `src/components/treinamentos/InscricoesPainel.tsx:439`; `src/components/banco-horas/ExtratoBancoHoras.tsx:199`; `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:695`. Contagem: 437 linhas em 192 arquivos (64 em avaliacao); text-overline: 35 usos
- **Correção sugerida:** text-\* + font-… + uppercase + tracking-… → text-overline (12 px, maiúsculas e espaçamento embutidos), mantendo só a cor. Executar junto do achado de texto miúdo de cada módulo.
- **Ressalva da conferência:** contagem: 425/186 → 437/192, e 32 → 35 usos. Marcar area_protegida=true. Só 2 das linhas de avaliacao são âncora (CartaoFeedbackCanonico, Desempenho e Potencial). Depende do tipo-1 (overline em 12 px) e do E042.
- **Destino:** Backlog

#### tipo-27 · Remover alturas de linha e espaçamentos de letra com valor solto

- **Padronização** · impacto baixo · /recrutamento, /treinamentos, /banco-horas, /ponto · **só pelo código**
- **Problema:** Há 12 alturas de linha e 11 espaçamentos de letra escritos à mão, além dos nomes padrão.
- **Usuário percebe:** Linhas mais apertadas em alguns cartões do que em outros.
- **Evidência:** `src/components/recrutamento/VagaCard.tsx:211`; `src/components/treinamentos/InscricoesPainel.tsx:439`. Contagem: 34 leading-[; 48 tracking-[; 34 arquivos
- **Correção sugerida:** Apagar leading-\* e tracking-\* quando o papel (text-body, text-caption, text-overline, text-data) já define os dois; manter tracking-[1em] do código do totem.
- **Ressalva da conferência:** contagem: 10 alturas de linha e 12 espaçamentos distintos. Manter também MFASetup.tsx:350 (tracking-[0.5em] do código de verificação), proposital como o do totem.
- **Destino:** Backlog

#### tipo-28 · Usar 16 px nos campos de formulário no celular

- **Correção** · impacto alto · todas as telas com campo · **só pelo código**
- **Problema:** Nenhum campo tem 16 px no celular; abaixo disso o iPhone dá zoom automático ao tocar.
- **Usuário percebe:** A tela pula e amplia sozinha cada vez que a pessoa toca em um campo.
- **Evidência:** `src/components/ui/input.tsx:8`; `src/components/ui/textarea.tsx:8`; `src/components/ui/select.tsx:27`. Contagem: 0 de 174 com 16 px
- **Destino:** Etapa E138

#### tipo-29 · Trocar fonte de código por text-numeric em horários e números

- **Correção** · impacto médio · /ponto, /admin/sst/agendamentos, /admin/manutencao, /configuracoes
- **Problema:** Horários, distâncias e durações usam JetBrains Mono, reservada a código pelo próprio documento.
- **Usuário percebe:** Horários da batida aparecem com letra de programador, diferente das demais colunas.
- **Evidência:** `src/components/ponto/GestaoRegistrosPonto.tsx:460`; `src/pages/AdminAgendamentoExamesPage.tsx:476`; `src/pages/AdminManutencaoObservabilidadePage.tsx:225`. Contagem: 14 células (5+2+3+1+1+1+1), com AdminManutencaoObservabilidadePage:226
- **Correção sugerida:** font-mono → text-numeric (Jakarta com algarismos alinhados).
- **Ressalva da conferência:** Acrescentar AdminManutencao:226 e TelemetryTable:103/106/109 (números iguais). Tem prioridade sobre o tipo-4 em GestaoRegistrosPonto:456, SystemHealthTab:296 e TelemetryTable:98. O aceite cobria só 1 dos 7 arquivos.
- **Destino:** Backlog

#### tipo-30 · Padronizar eixos e legendas dos gráficos em 12 px com uma constante única

- **Correção** · impacto alto · /dashboard-executivo, /folha/calcular, /indicadores-pessoal, /relatorios, /ponto, /banco-horas, /afastamentos, /beneficios, /seguranca
- **Problema:** Os eixos usam de 9 a 11 px, definidos gráfico a gráfico, enquanto 13 legendas sem tamanho herdam 16 px.
- **Usuário percebe:** Não dá para ler o mês no eixo, mas a legenda é enorme.
- **Evidência:** `src/components/ponto/PontoHorasSemanaCard.tsx:267`; `src/components/banco-horas/EvolucaoSaldoCard.tsx:168`; `src/components/folha/FolhaDashboard.tsx:81`; `src/pages/DashboardExecutivoPage.tsx:394` e 403. Contagem: 79 em 20 arquivos; 13 legendas
- **Destino:** Etapa E063

#### tipo-31 · Ajustar os textos do desenho de fluxos para 12 px e fonte oficial

- **Correção** · impacto baixo · /workflows · **só pelo código**
- **Problema:** O desenho do fluxo usa 10 px e a fonte do sistema operacional, não a do produto.
- **Usuário percebe:** Os nomes das etapas ficam pequenos e com outra letra.
- **Evidência:** `src/components/workflows/WorkflowDesigner.tsx:493` e 495. Contagem: 5 e 3
- **Correção sugerida:** fontSize 10 → 12 (linhas 493, 514, 581, 606, 680); remover fontFamily (495, 608, 752) para herdar a do sistema.
- **Ressalva da conferência:** Opcional: tirar WorkflowDesigner de EXCECOES_FONT_FAMILY em scripts/verificar-tipografia.mjs e do documento, pois a exceção deixa de existir.
- **Destino:** Backlog

#### tipo-32 · Subir para 12 px os tamanhos soltos de CSS no mapa e na tabela de cenários

- **Correção** · impacto baixo · /ponto, /premiacoes · **só pelo código**
- **Problema:** Seis regras de CSS fixam de 9 a 11 px fora da escala, invisíveis para quem procura só nas telas.
- **Usuário percebe:** Créditos do mapa e a comparação de cenários ficam ilegíveis.
- **Evidência:** `src/index.css:988` e 974, 1152, 1168. Contagem: 6
- **Correção sugerida:** font-size: 9–11px → var(--text-caption); se a tabela .scenario-comparison__table não couber, deixar rolar na horizontal dentro do cartão.
- **Ressalva da conferência:** As linhas 988 e 992 estão em @container (max-width: 20rem) com table-layout: fixed: a rolagem exige largura mínima na tabela.
- **Destino:** Backlog

#### tipo-33 · Corrigir o selo Online do menu do usuário, cujo tamanho não funciona

- **Correção** · impacto baixo · todas as rotas internas · **só pelo código**
- **Problema:** A classe foi digitada errada (text-text-[10px]), não gera estilo e o selo herda 16 px.
- **Usuário percebe:** No menu do usuário, a palavra ONLINE aparece maior que o nome da pessoa.
- **Evidência:** `src/components/ui/user-profile-menu.tsx:88`. Contagem: 1
- **Destino:** Mesmo defeito de espa-9

#### tipo-34 · Eliminar texto abaixo de 12 px no módulo Ponto

- **Correção** · impacto alto · /ponto, /ponto/kiosk
- **Problema:** É o módulo com mais texto miúdo: 36% dos textos da tela /ponto têm menos de 12 px, alguns com 8.
- **Usuário percebe:** Situação da equipe, pendências e últimas batidas exigem aproximar o rosto da tela.
- **Evidência:** `src/components/ponto/PontoBancoHorasCard.tsx:201`; `src/components/ponto/GestaoRegistrosPonto.tsx:224`. Contagem: 293 em 39 arquivos
- **Destino:** Etapa E065

#### tipo-35 · Eliminar texto abaixo de 12 px na Avaliação fora das âncoras protegidas

- **Correção** · impacto médio · /avaliacao, /avaliacao/ninebox-preview
- **Problema:** 21% dos textos da tela têm menos de 12 px, com selos de 8 e 9 px nos cartões de feedback.
- **Usuário percebe:** Datas, competências e status dos feedbacks são difíceis de ler.
- **Evidência:** `src/components/avaliacao/CartaoFeedbackCanonico.tsx:141`; `src/components/avaliacao/HistoricoFeedbackDialog.tsx:168`; `src/components/avaliacao/FeedbackDetalheDialog.tsx:166`. Contagem: 241 em 46 arquivos; 47 de 227 textos (21%)
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge/text-overline somente nas linhas que não constam em desempenho-layout.baseline.json, sem mudar posição nem altura dos cartões.
- **Ressalva da conferência:** Depende do tipo-1 e do E042. Não mexer também nas âncoras de 12 e 13 px (baseline 224 e 458).
- **Destino:** Backlog

#### tipo-36 · Eliminar texto abaixo de 12 px no Recrutamento

- **Correção** · impacto alto · /recrutamento
- **Problema:** Oito tamanhos entre 8 e 11,5 px no funil, na lista de candidatos e na criação de vaga.
- **Usuário percebe:** O funil e os dados do candidato aparecem em letra de rodapé.
- **Evidência:** `src/components/recrutamento/AnalyticsFunil.tsx:144`; `src/components/recrutamento/NovaVagaDialog.tsx:494`. Contagem: 206 em 25 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge/text-overline.
- **Ressalva da conferência:** Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-37 · Eliminar texto abaixo de 12 px nas Premiações

- **Correção** · impacto alto · /premiacoes
- **Problema:** Quase metade dos textos da tela (49%) está abaixo de 12 px, concentrada na auditoria e no simulador.
- **Usuário percebe:** Valores e regras da campanha ficam pequenos demais para conferir.
- **Evidência:** `src/components/premiacoes/AuditoriaTab.tsx:233`; `src/components/premiacoes/RewardsSimulator.tsx:1277`. Contagem: 205 em 16 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge/text-overline.
- **Ressalva da conferência:** Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-38 · Eliminar texto abaixo de 12 px nos Treinamentos

- **Correção** · impacto alto · /treinamentos
- **Problema:** Tem o menor texto do sistema (6 px, na capa do curso) e nove tamanhos abaixo de 12 px.
- **Usuário percebe:** A capa e os dados de turma e certificado não são legíveis.
- **Evidência:** `src/components/treinamentos/TrainingCover.tsx:189`; `src/components/treinamentos/InscricoesPainel.tsx:439`. Contagem: 154 em 31 arquivos (157 com testes)
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge/text-overline; na capa pequena, esconder o texto decorativo em vez de reduzi-lo. Atualizar CertificadoCard.test e CabecalhoColunaTurma.test.
- **Ressalva da conferência:** Depende do tipo-1 e do E042. O aceite inclui os 2 testes da própria pasta, que a mudança já manda atualizar.
- **Destino:** Backlog

#### tipo-39 · Eliminar texto abaixo de 12 px nas Admissões, Onboarding e Contratação

- **Correção** · impacto alto · /admissoes, /onboarding, /contratacao
- **Problema:** Cartões de onboarding e auditoria de admissões usam de 8 a 11,5 px.
- **Usuário percebe:** Etapas e datas de início do novo colaborador ficam miúdas nos cartões.
- **Evidência:** `src/components/admissoes/OnboardingCard.tsx:328`; `src/components/admissoes/DetalhesAdmissaoDialog.tsx:1128`. Contagem: 125 em 16 arquivos
- **Destino:** Etapa E066

#### tipo-40 · Eliminar texto abaixo de 12 px no eSocial

- **Correção** · impacto alto · /esocial
- **Problema:** 28% dos textos da tela estão abaixo de 12 px, quase todos em selos de 9 e 10 px.
- **Usuário percebe:** O código e a situação do evento, que são o essencial, estão na menor letra.
- **Evidência:** `src/components/esocial/tabs.tsx:533`; `src/components/esocial/NaoPeriodicos.tsx:48`. Contagem: 118 em 17 arquivos
- **Destino:** Etapa E067

#### tipo-41 · Eliminar texto abaixo de 12 px nos Turnos e Escalas

- **Correção** · impacto alto · /turnos
- **Problema:** É a tela com maior proporção de texto miúdo: 56% (182 de 325), com 8 px dentro das células do calendário.
- **Usuário percebe:** Para ver quem trabalha em cada dia é preciso dar zoom.
- **Evidência:** `src/components/turnos/CalendarioSemanal.tsx:270`; `src/components/turnos/BarraFiltrosEscalas.tsx:146`. Contagem: 106 em 15 arquivos (108 com testes)
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge; na célula do calendário mostrar horário em 12 px e deixar o nome completo na dica ao passar o mouse, com largura mínima de coluna e rolagem dentro do cartão. Atualizar CalendarioSemanal.test.tsx:181-182.
- **Ressalva da conferência:** Depende do tipo-1 e do E042. Conciliar largura mínima de coluna com '7 dias visíveis a 1366 px': rolagem só abaixo de 1366.
- **Destino:** Backlog

#### tipo-42 · Eliminar texto abaixo de 12 px nos Desligamentos e na Rescisão

- **Correção** · impacto alto · /desligamentos, /calculadora-rescisao
- **Problema:** 26% dos textos da tela estão abaixo de 12 px, incluindo indicadores e a trilha de auditoria.
- **Usuário percebe:** Prazos e valores da rescisão aparecem em letra menor que o texto comum.
- **Evidência:** `src/components/desligamentos/DesligamentoDetailSheet.tsx:1035`; `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:695`. Contagem: 109 em 11 arquivos
- **Destino:** Etapa E068

#### tipo-43 · Eliminar texto abaixo de 12 px no Banco de Horas e nas Horas Extras

- **Correção** · impacto alto · /banco-horas, /horas-extras
- **Problema:** Metade dos textos dessas telas é miúda: 51% em horas extras e 49% em banco de horas.
- **Usuário percebe:** Saldos e solicitações, base de pagamento, são os textos mais difíceis de ler.
- **Evidência:** `src/components/banco-horas/ExtratoBancoHoras.tsx:199`; `src/components/banco-horas/AlertaSaldoNegativoCard.tsx:141`. Contagem: 105 em 17 arquivos (108 com testes)
- **Destino:** Etapa E069

#### tipo-44 · Eliminar texto abaixo de 12 px na ficha do Colaborador

- **Correção** · impacto alto · /colaboradores, /colaboradores/:id · **só pelo código**
- **Problema:** Os cartões da ficha usam 10 e 11 px para salário, documentos e hierarquia.
- **Usuário percebe:** A ficha, consultada o tempo todo, tem os dados menores que os rótulos do menu.
- **Evidência:** `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx:357`; `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:144`. Contagem: 104 em 26 arquivos
- **Destino:** Etapa E070

#### tipo-45 · Eliminar texto abaixo de 12 px em Configurações e Administração

- **Correção** · impacto médio · /configuracoes, /auditoria, /workflows, /importacao, /integracoes, /admin/papeis, /lgpd, /seguranca, /admin/manutencao · **só pelo código**
- **Problema:** Selos, datas e códigos das telas administrativas usam 9 a 11 px.
- **Usuário percebe:** Registros de auditoria e passos de importação ficam difíceis de conferir.
- **Evidência:** `src/components/settings/InlineTabs.tsx:614`; `src/pages/ImportacaoPage.tsx:128`. Contagem: 102 em 29 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge/text-overline.
- **Ressalva da conferência:** 'As páginas dessas rotas' é vago: listar os 11 arquivos no aceite. Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-46 · Eliminar texto abaixo de 12 px nos painéis e relatórios

- **Correção** · impacto alto · /dashboard, /dashboard-executivo, /indicadores-pessoal, /relatorios
- **Problema:** 32% dos textos do Dashboard estão abaixo de 12 px; as barras têm rótulo de 9 px.
- **Usuário percebe:** A primeira tela do sistema exige esforço para ler.
- **Evidência:** `src/components/dashboard/BarChartWidget.tsx:54`; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:427`; `src/pages/IndicadoresPessoalPage.tsx:235`. Contagem: 82 em 19 arquivos
- **Destino:** Etapa E071

#### tipo-47 · Eliminar texto abaixo de 12 px em Férias e Afastamentos

- **Correção** · impacto médio · /ferias, /afastamentos
- **Problema:** O painel lateral de férias usa selos de 8 px e a linha do tempo de afastamentos, 9 e 10 px.
- **Usuário percebe:** As justificativas e datas de afastamento quase não se leem.
- **Evidência:** `src/components/ferias/FeriasInsights.tsx:138`; `src/components/afastamentos/AfastamentoTimeline.tsx:135`. Contagem: 80 em 17 arquivos
- **Destino:** Etapa E009

#### tipo-48 · Eliminar texto abaixo de 12 px na Folha

- **Correção** · impacto alto · /folha, /folha/calcular, /folha/rubricas, /provisoes, /holerites, /folha/compliance
- **Problema:** 45% dos textos de /folha/calcular e 24% de /provisoes estão abaixo de 12 px, incluindo valores de INSS e FGTS.
- **Usuário percebe:** Valores de encargos aparecem menores que o nome do colaborador.
- **Evidência:** `src/components/folha/RubricasDialog.tsx:374`; `src/pages/ProvisoesPage.tsx:402`. Contagem: 70 em 23 arquivos
- **Destino:** Etapa E072

#### tipo-49 · Eliminar texto abaixo de 12 px em SST, EPIs e Exames

- **Correção** · impacto médio · /sst, /epis, /exames · **só pelo código**
- **Problema:** Validade, CA e situação de exame aparecem em selos de 9 e 10 px.
- **Usuário percebe:** O dado que indica vencimento é o menos visível.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:110`; `src/components/epis/EpiCatalogoTable.tsx:69`. Contagem: 57 em 11 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-badge nos selos, text-caption e text-label no restante.
- **Ressalva da conferência:** SSTKPIs.tsx:110 também é alterada por esta-3 e cor-37: coordenar. Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-50 · Eliminar texto abaixo de 12 px nos componentes-base e no menu

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** O selo pequeno, a busca rápida, o menu do usuário e as ações do celular já nascem com 9 a 11 px e espalham o problema.
- **Usuário percebe:** Selos e atalhos ficam miúdos em qualquer tela.
- **Evidência:** `src/components/ui/badge.tsx:27`; `src/components/layout/MobileQuickActions.tsx:192`. Contagem: 53 em 22 arquivos
- **Destino:** Etapa E064

#### tipo-51 · Eliminar texto abaixo de 12 px no Portal, Benefícios, Descontos, Documentos e Contratos

- **Correção** · impacto médio · /portal, /beneficios, /descontos, /documentos, /contratos-gerados, /assinar-contrato/:token, /verificar-contrato
- **Problema:** Selos de tipo e CPF em /documentos têm 10 px (26% dos textos da tela); o portal, usado pelo colaborador, tem selo de 9 px.
- **Usuário percebe:** Quem abre o portal pelo celular não lê a situação do documento.
- **Evidência:** `src/components/portal/PortalDocumentosTab.tsx:343`; `src/components/beneficios/BeneficioHistorico.tsx:57`. Contagem: 52 em 19 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-badge nos selos, text-caption e text-label no restante.
- **Ressalva da conferência:** Listar as 6 páginas no aceite. '/documentos sem texto &lt;12 px' depende também do tipo-50. Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-52 · Eliminar texto abaixo de 12 px nos cadastros de empresa, cargos e organograma

- **Correção** · impacto médio · /cargos, /departamentos, /organograma, /empresas, /locais-trabalho
- **Problema:** Descrição do cargo, nível e cargo no organograma usam 9 a 11 px (28% dos textos em /cargos e /organograma).
- **Usuário percebe:** A linha de apoio da tabela fica ilegível.
- **Evidência:** `src/pages/DepartamentosPage.tsx:108`; `src/pages/CargosPage.tsx:182`. Contagem: 50 em 16 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-caption/text-label/text-badge/text-overline.
- **Ressalva da conferência:** Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-53 · Eliminar texto abaixo de 12 px em Pesquisas de Clima e Comunicação

- **Correção** · impacto médio · /pesquisas-clima, /comunicacao-interna
- **Problema:** Selos, respostas e data de atualização dos cartões usam 9 a 11 px (28% da tela).
- **Usuário percebe:** Quantas pessoas responderam, o dado principal, está na menor letra.
- **Evidência:** `src/pages/PesquisasClimaPage.tsx:496`; `src/components/pesquisas/CardPesquisa.tsx:101`. Contagem: 45 em 6 arquivos
- **Correção sugerida:** text-[&lt;12px] → text-badge/text-caption/text-label. Atualizar IndicadorPesquisa.test.
- **Ressalva da conferência:** Depende do tipo-1 e do E042.
- **Destino:** Backlog

#### tipo-54 · Eliminar texto abaixo de 12 px nas Medidas Disciplinares

- **Correção** · impacto médio · /medidas-disciplinares, /medidas-disciplinares/analytics, /ciencia-medida/:token · **só pelo código**
- **Problema:** Tipo, gravidade e situação da medida aparecem em selos de 9 e 10 px.
- **Usuário percebe:** A gravidade da ocorrência passa despercebida na lista.
- **Evidência:** `src/components/medidas-disciplinares/MedidasTable.tsx:130`; `src/pages/MedidasAnalyticsPage.tsx:463`. Contagem: 31 em 10 arquivos
- **Correção sugerida:** Remover text-[9px]/text-[10px] dos selos e usar size="sm" do Badge (text-badge); demais → text-caption.
- **Ressalva da conferência:** Depende do tipo-50: hoje size="sm" ainda vale text-[10px] (badge.tsx:27), então o grep zeraria sem o texto crescer. Medir na tela.
- **Destino:** Backlog

### 9.2 Cor e contraste (58)

#### cor-1 · Escurecer/clarear --input para a borda de campo chegar a 3:1

- **Correção** · impacto alto · todas com formulário
- **Problema:** --input dá 1,25:1 no claro e 1,22:1 no escuro contra o fundo; o mínimo para contorno de controle é 3:1. Input, Textarea e Select usam border-input.
- **Usuário percebe:** Não dá para ver onde o campo começa e termina.
- **Evidência:** `src/index.css:124` e 263. Contagem: 2 linhas de token; aceite hoje 0. Usos 672/321/90 não conferidos
- **Destino:** Etapa E050

#### cor-2 · Remover border-border/NN dos campos para a borda do token valer

- **Padronização** · impacto médio · /documentos, /financeiro-bancario, demais telas com filtro
- **Problema:** Telas sobrescrevem a borda do campo com border-border/40 e similares; mesmo com --input corrigido, esses campos continuam sem contorno.
- **Usuário percebe:** Filtros da mesma barra com contornos diferentes, alguns sem contorno.
- **Evidência:** `src/pages/DocumentosPage.tsx:306` e 300. Contagem: 96: SelectTrigger 53 em 27 arquivos, Input/Textarea 43 em 31
- **Destino:** Etapa E083

#### cor-3 · Trocar --ring do tema claro por um limão escuro visível

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** No claro o anel de foco é limão puro sobre branco: 1,13:1 no fundo e 1,25:1 no cartão.
- **Usuário percebe:** Quem navega por teclado no tema claro não vê onde está o foco.
- **Evidência:** `src/index.css:125`. Contagem: 1 linha (125)
- **Destino:** Etapa E051

#### cor-4 · Escurecer --muted-foreground do claro de 46% para 44%

- **Correção** · impacto alto · 110 rotas medidas · **só pelo código**
- **Problema:** Texto secundário sobre fundo muted mede 4,34:1, abaixo de 4,5:1. É o par que mais reprova no tema claro.
- **Usuário percebe:** Rótulos cinza um pouco apagados em abas, atalhos e menu.
- **Evidência:** `src/index.css:91`. Contagem: 1 linha. Usos 415/110 não conferidos
- **Destino:** Etapa E052

#### cor-5 · Tirar a opacidade do texto da busca no cabeçalho

- **Correção** · impacto alto · 111 rotas com cabeçalho
- **Problema:** O texto da busca usa muted-foreground/60: 2,9:1 no escuro e 2,25:1 no claro.
- **Usuário percebe:** O convite 'Busque por colaboradores...' quase some.
- **Evidência:** `src/components/layout/Header.tsx:64`. Contagem: 1
- **Destino:** Etapa E054

#### cor-6 · Remover opacidade de text-muted-foreground em textos

- **Padronização** · impacto alto · /recrutamento, /desligamentos, /notificacoes, /importacao, /banco-horas, demais
- **Problema:** O cinza secundário já está no limite de leitura; com opacidade reprova: /80 4,06 escuro e 3,50 claro; /70 3,42 e 2,90; /60 2,86 e 2,42; /40 1,97 e 1,75.
- **Usuário percebe:** Datas, rótulos e dicas ilegíveis em tela comum.
- **Evidência:** `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:1065`; `src/components/recrutamento/PipelineCard.tsx:265`; `src/components/ui/command-palette.tsx:684`. Contagem: 163 usos no total (142 linhas fora de components/avaliacao); aceite original 71 linhas, 11 em avaliacao
- **Destino:** Etapa E054

#### cor-7 · Trocar opacity-50 por cor no contador vazio de Departamentos

- **Correção** · impacto médio · /departamentos · **só pelo código**
- **Problema:** opacity-50 sobre texto secundário resulta em 2,38:1 no escuro e 2,04:1 no claro.
- **Usuário percebe:** Texto do cartão some.
- **Evidência:** `src/pages/DepartamentosPage.tsx:108`. Contagem: 1
- **Destino:** Retirado da lista: duplicado de ausest-24, que remove a linha com opacidade (DepartamentosPage:107-111)

#### cor-8 · Parar de usar \*-foreground como cor de texto sobre fundo translúcido

- **Correção** · impacto alto · /provisoes, /ponto, /beneficios, /colaboradores/:id, /portal, /afastamentos · **só pelo código**
- **Problema:** success/info-foreground é branco no claro e warning-foreground é quase preto nos dois temas. Usados como texto sobre fundo de 5 a 10%, dão 1,05:1 (success e info no claro) e 1,24:1 (warning no escuro).
- **Usuário percebe:** Mensagens inteiras invisíveis: 'Tudo em conformidade!' no claro, 'Inconsistências Detectadas' e o botão 'Corrigir' no escuro.
- **Evidência:** `src/pages/ProvisoesPage.tsx:213`; `src/components/ponto/PontoInconsistencyPanel.tsx:245`; `src/components/colaborador-detalhes/BeneficiosTab.tsx:134`; `src/components/beneficios/BeneficiosDashboard.tsx:141`; `src/components/portal/PortalRegimentoCard.tsx:207`; `src/components/afastamentos/AfastamentoForm.tsx:305`. Contagem: 10 linhas em 6 arquivos (11 com PortalRegimentoCard:193, uso legítimo)
- **Destino:** Etapa E005

#### cor-9 · Escurecer success/info/streak-foreground para texto legível em fundo sólido

- **Correção** · impacto médio · /premiacoes, /portal, /admin/sst/cat, /banco-horas, /admissoes · **só pelo código**
- **Problema:** Texto claro sobre verde mede 3,18:1 no claro e 2,33:1 no escuro; sobre azul 2,85 e 2,24; sobre laranja 2,9.
- **Usuário percebe:** Selo 'Transmitida' e botões verdes difíceis de ler.
- **Evidência:** `src/index.css:253` e 257, 196. Contagem: 5 linhas de token (111, 115, 196, 253, 257)
- **Destino:** Etapa E053

#### cor-10 · Trocar text-white por texto escuro sobre limão e verde

- **Correção** · impacto médio · /ferias, /holerites, /workflows, /integracoes · **só pelo código**
- **Problema:** Branco sobre limão mede 1,25:1; branco sobre success 2,75:1 no escuro.
- **Usuário percebe:** Ícone de download do holerite some ao passar o mouse; o dia selecionado em Férias perde o número.
- **Evidência:** `src/pages/HoleritesPage.tsx:270`; `src/pages/FeriasPage.tsx:473`; `src/pages/WorkflowsPage.tsx:691`; `src/components/integracoes/ConfigPanels.tsx:560`. Contagem: 9 linhas (aceite original: 7)
- **Correção sugerida:** text-white -> text-primary-foreground (limão) e text-success-foreground (verde, após o ajuste do token).
- **Ressalva da conferência:** Incluir ContratacaoPage 308, 310 e 669, OnboardingDetalheDialog:101 e PagamentoBancarioWizard:94, além de FeriasPage:473, HoleritesPage:270, WorkflowsPage:691 e ConfigPanels:560. ContratacaoPage:669 também está em cor-19.
- **Destino:** Backlog

#### cor-11 · Trocar text-white fixo dos selos de ícone do painel analítico

- **Padronização** · impacto baixo · /dashboard, /dashboard-executivo
- **Problema:** Ícones brancos fixos em selos coloridos, enquanto o resto do sistema usa ícone escuro; branco sobre warning mede 2,1:1 e sobre info 2,63:1, abaixo de 3:1.
- **Usuário percebe:** Selos do mesmo painel com ícones ora brancos, ora pretos.
- **Evidência:** `src/components/dashboard/AnalyticsSection.tsx:411`; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:252`; `src/components/layout/MobileQuickActions.tsx:186`. Contagem: 11
- **Correção sugerida:** text-white -> text-primary-foreground.
- **Ressalva da conferência:** Não trocar tudo por text-primary-foreground: sobre destructive no escuro o ícone preto dá 2,27:1 (branco dá 8,56). Nos selos destructive (AnalyticsSection 524 e 612, item vermelho de MobileQuickActions:95) usar text-destructive-foreground.
- **Destino:** Backlog

#### cor-12 · Remover do CSS os tokens de módulo, ranking e menu que ninguém usa

- **Padronização** · impacto baixo · sistema inteiro · **só pelo código**
- **Problema:** Tokens herdados de outros produtos (tarefas, gravações, vendas, zapp, loggi), ranking e parte do menu têm 0 uso em classe ou var().
- **Usuário percebe:** Nada direto; evita que alguém volte a pintar tela com cor fora do padrão.
- **Evidência:** `src/index.css:175` e 187, 201, 213. Contagem: 16 nomes; aceite hoje 30 linhas (index.css + tailwind.config.js)
- **Correção sugerida:** Apagar tasks, gravacoes, sales, zapp, loggi e seus -foreground, rank-gold/silver/bronze, sidebar-primary, sidebar-primary-foreground e sidebar-ring em src/index.css e as chaves iguais em tailwind.config.js.
- **Ressalva da conferência:** finance, store e level são usados: neles só o par -foreground está livre, e o aceite não o cobre.
- **Destino:** Backlog

#### cor-13 · Apagar utilitários de cor mortos e a declaração repetida em index.css

- **Padronização** · impacto baixo · sistema inteiro · **só pelo código**
- **Problema:** Dez classes de gradiente, selo e hover têm 0 uso; --data-foreground e .text-data são declarados duas vezes.
- **Usuário percebe:** Nada direto; remove um segundo sistema de cores que convida ao erro.
- **Evidência:** `src/index.css:634` e 617, 271, 284. Contagem: 10 classes; --data-foreground: definido 3 vezes; .text-data 2 vezes
- **Destino:** Etapa E044

#### cor-14 · Unificar danger-primary e status-rejeitada em destructive-vivid

- **Padronização** · impacto baixo · /horas-extras, /escalas, /turnos-escalas, /ponto · **só pelo código**
- **Problema:** Três nomes para o mesmo vermelho: danger-primary, status-rejeitada e destructive-vivid têm valores idênticos nos dois temas. status-aprovada repete success.
- **Usuário percebe:** Nada hoje; na próxima correção de vermelho, parte das telas fica para trás.
- **Evidência:** `src/index.css:119` e 122, 102. Contagem: 53 usos de danger em 11 arquivos; aceite hoje 30 linhas
- **Correção sugerida:** danger -> destructive-vivid; danger-hover -> destructive-vivid/90; status-rejeitada -> destructive-vivid; status-aprovada -> success. Depois apagar os quatro tokens.
- **Ressalva da conferência:** São 53 usos em 11 arquivos, não 46 em 10. Faltam CentralAjustesPaginacao, PontoAdjustmentRequests, DialogoGerenciarTurnos, DialogoConflitos e SolicitacaoDetalhesDialog. Atualizar AprovacoesPendentes.test (202-204), horasExtrasComum.test (105-108) e PadroesVisuaisSolicitacoes.test, senão o CI reprova.
- **Destino:** Backlog

#### cor-15 · Trocar shadow-card, que não gera sombra, por uma sombra existente

- **Correção** · impacto baixo · telas com Card interactive · **só pelo código**
- **Problema:** shadow-card colide com a cor 'card': o CSS gerado só define a cor da sombra e nenhuma sombra. O cartão clicável nasce sem elevação.
- **Usuário percebe:** Cartão clicável parece igual ao que não é clicável até passar o mouse.
- **Evidência:** `src/components/ui/card.tsx:12`. Contagem: Compilei o CSS: .shadow-card só gera --tw-shadow-color, nenhuma box-shadow
- **Destino:** Refutado na segunda conferência: Contraria o padrão-alvo: shadow-card deve existir. A causa é a sombra não ser gerada; o certo é criá-la.

#### cor-16 · Padronizar a borda de cartão em border-border sem opacidade

- **Padronização** · impacto médio · todas
- **Problema:** 95,7% das bordas usam opacidade, em pelo menos 9 graus diferentes. No cartão, /30 mede 1,10:1 no claro e 1,03:1 no escuro: na prática não existe.
- **Usuário percebe:** Cartões vizinhos com contorno ora visível, ora ausente.
- **Evidência:** `src/components/ui/card.tsx:9` e 13; `src/pages/DashboardExecutivoPage.tsx:640`. Contagem: 1.619 usos em 13 graus; 1.505 linhas fora de avaliacao e testes
- **Destino:** Etapa E083

#### cor-17 · Fazer o aviso flutuante usar a cor de popover em vez de preto puro

- **Correção** · impacto médio · todas
- **Problema:** O toast declara bg-background, mas no escuro aparece #000: o CSS da biblioteca define --normal-bg:#000 no tema escuro.
- **Usuário percebe:** Aviso preto chapado que não combina com o azul-marinho do sistema.
- **Evidência:** `src/components/ui/sonner.tsx:6`. Contagem: aceite hoje 0
- **Correção sugerida:** Passar style no Sonner: --normal-bg hsl(var(--popover)), --normal-text hsl(var(--popover-foreground)), --normal-border hsl(var(--border)).
- **Destino:** Backlog

#### cor-18 · Remover o gradiente limão dos 47 botões que já são primários

- **Padronização** · impacto médio · /esocial, /lgpd, /rubricas, /workflows, /obrigacoes-fiscais, /ferias, /backup, /perfil, /relatorios, /provisoes, /contabilidade, /feriados, /folha/calcular
- **Problema:** O botão default já é limão sólido; 47 botões colam um gradiente por cima, em dois sentidos opostos.
- **Usuário percebe:** O mesmo botão principal muda de tom conforme a tela.
- **Evidência:** `src/pages/ESocialPage.tsx:271`; `src/pages/LGPDPage.tsx:259`; `src/pages/BackupPage.tsx:94`. Contagem: 48 (45 em 27 arquivos fora de avaliacao, 3 em avaliacao)
- **Destino:** Etapa E076

#### cor-19 · Voltar ao limão os 21 botões de ação pintados com cor de módulo

- **Padronização** · impacto alto · /afastamentos, /beneficios, /documentos, /portal, /financeiro-bancario, /importacao, /folha/calcular, /medidas-disciplinares, /calculadora-rescisao, /sst, /desligamentos, /configuracoes, /esocial
- **Problema:** A ação principal é vermelho-laranja em Afastamentos, roxa em Benefícios, laranja em Documentos, azul no Financeiro. Vermelho em 'Novo Afastamento' ou 'Registrar Incidente' lê como exclusão. Em Benefícios o texto escuro no roxo mede cerca de 3,4:1.
- **Usuário percebe:** Em cada módulo é preciso redescobrir qual é o botão principal.
- **Evidência:** `src/pages/AfastamentosPage.tsx:140`; `src/pages/BeneficiosPage.tsx:96`; `src/pages/DocumentosPage.tsx:286`; `src/pages/FinanceiroBancarioPage.tsx:399`; `src/components/folha/PagamentoBancarioWizard.tsx:86`; `src/pages/DesligamentosPage.tsx:149`; `src/components/settings/IPBlockingTab.tsx:142`. Contagem: 22 no escopo do achado; o aceite corrigido encontra 24 em 18 arquivos
- **Destino:** Etapa E077

#### cor-20 · Deixar um único botão primário no topo de SST e de Onboarding

- **Ajuste** · impacto médio · /sst, /onboarding
- **Problema:** Em SST, 'Gerar PGR' (limão) e 'Registrar Incidente' (vermelho-laranja) disputam atenção; em Onboarding, 'Gestão de Kits' (roxo) e 'Iniciar Onboarding' (limão).
- **Usuário percebe:** Dois botões fortes lado a lado; não fica claro qual é o próximo passo.
- **Evidência:** `src/pages/SSTPage.tsx:171`; `src/pages/OnboardingPage.tsx:607`. Contagem: 2 telas
- **Destino:** Mesmo defeito de cor-19 (só SSTPage:171)

#### cor-21 · Corrigir o texto claro sobre limão das variantes gradient-success e gradient-xp

- **Correção** · impacto alto · /ponto, /dashboard, /design-system · **só pelo código**
- **Problema:** As duas variantes têm fundo limão com texto quase branco: cerca de 1,25:1 ou menos. gradient-success ainda promete verde e entrega limão.
- **Usuário percebe:** Botão de aprovar ajuste com rótulo ilegível.
- **Evidência:** `src/components/ui/button.tsx:24` e 22; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:171`; `src/components/ponto/CentralAjustesDetalhesDialog.tsx:287`. Contagem: 5 linhas no aceite; 2 usos reais (PendenciasDetailDialog:171, CentralAjustesDetalhesDialog:287) e 2 na vitrine
- **Destino:** Mesmo defeito de comp-47

#### cor-22 · Usar variant destructive nos botões destrutivos montados à mão

- **Padronização** · impacto médio · /seguros-vida, /admissoes, /ponto, /premiacoes · **só pelo código**
- **Problema:** Botões de excluir e rejeitar usam a variante default com bg-destructive, bg-destructive-vivid ou bg-danger no className: três vermelhos e dois tons de texto para a mesma ação.
- **Usuário percebe:** O 'Excluir' muda de vermelho de uma janela para outra.
- **Evidência:** `src/hooks/useNavigationGuard.tsx:69`; `src/pages/SegurosVidaPage.tsx:891`; `src/components/admissoes/DetalhesAdmissaoDialog.tsx:1437`; `src/components/ponto/CentralAjustesPainel.tsx:468`. Contagem: 7 linhas em 7 arquivos fora de avaliacao
- **Correção sugerida:** Em Button: variant='destructive'. Em AlertDialogAction: className={buttonVariants({ variant: 'destructive' })}. Apagar as classes de fundo.
- **Ressalva da conferência:** Incluir ponto/CentralAjustesPaginacao.tsx:88 e ui/confirm-dialog.tsx:83. Em PagamentosDialogs:168 o ramo bg-success passa a variant default.
- **Destino:** Backlog

#### cor-23 · Trocar o vermelho manual pela variante destructive nas confirmações de Avaliação

- **Padronização** · impacto baixo · /avaliacao · **só pelo código**
- **Problema:** Três confirmações de exclusão repetem bg-destructive-vivid text-white em vez de usar a variante do sistema.
- **Usuário percebe:** Diferença sutil de tom entre exclusões.
- **Evidência:** `src/pages/AvaliacaoPage.tsx:1302`; `src/components/avaliacao/TodosCiclosTable.tsx:408`. Contagem: 3 (AvaliacaoPage 1302 e 1351, TodosCiclosTable 408)
- **Correção sugerida:** className={buttonVariants({ variant: 'destructive' })}. Só cor; não mudar tamanho, texto nem posição, para não mexer nas âncoras protegidas.
- **Ressalva da conferência:** No escuro o vermelho fica bem mais apagado (0 63% 35%). Busca por 'bg-destructive-vivid' na baseline não achou estes botões, mas rodar npm run verificar:layout depois e só fazer com o aval do dono.
- **Destino:** Backlog

#### cor-24 · Usar o botão de Relatório PDF do Passivo como ação comum, não vermelha

- **Correção** · impacto médio · /passivo-trabalhista
- **Problema:** 'Relatório PDF' é vermelho sólido com texto escuro: 2,27:1 no escuro. Exportar não é ação destrutiva.
- **Usuário percebe:** Botão de exportar quase ilegível e com cara de perigo.
- **Evidência:** `src/pages/PassivoTrabalhistaPage.tsx:260`. Contagem: 1
- **Destino:** Retirado da lista: duplicado de inicio-13

#### cor-25 · Corrigir gradientes com classe inválida que somem no fim

- **Correção** · impacto alto · /ponto, /faltas, /esocial, /passivo-trabalhista
- **Problema:** to-destructive/70/70 e to-destructive-glow não existem no Tailwind; o gradiente termina transparente.
- **Usuário percebe:** O botão 'Saída' do ponto desbota até o fundo: some à direita no escuro e vira branco no claro.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:58`; `src/pages/FaltasPage.tsx:207`; `src/pages/ESocialPage.tsx:730`; `src/pages/PassivoTrabalhistaPage.tsx:248`; `src/components/layout/MobileBottomNav.tsx:13`. Contagem: 7 linhas no aceite corrigido (6 com /70/70 + AnalyticsSection:410)
- **Destino:** Etapa E004

#### cor-26 · Criar uma paleta única de gráfico e migrar as listas de hex

- **Padronização** · impacto médio · /passivo-trabalhista, /ferias, /dashboard, /beneficios, /ponto, /premiacoes, /desligamentos, /folha/calcular
- **Problema:** Cada gráfico tem sua lista de cores fixas, uma delas a padrão da biblioteca. No Metabase, '#334155' mede 1,64:1 e '#475569' 2,24:1 no cartão escuro.
- **Usuário percebe:** FGTS é amarelo numa tela e verde em outra; fatias que somem no escuro.
- **Evidência:** `src/pages/PassivoTrabalhistaPage.tsx:49`; `src/components/ferias/FeriasDashboard.tsx:14`; `src/components/metabase/MetabaseEmbed.tsx:138`; `src/components/beneficios/BeneficiosDashboard.tsx:36`; `src/components/ponto/GestaoPontoAnalytics.tsx:199`; `src/components/premiacoes/RewardsSimulator.tsx:329`; `src/components/desligamentos/TurnoverChart.tsx:44`; `src/components/folha/folhaDashboardData.ts:51`. Contagem: Passivo 1, FeriasDashboard 2, Metabase 11, Beneficios 1, GestaoPonto 1, Rewards 2, folhaDashboardData 2, TurnoverChart 0 hex + 1 hsl
- **Destino:** Etapa E055

#### cor-27 · Trocar a série limão dos gráficos por chart-1 legível no tema claro

- **Correção** · impacto alto · /dashboard, /dashboard-executivo, /indicadores-pessoal, /medidas-disciplinares/analytics, /relatorios, /beneficios, /provisoes, /admissoes, /ponto, /folha/calcular · **só pelo código**
- **Problema:** Linhas e barras usam --primary (limão), que mede 1,25:1 sobre cartão branco. --chart-1 existe, tem o mesmo limão e 0 uso real.
- **Usuário percebe:** No tema claro a linha principal do gráfico some.
- **Evidência:** `src/index.css:168`; `src/pages/DashboardExecutivoPage.tsx:577`; `src/components/folha/FolhaDashboard.tsx:98`; `src/components/beneficios/BeneficiosDashboard.tsx:127`. Contagem: 30 linhas em 12 arquivos (com paradas de gradiente)
- **Destino:** Etapa E055

#### cor-28 · Trocar --destructive por destructive-vivid nas séries de gráfico

- **Correção** · impacto médio · /dashboard-executivo, /passivo-trabalhista, /medidas-disciplinares/analytics, /indicadores-pessoal, /seguranca, /relatorios, /desligamentos, /premiacoes
- **Problema:** --destructive no escuro mede 1,99:1 sobre o cartão; linhas, barras e legendas ficam abaixo de 3:1.
- **Usuário percebe:** Barra de demissões e linha de turnover em vinho apagado; legenda 'Demissões' ilegível.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:408`; `src/pages/MedidasAnalyticsPage.tsx:512`; `src/pages/PassivoTrabalhistaPage.tsx:483`; `src/components/desligamentos/TurnoverChart.tsx:32`. Contagem: 10 linhas em 8 arquivos no achado; 20 linhas no src
- **Destino:** Etapa E055

#### cor-29 · Tirar --accent da paleta de fatias, que fica invisível

- **Correção** · impacto médio · /dashboard-executivo, /dashboard · **só pelo código**
- **Problema:** A 6ª cor das duas paletas é --accent, que mede 1,07:1 sobre o cartão escuro.
- **Usuário percebe:** Com seis categorias, uma fatia da rosca vira um buraco.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:79`; `src/components/dashboard/estruturaAnimacoes.ts:90`. Contagem: 2 (DashboardExecutivoPage:79, estruturaAnimacoes:90)
- **Destino:** Etapa E055

#### cor-30 · Aumentar o contraste da barra 'Orçado' do Dashboard Executivo

- **Ajuste** · impacto médio · /dashboard-executivo
- **Problema:** A barra usa muted-foreground com 30%: 1,64:1 no escuro e 1,50:1 no claro. A legenda herda a mesma cor.
- **Usuário percebe:** A legenda 'Orçado' quase não se lê e a comparação perde sentido.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:671`. Contagem: 1
- **Correção sugerida:** hsl(var(--muted-foreground)/0.3) -> hsl(var(--muted-foreground)).
- **Destino:** Backlog

#### cor-31 · Trocar a grade de gráfico em hex por --border

- **Padronização** · impacto médio · /folha/calcular, /ferias, /afastamentos
- **Problema:** Grades com cinza claro fixo ficam brancas e fortes no escuro, acima dos dados. Os demais gráficos usam token.
- **Usuário percebe:** Linhas tracejadas brancas chamam mais atenção que a curva.
- **Evidência:** `src/components/folha/FolhaDashboard.tsx:80`; `src/components/ferias/FeriasDashboard.tsx:66`; `src/pages/AfastamentosPage.tsx:431` e 446. Contagem: 8 linhas: 4 grades, 1 eixo, 1 cursor, 1 linha com 2 barras (450), COLORS
- **Correção sugerida:** Grade -> hsl(var(--border)); cursor -> hsl(var(--muted)); eixo -> hsl(var(--muted-foreground)); barras -> hsl(var(--destructive-vivid)) no mês atual e a mesma cor com /0.4 nos demais.
- **Destino:** Backlog

#### cor-32 · Diferenciar 'muito lenta' de 'erro' no gráfico de telemetria

- **Correção** · impacto médio · /admin/telemetria · **só pelo código**
- **Problema:** Muito lenta e erro usam dois vermelhos quase iguais (0 84% 60% e 0 72% 51%), todos literais.
- **Usuário percebe:** Não dá para distinguir lentidão de falha no gráfico.
- **Evidência:** `src/components/admin/telemetry/TelemetryCharts.tsx:37` e 38; `src/components/admin/telemetry/TelemetryTable.tsx:44`. Contagem: 8 linhas (4 literais, 2 na tabela com 4 classes, 2 nos cartões)
- **Correção sugerida:** slow -> hsl(var(--warning)); very_slow -> hsl(var(--streak)); error -> hsl(var(--destructive-vivid)); normal -> hsl(var(--success)). Tabela e cartões: yellow-500/600 -> warning, texto em warning-text.
- **Destino:** Backlog

#### cor-33 · Migrar AfastamentoTimeline para tokens (47 cores cruas)

- **Correção** · impacto alto · /afastamentos · **só pelo código**
- **Problema:** Pensado só para o claro: caixas bg-white e bg-orange-50 sem versão escura e texto text-blue-900, que mede 1,64:1 sobre o cartão escuro.
- **Usuário percebe:** No tema escuro surgem blocos brancos e textos azul-marinho ilegíveis na linha do tempo.
- **Evidência:** `src/components/afastamentos/AfastamentoTimeline.tsx:204` e 130, 87. Contagem: 47 classes cruas + 4 brancos; aceite hoje 36 linhas
- **Destino:** Etapa E009

#### cor-34 · Migrar tabela, formulário e filtros de Afastamentos para tokens

- **Padronização** · impacto médio · /afastamentos
- **Problema:** Selos de status claros fixos (bg-blue-100) no tema escuro e busca com borda e foco laranja, diferente de todas as outras.
- **Usuário percebe:** Selos claros brilhando na tabela escura e um campo de busca laranja.
- **Evidência:** `src/components/afastamentos/AfastamentoTable.tsx:32`; `src/pages/AfastamentosPage.tsx:176`; `src/components/afastamentos/AfastamentoForm.tsx:217`. Contagem: 37 (Table 18, Page 12, Form 6, DocumentManager 1)
- **Destino:** Mesmo defeito de comp-16 (parcial)

#### cor-35 · Fazer a contratação digital respeitar o tema escuro

- **Correção** · impacto alto · /contratacao
- **Problema:** A tela pública fixa bg-slate-50, bg-white e text-slate-800, mas os componentes seguem o tema. No escuro ficam metades claras e metades escuras.
- **Usuário percebe:** O candidato vê cartão escuro sobre fundo claro, com títulos sumindo.
- **Evidência:** `src/pages/ContratacaoPage.tsx:256` e 281, 291; `src/components/contratacao/TokenInput.tsx:40`. Contagem: slate 41 (40 + 1) e 8 brancos/pretos; aceite corrigido hoje 37 linhas
- **Destino:** Etapa E007

#### cor-36 · Padronizar as cores da aba Trabalho e Hierarquia do colaborador

- **Padronização** · impacto médio · /colaboradores/:id
- **Problema:** Quatro selos com quatro matizes cruas (azul, violeta, esmeralda, âmbar) sem significado de estado; text-blue-400 no claro fica abaixo de 4,5:1.
- **Usuário percebe:** Arco-íris de ícones numa ficha onde o resto é limão.
- **Evidência:** `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:460` e 723, 554. Contagem: 24
- **Correção sugerida:** Ícones de resumo -> bg-muted text-foreground. Colaborador atual -> border-primary bg-primary/10. Informativo -> info com info-text; alerta -> warning.
- **Destino:** Backlog

#### cor-37 · Migrar os indicadores de SST para tokens

- **Correção** · impacto médio · /sst
- **Problema:** Cinco selos com gradientes crus, ícone branco fixo e etiqueta 'ESTÁVEL' em bg-green-50, clara no tema escuro.
- **Usuário percebe:** Etiqueta branca brilhando e cinco cores que não aparecem em nenhum outro módulo.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:110` e 45, 87. Contagem: 24 classes em 12 linhas (com sky)
- **Correção sugerida:** Válidos -> success; a vencer -> warning; vencidos e incidentes -> destructive-vivid; EPIs -> info; fundo sólido /10 com ícone na cor. 'ESTÁVEL' -> bg-success/10 text-success-text. Apagar shadow-\*-100.
- **Ressalva da conferência:** Se comp-4 for executado, este achado some. Fazer só um dos dois.
- **Destino:** Backlog

#### cor-38 · Trocar slate por muted no tom neutro do FilterChip

- **Padronização** · impacto médio · telas com filtro por chip · **só pelo código**
- **Problema:** O tom neutro do componente compartilhado usa slate cru com pares dark: manuais, em vez do token muted.
- **Usuário percebe:** O chip 'Todos' tem um cinza azulado diferente dos outros cinzas.
- **Evidência:** `src/components/ui/filter-chip.tsx:188` e 190. Contagem: 18 classes em 11 linhas (20 com comentário)
- **Correção sugerida:** texto -> text-muted-foreground; textoAtivo e hoverTexto -> text-foreground; fundo -> bg-muted/50; fundoAtivo -> bg-muted; borda -> border-border; contador -> bg-muted text-foreground.
- **Ressalva da conferência:** Atualizar ui/__tests__/filter-chip-brilho.test.tsx, que fixa slate-500 e slate-300 (67-70, 130, 136).
- **Destino:** Backlog

#### cor-39 · Fazer a dica do ícone de informação usar a cor de popover

- **Padronização** · impacto médio · /folha/calcular, telas com indicadores · **só pelo código**
- **Problema:** O balão tem slate-900 fixo, enquanto o Tooltip padrão usa tokens.
- **Usuário percebe:** Dois estilos de balão de ajuda no mesmo sistema; no claro, um deles é escuro.
- **Evidência:** `src/components/ui/info-tooltip.tsx:57`. Contagem: 1 linha
- **Correção sugerida:** border-slate-800 bg-slate-900 text-slate-50 -> border-border bg-popover text-popover-foreground.
- **Destino:** Backlog

#### cor-40 · Usar success nos campos de CEP e CNPJ encontrados

- **Padronização** · impacto baixo · /empresas/nova, /colaboradores/novo · **só pelo código**
- **Problema:** Borda e ícone de confirmação em green-500 cru.
- **Usuário percebe:** Verde de confirmação diferente do verde do resto.
- **Evidência:** `src/components/ui/cep-input.tsx:100`; `src/components/ui/cnpj-input.tsx:134`. Contagem: 4
- **Destino:** Mesmo defeito de esta-32

#### cor-41 · Migrar a aba Saúde do Sistema para tokens

- **Padronização** · impacto baixo · /configuracoes · **só pelo código**
- **Problema:** Fios de gradiente verde, laranja e azul por cartão e número de backup em blue-600, abaixo de 4,5:1 no escuro.
- **Usuário percebe:** Cada cartão com uma faixa de cor sem significado.
- **Evidência:** `src/components/settings/SystemHealthTab.tsx:326` e 258, 210. Contagem: 15
- **Correção sugerida:** Remover os fios de 2px coloridos; números -> text-foreground; estado -> success/warning/destructive-vivid; ícones de ação -> text-muted-foreground.
- **Destino:** Backlog

#### cor-42 · Trocar emerald/amber por success/warning nas telas administrativas

- **Padronização** · impacto médio · /admin/diagnostico-migracao, /admin/idempotencia, /admin/sst/extintores, /admin/sst/dashboard, /admin/security, /admin/operacao, /dashboard · **só pelo código**
- **Problema:** As telas de administração usam verde, âmbar e azul crus para os mesmos estados que já têm token. Severidade 'média' usa bg-yellow-500 text-black.
- **Usuário percebe:** Online, atenção e erro com tons diferentes de uma tela administrativa para outra.
- **Evidência:** `src/pages/AdminDiagnosticoMigracaoPage.tsx:234`; `src/components/admin/HealthTrendCard.tsx:112`; `src/pages/AdminSecurityPage.tsx:32`; `src/pages/AdminExtintoresPage.tsx:319`; `src/pages/AdminIdempotenciaPage.tsx:68`. Contagem: 35
- **Correção sugerida:** emerald/green -> success (texto success-text); amber/yellow -> warning (texto warning-text); orange -> streak; blue -> info. Severidade: high -> bg-streak text-streak-foreground; medium -> bg-warning text-warning-foreground.
- **Ressalva da conferência:** HealthTrendCard tem 8, não 7.
- **Destino:** Backlog

#### cor-43 · Corrigir nomes e valores de Holerites ilegíveis no escuro

- **Correção** · impacto alto · /holerites · **só pelo código**
- **Problema:** O nome do colaborador é text-slate-800, quase da cor do fundo escuro. Proventos e descontos usam emerald-600 e rose-600.
- **Usuário percebe:** No tema escuro o nome na lista de holerites desaparece.
- **Evidência:** `src/pages/HoleritesPage.tsx:250` e 256, 259. Contagem: 11 classes; aceite corrigido hoje 7 linhas
- **Destino:** Etapa E006

#### cor-44 · Trocar as cores de estado do MetabaseEmbed por tokens

- **Padronização** · impacto médio · /dashboard · **só pelo código**
- **Problema:** Selos de erro e sucesso em red-500/green-500 e 9 séries com hex direto no JSX (#6366f1 mede 3,8:1 na legenda).
- **Usuário percebe:** Gráficos do painel em roxo e índigo que não existem no resto.
- **Evidência:** `src/components/metabase/MetabaseEmbed.tsx:373` e 176, 213. Contagem: 10 linhas de hex e 5 de classes (373, 374, 412, 414, 416)
- **Correção sugerida:** red-500 -> destructive-vivid; green-500 -> success; #6366f1 -> hsl(var(--chart-1)); #8b5cf6 -> hsl(var(--chart-4)); #22c55e -> hsl(var(--success)).
- **Ressalva da conferência:** Executar depois de cor-27 (chart-1 legível no claro). O array COLORS (138) fica em cor-26.
- **Destino:** Backlog

#### cor-45 · Padronizar as cores de status no módulo de Férias

- **Padronização** · impacto médio · /ferias, /ferias/programacao
- **Problema:** Cada componente de Férias escolheu seu verde e seu amarelo: emerald, green, amber, yellow, orange, rose, sky e purple para os mesmos status. 'Sugerido' em azul mede 3,75:1.
- **Usuário percebe:** 'Aprovada' tem um verde no indicador, outro na tabela e outro na trilha.
- **Evidência:** `src/components/ferias/FeriasKPIs.tsx:18` e 21; `src/components/ferias/FeriasInsights.tsx:33`; `src/components/ferias/FeriasTable.tsx:27`; `src/components/ferias/programacao/CardProgramacao.tsx:31`; `src/components/ferias/GerenciamentoPeriodos.tsx:135`. Contagem: 44 em 9 arquivos
- **Correção sugerida:** Pendente -> warning; aprovada -> success; em gozo e sugerida -> info; vencida e rejeitada -> destructive-vivid; abono -> muted. Texto sempre no token \*-text.
- **Ressalva da conferência:** FeriasKPIs vira MetricCard em comp-4: não fazer duas vezes.
- **Destino:** Backlog

#### cor-46 · Padronizar as cores da linha do tempo do candidato

- **Correção** · impacto médio · /recrutamento · **só pelo código**
- **Problema:** Entradas com bg-blue-50 e border-blue-200 claros fixos, e o selo de contagem em bg-slate-100 sem versão escura.
- **Usuário percebe:** Bolinhas claras brilhando na janela escura do candidato.
- **Evidência:** `src/components/recrutamento/CandidatoTimeline.tsx:118`; `src/pages/RecrutamentoPage.tsx:814`. Contagem: 9 + 1
- **Correção sugerida:** Entrevista -> info/10 com info-text; teste -> warning/10 com warning-text; demais -> muted. Em RecrutamentoPage apagar bg-slate-100: a variante secondary já dá o fundo.
- **Destino:** Backlog

#### cor-47 · Trocar emerald/amber por tokens nos cartões de contrato

- **Padronização** · impacto baixo · /contratos, /assinar-contrato/:token · **só pelo código**
- **Problema:** Quatro telas de contrato repetem pares manuais text-emerald-600 dark:text-emerald-400 e amber equivalentes.
- **Usuário percebe:** Verde e âmbar de contrato diferentes do restante.
- **Evidência:** `src/components/contratos/ContratosAssinaturaKPICard.tsx:60`; `src/components/contratos/ContratosVencendoPanel.tsx:182`; `src/pages/AssinarContratoPage.tsx:167`. Contagem: 20
- **Correção sugerida:** O par claro/dark de emerald -> text-success-text; o de amber -> text-warning-text; fundos e bordas -> warning/10 e border-warning/40.
- **Ressalva da conferência:** Há cor crua também em ContratoTokenTimelineDialog e AssinarContratoPage: incluir.
- **Destino:** Backlog

#### cor-48 · Padronizar cores de severidade e composição na Folha

- **Padronização** · impacto médio · /folha/calcular, /folha/compliance, /folha-pagamento, /provisoes · **só pelo código**
- **Problema:** Erro e crítico diferem só entre red-500 e red-700 (o crítico fica mais escuro e some no escuro); a composição de custos usa emerald, teal e blue quase iguais.
- **Usuário percebe:** O problema crítico chama menos atenção que o erro comum.
- **Evidência:** `src/components/folha/FolhaAuditoriaTable.tsx:19`; `src/pages/FolhaCompliancePage.tsx:53`; `src/components/folha/FolhaComposicao.tsx:57`; `src/components/folha/CNABDialog.tsx:452`. Contagem: 34 (7+7+6+5+4+3+2)
- **Destino:** Retirado da lista: duplicado de folha-15. Levar para lá a distinção entre Erro e Crítico

#### cor-49 · Fazer a janela de biometria e o quiosque usarem as cores do tema

- **Correção** · impacto médio · /ponto, /ponto/kiosk · **só pelo código**
- **Problema:** A janela de biometria é slate-900 com texto branco fixo; o quiosque usa slate-50/slate-950 em vez do fundo do sistema.
- **Usuário percebe:** No tema claro abre uma janela escura; o quiosque tem fundo diferente do resto.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:438`; `src/pages/PontoKioskPage.tsx:290`. Contagem: 4 linhas (290, 438, 445, 489)
- **Correção sugerida:** Janela: apagar as três classes, herdando DialogContent; círculo -> bg-muted; legenda -> text-muted-foreground. Quiosque: bg-background.
- **Destino:** Backlog

#### cor-50 · Trocar as cores restantes de Ponto e Medidas por tokens

- **Padronização** · impacto baixo · /ponto, /medidas-disciplinares · **só pelo código**
- **Problema:** Aviso de hora extra em orange-500, caixa de seleção com border-gray-300 e colunas do quadro de medidas em azul, roxo e laranja crus.
- **Usuário percebe:** Pequenos tons soltos que não batem com os selos ao lado.
- **Evidência:** `src/components/ponto/PontoTodayCard.tsx:289`; `src/components/ponto/GestaoRegistrosPonto.tsx:386`; `src/components/medidas-disciplinares/MedidasKanban.tsx:60`. Contagem: 9 classes
- **Correção sugerida:** orange-500 -> warning com warning-text; border-gray-300 -> border-input; colunas do quadro: gestor -> info, RH -> warning, jurídico -> streak.
- **Destino:** Backlog

#### cor-51 · Trocar os gradientes crus dos selos de cabeçalho por tokens

- **Padronização** · impacto médio · /onboarding, /premiacoes, /holerites, /governanca-dados, /administracao-papeis, /afastamentos, /folha/calcular
- **Problema:** A maioria dos cabeçalhos usa o gradiente limão do sistema; sete usam índigo, roxo, âmbar, esmeralda ou vermelho crus, alguns com ícone branco e outros com ícone preto.
- **Usuário percebe:** Cada módulo parece de um produto diferente.
- **Evidência:** `src/pages/OnboardingPage.tsx:607`; `src/pages/PremiacoesPage.tsx:415`; `src/pages/HoleritesPage.tsx:130`; `src/pages/GovernancaDadosPage.tsx:368`; `src/pages/AdministracaoPapeisPage.tsx:162`; `src/pages/AfastamentosPage.tsx:136`; `src/components/folha/FolhaKPIs.tsx:141`. Contagem: 8 linhas em 7 arquivos
- **Correção sugerida:** gradient -> from-primary to-primary-glow (o mais usado: 69 ocorrências) e ícone sem text-white.
- **Ressalva da conferência:** O '69 ocorrências' do padrão não foi conferido; como prop gradient= contei 30. O ícone text-white desses selos (Holerites, Afastamentos, Governança, Papéis) precisa ir para text-primary-foreground junto.
- **Destino:** Backlog

#### cor-52 · Dar versão clara aos cartões da Central de Ajustes e da Auditoria de Ponto

- **Correção** · impacto alto · /ponto · **só pelo código**
- **Problema:** Fundos e textos em hex pensados só para o escuro (#111E30, #0C2922), sem par para o claro. Há comentário no código justificando o hex pelo tema escuro.
- **Usuário percebe:** No tema claro abrem cartões azul-marinho e vinho no meio da página branca.
- **Evidência:** `src/components/ponto/CentralAjustesPainel.tsx:142` e 143; `src/components/ponto/CentralAuditoriaDetalhes.tsx:132`. Contagem: 49 e 20
- **Correção sugerida:** Dados -> bg-muted/40 border-border, rótulo text-muted-foreground, valor text-foreground; justificativa -> chart-4 a 10%; risco -> destructive-vivid/warning/success a 10% com \*-text; verificado -> success/10; não verificado -> destructive-vivid/10.
- **Ressalva da conferência:** Atualizar os testes que fixam os hex: PontoCentralAjustesPainel.test (15 linhas) e AuditoriaPonto.test (261-288).
- **Destino:** Backlog

#### cor-53 · Trocar as cores fixas de ponto (situação da equipe, etapas e vermelho) por tokens

- **Padronização** · impacto médio · /ponto, /jornadas
- **Problema:** Três arquivos definem verde, azul, âmbar e vermelho próprios. As etapas da jornada usam texto #FFB900 e #00D66B sem par claro: âmbar sobre branco fica abaixo de 2:1.
- **Usuário percebe:** No tema claro, os horários da jornada em amarelo não se leem.
- **Evidência:** `src/components/ponto/jornadaEtapas.ts:48`; `src/components/ponto/PontoEquipeStatusCard.tsx:113`; `src/components/ponto/vermelhoVibrante.ts:30`. Contagem: 37 hex; 8 hex e 20 rgba; 10 hex e 6 rgba. Aceite corrigido hoje 36 linhas
- **Correção sugerida:** verde -> success/success-text; âmbar -> warning/warning-text; azul -> info/info-text; roxo -> chart-4; vermelho -> destructive-vivid (sólido, borda, fundo) e destructive-text (texto). vermelhoVibrante.ts mantém os nomes exportados e troca só os valores.
- **Ressalva da conferência:** PontoDashboardCards.test:149 fixa text-[#FF4545]: atualizar. Depende dos tokens \*-text de E043. PontoEquipeStatusCard já tem par claro/escuro.
- **Destino:** Backlog

#### cor-54 · Dar contraste no tema claro às cores de competência do Recrutamento

- **Correção** · impacto médio · /recrutamento · **só pelo código**
- **Problema:** As 15 famílias têm texto pastel (ex.: #facc15) feito para fundo escuro e nenhum par claro. O selo 'Fechada' repete o problema com #f87171.
- **Usuário percebe:** No tema claro os nomes de competência em amarelo e verde-água quase somem.
- **Evidência:** `src/components/recrutamento/competenciasComum.ts:50` e 56; `src/components/recrutamento/VagaCard.tsx:151`. Contagem: 45 hex em 15 famílias + 1 selo; aceite hoje 16 linhas
- **Correção sugerida:** Competência: texto -> text-foreground, mantendo fundo e borda da família, que são a identidade aprovada. Selo Fechada -> border-destructive-vivid bg-destructive-vivid/15 text-destructive-text.
- **Ressalva da conferência:** Atualizar competenciasComum.test (linhas 6-20 fixam os hex) e conferir VagaCard.test.
- **Destino:** Backlog

#### cor-55 · Usar tokens nas linhas e nós do desenhador de workflow

- **Padronização** · impacto médio · /workflows · **só pelo código**
- **Problema:** Setas, rótulos e seleção têm hex fixo; o contorno em repouso é rgba(0,0,0,0.1), invisível no escuro.
- **Usuário percebe:** No escuro os blocos não têm contorno e o selecionado é azul, não limão.
- **Evidência:** `src/components/workflows/WorkflowDesigner.tsx:472` e 494, 572. Contagem: 27 hex e 9 rgb; aceite hoje 20 linhas
- **Correção sugerida:** #ef4444 -> hsl(var(--destructive-vivid)); #3b82f6 -> hsl(var(--ring)); #6b7280 -> hsl(var(--muted-foreground)); rgba(0,0,0,0.1) -> hsl(var(--border)); fill white do bloco -> hsl(var(--card)).
- **Ressalva da conferência:** Nem todo fill="white" é bloco: em 514, 582 e 749 é texto sobre cor, e deve ficar claro. Trocar por card só nas portas e círculos (559, 592, 643, 690, 718, 763).
- **Destino:** Backlog

#### cor-56 · Clarear os textos auxiliares do painel do login

- **Correção** · impacto médio · /login, /auth/callback
- **Problema:** Descrições em white/35 medem 3,21:1 e o subtítulo da marca em white/40 mede 3,77:1.
- **Usuário percebe:** As descrições dos quatro cartões do login quase não se leem.
- **Evidência:** `src/pages/LoginPage.tsx:268` e 233. Contagem: 2 (233, 268)
- **Destino:** Retirado da lista: duplicado de config-21

#### cor-57 · Criar um token de véu e usá-lo em todas as janelas

- **Padronização** · impacto baixo · todas com janela · **só pelo código**
- **Problema:** O véu bg-black/60 está copiado em 4 componentes base e em mais de 10 janelas, com e sem desfoque; o menu do celular usa bg-black/50.
- **Usuário percebe:** Algumas janelas desfocam o fundo e outras só escurecem.
- **Evidência:** `src/components/ui/dialog.tsx:15`; `src/components/ui/cascade-dialog.tsx:93`; `src/components/admissoes/KitOnboardingDialog.tsx:108`; `src/components/layout/MainLayout.tsx:56`. Contagem: 18 véus: 12 em components fora de avaliacao e 6 em avaliacao
- **Destino:** Mesmo defeito de espa-17

#### cor-58 · Trocar as cores literais de regime tributário por tokens

- **Padronização** · impacto baixo · /configuracoes · **só pelo código**
- **Problema:** O campo diz 'token semântico' no comentário, mas guarda quatro hsl() literais.
- **Usuário percebe:** Marcadores de regime em tons que não mudam com o tema.
- **Evidência:** `src/constants/regimes.ts:34` e 42. Contagem: 4 literais (34, 42, 50, 58); 0 ocorrências de &lt;EmpresaSwitcher fora de teste
- **Destino:** Refutado na segunda conferência: Sem efeito em tela: info.cor só chega ao EmpresaSwitcher, que ninguém monta; /configuracoes não usa cor.

### 9.3 Espaço, forma e layout (39)

#### espa-1 · Criar a sombra shadow-card, que hoje não existe

- **Correção** · impacto alto · todas as telas com Card · **só pelo código**
- **Problema:** O config tem a cor `card`, mas não a sombra `card`. Por isso `.shadow-card` só define --tw-shadow-color com a cor do card: o card base computa box-shadow none. Quando recebe shadow-xs ou hover:shadow-elevated/hover:shadow-glow, a sombra sai pintada na cor do card (branca no tema claro).
- **Usuário percebe:** No tema claro os cards ficam colados ao fundo e passar o mouse em um card clicável não dá retorno de elevação.
- **Evidência:** `src/components/ui/card.tsx:8` e 12; `src/pages/PassivoTrabalhistaPage.tsx:501`. Contagem: 647 &lt;Card; por linha: 95 com shadow-xs, 109 com shadow-elevated
- **Destino:** Etapa E047

#### espa-2 · Trocar sombras fantasma glow-sm, glow-lg, float, glow-lime e elegant

- **Correção** · impacto médio · /colaboradores, /colaboradores/novo, /turnos, /horas-extras, /folha, /pesquisas-clima, /login, /design-system · **só pelo código**
- **Problema:** Cinco nomes de sombra não geram CSS. glow-lime e elegant ainda não estavam em E048.
- **Usuário percebe:** Botão principal e ícones de cabeçalho ficam sem o brilho previsto; hover em cards do diretório não muda nada.
- **Evidência:** `src/components/ui/button.tsx:20`; `src/components/ui/data-table-toolbar.tsx:176`; `src/components/onboarding/GuidedTour.tsx:110`; `src/pages/LoginPage.tsx:228`. Contagem: 26 linhas fora de testes e avaliacao; glow-sm 18 no total (14 fora de avaliacao), glow-lg 5, float 4, glow-lime 1, elegant 1
- **Destino:** Etapa E048

#### espa-3 · Trocar shadow-glow-sm nos botões de Avaliação

- **Correção** · impacto baixo · /avaliacao · **só pelo código**
- **Problema:** Quatro classes da área protegida usam a sombra inexistente shadow-glow-sm.
- **Usuário percebe:** Botões Novo Ciclo, Nova Meta e Novo PDI aparecem chapados.
- **Evidência:** `src/components/ui/button.tsx:20`. Contagem: 4 usos + 1 comentário (AuditoriaFiltros:34)
- **Destino:** Retirado da lista: coberto por E048 (shadow-glow-sm via token, sem editar /avaliacao)

#### espa-4 · Corrigir gradientes com cor final inválida, que somem no fundo

- **Correção** · impacto alto · /ponto, /esocial, /faltas, /passivo-trabalhista, /dashboard
- **Problema:** to-destructive/70/70, to-destructive-glow e to-warning-glow não geram CSS. Sem cor final, o gradiente termina transparente.
- **Usuário percebe:** No Ponto, o botão vermelho Saída se dissolve no card e parece desabilitado ao lado dos botões verdes.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:58`; `src/pages/ESocialPage.tsx:730`; `src/pages/FaltasPage.tsx:207`; `src/pages/PassivoTrabalhistaPage.tsx:248`; `src/components/dashboard/AnalyticsSection.tsx:410`. Contagem: 7
- **Destino:** Etapa E004

#### espa-5 · Definir os tokens duration-fast, base e slow

- **Correção** · impacto baixo · /banco-horas, /ponto, /calculadora-rescisao, /desligamentos · **só pelo código**
- **Problema:** duration-fast/base/slow/normal não existem no @theme e caem no padrão de 150ms; os comentários do código prometem 220 e 360ms.
- **Usuário percebe:** Transições de hover com tempos que não combinam entre si.
- **Evidência:** `src/components/banco-horas/CabecalhoBancoHoras.tsx:113`; `src/components/ui/interacao-cards.ts:87`; `src/components/calculadoraRescisao/ResultadoRescisao.tsx:313`; `src/components/desligamentos/DesligamentoKPIs.tsx:63`. Contagem: 7 usos em 7 arquivos (fast 4, slow 1, base 1, normal 1)
- **Destino:** Etapa E048

#### espa-6 · Dar padding real ao esqueleto de carregamento e ao convite do Dashboard

- **Correção** · impacto médio · /dashboard, telas que usam ModuleSkeleton · **só pelo código**
- **Problema:** p-card-space, p-section e space-y-section não existem. O esqueleto fica com padding 0 e sem espaço entre blocos; o cartão de boas-vindas do Dashboard fica sem padding abaixo de 768px.
- **Usuário percebe:** Durante o carregamento as barras cinza encostam na borda e a tela pula quando o conteúdo chega.
- **Evidência:** `src/components/ui/module-skeleton.tsx:36` e 120; `src/pages/DashboardPage.tsx:353`. Contagem: 5
- **Destino:** Etapa E048

#### espa-7 · Criar escala única de z-index e corrigir z-sticky

- **Padronização** · impacto médio · todas no celular, /ponto · **só pelo código**
- **Problema:** z-sticky não gera CSS e a barra inferior fica com z-index auto. As demais camadas usam números soltos de 1 a 600.
- **Usuário percebe:** No celular, elementos com z-10 podem aparecer por cima da barra inferior; avisos, tour e mapa disputam a frente.
- **Evidência:** `src/components/layout/MobileBottomNav.tsx:27`; `src/components/onboarding/GuidedTour.tsx:96`; `src/components/ponto/PontoGeoMapa.tsx:208`; `src/components/layout/MobileQuickActions.tsx:149`. Contagem: 143 usos com avaliacao, 15 valores; 12 linhas com z-[ fora de testes
- **Destino:** Etapa E049

#### espa-8 · Registrar as cores chart-1 a chart-5 no Tailwind

- **Correção** · impacto médio · /workflows · **só pelo código**
- **Problema:** bg-chart-1, bg-chart-3 e bg-chart-4 não geram CSS: as variáveis existem em index.css, mas não no config.
- **Usuário percebe:** No Designer de fluxos, as etapas Notificação, Atraso e Webhook ficam sem cor de identificação.
- **Evidência:** `src/components/workflows/WorkflowDesigner.tsx:109` e 117, 125. Contagem: 3 classes, 1 arquivo
- **Destino:** Etapa E055

#### espa-9 · Trocar classes fantasma de texto: text-display, font-heading, file:text-control e text-text

- **Correção** · impacto médio · /dashboard, /configuracoes, campos de arquivo
- **Problema:** Quatro classes de texto não geram CSS. text-text-[10px] é erro de digitação e não estava em E048.
- **Usuário percebe:** O título do Dashboard mantém o tamanho máximo no desktop e fica maior que o das outras telas.
- **Evidência:** `src/components/dashboard/DashboardHeader.tsx:19`; `src/components/lgpd/RetencaoLogsPanel.tsx:117`; `src/components/ui/input.tsx:8`; `src/components/ui/user-profile-menu.tsx:88`. Contagem: 5
- **Destino:** Mesmo defeito de tipo-12, tipo-33

#### espa-10 · Reduzir o padding de página para 16px no celular e remover tokens órfãos

- **Ajuste** · impacto médio · todas
- **Problema:** --space-page é fixo em 24px. --space-section, --space-card, --space-element e --space-compact não são usados em lugar nenhum.
- **Usuário percebe:** Em 375px perdem-se 48px de largura nas laterais, 13% da tela, e tabelas e cartões ficam apertados.
- **Evidência:** `src/index.css:129` e 131. Contagem: 1 token usado, 4 órfãos
- **Destino:** Etapa E056

#### espa-11 · Remover o padding duplo de 12 páginas

- **Correção** · impacto médio · /admin/security, /admin/idempotencia, /admin/ponto/divergencias, /admin/sst/dashboard, /admin/sst/cat, /admin/sst/extintores, /admin/sst/regimento, /admin/sst/epis, /admin/sst/aso, /contratos-gerados, /configuracoes/contratos-templates, /ferias/programacao
- **Problema:** O main já aplica p-page; essas páginas somam p-6 próprio. Cinco usam container, que trava em 1400px em telas grandes.
- **Usuário percebe:** O conteúdo começa 24px mais para dentro que nas outras telas; em 1920 sobram 133px vazios de cada lado.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:51`; `src/pages/AdminSecurityPage.tsx:126`; `src/pages/AdminExtintoresPage.tsx:325`; `src/pages/FeriasProgramacaoPage.tsx:54`. Contagem: 12 páginas, 13 contêineres
- **Destino:** Etapa E058

#### espa-12 · Tirar a folga inferior de 80px entre 768 e 1023px

- **Correção** · impacto baixo · todas em tablet · **só pelo código**
- **Problema:** A barra inferior some em md (768), mas a reserva pb-20 do main só acaba em lg (1024).
- **Usuário percebe:** Em tablet, toda tela termina com uma faixa vazia de 80px.
- **Evidência:** `src/components/layout/MainLayout.tsx:70`; `src/components/layout/MobileBottomNav.tsx:27`. Contagem: 1
- **Destino:** Mesmo defeito de nave-30

#### espa-13 · Uniformizar em 24px o espaço entre seções das páginas

- **Padronização** · impacto médio · /auditoria, /centros-custo, /movimentacoes, /convenios, /sindicatos, /times, /vales, /despesas, /faltas, /premiacoes, /pesquisas-clima, /treinamentos
- **Problema:** PageLayout já aplica space-y-6, mas blocos somam mb-4 (encolhe para 16px) ou mb-6 (redundante), e três páginas trocam o ritmo por 12, 14 ou 16px.
- **Usuário percebe:** A distância entre barra de filtros, indicadores e tabela muda de tela para tela.
- **Evidência:** `src/pages/CentrosCustoPage.tsx:113`; `src/pages/AuditoriaPage.tsx:149`; `src/pages/PremiacoesPage.tsx:416`; `src/pages/PesquisasClimaPage.tsx:411`; `src/pages/TreinamentosPage.tsx:708`. Contagem: 3 com space-y próprio e 3 com mb-6; os 6 mb-4 estão dentro de CardContent ou TabsContent
- **Correção sugerida:** Remover mb-4 e mb-6 dos filhos diretos do PageLayout. Remover space-y-3, space-y-3.5 e space-y-4 da className do PageLayout (fica o space-y-6 padrão).
- **Ressalva da conferência:** Retirar do escopo CentrosCusto:113, Sindicatos:112, Times:110 e Movimentacoes:483 (cabeçalho dentro de CardContent) e Convenios:242 e Vales:304 (dentro de TabsContent): lá mb-4 separa título e tabela, 16px é correto e removê-lo colaria os dois. Rotas restantes: /auditoria, /despesas, /faltas (sem mudança visual), /premiacoes, /pesquisas-clima, /treinamentos. Contagem: 6 páginas. Impacto B.
- **Destino:** Backlog

#### espa-14 · Dar margem, rolagem e padding padrão às janelas base

- **Correção** · impacto alto · /cargos, /lotacoes, /pensoes, /governanca-dados, /escalas, /epis, todas com janela
- **Problema:** DialogContent e AlertDialogContent usam w-full sem margem, não têm limite de altura nem rolagem e usam p-5, gap-3 e raio 12 só a partir de 640px.
- **Usuário percebe:** No celular a janela encosta nas bordas, sem cantos arredondados. Em tela baixa ou com teclado aberto, os botões do rodapé podem ficar inacessíveis.
- **Evidência:** `src/components/ui/dialog.tsx:28`; `src/components/ui/alert-dialog.tsx:24`; `src/pages/GovernancaDadosPage.tsx:658`; `src/pages/PensoesPage.tsx:186`. Contagem: 193 DialogContent (34 com max-h na mesma linha); 23 AlertDialogContent
- **Destino:** Etapa E073

#### espa-15 · Separar os botões do rodapé das janelas no celular

- **Correção** · impacto médio · /cargos, todas com janela no celular
- **Problema:** DialogFooter e AlertDialogFooter empilham os botões abaixo de 640px sem gap; o space-x-2 só vale no desktop.
- **Usuário percebe:** Salvar e Cancelar ficam colados, com risco de tocar no botão errado.
- **Evidência:** `src/components/ui/dialog.tsx:48`; `src/components/ui/alert-dialog.tsx:36`. Contagem: 93 DialogFooter (12 com gap), 26 AlertDialogFooter
- **Destino:** Etapa E041

#### espa-16 · Criar 4 tamanhos nomeados de janela e migrar as 21 larguras

- **Padronização** · impacto médio · /premiacoes, /financeiro-bancario, /recrutamento, /banco-horas, /folha, /documentos, /integracoes · **só pelo código**
- **Problema:** 279 janelas usam 21 larguras, várias a poucos pixels umas das outras (500, 512, 520, 540, 560, 576).
- **Usuário percebe:** Cada janela abre com uma largura diferente, mesmo para formulários parecidos.
- **Evidência:** `src/components/premiacoes/PagamentosDialogs.tsx:118`; `src/pages/FinanceiroBancarioPage.tsx:294`; `src/components/recrutamento/DesempenhoVagasDialog.tsx:350`; `src/components/banco-horas/AlertaSaldoNegativoCard.tsx:210`. Contagem: 216 DialogContent+AlertDialogContent; 101 com max-w próprio fora de avaliacao
- **Destino:** Etapa E074

#### espa-17 · Alinhar as molduras Cascade, Treinamentos e Admissões à janela base

- **Padronização** · impacto médio · /treinamentos, /admissoes, /onboarding, /desligamentos
- **Problema:** As molduras animadas repetem à mão largura, padding, raio e véu, com valores diferentes entre si e da base.
- **Usuário percebe:** Umas janelas têm cantos de 16px e fundo desfocado; outras têm 12px e fundo só escurecido.
- **Evidência:** `src/components/ui/cascade-dialog.tsx:103`; `src/components/treinamentos/TreinamentosCascadeDialog.tsx:96`; `src/components/admissoes/KitOnboardingDialog.tsx:122`; `src/components/admissoes/DetalhesAdmissaoDialog.tsx:776`. Contagem: 10 linhas no aceite hoje
- **Correção sugerida:** Aplicar w-[calc(100%-2rem)] max-h-[90dvh] rounded-2xl border border-border shadow-elevated e padding p-4 sm:p-6. Larguras: 512/520/560 → modal-md, 460 → modal-sm, 1040 → modal-xl. Véu único bg-black/60 backdrop-blur-sm em todas as bases.
- **Ressalva da conferência:** Não usar p-4 sm:p-6 na base (anula p-0 dos usos). A moldura é usada em /avaliacao (NineBoxTalentosDialog): marcar área protegida. Testes a atualizar: NineBoxTalentosDialog.test:102/109 (max-w-[460px]) e AuditoriaEventoDialog.test:144 (.p-5) e 165 (sm:rounded-xl). Véu fica com cor-57. Depende de espa-14 e espa-16.
- **Destino:** Backlog

#### espa-18 · Alinhar as 6 janelas próprias de Avaliação à janela base

- **Padronização** · impacto médio · /avaliacao · **só pelo código**
- **Problema:** Seis janelas repetem a moldura à mão, em 480, 512 e 672px, com p-5 e sem margem no celular (Novo Ciclo mede 375px em tela de 375).
- **Usuário percebe:** No celular, as janelas de Avaliação encostam nas bordas da tela.
- **Evidência:** `src/components/avaliacao/NovoCicloDialog.tsx:159`; `src/components/avaliacao/PdiDetalheDialog.tsx:163`. Contagem: 6
- **Correção sugerida:** Só na linha da moldura: w-full → w-[calc(100%-2rem)], sm:rounded-lg → rounded-2xl; 480 → modal-sm, 512 → modal-md, 672 → modal-lg. Não tocar no conteúdo nem nas linhas-âncora do baseline protegido.
- **Ressalva da conferência:** Depende de espa-16. Exige autorização do dono por ser área protegida.
- **Destino:** Backlog

#### espa-19 · Dar 2 larguras nomeadas ao painel lateral e padding padrão

- **Padronização** · impacto baixo · /desligamentos, /contratos-gerados · **só pelo código**
- **Problema:** Os 4 painéis laterais usam 384, 512 e 576px, com p-5 na base e abertura de 500ms.
- **Usuário percebe:** Painéis de detalhe com larguras diferentes e abertura lenta.
- **Evidência:** `src/components/ui/sheet.tsx:26` e 35; `src/components/desligamentos/DesligamentoDetailSheet.tsx:400`. Contagem: 4 usos; aceite retorna 2 hoje
- **Correção sugerida:** Base: p-5 → p-6, gap-3 → gap-4, shadow-lg → shadow-elevated, duration-500/300 → duration-slow. Prop size: sm = max-w-sm (menu), lg = max-w-modal-md (detalhe). ContratosGeradosPage:481 e DesligamentoDetailSheet:400 → lg.
- **Ressalva da conferência:** As larguras não são 384/512/576: ContratosGerados:481 512px, DesligamentoDetailSheet:400 576px, PontoAdjustmentRequests:481 min(92vw,360px), data-table-toolbar:117 inferior. Incluir a rota /ponto. duration-slow depende de espa-5.
- **Destino:** Backlog

#### espa-20 · Reduzir 13 opacidades de borda a uma: border-border

- **Padronização** · impacto médio · todas
- **Problema:** A mesma cor de borda aparece em 13 transparências. A cheia, que é o padrão, é só 4% dos usos; em /30 e /20 a borda quase some.
- **Usuário percebe:** Contornos de cards ora aparecem, ora desaparecem, e fica difícil ver onde um bloco termina.
- **Evidência:** `src/pages/FaltasPage.tsx:211`; `src/components/premiacoes/AuditoriaTab.tsx:313`; `src/components/admissoes/GestaoCandidatos.tsx:466`. Contagem: 1.522 com opacidade em 13 níveis e 51 cheios, fora de testes e avaliacao
- **Destino:** Etapa E083

#### espa-21 · Usar um só nome para o raio de 12px e acertar botão pequeno, menus e abas

- **Padronização** · impacto baixo · todas · **só pelo código**
- **Problema:** rounded-xl e rounded-lg valem os mesmos 12px. O botão pequeno, o menu do Select, o Popover e as abas usam rounded-md (10px), fora da escala 8/12/16.
- **Usuário percebe:** Botão pequeno e botão normal lado a lado têm cantos levemente diferentes.
- **Evidência:** `src/components/ui/button.tsx:29`; `src/components/ui/select.tsx:50`; `src/components/ui/tabs.tsx:14`; `src/components/ui/data-table-toolbar.tsx:54`. Contagem: 1.180 rounded-xl fora de testes e avaliacao
- **Destino:** Mesmo defeito de comp-44, comp-48, comp-50, comp-34

#### espa-22 · Trocar raios arbitrários e de 24px pela escala 8/12/16

- **Padronização** · impacto baixo · /premiacoes, /pesquisas-clima, /horas-extras, /banco-horas, /treinamentos, /sst, /holerites
- **Problema:** Há raios escritos à mão de 1 a 40px e 27 usos de rounded-3xl (24px).
- **Usuário percebe:** Cards da mesma tela com cantos diferentes, como em SST, onde o cartão de conformidade é mais redondo que os indicadores acima.
- **Evidência:** `src/components/premiacoes/CampanhaTabela.tsx:532`; `src/pages/PesquisasClimaPage.tsx:484`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:76`. Contagem: 114 pelo aceite corrigido (27 rounded-3xl; [10px] 35, [14px] 17, [11px] 11, [9px] 9, [8px] 9)
- **Correção sugerida:** [8px], [9px] e [7px] → rounded-sm; [10px], [11px] e [12px] → rounded-lg; [14px], rounded-3xl e [2.5rem] → rounded-2xl. Em marcas de até 8px de lado (barras, pontos), manter rounded-xs.
- **Ressalva da conferência:** rounded-t-[2.5rem] de MobileQuickActions escapa do regex original. BancoHorasCabecalho.test:178/254 exige rounded-[10px]. Há mais alguns em arquivos .ts.
- **Destino:** Backlog

#### espa-23 · Reduzir as sombras a card, elevated e glow

- **Padronização** · impacto médio · /premiacoes, /treinamentos, /ponto, /sst, /provisoes, /passivo-trabalhista, /feriados
- **Problema:** Existem 90 sombras: a escala do Tailwind (xs a 2xl), brilhos escritos à mão e sombras com cor fixa que ignoram o tema.
- **Usuário percebe:** Botões e filtros brilham com intensidades diferentes e o destaque deixa de significar algo.
- **Evidência:** `src/components/premiacoes/AuditoriaTab.tsx:130`; `src/components/treinamentos/InscricoesSegmentos.tsx:26`; `src/components/ponto/PontoClockRegister.tsx:445`; `src/components/sst/SSTKPIs.tsx:45`; `src/pages/ProvisoesPage.tsx:183`. Contagem: 384 ocorrências fora de testes e avaliacao; 5 com cor fixa
- **Correção sugerida:** shadow-xs e shadow-sm → shadow-card (apagar em Card, Button e Input); shadow-md, lg, xl e 2xl em menu, janela ou painel → shadow-elevated; em botão → apagar. Brilho arbitrário de filtro ativo → shadow-glow no primário e nenhum nos demais. SSTKPIs: apagar a chave shadow.
- **Ressalva da conferência:** Esforço G. Depende de espa-1. SSTKPIs em parte já em cor-37. analyticsExportarAnimacao.test:140 cita shadow-xs. Não confundir com drop-shadow e text-shadow (TrainingCover, TurmaCard), que ficam.
- **Destino:** Backlog

#### espa-24 · Trocar 71 breakpoints de tela arbitrários por md, lg, xl e 2xl

- **Padronização** · impacto médio · /premiacoes, /ponto, /banco-horas, /treinamentos · **só pelo código**
- **Problema:** 20 larguras de quebra escritas à mão (de 360 a 1800px). Só a aba Auditoria de Premiações tem 7 pontos de quebra diferentes.
- **Usuário percebe:** Ao mudar a largura da janela, cada bloco se reorganiza em um momento; a 1366, a mesma tela mistura layout de notebook e de tablet.
- **Evidência:** `src/components/premiacoes/AuditoriaTab.tsx:742`; `src/components/ponto/PontoAdjustmentRequests.tsx:390`; `src/components/banco-horas/BancoHorasKpis.tsx:100`. Contagem: 71 em 13 arquivos
- **Correção sugerida:** min-[640px] → sm; [700px] → md; [980px], [1000px], [1024px], [1100px], [1120px] → lg; [1180px], [1200px], [1280px] → xl; [1400px] a [1600px] → 2xl; [1800px] → apagar. max-[N] → max-lg, max-xl ou max-2xl. Trocar também as media queries 1279/1439 de .audit-filter-secondary (index.css:494 e 500).
- **Ressalva da conferência:** Falta destino para min-[360px] (apagar) e para 1420/1440/1480 (2xl). Trocar 1400 por 2xl (1536) muda o layout em telas de 1440px: conferir também a 1440.
- **Destino:** Backlog

#### espa-25 · Trocar container queries arbitrárias de Treinamentos e Ponto pelas nomeadas

- **Padronização** · impacto baixo · /treinamentos, /ponto, /desligamentos · **só pelo código**
- **Problema:** 102 quebras por contêiner usam larguras soltas (430, 560, 620, 760, 900, 940, 980, 1120px e outras). Filtros irmãos mudam de layout em larguras diferentes.
- **Usuário percebe:** Entre as abas de Treinamentos, a barra de filtros quebra em pontos diferentes.
- **Evidência:** `src/components/treinamentos/CertificadosFiltros.tsx:59`. Contagem: 79 no alvo do aceite; 91 no total
- **Correção sugerida:** @[420px] e @[430px] → @md; @[560px] → @xl; @[620px] → @2xl; @[720px] e @[760px] → @3xl; @[900px] e @[940px] → @4xl; @[980px] → @5xl; @[1120px] → @6xl. Quebras abaixo de 320px podem ficar.
- **Ressalva da conferência:** Contagem 102 → 79. Falta destino para @min-[700px] (→ @2xl), inclusive o comentário de CentralAuditoriaTimeline:35.
- **Destino:** Backlog

#### espa-26 · Trocar medidas em pixel de Horas Extras pela escala

- **Padronização** · impacto médio · /horas-extras
- **Problema:** A tela foi montada com pixels soltos (5, 6, 7, 10, 13, 15px) e controles de 28, 29, 30, 31 e 38px de altura.
- **Usuário percebe:** Botões mais baixos que no resto do sistema; busca e seletores não alinham com o botão ao lado.
- **Evidência:** `src/components/horas-extras/AprovacoesPendentes.tsx:199`; `src/components/horas-extras/HistoricoSolicitacoes.tsx:162`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:76`. Contagem: 75 espaçamentos; 80 linhas pelo regex do aceite
- **Correção sugerida:** gap/padding: 5-7px → 1 ou 2, 8px → 2, 10-13px → 3, 14-15px → 4. Alturas: 28-31px → h-8; 38px → h-9; botão principal do cabeçalho → h-9. Atualizar os testes que exigem h-[31px], h-[29px] e min-h-[34px].
- **Ressalva da conferência:** Incluir AcoesDaLinha.tsx, FiltroSelectConteudo.tsx e horasExtrasComum.ts. O regex pega ícones de 12-15px: definir h-4 (ou h-3). Comentários também contam. Testes: AprovacoesPendentes:180/248, HistoricoSolicitacoes:282, horasExtrasComum:334, PadroesVisuaisSolicitacoes:117.
- **Destino:** Backlog

#### espa-27 · Trocar medidas em pixel de Banco de Horas pela escala

- **Padronização** · impacto médio · /banco-horas
- **Problema:** Mesmo padrão de Horas Extras: controles de 20, 22, 28, 32 e 34px e espaçamentos soltos.
- **Usuário percebe:** Os botões do topo e o Ver lista de 20px destoam das outras telas, e o Ver lista é difícil de tocar.
- **Evidência:** `src/components/banco-horas/FiltrosCabecalhoBancoHoras.tsx:73`; `src/components/banco-horas/BancoHorasKpis.tsx:396`. Contagem: 112 espaçamentos em 9 arquivos (73 linhas) e 8 linhas com altura de controle em px
- **Correção sugerida:** Mesmo de→para de Horas Extras. Alturas: 34px → h-9; 28 e 32px → h-8; 20 e 22px em controle → h-7 (alvo mínimo de 24px). Avatares ficam com size-6.
- **Ressalva da conferência:** Controles de 20/22px → h-8, não h-7 (fora do padrão e removido em espa-33/comp-45). BancoHorasCabecalho.test:178/254 exige h-[34px].
- **Destino:** Backlog

#### espa-28 · Levar as janelas de Recrutamento à escala de espaço

- **Padronização** · impacto baixo · /recrutamento · **só pelo código**
- **Problema:** NovaVagaDialog é o arquivo com mais espaçamentos fora da escala do sistema; DesempenhoVagasDialog é o terceiro.
- **Usuário percebe:** Campos e colunas com distâncias irregulares dentro da mesma janela.
- **Evidência:** `src/components/recrutamento/NovaVagaDialog.tsx:379`; `src/components/recrutamento/DesempenhoVagasDialog.tsx:116`. Contagem: 83 com os passos 1.5 (51 + 32); 45 pelo regex do aceite (25 + 20)
- **Correção sugerida:** 2.5 → 2 em ícone e texto, 3 em campo e célula; 3.5 → 4; 5 → 4 ou 6; 1.5 → 2 fora de selo e botão.
- **Ressalva da conferência:** Contagem 61 + 41 → 51 + 32. O aceite também acusa pl-9 (recuo do ícone): definir pl-10.
- **Destino:** Backlog

#### espa-29 · Levar auditoria de Admissões e painéis de Desligamentos à escala de espaço

- **Padronização** · impacto baixo · /admissoes, /desligamentos · **só pelo código**
- **Problema:** Três arquivos concentram 120 espaçamentos fora da escala, com 10, 14 e 20px.
- **Usuário percebe:** Trilhas de auditoria de módulos vizinhos têm respiros diferentes.
- **Evidência:** `src/components/admissoes/AuditoriaAdmissoesContent.tsx:657`; `src/components/desligamentos/DesligamentoDetailSheet.tsx:402`; `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:527`. Contagem: 85 (24 + 33 + 28); 43 pelo regex do aceite (10 + 19 + 14)
- **Correção sugerida:** gap-2.5 → gap-2 ou gap-3; px-5/pt-5/p-5 → 6; 3.5 → 4; 1.5 → 2 fora de selo e botão.
- **Ressalva da conferência:** Contagem 120 → 85. pl-9 em AuditoriaAdmissoesContent é recuo de ícone: definir pl-10.
- **Destino:** Backlog

#### espa-30 · Levar Auditoria de Premiações, Rescisão e Hierarquia à escala de espaço

- **Padronização** · impacto baixo · /premiacoes, /calculadora-rescisao, /colaboradores/:id · **só pelo código**
- **Problema:** Mais três concentradores de 10, 14 e 20px.
- **Usuário percebe:** Cartões da mesma tela com margens internas diferentes.
- **Evidência:** `src/components/calculadoraRescisao/ResultadoRescisao.tsx:286`; `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:178`; `src/components/premiacoes/AuditoriaTab.tsx:742`. Contagem: 73 (23 + 27 + 23); 34 pelo regex do aceite (10 + 8 + 16)
- **Correção sugerida:** p-5/px-5 → 6; py-3.5 → 4; space-y-5 → space-y-6; gap-2.5 → gap-2 ou gap-3.
- **Ressalva da conferência:** Contagem 98 → 73. A evidência AuditoriaTab:742 mostra ponto de quebra, não espaço: trocar. pl-9 em AuditoriaTab → pl-10.
- **Destino:** Backlog

#### espa-31 · Baixar busca e botões da barra de tabela de 44 para 36px

- **Padronização** · impacto médio · /auditoria, /cargos, /departamentos, /empresas, /locais-trabalho, /colaboradores, /exames, /epis, /medidas-disciplinares, /folha, /ferias, /beneficios
- **Problema:** DataTableToolbar fixa busca, filtros e botões em h-11 (44px); os filtros que as páginas colocam ao lado seguem os 36px padrão.
- **Usuário percebe:** Em Auditoria, a busca é 8px mais alta que os dois filtros ao lado e a linha fica desalinhada.
- **Evidência:** `src/components/ui/data-table-toolbar.tsx:54` e 82. Contagem: 8 linhas; 7 páginas e 2 contêineres
- **Destino:** Etapa E082

#### espa-32 · Uniformizar botões e campos de 44px nas páginas

- **Padronização** · impacto médio · /premiacoes, /colaboradores/novo, /colaboradores/editar/:id, /holerites, /recrutamento, /onboarding
- **Problema:** Páginas forçam h-11 ou h-10 no desktop ao lado de controles de 36px. O tamanho xl do botão também é 44px.
- **Usuário percebe:** Em Premiações, os botões do topo têm 44px e os campos do filtro logo abaixo têm 40px.
- **Evidência:** `src/pages/PremiacoesPage.tsx:472`; `src/pages/ColaboradorFormPage.tsx:169`; `src/pages/HoleritesPage.tsx:150`; `src/components/ui/button.tsx:31`. Contagem: 9 linhas h-11 nas 3 páginas do aceite; cerca de 35 Button no total (42/16 não confirmados)
- **Destino:** Etapa E075

#### espa-33 · Subir botões de 28px e alturas em pixel para 32px

- **Padronização** · impacto médio · /medidas-disciplinares, /ferias, /admissoes, /contratos-gerados, /turnos · **só pelo código**
- **Problema:** 162 botões usam h-7 (28px) e 35 usam h-6; há ainda alturas de 26, 30, 31, 34, 38 e 46px escritas à mão.
- **Usuário percebe:** Ícones de ação em tabela são pequenos e fáceis de errar, sobretudo no celular.
- **Evidência:** `src/components/medidas-disciplinares/MedidasTable.tsx:225`; `src/components/turnos/DialogoTurno.tsx:284`. Contagem: 144 h-7 e 31 h-6 em Button (busca multilinha, fora de avaliacao)
- **Destino:** Etapa E075

#### espa-34 · Fixar o padding dos cards em 24px, 16px no celular

- **Padronização** · impacto médio · /auditoria, /despesas, todas com Card · **só pelo código**
- **Problema:** O Card não reduz padding no celular e 43,6% dos CardContent trocam o valor por conta própria (p-3, p-4, p-5, p-8, pt-4).
- **Usuário percebe:** Cards vizinhos têm o texto começando em distâncias diferentes da borda.
- **Evidência:** `src/components/ui/card.tsx:66`; `src/pages/AuditoriaPage.tsx:293`; `src/pages/DespesasPage.tsx:205`. Contagem: 653 CardContent; 177 sem className; p-4 139, p-0 48, p-3 38, p-6 23, p-5 10, p-8 6; aceite acusa 78-79
- **Destino:** Etapa E078

#### espa-35 · Encurtar animações de entrada, página, menu e janela para até 250ms

- **Ajuste** · impacto alto · todas · **só pelo código**
- **Problema:** Cada Card entra com efeito elástico de 700ms, a troca de página leva 350ms (500ms com giro no Perfil), o menu lateral 500ms, a janela 900ms para abrir e 550ms mais 120ms por bloco para fechar.
- **Usuário percebe:** Em uso repetido o sistema parece lento: é preciso esperar a janela fechar e os cards pararem de se mexer.
- **Evidência:** `src/index.css:774`; `src/components/layout/PageTransition.tsx:29` e 40; `src/components/layout/MainLayout.tsx:50`; `src/components/ui/cascade-motion.ts:47` e 49. Contagem: 2 linhas no aceite (index.css:774, MainLayout:50)
- **Correção sugerida:** squash 0.7s elástico → 0.2s var(--ease-standard); PageTransition 0.35 → 0.2 com ease [0,0,0.2,1], e /perfil no perfil padrão; sidebar duration-500 ease-in-out → duration-base ease-standard. cascade-motion: OPEN 0.9 → 0.25, CLOSE 0.55 → 0.15, STAGGER 0.12 → 0.02. duration-300 → duration-slow em hover-glow e hover-lift. Ajustar testes que fixam os números.
- **Ressalva da conferência:** Duplicata PARCIAL: nave-20 cobre a cascata e nave-31 a troca de tela. Aqui restam squash, menu lateral e hover. Se a cascata ficar aqui, a conta não fecha: a saída do bloco segue em 0,28s e 7 blocos dão 0,55s; baixar também ITEM_DURATION_OUT para 0,1 e limitar o intervalo a 0,05. Afeta janelas de /avaliacao: marcar área protegida. O arquivo chama a entrada lenta de assinatura aprovada: avisar o dono. Testes: CascadeSaidaPerfis e NineBoxTalentosDialogSaidaRapida.
- **Destino:** Backlog

#### espa-36 · Centralizar formulários em max-w-4xl

- **Padronização** · impacto médio · /perfil, /importacao, /portal
- **Problema:** Meu Perfil fica em 672px colado à esquerda, Importação em 576px centralizada, Meus Dados em 672px à esquerda; Benefício já usa 896px centralizado.
- **Usuário percebe:** Em 1920, Meu Perfil deixa mais da metade da tela vazia à direita.
- **Evidência:** `src/pages/PerfilPage.tsx:236`; `src/pages/ImportacaoPage.tsx:76`; `src/components/portal/PortalMeusDadosTab.tsx:70`; `src/pages/BeneficioFormPage.tsx:112`. Contagem: 3 telas
- **Destino:** Etapa E107

#### espa-37 · Remover tetos de largura avulsos das telas de painel

- **Padronização** · impacto baixo · /dashboard, /design-system, /onboarding · **só pelo código**
- **Problema:** Dashboard trava em 1400px, Design System em 1200px e Onboarding em 1600px; as demais telas ocupam a largura toda.
- **Usuário percebe:** Em 1920, ao sair do Dashboard para outra tela, o conteúdo salta cerca de 100px para os lados.
- **Evidência:** `src/pages/DashboardPage.tsx:527`; `src/pages/DesignSystemPage.tsx:70`; `src/pages/OnboardingPage.tsx:608`. Contagem: 4 linhas em 3 telas
- **Correção sugerida:** Apagar max-w-[1400px] mx-auto e pb-10 no Dashboard, max-w-[1200px] mx-auto no Design System (space-y-10 → space-y-6) e a className do Onboarding.
- **Ressalva da conferência:** Em Onboarding o ganho a 1920 é de só ~16px: baixar a expectativa nessa tela.
- **Destino:** Backlog

#### espa-38 · Trocar alturas calculadas por subtração por uma altura que acompanhe a tela

- **Ajuste** · impacto médio · /contabilidade/canal, /assistente-ia · **só pelo código**
- **Problema:** As telas de conversa descontam 260 e 220px fixos do cabeçalho. Se ele quebra em duas linhas, a conta erra; 100vh também ignora a barra do navegador no celular.
- **Usuário percebe:** No celular, o campo de mensagem pode ficar abaixo da dobra e a tela ganha duas rolagens.
- **Evidência:** `src/pages/CanalContabilidadePage.tsx:193`; `src/pages/AssistenteIAPage.tsx:127`. Contagem: 2 telas
- **Correção sugerida:** Aplicar a altura só no desktop: h-[calc(100vh-260px)] → lg:h-[calc(100dvh-16rem)] lg:min-h-[480px]; h-[calc(100vh-220px)] min-h-[500px] → lg:h-[calc(100dvh-14rem)] lg:min-h-[480px]. No celular, painel de mensagens com h-[70dvh].
- **Ressalva da conferência:** No desktop continua sendo subtração fixa (256 e 224px): o ganho é no celular; ajustar título e problema. Existem mais 2 com 100vh-19rem fora do escopo (PipelineColumn:72, fixada em PipelineBoard.test:213, e KanbanColumn:76).
- **Destino:** Backlog

#### espa-39 · Remover definições duplicadas de texto numérico no CSS

- **Correção** · impacto baixo · todas · **só pelo código**
- **Problema:** .text-data e .text-numeric são definidas duas vezes, e --data-foreground duas vezes no tema escuro. A segunda vence sem aviso.
- **Usuário percebe:** Nada hoje; o risco é um ajuste futuro no lugar errado não ter efeito.
- **Evidência:** `src/index.css:391` e 444, 271, 284. Contagem: .text-data 2, .text-numeric 2, --data-foreground 2 no tema escuro (271 e 284)
- **Destino:** Etapa E044

### 9.4 Componentes e ícones (64)

#### comp-1 · Fixar o valor do MetricCard em text-data e torná-lo o KPI oficial

- **Padronização** · impacto médio · /dashboard, /dashboard-executivo · **só pelo código**
- **Problema:** O próprio componente oficial tem dois tamanhos: a variante padrão usa text-data (24px) e a compacta usa text-[21px]. Sem isso resolvido, migrar os outros KPIs espalha a divergência.
- **Usuário percebe:** O mesmo tipo de número aparece maior em uma tela e menor em outra.
- **Evidência:** `src/components/dashboard/MetricCard.tsx:232`. Contagem: 1 valor de KPI em 21px; 13 usos; o rg do aceite retorna 3 linhas (232, 339, 357)
- **Correção sugerida:** text-[21px] -> text-data na variante compacta. Aceitar linha de apoio e tom semântico por prop, para receber os KPIs dos achados seguintes.
- **Ressalva da conferência:** A troca do tamanho também está em tipo-19 (cita MetricCard:232): fazer uma vez só. Próprio deste achado: a linha de apoio por prop na variante compacta. A prop tone já existe (7 tons), não precisa ser criada. Rever MetricCard.test.tsx. A faixa compacta tem 58-68px de altura: conferir se o valor de 24px cabe.
- **Destino:** Backlog

#### comp-2 · Trocar os três KpiCard do dossiê do colaborador por MetricCard

- **Padronização** · impacto médio · /colaboradores/:id · **só pelo código**
- **Problema:** Documentos e Financeiro têm KpiCard idênticos copiados; Férias tem um terceiro. Todos usam valor de 18px, contra 24px do padrão, e círculos de ícone de 44 e 36px.
- **Usuário percebe:** Ao trocar de aba no mesmo colaborador, os cartões de resumo mudam de tamanho.
- **Evidência:** `src/components/colaborador-detalhes/DocumentosComplianceResumoTab.tsx:50`; `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx:150`; `src/components/colaborador-detalhes/FeriasResumoTab.tsx:258`. Contagem: 3 componentes, 12 cartões
- **Correção sugerida:** function KpiCard local -> MetricCard; valor text-lg -> text-data.
- **Ressalva da conferência:** O KpiCard de Férias tem aside, footer e sub que o MetricCard não tem: levar esse conteúdo antes de trocar, senão some informação. Depende de comp-1.
- **Destino:** Backlog

#### comp-3 · Unificar os KPIs gêmeos de EPIs, Medidas e Exames no MetricCard

- **Padronização** · impacto médio · /epis, /medidas-disciplinares, /exames
- **Problema:** EpiKPIs e MedidasKPIs repetem o mesmo desenho (ícone solto em cima, seis colunas, valor 24px em negrito 700, bordas coloridas). ExameKPIs repete o mesmo valor em negrito. Nenhum usa o componente oficial.
- **Usuário percebe:** Os indicadores dessas telas parecem de outro sistema quando comparados aos do Dashboard.
- **Evidência:** `src/components/epis/EpiKPIs.tsx:104`; `src/components/medidas-disciplinares/MedidasKPIs.tsx:95`; `src/components/exames/ExameKPIs.tsx:121`. Contagem: 3 (1 por arquivo)
- **Correção sugerida:** Card local -> MetricCard; text-2xl font-bold -> text-data; borda colorida -> border-border com tom só no ícone.
- **Ressalva da conferência:** Depende de comp-1.
- **Destino:** Backlog

#### comp-4 · Alinhar os KPIs centralizados de SST e Férias ao MetricCard

- **Padronização** · impacto médio · /sst, /ferias
- **Problema:** São os dois únicos blocos com ícone e número centralizados. SST ainda usa ícone em quadrado com degradê forte e faixa colorida no topo; o resto do sistema alinha à esquerda.
- **Usuário percebe:** SST e Férias mostram blocos altos e coloridos onde outras telas mostram um cartão baixo e discreto.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:66` e 69; `src/components/ferias/FeriasKPIs.tsx:44`. Contagem: 3 linhas no rg do aceite; 2 componentes
- **Correção sugerida:** Bloco centralizado com degradê -> MetricCard à esquerda; text-2xl font-bold -> text-data.
- **Ressalva da conferência:** O cartão de adequação de SSTKPIs:82 é outro bloco e fica fora. As 24 cores cruas do mesmo SSTKPIs são de cor-37: executar junto.
- **Destino:** Backlog

#### comp-5 · Trocar o KPI de 30px e cores cruas do Dashboard SST

- **Padronização** · impacto médio · /admin/sst/dashboard · **só pelo código**
- **Problema:** KpiCard local usa text-3xl font-bold (30px, 700), o maior valor junto com o de Recrutamento, e cores cruas text-orange-500 e text-emerald-500 em vez de tokens.
- **Usuário percebe:** Os doze números gritam mais que o restante do sistema e o verde não é o mesmo das outras telas.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:127` e 118. Contagem: 12 cartões; rg do aceite retorna 3 linhas
- **Destino:** Retirado da lista: coberto por E060 (KPI de 30 px). As cores cruas são duplicado de cor-42

#### comp-6 · Unificar os KPIs de Folha, Obrigações e Desligamentos no MetricCard

- **Padronização** · impacto médio · /folha, /obrigacoes-fiscais, /desligamentos
- **Problema:** Quatro desenhos no mesmo fluxo: Folha em 20px, Métricas da folha em 24px, Obrigações e Desligamentos em 18px. Folha e Obrigações têm faixa colorida no topo; Desligamentos não.
- **Usuário percebe:** Valores em reais do mesmo fechamento aparecem em tamanhos diferentes a cada tela.
- **Evidência:** `src/components/folha/FolhaKPIs.tsx:48`; `src/components/folha/MetricasFolhaDashboard.tsx:164`; `src/components/obrigacoes/ObrigacoesKPIs.tsx:31`; `src/components/desligamentos/DesligamentoKPIs.tsx:73`. Contagem: 4 linhas em 4 arquivos
- **Correção sugerida:** Cards locais -> MetricCard; text-lg, text-xl e text-2xl -> text-data.
- **Ressalva da conferência:** FolhaKPIs:48 também está em tipo-19 e o degradê do arquivo em cor-51: executar junto. Em Desligamentos, usar a prop dense do MetricCard, criada para essa faixa.
- **Destino:** Backlog

#### comp-7 · Extrair os KPIs escritos direto em Relatórios e Workflows para MetricCard

- **Padronização** · impacto médio · /relatorios, /workflows
- **Problema:** As duas telas montam o cartão dentro do map da página: valor de 20px em Relatórios e 18px em Workflows, ambos com ícone em quadrado de degradê e rótulo de 10px.
- **Usuário percebe:** Os cartões do topo têm texto miúdo e ícone colorido diferente dos do Dashboard.
- **Evidência:** `src/components/relatorios/RelatoriosAnalyticsTab.tsx:88`; `src/pages/WorkflowsPage.tsx:205`. Contagem: 2 blocos, 9 cartões (4+5); 0 MetricCard
- **Correção sugerida:** Card e div locais -> MetricCard; valor -> text-data.
- **Ressalva da conferência:** RelatoriosAnalyticsTab:88 também está em tipo-19. O aceite original tem uma parte sem comando.
- **Destino:** Backlog

#### comp-8 · Levar os KPIs soltos de Descontos, Programação de Férias, Idempotência e Saúde do Sistema ao MetricCard

- **Padronização** · impacto médio · /descontos, /ferias/programacao, /admin/idempotencia, /seguranca · **só pelo código**
- **Problema:** Quatro telas têm cartão próprio com valor em 20 ou 24px, ícone ora à direita, ora à esquerda, ora ausente, e raio e padding próprios.
- **Usuário percebe:** Cada tela de apoio parece ter sido feita por uma pessoa diferente.
- **Evidência:** `src/components/descontos/FinancialSummaryCards.tsx:26`; `src/pages/FeriasProgramacaoPage.tsx:147`; `src/pages/AdminIdempotenciaPage.tsx:181`; `src/components/seguranca/SaudeSistemaPanel.tsx:54`. Contagem: 3 funções locais mais 1 CardTitle; 12 usos das funções
- **Correção sugerida:** KpiCard, StatCard, Indicador e CardTitle como valor -> MetricCard.
- **Ressalva da conferência:** O aceite não cobre FinancialSummaryCards, que usa CardTitle. AdminIdempotenciaPage:181 também está em tipo-19.
- **Destino:** Backlog

#### comp-9 · Reduzir a um só os três KPIs de Recrutamento

- **Padronização** · impacto médio · /recrutamento · **só pelo código**
- **Problema:** O módulo tem três desenhos: valor de 30px em Analytics, 17px em Indicadores e um cartão de 60px de altura no diálogo de desempenho.
- **Usuário percebe:** No mesmo painel, um número ocupa quase o dobro do tamanho do vizinho sem ser mais importante.
- **Evidência:** `src/components/recrutamento/AnalyticsRecrutamento.tsx:142`; `src/components/recrutamento/AnalyticsIndicadores.tsx:75`. Contagem: 2 linhas no rg; 3 componentes
- **Correção sugerida:** KpiCard, bloco de Indicadores e KpiDesempenho -> MetricCard; text-[30px] e text-[17px] -> text-data.
- **Ressalva da conferência:** O aceite não cobre KpiDesempenho.
- **Destino:** Backlog

#### comp-10 · Padronizar os KPIs de Contratos e remover verde e âmbar crus

- **Padronização** · impacto médio · /contratos-gerados, /configuracoes/contratos-templates · **só pelo código**
- **Problema:** Três desenhos: Contratos Gerados usa título de card a 30px, Contratos Vencendo usa caixa própria e Assinaturas usa divs com emerald e amber fixos.
- **Usuário percebe:** As telas de contratos têm números grandes demais e cores que não batem com o resto.
- **Evidência:** `src/pages/ContratosGeradosPage.tsx:276`; `src/components/contratos/ContratosAssinaturaKPICard.tsx:63` e 71; `src/components/contratos/ContratosVencendoPanel.tsx:190`. Contagem: 8 linhas no rg do aceite
- **Correção sugerida:** Blocos locais -> MetricCard; emerald-600 -> success; amber-600 -> warning; text-3xl -> text-data.
- **Ressalva da conferência:** Sobrepõe tipo-16 (30px) e cor-47 (emerald/amber): executar uma vez. Texto de estado usa success-text e warning-text de E043, não success/warning puros.
- **Destino:** Backlog

#### comp-11 · Unificar os KPIs de Ponto e Jornada, hoje em 20, 21 e 22px

- **Padronização** · impacto médio · /banco-horas, /horas-extras, /ponto, /turnos
- **Problema:** Banco de Horas, Horas Extras, Central de Auditoria e Turnos usam 20, 21, 22 e 20px, com caixas e ícones de tamanhos próprios. A diferença de 1px não comunica nada.
- **Usuário percebe:** Ao navegar entre telas de jornada, os cartões mudam levemente de tamanho e posição.
- **Evidência:** `src/components/banco-horas/BancoHorasKpis.tsx:120`; `src/components/horas-extras/HorasExtrasKpis.tsx:90`; `src/components/ponto/CentralAuditoriaKpis.tsx:108`; `src/components/turnos/TurnosKpiCards.tsx:124`. Contagem: 3 linhas no rg do aceite; Turnos fica fora dele
- **Correção sugerida:** Valores arbitrários -> text-data; caixas locais -> MetricCard.
- **Ressalva da conferência:** Os 4 valores também estão em tipo-19; o próprio daqui é trocar a caixa por MetricCard. Incluir Turnos no aceite.
- **Destino:** Backlog

#### comp-12 · Unificar os KPIs de Premiações, Pesquisas e Treinamentos

- **Padronização** · impacto médio · /premiacoes, /pesquisas-clima, /treinamentos
- **Problema:** Quatro indicadores com valor de 21, 24 e 26px e raios próprios de 12 e 14px. Todos seguem a mesma estrutura do MetricCard, mas são cópias.
- **Usuário percebe:** Os cartões do topo dessas três telas têm cantos e números ligeiramente diferentes entre si.
- **Evidência:** `src/components/premiacoes/IndicadorPremiacoes.tsx:75`; `src/components/premiacoes/RewardsSimulator.tsx:297`; `src/components/treinamentos/TreinamentosKpis.tsx:83`; `src/components/pesquisas/IndicadorPesquisa.tsx:97`. Contagem: 3 linhas no rg do aceite
- **Correção sugerida:** Componentes locais -> MetricCard; text-[21px], text-[24px] e text-[26px] -> text-data; raio -> rounded-2xl.
- **Ressalva da conferência:** RewardsSimulator:297 e TreinamentosKpis:83 também estão em tipo-19. O aceite não prova a migração.
- **Destino:** Backlog

#### comp-13 · Criar um único selo de variação para os KPIs

- **Padronização** · impacto baixo · /banco-horas, /ponto, /recrutamento, /turnos · **só pelo código**
- **Problema:** O selo de alta ou queda contra o período anterior foi escrito quatro vezes: dois SeloVariacao com o mesmo nome, um VariacaoKpi e um Tendencia em Turnos.
- **Usuário percebe:** A seta de alta ou queda e o texto de comparação mudam de aparência de tela para tela.
- **Evidência:** `src/components/banco-horas/BancoHorasKpis.tsx:145`; `src/components/ponto/CentralAuditoriaKpis.tsx:120`; `src/components/recrutamento/AnalyticsVariacao.tsx:33`. Contagem: 4 implementações; o rg do aceite dá 3 porque não inclui Tendencia
- **Correção sugerida:** Funções locais -> um SeloVariacao em src/components/ui, com prop inverter e estado sem base.
- **Ressalva da conferência:** Incluir Tendencia no aceite. O MetricCard já desenha selo em trend: reutilizar o componente novo ali.
- **Destino:** Backlog

#### comp-14 · Unificar os três selos de status de Treinamentos em StatusBadge

- **Padronização** · impacto médio · /treinamentos · **só pelo código**
- **Problema:** Status de treinamento, certificado e inscrição têm 24, 22 e 23px de altura e textos de 10,5 e 9,5px. São três componentes do mesmo módulo, fora do StatusBadge oficial.
- **Usuário percebe:** Os selos das abas Treinamentos, Inscrições e Certificados têm alturas diferentes.
- **Evidência:** `src/components/treinamentos/TreinamentoBadges.tsx:55`; `src/components/treinamentos/CertificadoStatusBadge.tsx:48`; `src/components/treinamentos/InscricaoStatusBadge.tsx:39`. Contagem: 3 componentes; 2 linhas no rg do aceite
- **Correção sugerida:** Spans próprios -> StatusBadge com rótulo e tom por prop; altura única h-6.
- **Ressalva da conferência:** StatusBadge não tem prop de rótulo nem de tom (só status, variant, size, pulse) nem altura fixa: este achado precisa criar label e tom e declarar src/components/ui/status-badge.tsx. comp-15, comp-16 e comp-62 dependem dele. O size sm usa text-[10px] e precisa ir a 12px.
- **Destino:** Backlog

#### comp-15 · Eliminar StatusBadge homônimos de Desligamentos e Arquivos Fiscais

- **Padronização** · impacto médio · /desligamentos, /ponto, /onboarding · **só pelo código**
- **Problema:** Dois componentes locais se chamam StatusBadge, como o oficial, mas têm outra aparência: contorno sem ponto. OnboardingCard ainda cria StatusPill sem fundo.
- **Usuário percebe:** Status aparece ora com ponto colorido, ora com contorno, ora só com texto colorido.
- **Evidência:** `src/components/ui/status-badge.tsx:35`; `src/components/desligamentos/DesligamentoStatusBadge.tsx:10`; `src/components/ponto/ArquivosFiscaisPanel.tsx:26`. Contagem: 3 function StatusBadge (1 oficial) e 1 StatusPill com 3 usos
- **Correção sugerida:** StatusBadge e StatusPill locais -> StatusBadge de src/components/ui com tom por prop.
- **Ressalva da conferência:** Depende das props label e tom de comp-14. O aceite não cobre StatusPill.
- **Destino:** Backlog

#### comp-16 · Centralizar os mapas statusColors no StatusBadge

- **Padronização** · impacto médio · /obrigacoes-fiscais, /despesas, /afastamentos, /contabilidade/canal, /lgpd, /canal-etica, /admin/sst/agendamentos · **só pelo código**
- **Problema:** Nove telas declaram o próprio statusColors ou statusColor. Obrigações Fiscais tem três mapas em três abas. Uns devolvem classe, outros variante de Badge, então o mesmo status pode sair com cores diferentes.
- **Usuário percebe:** Pendente é laranja em uma tela e cinza em outra.
- **Evidência:** `src/components/obrigacoes/DeclaracoesTable.tsx:9`; `src/components/obrigacoes/GuiasTable.tsx:20`; `src/pages/DespesasPage.tsx:37`; `src/pages/AdminAgendamentoExamesPage.tsx:237`. Contagem: 10 linhas, 9 a migrar
- **Destino:** Etapa E142

#### comp-17 · Criar a célula de vazio e aplicá-la nas 72 tabelas com texto solto

- **Padronização** · impacto médio · /ferias, /beneficios, /descontos, /epis, /exames · **só pelo código**
- **Problema:** Tabelas sem registro escrevem o aviso direto na célula, com respiro de 32, 48 ou 64px, itálico em algumas e sem ícone nem ação na maioria. O EmptyState oficial não é usado ali.
- **Usuário percebe:** Quando não há dados, cada tabela mostra um aviso diferente, às vezes só uma frase cinza perdida.
- **Evidência:** `src/components/ferias/GerenciamentoPeriodos.tsx:232`; `src/components/beneficios/BeneficioHistorico.tsx:90`. Contagem: 72 no total; 71 em 49 arquivos fora de avaliacao (py-8 50, py-12 17, py-16 4)
- **Destino:** Etapa E121

#### comp-18 · Trocar os 11 estados vazios locais pelo EmptyState

- **Padronização** · impacto médio · /admissoes, /onboarding, /treinamentos, /recrutamento, /ponto, /admin/operacao · **só pelo código**
- **Problema:** Onze componentes locais fazem o papel do EmptyState, um deles com o mesmo nome. Cada um tem ícone, respiro e texto próprios.
- **Usuário percebe:** Lista vazia ora tem ícone e botão, ora só texto.
- **Evidência:** `src/pages/AdminOperacaoPage.tsx:90`; `src/components/admissoes/AdmissoesDashboard.tsx:592`; `src/components/treinamentos/CertificadosPainel.tsx:116`. Contagem: 10 funções fora de ui (não 11)
- **Correção sugerida:** Funções locais -> EmptyState, EmptyList ou EmptySearch de src/components/ui/empty-state.tsx.
- **Ressalva da conferência:** Contagem: 10 funções em 10 arquivos. Preservar os botões de limpar filtro (onLimpar).
- **Destino:** Backlog

#### comp-19 · Usar EstadoErroConsulta nos erros próprios de Treinamentos, Onboarding e Relógios

- **Padronização** · impacto médio · /treinamentos, /onboarding, /ponto · **só pelo código**
- **Problema:** Sete blocos de falha de carregamento foram feitos à mão, quando EstadoErroConsulta já atende 28 arquivos.
- **Usuário percebe:** Quando a conexão falha, o aviso e o botão de tentar de novo mudam de lugar e de texto.
- **Evidência:** `src/components/treinamentos/TreinamentosTabela.tsx:292`; `src/components/ponto/relogio/RelogiosPanel.tsx:89`. Contagem: 7 funções; 3 com o nome exato EstadoErro
- **Correção sugerida:** EstadoErro local -> EstadoErroConsulta com onRetry.
- **Ressalva da conferência:** A prop se chama onTentarNovamente, não onRetry. Usar variante compacto dentro de aba ou card. O aceite só pega 3 de 7.
- **Destino:** Backlog

#### comp-20 · Trocar Loader2 girando direto pelo Spinner

- **Padronização** · impacto médio · /esocial, /login, /contratacao, /folha, /ferias · **só pelo código**
- **Problema:** 154 lugares montam o carregando com Loader2 e animate-spin, cada um com tamanho e opacidade próprios. O MfaGate usa 40px a 20% de opacidade.
- **Usuário percebe:** O sinal de carregando muda de tamanho e intensidade; no acesso ele quase não aparece.
- **Evidência:** `src/components/MfaGate.tsx:41`. Contagem: 146 linhas fora de ui (153 no total); 214 linhas com Spinner
- **Correção sugerida:** &lt;Loader2 className="... animate-spin" /> -> &lt;Spinner size="sm|md|lg" />. RefreshCw girando em Atualizar permanece.
- **Ressalva da conferência:** Risco omitido: Spinner fixa text-primary (spinner.tsx:20) e 112 dos Loader2 estão em botões; no botão limão o ícone sumiria. Passar className="text-current" em botão ou tornar a cor herdada. Botão em envio também é tratado por esta-13 (MutationButton). Risco B -> M.
- **Destino:** Backlog

#### comp-21 · Levar a base do Dialog ao raio de 16px e a tamanhos do padrão

- **Padronização** · impacto alto · todas as telas com diálogo · **só pelo código**
- **Problema:** A base tem raio rounded-lg, título em 17px e descrição em 13px, tamanhos fora da escala. Por isso 45 diálogos sobrescrevem o raio e 34 o título.
- **Usuário percebe:** Janelas abrem com cantos e títulos diferentes: um título chega a 24px em negrito com degradê.
- **Evidência:** `src/components/ui/dialog.tsx:28` e 57; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:119`. Contagem: 193 DialogContent, 45 com raio próprio; 34 de 233 títulos com tamanho próprio (25 fora de avaliacao)
- **Destino:** Etapa E073

#### comp-22 · Reduzir as 17 larguras de diálogo a quatro tamanhos por prop

- **Padronização** · impacto médio · todas as telas com diálogo · **só pelo código**
- **Problema:** DialogContent recebe 17 larguras máximas diferentes na className, incluindo 380, 440, 500, 520, 560 e 600px, além da base de 460px.
- **Usuário percebe:** Janelas de tarefa parecida abrem em larguras diferentes sem motivo.
- **Evidência:** `src/components/ui/dialog.tsx:28`. Contagem: 101 usos em 88 arquivos
- **Destino:** Etapa E074

#### comp-23 · Trocar confirmações montadas à mão por ConfirmDialog

- **Padronização** · impacto médio · /convenios, /seguros-vida, /premiacoes, /recrutamento, /movimentacoes, /governanca-dados, /admin/sst/extintores, /descontos, /horas-extras · **só pelo código**
- **Problema:** 22 confirmações montam AlertDialog peça por peça, com textos e cores de botão próprios. ConfirmDialog já resolve isso em 64 arquivos, com trava de envio e botão vermelho automático.
- **Usuário percebe:** Ao excluir, o botão de confirmar às vezes não é vermelho e o texto muda de estilo.
- **Evidência:** `src/pages/ConveniosPage.tsx:524`; `src/pages/SegurosVidaPage.tsx:880`; `src/pages/PremiacoesPage.tsx:870`. Contagem: 25 linhas com AlertDialogTitle fora de ui, contando testes e avaliacao; 65 arquivos com ConfirmDialog
- **Destino:** Mesmo defeito de esta-10

#### comp-24 · Migrar as 18 tabelas HTML cruas para Table

- **Padronização** · impacto médio · /calculadora-rescisao, /passivo-trabalhista, /recrutamento, /admin/sst/cat, /sst, /premiacoes, /turnos, /esocial, /admin/telemetria, /medidas-disciplinares/analytics · **só pelo código**
- **Problema:** 18 tabelas usam &lt;table> direto, com cabeçalho, linha e texto próprios. Ficam sem o hover, a rolagem e o alinhamento do componente.
- **Usuário percebe:** Algumas tabelas têm linhas mais apertadas e cabeçalho diferente das demais.
- **Evidência:** `src/pages/AdminCatPage.tsx:434`; `src/components/recrutamento/TabelaCandidatos.tsx:77`; `src/components/calculadoraRescisao/ResultadoRescisao.tsx:203`. Contagem: 20 linhas no rg, sendo 18 tabelas e 2 comentários; 15 arquivos
- **Correção sugerida:** table, thead, tr, th e td -> Table, TableHeader, TableRow, TableHead e TableCell; colunas de número com tabular-nums. O mapa de calor de MedidasAnalyticsPage:570 pode ficar.
- **Ressalva da conferência:** ListaEscalas:110 usa table cru de propósito: o Table embrulha em div overflow-auto e desativa o cabeçalho sticky (comentário nas linhas 30-31). DesempenhoVagasDialog:547 também tem thead sticky. Manter as duas, ou dar antes ao Table um modo sem invólucro. Rodar os testes dessas tabelas.
- **Destino:** Backlog

#### comp-25 · Baixar o cabeçalho base da tabela para 40px e remover alturas avulsas

- **Padronização** · impacto médio · /turnos, /ponto, /colaboradores/:id · **só pelo código**
- **Problema:** O TableHead base mede 48px e dez arquivos o sobrescrevem com 24, 28, 32 e 40px. O cabeçalho fica tão alto quanto a linha de dados.
- **Usuário percebe:** O topo das tabelas varia de fino a grosso e rouba espaço das linhas.
- **Evidência:** `src/components/ui/table.tsx:1`; `src/components/turnos/DialogoGerenciarTurnos.tsx:139`; `src/components/ponto/PontoGeoRegistros.tsx:154`. Contagem: 53 de 998 (46 fora de avaliacao)
- **Destino:** Etapa E081

#### comp-26 · Trocar os 12 selects nativos pelo Select do sistema

- **Padronização** · impacto médio · /integracoes, /ponto, /premiacoes, /configuracoes, /workflows
- **Problema:** Doze listas usam o select do navegador, com alturas de 32 e 40px ou sem borda, e texto de 10 a 14px. O menu abre com a aparência do sistema operacional.
- **Usuário percebe:** Em Premiações o filtro de período abre uma lista branca do navegador, diferente das vizinhas.
- **Evidência:** `src/components/integracoes/ConfigPanels.tsx:734`; `src/components/ponto/GestaoRegistrosPonto.tsx:253`; `src/components/premiacoes/PainelAuditoriaRoi.tsx:85`; `src/pages/PremiacoesPage.tsx:453`. Contagem: 12 (Premiações 1, PainelRoi 3, ConfigPanels 1, AuditLog 1, NodeInspector 4, GestaoRegistros 2)
- **Correção sugerida:** &lt;select> -> Select, SelectTrigger e SelectItem com h-9 rounded-lg text-control da base.
- **Ressalva da conferência:** Risco: o Select do Radix não aceita item com value vazio, e PremiacoesPage:463 usa option value="" (Todos os Períodos): mapear para um valor como 'todos'.
- **Destino:** Backlog

#### comp-27 · Trocar checkbox e radio nativos pelos componentes do sistema

- **Padronização** · impacto médio · /jornadas, /ponto, /beneficios/novo, /canal-etica, /admin/sst/cat, /admin/ponto/divergencias, /admin/sst/agendamentos, /assinar-contrato/:token, /colaboradores/:id · **só pelo código**
- **Problema:** 16 caixas de marcar e 1 opção única usam o input do navegador, algumas com borda cinza fixa, enquanto Checkbox existe e tem 37 usos.
- **Usuário percebe:** Caixinhas azuis ou brancas do navegador aparecem no meio de formulários escuros.
- **Evidência:** `src/components/ponto/GestaoRegistrosPonto.tsx:423`; `src/pages/AdminCatPage.tsx:379`; `src/pages/AssinarContratoPage.tsx:379`. Contagem: 17 linhas; 37 usos de Checkbox
- **Correção sugerida:** input checkbox -> Checkbox com checked e onCheckedChange; radio -> RadioGroup; com react-hook-form, usar Controller.
- **Ressalva da conferência:** AdminCatPage e BeneficioFormPage usam register: exigem Controller. BeneficioFormPage também aparece em aces-42; fazer uma vez.
- **Destino:** Backlog

#### comp-28 · Usar Input no seletor de mês de Provisões

- **Ajuste** · impacto baixo · /provisoes · **só pelo código**
- **Problema:** A competência usa input cru com padding próprio, sem altura definida. Os outros sete campos de mês usam Input.
- **Usuário percebe:** O campo de mês não alinha com o botão ao lado.
- **Evidência:** `src/pages/ProvisoesPage.tsx:289`. Contagem: 1
- **Correção sugerida:** &lt;input type="month"> -> &lt;Input type="month"> sem className de borda e padding.
- **Destino:** Backlog

#### comp-29 · Unificar o seletor de filtro com rótulo embutido

- **Padronização** · impacto médio · /admissoes, /desligamentos, /ponto, /recrutamento, /treinamentos, /horas-extras
- **Problema:** FiltroSelect foi escrito seis vezes, mais CampoFiltro em Vagas. As alturas do gatilho são 24, 36, 40 e 44px e o rótulo vai de 8 a 10px.
- **Usuário percebe:** A barra de filtros fica mais alta ou mais baixa a cada tela, com rótulo minúsculo em algumas.
- **Evidência:** `src/components/treinamentos/treinamentosFiltrosComum.tsx:43`; `src/components/desligamentos/DesligamentoFilters.tsx:74`; `src/components/ponto/CentralAuditoriaFiltros.tsx:75`; `src/components/recrutamento/CandidatosPainel.tsx:398`. Contagem: 7 implementações, 42 usos
- **Correção sugerida:** Funções locais -> um FiltroSelect em src/components/ui: h-10 rounded-lg, rótulo text-caption, valor text-control.
- **Ressalva da conferência:** O padrão-alvo para campo é h-9, com h-10 só para destaque: usar h-9 rounded-lg, igual à busca da mesma linha, e h-11 no toque.
- **Destino:** Backlog

#### comp-30 · Baixar a barra de ferramentas de tabela de 44 para 36px

- **Padronização** · impacto médio · /rubricas, /cargos, /departamentos, /lgpd, /promo-brindes, /exames · **só pelo código**
- **Problema:** DataTableToolbar força h-11 rounded-xl nos campos e botões, enquanto Input e Select base são h-9 rounded-lg.
- **Usuário percebe:** Busca e filtros acima da tabela são mais altos e arredondados que os campos do resto do sistema.
- **Evidência:** `src/components/ui/data-table-toolbar.tsx:54` e 82. Contagem: 10 linhas no rg do aceite (8 com h-11)
- **Destino:** Etapa E082

#### comp-31 · Adotar SearchInput nas 43 buscas montadas à mão

- **Padronização** · impacto médio · /desligamentos, /treinamentos, /folha, /documentos, /organograma, /assinaturas, /afastamentos, /recrutamento
- **Problema:** 43 arquivos posicionam a lupa sobre um Input e repetem altura, raio e recuo. São 19 combinações, de 30 a 44px, e oito refazem também o botão de limpar.
- **Usuário percebe:** A busca muda de altura e só algumas têm o X para limpar.
- **Evidência:** `src/components/ui/search-input.tsx:46`; `src/components/ponto/GestaoRegistrosPonto.tsx:315`; `src/components/treinamentos/CertificadosFiltros.tsx:74`. Contagem: 42 arquivos fora de ui e avaliacao com busca multilinha; o rg do aceite acha 33
- **Correção sugerida:** div relativa com Search, Input e botão X -> SearchInput value onChange, com limpar embutido. Não alterar avaliacao/TodosCiclosTable.
- **Ressalva da conferência:** O aceite sem -U ignora 9 casos. SearchInput não repassa aria-label (é de aces-15): fazer antes, para não perder nome acessível já existente. onChange entrega texto, não evento.
- **Destino:** Backlog

#### comp-32 · Unificar as pílulas de filtro no FilterChip

- **Padronização** · impacto médio · /treinamentos, /premiacoes, /pesquisas-clima, /onboarding, /ponto · **só pelo código**
- **Problema:** Filtros por situação têm 32, 34, 36 e 38px de altura e textos entre 10 e 12px. O FilterChip já tem variantes, mas Certificados, Inscrições, Pesquisas e a Auditoria de Premiações criaram as suas.
- **Usuário percebe:** A faixa de filtros coloridos muda de altura entre as abas do mesmo módulo.
- **Evidência:** `src/components/ui/filter-chip.tsx:285`; `src/components/treinamentos/CertificadosSegmentos.tsx:93`; `src/components/premiacoes/AuditoriaTab.tsx:757`; `src/components/pesquisas/PilulaFiltroPesquisa.tsx:52`. Contagem: 3 linhas com 34 ou 38px nas pílulas
- **Correção sugerida:** Pílulas locais -> FilterChip variante brilho; altura única h-8, rounded-full, text-caption. ColoredFilterChip fica, por morar na área protegida.
- **Ressalva da conferência:** A variante compacto é usada em 15 ou mais arquivos (LGPD, Governança, Papéis, Ponto): ampliar as rotas. Subir o texto de 11 e 11,5px para text-caption. Atualizar os testes de filter-chip e PilulaFiltroPesquisa.
- **Destino:** Backlog

#### comp-33 · Igualar as pílulas de etapa de Admissões e Desligamentos

- **Padronização** · impacto médio · /admissoes, /desligamentos · **só pelo código**
- **Problema:** EtapaPills existe duas vezes e o ativo é diferente: preenchido de verde-limão em Admissões, só tingido em Desligamentos.
- **Usuário percebe:** O filtro selecionado é óbvio em Admissões e discreto em Desligamentos.
- **Evidência:** `src/components/admissoes/GestaoCandidatos.tsx:561`; `src/components/desligamentos/GestaoDesligamentos.tsx:210`. Contagem: 2
- **Correção sugerida:** EtapaPills locais -> FilterChip variante padrao, ativo bg-primary text-primary-foreground.
- **Destino:** Backlog

#### comp-34 · Corrigir raio e altura na base das abas e apagar as sobrescritas

- **Padronização** · impacto médio · /sst, /integracoes, /ferias, /admissoes, /configuracoes
- **Problema:** A base usa trilho rounded-md e aba rounded-xs, menores que qualquer controle. Por isso 38 de 55 trilhos trocam raio, altura ou fundo, com alturas de 32, 40 e 48px.
- **Usuário percebe:** O mesmo grupo de abas aparece mais alto, mais quadrado ou sem fundo conforme a tela.
- **Evidência:** `src/components/ui/tabs.tsx:14` e 29; `src/components/integracoes/ConfigPanels.tsx:136`; `src/components/ferias/FeriasAuditTimeline.tsx:104`. Contagem: 38 de 55 TabsList; 109 de 177 gatilhos com raio próprio
- **Destino:** Etapa E080

#### comp-35 · Adotar AppPagination como única paginação

- **Padronização** · impacto médio · /rubricas, /lgpd, /canal-etica, /exames, /promo-brindes, /recrutamento, /premiacoes, /ponto · **só pelo código**
- **Problema:** Convivem AppPagination, DataTablePagination e três paginações próprias. A segunda tem botões de 32px e sombra verde fixa em código; a oficial usa 28px.
- **Usuário percebe:** O rodapé da tabela muda de lado, tamanho e quantidade de números entre telas.
- **Evidência:** `src/components/ui/data-table-pagination.tsx:69`; `src/components/recrutamento/CandidatosPainel.tsx:495`; `src/components/premiacoes/AuditoriaTab.tsx:401`. Contagem: 8 + 3
- **Correção sugerida:** DataTablePagination passa a compor AppPagination, sem mudar as props dos 8 usos; as próprias -> AppPagination.
- **Ressalva da conferência:** O aceite acusa falso: Paginacao de GestaoCandidatos e GestaoDesligamentos já usam AppPagination, e a sombra de AuditoriaTab:811 é de um botão, travada por AuditoriaTab.test:208. Manter o 'não mostrar quando cabe em uma página' do DataTablePagination.
- **Destino:** Backlog

#### comp-36 · Usar um só texto na paginação

- **Padronização** · impacto baixo · /treinamentos, /admissoes, /onboarding, /recrutamento, /premiacoes · **só pelo código**
- **Problema:** A paginação oficial diz Linhas por página, mas Treinamentos, Recrutamento e Premiações trocam para Itens por página. Admissões e Onboarding dizem Exibindo onde o resto diz Mostrando.
- **Usuário percebe:** O mesmo rodapé usa palavras diferentes em cada módulo.
- **Evidência:** `src/components/ui/app-pagination.tsx:51`; `src/components/treinamentos/TreinamentosTabela.tsx:272`; `src/components/admissoes/GestaoCandidatos.tsx:1103`. Contagem: 7 rótulos fora de avaliacao e 3 Exibindo
- **Correção sugerida:** Itens por página -> Linhas por página, removendo a prop; Exibindo -> Mostrando. Não alterar avaliacao/MetasOKRsTab.
- **Ressalva da conferência:** O aceite não cobre AuditoriaTab:425/428 nem CandidatosPainel:586/589. GestaoCandidatos.test e AuditoriaAdmissoesContent.test esperam 'Exibindo' e precisam mudar.
- **Destino:** Backlog

#### comp-37 · Trocar os avatares locais por UserAvatar

- **Padronização** · impacto médio · /admissoes, /onboarding, /recrutamento, /desligamentos, /treinamentos, /ferias · **só pelo código**
- **Problema:** Nove componentes locais fazem avatar de iniciais. AvatarIniciais foi copiado quatro vezes. As cores seguem regras próprias: fixas em verde em Candidatos e em vermelho em Desligamentos, sorteadas nas demais.
- **Usuário percebe:** A mesma pessoa aparece com cor e tamanho de avatar diferentes em cada módulo.
- **Evidência:** `src/components/admissoes/KanbanCard.tsx:131`; `src/components/recrutamento/PipelineCard.tsx:49`; `src/components/admissoes/GestaoCandidatos.tsx:294`; `src/components/desligamentos/GestaoDesligamentos.tsx:109`. Contagem: 8 no rg do aceite
- **Correção sugerida:** Componentes locais -> UserAvatar name imageUrl size; h-6 -> prop size="xs", h-8 -> size="sm".
- **Ressalva da conferência:** UserAvatar só tem sm (28px), md (36px) e lg (44px): o tamanho xs é criado por este achado e h-8 -> sm encolhe de 32 para 28px. Definir sm como h-8 e xs como h-6. O texto do sm é 10px e precisa subir. Declarar src/components/ui/user-avatar.tsx nos arquivos.
- **Destino:** Backlog

#### comp-38 · Fundir os dois seletores de empresa em um componente

- **Padronização** · impacto médio · todas as telas internas · **só pelo código**
- **Problema:** Menu lateral e cabeçalho importam componentes diferentes com o mesmo nome, EmpresaSelector, para a mesma tarefa.
- **Usuário percebe:** A troca de empresa tem aparência e comportamento diferentes conforme o lugar onde se clica.
- **Evidência:** `src/components/layout/EmpresaSelector.tsx:37`; `src/components/empresa/EmpresaSelector.tsx:20`. Contagem: 2 arquivos
- **Correção sugerida:** empresa/EmpresaSelector e layout/EmpresaSelector -> layout/EmpresaSelector com variante menu e cabeçalho.
- **Ressalva da conferência:** Os dois achados mantêm arquivos opostos: aqui layout, em nave-33 empresa. Escolher um só. EmpresaSelector.header.test.tsx importa o de layout.
- **Destino:** Backlog

#### comp-39 · Colocar as páginas administrativas no PageLayout

- **Padronização** · impacto alto · /admin/sst/dashboard, /admin/sst/aso, /admin/sst/cat, /admin/sst/extintores, /admin/sst/regimento, /admin/ponto/divergencias, /admin/security, /admin/telemetria, /configuracoes/contratos-templates, /contratos-gerados, /ferias/programacao
- **Problema:** Onze páginas escrevem o próprio título em 24 ou 30px e peso 600 ou 700, sem ícone, subtítulo ou voltar padronizados. PageLayout usa 24px.
- **Usuário percebe:** O título Dashboard SST é maior e mais pesado que o de Saúde e Segurança do Trabalho, e a margem do conteúdo muda.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:48`; `src/pages/AdminExtintoresPage.tsx:328`; `src/pages/AdminTelemetriaPage.tsx:235`; `src/components/layout/PageLayout.tsx:93`. Contagem: 12 h1 em 11 páginas; 32 de 118 páginas não citam PageLayout
- **Destino:** Etapa E058

#### comp-40 · Trocar os cabeçalhos copiados pelo PageLayout

- **Padronização** · impacto médio · /banco-horas, /horas-extras, /turnos, /ponto, /admin/sst/epis
- **Problema:** Quatro módulos copiaram o bloco de título do PageLayout para mudar ícone e respiro, e PageHeader existe só para uma página. O h1 é igual, mas ícone, subtítulo e distância variam.
- **Usuário percebe:** O ícone ao lado do título é menor nessas telas e o conteúdo começa em outra altura.
- **Evidência:** `src/components/banco-horas/CabecalhoBancoHoras.tsx:160`; `src/components/turnos/CabecalhoTurnos.tsx:77`; `src/components/layout/PageHeader.tsx:12`. Contagem: 5 h1 reais
- **Destino:** Etapa E057

#### comp-41 · Trocar links de texto feitos com button cru por Button link

- **Padronização** · impacto médio · /dashboard, /colaboradores/:id, /admissoes, /desligamentos, /premiacoes, /banco-horas, /login · **só pelo código**
- **Problema:** Ver todos, Ver detalhes, Resolver agora e Limpar são button sem o componente. As cores variam entre primary, info e muted, e não há anel de foco padronizado.
- **Usuário percebe:** O mesmo Ver todos é verde em um card e azul em outro; pelo teclado não se vê onde está o foco.
- **Evidência:** `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx:428`; `src/components/dashboard/SystemStatusCard.tsx:240`; `src/components/desligamentos/GestaoDesligamentos.tsx:750`. Contagem: 19 fora de avaliacao (20 no total, 18 arquivos)
- **Correção sugerida:** &lt;button className="... hover:underline"> -> &lt;Button variant="link" size="sm" className="h-auto p-0">, sempre em text-primary.
- **Ressalva da conferência:** O aceite original acha só 6, porque [^>]\* para no => do onClick: passaria com 13 pendentes. Exceções de cor: FileUploadField:88 (Remover) segue destrutivo. Criar o texto com o token de E043, pois text-primary no claro tem 1,25:1.
- **Destino:** Backlog

#### comp-42 · Aumentar para 24px os botões de ícone minúsculos

- **Correção** · impacto médio · /sst, /recrutamento, /colaboradores, /configuracoes, /ponto, /treinamentos · **só pelo código**
- **Problema:** Botões só de ícone foram feitos com button cru e padding de 2px. A área clicável vai de 16 a 22px, abaixo do mínimo de 24px.
- **Usuário percebe:** É fácil errar o clique ao editar ou excluir um risco ou ao remover um filtro.
- **Evidência:** `src/components/sst/SSTRiscosTab.tsx:231`; `src/components/ponto/PontoGeoMapa.tsx:218`; `src/components/recrutamento/NovaVagaDialog.tsx:738`; `src/components/treinamentos/CertificadoCard.tsx:204`. Contagem: 8 em 6 arquivos
- **Correção sugerida:** button com p-0.5, h-4, h-5 ou 22px -> Button variant ghost com nova size="icon-sm" (h-8 w-8); dentro de chip, h-6 w-6.
- **Ressalva da conferência:** O size icon-sm também é criado por espa-33: criar uma vez.
- **Destino:** Backlog

#### comp-43 · Usar Button na tela de erro e na Trilha de Desligamentos

- **Ajuste** · impacto baixo · /desligamentos, tela de erro · **só pelo código**
- **Problema:** A tela Algo deu errado e o botão da trilha desenham o próprio botão com rounded-md, sem anel de foco do sistema.
- **Usuário percebe:** O botão da tela de erro tem outro formato e não reage como os demais.
- **Evidência:** `src/errors/ErrorBoundary.tsx:63`; `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:1149`. Contagem: 2
- **Correção sugerida:** &lt;button> -> &lt;Button> padrão na tela de erro; -> &lt;Button variant="outline"> na trilha.
- **Ressalva da conferência:** Corrigir o problema: o botão da Trilha já tem focus-visible:ring-2; sem anel é só o do ErrorBoundary. O aceite não cobre a Trilha.
- **Destino:** Backlog

#### comp-44 · Remover o raio avulso de 735 botões e fixar rounded-lg

- **Padronização** · impacto alto · todas
- **Problema:** Metade dos botões troca o raio na className: 389 para xl e 304 para lg. O tamanho pequeno da base ainda usa rounded-md, então um botão sm ao lado de um padrão já nasce diferente.
- **Usuário percebe:** Botões lado a lado têm cantos diferentes.
- **Evidência:** `src/components/ui/button.tsx:29`; `src/components/RouteErrorBoundary.tsx:125`; `src/components/admissao/AdmissaoChecklist.tsx:89`. Contagem: 722 de 1.457 em 267 arquivos (388 xl, 304 lg; 25 em avaliacao)
- **Correção sugerida:** Base sm rounded-md -> rounded-lg; apagar rounded-xl, lg, 2xl, md e px dos usos. Manter rounded-full e os 25 de avaliacao.
- **Ressalva da conferência:** Contagem 735 -> 722. O aceite original acha 566 e deixa cerca de 130 escondidos após o => do onClick. A mudança do sm na base também alcança botões de /avaliacao: declarar.
- **Destino:** Backlog

#### comp-45 · Trazer a altura dos botões para 32, 36 ou 40px

- **Padronização** · impacto alto · todas
- **Problema:** 295 botões usam alturas fora da escala: 28px em 166, 44px em 46, 24px em 36 e valores como 31, 34 e 46px. O botão principal do topo varia de 32 a 44px entre telas.
- **Usuário percebe:** O botão principal é grande em Colaboradores e pequeno em Férias.
- **Evidência:** `src/components/RouteErrorBoundary.tsx:125`; `src/components/turnos/DialogoGerenciarTurnos.tsx:230`; `src/components/admissao/AdmissaoChecklist.tsx:89`. Contagem: 288 em 143 arquivos (12 em avaliacao)
- **Destino:** Etapa E075

#### comp-46 · Trocar os 68 botões com degradê pelas variantes padrão e destructive

- **Padronização** · impacto alto · /sst, /ferias, /desligamentos, /beneficios, /afastamentos, /esocial, /obrigacoes-fiscais, /documentos, /configuracoes, /lgpd, /workflows, /provisoes
- **Problema:** 68 botões pintam um degradê na className, em mais de dez combinações: verde, vermelho com laranja, azul com verde, roxo. Afastamentos usa red-600 e orange-600 crus. A cor deixa de indicar a importância da ação.
- **Usuário percebe:** Registrar Incidente é vermelho e laranja, Novo Benefício é roxo e Novo Colaborador é verde liso, embora todos sejam a ação principal.
- **Evidência:** `src/pages/SSTPage.tsx:171`; `src/pages/FeriasPage.tsx:179`; `src/pages/BeneficiosPage.tsx:96`; `src/pages/AfastamentosPage.tsx:140`. Contagem: 68 em 44 arquivos (3 em avaliacao)
- **Destino:** Etapa E076

#### comp-47 · Remover as variantes de gamificação do Button

- **Padronização** · impacto médio · /dashboard, /ponto, /design-system
- **Problema:** premium, gradient-xp, gradient-success e glass têm três usos reais. Em dois deles, Aprovar brilha mais que o botão principal; no Dashboard, Configurações é o botão mais chamativo da tela.
- **Usuário percebe:** No Dashboard o olho vai para Configurações, que não é a ação do dia a dia.
- **Evidência:** `src/components/dashboard/DashboardHeader.tsx:46`; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:171`; `src/components/ponto/CentralAjustesDetalhesDialog.tsx:287`; `src/pages/DesignSystemPage.tsx:170`. Contagem: 7 usos em Button (3 reais)
- **Correção sugerida:** premium -> variant="outline"; gradient-success -> padrão; apagar as 4 variantes de button.tsx e da vitrine.
- **Ressalva da conferência:** Fundir com cor-21, que faz a metade; próprio daqui: premium -> outline e apagar glass. As outras ocorrências do rg são Card glass, Badge gradient-xp e comentários.
- **Destino:** Backlog

#### comp-48 · Remover raio e altura avulsos de Input, Select e DatePicker

- **Padronização** · impacto alto · /desligamentos, /admissoes, /organograma, /documentos, /folha
- **Problema:** 128 inputs e 123 selects trocam o raio, a maioria para xl. Alturas vão de 28 a 48px. O DatePicker base usa texto de 13px ao lado de campos de 14px.
- **Usuário percebe:** Campos da mesma linha têm cantos e alturas diferentes.
- **Evidência:** `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:559`; `src/components/admissoes/GestaoKits.tsx:371`; `src/components/ui/date-picker.tsx:60`. Contagem: 128 Input e 121 SelectTrigger (19 em avaliacao); 42 com altura fora da escala
- **Correção sugerida:** Apagar rounded-\* e h-\* de Input e SelectTrigger, ficando h-9 rounded-lg da base; DatePicker text-[13px] -> text-control. Exceto ContratacaoPage (toque) e avaliacao.
- **Ressalva da conferência:** Total 249, não 251; alturas 42, não 44. O raio repete espa-21: aqui ficam as alturas e o DatePicker. text-control vale 13px hoje: o ganho depende de tipo-1 (14px). Aceite sem altura nem DatePicker.
- **Destino:** Backlog

#### comp-49 · Remover raio e altura avulsos dos selos Badge

- **Padronização** · impacto baixo · /dashboard, /admissoes, /recrutamento · **só pelo código**
- **Problema:** 78 selos trocam o formato de pílula ou fixam altura, com raios lg, md e xl e alturas de 14 a 20px.
- **Usuário percebe:** Alguns selos são pílulas, outros retângulos, na mesma tela.
- **Evidência:** `src/components/dashboard/HeadcountOverviewCard.tsx:126`; `src/components/dashboard/MorningBriefing.tsx:174`. Contagem: 78 (74 fora de avaliacao)
- **Correção sugerida:** Apagar rounded-lg, md, xl e h-\* de Badge; usar size="sm" para o compacto.
- **Ressalva da conferência:** O size sm do Badge usa text-[10px] (badge.tsx:27): só adotar depois de subir para 12px (tipo-50).
- **Destino:** Backlog

#### comp-50 · Fixar o raio do Card em 16px

- **Padronização** · impacto médio · /sst, /recrutamento, /admissoes, /colaboradores/:id, /contratacao · **só pelo código**
- **Problema:** A base já é rounded-2xl. 49 cards usam xl e 6 usam 3xl; outros 301 repetem o valor da base sem efeito e atrapalham a manutenção.
- **Usuário percebe:** Cards vizinhos têm cantos mais ou menos arredondados.
- **Evidência:** `src/components/ui/card.tsx:5`; `src/components/admissoes/KanbanCard.tsx:170`; `src/components/sst/SSTKPIs.tsx:82`. Contagem: 55 divergentes e 301 redundantes (353 fora de avaliacao)
- **Correção sugerida:** Apagar rounded-xl, rounded-3xl e rounded-2xl de Card, exceto em avaliacao.
- **Ressalva da conferência:** Os 301 redundantes repetem espa-21 e os 3xl repetem espa-22; próprio daqui: os 49 xl vão a 16px. espa-21 converteria rounded-xl em rounded-lg (12px): executar este antes.
- **Destino:** Backlog

#### comp-51 · Fixar o título de card em text-heading

- **Padronização** · impacto alto · /configuracoes, /admissoes, /colaboradores/:id, /contratacao, /backup · **só pelo código**
- **Problema:** Só 80 de 343 títulos de card usam o tamanho da base. Os outros usam dez tamanhos, de 10 a 30px, para o mesmo papel.
- **Usuário percebe:** Seções equivalentes têm títulos de pesos e tamanhos diferentes, e não se sabe qual é a principal.
- **Evidência:** `src/components/ui/card.tsx:49`; `src/components/settings/ConfiguracoesGeraisTab.tsx:143`; `src/components/colaborador-detalhes/ASOTab.tsx:71`; `src/components/admissao/AdmissaoChecklist.tsx:32`. Contagem: 263 de 343
- **Destino:** Etapa E079

#### comp-52 · Excluir os componentes de interface sem uso

- **Padronização** · impacto baixo · nenhuma: código sem tela · **só pelo código**
- **Problema:** StatCard, DashboardSkeleton, ListPageSkeleton, LoadingSpinner, TooltipHelpText, o PageLoader de ui e o EmpresaSwitcher não são renderizados em lugar nenhum. Convidam a criar mais uma variação de peças que já existem.
- **Usuário percebe:** Nada muda agora; evita que telas novas nasçam fora do padrão.
- **Evidência:** `src/components/ui/module-skeleton.tsx:118`; `src/components/ui/spinner.tsx:34`; `src/components/layout/EmpresaSwitcher.tsx:26`. Contagem: 7 órfãos
- **Correção sugerida:** Excluir os 7, seus exports em index.ts e o teste de EmpresaSwitcher; ajustar o mock em DashboardPage.erro.test.tsx.
- **Ressalva da conferência:** Sobrepõe esta-23 (DashboardSkeleton, ListPageSkeleton, LoadingSpinner) e nave-33 (EmpresaSwitcher); próprio daqui: StatCard, TooltipHelpText e o PageLoader de ui. Incluir o comentário de info-tooltip.tsx:12.
- **Destino:** Backlog

#### comp-53 · Padronizar o ícone dos botões em 16px pela base

- **Padronização** · impacto médio · todas · **só pelo código**
- **Problema:** Button não define tamanho de ícone. Cada uso escolhe: 16px em 666, 14px em 244, 12px em 131 e 20px em 24.
- **Usuário percebe:** O sinal de mais ao lado de Novo é grande em uma tela e miúdo em outra.
- **Evidência:** `src/components/ui/button.tsx:28`; `src/components/horas-extras/CabecalhoSolicitacoes.tsx:78`. Contagem: 1.109 ícones; 674 em 16px, 255 em 14px, 131 em 12px, 25 em 20px
- **Correção sugerida:** Base: acrescentar [&_svg]:size-4 [&_svg]:shrink-0 e, no sm, [&_svg]:size-3.5; apagar h-\* e w-\* dos ícones em Button. Manter exceções de avaliacao com classe explícita.
- **Ressalva da conferência:** A classe proposta não funciona como dito: [&_svg]:size-4 tem especificidade maior que h-3 e anula a exceção com classe explícita, mudando ícones de botões em /avaliacao (33 em h-3 ou h-3.5). Usar [&_svg:not([class\*='h-'])]:size-4. Marcar área protegida.
- **Destino:** Backlog

#### comp-54 · Fixar o ícone dos menus suspensos em 16px

- **Padronização** · impacto baixo · /admissoes, /onboarding, /recrutamento, /premiacoes · **só pelo código**
- **Problema:** Itens de menu se dividem ao meio entre 14 e 16px, inclusive dentro do módulo de Admissões.
- **Usuário percebe:** O menu de três pontos de um cartão tem ícones menores que o da tabela.
- **Evidência:** `src/components/admissoes/AuditoriaAdmissoesContent.tsx:1142`; `src/components/admissoes/GestaoCandidatos.tsx:417`. Contagem: 49 em 16px, 53 em 14px, 1 em 10px
- **Correção sugerida:** DropdownMenuItem base: acrescentar [&>svg]:size-4; h-3.5 w-3.5 -> remover.
- **Ressalva da conferência:** A classe proposta não teria efeito: DropdownMenuItem envolve os filhos em motion.span (dropdown-menu.tsx:58-64), então [&>svg] não casa. Usar [&_svg:not([class\*='h-'])]:size-4 e apagar h-3.5 w-3.5 dos usos.
- **Destino:** Backlog

#### comp-55 · Definir um tamanho de ícone para título de card e de diálogo

- **Padronização** · impacto baixo · /auditoria, /backup, /contratos-gerados · **só pelo código**
- **Problema:** Em título de card há 95 ícones de 16px e 56 de 20px; em título de diálogo, 29 de 20px e 6 de 16px. O texto ao lado é do mesmo nível.
- **Usuário percebe:** Alguns títulos de seção têm ícone maior que o texto pede.
- **Evidência:** `src/components/auditoria/AtividadeUsuarioPanel.tsx:80`; `src/components/admin/BackupHealthSection.tsx:69`. Contagem: CardTitle: 123 em 16px, 60 em 20px, 5 em 14px; DialogTitle: 29 em 20px, 7 em 16px
- **Correção sugerida:** CardTitle: h-5 e h-3.5 -> h-4 w-4; DialogTitle: h-4 -> h-5 w-5. Exceto avaliacao.
- **Ressalva da conferência:** Atualizar contagens: 123 e 60 (não 95 e 56). O aceite não cobre h-3.5 nem DialogTitle. Título de diálogo e de card têm o mesmo papel text-heading 16px: ícone de 16px nos dois seria mais coerente; manter 20px só como destaque.
- **Destino:** Backlog

#### comp-56 · Trocar ícones em pixels e traços avulsos pela escala

- **Padronização** · impacto baixo · /horas-extras, /banco-horas, /ponto, /recrutamento, /premiacoes, /turnos, /desligamentos
- **Problema:** 40 ícones usam 10, 12, 13, 14, 15, 17, 18 ou 26px escritos à mão. Dois ainda mudam a espessura do traço para 3 e 1,5; o padrão é 2.
- **Usuário percebe:** Em Horas Extras e Banco de Horas os ícones parecem levemente desalinhados e mais finos ou grossos.
- **Evidência:** `src/components/horas-extras/AcoesDaLinha.tsx:106`; `src/components/banco-horas/CabecalhoBancoHoras.tsx:157`; `src/components/ponto/CentralAjustesPaginacao.tsx:71`; `src/components/treinamentos/MaisTurmasCard.tsx:57`. Contagem: 40 em 19 arquivos (2 em avaliacao); 2 strokeWidth fora de avaliacao
- **Correção sugerida:** 10 e 12px -> h-3 w-3; 13, 14 e 15px -> h-4 w-4; 17 e 18px -> h-5 w-5; 26px -> h-6 w-6; remover strokeWidth.
- **Ressalva da conferência:** 13px -> h-3.5 distorce menos que h-4 em linha densa, mas a troca proposta é aceitável. Sobrepõe espa-26 e espa-27 em Horas Extras e Banco de Horas.
- **Destino:** Backlog

#### comp-57 · Usar no menu o mesmo ícone da tela

- **Padronização** · impacto médio · /integracoes, /importacao, /exames, /usuarios, /documentos, /onboarding, /pensoes, /folha, /ferias, /auditoria
- **Problema:** Em 28 de 68 telas comparáveis o ícone do menu difere do ícone do título. O menu repete ícones: FileCheck serve a cinco itens; Users, FileText, ClipboardList, TrendingUp e ShieldCheck, a quatro cada.
- **Usuário percebe:** Integrações é uma prancheta no menu e uma tomada na tela; Importação tem o mesmo ícone de Colaboradores.
- **Evidência:** `src/components/layout/AppSidebar.tsx:328` e 309; `src/pages/IntegracoesPage.tsx:74`; `src/pages/ImportacaoPage.tsx:72`. Contagem: 31 divergentes em 71 comparáveis, pelo primeiro icon= da página; FileCheck serve a 5 itens
- **Correção sugerida:** No AppSidebar, trocar o ícone pelo da tela, por exemplo Integrações -> Plug, Importação -> Upload, Exames -> Stethoscope, Usuários -> UserCog, Onboarding -> Rocket, Pensões -> Scale, Folha -> Banknote.
- **Ressalva da conferência:** Ícone do menu é marco de memória e o briefing pede não reaprender nem mudar o menu: risco B -> M; não mexer em rótulo, ordem ou grupo. Listar o de-para dos itens, pois só 7 exemplos deixam decisão ao executor. Dashboard e Dashboard SST são falso positivo.
- **Destino:** Backlog

#### comp-58 · Trocar emoji por ícone nas abas de SST e Relatórios

- **Padronização** · impacto médio · /sst, /relatorios
- **Problema:** As sete abas de SST, as três de Relatórios e os três formatos de exportação usam emoji. O resto do sistema usa ícones de linha em uma cor.
- **Usuário percebe:** Desenhos coloridos infantis aparecem no topo de telas legais, e mudam de aparência em cada computador.
- **Evidência:** `src/pages/SSTPage.tsx:268` e 286; `src/pages/RelatoriosPage.tsx:569` e 583. Contagem: 13
- **Correção sugerida:** Emoji -> ícone lucide h-4 w-4: Stethoscope, HardHat, ClipboardList, AlertTriangle, FileText, FileCheck, Siren; BarChart3, Download, Clock. Formatos de arquivo só com texto.
- **Ressalva da conferência:** reda-43 é grande (21 arquivos): se o plano preferir tarefas menores, manter comp-58 a comp-63 e derrubar reda-43.
- **Destino:** Backlog

#### comp-59 · Trocar emoji por ícone nos cartões de Integrações e Workflows

- **Padronização** · impacto médio · /integracoes, /workflows
- **Problema:** Cada integração e cada tipo de workflow é identificado por emoji de 18 a 24px. eSocial e Bancos usam desenhos quase iguais.
- **Usuário percebe:** Os cartões de integração parecem improvisados e dois deles se confundem.
- **Evidência:** `src/pages/IntegracoesPage.tsx:84` e 33; `src/pages/WorkflowsPage.tsx:57` e 382. Contagem: 17
- **Correção sugerida:** Emoji -> LucideIcon em caixa h-9 w-9 rounded-lg bg-muted com ícone h-5 w-5: Users, MessageCircle, Landmark, Bell, Calculator, FileCheck, Clock. tipoIcons passa a guardar componentes.
- **Ressalva da conferência:** Mesma fusão de comp-58.
- **Destino:** Backlog

#### comp-60 · Trocar emoji por selo e traduzir as colunas de Telemetria e Idempotência

- **Padronização** · impacto baixo · /admin/telemetria, /admin/idempotencia · **só pelo código**
- **Problema:** Status de consulta e cabeçalhos de coluna usam emoji. Em Idempotência as colunas ainda estão em inglês: Completed, Pending, Failed.
- **Usuário percebe:** Bolinhas coloridas e palavras em inglês no cabeçalho da tabela.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:106`; `src/components/admin/telemetry/TelemetryTable.tsx:44`; `src/components/admin/telemetry/TelemetryFilters.tsx:44`. Contagem: 11 linhas com emoji
- **Destino:** Mesmo defeito de reda-14

#### comp-61 · Trocar emoji por ícone no registro de ponto

- **Padronização** · impacto médio · /ponto · **só pelo código**
- **Problema:** Localização, confirmação da batida, legenda do gráfico e aviso de foto usam emoji. Um deles é um detetive no aviso de conferência de identidade.
- **Usuário percebe:** Ao bater o ponto, aparece um detetive ao lado de Foto registrada, o que soa como acusação.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:427` e 487; `src/components/ponto/PontoCharts.tsx:150`; `src/pages/PontoPage.tsx:410`. Contagem: 8 linhas reais; as outras 4 das 12 são 3 comentários e o sinal © do mapa
- **Correção sugerida:** Emoji -> CheckCircle2, AlertTriangle, MapPin e Clock em h-4 w-4 com tom success ou warning; legenda -> ponto h-2 w-2 rounded-full bg-success e bg-destructive; toast sem ícone próprio.
- **Ressalva da conferência:** Contagem 12 -> 8. O sinal © casa com o padrão e o aceite nunca zeraria. A linha 397 (coordenada de GPS) é de reda-44.
- **Destino:** Backlog

#### comp-62 · Trocar emoji de situação por ícone ou selo nas tabelas

- **Padronização** · impacto médio · /ferias, /obrigacoes-fiscais, /epis, /exames, /lgpd, /importacao, /admin/operacao, /admin/sst/regimento, /seguranca · **só pelo código**
- **Problema:** Aprovado, Disponível, vencido e válido são indicados por emoji ou sinal digitado dentro da célula. O leitor de tela lê o nome do emoji, e o alerta de vencido não tem texto.
- **Usuário percebe:** Um triângulo amarelo aparece colado à data sem explicar o que significa.
- **Evidência:** `src/components/ferias/FeriasWorkflowStepper.tsx:57`; `src/components/obrigacoes/DeclaracoesTable.tsx:109`; `src/components/exames/ExameTable.tsx:119`; `src/pages/ImportacaoPage.tsx:209`; `src/components/settings/MFASetup.tsx:278`. Contagem: 14 linhas em 9 arquivos
- **Correção sugerida:** Emoji -> StatusBadge onde há rótulo; alerta -> AlertTriangle h-4 w-4 text-warning com texto Vencido acessível; ✓ e ✗ -> Check e X h-4 w-4.
- **Ressalva da conferência:** Contagem 16 -> 14. Sobrepõe reda-43 em parte (ferias, obrigacoes, Regimento). Depende das props de comp-14. Nas mensagens de AdminOperacao (278, 413) e Regimento (445) basta apagar o símbolo.
- **Destino:** Backlog

#### comp-63 · Retirar emoji de avisos, tour e saudação do Dashboard

- **Padronização** · impacto médio · /dashboard, /comunicacao-interna, /notificacoes, /seguranca
- **Problema:** Avisos em tempo real, o tour, a saudação do Dashboard e o bloco de aniversário começam com emoji. O aviso de novo desligamento usa a mão acenando, a mesma da saudação.
- **Usuário percebe:** Um novo desligamento é anunciado com um tchauzinho.
- **Evidência:** `src/hooks/useRealtimeDashboard.ts:9`; `src/components/dashboard/DashboardHeader.tsx:20`; `src/components/onboarding/GuidedTour.tsx:119`; `src/pages/ComunicacaoInternaPage.tsx:87`; `src/pages/SegurancaPage.tsx:590`. Contagem: 26
- **Correção sugerida:** Avisos -> só texto, pois o toast já tem ícone; tour -> LucideIcon h-6 w-6; saudação sem símbolo; aniversário -> Cake h-4 w-4; país -> Flag h-4 w-4.
- **Ressalva da conferência:** Sobrepõe reda-43 em Dashboard, tour, Comunicação, Notificações e Segurança: executar uma vez; os 14 avisos do hook são exclusivos daqui.
- **Destino:** Backlog

#### comp-64 · Trocar a fonte fixa em style no gráfico do simulador

- **Ajuste** · impacto baixo · /premiacoes · **só pelo código**
- **Problema:** Os rótulos do eixo do simulador definem 10,5 e 9px por style inline, fora do alcance das classes e dos ajustes de texto pequeno.
- **Usuário percebe:** Os nomes embaixo das barras são quase ilegíveis.
- **Evidência:** `src/components/premiacoes/RewardsSimulator.tsx:336` e 339. Contagem: 3 linhas (336, 339, 1096)
- **Correção sugerida:** style fontSize -> className="text-caption font-semibold" e className="text-caption" no elemento text.
- **Ressalva da conferência:** Contagem 2 -> 3: incluir o rótulo da linha 1096. A troca de fontSize em gráficos também é regra de tipo-30: executar junto. Com 12px, a segunda linha do eixo (y=27) pede mais altura no eixo.
- **Destino:** Backlog

### 9.5 Estados e retorno (32)

#### esta-1 · Bloquear formulários e dossiês quando o registro não existe ou a leitura falha

- **Correção** · impacto alto · /colaboradores/editar/:id, /empresas/editar/:id, /colaboradores/:id, /beneficios/:id/editar
- **Problema:** Na edição de colaborador e de empresa só há tratamento de isLoading. Sem registro, ou com erro, o formulário abre em branco com 'Salvar Alterações' ativo. No dossiê e no benefício aparece só uma frase solta, sem voltar nem tentar de novo.
- **Usuário percebe:** Abre a edição de alguém e vê todos os campos vazios, como se o cadastro tivesse sumido; ou cai numa tela quase preta com uma frase.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:52` e 137; `src/pages/EmpresaFormPage.tsx:40`; `src/pages/ColaboradorDetalhesPage.tsx:208`; `src/pages/BeneficioFormPage.tsx:110`. Contagem: 4 de 4 telas
- **Destino:** Etapa E109

#### esta-2 · Encerrar o esqueleto infinito do Dashboard SST

- **Correção** · impacto alto · /admin/sst/dashboard
- **Problema:** A condição junta 'carregando' com 'sem dados'. Se a consulta falhar ou devolver vazio, os 8 blocos cinza ficam para sempre.
- **Usuário percebe:** A tela parece travada carregando e nunca termina.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:30`. Contagem: 1
- **Destino:** Etapa E110

#### esta-3 · Parar de exibir '100% Adequado' e 'Estável' sem nenhum ASO

- **Correção** · impacto alto · /sst, /admin/sst/dashboard
- **Problema:** Com zero ASOs o índice assume 100. Em /sst o rótulo 'Adequado' e o selo 'ESTÁVEL' são fixos e verdes, mesmo que o índice caia.
- **Usuário percebe:** A empresa sem nenhum exame cadastrado aparece como 100% conforme.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:42` e 97, 110; `src/pages/AdminSstDashboardPage.tsx:43`. Contagem: 2 (SSTKPIs:42 e AdminSstDashboardPage:43)
- **Destino:** Etapa E111

#### esta-4 · Mostrar erro com 'Tentar novamente' nas telas que hoje exibem lista vazia ou zero

- **Correção** · impacto alto · /admin/sst/agendamentos, /admin/sst/aso, /admin/sst/clinicas, /admin/sst/epis, /afastamentos, /beneficios, /calculadora-rescisao, /canal-etica, /centros-custo, /comunicacao-interna, /descontos, /despesas, /documentos, /epis, /escalas, /exames, /faltas, /feriados, /ferias/programacao, /financeiro-bancario, /folha, /gerador-documentos, /horas-extras, /jornadas, /lotacoes, /medidas-disciplinares, /movimentacoes, /notificacoes, /pensoes, /perfil, /pesquisas-clima, /cargos-salarios, /planos-saude, /promo-brindes, /provisoes, /relatorios, /rubricas, /seguranca, /seguros-vida, /sindicatos, /times, /vales, /promo-brindes/vinculos, /workflows · **só pelo código**
- **Problema:** A consulta principal só expõe data e isLoading, com padrão '= []'. Falha de rede ou permissão vira 'Nenhum registro' e indicadores zerados. Outras linhas: AdminAgendamentoExames:85, AdminAsoWorkflow:80, AdminClinicasPartners:70, AdminEpisFichas:178, Afastamentos:53, Beneficios:36, CalculadoraRescisao:252, CanalEtica:48, CentrosCusto:31, ComunicacaoInterna:95/114, Descontos:52/65, Documentos:101, EPIs:72, Escalas:54, Exames:57, Feriados:36, FeriasProgramacao:41, FinanceiroBancario:71 (só toast), GeradorDocumentos:259, Jornadas:120, Lotacoes:29, Movimentacoes:122, Notificacoes:108/183, Pensoes:81, Perfil:67, PesquisasClima:185, PlanoCargosSalarios:21, PlanosSaude:38/204, PromoBrindes:42, Relatorios:393, Rubricas:85, Seguranca:76/80, SegurosVida:49/203, Sindicatos:28, Times:33, VinculosPromo:51, Workflows:83/89.
- **Usuário percebe:** O sistema diz que não há faltas, folha ou despesas quando, na verdade, os dados não chegaram.
- **Evidência:** `src/pages/FaltasPage.tsx:100`; `src/pages/DespesasPage.tsx:95`; `src/pages/FolhaPage.tsx:50`; `src/pages/MedidasDisciplinaresPage.tsx:64`; `src/pages/HorasExtrasPage.tsx:71`; `src/pages/ValesPage.tsx:40`; `src/pages/ProvisoesPage.tsx:53`. Contagem: 44 rotas listadas, 43 telas abertas; '49 de 99' não conferida
- **Destino:** Etapa E108

#### esta-5 · Eliminar o toast de erro em dobro

- **Correção** · impacto médio · /colaboradores/:id, /onboarding, /admin/ambientes-dr, /ponto · **só pelo código**
- **Problema:** A rede global mostra toast quando o useMutation não tem onError. Nestes pontos o hook não tem onError e quem chama também mostra o próprio toast. Locais: DependentesTab:62, EmergenciaTab:90/93, HistoricoSalarialTab:51, ASOTab:50, FormacaoTab:89/92, FormacaoQualificacoesCard:58, EstrangeiroTab:48, PCDTab:51, ExperienciaTab:52, AnotacoesTab:35, AnotacoesInternasCard:55, CamposCustomizadosTab:104, ContasBancariasTab:111/114, EstagiarioTab:72, DocumentosPessoaisTab:164, DocumentosPessoaisCard:175, AmbientesDrPage:185/209, RelogiosPanel:155/229/237, OnboardingPage:378/413/574/586.
- **Usuário percebe:** Uma falha gera dois avisos vermelhos com textos diferentes.
- **Evidência:** `src/lib/queryClient.ts:17` e 22; `src/components/colaborador-detalhes/DependentesTab.tsx:67`; `src/pages/OnboardingPage.tsx:388`. Contagem: 28 chamadas em 19 arquivos (não ~24)
- **Correção sugerida:** Na rede global: de 'if (mutation.options.onError) return' para também sair quando mutation.options.meta?.erroTratado. Marcar meta: { erroTratado: true } nos hooks usados por esses pontos, mantendo o toast local, que é mais específico.
- **Ressalva da conferência:** Corrigir a contagem. Testar meta?.erroTratado DEPOIS do loggerService.error e antes do toast; um retorno logo no início também apagaria o registro do erro.
- **Destino:** Backlog

#### esta-6 · Pedir confirmação antes de exclusões definitivas em 1 clique

- **Correção** · impacto alto · /medidas-disciplinares, /exames, /epis, /pesquisas-clima, /esocial, /turnos, /notificacoes · **só pelo código**
- **Problema:** O clique na lixeira dispara a exclusão direto. Botões em MedidasTable:359/440, ExameTable:160/228, EpiCatalogoTable:130/209, CardPesquisa:174. 'Limpar Antigas' apaga em massa as lidas com mais de 30 dias.
- **Usuário percebe:** Um toque errado apaga uma medida disciplinar, um exame ou um certificado, sem pergunta.
- **Evidência:** `src/pages/MedidasDisciplinaresPage.tsx:274`; `src/pages/ExamesPage.tsx:267`; `src/pages/EPIsPage.tsx:383`; `src/pages/PesquisasClimaPage.tsx:378`; `src/components/esocial/tabs.tsx:257`; `src/components/turnos/DialogoConflitos.tsx:102`; `src/pages/NotificacoesPage.tsx:218`. Contagem: 7
- **Destino:** Etapa E115

#### esta-7 · Pedir confirmação antes de desvincular, encerrar ou cancelar

- **Correção** · impacto alto · /colaboradores/:id, /beneficios, /seguros-vida, /convenios, /treinamentos, /configuracoes, /seguranca, /pesquisas-clima · **só pelo código**
- **Problema:** Desvínculo de benefício, encerramento de adesão, saída do seguro de vida, cancelamento de consignado, retirada de curso da trilha, desbloqueio de IP (2 telas) e encerramento de pesquisa ocorrem no primeiro clique.
- **Usuário percebe:** Tira o benefício ou o seguro de uma pessoa sem querer e só nota depois.
- **Evidência:** `src/components/colaborador-detalhes/BeneficiosTab.tsx:201`; `src/components/beneficios/AdesoesBeneficioDialog.tsx:305`; `src/pages/SegurosVidaPage.tsx:703`; `src/components/convenios/ConsignadosPanel.tsx:386`; `src/components/treinamentos/TrilhaCursosSection.tsx:175`; `src/components/settings/IPBlockingTab.tsx:269`; `src/pages/SegurancaPage.tsx:546`; `src/pages/PesquisasClimaPage.tsx:373`. Contagem: 8
- **Destino:** Etapa E116

#### esta-8 · Confirmar a rejeição de férias, faltas, horas extras e workflows

- **Correção** · impacto alto · /ferias, /faltas, /horas-extras, /workflows · **só pelo código**
- **Problema:** Rejeitar e cancelar são botões pequenos ao lado de Aprovar e gravam no primeiro clique. Botões: FeriasActions:146/220, FaltasPage:462, SolicitacaoDetalhesDialog:228, WorkflowsPage:524.
- **Usuário percebe:** Erra o alvo por poucos pixels e recusa as férias de alguém sem aviso.
- **Evidência:** `src/pages/FeriasPage.tsx:420` e 421; `src/pages/FaltasPage.tsx:467`; `src/pages/WorkflowsPage.tsx:530`; `src/pages/HorasExtrasPage.tsx:170`. Contagem: 5 ações em 4 telas
- **Destino:** Etapa E117

#### esta-9 · Citar o item nas confirmações genéricas

- **Ajuste** · impacto médio · /pensoes, /rubricas, /faltas, /desligamentos, /colaboradores/:id, /folha/calcular, /configuracoes, /ferias, /afastamentos, /planos-saude, /vales, /convenios, /lgpd, /escalas, /notificacoes, /comunicacao-interna, /despesas · **só pelo código**
- **Problema:** O diálogo pergunta 'Excluir esta falta?' sem dizer de quem, de quando ou qual valor. Demais: DocumentosPessoaisTab:305, EditarJornadaDialog:394, HistoricoContratosTab:176, DocumentosPessoaisCard:352, DocumentosDigitaisCard:322, LancamentosDialog:252, ConfiguracoesGeraisTab:333, InlineTabs:557, GerenciamentoPeriodos:293, AfastamentoDocumentManager:223, PlanosSaudePage:154, ValesPage:444/607, ConveniosPage:490, LGPDPage:459, EscalasPage:315, NotificacoesPage:391, ComunicacaoInternaPage:283, DespesasPage:486.
- **Usuário percebe:** Numa lista de 30 linhas, não sabe se clicou na lixeira certa.
- **Evidência:** `src/pages/PensoesPage.tsx:345`; `src/pages/RubricasPage.tsx:519`; `src/pages/FaltasPage.tsx:492`; `src/components/desligamentos/GestaoDesligamentos.tsx:435`; `src/components/colaborador-detalhes/ColaboradorDocuments.tsx:303`. Contagem: 24 em 23 arquivos (não 22; ValesPage tem 2)
- **Correção sugerida:** De titulo="Excluir esta falta?" para titulo={`Excluir a falta de ${nome} em ${data}?`}; padrão verbo + item + dado que diferencia (nome, data, valor ou código).
- **Ressalva da conferência:** O regex original devolve 26 e nunca zera: casa 'estado' em AdminManutencaoObservabilidadePage:537 e 'nesta' em RubricasDialog:393. As descrições também são genéricas: pôr o nome do registro no título basta.
- **Destino:** Backlog

#### esta-10 · Trocar os AlertDialog manuais por ConfirmDialog com trava de envio

- **Padronização** · impacto médio · /folha/calcular, /integracoes, /ponto, /convenios, /treinamentos, /horas-extras, /admissoes, /descontos, /recrutamento, /movimentacoes, /premiacoes, /seguros-vida, /governanca-dados, /admin/sst/extintores, /admin/sst/regimento · **só pelo código**
- **Problema:** 24 confirmações foram montadas à mão. Em 12 o diálogo fecha no clique e esconde carregamento e erro: FolhaPagamentoPage:317, ConfigPanels:512, RelogiosPanel:343, VinculosRelogioTab:259, PontoAdjustmentRequests:528, ConveniosPage:532, TreinamentoCursoAcoes:100, TreinamentoAcoes:87, TrilhaCard:154, AcoesDaLinha:141, DetalhesAdmissaoDialog:1436, EmprestimosTable:172. Ao menos ConfigPanels e Convênios têm botão destrutivo com aparência de botão comum.
- **Usuário percebe:** Confirma o encerramento da folha, a janela some e não sabe se está processando.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:317`; `src/components/integracoes/ConfigPanels.tsx:512`; `src/components/ponto/relogio/RelogiosPanel.tsx:343`; `src/pages/ConveniosPage.tsx:534`. Contagem: 19 arquivos no aceite; 24 manuais = 20 a migrar + 3 de avaliacao + AmbientesDr
- **Correção sugerida:** De &lt;AlertDialog>…&lt;AlertDialogAction onClick={mutate}> para &lt;ConfirmDialog titulo descricao textoConfirmar pendente={x.isPending} onConfirm>; usar abertoExterno quando a ação vem de menu.
- **Ressalva da conferência:** GovernancaDados tem 2 ações alternativas e disabled por permissão, que o ConfirmDialog não aceita: criar a prop disabled ou deixar fora. Manter data-testid="confirmar-exclusao-candidato" em Recrutamento. Aprovar e quitar usam a variante reversível.
- **Destino:** Backlog

#### esta-11 · Ligar 'pendente' nos ConfirmDialog que fecham sem mostrar envio

- **Correção** · impacto médio · /desligamentos, /descontos, /ferias/programacao, /afastamentos · **só pelo código**
- **Problema:** Cinco ConfirmDialog não recebem pendente: o botão não trava nem gira. São GestaoDesligamentos:428, AdiantamentosTable:77, CardProgramacao:134, AfastamentoTable:222 e AfastamentoDocumentManager:217.
- **Usuário percebe:** Clica em Excluir e nada indica que está processando; pode clicar de novo.
- **Evidência:** `src/components/desligamentos/GestaoDesligamentos.tsx:428`; `src/components/descontos/AdiantamentosTable.tsx:77`; `src/components/ferias/programacao/CardProgramacao.tsx:134`; `src/components/afastamentos/AfastamentoTable.tsx:222`. Contagem: 5 de 69
- **Correção sugerida:** Passar pendente={mutation.isPending}, recebendo a flag por prop quando a mutação mora na página.
- **Ressalva da conferência:** A mudança como escrita cria defeito: são diálogos por linha ou cartão e ConfirmDialog usa 'aberto || pendente', então isPending puro abre todos. Passar pendente por id ou antes mudar para 'aberto || (pendente && confirmou)'. Concluído pela leitura do código, não no navegador.
- **Destino:** Backlog

#### esta-12 · Travar os 32 botões que aceitam clique duplo durante o envio

- **Correção** · impacto alto · /faltas, /planos-saude, /seguros-vida, /canal-etica, /epis, /medidas-disciplinares, /relatorios, /workflows, /convenios, /configuracoes, /contabilidade/canal, /comunicacao-interna, /despesas, /lgpd, /notificacoes, /seguranca, /financeiro-bancario, /colaboradores/:id · **só pelo código**
- **Problema:** O disabled confere só os campos, ou não existe. Criação: FaltasPage:403, PlanosSaudePage:127/638, SegurosVidaPage:128/665, CanalEticaPage:189, EPIsPage:472, MedidasDisciplinaresPage:245, RelatoriosAgendadosTab:248, BeneficiosTab:122, FinanceiroBancarioPage:370. Ação: ConsignadosPanel:361/372/382, IPBlockingTab:264, CanalContabilidadePage:370/376, ComunicacaoInternaPage:243, DespesasPage:427, FaltasPage:452/462/475, LGPDPage:547, NotificacoesPage:223/368, SegurancaPage:245/423/542, SegurosVidaPage:697, WorkflowsPage:512/524/715. Mais 2 Switch: RubricasPage:490 e CamposCustomizadosTab:307.
- **Usuário percebe:** Clica em Salvar, nada muda, clica de novo e pode criar o registro duas vezes.
- **Evidência:** `src/pages/FaltasPage.tsx:406`; `src/pages/PlanosSaudePage.tsx:127`; `src/pages/CanalEticaPage.tsx:191`; `src/components/relatorios/RelatoriosAgendadosTab.tsx:250`; `src/pages/MedidasDisciplinaresPage.tsx:247`; `src/components/colaborador-detalhes/BeneficiosTab.tsx:122`. Contagem: 32 botões + 2 Switch em 20 arquivos (não 18); 172 não conferida
- **Destino:** Etapa E119

#### esta-13 · Unificar o visual do botão em envio com MutationButton

- **Padronização** · impacto médio · todas as telas com formulário · **só pelo código**
- **Problema:** O projeto tem MutationButton, mas só 3 usos. O resto repete isPending à mão: dos 134 botões detectados com trava, 88 dão sinal visual e 46 só apagam. O texto varia entre três pontos e reticências.
- **Usuário percebe:** Em cada tela o botão reage de um jeito: ora gira, ora só muda o texto, ora só fica apagado.
- **Evidência:** `src/components/ui/MutationButton.tsx:21`; `src/components/ui/button.tsx:44`. Contagem: 66 no aceite original; 49 sem 'Carregando' e sem avaliacao; 134/88/46 não conferidas
- **Correção sugerida:** Adotar MutationButton nos botões com .mutate/mutateAsync; aceitar também a prop pendente (boolean) para react-hook-form. Fixar pendingLabel com reticências '…' ('Salvando…', 'Enviando…', 'Excluindo…').
- **Ressalva da conferência:** O aceite atinge a área protegida sem avisar (avaliacao/NovoFeedbackDialog:399): excluir. A troca de reticências se sobrepõe a reda-38; 'Carregando...' cabe a esta-22 e reda-38.
- **Destino:** Backlog

#### esta-14 · Dar retorno de sucesso às 3 ações silenciosas

- **Correção** · impacto baixo · /rubricas, /configuracoes, /notificacoes · **só pelo código**
- **Problema:** Ativar/desativar rubrica, ativar/desativar campo customizado e limpar notificações antigas só recarregam a lista, sem toast.
- **Usuário percebe:** Clica em 'Limpar Antigas' e não sabe se funcionou ou se não havia nada a limpar.
- **Evidência:** `src/pages/RubricasPage.tsx:187`; `src/components/settings/CamposCustomizadosTab.tsx:126`; `src/hooks/useNotificacoes.ts:111`. Contagem: 3 (RubricasPage:187, CamposCustomizadosTab:126, useNotificacoes:111)
- **Correção sugerida:** Adicionar toast.success: 'Rubrica &lt;nome> ativada/desativada', 'Campo &lt;nome> ativado/desativado', 'Notificações antigas removidas'.
- **Ressalva da conferência:** Terminar os textos com ponto final, como pede reda-40.
- **Destino:** Backlog

#### esta-15 · Corrigir concordância e promessa falsa do vazio padrão (EmptyList)

- **Correção** · impacto médio · /folha, /notificacoes, /ferias, /auditoria, /usuarios, /documentos, /afastamentos, /locais-trabalho, /colaboradores, /cargos, /departamentos, /feriados, /governanca-dados
- **Problema:** O texto é montado com 'Nenhum ${nome} encontrado' e 'Não há ${nome} cadastrados ainda. Comece criando o primeiro!'. Gera 'Nenhum folha encontrado', 'Nenhum notificação encontrado' e 'Não há cargo cadastrados'. A frase também aparece sem botão nenhum e na Auditoria, onde não se cria registro.
- **Usuário percebe:** Lê português errado e é mandado criar algo sem ter onde clicar.
- **Evidência:** `src/components/ui/empty-state.tsx:86` e 87; `src/pages/FolhaPage.tsx:188`; `src/pages/NotificacoesPage.tsx:327`; `src/pages/AuditoriaPage.tsx:200`. Contagem: 16 usos
- **Correção sugerida:** Acrescentar as props genero ('m'|'f', padrão 'm') e plural; título 'Nenhum(a) &lt;nome> encontrado(a)', descrição 'Ainda não há &lt;plural>.' e 'Comece criando o primeiro/a primeira.' só quando houver onCreate. Informar genero='f' em folha, notificação, solicitação de férias e tabela.
- **Ressalva da conferência:** 'empresa' também é feminino e ficou de fora. Faltam as rotas /empresas, /admissoes, /desligamentos, /horas-extras e /beneficios. Gênero e plural têm de passar por EntityPageContainer e EntityGridPageContainer.
- **Destino:** Backlog

#### esta-16 · Colocar a ação de criar nas listas vazias que têm EmptyList sem botão

- **Ajuste** · impacto médio · /usuarios, /documentos, /afastamentos, /locais-trabalho, /colaboradores, /ferias, /admissoes
- **Problema:** O vazio ocupa o centro da tela sem botão, embora a criação exista no topo ('Convidar usuário', 'Upload', 'Novo Afastamento', 'Novo Local', 'Novo Colaborador'). Também GestaoCandidatos:1740 e FeriasPage:406.
- **Usuário percebe:** No primeiro uso, olha para o meio da tela vazia e não encontra o próximo passo.
- **Evidência:** `src/pages/UsuariosPage.tsx:120`; `src/pages/DocumentosPage.tsx:353`; `src/pages/AfastamentosPage.tsx:310`; `src/pages/LocaisTrabalhoPage.tsx:82`; `src/pages/ColaboradoresPage.tsx:296`. Contagem: 7 telas (5 diretas + Locais e Colaboradores via contêiner, sem onAdd)
- **Correção sugerida:** Passar onCreate (ou onAdd no container) com o mesmo handler do botão do topo, respeitando a permissão, e um rótulo próprio via nova prop createLabel ('Convidar usuário', 'Enviar documento').
- **Ressalva da conferência:** Não passar onAdd ao contêiner: cria um segundo botão na barra da tabela. Usar uma prop só para o estado vazio. Em Férias, respeitar podeSolicitar (admin ou RH).
- **Destino:** Backlog

#### esta-17 · Trocar 'Nenhum…' cru das tabelas por um vazio de tabela com ícone e ação

- **Padronização** · impacto médio · /admin/sst/aso, /canal-etica, /centros-custo, /comunicacao-interna, /contabilidade, /controle-acesso, /convenios, /despesas, /escalas, /faltas, /financeiro-bancario, /jornadas, /lgpd, /lotacoes, /movimentacoes, /notificacoes, /pensoes, /planos-saude, /promo-brindes, /provisoes, /seguranca, /seguros-vida, /sindicatos, /times, /vales, /promo-brindes/vinculos, /workflows
- **Problema:** A tabela vazia é uma linha cinza sem ícone, explicação ou botão. O mesmo texto aparece com filtro ativo, sem 'Limpar filtros'. Demais linhas: AdminAsoWorkflow:284, CanalEtica:245, CentrosCusto:216, ComunicacaoInterna:571, Contabilidade:270, ControleAcesso:219, Convenios:502, Despesas:384, Escalas:327, FinanceiroBancario:506/551, Jornadas:332, LGPD:426/508, Lotacoes:223, Movimentacoes:627/808, Notificacoes:446, Pensoes:358, PlanosSaude:674, PromoBrindes:295, Provisoes:453, Seguranca:523/580, SegurosVida:603/714/865, Times:234, Vales:457/620/730, VinculosPromo:243, Workflows:447.
- **Usuário percebe:** Vê um cabeçalho de tabela e uma frase apagada, com o resto da tela em branco.
- **Evidência:** `src/pages/FaltasPage.tsx:504`; `src/pages/PlanosSaudePage.tsx:564`; `src/pages/ConveniosPage.tsx:372`; `src/pages/SindicatosPage.tsx:235`. Contagem: 37 em 27 telas; 38 em componentes não confirmada (obtive 27)
- **Destino:** Etapa E121

#### esta-18 · Mostrar vazio nos gráficos e cards que ficam em branco

- **Correção** · impacto médio · /beneficios, /relatorios, /dashboard-executivo, /sst, /seguranca
- **Problema:** Com lista vazia o gráfico renderiza só eixos ou nada. 'Alertas Recentes' fica um card vazio porque o map não tem ramo para zero itens.
- **Usuário percebe:** Vê títulos com caixas grandes vazias e acha que o gráfico quebrou.
- **Evidência:** `src/components/beneficios/BeneficiosDashboard.tsx:93`; `src/components/relatorios/RelatoriosAnalyticsTab.tsx:139`; `src/components/sst/SSTExamesTab.tsx:53`; `src/pages/DashboardExecutivoPage.tsx:566`; `src/pages/SegurancaPage.tsx:226`. Contagem: 15 ResponsiveContainer (2+4+7+2) + 1 cartão em Segurança:226
- **Correção sugerida:** Antes do ResponsiveContainer: se a série está vazia, ou todos os valores são 0, mostrar um vazio compacto de mesma altura ('Sem adesões para mostrar ainda'), no formato já usado em /folha/calcular ('Sem histórico para a empresa selecionada.').
- **Destino:** Backlog

#### esta-19 · Fechar o buraco no topo de Medidas Disciplinares sem registros

- **Correção** · impacto médio · /medidas-disciplinares
- **Problema:** A linha do tempo devolve null quando vazia, mas a grade continua reservando 2 das 3 colunas. Sobra uma área em branco e a lista desce para fora da primeira dobra.
- **Usuário percebe:** Um vão enorme à esquerda, com um card solto à direita.
- **Evidência:** `src/components/medidas-disciplinares/MedidasTimeline.tsx:41`; `src/pages/MedidasDisciplinaresPage.tsx:212`. Contagem: 1
- **Destino:** Etapa E035

#### esta-20 · Trocar o ícone '+' fixo do vazio por ícone da ação

- **Correção** · impacto baixo · /medidas-disciplinares/analytics, /indicadores-pessoal, /contabilidade, /colaboradores, /cargos, /provisoes
- **Problema:** EmptyState sempre desenha o ícone Plus. Assim 'Tentar novamente' e 'Limpar busca' aparecem com sinal de adicionar. Três telas usam EmptyState como erro, em vez do EstadoErroConsulta (também ProvisoesTab:88).
- **Usuário percebe:** Botão '+ Tentar novamente' parece criar algo novo.
- **Evidência:** `src/components/ui/empty-state.tsx:46`; `src/pages/MedidasAnalyticsPage.tsx:360`; `src/pages/IndicadoresPessoalPage.tsx:197`. Contagem: 3 erros e 7 EmptySearch
- **Correção sugerida:** action ganha icon?: LucideIcon (padrão Plus); EmptySearch passa X. As 3 telas de erro trocam EmptyState por EstadoErroConsulta onTentarNovamente.
- **Ressalva da conferência:** Conferir também TrilhaAuditoriaDesligamentos:754 ('Limpar filtros') e ProvisoesPage:377 ('Calcular Provisões'). O texto se sobrepõe em parte a reda-39.
- **Destino:** Backlog

#### esta-21 · Unificar a tela de erro: SyncErrorState vira EstadoErroConsulta

- **Padronização** · impacto médio · /colaboradores, /cargos, /departamentos, /empresas, /locais-trabalho, /organograma, /desligamentos · **só pelo código**
- **Problema:** Dois blocos de erro convivem. O SyncErrorState fala em 'Erro de Sincronização', 'banco externo' e 'UUID inválido', mostra mensagem técnica e usa botão primário brilhante. Também forma plural somando 's' ('local de trabalhos').
- **Usuário percebe:** Em Colaboradores o erro parece problema de informática; em Holerites é claro e calmo.
- **Evidência:** `src/components/ui/sync-error-state.tsx:38` e 40; `src/components/layout/EntityPageContainer.tsx:103`; `src/components/layout/EntityGridPageContainer.tsx:100`; `src/pages/OrganogramaPage.tsx:167`. Contagem: 4 usos, 7 telas; aceite devolve 21 linhas hoje; '38 iguais' não conferida
- **Correção sugerida:** Trocar por &lt;EstadoErroConsulta titulo descricao onTentarNovamente />, registrar o erro técnico no loggerService e remover sync-error-state.tsx. Fixar o rótulo 'Tentar novamente' (hoje 38 iguais, 4 'Tentar de novo', 1 'Tentar Novamente').
- **Ressalva da conferência:** Parte de texto se sobrepõe a reda-39. O comentário em TrilhaAuditoriaDesligamentos:237 também casa no rg. Ajustar os testes EntityPageContainer.test.tsx e TrilhaAuditoriaDesligamentos.test.tsx.
- **Destino:** Backlog

#### esta-22 · Carregar listas com esqueleto no formato da tabela, não com spinner ou texto

- **Padronização** · impacto médio · /faltas, /sindicatos, /times, /jornadas, /lotacoes, /centros-custo, /canal-etica, /controle-acesso, /convenios, /despesas, /escalas, /movimentacoes, /pensoes, /planos-saude, /promo-brindes, /promo-brindes/vinculos, /seguros-vida, /vales, /lgpd, /workflows, /comunicacao-interna, /contabilidade, /documentos, /afastamentos, /auditoria, /beneficios, /feriados, /folha, /rubricas, /usuarios, /provisoes, /obrigacoes-fiscais, /admin/sst/cat, /admin/sst/agendamentos, /admin/sst/clinicas, /admin/sst/epis, /admin/sst/extintores, /admin/security, /configuracoes/contratos-templates, /ferias/programacao · **só pelo código**
- **Problema:** Em 52 telas o carregamento é só um spinner; em 8 é só a palavra 'Carregando…'. Em Faltas, Sindicatos, Times e Jornadas o spinner troca o corpo da página, e filtros e botões surgem depois. Exames e EPIs já usam TableSkeleton.
- **Usuário percebe:** A tela pisca e muda de forma ao carregar; cada módulo carrega de um jeito.
- **Evidência:** `src/pages/FaltasPage.tsx:179`; `src/pages/SindicatosPage.tsx:102`; `src/pages/AdminCatPage.tsx:429`; `src/pages/ExamesPage.tsx:264`. Contagem: 40 rotas; 10 'Carregando' em src/pages; 52 não conferida
- **Correção sugerida:** Tabela: &lt;TableSkeleton rows={5} columns={n} />; cards: GridCardSkeleton ou CardSkeleton. Manter cabeçalho, filtros e botões visíveis durante a carga. Spinner fica só em botão, diálogo curto e atualização em segundo plano.
- **Ressalva da conferência:** O rg em src/pages pega HoleritesPage, FolhaCompliancePage e AdminRegimentoInternoPage, fora da lista: incluí-las (43 rotas) ou limitar o aceite.
- **Destino:** Backlog

#### esta-23 · Remover carregadores mortos e duplicados

- **Padronização** · impacto baixo · todas · **só pelo código**
- **Problema:** Três componentes de carregamento sem uso, dois PageLoader (o de App.tsx é o usado) e um spinner desenhado com borda CSS na central de notificações.
- **Usuário percebe:** O spinner do sino é diferente do resto do sistema.
- **Evidência:** `src/components/ui/module-skeleton.tsx:118` e 148; `src/components/ui/spinner.tsx:25`; `src/App.tsx:138`; `src/components/ui/notification-center.tsx:80`. Contagem: 5 linhas de nomes mortos; 1 spinner manual; 2 PageLoader
- **Destino:** Mesmo defeito de comp-52

#### esta-24 · Fazer os campos mostrarem erro pelo aria-invalid

- **Correção** · impacto alto · todas as telas com formulário · **só pelo código**
- **Problema:** Input, Textarea, SelectTrigger e DatePicker não têm estilo para aria-invalid. O erro só fica visível onde alguém adiciona border-destructive à mão (FormField). Nenhuma regra em index.css cobre o caso.
- **Usuário percebe:** O formulário recusa salvar e o campo com problema continua igual aos outros.
- **Evidência:** `src/components/ui/input.tsx:8`; `src/components/ui/textarea.tsx:8`; `src/components/ui/select.tsx:27`; `src/components/ui/date-picker.tsx:60`. Contagem: 0 em ui/; 16 usos de aria-invalid nas telas
- **Destino:** Etapa E120

#### esta-25 · Completar hover e foco dos controles de formulário e abas

- **Padronização** · impacto médio · todas · **só pelo código**
- **Problema:** Input, Textarea, Select, Checkbox, Switch e Radio não reagem ao mouse; o DatePicker anula o hover com a mesma cor de fundo. Tabs inativas não reagem. O Slider usa anel de 1px onde os outros usam 2px, e o Select acende o anel também no clique (focus em vez de focus-visible).
- **Usuário percebe:** Passa o mouse e nada indica o que é clicável; navegando por Tab, o Slider quase não mostra onde está.
- **Evidência:** `src/components/ui/checkbox.tsx:1`; `src/components/ui/switch.tsx:1`; `src/components/ui/tabs.tsx:29`; `src/components/ui/slider.tsx:23`; `src/components/ui/date-picker.tsx:60`. Contagem: 8 de 9 sem hover; 1 focus-visible:ring-1
- **Correção sugerida:** Campos e DatePicker: transition-colors hover:border-primary/40; Checkbox/Radio: hover:bg-primary/10; Switch desligado: hover:bg-input/80; TabsTrigger inativa: hover:text-foreground hover:bg-background/50; Slider: ring-1 → ring-2; Select: focus: → focus-visible:.
- **Ressalva da conferência:** rg -L não lista ausentes: usar --files-without-match. O aceite exige hover no Slider, mas a mudança não propõe: tirar ou incluir hover:border-primary. Limitar com data-[state=unchecked]: no Checkbox e Switch e data-[state=inactive]: nas Tabs, para não alterar o item ativo. Raio das abas é de comp-34. Reflete em /avaliacao: conferir lá.
- **Destino:** Backlog

#### esta-26 · Dar resposta de pressionado a todas as variantes de Button e ao FilterChip

- **Padronização** · impacto baixo · todas · **só pelo código**
- **Problema:** Só premium, gradient-xp e gradient-success têm active. As 7 variantes comuns não mudam ao toque. O FilterChip não tem active nem disabled, então não dá para travar um filtro durante a carga.
- **Usuário percebe:** No celular, toca em Salvar e não sente que o toque valeu.
- **Evidência:** `src/components/ui/button.tsx:11`; `src/components/ui/filter-chip.tsx:267`. Contagem: 7 de 10 variantes; Button 1.456 usos
- **Correção sugerida:** Na base do buttonVariants: 'active:scale-[0.98] motion-reduce:active:scale-100' (exceto link). FilterChip: prop disabled com 'disabled:opacity-50 disabled:pointer-events-none' e o mesmo active.
- **Ressalva da conferência:** comp-47 e cor-21 apagam variantes de gamificação: fazer depois delas, senão premium fica com dois active. A exceção de link exige active:scale-100 na variante. Escapar o ponto no regex. Reflete em /avaliacao, sem mexer nas âncoras.
- **Destino:** Backlog

#### esta-27 · Tirar aparência de clicável dos selos (Badge)

- **Correção** · impacto baixo · todas · **só pelo código**
- **Problema:** O Badge é informativo, mas escurece no hover e tem anel de foco com 'focus:', como se fosse botão.
- **Usuário percebe:** Passa o mouse no status, ele reage, clica e nada acontece.
- **Evidência:** `src/components/ui/badge.tsx:6` e 10. Contagem: Badge 602 usos (não 591); 1 clicável achado (EventTimeline:175)
- **Correção sugerida:** Remover hover:\* das variantes e o anel da base. Criar a prop interativo que aplica hover e focus-visible:ring-2 para os poucos selos clicáveis.
- **Ressalva da conferência:** A prop interativo não se justifica: o único Badge com onClick achado vira botão em aces-30. Basta remover hover e anel, depois de aces-30.
- **Destino:** Backlog

#### esta-28 · Unificar o hover de linha de tabela em um token

- **Padronização** · impacto baixo · /horas-extras, /recrutamento, /banco-horas, /ponto, todas as telas com TableRow · **só pelo código**
- **Problema:** O TableRow clareia a linha (bg-muted/50). Quatro tabelas usam CLASSE_LINHA_HOVER, que escurece (bg-background/60). O arquivo se declara fonte única, mas o componente base não o usa.
- **Usuário percebe:** Numa tela a linha acende, em outra apaga.
- **Evidência:** `src/components/ui/table.tsx:1`; `src/components/ui/linha-tabela-hover.ts:34`. Contagem: TableRow 423; 3 tabelas usam a constante (não 4); 82 TableRow com hover próprio
- **Correção sugerida:** TableRow passa a importar CLASSE_LINHA_HOVER no lugar de 'transition-colors hover:bg-muted/50'. O tom escuro já foi aprovado como referência, segundo o comentário do próprio arquivo.
- **Ressalva da conferência:** São 3: ExtratoBancoHoras, HistoricoSolicitacoes, TabelaCandidatos. CentralAjustesTabela (/ponto) recusa a constante de propósito: tirar /ponto. /faltas:429 usa hover:bg-accent/30, que vence a base: apagar os hovers avulsos junto. Esforço M. Atinge 4 TableRow de avaliacao: declarar.
- **Destino:** Backlog

#### esta-29 · Mostrar no toque e no teclado as ações que só aparecem no hover

- **Correção** · impacto alto · /recrutamento, /folha, /ferias, /locais-trabalho, /notificacoes, /comunicacao-interna, /auditoria, /departamentos, /colaboradores, /colaboradores/:id, /dashboard, /configuracoes, /premiacoes, /perfil, /esocial, /workflows · **só pelo código**
- **Problema:** Editar, excluir e baixar ficam com opacity-0 até o mouse passar. No Tailwind v4 o group-hover só vale em aparelho com hover, então no celular nunca aparecem; no teclado o foco cai em botão invisível. Pontos: RecrutamentoPage:834/847/857, FolhaPage:229, GerenciamentoPeriodos:272, LocaisTrabalhoPage:227/237, NotificacoesPage:366, notification-center:128, ComunicacaoInternaPage:267/278, AuditoriaPage:255, DepartamentosPage:148, ColaboradorDirectoryGrid:81, ColaboradorDocuments:280, AnalyticsSection:369/494/533/561, ConfiguracoesGeraisTab:306/328, InlineTabs:552, RubricasDialog:410, PainelAuditoriaRoi:219, CampaignWizard:231, PerfilPage:311, esocial/tabs:516, WorkflowDesigner:501.
- **Usuário percebe:** No celular não existe botão para editar ou excluir.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:857`; `src/pages/FolhaPage.tsx:229`; `src/pages/LocaisTrabalhoPage.tsx:237`; `src/components/ferias/GerenciamentoPeriodos.tsx:272`; `src/components/ui/notification-center.tsx:128`. Contagem: 28 pontos em 20 arquivos (não 18)
- **Destino:** Etapa E132

#### esta-30 · Tornar o item da central de notificações acionável por teclado

- **Correção** · impacto médio · todas (sino do cabeçalho) · **só pelo código**
- **Problema:** A linha da notificação é uma div animada com onClick, sem role, tabIndex ou tecla Enter. A não lida também não muda no hover.
- **Usuário percebe:** Quem usa teclado não consegue marcar uma notificação como lida pelo sino.
- **Evidência:** `src/components/ui/notification-center.tsx:105`. Contagem: 1 componente
- **Destino:** Mesmo defeito de aces-27

#### esta-31 · Usar um único sistema de toast (sonner)

- **Padronização** · impacto baixo · /colaboradores/novo, /empresas/novo, todas (provider) · **só pelo código**
- **Problema:** Dois sistemas de aviso ficam montados juntos. O Radix só é usado por CEP, CNPJ e usePendencias, com caixa, tamanho e fechamento diferentes dos 1.300 avisos em sonner.
- **Usuário percebe:** Ao buscar o CEP surge um aviso maior e diferente, que pode cobrir o outro no mesmo canto.
- **Evidência:** `src/providers/ToastProvider.tsx:5`; `src/components/ui/cep-input.tsx:39`; `src/components/ui/cnpj-input.tsx:75`; `src/hooks/usePendencias.ts:36`. Contagem: 3 consumidores (cep-input, cnpj-input, usePendencias)
- **Correção sugerida:** Nos 3 arquivos: toast({title, variant:'destructive'}) → toast.error(title, { description }); demais → toast.success. Remover toaster.tsx, toast.tsx, useToast.ts e o &lt;Toaster /> do provider.
- **Ressalva da conferência:** Remover também as exportações em ui/index.ts:17 e hooks/index.ts:4 e o Toaster em ToastProvider. Apagar useToast.test.ts e ajustar usePendencias.test.tsx, senão o aceite sobre src não zera.
- **Destino:** Backlog

#### esta-32 · Trocar o verde fixo de 'encontrado' em CEP e CNPJ por token

- **Correção** · impacto baixo · /colaboradores/novo, /empresas/novo · **só pelo código**
- **Problema:** O estado de sucesso usa border-green-500, fora dos tokens, e a borda se comunica só por cor.
- **Usuário percebe:** Um verde diferente do verde de sucesso do sistema.
- **Evidência:** `src/components/ui/cep-input.tsx:100`; `src/components/ui/cnpj-input.tsx:134`. Contagem: 2
- **Correção sugerida:** border-green-500 → border-success, garantindo ícone Check em text-success com texto sr-only 'Endereço encontrado' / 'Empresa encontrada'.
- **Ressalva da conferência:** cor-40 cobre também os ícones text-green-500 em cep-input:116 e cnpj-input:149.
- **Destino:** Backlog

### 9.6 Acessibilidade (45)

#### aces-1 · Escurecer o anel de foco do tema claro

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** O token --ring do tema claro é o limão da marca: 1,13:1 no fundo e 1,25:1 no card. O mínimo para indicador de foco é 3:1.
- **Usuário percebe:** Quem navega com Tab no tema claro não vê onde está.
- **Evidência:** `src/index.css:125`; `src/components/ui/select.tsx:27`. Contagem: 1 token
- **Destino:** Etapa E051

#### aces-2 · Tirar o anel de foco de dentro do botão primário

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** A base do Button desenha o anel com ring-inset, por dentro. No variant default o anel limão cai sobre fundo limão (1:1). Mesmo com o --ring escurecido, a cor nova sobre o limão dá 2,74:1.
- **Usuário percebe:** Ao chegar com Tab no botão principal (Salvar, Novo), nada muda na tela, nos dois temas.
- **Evidência:** `src/components/ui/button.tsx:7`. Contagem: 1 componente (1459 usos de &lt;Button)
- **Destino:** Etapa E137

#### aces-3 · Subir o contraste da borda dos campos e caixas de seleção

- **Correção** · impacto alto · todas
- **Problema:** --input é a única marca do limite do campo e dá 1,25:1 a 1,38:1 no claro e 1,11:1 a 1,22:1 no escuro (mínimo 3:1). Na lista do eSocial a caixa ainda usa border-border/40.
- **Usuário percebe:** Caixas de seleção quase invisíveis na lista de eventos do eSocial; campos que parecem parte do fundo.
- **Evidência:** `src/index.css:124` e 263; `src/components/ui/input.tsx:8`; `src/pages/ESocialPage.tsx:594`. Contagem: 2 tokens e 2 caixas
- **Destino:** Etapa E050

#### aces-4 · Trocar o h1 da marca no menu lateral por texto comum

- **Correção** · impacto médio · todas com menu lateral · **só pelo código**
- **Problema:** A marca TIME | PROMO BRINDES é um h1 e aparece antes do título da tela.
- **Usuário percebe:** O leitor de tela anuncia o nome da empresa como título de toda página.
- **Evidência:** `src/components/layout/AppSidebar.tsx:700`. Contagem: 105 de 123 rotas com 2 ou mais h1
- **Destino:** Mesmo defeito de tipo-13

#### aces-5 · Dar um h1 às 7 telas que não têm título principal

- **Correção** · impacto médio · /admin/idempotencia, /admin/operacao, /folha/compliance, /redefinir-senha, /assinar-contrato/:token, /ciencia-medida/:token, /contratacao · **só pelo código**
- **Problema:** O título dessas telas é um CardTitle (h3), ou a tela não tem título. Depois de corrigir a marca, elas ficam sem nenhum H1.
- **Usuário percebe:** Quem abre o link de assinatura ou redefinição de senha com leitor de tela não ouve o título da página; as telas administrativas começam sem nome.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:90`; `src/pages/FolhaCompliancePage.tsx:165`; `src/pages/RedefinirSenhaPage.tsx:103`; `src/pages/AssinarContratoPage.tsx:317`; `src/components/contratacao/TokenInput.tsx:48`. Contagem: 7 rotas (3 internas + 4 públicas)
- **Correção sugerida:** Nas 3 internas, passar title ao PageLayout. Nas 4 públicas, renderizar o título do cartão como h1 com o mesmo estilo, em todos os estados (link inválido, expirado, sucesso).
- **Ressalva da conferência:** As 3 internas se repetem em reda-15 e tipo-11; este é o mais completo, manter este. Depende de aces-4/tipo-13.
- **Destino:** Backlog

#### aces-6 · Fazer o CardTitle seguir a ordem dos títulos

- **Padronização** · impacto médio · 74 rotas · **só pelo código**
- **Problema:** CardTitle é sempre h3, logo abaixo do h1 da tela, e pula o h2. Há casos piores: h1 para h4 em /afastamentos e /sst, h1 para h5 em /administracao-papeis.
- **Usuário percebe:** A navegação por títulos do leitor de tela parece ter seções faltando.
- **Evidência:** `src/components/ui/card.tsx:49`. Contagem: 344 CardTitle em 194 arquivos; 74 de 123 rotas com salto
- **Correção sugerida:** CardTitle passa a aceitar as (h2, h3, h4 ou p), com padrão h2 e mesmas classes. Usar as="h3" nos cartões dentro de seção com h2 e as="p" onde o título é um número de indicador (ex.: ContratosGeradosPage). Depois corrigir h4 e h5 nas 3 rotas citadas.
- **Ressalva da conferência:** Há 2 CardTitle em /avaliacao (área protegida): manter h3 ali ou avisar. Os e2e recrutamento-pipeline ('h2,h3') e feedbacks-padronizacao ('h3') dependem da tag. O CSS global só dá fonte e espaçamento de letra a h1-h6, então o visual não muda.
- **Destino:** Backlog

#### aces-7 · Mover o link Pular para conteúdo para o início da página

- **Correção** · impacto alto · todas com menu lateral · **só pelo código**
- **Problema:** O link fica dentro do main, depois do menu e do cabeçalho, então só recebe foco depois do que deveria pular. O alvo não tem tabIndex.
- **Usuário percebe:** Quem usa teclado passa por todo o menu lateral em cada tela.
- **Evidência:** `src/components/layout/MainLayout.tsx:72` e 77. Contagem: 1 layout; 112 rotas; mais 1 link em index.html
- **Correção sugerida:** Levar o link para primeiro filho do contêiner do MainLayout, antes do AppSidebar, e pôr tabIndex={-1} e outline-hidden em #main-content.
- **Ressalva da conferência:** index.html:66 já tem outro link, 'Pular para o conteúdo principal', apontando para #root, que não pula nada e recebe o primeiro Tab. Sem removê-lo, o aceite falha. Incluir index.html nos arquivos e deixar um só link.
- **Destino:** Backlog

#### aces-8 · Levar o foco ao conteúdo quando a rota muda

- **Correção** · impacto médio · todas com menu lateral · **só pelo código**
- **Problema:** PageTransition observa a rota só para animar. Nenhum código do layout move o foco ou anuncia a nova tela.
- **Usuário percebe:** Depois de escolher um item no menu, o leitor de tela fica em silêncio e o foco continua no menu.
- **Evidência:** `src/components/layout/PageTransition.tsx:184`; `src/components/layout/MainLayout.tsx:70`. Contagem: 0 tratamentos de foco; 1 layout
- **Correção sugerida:** No MainLayout, efeito em location.pathname (menos na primeira carga) que foca #main-content com preventScroll. Não disparar em mudança só de query ou aba.
- **Ressalva da conferência:** Depende do tabIndex de aces-7. Coordenar com nave-4 (rolagem, mesmo arquivo) e nave-1 (location.key remonta a tela ao mudar parâmetro).
- **Destino:** Backlog

#### aces-9 · Dar título próprio na aba do navegador às 21 telas sem PageTitle

- **Padronização** · impacto baixo · /dashboard, /afastamentos, /passivo-trabalhista, /redefinir-senha, /contratos-gerados, /admin/sst/\* · **só pelo código**
- **Problema:** Essas páginas não usam PageTitle nem os contêineres que o incluem, então a aba mostra o título genérico.
- **Usuário percebe:** Várias abas abertas com o mesmo nome; o leitor de tela não diz em que tela está.
- **Evidência:** `src/pages/RedefinirSenhaPage.tsx:103`; `src/pages/PassivoTrabalhistaPage.tsx:244`. Contagem: 22 arquivos de 118 (21 + AuthCallback)
- **Destino:** Mesmo defeito de nave-23

#### aces-10 · Transformar o menu lateral do celular em painel acessível

- **Correção** · impacto alto · todas, abaixo de 768px · **só pelo código**
- **Problema:** O menu aberto é uma div fixa que fecha só com clique no fundo. Não tem papel de diálogo, Esc, contenção do foco nem botão Fechar.
- **Usuário percebe:** No celular com leitor de tela, o menu abre mas o foco segue na tela de trás e não há como fechar.
- **Evidência:** `src/components/layout/MainLayout.tsx:55`. Contagem: 1 painel
- **Destino:** Etapa E127

#### aces-11 · Trocar os 3 modais feitos à mão pelo Dialog ou Sheet do sistema

- **Correção** · impacto médio · /provisoes, todas no celular (Ações Rápidas), primeiro acesso (tour) · **só pelo código**
- **Problema:** Detalhes da Auditoria, Ações Rápidas e o tour são divs fixas com fundo clicável, sem role=dialog, Esc ou contenção do foco.
- **Usuário percebe:** A janela abre, mas o teclado continua navegando no que está atrás; Esc não fecha.
- **Evidência:** `src/pages/ProvisoesPage.tsx:507`; `src/components/layout/MobileQuickActions.tsx:139`; `src/components/onboarding/GuidedTour.tsx:106`. Contagem: 3
- **Correção sugerida:** Provisões: Dialog + DialogTitle. Ações Rápidas: Sheet side="bottom" + SheetTitle. Tour: Dialog + DialogTitle por passo. Conteúdo interno sem mudança.
- **Ressalva da conferência:** MobileQuickActions já está em nave-13: aqui ficar com Provisões e Tour. A tela final Tour Concluído também precisa de DialogTitle.
- **Destino:** Backlog

#### aces-12 · Devolver o foco ao botão que abriu o diálogo

- **Correção** · impacto médio · /administracao-papeis, /cargos, /afastamentos, /admissoes, /desligamentos, /avaliacao · **só pelo código**
- **Problema:** Diálogo controlado por estado, sem DialogTrigger, perde o foco para o body ao fechar: o Radix só devolve ao trigger. Alguns módulos já contornam isso com onCloseAutoFocus.
- **Usuário percebe:** Ao fechar a janela, o teclado volta para o começo da página.
- **Evidência:** `src/components/ui/dialog.tsx:25`. Contagem: 28 de 89 janelas com foco no BODY
- **Destino:** Etapa E128

#### aces-13 · Aplicar a preferência de movimento reduzido no app inteiro

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** MOTION_REDUCED_MODE foi criado para alimentar o MotionConfig, mas só 5 pontos o usam. As demais animações framer-motion ignoram a preferência do sistema, salvo onde há hook local.
- **Usuário percebe:** Quem pediu menos movimento no computador continua vendo cartões e linhas deslizando.
- **Evidência:** `src/lib/motionMode.ts:58`; `src/main.tsx:11`. Contagem: 344 arquivos não-teste importam framer-motion; 5 MotionConfig locais
- **Destino:** Etapa E131

#### aces-14 · Parar as animações CSS contínuas com movimento reduzido

- **Correção** · impacto médio · todas · **só pelo código**
- **Problema:** Os blocos prefers-reduced-motion do index.css cobrem casos pontuais. animate-pulse, animate-bounce e os brilhos infinitos do tailwind.config continuam rodando.
- **Usuário percebe:** Pontos e cartões piscando sem parar para quem tem sensibilidade a movimento.
- **Evidência:** `src/index.css:778`; `src/pages/ESocialPage.tsx:587`. Contagem: 90 animate-pulse e 3 animate-bounce
- **Correção sugerida:** Dentro do media query, com a guarda html:not(.dp-force-motion): animation: none para .animate-pulse, .animate-bounce, .animate-float, .animate-glow-pulse e as classes pulse-glow e streak-fire. Manter .animate-spin, só mais lento, porque indica carregamento.
- **Ressalva da conferência:** Restringir a regra a .animate-pulse e .animate-bounce: animate-float e animate-glow-pulse só aparecem em DesignSystemPage (rota só de desenvolvimento) e não geram CSS; pulse-glow e streak-fire têm 0 usos.
- **Destino:** Backlog

#### aces-15 · Nomear busca e filtros nos componentes compartilhados

- **Correção** · impacto médio · /turnos, /avaliacao, telas com DataTableToolbar · **só pelo código**
- **Problema:** SearchInput e DataTableToolbar usam só placeholder na busca, e o Select de filtro não tem nome.
- **Usuário percebe:** O leitor de tela anuncia o filtro apenas como Todos, sem dizer o que ele filtra.
- **Evidência:** `src/components/ui/search-input.tsx:47`; `src/components/ui/data-table-toolbar.tsx:51` e 82. Contagem: 7 usos de SearchInput e 9 arquivos com DataTableToolbar
- **Correção sugerida:** SearchInput: aria-label={ariaLabel ?? placeholder}. Toolbar: aria-label={searchPlaceholder} no Input e aria-label={filter.label} no SelectTrigger.
- **Ressalva da conferência:** ariaLabel é prop criada pelo próprio achado: dizer isso. 5 dos usos de SearchInput ficam em src/components/avaliacao: declarar que afeta a área protegida só no atributo, sem mudar classe.
- **Destino:** Backlog

#### aces-16 · Dar nome às buscas escritas direto nas telas

- **Correção** · impacto médio · /notificacoes, /colaboradores, /documentos, /afastamentos, /esocial, /organograma, /assinaturas, /comunicacao-interna, /folha/compliance, /contratos-gerados · **só pelo código**
- **Problema:** Campos de busca só com placeholder, que some ao digitar e não é um nome confiável.
- **Usuário percebe:** Com texto digitado, não há indicação do que o campo procura.
- **Evidência:** `src/pages/NotificacoesPage.tsx:290`. Contagem: 22 buscas em 21 arquivos
- **Correção sugerida:** Acrescentar aria-label com o texto do placeholder sem reticências.
- **Ressalva da conferência:** São 21 arquivos, não 20. Conferir também FeriasForm:217 e GerenciamentoPeriodos:168, que aparecem na busca e não estão na lista. comp-31 migra buscas para SearchInput: fazer junto, este vale só para o que sobrar.
- **Destino:** Backlog

#### aces-17 · Dar nome aos filtros Select das telas

- **Correção** · impacto médio · /auditoria, /notificacoes, /rubricas, /colaboradores, /documentos, /esocial, /ferias/programacao, /folha/compliance, /admin/ponto/divergencias · **só pelo código**
- **Problema:** SelectTrigger sem aria-label nem Label. O valor atual (Todos, 2026) vira o único anúncio.
- **Usuário percebe:** Dois ou três filtros lado a lado são anunciados só como Todos.
- **Evidência:** `src/pages/AuditoriaPage.tsx:159`; `src/pages/NotificacoesPage.tsx:297`; `src/pages/RubricasPage.tsx:239`; `src/components/colaboradores/ColaboradorFilters.tsx:48`. Contagem: 43 de 321 SelectTrigger
- **Correção sugerida:** aria-label="Filtrar por &lt;campo>" em cada um. Incluir os 2 select nativos sem nome (GestaoRegistrosPonto:250, GlobalAuditLogTab:100).
- **Ressalva da conferência:** Total é 321, não 317. Dos 43, 2 são de /avaliacao (aces-21) e 2 do data-table-toolbar (aces-15). CampaignWizard:244, AdminPontoDivergencias:440, ESocial:531 e CanalContabilidade:298 são campo de formulário ou ação: nomear pelo campo, sem Filtrar por.
- **Destino:** Backlog

#### aces-18 · Ligar os rótulos soltos aos campos de cadastro e consulta

- **Correção** · impacto alto · /colaboradores/novo, /colaboradores/editar/:id, /holerites, /jornadas, /ponto (importar AFDT) · **só pelo código**
- **Problema:** O rótulo aparece na tela, mas sem htmlFor. CPF, salário e CEP do colaborador estão nesse grupo.
- **Usuário percebe:** Clicar no rótulo CPF não leva ao campo, e o leitor de tela lê só a máscara.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:235` e 331, 451. Contagem: 5 labels em ColaboradorFormPage; os 17 não conferidos um a um
- **Destino:** Etapa E135

#### aces-19 · Nomear as caixas de seleção e chaves das listas

- **Correção** · impacto alto · /esocial, /rubricas, /portal, /ponto, /configuracoes, /dashboard · **só pelo código**
- **Problema:** Checkbox e Switch de linha não têm nome. O texto ao lado não está ligado ao controle.
- **Usuário percebe:** O leitor de tela diz só caixa de seleção ou chave ligada, sem dizer qual evento ou rubrica muda.
- **Evidência:** `src/pages/ESocialPage.tsx:592`; `src/pages/RubricasPage.tsx:492`; `src/components/portal/PortalMeusDadosTab.tsx:166`. Contagem: não conferida
- **Destino:** Etapa E136

#### aces-20 · Rotular os campos que só têm texto de exemplo

- **Correção** · impacto médio · /ponto/kiosk, /admin/sst/epis, /admin/sst/regimento, /contabilidade/canal, /premiacoes, /admin/ponto/divergencias, /provisoes, /ponto · **só pelo código**
- **Problema:** Matrícula e PIN do quiosque, itens de EPI, título do regimento, datas e anexos têm só placeholder ou nada.
- **Usuário percebe:** No quiosque de ponto o campo é lido como 0000. Nos diálogos, o nome do campo some ao digitar.
- **Evidência:** `src/pages/PontoKioskPage.tsx:370`; `src/pages/AdminEpisFichasPage.tsx:340`. Contagem: 22 campos
- **Correção sugerida:** Nos diálogos, Label visível com htmlFor. No quiosque e nos filtros de data, aria-label (Matrícula, PIN pessoal, Data inicial, Data final).
- **Ressalva da conferência:** São 22, não 20. Contém os 14 de reda-34: manter este como o completo. DatePicker já aceita aria-label.
- **Destino:** Backlog

#### aces-21 · Nomear busca e filtros da tela de Desempenho

- **Correção** · impacto médio · /avaliacao · **só pelo código**
- **Problema:** A busca de ciclos e dois Select não têm nome acessível.
- **Usuário percebe:** O seletor de ciclo é anunciado só pelo valor atual.
- **Evidência:** `src/components/avaliacao/TodosCiclosTable.tsx:214`; `src/pages/AvaliacaoPage.tsx:1208`. Contagem: 3 controles
- **Correção sugerida:** Só acrescentar aria-label: Buscar ciclos, Filtrar por situação, Ciclo de avaliação. Nenhuma classe muda, então as âncoras do layout congelado ficam intactas.
- **Ressalva da conferência:** O verificador compara trecho literal, e um deles é a tag SelectTrigger inteira, fechada logo após o className. Pôr aria-label nessa tag quebra a âncora gatilho-ciclo: atualizar o baseline no mesmo PR, com aval do dono, ou nomear por outro caminho.
- **Destino:** Backlog

#### aces-22 · Dar nome aos botões de ícone que ainda não têm

- **Correção** · impacto alto · /login, /dashboard, /perfil, /folha, /folha/calcular · **só pelo código**
- **Problema:** Mostrar senha, marcar notificação como lida, trocar foto, pontos de paginação, pontos do tour e os ícones de ajuda da folha não têm texto nem aria-label.
- **Usuário percebe:** O leitor de tela diz só botão, inclusive no login.
- **Evidência:** `src/pages/LoginPage.tsx:531`; `src/components/dashboard/AnalyticsSection.tsx:461`; `src/components/dashboard/analytics/PendenciasDetailDialog.tsx:499`; `src/pages/PerfilPage.tsx:309`; `src/components/onboarding/GuidedTour.tsx:198`; `src/components/folha/FolhaKPIs.tsx:41`. Contagem: 5 botões e 2 TooltipTrigger
- **Destino:** Etapa E136

#### aces-23 · Nomear os controles e o estado do menu lateral recolhido

- **Correção** · impacto médio · todas com menu lateral · **só pelo código**
- **Problema:** Recolhido, o menu tira os textos da busca, Dar Feedback e Instalar App sem pôr aria-label. O estado do sistema vira um ponto de 8px só por cor, em div que não recebe foco. A nav também não tem nome.
- **Usuário percebe:** Botões mudos no menu recolhido, e quem não distingue verde de vermelho não sabe se o sistema caiu.
- **Evidência:** `src/components/layout/AppSidebar.tsx:789` e 740, 607, 761. Contagem: 4 pontos
- **Correção sugerida:** aria-label nos 3 botões e aria-label="Menu principal" na nav. No estado recolhido, trocar o ponto por ícone h-4 w-4 (CheckCircle2, AlertCircle ou Loader2) com role="status" e texto em sr-only.
- **Ressalva da conferência:** O aria-label da nav repete nave-32: fazer em um só.
- **Destino:** Backlog

#### aces-24 · Tornar os cartões clicáveis do dashboard acessíveis por teclado

- **Correção** · impacto alto · /dashboard, telas com MetricCard com destino · **só pelo código**
- **Problema:** Cartões que navegam são MotionCard ou motion.div só com onClick. Não recebem foco, não respondem a Enter e não são anunciados como link.
- **Usuário percebe:** Quem usa teclado não abre Workflows, Auditoria ou Passivo a partir do dashboard; com o mouse, não dá para abrir em nova aba.
- **Evidência:** `src/components/dashboard/AnalyticsSection.tsx:291` e 607; `src/components/dashboard/MetricCard.tsx:190`. Contagem: 10
- **Destino:** Etapa E133

#### aces-25 · Dar acesso por teclado às linhas de tabela clicáveis

- **Correção** · impacto alto · /provisoes, /workflows, /planos-saude, /seguros-vida, /auditoria, /colaboradores · **só pelo código**
- **Problema:** O clique na linha abre detalhes, mas a linha não recebe foco. Em Provisões e Workflows não há outro caminho; em Planos e Seguros o detalhe expande só pela linha.
- **Usuário percebe:** Sem mouse, não é possível abrir o detalhe da auditoria de provisões nem a execução de um fluxo.
- **Evidência:** `src/pages/ProvisoesPage.tsx:461`; `src/pages/PlanosSaudePage.tsx:497`; `src/pages/AuditoriaPage.tsx:226`; `src/components/colaboradores/ColaboradorTable.tsx:58`. Contagem: 2 tabelas sem alternativa, não 4
- **Destino:** Etapa E134

#### aces-26 · Mostrar no foco e no toque as ações que só surgem com o mouse

- **Correção** · impacto alto · /colaboradores, /auditoria, /folha, /notificacoes, /locais-trabalho, /recrutamento, /departamentos, /comunicacao-interna, /configuracoes, /dashboard, /perfil · **só pelo código**
- **Problema:** Botões de editar, excluir e ver usam opacity-0 group-hover:opacity-100 sem regra de foco. Recebem Tab invisíveis e, em tela de toque, não há hover para revelá-los.
- **Usuário percebe:** No celular não se vê o botão de editar; no teclado o foco some.
- **Evidência:** `src/pages/AuditoriaPage.tsx:255`; `src/components/colaboradores/ColaboradorDirectoryGrid.tsx:81`. Contagem: 28 pontos (40 linhas no rg, com decorativos e já corretos)
- **Destino:** Etapa E132

#### aces-27 · Trocar os itens de notificação clicáveis por botões e indicar não lida em texto

- **Correção** · impacto médio · todas (sino do cabeçalho), /notificacoes · **só pelo código**
- **Problema:** Marcar como lida depende de clique em div ou li sem teclado. A diferença entre lida e não lida é um ponto limão de 8px e um fundo a 3%.
- **Usuário percebe:** Pelo teclado não dá para marcar uma notificação; o leitor de tela não diz quais são novas.
- **Evidência:** `src/components/ui/notification-center.tsx:105` e 119; `src/components/notifications/NotificationBell.tsx:53`. Contagem: 2 componentes em uso
- **Correção sugerida:** A área do texto vira &lt;button type="button"> com w-full text-left e o botão Excluir fica como irmão. Junto ao ponto, &lt;span className="sr-only">Não lida&lt;/span>. A lista usa ul/li.
- **Ressalva da conferência:** NotificationItem e NotificationList só aparecem em index.ts e testes: tirar da contagem. Contém esta-30 (só notification-center): fundir aqui.
- **Destino:** Backlog

#### aces-28 · Tornar os cartões de escolha e atalho acessíveis por teclado

- **Correção** · impacto alto · /gerador-documentos, /portal, /folha, /ferias, /colaboradores (grade) · **só pelo código**
- **Problema:** Card e div com onClick servem de botão ou link: tipo de pagamento, modelo de documento, atalhos do portal, evento de férias, cartão do colaborador.
- **Usuário percebe:** No assistente de pagamento, PIX ou CNAB só se escolhe com o mouse, e a opção marcada não é anunciada.
- **Evidência:** `src/components/folha/PagamentoBancarioWizard.tsx:122`; `src/pages/GeradorDocumentosPage.tsx:340`; `src/components/portal/PortalOverviewTab.tsx:324`; `src/components/ferias/CalendarioFerias.tsx:131`; `src/components/colaboradores/ColaboradorDirectoryGrid.tsx:66`. Contagem: 9 pontos em 7 arquivos
- **Correção sugerida:** Navegação: Link esticado no título. Seleção: botão no título do cartão com aria-pressed; em PIX/CNAB, RadioGroup. Anel focus-visible:ring-2 ring-ring em todos.
- **Destino:** Backlog

#### aces-29 · Abrir as áreas de envio de arquivo pelo teclado

- **Correção** · impacto alto · /importacao, /documentos, /portal · **só pelo código**
- **Problema:** A área tracejada é uma div que aciona um input escondido com display none. O FileUploadField do sistema já resolve isso com role, tabIndex e teclas.
- **Usuário percebe:** Sem mouse não é possível escolher a planilha ou o documento.
- **Evidência:** `src/pages/ImportacaoPage.tsx:80`. Contagem: 3
- **Correção sugerida:** Aplicar o padrão de FileUploadField.tsx:104: role="button", tabIndex={0}, Enter e Espaço, aria-label Selecionar arquivo e anel de foco.
- **Ressalva da conferência:** Em DocumentosPage o Label usa htmlFor apontando para uma div, que não é rotulável: usar aria-labelledby.
- **Destino:** Backlog

#### aces-30 · Trocar os Badges de filtro da linha do tempo por botões

- **Correção** · impacto médio · /dashboard · **só pelo código**
- **Problema:** O filtro de eventos usa Badge com onClick: sem foco, sem estado anunciado, texto de 10px e altura abaixo de 24px.
- **Usuário percebe:** Não dá para filtrar eventos pelo teclado, e no toque o alvo é pequeno.
- **Evidência:** `src/components/dashboard/EventTimeline.tsx:179`. Contagem: 1 ponto com 6 opções
- **Correção sugerida:** Usar o filter-chip de src/components/ui/filter-chip.tsx ou Button size="sm" com aria-pressed e altura mínima de 24px.
- **Destino:** Backlog

#### aces-31 · Incluir scope="col" no cabeçalho de tabela padrão

- **Padronização** · impacto médio · todas com tabela · **só pelo código**
- **Problema:** TableHead renderiza th sem scope. Só 4 arquivos informam à mão.
- **Usuário percebe:** Em tabela larga, o leitor de tela pode ler o valor sem dizer a coluna.
- **Evidência:** `src/components/ui/table.tsx:1`. Contagem: 25 com scope de 1077 (996 TableHead e 81 th)
- **Correção sugerida:** No TableHead, scope="col" como padrão antes de {...props}, para permitir trocar. Nas tabelas com th nativo, acrescentar à mão.
- **Destino:** Backlog

#### aces-32 · Nomear as 28 colunas de cabeçalho vazio

- **Correção** · impacto baixo · /folha, /convenios, /auditoria, /feriados, /lotacoes, /pensoes, /seguros-vida, /escalas, /colaboradores/:id · **só pelo código**
- **Problema:** A coluna de ações tem th vazio.
- **Usuário percebe:** O leitor de tela entra numa coluna sem nome antes dos botões da linha.
- **Evidência:** `src/pages/FolhaPage.tsx:206`; `src/pages/ConveniosPage.tsx:324`. Contagem: 28
- **Correção sugerida:** &lt;TableHead ...>&lt;span className="sr-only">Ações&lt;/span>&lt;/TableHead>, ou Expandir e Selecionar quando for o caso.
- **Ressalva da conferência:** O regex do aceite pega 27 e ignora th simples: passaria com PassivoTrabalhista:585 ainda vazio.
- **Destino:** Backlog

#### aces-33 · Dar nome às tabelas

- **Padronização** · impacto baixo · todas com tabela · **só pelo código**
- **Problema:** Quase nenhuma tabela tem caption ou aria-label. Onde há várias na mesma tela, não se distinguem.
- **Usuário percebe:** Na lista de tabelas do leitor de tela, todas aparecem sem nome.
- **Evidência:** `src/pages/FolhaPage.tsx:206`; `src/components/ui/table.tsx:1`. Contagem: 192 tabelas (171 Table e 21 table); 3 com caption
- **Correção sugerida:** aria-label com o texto do título do cartão ou da tela. Começar pelos contêineres compartilhados (EntityPageContainer usa title) e pelas telas com 3 ou mais tabelas: AdminManutencaoObservabilidade, Seguranca, SegurosVida, Vales, AdministracaoPapeis, InlineTabs, ResultadoRescisao, ArquivosFiscaisPanel.
- **Ressalva da conferência:** As 3 com caption são TabelaCandidatos, DesempenhoVagasDialog e ListaEscalas.
- **Destino:** Backlog

#### aces-34 · Dar título acessível aos 4 diálogos que não têm

- **Correção** · impacto médio · /folha, /workflows, /ponto · **só pelo código**
- **Problema:** O título visível é h2 ou h3 comum, fora do DialogTitle. O diálogo abre sem nome e o Radix acusa erro no console.
- **Usuário percebe:** O leitor de tela anuncia só diálogo ao abrir o assistente de folha ou o arquivo de pagamento.
- **Evidência:** `src/components/folha/CalculoFolhaWizard.tsx:206`; `src/components/folha/PagamentoBancarioWizard.tsx:100`; `src/pages/WorkflowsPage.tsx:666`; `src/components/ponto/PontoAdjustmentRequests.tsx:483`. Contagem: 4 de 216
- **Correção sugerida:** Trocar h2/h3 por DialogTitle com as mesmas classes e o p logo abaixo por DialogDescription. No Sheet do ponto, SheetTitle em sr-only Detalhes da solicitação.
- **Destino:** Backlog

#### aces-35 · Definir a descrição dos diálogos sem DialogDescription

- **Padronização** · impacto baixo · /seguros-vida, /afastamentos, /integracoes, /planos-saude, /vales, e outras · **só pelo código**
- **Problema:** 137 diálogos não têm descrição e só 1 declara aria-describedby={undefined}. O Radix emite aviso e o atributo aponta para id inexistente.
- **Usuário percebe:** Em diálogos de decisão, quem usa leitor de tela não ouve a explicação antes dos campos.
- **Evidência:** `src/components/ui/dialog.tsx:25`; `src/components/ponto/PontoAdjustmentRequests.tsx:483`. Contagem: 136 de 216 em 103 arquivos
- **Correção sugerida:** Regra: diálogo que explica ou confirma algo usa DialogDescription no texto já existente; formulário simples recebe aria-describedby={undefined}. Não inventar texto. Fazer por módulo.
- **Ressalva da conferência:** Grande para uma sessão: fatiar por módulo. Janelas de /avaliacao, se houver, tratar como área protegida.
- **Destino:** Backlog

#### aces-36 · Dar nome e resumo em texto aos gráficos

- **Correção** · impacto médio · /dashboard-executivo, /indicadores-pessoal, /relatorios, /folha, /beneficios, /ferias, /ponto, /sst, /passivo-trabalhista, /provisoes, /seguranca, /admin/telemetria · **só pelo código**
- **Problema:** Nenhum ResponsiveContainer tem nome ou alternativa. O recharts deixa o gráfico focável, mas sem dizer o que é.
- **Usuário percebe:** Quem não vê o gráfico não recebe nenhum dado dele.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:391`; `src/pages/IndicadoresPessoalPage.tsx:263`. Contagem: 51 em 24 arquivos
- **Correção sugerida:** Criar um invólucro fino em components/ui (ex.: GraficoAcessivel) com &lt;figure aria-label={titulo}> e &lt;figcaption className="sr-only"> com o resumo (período, maior e menor valor). Aplicar começando por DashboardExecutivo (7), Telemetry (4), Relatorios (4) e Metabase (4).
- **Ressalva da conferência:** GraficoAcessivel é componente criado pelo próprio achado: dizer isso.
- **Destino:** Backlog

#### aces-37 · Tratar os 12 SVGs desenhados à mão

- **Correção** · impacto baixo · /dashboard, /esocial, /ponto, /lgpd, /configuracoes, /workflows, /colaboradores/:id, /login · **só pelo código**
- **Problema:** Roscas, minigráficos e ícones em svg não têm role, nome nem aria-hidden.
- **Usuário percebe:** A nota de saúde do RH ou o score do eSocial podem ser lidos como imagem sem descrição.
- **Evidência:** `src/components/dashboard/DonutChart.tsx:82`; `src/components/dashboard/WorkforceHealthScore.tsx:158`. Contagem: 12
- **Correção sugerida:** Se o valor já está em texto ao lado, aria-hidden="true" (WorkforceHealthScore, ESocialComplianceScore, PontoGeoAnalytics, LGPDPage, PontoClockRegister, ErrorBoundary, LoginPage). Se o svg é o único portador do dado, role="img" e aria-label com o valor (DonutChart, MiniSparkline, FeriasResumoTab, GlobalAuditLogTab, WorkflowDesigner).
- **Ressalva da conferência:** GlobalAuditLogTab:216 é ícone de traço de 24px, não portador de dado: aria-hidden, não role=img. DonutChart traz o total em text dentro do svg: o aria-label tem de incluir total e segmentos.
- **Destino:** Backlog

#### aces-38 · Repassar o valor da barra de progresso ao leitor de tela

- **Correção** · impacto médio · todas com barra de progresso · **só pelo código**
- **Problema:** Progress separa value das props e não o repassa ao Root, então o Radix trata a barra como indeterminada. Também não há nome.
- **Usuário percebe:** A barra em 80% é anunciada como progresso sem valor.
- **Evidência:** `src/components/ui/progress.tsx:7` e 11. Contagem: 18 usos em 16 arquivos; 0 com aria-label
- **Correção sugerida:** Passar value={value} ao ProgressPrimitive.Root e aria-label nos usos sem texto associado.
- **Ressalva da conferência:** São 18 usos, não 22. Limitar o valor a 0-100 antes de repassar: acima do máximo o Radix o descarta.
- **Destino:** Backlog

#### aces-39 · Anunciar carregamento no Spinner e silenciar o Skeleton

- **Correção** · impacto médio · todas · **só pelo código**
- **Problema:** Spinner é só um ícone girando, sem role nem texto. Skeleton não tem aria-hidden.
- **Usuário percebe:** Quem usa leitor de tela não sabe que a tela está carregando.
- **Evidência:** `src/components/ui/spinner.tsx:20`. Contagem: 214 Spinner e 112 Skeleton
- **Correção sugerida:** Spinner: &lt;span role="status"> com o ícone aria-hidden e texto sr-only Carregando, com prop label opcional e opção decorativo para uso dentro de botão que já troca o texto. Skeleton: aria-hidden="true".
- **Ressalva da conferência:** Risco: 11 testes usam getByRole('status') e podem achar mais de um. O className do Spinner tem de continuar no elemento que recebe tamanho e margem.
- **Destino:** Backlog

#### aces-40 · Traduzir os rótulos invisíveis que ainda estão em inglês

- **Correção** · impacto baixo · todas · **só pelo código**
- **Problema:** Close no Sheet, Breadcrumb e Home na trilha, e os nomes padrão Notifications e Notification dos dois toasters são lidos com voz em português.
- **Usuário percebe:** O leitor de tela mistura inglês em controles básicos.
- **Evidência:** `src/components/ui/sheet.tsx:51`; `src/components/layout/Breadcrumbs.tsx:110` e 115; `src/components/ui/sonner.tsx:6`; `src/components/ui/toaster.tsx:7`. Contagem: 3 linhas no rg do aceite
- **Correção sugerida:** Close para Fechar; Breadcrumb para Trilha de navegação; Home para Início; Sonner com containerAriaLabel="Notificações"; ToastProvider label="Notificação", ToastViewport label="Notificações ({hotkey})" e ToastClose com aria-label="Fechar".
- **Ressalva da conferência:** Contém reda-16 com textos divergentes; nave-16 usa Início: escolher um texto único. Atualizar Breadcrumbs.test.tsx:75 e 90, que fixam Home e Breadcrumb. esta-31 pode eliminar o toaster Radix.
- **Destino:** Backlog

#### aces-41 · Exibir a trilha de navegação uma vez só, com página atual e alvo maior

- **Correção** · impacto médio · /colaboradores/novo, /colaboradores/:id, /empresas/novo, /beneficios/novo, /promo-brindes/vinculos, demais subpáginas
- **Problema:** Header e PageLayout mostram a mesma trilha: duas nav iguais na tela. O último item não tem aria-current, a casinha mede 14x14px e os links têm 17px de altura.
- **Usuário percebe:** O caminho Colaboradores > Novo aparece duas vezes, a 60px de distância, e a casinha é difícil de tocar.
- **Evidência:** `src/components/layout/Header.tsx:54`; `src/components/layout/PageLayout.tsx:68`; `src/components/layout/Breadcrumbs.tsx:117` e 124. Contagem: 2 trilhas; 86 de 118 páginas usam PageLayout
- **Destino:** Mesmo defeito de nave-15

#### aces-42 · Aumentar a área de toque dos controles com menos de 24px

- **Correção** · impacto médio · /dashboard, /esocial, /desligamentos, /banco-horas, /beneficios/novo, /organograma, /turnos · **só pelo código**
- **Problema:** Checkbox (16px), ajuda (14px) e menu do extrato de horas (22px) ficam abaixo de 24px.
- **Usuário percebe:** No toque é fácil errar a caixa ou abrir a linha errada.
- **Evidência:** `src/components/ui/checkbox.tsx:1`; `src/components/ui/info-tooltip.tsx:45`; `src/components/banco-horas/ExtratoBancoHoras.tsx:711`. Contagem: 3 controles conferidos; total não conferido
- **Correção sugerida:** Sem mudar o desenho: em Checkbox e InfoTooltip, relative com after:absolute after:-inset-1 no Checkbox e after:-inset-[5px] no InfoTooltip. No extrato, h-6 w-6. Nos inputs nativos de benefícios, usar o Checkbox. Links de texto isolados recebem min-h-6 inline-flex items-center.
- **Ressalva da conferência:** alvoMenor24 mede a caixa do elemento e não vê o ::after: o aceite falharia mesmo corrigido. Pôr nos arquivos os links de e-mail do organograma e o botão 66x20 de /banco-horas, ou tirá-los. As caixas nativas de BeneficioForm já estão em comp-27; o botão de 22px se sobrepõe a espa-27.
- **Destino:** Backlog

#### aces-43 · Devolver o indicador de foco onde o contorno foi removido

- **Correção** · impacto médio · /premiacoes, /dashboard e telas com ajuda · **só pelo código**
- **Problema:** Selects de filtro de Premiações e o botão de ajuda removem o outline sem pôr anel. O InfoTooltip só muda de cor.
- **Usuário percebe:** O foco desaparece ao passar pelos filtros e ícones de ajuda.
- **Evidência:** `src/components/premiacoes/PainelAuditoriaRoi.tsx:85`; `src/pages/PremiacoesPage.tsx:453`; `src/components/ui/info-tooltip.tsx:45`. Contagem: 5 (4 select nativos e o InfoTooltip)
- **Correção sugerida:** focus-visible:ring-2 focus-visible:ring-ring rounded-sm no controle, ou focus-within:ring-2 focus-within:ring-ring no contêiner do filtro.
- **Ressalva da conferência:** Se comp-26 trocar os select nativos antes, sobra só o InfoTooltip.
- **Destino:** Backlog

#### aces-44 · Acompanhar com texto os alertas indicados só por ponto colorido

- **Correção** · impacto médio · /epis, /exames, /medidas-disciplinares, /recrutamento · **só pelo código**
- **Problema:** Ponto vermelho ou laranja pulsante nos indicadores e ponto de status da vaga informam estado só pela cor. Na vaga, o title está num elemento aria-hidden.
- **Usuário percebe:** Quem não distingue as cores não sabe que o indicador pede ação ou que a vaga está fechada.
- **Evidência:** `src/components/epis/EpiKPIs.tsx:98`; `src/components/exames/ExameKPIs.tsx:119`; `src/components/medidas-disciplinares/MedidasKPIs.tsx:92`; `src/components/recrutamento/AnalyticsVagas.tsx:108`. Contagem: 5 em 4 arquivos
- **Correção sugerida:** Nos indicadores, trocar o ponto por AlertTriangle h-4 w-4 na cor semântica, parado, com sr-only Requer atenção. Em AnalyticsVagas, tirar aria-hidden e pôr sr-only com o texto do title.
- **Ressalva da conferência:** comp-3 troca os três primeiros por MetricCard: fazer junto ou depois.
- **Destino:** Backlog

#### aces-45 · Ligar a mensagem de erro ao campo nos formulários que não usam FormField

- **Correção** · impacto alto · /colaboradores/novo, /empresas/novo, /afastamentos, /admin/sst/cat · **só pelo código**
- **Problema:** O erro é um parágrafo vermelho solto: sem role=alert, sem aria-invalid e sem aria-describedby. O FormField do sistema já faz isso.
- **Usuário percebe:** Ao salvar com erro no CPF ou CNPJ, o leitor de tela não avisa qual campo falhou.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:238`; `src/pages/EmpresaFormPage.tsx:206`; `src/components/afastamentos/AfastamentoForm.tsx:258`; `src/pages/AdminCatPage.tsx:297`. Contagem: 10 mensagens em 4 arquivos
- **Correção sugerida:** Em cada par: id e role="alert" na mensagem, aria-invalid e aria-describedby no controle, como em FormField.tsx.
- **Ressalva da conferência:** CPFInput, CNPJInput e CurrencyInput aceitam id mas não repassam aria-\*: incluir a extensão das props nos arquivos. O visual do aria-invalid vem de esta-24.
- **Destino:** Backlog

### 9.7 Textos e formatos (49)

#### reda-1 · Completar os rótulos do breadcrumb e parar de chamar tela conhecida de "Detalhes"

- **Correção** · impacto alto · /admin/security, /admin/sst/clinicas, /admin/diagnostico-migracao, /admin/idempotencia, /folha/compliance, /ferias/programacao, /medidas-disciplinares/analytics, /configuracoes/contratos-templates, /ponto/kiosk, /promo-brindes/vinculos
- **Problema:** routeLabels não tem 26 segmentos usados em rotas. O rótulo é montado a partir do endereço (sem acento, em inglês ou sigla em minúscula) ou vira "Detalhes" quando o pai é conhecido. O segmento /admin aparece como link, mas não há rota para ele em App.tsx.
- **Usuário percebe:** Lê "Admin > Sst > Clinicas" ou "Folha de Pagamento > Detalhes" e não sabe em que tela está; o link "Admin" não leva a uma tela.
- **Evidência:** `src/components/layout/Breadcrumbs.tsx:97` e 91. Contagem: 29 de 37 rotas com 2+ segmentos sem rótulo; tirando token, callback, kiosk e preview, sobram 22 internas
- **Destino:** Etapa E126

#### reda-2 · Corrigir os rótulos do menu sem preposição ou abreviados

- **Correção** · impacto médio · /controle-acesso, /gerador-documentos, /pesquisas-clima, /canal-etica, /contabilidade/canal, /folha/compliance, /promo-brindes/vinculos, /admin/diagnostico-migracao
- **Problema:** Oito itens do menu omitem a preposição ou abreviam a palavra, enquanto a tela traz o nome correto.
- **Usuário percebe:** Lê "Controle Acesso", "Gerador Docs" e "Canal Ética", que parecem erro de português.
- **Evidência:** `src/components/layout/AppSidebar.tsx:170` e 221, 129, 247. Contagem: 8
- **Destino:** Etapa E147

#### reda-3 · Usar um só nome por tela no menu, no título e na aba do navegador

- **Padronização** · impacto alto · /descontos, /premiacoes, /despesas, /admin/sst/clinicas, /calculadora-rescisao, /financeiro-bancario, /medidas-disciplinares/analytics, /admin/ponto/divergencias, /admin/security, /epis, /exames, /afastamentos, /faltas, /holerites, /recrutamento, /relatorios, /times, /workflows
- **Problema:** Só 39 de 97 itens do menu têm o mesmo nome do título da tela. Há telas com três nomes: menu, h1 e aba do navegador.
- **Usuário percebe:** Clica em "Descontos & Consignados" e cai em "Hub de Descontos Estratégicos"; clica em "Clínicas Parceiras" e vê "Clínicas Credenciadas". Fica em dúvida se abriu a tela certa.
- **Evidência:** `src/components/layout/AppSidebar.tsx:181` e 266; `src/pages/DescontosPage.tsx:169`; `src/pages/DespesasPage.tsx:202`. Contagem: não conferida (nave-24 mede 28 de 79 em menu x aba)
- **Destino:** Etapa E147

#### reda-4 · Remover o selo "10/10" e o slogan em inglês das telas

- **Correção** · impacto médio · /premiacoes, /descontos, /afastamentos, /recrutamento
- **Problema:** Cinco textos de tela trazem "10/10", uma nota sem significado para quem usa o sistema. Um deles é uma faixa inteira: "Financial Wellness Hub 10/10 Ativado".
- **Usuário percebe:** Vê "Premiações 10/10" no menu e uma faixa em inglês sem função no topo de Descontos.
- **Evidência:** `src/components/layout/AppSidebar.tsx:125`; `src/pages/DescontosPage.tsx:176`; `src/pages/PremiacoesPage.tsx:408`; `src/pages/AfastamentosPage.tsx:295`; `src/pages/RecrutamentoPage.tsx:459`. Contagem: 5
- **Destino:** Etapa E147

#### reda-5 · Tirar "10/10" do nome da aba e da matriz em Avaliação

- **Ajuste** · impacto baixo · /avaliacao · **só pelo código**
- **Problema:** A aba do navegador mostra "Performance & Gestão 10/10" e a matriz mostra "Matriz Nine-Box 10/10".
- **Usuário percebe:** Vê uma nota sem sentido no nome da tela e da matriz.
- **Evidência:** `src/pages/AvaliacaoPage.tsx:1139`; `src/components/avaliacao/NineBoxMatriz.tsx:117`. Contagem: 2
- **Correção sugerida:** 'Performance & Gestão 10/10' -> 'Gestão de Desempenho'; 'Matriz Nine-Box 10/10' -> 'Matriz Nine-Box'. Só texto; não mexer em estrutura nem classe, e conferir antes se o texto é âncora do baseline.
- **Ressalva da conferência:** O texto não é âncora de docs/protegido/desempenho-layout.baseline.json; o risco pode ser B. O PageTitle também entra na nave-24: coordenar.
- **Destino:** Backlog

#### reda-6 · Trocar "Supabase" por linguagem de usuário nos avisos de Avaliação

- **Correção** · impacto médio · /avaliacao · **só pelo código**
- **Problema:** Quatro avisos citam o fornecedor do banco de dados.
- **Usuário percebe:** Lê "Ciclo criado e salvo no Supabase." e não sabe o que é.
- **Evidência:** `src/pages/AvaliacaoPage.tsx:400` e 702. Contagem: 4
- **Correção sugerida:** 'Ciclo criado e salvo no Supabase.' -> 'Ciclo criado.'; 'Ciclo excluído do Supabase.' -> 'Ciclo excluído.'; '… excluído do Supabase.' -> '… excluído.'; 'Não foi possível carregar os ciclos do Supabase. A lista anterior foi preservada.' -> 'Não foi possível carregar os ciclos. A lista anterior foi mantida.'
- **Ressalva da conferência:** Os comentários do arquivo também citam Supabase e podem ficar; o aceite precisa mirar só os textos.
- **Destino:** Backlog

#### reda-7 · Trocar as descrições de marketing das telas pelo que a tela faz

- **Correção** · impacto médio · /colaboradores, /dashboard, /premiacoes, /beneficios, /passivo-trabalhista, /colaboradores/novo, /ponto, /ferias
- **Problema:** Subtítulos e títulos usam "talentos", "capital humano", "estratégico", "inteligente" e "avançada" sem informar o que há na tela.
- **Usuário percebe:** Lê "Gestão analítica de 13 talentos da organização" onde bastava "13 colaboradores".
- **Evidência:** `src/pages/ColaboradoresPage.tsx:300`; `src/components/dashboard/DashboardHeader.tsx:23`; `src/pages/PremiacoesPage.tsx:413`; `src/pages/PassivoTrabalhistaPage.tsx:246`. Contagem: 10 linhas de tela no aceite corrigido (7 no original, mais 2 em testes)
- **Correção sugerida:** Colaboradores -> '{total} colaboradores cadastrados'; Dashboard -> 'Resumo do departamento pessoal'; Premiações -> 'Campanhas, metas e pagamentos'; Benefícios:77 'Benefícios Inteligentes' -> 'Benefícios' e :80 -> 'Planos, adesões e custos'; Passivo -> 'Férias, 13º, FGTS e encargos provisionados'; ColaboradorFormPage:160 'novo talento' -> 'novo colaborador'; GestaoPontoAnalytics:225 -> 'Painel do ponto'; GestaoRegistrosPonto:219 -> 'Controle de ponto'; command-palette:709 'Busca Inteligente' -> 'Busca'; GuidedTour:23 'Dashboard Inteligente' -> 'Dashboard'; FeriasInsights:72 'Excelência Operacional' -> 'Sem pendências'.
- **Ressalva da conferência:** O aceite omite 'novo talento', 'Dashboard Inteligente' e 'Análise estratégica de obrigações'. Atualizar DashboardHeader.test.tsx:30 e FeriasInsights.test.tsx:49. BeneficiosPage:77 sobrepõe nave-24.
- **Destino:** Backlog

#### reda-8 · Reescrever o quadro de validação da folha em português direto

- **Correção** · impacto médio · /folha/calcular · **só pelo código**
- **Problema:** O quadro que diz se a folha tem erro chama-se "Audit Smart Validation", mostra "Score:" e comemora com "Folha de Excelência!".
- **Usuário percebe:** No passo mais crítico do mês, precisa decifrar um título em inglês para saber se pode fechar a folha.
- **Evidência:** `src/components/folha/FolhaValidationAlerts.tsx:106` e 163. Contagem: 4
- **Correção sugerida:** 'Audit Smart Validation' -> 'Conferência da folha'; 'Score: {finalScore}/100' -> 'Nota: {finalScore} de 100'; 'Folha de Excelência!' -> 'Nenhuma divergência encontrada'; 'fora da curva esperada' -> 'fora da faixa esperada'.
- **Ressalva da conferência:** O aceite omite a linha 71. Atualizar FolhaValidationAlerts.test.tsx:26,31 e alertaCalculoFolha.test.tsx:129,136,137, que fixam os textos atuais.
- **Destino:** Backlog

#### reda-9 · Trocar Headcount por "Colaboradores" e Turnover por "Rotatividade"

- **Padronização** · impacto médio · /dashboard, /dashboard-executivo, /indicadores-pessoal, /relatorios, /desligamentos
- **Problema:** Os dois indicadores principais aparecem em inglês, embora o próprio sistema já use "Colaboradores Ativos" para o mesmo número em outra tela.
- **Usuário percebe:** Vê "Headcount 9" no painel executivo e "Colaboradores Ativos 9" nos relatórios e pensa que são medidas diferentes.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:104` e 128; `src/components/dashboard/AnalyticsSection.tsx:362`; `src/pages/IndicadoresPessoalPage.tsx:115`. Contagem: 23 linhas em 10 arquivos .tsx (cerca de 12 Headcount e 11 Turnover)
- **Correção sugerida:** 'Headcount' -> 'Colaboradores ativos'; 'Headcount por Departamento' -> 'Colaboradores por departamento'; 'Evolução Headcount' -> 'Evolução do quadro'; 'Turnover' -> 'Rotatividade'; 'Turnover Mensal (%)' -> 'Rotatividade mensal (%)'. Só texto; manter nomes de variáveis, dataKey e colunas.
- **Ressalva da conferência:** Incluir FolhaDashboard.tsx:118, RelatoriosAgendadosTab:136 e o texto de src/constants/tooltips.ts:61. Atualizar testes: MetabaseEmbedFallback, RelatoriosAnalyticsTab, FolhaDashboard, AnalyticsSection, WorkforceHealthScore, IndicadoresPessoalPage.
- **Destino:** Backlog

#### reda-10 · Trocar Timeline, Upload, Insights e Kanban pelos termos em português

- **Padronização** · impacto médio · /colaboradores/:id, /dashboard-executivo, /esocial, /medidas-disciplinares, /afastamentos, /documentos, /ferias, /ponto, /admissoes
- **Problema:** Abas, botões e títulos usam termos em inglês com equivalente direto em português.
- **Usuário percebe:** Encontra "Timeline" ao lado de "Histórico", "Fazer Upload" e "Workflow (Kanban)" em telas de rotina.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:367`; `src/pages/DashboardExecutivoPage.tsx:787`; `src/components/afastamentos/AfastamentoDocumentManager.tsx:162`; `src/pages/MedidasDisciplinaresPage.tsx:265`; `src/components/ferias/FeriasInsights.tsx:99`. Contagem: 13 linhas no aceite corrigido
- **Correção sugerida:** 'Timeline' -> 'Linha do tempo'; 'Timeline de Auditoria (Real-time)' -> 'Auditoria em tempo real'; 'Timeline do Workflow' -> 'Andamento da medida'; 'Fazer Upload' -> 'Enviar arquivo'; 'Erro no Upload' -> 'Não foi possível enviar o arquivo'; 'Upload em' -> 'Enviado em'; 'Insights IA & Analytics' e 'IA Insights' -> 'Análise com IA'; 'Workflow (Kanban)' e aba 'Kanban' -> 'Quadro'.
- **Ressalva da conferência:** Incluir PontoInconsistencyPanel:267, esocial/tabs.tsx:275 'Upload de Certificado A1', DocumentosPage:289 'Upload' e AdmissoesPage:138 'Kanban'. Atualizar AfastamentoDocumentManager.test:80-87, FeriasInsights.test:22, AnalyticsSection.test:204, AdmissoesConsolidacao.test:127.
- **Destino:** Backlog

#### reda-11 · Trocar Workflow e Analytics por termos em português no menu e nos títulos

- **Padronização** · impacto médio · /workflows, /admin/sst/aso, /medidas-disciplinares/analytics, /relatorios, /configuracoes/contratos-templates
- **Problema:** Itens do menu misturam inglês e português: "Workflows", "ASO Workflow", "Reincidência (Analytics)" e "Templates de Contrato".
- **Usuário percebe:** Precisa conhecer o jargão para achar onde se aprovam pedidos ou onde ficam os modelos de contrato.
- **Evidência:** `src/components/layout/AppSidebar.tsx:306` e 278, 133; `src/pages/RelatoriosPage.tsx:569`. Contagem: 4 no menu + 4 title= (36 usos de Workflow não conferidos)
- **Correção sugerida:** 'Workflows' e 'Workflows de Aprovação' -> 'Fluxos de Aprovação'; 'Novo Workflow' -> 'Novo fluxo'; aba 'Designer' -> 'Editor de fluxo'; 'ASO Workflow' -> 'Emissão de ASO'; 'Reincidência (Analytics)' e 'Analytics de Reincidência' -> 'Reincidência'; aba 'Analytics' de Relatórios -> 'Análises'; 'Templates de Contrato' -> 'Modelos de Contrato'. Rodar npm run inventario:rotas.
- **Ressalva da conferência:** Incluir WorkflowDesigner.tsx:350, QuickActionsGrid.tsx:53, Breadcrumbs.tsx:46 e WorkflowsPage:182. Testes: AnalyticsSection.test:189 e QuickActionsGrid.test:87. Coordenar com reda-3/nave-24 e rodar inventario:rotas.
- **Destino:** Backlog

#### reda-12 · Renomear a aba "Dashboard" interna para "Visão geral"

- **Padronização** · impacto baixo · /admissoes, /beneficios, /ferias
- **Problema:** Três módulos têm uma aba chamada "Dashboard", o mesmo nome da tela inicial.
- **Usuário percebe:** Vê "Dashboard" no menu e de novo dentro de Férias, com conteúdo diferente.
- **Evidência:** `src/pages/AdmissoesPage.tsx:132`; `src/pages/BeneficiosPage.tsx:106`; `src/pages/FeriasPage.tsx:338`. Contagem: 3
- **Correção sugerida:** Texto da aba 'Dashboard' -> 'Visão geral'; manter o value da aba para não quebrar links nem testes.
- **Ressalva da conferência:** Atualizar AdmissoesConsolidacao.test.tsx:127, que espera a aba 'Dashboard'.
- **Destino:** Backlog

#### reda-13 · Tirar nomes de tabela, função e fornecedor dos textos para usuário comum

- **Correção** · impacto médio · /provisoes, /colaboradores/:id, /ferias, /admissoes, /sst, /contratacao · **só pelo código**
- **Problema:** Telas de rotina citam Edge Function, bucket, cron, nome de tabela, caminho storage:// e o fornecedor da hospedagem.
- **Usuário percebe:** Lê "a tabela `esocial_eventos` não tem uma…" ou "Powered by Lovable Cloud" e não sabe o que fazer com isso.
- **Evidência:** `src/pages/ProvisoesPage.tsx:434`; `src/components/colaborador-detalhes/ComplianceTab.tsx:74`; `src/components/ferias/FeriasAlertasPagamentoCard.tsx:120`; `src/components/contratacao/TokenInput.tsx:90`; `src/components/admissoes/admissoesDashboardModais.tsx:623`. Contagem: 11 linhas em 8 arquivos
- **Correção sugerida:** 'Histórico de Execuções (Edge Function)' -> 'Histórico de cálculos'; 'Rastreabilidade Técnica (JSON)' -> 'Dados técnicos'; ComplianceTab:74 -> 'Os eventos do eSocial deste colaborador estão na tela eSocial.'; FeriasAlertasPagamentoCard:120 -> 'Ex.: pasta/arquivo.pdf'; FeriasColetivasTab:207 tirar 'com hash SHA-256 e armazenamento em bucket…'; FeriasReconciliacaoHistoricoCard:46,55 tirar 'cron' e o nome da rotina; SSTDocumentosTecnicosTab:53 -> 'Registro sem PDF'; admissoesDashboardModais:623 tirar '(`data_prevista`)'; TokenInput:90 remover a linha.
- **Ressalva da conferência:** A linha do cron é FeriasReconciliacaoHistoricoCard:56 (e :46), não 55. O aceite não cobre SHA-256, bucket, cron e JSON. Rodar só nos 8 arquivos: fora deles há hash SHA-256 com função real e comentários.
- **Destino:** Backlog

#### reda-14 · Traduzir as telas de Operação e Idempotência

- **Correção** · impacto baixo · /admin/operacao, /admin/idempotencia
- **Problema:** Cabeçalhos em inglês com emoji ("✅ Completed", "❌ Failed") e títulos com nomes internos (Dead-Letter Queue, Cron Jobs, pg_stat_statements).
- **Usuário percebe:** O administrador não consegue dizer se há problema só lendo os títulos.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:106`; `src/pages/AdminOperacaoPage.tsx:240` e 300. Contagem: 8
- **Correção sugerida:** Idempotência: 'Completed' -> 'Concluídas', 'Pending' -> 'Pendentes', 'Failed' -> 'Com falha', 'Conflict 409' -> 'Conflitos', 'Endpoint' -> 'Serviço', sem emoji. Operação: 'Dead-Letter Queue (fila_processamento)' -> 'Tarefas que falharam', 'Conflitos de Concorrência (folha_pagamento)' -> 'Conflitos ao salvar a folha', 'Top 10 Queries Mais Lentas' -> '10 consultas mais lentas', 'Cron Jobs — Rotinas Automáticas' -> 'Rotinas automáticas', 'Nenhum job Lovable agendado.' -> 'Nenhuma rotina agendada.'
- **Ressalva da conferência:** O aceite original pega o comentário AdminOperacaoPage:356 e nunca zera. As colunas de Idempotência (106-109) sobrepõem comp-60 com outros rótulos: escolher um. Atualizar adminOperacao-dlq-096.test.ts:25 e e2e admin-operacao.spec.ts:28. Restam 'Métricas por Endpoint' (:90) e o badge pg_stat_statements.
- **Destino:** Backlog

#### reda-15 · Colocar título visível nas três telas que não têm h1

- **Correção** · impacto médio · /admin/idempotencia, /admin/operacao, /folha/compliance
- **Problema:** Essas telas usam só PageTitle, que muda o nome da aba do navegador e não desenha o título. O conteúdo começa num botão "Atualizar" ou nos cartões.
- **Usuário percebe:** Abre a tela e não vê o nome dela em lugar nenhum.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:53`; `src/pages/FolhaCompliancePage.tsx:152`. Contagem: 3 rotas (pela leitura do código)
- **Destino:** Etapa E059

#### reda-16 · Traduzir os nomes lidos pelo leitor de tela no painel lateral e no breadcrumb

- **Correção** · impacto baixo · todas · **só pelo código**
- **Problema:** O botão de fechar do painel lateral é anunciado como "Close", e o breadcrumb, como "Breadcrumb" e "Home".
- **Usuário percebe:** Quem usa leitor de tela ouve palavras em inglês numa tela em português.
- **Evidência:** `src/components/ui/sheet.tsx:51`; `src/components/layout/Breadcrumbs.tsx:110` e 115. Contagem: 3
- **Destino:** Mesmo defeito de aces-40

#### reda-17 · Mostrar sempre dois centavos nos valores em reais

- **Correção** · impacto alto · /folha, /dashboard, /movimentacoes, /planos-saude, /pensoes, /importacao
- **Problema:** Duas funções usam minimumFractionDigits: 0 e sete pontos usam toLocaleString sem dígitos. O mesmo valor perde o zero final ou os centavos.
- **Usuário percebe:** Na folha lê "R$ 23.387,6" ao lado de "R$ 76.440,91", e a coluna não alinha.
- **Evidência:** `src/pages/FolhaPage.tsx:42`; `src/pages/MovimentacoesPage.tsx:782`; `src/pages/PlanosSaudePage.tsx:505`; `src/pages/PensoesPage.tsx:327`; `src/pages/ImportacaoPage.tsx:217`. Contagem: 1 função + 6 pontos
- **Destino:** Etapa E139

#### reda-18 · Trocar as formatações de moeda locais pela função central

- **Padronização** · impacto médio · /ferias, /convenios, /vales, /seguros-vida, /descontos, /obrigacoes-fiscais, /provisoes, /folha, /cargos, /holerites, /premiacoes, /cargos-salarios
- **Problema:** src/utils/format.ts já traz a regra de sempre importar formatCurrency, mas há cerca de 38 cópias com nomes e resultados diferentes: até três casas decimais, zero, '-' ou 'R$ 0,00' quando vazio.
- **Usuário percebe:** O mesmo valor vazio aparece como "-", "—" ou "R$ 0,00" conforme a tela.
- **Evidência:** `src/pages/ObrigacoesFiscaisPage.tsx:32`; `src/components/folha/Simulador13Dialog.tsx:11`; `src/pages/FeriasPage.tsx:152`; `src/pages/ConveniosPage.tsx:224`. Contagem: 50 arquivos em pages+components sem testes (58 em src sem testes)
- **Correção sugerida:** Apagar cada função local e importar formatCurrency de @/utils/format. Não mexer em src/utils/\*PDF.ts nem em geração de arquivo legal sem comparar a saída antes e depois.
- **Ressalva da conferência:** currency-input, MetricCard e KPIs sem centavos são usos legítimos e devem ficar em lista de exceção. FolhaPage:42 sobrepõe reda-17.
- **Destino:** Backlog

#### reda-19 · Escrever milhar em português nos eixos e cartões (R$ 12 mil)

- **Correção** · impacto médio · /passivo-trabalhista, /provisoes, /dashboard-executivo, /relatorios, /folha
- **Problema:** Eixos e cartões usam o "k" do inglês, com e sem espaço depois de R$, e um deles com ponto decimal (R$ 0.0k).
- **Usuário percebe:** Lê "R$0k" cinco vezes no mesmo eixo e "R$ 0.0k" no cartão de custo médio.
- **Evidência:** `src/pages/PassivoTrabalhistaPage.tsx:470`; `src/components/relatorios/RelatoriosAnalyticsTab.tsx:65`; `src/pages/ProvisoesPage.tsx:341`. Contagem: 11
- **Correção sugerida:** Criar formatCurrencyCompact em src/utils/format.ts com Intl notation 'compact' em pt-BR ('R$ 12 mil', 'R$ 1,2 mi') e usar nos 10 pontos.
- **Ressalva da conferência:** Faltou FolhaDashboard:134. RelatoriosPage:454 tem a faixa '6k-10k'. Eixos sem R$: FolhaDashboard:134 e RelatoriosAnalyticsTab:198. O aceite tem crase dentro de aspas duplas e quebra no shell.
- **Destino:** Backlog

#### reda-20 · Mostrar percentuais e decimais com vírgula

- **Correção** · impacto médio · /dashboard-executivo, /dashboard, /indicadores-pessoal, /ponto, /admin/idempotencia, /admin/telemetria, /relatorios
- **Problema:** toFixed devolve número com ponto e vai direto para a tela, embora formatPercent e formatNumber já existam em src/utils/format.ts.
- **Usuário percebe:** Vê "33.3%", "1.5%" e "0.00%" num sistema em português.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:155`; `src/pages/IndicadoresPessoalPage.tsx:241`; `src/pages/PontoPage.tsx:693`; `src/pages/AdminIdempotenciaPage.tsx:135`; `src/schemas/colaborador.ts:71`. Contagem: 57 linhas toFixed(1-3) em .tsx; cerca de 41 exibidas com ponto
- **Correção sugerida:** `${v.toFixed(1)}%` -> formatPercent(v, { decimals: 1, alreadyPercent: true }); número solto -> formatNumber(v, { decimals: 1 }); schemas/colaborador.ts:71 -> formatCurrency(SALARIO_MINIMO_2026). Manter toFixed em cálculo, exportação CSV e coordenada.
- **Ressalva da conferência:** Excluir CSV do RelatorioContabilDialog (6), cálculos (4), os que já trocam por vírgula (5) e avaliacao (1). KB/MB fica na reda-24. validadorFolha:112 não usa toFixed: imprime SALARIO_MINIMO_2026 cru; usar formatCurrency.
- **Destino:** Backlog

#### reda-21 · Mostrar a competência em MM/AAAA

- **Correção** · impacto alto · /folha, /obrigacoes-fiscais, /provisoes, /descontos, /contabilidade, /financeiro-bancario, /folha/compliance, /vales, /portal, /admin/operacao
- **Problema:** A competência sai como está no banco (2026-12), apesar de formatCompetencia existir. Na mesma tela de obrigações o seletor mostra 01/2027 e a tabela, 2026-11. A busca da folha pede ao usuário que digite AAAA-MM.
- **Usuário percebe:** Lê "2026-12" na folha e "12/2026" no painel e precisa buscar no formato do banco.
- **Evidência:** `src/pages/FolhaPage.tsx:212` e 180; `src/components/obrigacoes/GuiasTable.tsx:66`; `src/pages/ProvisoesPage.tsx:466`. Contagem: 40 linhas em 23 arquivos pelo rg (cerca de 33 visíveis)
- **Destino:** Etapa E140

#### reda-22 · Mostrar datas em dd/mm/aaaa onde hoje sai AAAA-MM-DD

- **Correção** · impacto alto · /colaboradores/:id, /movimentacoes, /despesas, /sindicatos, /ferias, /ferias/programacao, /ponto
- **Problema:** A data do banco é impressa sem formatação em 17 arquivos, inclusive a admissão no topo da ficha do colaborador.
- **Usuário percebe:** Vê "Admissão 2021-03-15" na ficha e "15/03/2021" na lista; em Despesas a data quebra em duas linhas.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:311`; `src/pages/MovimentacoesPage.tsx:603`; `src/pages/DespesasPage.tsx:401`; `src/pages/SindicatosPage.tsx:196`; `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx:147`. Contagem: cerca de 30 expressões em 17 arquivos
- **Destino:** Etapa E141

#### reda-23 · Trocar as funções de data locais por formatDate e formatDateTime

- **Padronização** · impacto baixo · /indicadores-pessoal, /desligamentos, /recrutamento, /ponto, /ferias, /beneficios, /admin/diagnostico-migracao · **só pelo código**
- **Problema:** Há cerca de 35 funções de data próprias, com nomes diferentes para a mesma coisa. Dois pontos usam toLocaleTimeString sem idioma e seguem o idioma do computador do usuário.
- **Usuário percebe:** Data e hora aparecem com ou sem vírgula e com ou sem segundos conforme a tela; em computador em inglês, a hora vira AM/PM.
- **Evidência:** `src/pages/CienciaMedidaPage.tsx:65`; `src/components/folha/FGTSDigitalDashboard.tsx:50`; `src/components/desligamentos/trilhaDerivacoes.ts:92`; `src/components/admin/HealthTrendCard.tsx:118`. Contagem: 2 sem idioma; 34 funções locais de data pelo nome
- **Correção sugerida:** Trocar as funções com a mesma saída por formatDate e formatDateTime de @/utils/format. As que devolvem formato próprio (data curta, objeto data/hora) passam a chamar parseDateSafe. toLocaleTimeString() -> toLocaleTimeString('pt-BR').
- **Ressalva da conferência:** As 2 sem idioma são AdminDiagnosticoMigracaoPage:286 e HealthTrendCard:118; a primeira não está nas evidências. Algumas funções locais têm saída própria (data curta, {data, hora}): trocar só as equivalentes.
- **Destino:** Backlog

#### reda-24 · Unificar o tamanho de arquivo em uma função com vírgula

- **Padronização** · impacto baixo · /documentos, /backup, /admissoes, /despesas, /ponto, /colaboradores/:id · **só pelo código**
- **Problema:** Seis funções e cinco cálculos soltos mostram KB e MB com ponto decimal e casas diferentes (0, 1 ou 2).
- **Usuário percebe:** O mesmo arquivo aparece como "12 KB", "12.4 KB" ou "12.40 KB".
- **Evidência:** `src/lib/utils.ts:26`; `src/services/backupService.ts:105`; `src/components/admissoes/ArquivosAdmissaoLista.tsx:38`; `src/pages/DocumentosPage.tsx:262`. Contagem: 10 linhas (8 em .tsx)
- **Correção sugerida:** Ajustar formatBytes de src/lib/utils.ts para pt-BR com 1 casa ('12,4 KB') e usar em todos os pontos, apagando as cópias.
- **Ressalva da conferência:** O aceite ignora os .ts. formatBytes de utils não tem consumidor e devolve '1.5 KB' com ponto: ajustar. Testes a atualizar: arquivosFiscaisService.test:82, ArquivosFiscaisPanel.test:72, FileUploadField.test:66, utils.test:46-64.
- **Destino:** Backlog

#### reda-25 · Mostrar status com rótulo em português em vez do valor do banco

- **Correção** · impacto alto · /canal-etica, /descontos, /despesas, /colaboradores/:id, /medidas-disciplinares, /admin/sst/clinicas, /admin/sst/epis, /afastamentos, /obrigacoes-fiscais, /lgpd, /provisoes, /esocial, /turnos
- **Problema:** StatusBadge conhece 15 status e imprime o valor cru quando não reconhece. Dezenas de telas usam Badge direto com {x.status}, sem rótulo, embora existam mapas locais parecidos.
- **Usuário percebe:** Lê "em_analise", "ativo" ou "reembolsada" em minúsculas ao lado de "Pendente"; na mesma tabela há dois estilos.
- **Evidência:** `src/pages/CanalEticaPage.tsx:229`; `src/components/descontos/EmprestimosTable.tsx:79`; `src/pages/ColaboradorDetalhesPage.tsx:306`; `src/components/medidas-disciplinares/MedidaWorkflowTimeline.tsx:104`; `src/components/ui/status-badge.tsx:70`. Contagem: 15 status; 17 usos de &lt;StatusBadge fora de teste (34 com testes); cerca de 35-40 status crus
- **Destino:** Etapa E142

#### reda-26 · Dar rótulo em português a tipo, categoria e prioridade nas tabelas

- **Correção** · impacto alto · /canal-etica, /despesas, /convenios, /feriados, /planos-saude, /sst, /comunicacao-interna, /colaboradores/:id, /workflows, /contabilidade, /notificacoes
- **Problema:** O campo é impresso como está no banco, às vezes só com a classe capitalize, que não corrige acento nem underscore.
- **Usuário percebe:** Lê "Bem_estar", "Discriminacao", "Assedio", "alimentacao", "periodico" e "media".
- **Evidência:** `src/pages/CanalEticaPage.tsx:224`; `src/pages/DespesasPage.tsx:395`; `src/pages/ConveniosPage.tsx:331`. Contagem: 48 expressões simples pelo rg (4 em avaliacao); 183/128 não conferido
- **Destino:** Etapa E143

#### reda-27 · Trocar chaves do banco por nomes na legenda dos gráficos de Benefícios e SST

- **Correção** · impacto médio · /beneficios, /sst
- **Problema:** O gráfico usa a chave do banco como nome da fatia. O balão de Benefícios ainda tem erro de grafia: "adisões".
- **Usuário percebe:** Lê "plano_odontologico", "auxilio_creche", "retorno_trabalho 18%" e "3 adisões".
- **Evidência:** `src/components/beneficios/BeneficiosDashboard.tsx:24` e 105; `src/components/sst/SSTExamesTab.tsx:60`. Contagem: 1 'adisões'; legendas confirmadas por leitura
- **Correção sugerida:** name -> rótulo em português ('Plano odontológico', 'Auxílio-creche', 'Vale-transporte', 'Vale-refeição', 'Vale-alimentação', 'Plano de saúde', 'Seguro de vida'; 'Periódico', 'Mudança de risco', 'Retorno ao trabalho', 'Admissional', 'Demissional'); 'adisões' -> 'adesões'.
- **Ressalva da conferência:** Depende de rotulos.ts da reda-26.
- **Destino:** Backlog

#### reda-28 · Trocar todos os underscores do valor, não só o primeiro

- **Correção** · impacto baixo · /folha, /workflows, /recrutamento · **só pelo código**
- **Problema:** replace('_', ' ') troca apenas a primeira ocorrência; valores com três palavras continuam com underscore.
- **Usuário percebe:** Vê textos como "decimo terceiro_salario" quando o tipo tem mais de duas palavras.
- **Evidência:** `src/pages/FolhaPage.tsx:214`; `src/pages/WorkflowsPage.tsx:275`; `src/components/recrutamento/CandidatoTimeline.tsx:122`. Contagem: 4 em .tsx fora de avaliacao (mais 2 em .ts e 2 protegidos)
- **Correção sugerida:** replace('_', ' ') -> replace(/_/g, ' ') nos 3 pontos; se o achado de rótulos já tiver entrado, usar rotulo(valor).
- **Ressalva da conferência:** Incluir medidas-disciplinares/MedidasTimeline.tsx:117 (artigo_clt); sem ele o aceite fica em 1. Ver também premiacoesService:513 e exportService:131.
- **Destino:** Backlog

#### reda-29 · Aplicar máscara de CPF nos campos sem formatação

- **Correção** · impacto alto · /admissoes, /colaboradores/:id, /medidas-disciplinares, /recrutamento, /calculadora-rescisao, /pensoes, /planos-saude, /seguros-vida · **só pelo código**
- **Problema:** CPFInput existe em src/components/ui, mas 9 de 12 campos de CPF usam Input comum. Em cinco deles o exemplo mostra pontos e o campo não os coloca.
- **Usuário percebe:** Digita 11 números seguidos, sem separação, e não consegue conferir o CPF.
- **Evidência:** `src/components/admissoes/NovaAdmissaoDialog.tsx:306`; `src/components/colaborador-detalhes/DependentesTab.tsx:114`; `src/components/medidas-disciplinares/MedidaFormFields.tsx:187`; `src/pages/CalculadoraRescisaoPage.tsx:616`; `src/pages/PensoesPage.tsx:221`. Contagem: 9 de 12
- **Destino:** Etapa E145

#### reda-30 · Aplicar máscara de CNPJ nos campos sem formatação

- **Correção** · impacto médio · /configuracoes, /sindicatos, /admin/sst/clinicas, /colaboradores/:id, /ferias
- **Problema:** CNPJInput só é usado no cadastro de empresa. A lista de clínicas também mostra o CNPJ sem pontuação.
- **Usuário percebe:** Digita e lê "12345678000190" corrido.
- **Evidência:** `src/components/settings/EmpresaSettingsTab.tsx:139`; `src/pages/SindicatosPage.tsx:138`; `src/pages/AdminClinicasPartnersPage.tsx:293`; `src/components/colaborador-detalhes/EstagiarioTab.tsx:160`; `src/components/ferias/FeriasColetivasTab.tsx:236`. Contagem: 5 de 6
- **Correção sugerida:** &lt;Input> -> &lt;CNPJInput> nos 5 campos e formatCNPJ na coluna CNPJ de Clínicas. Manter o formato gravado.
- **Ressalva da conferência:** CNPJInput traz o botão 'Buscar CNPJ', que chama edge function: usar &lt;Input> com maskCNPJ (src/lib/masks.ts) ou prop que oculte o botão. SindicatosPage:194 também lista CNPJ cru. A busca de AdminClinicas:95 compara com o valor gravado: normalizar.
- **Destino:** Backlog

#### reda-31 · Aplicar máscara de telefone, CEP e PIS nos campos sem formatação

- **Correção** · impacto médio · /admissoes, /portal, /perfil, /colaboradores/:id, /colaboradores/novo, /recrutamento, /configuracoes, /locais-trabalho, /sindicatos, /contabilidade/canal, /admin/sst/clinicas · **só pelo código**
- **Problema:** PhoneInput e CEPInput existem, mas 11 de 15 telefones, 2 de 5 CEPs e o PIS/PASEP usam campo comum.
- **Usuário percebe:** O exemplo mostra (11) 99999-9999 e o que digita fica 11999999999; cada cadastro sai num formato.
- **Evidência:** `src/components/admissoes/NovaAdmissaoDialog.tsx:296`; `src/components/portal/PortalMeusDadosTab.tsx:105`; `src/pages/PerfilPage.tsx:370`; `src/pages/LocaisTrabalhoPage.tsx:170`; `src/pages/ColaboradorFormPage.tsx:529`. Contagem: 14 (11 + 2 + 1)
- **Correção sugerida:** &lt;Input> -> &lt;PhoneInput> em NovaAdmissaoDialog:293, EmergenciaTab:155,163, PortalMeusDadosTab:102, CandidatoFormDialog:139, EmpresaSettingsTab:176, AdminClinicasPartnersPage:308, CanalContabilidadePage:476, LocaisTrabalhoPage:177, PerfilPage:367 e SindicatosPage:145; &lt;CEPInput> em AdminClinicasPartnersPage:332 e LocaisTrabalhoPage:168; PIS com máscara 000.00000.00-0 em src/lib/masks.ts.
- **Ressalva da conferência:** maskPIS já existe e está errada: 12345678901 vira 12-3.45678.901, e masks.test.ts:91-101 fixa o erro; corrigir função e teste. CEPInput traz botão de busca: usar maskCEP se não quiser o botão. PhoneInput grava só dígitos: formatar na exibição.
- **Destino:** Backlog

#### reda-32 · Usar o campo de moeda nos valores em reais

- **Correção** · impacto alto · /admissoes, /movimentacoes, /planos-saude, /convenios, /seguros-vida, /vales, /pensoes, /ferias, /cargos, /descontos, /obrigacoes-fiscais, /despesas, /folha, /cargos-salarios, /colaboradores/:id · **só pelo código**
- **Problema:** 46 de 51 campos de valor usam input type number, que mostra 5000.5 com ponto, tem setinhas e muda o valor com a roda do mouse. CurrencyInput existe e só é usado em 5 lugares. Os exemplos também estão com ponto (5000.00).
- **Usuário percebe:** Digita o salário e não vê milhar nem vírgula; um zero a mais passa despercebido.
- **Evidência:** `src/pages/MovimentacoesPage.tsx:731`; `src/pages/PlanosSaudePage.tsx:451`; `src/pages/ConveniosPage.tsx:285`; `src/components/folha/Simulador13Dialog.tsx:54`; `src/components/ferias/FeriasAlertasPagamentoCard.tsx:112`. Contagem: 5 exemplos com ponto; cerca de 51 campos em 36 arquivos por varredura aproximada
- **Correção sugerida:** &lt;Input type="number"> -> &lt;CurrencyInput> nos campos de valor, convertendo com parseMoedaBR ao salvar; placeholder '5000.00' -> 'R$ 0,00'. Um PR por módulo. Não trocar campos de quantidade, dias ou percentual.
- **Ressalva da conferência:** São 5 exemplos, não 4: FeriasPage:229, NovoDesligamentoDialog:229, Simulador13Dialog:54, BeneficiosSettingsTab:178, FeriasAlertasPagamentoCard:112. CurrencyInput já devolve number: não usar parseMoedaBR. O estado dos formulários é string e vazio vira 0: preservar campo opcional.
- **Destino:** Backlog

#### reda-33 · Corrigir os exemplos "E:" e "Ex:" para "Ex.:"

- **Correção** · impacto médio · /sindicatos, /jornadas, /configuracoes, /centros-custo, /perfil, /planos-saude, /admin/sst/cat, /relatorios, /rubricas, /treinamentos · **só pelo código**
- **Problema:** 18 exemplos começam com "E:" (faltou a letra x) e 34 com "Ex:", sem o ponto da abreviação.
- **Usuário percebe:** Lê "E: Janeiro" ou "E: Salário Base" dentro do campo e não entende.
- **Evidência:** `src/components/folha/RubricasDialog.tsx:255`; `src/pages/SindicatosPage.tsx:165`; `src/pages/JornadasPage.tsx:196`; `src/pages/TreinamentosPage.tsx:967`. Contagem: 52 (18 em 12 arquivos + 34)
- **Correção sugerida:** 'E: ' -> 'Ex.: ' e 'Ex: ' -> 'Ex.: ' em placeholders; InlineTabs:451 'absenteismo' é chave técnica e fica como está.
- **Ressalva da conferência:** InlineTabs.test.tsx usa 'E: ...' em 8 linhas: atualizar. CampaignWizard:262 'Critério (Ex: ...' escapa do aceite.
- **Destino:** Backlog

#### reda-34 · Dar rótulo aos campos que só têm placeholder

- **Correção** · impacto médio · /admin/sst/epis, /admin/sst/regimento, /premiacoes, /folha, /ponto, /admin/ponto/divergencias, /ponto/kiosk, /verificar-contrato · **só pelo código**
- **Problema:** O nome do campo está só no placeholder e some ao digitar; não há Label nem aria-label.
- **Usuário percebe:** Depois de preencher três valores no simulador não sabe qual é VA/VR e qual é Saúde.
- **Evidência:** `src/components/folha/SimuladorWhatIf.tsx:218`; `src/components/premiacoes/CampaignWizard.tsx:257`; `src/pages/AdminEpisFichasPage.tsx:340`; `src/pages/AdminRegimentoInternoPage.tsx:332`. Contagem: não conferida (SimuladorWhatIf e CampaignWizard confirmados no código)
- **Destino:** Mesmo defeito de aces-20

#### reda-35 · Escrever botões só com a primeira letra maiúscula

- **Padronização** · impacto médio · todas
- **Problema:** 240 botões estão em Title Case e 350 em frase. O mesmo botão aparece nas duas formas: "Salvar Alterações" e "Salvar alterações".
- **Usuário percebe:** "Novo Feriado" numa tela, "Nova clínica" em outra.
- **Evidência:** `src/pages/EmpresaFormPage.tsx:137`; `src/pages/AdminRegimentoInternoPage.tsx:567`; `src/pages/EPIsPage.tsx:371`. Contagem: 12 'Salvar Alterações' em tela; botões: cerca de 528 em Title Case x 218 em frase (240/594 não reproduzido)
- **Correção sugerida:** 'Salvar Alterações' -> 'Salvar alterações'; 'Novo Colaborador' -> 'Novo colaborador'; 'Cadastrar Empresa' -> 'Cadastrar empresa'. Siglas (EPI, ASO, PDF, CNAB, eSocial) ficam como estão. Fazer por pasta e atualizar os testes que buscam o texto.
- **Ressalva da conferência:** 19 linhas de testes e e2e buscam 'Salvar Alterações': atualizar juntas. Dividir por módulo.
- **Destino:** Backlog

#### reda-36 · Escrever títulos de card, modal, aba, tabela e campo só com a primeira letra maiúscula

- **Padronização** · impacto médio · todas
- **Problema:** 390 títulos de card e modal, 259 rótulos de campo, 73 cabeçalhos de tabela e 44 abas estão em Title Case, ao lado de 466 já em frase. Na mesma tela de Benefícios há "Adesão por Tipo de Benefício" e "Custo por tipo de benefício".
- **Usuário percebe:** Títulos do mesmo nível parecem de sistemas diferentes.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:562`; `src/components/afastamentos/AfastamentoDocumentManager.tsx:162`; `src/pages/MovimentacoesPage.tsx:718`. Contagem: cerca de 649 em Title Case x 360 em frase (Card 179, Dialog 115, Tabs 45, Head 58, Label 252), inclui nomes próprios
- **Correção sugerida:** 'Salário Anterior' -> 'Salário anterior'; 'Adesão por Tipo de Benefício' -> 'Adesão por tipo de benefício'; 'Colaboradores Vinculados' -> 'Colaboradores vinculados'. Menu e h1 continuam como nomes próprios de módulo. Um PR por módulo.
- **Ressalva da conferência:** O aceite não traz comando: anexar o script da varredura com lista de exceções. Risco maior que M sem revisar testes que buscam texto. Fazer depois de reda-9 e reda-10, que trocam os mesmos textos.
- **Destino:** Backlog

#### reda-37 · Corrigir "Todos Status" para "Todos os status"

- **Correção** · impacto baixo · /colaboradores, /afastamentos, /esocial, /desligamentos, /premiacoes
- **Problema:** O filtro de status tem duas redações, e a mais usada está sem o artigo.
- **Usuário percebe:** Lê "Todos Status", "Todos Departamentos" e "Todos Cargos" nos filtros de Colaboradores.
- **Evidência:** `src/components/colaboradores/ColaboradorFilters.tsx:52`; `src/pages/AfastamentosPage.tsx:195`; `src/components/desligamentos/DesligamentoFilters.tsx:37`. Contagem: 10 (7 no aceite original)
- **Correção sugerida:** 'Todos Status' e 'Todos os Status' -> 'Todos os status'; 'Todos Departamentos' -> 'Todos os departamentos'; 'Todos Cargos' -> 'Todos os cargos'.
- **Ressalva da conferência:** Incluir DocumentosPage:310 'Todos Tipos', :324 'Todos Colaboradores' e AfastamentosPage:227 'Todos Tipos'. Atualizar DesligamentoFilters.test.tsx:37.
- **Destino:** Backlog

#### reda-38 · Usar uma só forma de reticências nos textos de espera e busca

- **Padronização** · impacto baixo · todas
- **Problema:** 241 textos usam três pontos e 87 usam o caractere único. O mesmo "Salvando" aparece 40 vezes de um jeito e 10 do outro.
- **Usuário percebe:** O espaçamento do texto muda de um botão para outro durante o salvamento.
- **Evidência:** `src/components/portal/PortalMeusDadosTab.tsx:119`; `src/pages/ContratoTemplatesPage.tsx:224`; `src/pages/DespesasPage.tsx:356`. Contagem: 234 linhas em 159 arquivos (4 em comentário); '…' em 108
- **Correção sugerida:** Em textos de interface, '...' -> '…'. Não alterar o operador spread (...x), regex, código nem textos de PDF ou arquivo legal.
- **Ressalva da conferência:** O aceite tem crase dentro de aspas duplas e quebra no shell. Sobrepõe em parte esta-13. Cerca de 26 linhas de teste citam '...'.
- **Destino:** Backlog

#### reda-39 · Usar "Tentar novamente" em todo botão de nova tentativa

- **Padronização** · impacto baixo · /admissoes, /ponto, /integracoes, /contabilidade · **só pelo código**
- **Problema:** O sistema usa "Tentar novamente" em 30 lugares e "Tentar de novo" em 4; a tela de verificação em duas etapas e a de contrato usam "Recarregar".
- **Usuário percebe:** A mesma ação tem três nomes.
- **Evidência:** `src/components/admissoes/ArquivosAdmissaoLista.tsx:263`; `src/components/ponto/EspelhosPapelPanel.tsx:175`; `src/components/contabilidade/ProvisoesTab.tsx:92`; `src/components/MfaGate.tsx:87`. Contagem: 7 (6 citados + ui/sync-error-state.tsx:92)
- **Correção sugerida:** 'Tentar de novo' e 'Recarregar' -> 'Tentar novamente'.
- **Ressalva da conferência:** O aceite não cobre 'Recarregar' (MfaGate:87, AssinarContratoPage:203). Incluir sync-error-state:92 'Tentar Novamente'. Atualizar ArquivosAdmissaoLista.test:131 e EspelhosPapelPanel.test:166.
- **Destino:** Backlog

#### reda-40 · Padronizar as mensagens de sucesso como "Despesa registrada."

- **Padronização** · impacto baixo · todas · **só pelo código**
- **Problema:** Dos 616 avisos de sucesso, 163 terminam com exclamação, 153 com ponto e 300 sem nada; 88 repetem "com sucesso". Alguns têm tom de propaganda ("concluída com excelência").
- **Usuário percebe:** Cada ação comemora de um jeito; os avisos ficam longos sem dizer mais.
- **Evidência:** `src/pages/DespesasPage.tsx:127`; `src/pages/SindicatosPage.tsx:51`; `src/pages/AfastamentosPage.tsx:289`. Contagem: 190 linhas de saída no aceite corrigido; 566 toast.success no total
- **Correção sugerida:** 'Despesa registrada com sucesso!' -> 'Despesa registrada.'; 'Exportação PDF concluída com excelência' -> 'PDF gerado.'; 'Campanha estratégica criada com sucesso!' -> 'Campanha criada.' Regra: o que foi feito, no passado, com ponto final.
- **Ressalva da conferência:** O aceite tem crase em aspas duplas e não mede os avisos sem ponto final. Atualizar testes que buscam o texto (ex.: usePonto.test.ts:92). Excluir avaliacao.
- **Destino:** Backlog

#### reda-41 · Dizer o que falhou nas 9 mensagens de erro genéricas

- **Correção** · impacto médio · /colaboradores/:id, /medidas-disciplinares, /comunicacao-interna, /controle-acesso, /lgpd, /configuracoes/contratos-templates · **só pelo código**
- **Problema:** Nove avisos dizem só "Erro ao salvar", "Erro ao registrar", "Erro ao enviar" ou "Erro ao excluir."
- **Usuário percebe:** Com várias abas na ficha, não sabe o que deixou de ser salvo nem o que fazer.
- **Evidência:** `src/components/colaborador-detalhes/EstagiarioTab.tsx:76`; `src/components/colaborador-detalhes/PCDTab.tsx:55`; `src/pages/ControleAcessoPage.tsx:52`; `src/pages/LGPDPage.tsx:218`; `src/hooks/useContratoTemplates.ts:38`. Contagem: 9
- **Correção sugerida:** EstagiarioTab -> 'Não foi possível salvar os dados de estágio. Tente novamente.'; PCDTab -> '… os dados de PCD …'; EstrangeiroTab -> '… os dados de estrangeiro …'; ExperienciaTab -> '… o período de experiência …'; MedidasKanban -> 'Não foi possível enviar a medida …'; useContratoTemplates -> 'Não foi possível excluir o modelo …'; ComunicacaoInterna -> 'Não foi possível registrar o relato …'; ControleAcesso -> 'Não foi possível registrar o acesso …'; LGPD -> 'Não foi possível registrar a solicitação …'. Usar safeErrorMessage nos que ainda não usam.
- **Ressalva da conferência:** Fazer antes da reda-42.
- **Destino:** Backlog

#### reda-42 · Padronizar mensagens de erro com "Não foi possível…" e o próximo passo

- **Padronização** · impacto médio · todas · **só pelo código**
- **Problema:** Há quatro aberturas para a mesma situação: Erro ao (347), Não foi possível (100), Falha (68) e Erro (30). 486 de 741 mensagens só anunciam a falha.
- **Usuário percebe:** Lê "Erro ao gerar PDF avançado" e fica sem saber se tenta de novo ou se perdeu o trabalho.
- **Evidência:** `src/pages/AfastamentosPage.tsx:291`; `src/components/afastamentos/AfastamentoDocumentManager.tsx:108`. Contagem: 422 linhas (0 em avaliacao); 486/741 não reproduzido
- **Correção sugerida:** 'Erro ao X' e 'Falha ao X' -> 'Não foi possível X. Tente novamente.' Quando a causa é conhecida (permissão, dado faltando), dizer a causa no lugar de 'Tente novamente'. Um PR por módulo, começando por folha, ponto e férias.
- **Ressalva da conferência:** O aceite tem crase em aspas duplas. Dividir por módulo e atualizar os testes que buscam a mensagem.
- **Destino:** Backlog

#### reda-43 · Trocar os emojis das abas, filtros e cartões por ícones Lucide

- **Correção** · impacto médio · /sst, /relatorios, /integracoes, /workflows, /admin/telemetria, /ponto, /dashboard, /obrigacoes-fiscais, /notificacoes, /comunicacao-interna, /seguranca
- **Problema:** 46 emojis fazem papel de ícone. Mudam de desenho em cada sistema operacional, não seguem a cor do tema e são lidos em voz alta pelo leitor de tela. O resto do sistema usa Lucide.
- **Usuário percebe:** As abas de SST e Relatórios têm figuras coloridas de outro estilo; em outras telas as abas têm ícone de linha.
- **Evidência:** `src/pages/IntegracoesPage.tsx:84`; `src/pages/RelatoriosPage.tsx:569`; `src/components/admin/telemetry/TelemetryTable.tsx:42`; `src/pages/WorkflowsPage.tsx:471`; `src/components/ponto/PontoClockRegister.tsx:427`. Contagem: cerca de 60 linhas de tela pelo rg
- **Destino:** Mesmo defeito de comp-58

#### reda-44 · Tirar a coordenada de GPS do aviso de ponto registrado

- **Correção** · impacto médio · /ponto · **só pelo código**
- **Problema:** O aviso mostra o tipo com replace de underscore, a hora com segundos e a latitude/longitude com quatro casas.
- **Usuário percebe:** Bate o ponto e lê "Ponto registrado: saida almoco às 12:03:41 (📍 -23.5505, -46.6333)".
- **Evidência:** `src/pages/PontoPage.tsx:397`. Contagem: 1
- **Correção sugerida:** -> 'Saída para almoço registrada às 12:03.' Com localização, acrescentar 'Localização salva.' Usar mapa de rótulos do tipo (entrada, saida_almoco, retorno_almoco, saida).
- **Ressalva da conferência:** Mexer na mesma linha da comp-61: fazer juntas. Nenhum teste fixa este texto.
- **Destino:** Backlog

#### reda-45 · Corrigir os textos sem acento em Desligamentos e Ponto

- **Correção** · impacto baixo · /desligamentos, /ponto · **só pelo código**
- **Problema:** Dois textos visíveis estão sem acento.
- **Usuário percebe:** Lê "nao estao nesta tela" e "Foto nao enviada para conferencia".
- **Evidência:** `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:508`; `src/hooks/usePonto.ts:65`. Contagem: 14 linhas visíveis em 5 arquivos (o achado diz 2)
- **Correção sugerida:** -> '(os mais antigos não aparecem nesta tela)' e 'Foto não enviada para conferência. O ponto foi registrado.'
- **Ressalva da conferência:** Incluir ColaboradorDetalhesPage:166,168,170,171,173,175,184; usePonto.ts:57,61; PortalDocumentosTab:65,67; OrganogramaToolbar:140. O aceite original nunca zera: pega o comentário empresaService.ts:56.
- **Destino:** Backlog

#### reda-46 · Usar "colaborador" e "departamento" em vez de "funcionário" e "setor"

- **Padronização** · impacto baixo · /integracoes, /assistente-ia, /medidas-disciplinares/analytics, /ferias · **só pelo código**
- **Problema:** O sistema chama a pessoa de colaborador e a área de departamento (105 usos), mas quatro telas usam funcionário e setor para as mesmas coisas.
- **Usuário percebe:** Fica em dúvida se "Setor" é outro cadastro.
- **Evidência:** `src/components/ponto/relogio/RelogiosPanel.tsx:377`; `src/components/ponto/relogio/VinculosRelogioTab.tsx:144`; `src/pages/MedidasAnalyticsPage.tsx:442`; `src/components/ferias/FeriasColetivasTab.tsx:132`. Contagem: funcionário 11 (RelogiosPanel 1, Vínculos 8, Assistente 2); setor 7
- **Correção sugerida:** 'Funcionários' -> 'Colaboradores'; na aba Vínculos, 'funcionários do relógio' -> 'cadastros do relógio' para separar do colaborador do sistema; 'Setor' e 'Setores' -> 'Departamento' e 'Departamentos'; AssistenteIAPage:31,32 'funcionário' -> 'colaborador'. Manter o apelido 'Setor' na ajuda da importação.
- **Ressalva da conferência:** O aceite não pega 'setor' minúsculo em MedidasAnalyticsPage:241,245,430,497. O valor 'Sem setor' vem de useMedidasAnalytics.ts:48: trocar também. Conferir 'funcionário' em GeradorDocumentosPage, ConfigPanels e command-palette.
- **Destino:** Backlog

#### reda-47 · Escrever "e" no lugar de "&" em menus e títulos

- **Padronização** · impacto baixo · /turnos, /recrutamento, /despesas, /pesquisas-clima, /descontos, /cargos-salarios
- **Problema:** 36 títulos usam &, costume do inglês, ao lado de outros com "e" ("Times e Equipes", "Saúde e Segurança do Trabalho").
- **Usuário percebe:** No mesmo menu convivem "Tempo & Ausências" e "Backup e Exportação".
- **Evidência:** `src/components/layout/AppSidebar.tsx:162`; `src/pages/RecrutamentoPage.tsx:458`; `src/pages/PesquisasClimaPage.tsx:409`. Contagem: 36
- **Correção sugerida:** ' & ' e ' &amp; ' -> ' e ' em texto de interface; não mexer em nome próprio nem em código. Rodar npm run inventario:rotas por causa do menu.
- **Ressalva da conferência:** Coordenar com reda-3/nave-24 (títulos e menu). Atualizar TurnosConteudo.test:101, EditarEscalaDialog.test:102-107 e PortalMeusDadosTab.test:72.
- **Destino:** Backlog

#### reda-48 · Escrever "E-mail" em todos os rótulos

- **Padronização** · impacto baixo · /login, /portal, /sindicatos, /empresas/novo, /contabilidade/canal, /colaboradores/:id
- **Problema:** Há 21 textos com "Email" e 15 com "E-mail".
- **Usuário percebe:** O mesmo campo muda de nome entre telas.
- **Evidência:** `src/pages/SindicatosPage.tsx:152`; `src/pages/EmpresaFormPage.tsx:271`. Contagem: 21 no achado; 19 linhas no aceite corrigido (11 no original)
- **Correção sugerida:** 'Email' -> 'E-mail' em rótulo, coluna e mensagem. Não mexer em chave, name, id nem no nome de coluna aceito pela importação (ImportacaoPage:118).
- **Ressalva da conferência:** ContasBancariasTab:25 (TIPOS_PIX 'Email') é valor gravado e usePiiMask depende dele: não trocar. Nem os cabeçalhos da importação. Atualizar LoginForm.test:9,33,50 e PortalMeusDadosTab.test:63, além do e2e que busca /email/i.
- **Destino:** Backlog

#### reda-49 · Usar travessão para valor vazio em todas as tabelas

- **Padronização** · impacto baixo · /seguros-vida, /convenios, /pensoes, /vales, /lotacoes, /colaboradores/:id, /esocial
- **Problema:** 144 linhas usam hífen e 366 usam travessão para "sem valor"; as funções centrais de formatação já devolvem travessão.
- **Usuário percebe:** Na mesma tabela o vazio aparece ora curto, ora longo, e o hífen se confunde com sinal de menos ao lado de números.
- **Evidência:** `src/pages/ConveniosPage.tsx:331`; `src/pages/SegurosVidaPage.tsx:415`. Contagem: 144 linhas em 47 arquivos
- **Correção sugerida:** || '-', ?? '-' e : '-' -> '—' quando for texto exibido; não mexer em separador de data, chave ou arquivo gerado.
- **Ressalva da conferência:** Não trocar `: '-'` usado como sinal de menos (+/-). Em AdminTelemetriaPage:124-130 e :181-194 e AfastamentosPage:268-276 o '-' está em linhas montadas para exportação: conferir antes.
- **Destino:** Backlog

### 9.8 Navegação (34)

#### nave-1 · Trocar a chave da transição de tela de location.key para location.pathname

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** A chave muda a cada navegação, mesmo dentro da mesma rota. Qualquer setSearchParams desmonta e remonta a tela inteira, com perda de estado e nova animação. É pré-requisito para pôr aba e filtro na URL.
- **Usuário percebe:** A tela pisca e volta ao início quando só um parâmetro do endereço muda.
- **Evidência:** `src/components/layout/PageTransition.tsx:236`; `src/pages/FeriasPage.tsx:101`. Contagem: 1 uso real (rg devolve 3 linhas: 2 em comentários, PageTransition:175 e o teste :9)
- **Destino:** Etapa E130

#### nave-2 · Gravar a aba aberta na URL em todas as telas com abas

- **Padronização** · impacto alto · /administracao-papeis, /admissoes, /afastamentos, /avaliacao, /beneficios, /contabilidade/canal, /colaboradores/:id, /colaboradores/editar/:id, /colaboradores/novo, /comunicacao-interna, /configuracoes, /contabilidade, /convenios, /dashboard-executivo, /descontos, /desligamentos, /empresas/editar/:id, /empresas/novo, /epis, /esocial, /faltas, /ferias, /financeiro-bancario, /governanca-dados, /lgpd, /medidas-disciplinares, /movimentacoes, /notificacoes, /obrigacoes-fiscais, /onboarding, /cargos-salarios, /planos-saude, /ponto, /portal, /premiacoes, /provisoes, /recrutamento, /relatorios, /seguranca, /seguros-vida, /sst, /treinamentos, /vales, /workflows · **só pelo código**
- **Problema:** As abas vivem em useState ou defaultValue. Nenhuma tela grava a aba no endereço; só Configurações lê ?tab=, e não atualiza.
- **Usuário percebe:** Ao recarregar, voltar ou mandar o link, a pessoa cai sempre na primeira aba.
- **Evidência:** `src/pages/ConfiguracoesPage.tsx:72`; `src/pages/ESocialPage.tsx:317`; `src/pages/FeriasPage.tsx:335`; `src/pages/AvaliacaoPage.tsx:1149`. Contagem: 42 arquivos em src/pages sem testes; 0 de 175 abas capturadas mudaram a URL (os 153 não foram reproduzidos)
- **Destino:** Etapa E125

#### nave-3 · Guardar busca e filtros das listagens na URL

- **Padronização** · impacto alto · /esocial, /auditoria, /faltas, /afastamentos, /exames, /holerites, /ferias, /notificacoes, /governanca-dados, /admin/sst/aso · **só pelo código**
- **Problema:** Busca e filtros ficam em useState. Ao abrir um registro e voltar, a tela remonta e o filtro se perde.
- **Usuário percebe:** Depois de filtrar, abrir um item e voltar, é preciso filtrar tudo de novo.
- **Evidência:** `src/pages/ESocialPage.tsx:109`; `src/pages/FaltasPage.tsx:98`; `src/pages/AuditoriaPage.tsx:52`; `src/pages/HoleritesPage.tsx:39`. Contagem: 32 arquivos pela minha regex (achado: 30); 0 usam a URL
- **Correção sugerida:** Criar o hook useFiltroNaUrl(chave, padrao) com replace: true e espera de 300ms na busca; trocar os useState de busca e filtro. Termos com CPF ou outro dado pessoal não devem ir para a URL.
- **Ressalva da conferência:** A busca de RH é por nome ou CPF, que é dado pessoal: só os filtros vão para a URL; o texto da busca fica em sessionStorage ou history.state. Depende de nave-1. Fechar a lista de telas antes, pois o total varia com o critério.
- **Destino:** Backlog

#### nave-4 · Levar a rolagem ao topo ao avançar e restaurá-la ao voltar

- **Correção** · impacto médio · todas · **só pelo código**
- **Problema:** Quem rola é o &lt;main>, que persiste entre rotas. Não há código que zere ou restaure a posição desse contêiner.
- **Usuário percebe:** A tela nova pode abrir no meio, e voltar a uma lista não devolve o ponto em que a pessoa estava.
- **Evidência:** `src/components/layout/MainLayout.tsx:70`. Contagem: 1 contêiner, 0 tratamentos
- **Correção sugerida:** No MainLayout, com ref no &lt;main> e useNavigationType: PUSH e REPLACE de outra rota → scrollTop = 0; POP → posição guardada por location.key.
- **Ressalva da conferência:** A restauração precisa esperar o carregamento da tela e dos dados, senão a altura ainda não existe. Coordenar com aces-8 (foco na troca de rota). Troca só de parâmetro na mesma rota não pode rolar ao topo.
- **Destino:** Backlog

#### nave-5 · Acender só um item do menu por tela

- **Correção** · impacto médio · /cargos-salarios, /dashboard-executivo, /configuracoes/contratos-templates, /contabilidade/canal, /folha/compliance, /medidas-disciplinares/analytics, /promo-brindes/vinculos, /sst · **só pelo código**
- **Problema:** O item ativo usa startsWith puro. /cargos acende em /cargos-salarios e /dashboard em /dashboard-executivo.
- **Usuário percebe:** Dois itens aparecem marcados e a pessoa não sabe em qual está.
- **Evidência:** `src/components/layout/AppSidebar.tsx:453` e 463, 506. Contagem: 8 rotas (7 prefixos ambíguos + /sst duplicado); o rg do aceite dá 3 hoje
- **Correção sugerida:** startsWith nos 3 pontos → um itemAtivo único: igualdade ou path + '/', ficando com o caminho mais longo. Pôr aria-current='page' no ativo.
- **Ressalva da conferência:** /sst aparece em 2 itens com o mesmo caminho: marcar só a primeira ocorrência, porque a remoção do item (nave-6) não entra.
- **Destino:** Backlog

#### nave-6 · Remover o item SST repetido do grupo Administração

- **Correção** · impacto baixo · /sst · **só pelo código**
- **Problema:** /sst aparece como Visão Geral SST no grupo SST e como SST em Administração. O teste do menu aceita a duplicata como conhecida.
- **Usuário percebe:** Dois itens com nomes diferentes abrem a mesma tela.
- **Evidência:** `src/components/layout/AppSidebar.tsx:263` e 307. Contagem: 2 ocorrências (AppSidebar.tsx:263 e :307)
- **Destino:** Refutado na segunda conferência: Remove item do menu, que o BRIEFING manda manter; o teste do menu diz que a saída seria escopo não pedido. Mover para propostas_alem.

#### nave-7 · Abrir só o grupo da tela atual e rolar o menu até o item ativo

- **Ajuste** · impacto alto · todas
- **Problema:** Todos os grupos nascem abertos: a lista passa de 3.100px numa janela de cerca de 326px. Não há rolagem até o item ativo.
- **Usuário percebe:** Em telas como Configurações, nenhum item aparece marcado; é preciso rolar para saber onde está.
- **Evidência:** `src/components/layout/AppSidebar.tsx:643` e 761. Contagem: captura de /configuracoes confirma o item fora da vista; 9 de 98 não recontado
- **Destino:** Etapa E122

#### nave-8 · Liberar a faixa vazia quando o menu é recolhido e lembrar a escolha

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** O MainLayout reserva a largura por um estado próprio que nunca muda (sem setter). O menu encolhe para 64px, mas a reserva continua em 256px. A escolha também se perde ao recarregar.
- **Usuário percebe:** Recolher o menu não aumenta a tela: sobra uma faixa vazia de 192px.
- **Evidência:** `src/components/layout/MainLayout.tsx:23` e 50; `src/components/layout/AppSidebar.tsx:639` e 688. Contagem: 192px (256 - 64)
- **Destino:** Etapa E124

#### nave-9 · Separar os grupos no menu recolhido

- **Ajuste** · impacto baixo · todas · **só pelo código**
- **Problema:** Recolhido, o menu vira uma fila contínua de ícones, sem divisória nem nome de grupo, e só há 50 ícones distintos para 98 itens.
- **Usuário percebe:** Vários ícones iguais em sequência, sem pista de qual área é qual.
- **Evidência:** `src/components/layout/AppSidebar.tsx:460` e 463. Contagem: 8 grupos; 15 ícones usados 3 vezes ou mais
- **Correção sugerida:** No ramo recolhido, border-t border-border entre grupos, com o nome do grupo em sr-only e na dica de cada item (Grupo · Item).
- **Ressalva da conferência:** Coordenar com comp-57, que trata dos ícones repetidos.
- **Destino:** Backlog

#### nave-10 · Mostrar no menu só o que a pessoa pode abrir

- **Correção** · impacto alto · /colaboradores, /premiacoes, /medidas-disciplinares, /movimentacoes, /sindicatos, /horas-extras, /jornadas, /escalas, /banco-horas, /turnos, /feriados, /descontos, /despesas, /holerites, /convenios, /vales, /planos-saude, /seguros-vida, /pensoes, /exames, /relatorios, /workflows, /comunicacao-interna, /integracoes, /auditoria, /governanca-dados, /medidas-disciplinares/analytics · **só pelo código**
- **Problema:** O menu filtra só por adminOnly; as rotas usam permissão da matriz. 24 itens aparecem para quem não pode abrir e 3 somem para quem poderia.
- **Usuário percebe:** A pessoa clica no item do menu e recebe Acesso Restrito.
- **Evidência:** `src/components/layout/AppSidebar.tsx:655` e 181, 224; `src/App.tsx:696`. Contagem: 24 a mais e 3 a menos
- **Destino:** Virou proposta, porque muda a estrutura do sistema

#### nave-11 · Esconder o botão de menu do cabeçalho entre 768 e 1023px

- **Correção** · impacto médio · todas · **só pelo código**
- **Problema:** O botão aparece até 1023px (lg:hidden), mas a gaveta que ele abre só existe abaixo de 768px (md:hidden). No tablet o menu fixo já está visível e o botão não faz nada.
- **Usuário percebe:** No tablet, tocar no botão de menu não produz efeito.
- **Evidência:** `src/components/layout/Header.tsx:44`; `src/components/layout/MainLayout.tsx:55`. Contagem: 1
- **Destino:** Etapa E001

#### nave-12 · Trocar a gaveta do menu no celular pelo componente Sheet

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** A gaveta é uma div manual: sem role de diálogo, sem Esc e sem prender o foco. O layout persiste entre rotas e nada fecha a gaveta ao escolher um item.
- **Usuário percebe:** No celular, a pessoa escolhe a tela e o menu continua por cima dela.
- **Evidência:** `src/components/layout/MainLayout.tsx:55` e 57. Contagem: 1
- **Destino:** Etapa E127

#### nave-13 · Trocar o painel Ações do celular pelo Sheet, com rolagem e permissão

- **Correção** · impacto médio · todas · **só pelo código**
- **Problema:** O painel não tem role de diálogo, Esc, foco preso, altura máxima nem rolagem. Tem dois botões de fechar. Novo Colaborador, Relatórios e Configurações aparecem sem checar permissão, e Obrigações Fiscais descreve eventos do eSocial.
- **Usuário percebe:** Atalhos que terminam em Acesso Restrito, dois botões de fechar e, em tela baixa, opções fora da vista.
- **Evidência:** `src/components/layout/MobileQuickActions.tsx:41` e 76, 100, 203. Contagem: 1 painel; 3 atalhos sem permissão; o rg do aceite dá 2 hoje
- **Destino:** Mesmo defeito de aces-11

#### nave-14 · Fazer o cabeçalho caber em 375px

- **Correção** · impacto alto · 112 rotas do layout; piores: /colaboradores/:id, /admin/sst/cat, /empresas/editar/:id
- **Problema:** A trilha aparece no celular porque a classe base já é flex e md:flex não a esconde. Com empresa, tema e idioma na mesma linha, sino e avatar ficam fora da tela e não há rolagem para alcançá-los.
- **Usuário percebe:** No celular não há sino nem avatar; nas subtelas a trilha passa por cima do nome da empresa.
- **Evidência:** `src/components/layout/Header.tsx:54` e 34, 108. Contagem: 112 de 123 rotas; 86px em 80 delas; máximo medido 328px (/colaboradores/editar), não 275
- **Destino:** Etapa E001

#### nave-15 · Manter uma só trilha e um só Voltar por tela

- **Padronização** · impacto alto · /contabilidade/canal, /colaboradores/:id, /empresas/editar/:id, /empresas/novo, /beneficios/:id/editar, /medidas-disciplinares/analytics, demais subtelas com PageLayout
- **Problema:** O cabeçalho desenha trilha e Voltar, e o PageLayout desenha os dois de novo. Empresa e Benefício acrescentam um terceiro Voltar; o de Benefício é um ícone clicável sem botão.
- **Usuário percebe:** Duas trilhas iguais, uma sobre a outra, e até três setas de voltar na mesma tela.
- **Evidência:** `src/components/layout/PageLayout.tsx:68` e 80; `src/components/layout/Header.tsx:52`; `src/pages/EmpresaFormPage.tsx:124`; `src/pages/BeneficioFormPage.tsx:103`. Contagem: 86 telas com PageLayout; 2 telas com 3 Voltar
- **Correção sugerida:** Trilha só no cabeçalho (tirar a de PageLayout:68). Voltar só no PageLayout, ao lado do título (tirar BackButton do cabeçalho). Remover o Voltar de EmpresaFormPage e trocar o ícone de BeneficioFormPage por um de conteúdo (HeartPulse).
- **Ressalva da conferência:** Duplicata parcial e em conflito: aces-41 mantém a trilha do PageLayout e nave-15 a do cabeçalho. Escolher uma; a do cabeçalho cobre as telas sem PageLayout. Pôr na mudança, e não só no aceite, que essas subtelas recebem o Voltar. Ajustar layout.test.tsx e e2e/authenticated/navigation.spec.ts.
- **Destino:** Backlog

#### nave-16 · Usar os nomes do menu na trilha e tirar links para rotas inexistentes

- **Correção** · impacto alto · /admin/\*, /configuracoes/contratos-templates, /folha/compliance, /medidas-disciplinares/analytics, /ferias/programacao, /promo-brindes/vinculos, /colaboradores/editar/:id, /empresas/editar/:id, /beneficios/:id/editar
- **Problema:** A trilha monta o nome a partir do pedaço da URL e liga todo nível, exista ou não. Resultado: Security, Aso, Clinicas, Manutencao, ou só Detalhes, e links para /admin, /admin/sst e /admin/ponto, que não existem.
- **Usuário percebe:** Nomes em inglês ou sem acento, telas chamadas Detalhes e cliques que levam ao erro 404.
- **Evidência:** `src/components/layout/Breadcrumbs.tsx:82` e 91, 97, 115. Contagem: 20 de 21 telas com nome errado; 25 links mortos
- **Destino:** Etapa E126

#### nave-17 · Apontar o Voltar das subtelas para uma rota que existe

- **Correção** · impacto alto · /admin/sst/agendamentos, /admin/sst/clinicas, /admin/diagnostico-migracao, /admin/manutencao, /admin/ambientes-dr, /beneficios/:id/editar, /empresas/editar/:id · **só pelo código**
- **Problema:** Sem backTo, o PageLayout corta o último pedaço da URL e navega para lá. Em 7 rotas esse pai não existe.
- **Usuário percebe:** Clicar em Voltar leva à página 404.
- **Evidência:** `src/components/layout/PageLayout.tsx:44`; `src/App.tsx:300`. Contagem: 7 rotas; só ColaboradorFormPage informa backTo
- **Destino:** Etapa E123

#### nave-18 · Mostrar o Voltar do cabeçalho só em subtelas e com destino previsível

- **Correção** · impacto médio · todas
- **Problema:** O botão aparece em toda tela de 1º nível, ao lado do menu. Ele decide por window.history.length, que conta o histórico inteiro da aba e pode levar para fora do sistema; a alternativa é sempre o Dashboard.
- **Usuário percebe:** Um Voltar em telas que não têm para onde voltar, e que às vezes sai do sistema.
- **Evidência:** `src/components/layout/BackButton.tsx:17` e 24. Contagem: 1
- **Destino:** Mesmo defeito de nave-15

#### nave-19 · Devolver o foco ao botão que abriu a janela

- **Correção** · impacto médio · todas as telas com janelas · **só pelo código**
- **Problema:** Janelas controladas por estado, sem DialogTrigger, não dizem ao Radix para onde devolver o foco. Ele cai no body ou em outro botão.
- **Usuário percebe:** Quem usa teclado fecha a janela e perde o lugar na lista.
- **Evidência:** `src/components/ui/dialog.tsx:25`; `src/components/ui/sheet.tsx:47`; `src/components/ui/alert-dialog.tsx:21`. Contagem: 89 janelas: 28 no body e 22 em outro elemento; sem as 10 lentas, 18 e 22 de 79. O 36 de 71 não foi reproduzido
- **Destino:** Etapa E128

#### nave-20 · Encurtar o fechamento das janelas em cascata

- **Ajuste** · impacto médio · /premiacoes, /recrutamento, /desligamentos, /avaliacao, /turnos, /horas-extras, /pesquisas-clima, /admissoes · **só pelo código**
- **Problema:** A saída soma 0,28s dos blocos, 0,55s da caixa e 0,12s por bloco extra: no mínimo 0,83s. Em 9 janelas a caixa ainda estava na tela 600ms depois do Esc, o que combina com essa conta.
- **Usuário percebe:** Aperta Esc ou X e a janela parece não responder por quase um segundo.
- **Evidência:** `src/components/ui/cascade-motion.ts:48` e 50, 87. Contagem: 29 usos em 25 arquivos sem testes; 10 janelas lentas de 89 (achado: 9 de 80)
- **Destino:** Mesmo defeito de espa-35

#### nave-21 · Fazer a busca global achar qualquer tela do menu, com ou sem acento

- **Correção** · impacto alto · todas · **só pelo código**
- **Problema:** A busca tem uma lista própria de 24 destinos e só passa para minúsculas, sem tirar acentos. Também mostra 9 telas com guarda sem checar permissão. O cabeçalho promete buscar departamentos e processos, que ela não busca.
- **Usuário percebe:** Digita admissoes, relatorios ou usuarios e não aparece nada.
- **Evidência:** `src/components/ui/command-palette.tsx:327` e 503; `src/components/layout/Header.tsx:65`. Contagem: 73 de 97 ausentes; em 8 rótulos sem acento, 7 sem resultado e 1 com resultado errado (os 14 de 14 não reproduzidos)
- **Destino:** Etapa E129

#### nave-22 · Tirar da busca global os atalhos falsos e o ESC sobre o X

- **Correção** · impacto baixo · todas · **só pelo código**
- **Problema:** A lista mostra as teclas N e F, mas o código só trata setas, Enter e Ctrl/⌘ K. A etiqueta ESC fica no canto onde o Dialog já desenha o X. A janela não tem DialogTitle e a dica mostra ⌘ também no Windows.
- **Usuário percebe:** Aperta N e nada acontece; ESC e X ficam embolados.
- **Evidência:** `src/components/ui/command-palette.tsx:293` e 303, 627; `src/components/ui/dialog.tsx:34`; `src/components/layout/AppSidebar.tsx:747`. Contagem: 2 atalhos falsos; 1 sobreposição; 3 dicas de tecla (achado: 2)
- **Correção sugerida:** Remover shortcut N e F; remover a etiqueta ESC; &lt;DialogTitle className='sr-only'>Buscar&lt;/DialogTitle>; mostrar Ctrl K fora do Mac nas duas dicas.
- **Ressalva da conferência:** As dicas são 3: Header:68, AppSidebar:747 e command-palette:667, mais o aria-label de Header:61. aces-34 não cita o command-palette.
- **Destino:** Backlog

#### nave-23 · Dar título de aba às telas que não têm

- **Correção** · impacto médio · /admin/sst/aso, /admin/sst/cat, /admin/sst/epis, /admin/sst/extintores, /admin/ponto/divergencias, /admin/sst/regimento, /afastamentos, /contratos-gerados, /configuracoes/contratos-templates, /dashboard, /ferias/programacao, /governanca-dados, /passivo-trabalhista, /ponto/kiosk · **só pelo código**
- **Problema:** 22 telas não usam PageTitle, entre elas o Dashboard e as públicas de assinatura, ciência, verificação e redefinição de senha.
- **Usuário percebe:** Com várias abas abertas, todas têm o mesmo nome no navegador.
- **Evidência:** `src/pages/AfastamentosPage.tsx:133`; `src/pages/GovernancaDadosPage.tsx:365`. Contagem: rg lista 27 arquivos: 22 sem título e 5 titulados pelo contêiner; 118 páginas
- **Correção sugerida:** Acrescentar &lt;PageTitle title='rótulo do menu' /> em AdminAsoWorkflow, AdminCat, AdminEpisFichas, AdminExtintores, AdminPontoDivergencias, AdminRegimentoInterno, AdminSstDashboard, Afastamentos, ContratosGerados, ContratoTemplates, Dashboard, FeriasProgramacao, GovernancaDados, PassivoTrabalhista, AssinarContrato, AuthCallback, CienciaMedida, PontoKiosk, RedefinirSenha, VerificarCiencia e VerificarContrato.
- **Ressalva da conferência:** Fundir com aces-9. Diferença: aqui entra AuthCallback e fica fora NineBoxPreview.
- **Destino:** Backlog

#### nave-24 · Usar o mesmo nome da tela no menu e na aba do navegador

- **Padronização** · impacto médio · /descontos, /premiacoes, /avaliacao, /exames, /holerites, /ponto, /beneficios, /backup, /admin/security, /admin/sst/clinicas, /admin/sst/agendamentos, /administracao-papeis, /financeiro-bancario, /calculadora-rescisao · **só pelo código**
- **Problema:** A mesma tela tem nomes diferentes. Descontos & Consignados no menu é Hub de Descontos Estratégicos no título e Saúde Financeira na aba.
- **Usuário percebe:** Clica num nome e chega a uma tela com outro; fica a dúvida se abriu a certa.
- **Evidência:** `src/components/layout/AppSidebar.tsx:181`; `src/pages/DescontosPage.tsx:165` e 169; `src/pages/PremiacoesPage.tsx:408`; `src/pages/AvaliacaoPage.tsx:1139`. Contagem: 31 de 84 pela minha regex (achado: 28 de 79)
- **Destino:** Etapa E147

#### nave-25 · Dar saída e título à tela Acesso Restrito

- **Correção** · impacto médio · todas as rotas com guarda · **só pelo código**
- **Problema:** A tela tem ícone, h2 e texto. Não tem botão, h1 nem título de aba.
- **Usuário percebe:** Um beco sem saída: diz que não pode e não oferece para onde ir.
- **Evidência:** `src/components/MfaGate.tsx:55`. Contagem: 1
- **Correção sugerida:** h2 text-h2 → h1 text-h1; acrescentar &lt;PageTitle title='Acesso restrito' /> e o botão Ir para o início (/dashboard).
- **Ressalva da conferência:** O e2e rbac-admin-blocked procura o heading 'acesso restrito': manter esse texto no h1. AdminRoute.test e PermissionRoute.test podem precisar de roteador ou provedor por causa do botão e do PageTitle.
- **Destino:** Backlog

#### nave-26 · Reduzir o 404 gigante e deixar a mensagem como título

- **Ajuste** · impacto baixo · \* (rota inexistente)
- **Problema:** O h1 é o número 404 em 60px, quase apagado (30% de opacidade), e a mensagem útil é um h2. Há dois Voltar: cabeçalho e corpo.
- **Usuário percebe:** O maior texto da tela é um código, em cinza difícil de ler.
- **Evidência:** `src/pages/NotFoundPage.tsx:13` e 14. Contagem: 1
- **Correção sugerida:** 404 → &lt;p className='text-caption text-muted-foreground'>Erro 404&lt;/p>; Página não encontrada → h1 text-h1; botão principal Ir para o início e um só Voltar.
- **Ressalva da conferência:** Conflita com tipo-14, que leva o 404 a text-display: escolher um. Se nave-15 tirar o Voltar do cabeçalho, o Voltar do corpo fica.
- **Destino:** Backlog

#### nave-27 · Mostrar no menu do usuário só o que ele pode abrir

- **Correção** · impacto médio · /configuracoes, /seguranca · **só pelo código**
- **Problema:** Configurações e Segurança aparecem para todos, mas são de administrador. A etiqueta de perfil usa uma classe inválida (text-text-[10px]).
- **Usuário percebe:** Clica em Segurança para trocar a senha e recebe Acesso Restrito.
- **Evidência:** `src/components/ui/user-profile-menu.tsx:106` e 116, 88. Contagem: 2 itens; 1 text-text-
- **Destino:** Virou proposta, porque muda a estrutura do sistema

#### nave-28 · Abrir as notificações sem recarregar o sistema

- **Correção** · impacto médio · /notificacoes · **só pelo código**
- **Problema:** O sino usa window.location.href, que recarrega o aplicativo inteiro.
- **Usuário percebe:** Tela em branco e nova carga ao abrir todas as notificações; o que estava preenchido se perde.
- **Evidência:** `src/components/notifications/NotificationBell.tsx:70`. Contagem: 1
- **Correção sugerida:** window.location.href = '/notificacoes' → navigate('/notificacoes').
- **Ressalva da conferência:** Tirar do impacto a perda do que foi preenchido: navigate também desmonta a tela. O ganho é não recarregar o sistema.
- **Destino:** Backlog

#### nave-29 · Usar na barra inferior os mesmos nomes do menu

- **Padronização** · impacto médio · /dashboard, /colaboradores, /passivo-trabalhista, /configuracoes
- **Problema:** Home, Equipe e Riscos são Dashboard, Colaboradores e Passivo Trabalhista no menu. Mais, com três pontos, abre Configurações, que exige administrador.
- **Usuário percebe:** Toca em Mais esperando outras opções e cai em Configurações ou em Acesso Restrito.
- **Evidência:** `src/components/layout/MobileBottomNav.tsx:10` e 11, 13, 15. Contagem: 3 linhas para 'Home'|'Equipe'|'Riscos'
- **Correção sugerida:** Home → Início; Equipe → Colaboradores; Riscos → Passivo; Mais → abrir a gaveta do menu completo em vez de /configuracoes.
- **Ressalva da conferência:** Mais → abrir a gaveta é mudança de fluxo: propostas_alem. Manter Equipe, pois Colaboradores não deve caber em cerca de 60px por item (estimativa, não medido). Fica só Home → Início e Riscos → Passivo. Atualizar MobileBottomNav.test.tsx, que busca 'Home'.
- **Destino:** Backlog

#### nave-30 · Ajustar o espaço do rodapé à barra inferior

- **Ajuste** · impacto baixo · todas · **só pelo código**
- **Problema:** O respiro de 80px vale até 1023px, mas a barra some em 768px. No celular ele não soma a área segura do aparelho.
- **Usuário percebe:** No tablet sobra um vazio no fim; em celulares com faixa de gestos, o último botão pode ficar encostado na barra.
- **Evidência:** `src/components/layout/MainLayout.tsx:70`; `src/components/layout/MobileBottomNav.tsx:27`. Contagem: 1
- **Correção sugerida:** pb-20 lg:pb-page → pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-page.
- **Ressalva da conferência:** Fundir com espa-12, acrescentando a área segura; o aceite de espa-12 (80px em 375) vira mínimo de 80px.
- **Destino:** Backlog

#### nave-31 · Padronizar a troca de tela em um fade de 200ms

- **Padronização** · impacto médio · todas · **só pelo código**
- **Problema:** A troca de tela mistura giro, zoom, desfoque e deslize, de 0,35 a 0,5s, e o PageLayout anima de novo por 0,3s.
- **Usuário percebe:** Cada tela entra de um jeito e o conteúdo demora a assentar.
- **Evidência:** `src/components/layout/PageTransition.tsx:29` e 40, 93; `src/components/layout/PageLayout.tsx:63`. Contagem: 86 telas com PageLayout animado; routeOrder:141 cita /comunicacao, que não existe
- **Destino:** Mesmo defeito de espa-35

#### nave-32 · Deixar um só h1 por tela e nomear a navegação

- **Correção** · impacto médio · todas · **só pelo código**
- **Problema:** A marca no menu é um h1, repetido em toda tela junto do título da página. O &lt;nav> do menu não tem nome.
- **Usuário percebe:** No leitor de tela, toda página se anuncia com o nome da marca em vez do assunto.
- **Evidência:** `src/components/layout/AppSidebar.tsx:700` e 761; `src/components/layout/PageLayout.tsx:93`. Contagem: 1
- **Destino:** Mesmo defeito de aces-4

#### nave-33 · Unificar o seletor de empresa em um componente

- **Padronização** · impacto baixo · todas · **só pelo código**
- **Problema:** Há dois EmpresaSelector diferentes, um no cabeçalho e outro no menu, e um EmpresaSwitcher exportado que ninguém usa.
- **Usuário percebe:** Trocar de empresa tem aparência e comportamento diferentes conforme o lugar.
- **Evidência:** `src/components/layout/AppSidebar.tsx:73`; `src/components/layout/Header.tsx:10`; `src/components/layout/index.ts:6`. Contagem: 3 componentes, 1 sem uso
- **Destino:** Mesmo defeito de comp-38

#### nave-34 · Levar Configurar MFA para a tela que tem a configuração

- **Correção** · impacto médio · /perfil, /configuracoes · **só pelo código**
- **Problema:** O aviso de MFA obrigatório leva a /perfil?tab=seguranca, mas o Perfil não tem abas nem lê o parâmetro; de lá, outro botão leva a /configuracoes?tab=seguranca.
- **Usuário percebe:** Clica em Configurar MFA agora, cai no perfil e precisa procurar outro botão.
- **Evidência:** `src/components/MfaGate.tsx:244`; `src/pages/PerfilPage.tsx:440`. Contagem: 1 ponto (MfaGate.tsx:244)
- **Destino:** Refutado na segunda conferência: /configuracoes está sob AdminRoute, que termina em MfaGate: sem MFA o clique volta à mesma tela (laço). O Perfil não tem o cadastro.

### 9.9 Telas de início, login e perfil (26)

#### inicio-1 · Mostrar inteiros os valores da Composição do Passivo

- **Correção** · impacto alto · /passivo-trabalhista
- **Problema:** A rosca tem lado fixo e o vão é de 48px, então a lista ao lado fica com ~50px. Os valores em R$ vazam 21px a 1366 e 32px a 375 (78/89px com valor alto). A legenda do gráfico repete os mesmos 5 itens a 16px sobre a rosca.
- **Usuário percebe:** O dinheiro de cada parcela do passivo aparece cortado na borda da tela.
- **Evidência:** `src/pages/PassivoTrabalhistaPage.tsx:513` e 548, 537. Contagem: 5 de 5 valores cortados a 1366 e a 375; 1 legenda duplicada
- **Destino:** Etapa E034

#### inicio-2 · Tornar as barras de abas roláveis no celular

- **Correção** · impacto alto · /dashboard-executivo, /portal, /relatorios
- **Problema:** A TabsList é inline-flex sem limite de largura nem rolagem própria. A 375 vaza 329px no Dashboard Executivo e 406px no Portal. Em Relatórios a barra ocupa a linha e joga o seletor de formato 65px para fora.
- **Usuário percebe:** Abas como Meus Dados, Pesquisas ou Análise Detalhada não aparecem; a página inteira anda para o lado.
- **Evidência:** `src/components/ui/tabs.tsx:14`; `src/pages/DashboardExecutivoPage.tsx:358`; `src/pages/PortalPage.tsx:216`; `src/pages/RelatoriosPage.tsx:566`. Contagem: 3 telas do grupo; o componente é usado em 51 arquivos e só 7 usos já têm overflow-x
- **Destino:** Etapa E002

#### inicio-3 · Exibir os rótulos dos indicadores no card Saúde

- **Correção** · impacto alto · /dashboard
- **Problema:** A medalha de 160px e a grade de 2 colunas deixam o rótulo com largura quase zero a 1366. A seta invisível ainda reserva 12px. Os nomes somem e restam 12.5%, 1.5%, 0 e 5.
- **Usuário percebe:** Quatro números sem nome: não dá para saber qual é turnover e qual é absenteísmo.
- **Evidência:** `src/components/dashboard/WorkforceHealthScore.tsx:237` e 258, 259, 141. Contagem: 4 de 4 rótulos ilegíveis a 1366; 1 cortado a 1920; 2 cortados a 375
- **Destino:** Etapa E010

#### inicio-4 · Conter o cabeçalho do painel analítico no celular

- **Correção** · impacto médio · /dashboard
- **Problema:** A linha com selo, alternador e Atualizar não quebra e vaza 38px a 375. Botões vizinhos têm 28 e 32px. O selo vermelho 'MODO FALLBACK / Fallback' e o botão 'Recharts' são termos de programação.
- **Usuário percebe:** No celular a página anda para o lado; no computador lê um aviso vermelho que não significa nada para o DP.
- **Evidência:** `src/components/metabase/MetabaseEmbed.tsx:363` e 394, 403, 256, 397. Contagem: 2 painéis na página; 38px de vazamento; 3 textos técnicos
- **Correção sugerida:** L363 e L365: acrescentar flex-wrap gap-2. L394: h-7 -> h-8. 'MODO FALLBACK'/'Fallback' -> 'Visão simplificada' em Badge neutro (outline, text-muted-foreground). 'Recharts'/'Metabase' -> 'Ver simplificado'/'Ver completo'.
- **Ressalva da conferência:** problema: só o selo 'Fallback' do cabeçalho (L380) é vermelho; o 'MODO FALLBACK' (L255-256) já é neutro. aceite: cobrir também o texto 'Fallback' da L380. Incluir em arquivos src/components/__tests__/MetabaseEmbedFallback.test.tsx, que procura o texto 'Fallback' em dois testes.
- **Destino:** Backlog

#### inicio-5 · Parar de cortar o quarto alerta de RH ao meio

- **Correção** · impacto médio · /dashboard, /dashboard-executivo
- **Problema:** A lista de alertas tem altura máxima de 192px com rolagem interna. O 4º alerta fica cortado no meio do texto e encosta no título 'Próximas Atividades'.
- **Usuário percebe:** Um alerta aparece pela metade, sem sinal de que há mais.
- **Evidência:** `src/components/dashboard/analytics/widgets.tsx:205` e 260. Contagem: 2 listas com o mesmo corte, usadas em 2 telas
- **Correção sugerida:** Remover max-h-48 overflow-y-auto nas 2 listas, mostrar no máximo 4 itens e, quando houver mais, um link 'Ver todos (N)'. Manter 24px (space-y-6) entre os blocos.
- **Ressalva da conferência:** O espaçamento até 'Próximas Atividades' vem do space-y-2 de src/components/dashboard/SaudeResumoCard.tsx (por volta da L33): incluir o arquivo. impacto: os widgets também são usados em AnalyticsSection.tsx (L539 e L567). Hoje a lista já é limitada a 8 itens (slice(0, 8)); citar isso ao definir o novo limite.
- **Destino:** Backlog

#### inicio-6 · Quebrar as ações do cabeçalho no celular

- **Correção** · impacto médio · /notificacoes, /passivo-trabalhista
- **Problema:** Os botões do cabeçalho ficam em flex sem quebra. A 375, 'Marcar Lidas' vaza 17px em Notificações e o grupo do Passivo passa 13px da margem, com o selo de competência em 2 linhas.
- **Usuário percebe:** O último botão aparece cortado na borda do celular.
- **Evidência:** `src/pages/NotificacoesPage.tsx:207`; `src/pages/PassivoTrabalhistaPage.tsx:250`. Contagem: 2 telas; 17px e 13px de vazamento
- **Destino:** Etapa E003

#### inicio-7 · Dar prioridade ao nome da pessoa no organograma

- **Correção** · impacto médio · /organograma
- **Problema:** O cargo tem truncate e shrink-0 juntos, então nunca encolhe. A 375 o nome vira 'Thia…' e 'Car…' com o cargo inteiro ao lado; com cargo longo, vaza 248px. A 1366, cargo longo também toma o espaço do nome.
- **Usuário percebe:** No celular lê o cargo, mas não descobre quem é a pessoa.
- **Evidência:** `src/components/organograma/EmployeeRow.tsx:41` e 40. Contagem: 7 de 9 nomes cortados a 375; 0 title nos textos cortados
- **Correção sugerida:** Contêiner do texto: flex items-baseline gap-3 -> flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3. Linha: h-10 -> min-h-11 py-1. L40: text-[12px] -> text-body com title. L41: remover shrink-0, text-[10px] -> text-caption min-w-0, com title.
- **Ressalva da conferência:** problema: são 8 de 9 nomes cortados a 375, não 7. Preservar na linha as classes grid-cols-[minmax(0,1fr)_auto] e lg:grid-cols-[minmax(0,1fr)_260px], travadas em src/components/__tests__/EmployeeRow.test.tsx L84-85.
- **Destino:** Backlog

#### inicio-8 · Descobrir o campo de pergunta do Assistente no celular

- **Correção** · impacto médio · /assistente-ia
- **Problema:** A altura do chat desconta 220px fixos e ignora a barra inferior do celular. A 375x812 o campo abre em y=717–761, com a barra cobrindo a partir de y=745. 'Limpar conversa' só existe na coluna escondida abaixo de 1024px.
- **Usuário percebe:** Abre o assistente no celular e o lugar de digitar está meio escondido; depois não consegue limpar a conversa.
- **Evidência:** `src/pages/AssistenteIAPage.tsx:127` e 241, 268. Contagem: 1 campo coberto; 1 ação inexistente abaixo de 1024px
- **Correção sugerida:** L127: h-[calc(100vh-220px)] min-h-[500px] -> h-[calc(100dvh-280px)] min-h-[420px] lg:h-[calc(100dvh-220px)] lg:min-h-[500px]. Mover 'Limpar conversa' para actions do PageLayout quando houver mensagens (outline, h-9).
- **Ressalva da conferência:** Fazer junto com inicio-20, que mexe na mesma coluna lateral.
- **Destino:** Backlog

#### inicio-9 · Ajustar proporção e densidade de /dashboard

- **Ajuste** · impacto alto · /dashboard
- **Problema:** 4 KPIs em grade de 5 colunas; título de 36px com emoji; pílula de competência sozinha em ~68px, com cara de botão e sem clique; limão gasto em Configurações; 8 ações em 6 colunas (6+2); sparkline sempre reta; largura travada em 1400px; medidor de saúde repetido 2 vezes.
- **Usuário percebe:** Buraco à direita dos números, cards soltos e muita rolagem até o trabalho do dia.
- **Evidência:** `src/pages/DashboardPage.tsx:531` e 527, 312; `src/components/dashboard/DashboardHeader.tsx:19` e 46, 59; `src/components/dashboard/QuickActionsGrid.tsx:87`; `src/components/dashboard/SaudeResumoCard.tsx:23`. Contagem: 1 coluna vazia nos KPIs, 4 células vazias nas ações, 108px mortos por lado a 1920, página de 4162px a 1366
- **Destino:** Etapa E084

#### inicio-10 · Ajustar proporção e densidade de /dashboard-executivo

- **Ajuste** · impacto médio · /dashboard-executivo
- **Problema:** 6 KPIs em 5 colunas deixam 1 card órfão e 4 células vazias (127px a mais). O selo de alta usa o limão de ação, até quando a folha sobe. Vãos de 16 e 24px entre abas irmãs. Percentual com ponto (33.3%). Na aba Estrutura, o último card fica só na metade esquerda.
- **Usuário percebe:** Um card sobra na segunda linha e empurra os gráficos; a cor do selo não diz se é bom ou ruim.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:308` e 329, 333, 155, 586. Contagem: 4 células vazias; 2 espaçamentos diferentes entre 5 abas; 2 percentuais com ponto
- **Correção sugerida:** Grade: lg:grid-cols-5 gap-3 -> lg:grid-cols-6 gap-4. Valor: text-xl -> text-data tabular-nums. Rótulo: text-[11px] -> text-caption. Selo: default/destructive -> outline neutro com seta, text-badge. Grades das abas: gap-4 -> gap-6 (L382, L516, L533). Percentual com toLocaleString pt-BR, 1 casa. Card sozinho da Estrutura: lg:col-span-2.
- **Ressalva da conferência:** mudanca: lg:grid-cols-6 a 1024px deixa ~74px internos (estimativa) e corta valores em R$; usar lg:grid-cols-3 xl:grid-cols-6, com truncate + title no valor. O percentual com ponto aparece na L155 e também no selo de variação (L339): ajustar os dois. Incluir em arquivos src/components/__tests__/DashboardEntrada.test.ts (L316 trava 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5').
- **Destino:** Backlog

#### inicio-11 · Mostrar um único estado vazio, com próximo passo

- **Correção** · impacto alto · /indicadores-pessoal, /passivo-trabalhista
- **Problema:** Sem dados, a tela mostra um aviso de ~330px sem botão e, abaixo, todos os cards zerados: 4 KPIs e 5 cards em Indicadores; R$ 0,00 e gráficos zerados no Passivo. O Passivo ainda afirma 'Nenhum risco crítico detectado!' sem ter dado algum.
- **Usuário percebe:** Tela longa de caixas vazias, sem saber o que fazer, e uma mensagem tranquilizadora sem base.
- **Evidência:** `src/pages/IndicadoresPessoalPage.tsx:202` e 206, 163; `src/pages/PassivoTrabalhistaPage.tsx:307` e 570. Contagem: 2 telas; 10 blocos vazios em Indicadores; 0 botões de ação
- **Destino:** Etapa E114

#### inicio-12 · Dar estado vazio aos gráficos sem dados

- **Correção** · impacto médio · /dashboard-executivo, /relatorios
- **Problema:** Os gráficos recebem lista vazia ou só zeros e desenham eixos sem nada. 'Distribuição Salarial' fica com 220px em branco e 'Projeção de Fluxo de Caixa' só com um eixo. Relatórios também não mostra carregamento: exibe zeros até os dados chegarem.
- **Usuário percebe:** Um quadro em branco: não sabe se está carregando, se deu erro ou se não há dado.
- **Evidência:** `src/components/relatorios/RelatoriosAnalyticsTab.tsx:159`; `src/pages/DashboardExecutivoPage.tsx:392` e 597; `src/pages/RelatoriosPage.tsx:393`. Contagem: 4 gráficos em Relatórios e ao menos 3 no Dashboard Executivo
- **Destino:** Retirado da lista: duplicado de esta-18. Levar o carregamento da aba de Relatórios (RelatoriosPage:393)

#### inicio-13 · Ajustar botão principal, competência e KPIs de /passivo-trabalhista

- **Ajuste** · impacto médio · /passivo-trabalhista
- **Problema:** 'Relatório PDF', a ação principal, usa vermelho de exclusão com texto escuro pouco legível. A competência sai 'dez/2026' em fonte de código. O valor do KPI é cortado sem title. O eixo do gráfico repete 'R$0k' 5 vezes.
- **Usuário percebe:** O botão de gerar relatório parece apagar algo; valor alto aparece incompleto.
- **Evidência:** `src/pages/PassivoTrabalhistaPage.tsx:260` e 251, 385, 393, 470. Contagem: 1 botão, 1 selo, 5 KPIs, 1 eixo
- **Correção sugerida:** L260: bg-destructive -> variant default (limão), sem shadow-lg. L251: font-mono dez/2026 -> text-caption tabular-nums 12/2026. L385: text-2xl truncate -> text-data tabular-nums truncate com title. L393: Info com shrink-0 e legenda text-[10px] -> text-caption. L470: eixo com Intl compacto pt-BR ('R$ 12 mil').
- **Ressalva da conferência:** problema: na captura o botão de PDF está desabilitado, então parte do apagado vem disso; o vermelho em ação de exportar é que é o defeito. mudanca: a competência vem do formato MMM/yyyy (L117-119) e a mesma variável alimenta o título do PDF (L276); decidir se o PDF muda junto.
- **Destino:** Backlog

#### inicio-14 · Reduzir a legenda dos gráficos para 12px

- **Padronização** · impacto baixo · /dashboard-executivo, /indicadores-pessoal
- **Problema:** A legenda sai no padrão da biblioteca, 16px colorida, maior que o título do card (14px) e que os eixos (11px).
- **Usuário percebe:** O nome das séries chama mais atenção que o próprio gráfico.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:403` e 484, 667; `src/pages/IndicadoresPessoalPage.tsx:270`. Contagem: 4 legendas em 2 telas
- **Destino:** Etapa E063

#### inicio-15 · Igualar a altura do período e do botão atualizar

- **Padronização** · impacto baixo · /dashboard-executivo, /indicadores-pessoal
- **Problema:** O seletor de período tem 36px e o botão de atualizar ao lado tem 32px, na mesma linha.
- **Usuário percebe:** Dois controles vizinhos desalinhados no topo da tela.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:283` e 293; `src/pages/IndicadoresPessoalPage.tsx:169`. Contagem: 2 telas; diferença de 4px
- **Correção sugerida:** Botões: size sm (32px) -> size icon com h-9 w-9.
- **Destino:** Backlog

#### inicio-16 · Ajustar proporção, valores e abas de /relatorios

- **Ajuste** · impacto médio · /relatorios
- **Problema:** Valores saem 'R$ 0k' e 'R$ 0.0k', com ponto. Meses aparecem como '07, 08'. Contagem de pessoas tem eixo com 0.5 e 1.5. Abas e formato usam emoji. O seletor CSV aparece em abas onde não age. Cards de KPI e de exportação têm alturas diferentes.
- **Usuário percebe:** Números arredondados demais para conferir folha e um seletor que parece não fazer nada.
- **Evidência:** `src/components/relatorios/RelatoriosAnalyticsTab.tsx:53` e 65, 89, 141; `src/pages/RelatoriosPage.tsx:472` e 569, 583; `src/components/relatorios/RelatoriosAgendadosTab.tsx:300`. Contagem: 6 emojis, 2 KPIs em 'k', 1 seletor sem efeito em 2 de 3 abas
- **Correção sugerida:** KPI: R$ 0k -> moeda pt-BR R$ 53.053,00; text-xl -> text-data tabular-nums; rótulo text-[10px] -> text-caption; Card com h-full. Meses: '07' -> 'jul/26'. Eixos de contagem: allowDecimals={false}. Legenda de 12px em Admissões vs Desligamentos. Emojis -> ícones BarChart3, Download, Clock (h-4 w-4) e 'Analytics' -> 'Análises'. Seletor só na aba Exportar, com rótulo 'Formato'. Exportar: cards h-full e botão 'Baixar CSV'. Agendamentos: font-mono com segundos -> dd/mm/aaaa hh:mm em text-caption tabular-nums.
- **Ressalva da conferência:** mudanca: 'Admissões vs Desligamentos' não tem Legend hoje; é acrescentar legenda, não ajustar. O valor zerado é do dado fictício; o defeito é o formato no código (L53, L65 e o eixo da projeção).
- **Destino:** Backlog

#### inicio-17 · Destacar só o item correto no menu lateral

- **Correção** · impacto médio · /dashboard-executivo
- **Problema:** O item ativo é calculado por começo de texto, então '/dashboard' também casa com '/dashboard-executivo'.
- **Usuário percebe:** Dois itens do menu aparecem marcados ao mesmo tempo: não sabe em qual tela está.
- **Evidência:** `src/components/layout/AppSidebar.tsx:463` e 453, 506. Contagem: 3 comparações no arquivo; 2 itens ativos ao mesmo tempo em /dashboard-executivo
- **Destino:** Retirado da lista: duplicado de nave-5, que traz também aria-current e o caminho mais longo

#### inicio-18 · Dar nome a campos e botões sem rótulo

- **Correção** · impacto médio · /dashboard, /dashboard-executivo, /relatorios, /organograma, /assistente-ia, /notificacoes · **só pelo código**
- **Problema:** Buscas e seletores só têm texto de exemplo ou valor, sem aria-label. O botão de marcar notificação como lida no dashboard é só um ícone de 12px, com alvo de ~20px e sem nome.
- **Usuário percebe:** Quem usa leitor de tela ouve 'campo de edição' ou 'botão' sem saber para que serve; o botão de lida é difícil de acertar.
- **Evidência:** `src/pages/DashboardExecutivoPage.tsx:283`; `src/pages/RelatoriosPage.tsx:579`; `src/components/organograma/OrganogramaToolbar.tsx:159`; `src/pages/AssistenteIAPage.tsx:223`; `src/pages/NotificacoesPage.tsx:290` e 297, 311; `src/components/dashboard/AnalyticsSection.tsx:461`. Contagem: 7 campos e 1 botão (repetido 3 vezes na lista)
- **Destino:** Retirado da lista: duplicado de aces-16 e aces-17, que citam os 7 campos. O botão de notificação é coberto por E136

#### inicio-19 · Ajustar destaque e textos de /organograma

- **Ajuste** · impacto médio · /organograma
- **Problema:** Expandir e Recolher tudo são dois botões limão de 44px com brilho, para uma função auxiliar. '0 subdepartamentos' em azul parece link e se repete em 8 linhas. Textos de 10 e 11px em 28% da tela. O vazio pede cadastro sem oferecer botão.
- **Usuário percebe:** Os botões mais chamativos são os menos importantes; o azul convida a um clique que não existe.
- **Evidência:** `src/components/organograma/OrganogramaToolbar.tsx:82`; `src/components/organograma/DepartmentRow.tsx:83`; `src/pages/OrganogramaPage.tsx:175` e 177. Contagem: 2 botões primários; 8 contadores azuis iguais a zero; 1 vazio sem ação
- **Correção sugerida:** Botões: limão h-11 shadow-glow -> outline h-9, sem brilho; busca h-11 -> h-9 e max-w-md; números h-11 -> h-9. Contadores: text-[11px] text-info -> text-caption text-muted-foreground tabular-nums, ocultos quando 0. Linha raiz h-14 -> h-12. Vazio: EmptyState com ação 'Cadastrar departamento'; esconder Expandir/Recolher sem estrutura. Ajustar os testes do toolbar que verificam o limão.
- **Ressalva da conferência:** Risco sobe para M: o limão desses botões é decisão documentada no comentário do arquivo e travada em src/components/__tests__/OrganogramaToolbar.test.tsx; confirmar com o dono e atualizar o teste. Incluir também src/pages/__tests__/OrganogramaPage.test.tsx (L106-111 usa .h-11.border-border/60). Ao esconder o contador zerado, manter a coluna reservada (COUNT_GRID_COLS) para não desalinhar as linhas.
- **Destino:** Backlog

#### inicio-20 · Ajustar proporção e duplicação de /assistente-ia

- **Ajuste** · impacto baixo · /assistente-ia
- **Problema:** Antes da primeira pergunta, as 4 sugestões do centro se repetem na coluna lateral. A 1920 a coluna tem 446px e o chat 860px, com ~400px vazios entre as sugestões e o campo.
- **Usuário percebe:** As mesmas perguntas duas vezes na tela e um grande vazio no monitor largo.
- **Evidência:** `src/pages/AssistenteIAPage.tsx:148` e 249, 241. Contagem: 4 de 6 sugestões repetidas; 414px de diferença de altura a 1920
- **Correção sugerida:** Sem mensagens: esconder a coluna lateral, chat lg:col-span-4 e mostrar as 6 perguntas no centro (sm:grid-cols-2 lg:grid-cols-3, max-w-lg -> max-w-3xl), centralizadas na altura. Com mensagens: coluna lateral de volta com Card h-full. Título da lateral text-h3 -> text-heading.
- **Ressalva da conferência:** Executar junto com inicio-8 (mesma coluna lateral).
- **Destino:** Backlog

#### inicio-21 · Usar a largura da tela em Perfil, Portal e Notificações

- **Ajuste** · impacto alto · /perfil, /portal, /notificacoes
- **Problema:** Conteúdo com largura máxima colado à esquerda. Perfil deixa 415px mortos a 1366 e 969px a 1920; Portal > Meus Dados, 309px a 1366; a lista de Notificações para em 896px sob filtros de largura total, com 166px a 1366 e 720px a 1920.
- **Usuário percebe:** Metade direita da tela vazia e blocos que não alinham com o que está em cima.
- **Evidência:** `src/pages/PerfilPage.tsx:236`; `src/components/portal/PortalMeusDadosTab.tsx:70`; `src/pages/NotificacoesPage.tsx:329`. Contagem: 3 telas; até 969px mortos
- **Destino:** Etapa E107

#### inicio-22 · Ajustar ações e ícones de /perfil

- **Ajuste** · impacto médio · /perfil
- **Problema:** A 375 os ícones das linhas encolhem de 24 para ~10px e 'Pronto para Instalar' quebra em 3 linhas. Esse selo parece botão e não faz nada. 'Alterar Senha' usa borda tracejada, sinal de área de envio. O exemplo dos campos diz 'E: Analista'. Trocar foto só aparece no hover.
- **Usuário percebe:** Tenta clicar em 'Pronto para Instalar' e nada acontece; no celular não descobre como trocar a foto.
- **Evidência:** `src/pages/PerfilPage.tsx:247` e 276, 284, 311, 384, 470. Contagem: 4 ícones de linha, 2 exemplos errados, 1 selo sem função, 1 botão invisível no toque
- **Correção sugerida:** Ícones h-6 w-6 -> h-5 w-5 shrink-0; linhas com gap-3. Selo PWA -> texto text-caption 'Instale pelo menu do navegador'. 'E:' -> 'Ex.:' nas L384 e L397. Alterar Senha: border-dashed w-full -> outline h-9 à direita, como 'Configurar'. Foto: botão de câmera h-8 w-8 sempre visível no canto do avatar, com aria-label 'Trocar foto'. 'Ativar Agora' -> outline, deixando 'Salvar Alterações' como único limão.
- **Ressalva da conferência:** problema: a 375 encolhem 3 dos 4 ícones ('Último Acesso' mantém 24px). mudanca: o botão da câmera também não tem aria-label; acrescentar.
- **Destino:** Backlog

#### inicio-23 · Deixar as ações da notificação sempre visíveis

- **Correção** · impacto médio · /notificacoes
- **Problema:** 'Marcar como lida' e 'Excluir' ficam com opacidade 0 até o mouse passar por cima. No toque não há mouse, e com o teclado o foco cai em botão invisível.
- **Usuário percebe:** No celular a notificação parece não ter nenhuma ação.
- **Evidência:** `src/pages/NotificacoesPage.tsx:366`. Contagem: 8 botões invisíveis em 5 notificações (3 lida + 5 excluir)
- **Destino:** Etapa E132

#### inicio-24 · Corrigir concordância e convite do estado vazio

- **Correção** · impacto médio · /notificacoes
- **Problema:** O texto padrão é montado no masculino e no plural: 'Nenhum notificação encontrado. Não há notificação cadastrados ainda. Comece criando o primeiro!'. O usuário não cria notificação nem há botão.
- **Usuário percebe:** Frase com erro de português e um convite impossível de atender.
- **Evidência:** `src/components/ui/empty-state.tsx:86` e 87; `src/pages/NotificacoesPage.tsx:327`. Contagem: 13 usos com nome literal no sistema, 4 femininos: notificação, folha, solicitação de férias, tabela na política de auditoria
- **Destino:** Retirado da lista: duplicado de esta-15. Levar o texto próprio de Notificações, com ícone de sino

#### inicio-25 · Ajustar densidade, datas e tabela de /notificacoes

- **Ajuste** · impacto médio · /notificacoes
- **Problema:** O aviso de tempo real aparece 2 vezes. Todos os ícones são blocos limão iguais, lidas ou não. Data com segundos em 11px e cor a 60%. No Histórico, Valor e Limite ficam à esquerda, com ponto decimal (1225.4) e linhas de 55px.
- **Usuário percebe:** Não distingue de longe o que falta ler, e números fora do padrão brasileiro.
- **Evidência:** `src/pages/NotificacoesPage.tsx:203` e 239, 363, 438, 439. Contagem: 2 avisos iguais, 5 ícones limão, 2 colunas numéricas à esquerda
- **Correção sugerida:** Descrição: manter só '3 não lidas'. Ícone das lidas: gradiente -> bg-muted text-muted-foreground. Data: com segundos, text-[11px] /60 -> dd/mm/aaaa hh:mm, text-caption text-muted-foreground. Cards da lista p-4 -> p-3. KPI: Card h-full, text-2xl -> text-data. Histórico: Valor e Limite text-right tabular-nums com toLocaleString pt-BR; linha h-12; data sem segundos; mensagem com title.
- **Ressalva da conferência:** problema: 'todos os ícones limão' é em parte artefato, pois tipos fictícios fora do mapa tipoGradient (L48-57) caem no padrão limão; os tipos reais já têm cor. Reescrever como 'lidas e não lidas têm o mesmo peso visual'. Os textos 'historico_alertas 1' na coluna Nível também são dado fictício.
- **Destino:** Backlog

#### inicio-26 · Ajustar cor, formato e vazios de /portal

- **Ajuste** · impacto médio · /portal
- **Problema:** 'Enviar Novo' usa gradiente laranja-limão, diferente do botão principal do sistema. Holerite mostra a competência como '2026-09'. Tipo de documento e de comunicado saem no código interno ('comprovante_endereco', 'politica'). Pesquisas vazia é uma frase solta. O botão do card Férias fica 46px acima dos vizinhos.
- **Usuário percebe:** Colaborador lê códigos do sistema e datas ao contrário; a aba Pesquisas parece quebrada.
- **Evidência:** `src/components/portal/PortalDocumentosTab.tsx:280` e 343; `src/components/portal/PortalFinanceiroTab.tsx:31`; `src/components/portal/PortalOverviewTab.tsx:297` e 271; `src/components/portal/PortalPesquisasTab.tsx:81`. Contagem: 2 botões em gradiente (L280 e L451), 3 competências, 2 listas com código interno, 1 vazio sem card
- **Destino:** Etapa E102

### 9.10 Telas de pessoas (33)

#### pessoas-1 · Fazer os botões do cabeçalho descerem de linha no celular

- **Correção** · impacto alto · /colaboradores, /colaboradores/editar/:id, /admissoes
- **Problema:** O grupo de ações do PageLayout não quebra linha. Em 375px a página estoura 286px em /colaboradores e 9px em /colaboradores/editar/:id; em /admissoes o botão encosta na borda (margem de 24px perdida).
- **Usuário percebe:** No celular, 'Novo Colaborador' some da tela e 'Salvar Alterações' aparece cortado.
- **Evidência:** `src/components/layout/PageLayout.tsx:97`; `src/pages/ColaboradoresPage.tsx:316`; `src/pages/ColaboradorFormPage.tsx:165`. Contagem: 3 grupos de ações; estouro medido 286px e 9px
- **Destino:** Etapa E003

#### pessoas-2 · Dar rolagem própria às barras de abas que estouram o celular

- **Correção** · impacto alto · /admissoes, /desligamentos, /colaboradores/:id
- **Problema:** TabsList sem rolagem interna. Em 375px empurra a página 186px em /admissoes, 45px em /desligamentos, 164px na aba Financeiro e 388px na aba Documentação do colaborador. Outras sub-abas da mesma página já têm a classe correta (ColaboradorDetalhesPage linha 499).
- **Usuário percebe:** Abas como Kanban e Auditoria ficam fora da tela e a página inteira escorrega para o lado.
- **Evidência:** `src/pages/AdmissoesPage.tsx:130`; `src/pages/DesligamentosPage.tsx:158`; `src/pages/ColaboradorDetalhesPage.tsx:682` e 716. Contagem: 4 barras de abas
- **Destino:** Etapa E002

#### pessoas-3 · Mostrar o nome da aba ativa na ficha do colaborador

- **Correção** · impacto alto · /colaboradores/:id
- **Problema:** As abas usam o AnimatedTabsTrigger cru, sem `relative z-10` nem alinhamento em linha. O destaque da aba ativa cobre ícone e texto; o ícone fica acima do texto, 'Jornada & Ponto' quebra em 2 linhas e a barra vai a 74px. O sistema já tem a versão pronta (AnimatedDossieTabs).
- **Usuário percebe:** A aba em que a pessoa está aparece como um retângulo vazio: não dá para ler onde se está.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:342` e 366, 339; `src/components/colaboradores/AnimatedDossieTabs.tsx:49`. Contagem: 9 abas, nas 3 larguras e nos 2 temas
- **Destino:** Etapa E013

#### pessoas-4 · Impedir que nome longo expulse Status e Ações da lista

- **Correção** · impacto alto · /colaboradores
- **Problema:** O nome tem `truncate`, mas a célula não tem largura máxima, então nunca trunca. Com 80 caracteres a tabela rola 234px, a linha chega a 175px e só 1 linha aparece. Cargo e departamento não têm limite.
- **Usuário percebe:** Um único nome comprido esconde o status e os botões de todas as pessoas da lista.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:191` e 210, 211. Contagem: 3 textos sem limite
- **Destino:** Etapa E014

#### pessoas-5 · Parar de cortar os dados de Vínculo & Alocação

- **Correção** · impacto médio · /colaboradores/:id
- **Problema:** Na aba Carreira, o valor usa `whitespace-nowrap` sem poder encolher e passa 33px do card em 1366px ('CC-050 Recursos Hum').
- **Usuário percebe:** O centro de custo aparece pela metade.
- **Evidência:** `src/components/colaborador-detalhes/TrabalhoHierarquiaTab.tsx:209` e 233, 208. Contagem: 2 formatos de valor
- **Destino:** Etapa E086

#### pessoas-6 · Mostrar inteira a Taxa de conclusão no card SLA & Alertas

- **Correção** · impacto médio · /admissoes
- **Problema:** A lista do card tem altura fixa de 136px para um conteúdo de cerca de 155px. O bloco 'Taxa de conclusão' aparece cortado ao meio em 1366, 1920 e 375, com cerca de 45px livres logo abaixo.
- **Usuário percebe:** Um número verde cortado pela metade no rodapé do card, parecendo erro de tela.
- **Evidência:** `src/components/admissoes/AdmissoesDashboard.tsx:669` e 1432, 1514. Contagem: 1 card, nas 3 larguras
- **Correção sugerida:** Só no card SLA: tirar `ALTURA_LISTA_WIDGET` (h-[136px]) → `flex-1`, deixando a lista usar a altura livre do card de 256px. O corte é proposital no código (para mostrar a barra de rolagem); atualizar o comentário e o teste, se houver.
- **Ressalva da conferência:** O teste existe: src/components/__tests__/AdmissoesDashboard.test.tsx (linhas 336-390) cobre a rolagem e a altura do SLA; incluir em `arquivos` e atualizar. Manter overflow-y-auto como segurança.
- **Destino:** Backlog

#### pessoas-7 · Encaixar a barra de filtros de candidatos em 1366

- **Correção** · impacto alto · /admissoes
- **Problema:** A linha de filtros é proibida de quebrar e soma mais que os 1062px úteis: a página estoura 76px em 1366 e 811px em 375. 'Limpar filtros' fica fora da tela.
- **Usuário percebe:** Para limpar os filtros é preciso rolar a página para o lado; no celular a aba fica inutilizável.
- **Evidência:** `src/components/admissoes/GestaoCandidatos.tsx:1442` e 1480, 1451. Contagem: 1 busca + 5 filtros + 2 botões em uma linha; 76px a mais em 1366
- **Destino:** Etapa E015

#### pessoas-8 · Manter os botões da janela Nova Admissão sempre visíveis

- **Correção** · impacto alto · /admissoes
- **Problema:** Cabeçalho, campos e rodapé rolam juntos. A janela tem 693px em 1366x768 e termina em 'Observações', sem mostrar Cancelar e Criar Admissão; em 375px os botões aparecem cortados.
- **Usuário percebe:** Abre a janela, preenche e não acha o botão de salvar.
- **Evidência:** `src/components/admissoes/NovaAdmissaoDialog.tsx:211` e 364. Contagem: 1 janela, nas 2 larguras
- **Destino:** Etapa E016

#### pessoas-9 · Conter os cards da jornada na largura do celular

- **Correção** · impacto alto · /onboarding
- **Problema:** A grade não define coluna no celular, então cada card cresce com o conteúdo que não quebra: 75px para fora em 375px e 447px com nome longo.
- **Usuário percebe:** No celular, o percentual, a data de início e o botão 'Ver onboarding' ficam cortados.
- **Evidência:** `src/pages/OnboardingPage.tsx:234`; `src/components/admissoes/OnboardingCard.tsx:264`. Contagem: todos os cards; 75px (447px no extremo)
- **Destino:** Etapa E017

#### pessoas-10 · Trazer o menu de ações de desligamento para dentro da tabela

- **Correção** · impacto alto · /desligamentos
- **Problema:** Em 1366px a tabela é 35px mais larga que o card e o menu de ações, última coluna, fica cortado na borda. As colunas 'Motivo' (até 200px) e 'Próxima Ação' (mínimo 168px) tomam o espaço, enquanto o nome quebra em 3 linhas (linha de 81px).
- **Usuário percebe:** O botão de três pontos quase não aparece, e o nome da pessoa vira uma pilha de 3 linhas.
- **Evidência:** `src/components/desligamentos/GestaoDesligamentos.tsx:347` e 395, 346. Contagem: 10 colunas; 35px a mais em 1366 (79px no extremo)
- **Destino:** Etapa E018

#### pessoas-11 · Mostrar o valor completo das rescisões no KPI

- **Correção** · impacto alto · /desligamentos
- **Problema:** O valor usa `truncate` sem título. Em 375px 'R$ 11.040,00' vira 'R$ 11. ...'; em 1366px um valor de 6 dígitos vira 'R$ 123.456...'. O card ainda fica sozinho na 3ª linha do celular, com metade da largura livre ao lado.
- **Usuário percebe:** O total a pagar em rescisões não pode ser lido.
- **Evidência:** `src/components/desligamentos/DesligamentoKPIs.tsx:73` e 54. Contagem: 1 de 5 KPIs
- **Destino:** Etapa E019

#### pessoas-12 · Tornar legível o botão vermelho de desligamento

- **Correção** · impacto alto · /desligamentos
- **Problema:** Os botões trocam só o fundo para vermelho e herdam o texto escuro do botão primário. Contraste calculado pelos tokens: 2,27:1 no escuro e 4,06:1 no claro (mínimo 4,5). O token certo daria 7,27:1 no escuro.
- **Usuário percebe:** 'Novo Desligamento' e 'Registrar Desligamento' parecem desativados: texto preto sobre vermelho-escuro.
- **Evidência:** `src/pages/DesligamentosPage.tsx:149`; `src/components/desligamentos/NovoDesligamentoDialog.tsx:288`. Contagem: 2 botões
- **Destino:** Etapa E077

#### pessoas-13 · Mostrar 'Limpar' e 'Mais filtros' inteiros nas barras de filtro

- **Correção** · impacto médio · /onboarding, /desligamentos
- **Problema:** Em 1366px o último botão das duas barras é cortado e só aparece rolando a própria barra: 'Limpar filtros' na jornada e 'Mais filtros' na Trilha de Auditoria.
- **Usuário percebe:** O botão aparece como 'Limpar filtro' ou 'Mais filtros' colado na borda, sem indício de que há mais.
- **Evidência:** `src/pages/OnboardingPage.tsx:791` e 798; `src/components/desligamentos/TrilhaAuditoriaDesligamentos.tsx:590` e 627. Contagem: 2 barras
- **Correção sugerida:** Onboarding: a linha interna `flex items-center gap-2` → `flex flex-wrap items-center gap-2` e busca `min-w-[220px]` → `min-w-[180px]`. Trilha: `flex w-full min-w-fit items-center gap-1.5` → `flex w-full flex-wrap items-center gap-2`; seletores `min-w-[136px]` → `min-w-[120px]`.
- **Ressalva da conferência:** Os comentários das duas barras defendem linha única com rolagem própria: atualizar junto. O seletor da Trilha também aparece no filtro de nível (mesma classe, segundo SelectTrigger); mudar os dois.
- **Destino:** Backlog

#### pessoas-14 · Conter o seletor e as datas da calculadora no celular

- **Correção** · impacto médio · /calculadora-rescisao
- **Problema:** Em 375px o seletor 'Importar Colaborador' não encolhe e passa 5px da borda do card. As datas ficam em 2 colunas de 133px e o texto 'Selecionar data' vaza do campo.
- **Usuário percebe:** Campos saindo do cartão e textos atravessando a borda no celular.
- **Evidência:** `src/pages/CalculadoraRescisaoPage.tsx:501` e 647. Contagem: 1 seletor e 2 datas
- **Correção sugerida:** Seletor: `flex-1` → `min-w-0 flex-1`. Grades de campos: `grid grid-cols-2 gap-3` → `grid grid-cols-1 gap-4 sm:grid-cols-2` (nome/CPF, cargo/salário, datas, término).
- **Ressalva da conferência:** Grades de campos a mudar: linhas 597, 623, 647 e 695. A da linha 806 (botões de calcular) fica fora.
- **Destino:** Backlog

#### pessoas-15 · Respeitar o tema escuro no portal do candidato

- **Correção** · impacto alto · /contratacao
- **Problema:** A tela fixa fundo claro (bg-slate-50), enquanto o cartão segue o tema: no escuro fica um cartão escuro sobre página branca. Nas etapas seguintes o cartão é branco fixo com texto herdado claro (1,41:1 calculado) e há texto branco sobre o limão (1,25:1). A tela de código foi vista; as etapas foram lidas no código.
- **Usuário percebe:** O candidato com tema escuro vê uma tela remendada e, depois do código, títulos quase invisíveis.
- **Evidência:** `src/components/contratacao/TokenInput.tsx:40`; `src/pages/ContratacaoPage.tsx:340` e 349, 310. Contagem: 2 arquivos com cores fixas
- **Destino:** Etapa E007

#### pessoas-16 · Exibir datas da ficha em dia/mês/ano

- **Correção** · impacto médio · /colaboradores/:id
- **Problema:** A ficha mostra datas cruas do banco (2021-03-15) no topo e em várias abas, enquanto o resto do sistema usa 15/03/2021. Na tabela de documentos a data ainda quebra em 2 linhas.
- **Usuário percebe:** A admissão aparece como '2021-03-15', formato que o RH não usa.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:311`; `src/components/colaborador-detalhes/documentos/DocumentosPessoaisCard.tsx:328`; `src/components/colaborador-detalhes/ASOTab.tsx:184`; `src/components/colaborador-detalhes/AquisitivosTab.tsx:35`; `src/components/colaborador-detalhes/HistoricoSalarialTab.tsx:147`. Contagem: 16 linhas em 10 arquivos (também Detalhes:252, DocumentosPessoaisCard:331, DocumentosPessoaisTab:290-291, ASOTab:185, ExperienciaTab:94, ComplianceTab:49, AquisitivosTab:37, HistoricoContratosTab:160, EstrangeiroTab:95)
- **Destino:** Etapa E141

#### pessoas-17 · Oferecer saída quando o colaborador não existe

- **Correção** · impacto alto · /colaboradores/:id, /colaboradores/editar/:id
- **Problema:** Na ficha, o registro inexistente mostra só uma frase solta. Na edição é pior: abre o formulário em branco, sem título, com 'Matrícula N/A' e 'Salvar Alterações' ativo.
- **Usuário percebe:** Um link antigo leva a uma tela vazia sem caminho de volta, ou a um formulário que parece ter perdido os dados.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:208`; `src/pages/ColaboradorFormPage.tsx:159`. Contagem: 2 telas
- **Destino:** Etapa E109

#### pessoas-18 · Usar as iniciais quando a foto do colaborador falhar

- **Correção** · impacto médio · /colaboradores/:id
- **Problema:** A foto não trata erro de carregamento: ícone e imagem quebrada com o texto alternativo ficam lado a lado no quadro de 96px.
- **Usuário percebe:** No topo da ficha aparece um ícone de imagem quebrada junto do nome cortado.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:291` e 288. Contagem: 1 foto
- **Correção sugerida:** Trocar `img` + `UserIcon` por Avatar/AvatarImage/AvatarFallback do sistema (`h-16 w-16 rounded-2xl`), com as iniciais no fallback.
- **Ressalva da conferência:** Problema: acrescentar que o ícone também divide o quadro com foto válida. Mudança: reutilizar UserAvatar (src/components/ui/user-avatar.tsx, já usado na lista, com iniciais), passando `className="h-16 w-16 rounded-2xl text-lg"`.
- **Destino:** Backlog

#### pessoas-19 · Diferenciar 'nenhum cadastro' de 'filtro sem resultado'

- **Correção** · impacto médio · /colaboradores · **só pelo código**
- **Problema:** O contêiner só considera a busca por texto. Filtrar por status, departamento ou cargo sem resultado cai no vazio de primeiro uso. E esse vazio não tem botão, porque a página não passa a ação de criar.
- **Usuário percebe:** Filtra 'Afastado', não há ninguém, e a tela diz que a empresa não tem colaboradores cadastrados.
- **Evidência:** `src/components/layout/EntityPageContainer.tsx:82` e 113; `src/pages/ColaboradoresPage.tsx:303`. Contagem: 3 filtros ignorados; 1 vazio sem ação
- **Correção sugerida:** Contêiner: aceitar `hasActiveFilters?: boolean` e usar `search !== '' || hasActiveFilters`. Página: passar esse valor quando status, departamento ou cargo for diferente de 'all', e passar `onAdd` que abre /colaboradores/novo.
- **Ressalva da conferência:** Mudança: o botão do EmptySearch hoje só zera a busca (`onSearchChange('')`) e não limparia status, departamento e cargo. Aceitar também `onClearFilters?: () => void` no contêiner e passar `handleClearAllFilters` (ColaboradoresPage:140). O rótulo atual é 'Limpar busca': ajustar o aceite ou o texto para 'Limpar filtros'.
- **Destino:** Backlog

#### pessoas-20 · Corrigir a concordância do texto de lista vazia

- **Correção** · impacto baixo · /colaboradores, /desligamentos
- **Problema:** O texto monta 'Não há ' + nome no singular + 'cadastrados ainda', gerando 'Não há colaborador cadastrados ainda' e 'Não há desligamento cadastrados ainda'.
- **Usuário percebe:** Frase com erro de português na primeira visita à tela.
- **Evidência:** `src/components/ui/empty-state.tsx:87`. Contagem: 1 componente, 2 telas deste grupo
- **Destino:** Retirado da lista: duplicado de esta-15

#### pessoas-21 · Colocar botão no vazio da jornada de onboarding

- **Ajuste** · impacto baixo · /onboarding
- **Problema:** O vazio pede 'Inicie uma nova admissão', mas não traz botão, e o texto está apagado (título na cor secundária).
- **Usuário percebe:** Lê a instrução e precisa procurar o botão no canto superior.
- **Evidência:** `src/pages/OnboardingPage.tsx:1041` e 268, 270. Contagem: 1 estado vazio
- **Correção sugerida:** Título: acrescentar `text-foreground`. Aceitar `acao?: ReactNode` no vazio e passar um botão contornado h-9 'Nova admissão' que leva a /admissoes, só no caso 'Nenhum onboarding ativo'.
- **Ressalva da conferência:** Usar o mesmo rótulo do botão do cabeçalho, 'Iniciar Onboarding' (também leva a /admissoes), para não dar dois nomes à mesma ação.
- **Destino:** Backlog

#### pessoas-22 · Dar nome às abas e aos campos do cadastro

- **Correção** · impacto médio · /colaboradores/novo, /colaboradores/editar/:id
- **Problema:** Em 375px o texto das abas é escondido e sobram 5 botões só com ícone, sem nome acessível. CPF, Salário Base e CEP usam rótulo que não aponta para o campo.
- **Usuário percebe:** No celular é preciso adivinhar o que cada ícone abre; tocar no rótulo do CPF não leva ao campo.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:194` e 235, 331, 451. Contagem: 5 abas e 3 campos
- **Correção sugerida:** Abas: `hidden sm:inline` → sem classe (a barra já rola) e `px-6` → `px-3 sm:px-6`. Campos: `<label>` → `<Label htmlFor=...>` com o mesmo `id` no campo.
- **Ressalva da conferência:** Aceite do grep: `rg '<label className="text-sm font-medium">' src/pages/ColaboradorFormPage.tsx` sem resultado (celular e telefone já usam &lt;label> com htmlFor e continuariam aparecendo no comando original).
- **Destino:** Backlog

#### pessoas-23 · Dar nome aos filtros da lista de colaboradores

- **Correção** · impacto médio · /colaboradores
- **Problema:** A busca e os 3 seletores não têm rótulo nem nome acessível (4 campos medidos sem rótulo). Os seletores mostram só o valor escolhido.
- **Usuário percebe:** Leitor de tela anuncia só 'caixa de seleção', sem dizer que é Status, Departamento ou Cargo.
- **Evidência:** `src/components/colaboradores/ColaboradorFilters.tsx:48` e 62, 76. Contagem: 4 campos
- **Destino:** Retirado da lista: duplicado de aces-16 e aces-17

#### pessoas-24 · Alinhar à direita os valores em dinheiro da ficha

- **Padronização** · impacto médio · /colaboradores/:id
- **Problema:** Em Holerites recentes, bruto, descontos e líquido estão centralizados; em Benefícios, valor e desconto estão à esquerda. Sem alinhamento à direita não se compara valor de linha para linha.
- **Usuário percebe:** Os centavos não ficam embaixo dos centavos.
- **Evidência:** `src/components/colaborador-detalhes/FinanceiroResumoCards.tsx:349` e 446; `src/components/colaborador-detalhes/BeneficiosTab.tsx:149` e 172. Contagem: 5 colunas de valor em 2 tabelas
- **Destino:** Etapa E086

#### pessoas-25 · Ajustar proporção e densidade de /colaboradores

- **Ajuste** · impacto alto · /colaboradores
- **Problema:** A lista começa em y=439 e a linha tem 67px: só 4 de 13 pessoas aparecem em 1366x768. CPF quebra em 2 linhas, colunas de texto são centralizadas, ações ficam a 40% de opacidade, botões têm 44px ao lado de campos de 36px e a tabela tem duas bordas e sombras sobrepostas.
- **Usuário percebe:** Rola muito para achar alguém; os botões da linha parecem desativados.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:202` e 78, 237, 144; `src/components/colaboradores/ColaboradorFilters.tsx:35`; `src/components/colaboradores/ColaboradorKpiCards.tsx:55`; `src/pages/ColaboradoresPage.tsx:347`. Contagem: 8 ajustes; 4 de 13 linhas visíveis
- **Destino:** Etapa E085

#### pessoas-26 · Ajustar proporção e densidade de /colaboradores/:id

- **Ajuste** · impacto médio · /colaboradores/:id
- **Problema:** Próximos Eventos cai sozinho na 2ª linha e deixa 724px mortos ao lado (1093px em 1920), enquanto Pendências é esticado a 376px com 239px vazios. O status aparece como 'ativo' minúsculo em selo limão, diferente do selo verde da lista.
- **Usuário percebe:** Metade da tela vazia embaixo dos dados e um status com aparência diferente da lista.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:373` e 305, 285, 445. Contagem: 4 ajustes; 724px mortos em 1366
- **Destino:** Etapa E086

#### pessoas-27 · Ajustar proporção do formulário de colaborador

- **Ajuste** · impacto médio · /colaboradores/novo, /colaboradores/editar/:id
- **Problema:** Em 1920 o formulário estica a 1616px, com campos de cerca de 698px para CPF e telefone. Botões do cabeçalho têm 44px contra campos de 36px. Status Atual ocupa a largura inteira.
- **Usuário percebe:** Campos enormes para dados curtos e muito deslocamento do olho no monitor grande.
- **Evidência:** `src/pages/ColaboradorFormPage.tsx:185` e 175, 169, 415. Contagem: 4 ajustes, 5 abas
- **Correção sugerida:** PageLayout desta página: `className="max-w-4xl"` (já é centralizado por mx-auto), alinhando título, botões e campos. Botões: `h-11` → `h-9`. Bloco do Status: acrescentar `md:max-w-[calc(50%-0.5rem)]`.
- **Ressalva da conferência:** O 3º botão de 44px ('PIN do quiosque') fica em src/components/ponto/DefinirPinQuiosqueDialog.tsx:51 (`h-11`): incluir em `arquivos` e na mudança, senão o aceite falha. O limite do Status deve ir em um div interno, para a linha divisória continuar na largura toda.
- **Destino:** Backlog

#### pessoas-28 · Ajustar proporção e densidade de /desligamentos

- **Ajuste** · impacto médio · /desligamentos
- **Problema:** KPIs, faixa de atenção e gráfico empurram a lista para y=947: nenhuma linha aparece em 1366x768. O gráfico tem 233px, dos quais a legenda de 7 itens define a altura. Rótulos de KPI têm 10px. No formulário, o exemplo '0.00' usa ponto.
- **Usuário percebe:** Abre a tela para tratar um desligamento e não vê nenhum: sempre precisa rolar.
- **Evidência:** `src/components/desligamentos/TurnoverChart.tsx:461` e 382; `src/components/desligamentos/DesligamentoKPIs.tsx:64`; `src/pages/DesligamentosPage.tsx:163`; `src/components/desligamentos/NovoDesligamentoDialog.tsx:229`. Contagem: 4 ajustes; 0 de 3 linhas visíveis
- **Correção sugerida:** Legenda: `md:w-[150px] md:flex-none md:flex-col` → uma linha horizontal acima do gráfico. Gráfico: `height={145}` → `height={120}`. KPIs: `p-4` → `p-3`. Exemplo do FGTS: `0.00` → `0,00`. A troca de ordem (lista antes do gráfico) está em propostas.
- **Ressalva da conferência:** Retirar a evidência DesligamentosPage:163 (trecho errado e irrelevante). Conta: cabeçalho ~56 + legenda ~17 + vão 8 + gráfico 120 + base 12 = ~215px. Aceite: card do gráfico até 218px e 1ª linha da tabela em y até 925; o de 200px/910 não é alcançável com 120px de gráfico. Impacto M → B: a lista continua abaixo da dobra e só a reordenação (em propostas) resolve; ajustar o problema para não prometer isso. A rolagem dos rótulos de 10px é R5: retirar do problema.
- **Destino:** Backlog

#### pessoas-29 · Ajustar proporção e densidade de /onboarding

- **Ajuste** · impacto médio · /onboarding
- **Problema:** Em 1366px o bloco de percentual e 'Início em: dd/mm/aaaa' não encolhe e corta nomes comuns ('Fernanda Cost...', 'Carlos Eduard...'). O campo de ordenação tem 36px ao lado de campos de 40px, e o ícone da página usa degradê roxo fora da paleta.
- **Usuário percebe:** Não consegue ler o nome da pessoa no próprio card dela, mesmo com espaço sobrando embaixo.
- **Evidência:** `src/components/admissoes/OnboardingCard.tsx:292` e 254; `src/pages/OnboardingPage.tsx:607` e 652. Contagem: 3 ajustes; 3 de 3 nomes truncados em 1366
- **Correção sugerida:** Mover 'Início em' do canto direito para a linha do bloco Status, liberando cerca de 65px para o nome. Botões do cabeçalho: `h-10` → `h-9`. Degradê: `from-indigo-600 to-purple-600` → `from-primary to-primary-glow`, como em Admissões.
- **Ressalva da conferência:** A mudança não trata a altura citada no problema: a ordenação (h-9) está em outra linha que os campos (h-10), logo não é desalinhamento; retirar essa frase. Trocar o degradê também na linha 701 (cabeçalho da Gestão de Kits) e fixar o aceite: `rg 'indigo-600' src/pages/OnboardingPage.tsx` sem resultado. Manter o data-testid 'onboarding-inicio-em' ao mover a data e atualizar o comentário que diz que ela não disputa largura com o nome.
- **Destino:** Backlog

#### pessoas-30 · Ajustar proporção e densidade de /calculadora-rescisao

- **Ajuste** · impacto médio · /calculadora-rescisao
- **Problema:** Antes de calcular, o painel de resultado é esticado à altura do formulário (785px) com 486px vazios em 1366 e 501px em 1920. O botão principal usa degradê laranja para vermelho. O histórico mostra o líquido sem 'R$'.
- **Usuário percebe:** Um quadro enorme e vazio domina metade da tela, e o botão de calcular tem cor de alerta.
- **Evidência:** `src/components/calculadoraRescisao/ResultadoRescisao.tsx:284`; `src/pages/CalculadoraRescisaoPage.tsx:809` e 920. Contagem: 3 ajustes; 486px vazios
- **Correção sugerida:** Painel de espera: acrescentar `self-start lg:sticky lg:top-6`. Botão: tirar `bg-gradient-to-r from-warning to-destructive` (fica o primário padrão). Líquido: `fmt(...)` → formatCurrency, com 'R$'. O comentário do código manda não usar self-start para outro arranjo de seções que esta página não tem: atualizar junto.
- **Ressalva da conferência:** formatCurrency ainda não é importado em CalculadoraRescisaoPage.tsx: importar de src/utils/format.ts.
- **Destino:** Backlog

#### pessoas-31 · Explicar a diferença entre os dois botões de calcular

- **Ajuste** · impacto médio · /calculadora-rescisao
- **Problema:** 'Calcular Local' e 'Calcular Servidor' são termos técnicos. Nada na tela diz qual usar.
- **Usuário percebe:** Fica em dúvida sobre qual botão vale para a rescisão.
- **Evidência:** `src/pages/CalculadoraRescisaoPage.tsx:812` e 825. Contagem: 2 botões
- **Destino:** Retirado da lista: duplicado de perc-rh-11

#### pessoas-32 · Trocar a assinatura 'Powered by Lovable Cloud' no portal do candidato

- **Correção** · impacto médio · /contratacao
- **Problema:** A tela pública, aberta por candidatos, exibe a marca da ferramenta de desenvolvimento, em inglês e com 10px.
- **Usuário percebe:** O candidato vê uma marca desconhecida no lugar em que vai entregar documentos pessoais.
- **Evidência:** `src/components/contratacao/TokenInput.tsx:90` e 89. Contagem: 1 texto
- **Destino:** Retirado da lista: duplicado de reda-13

#### pessoas-33 · Ajustar proporção da entrada do portal do candidato

- **Ajuste** · impacto baixo · /contratacao
- **Problema:** Título de 30px em h3 (a tela não tem h1), ícone de 80px, campo e botão de 56px. O exemplo do campo, em fonte larga de 20px, é cortado em 375px.
- **Usuário percebe:** No celular, o texto de exemplo aparece pela metade ('Insira seu código').
- **Evidência:** `src/components/contratacao/TokenInput.tsx:48` e 67, 80, 45. Contagem: 4 ajustes
- **Correção sugerida:** Título: CardTitle `text-3xl font-bold` → `<h1 className="text-h1">` (24px). Ícone: `w-20 h-20` → `w-14 h-14`. Campo e botão: `h-14` → `h-11`; campo `text-xl tracking-widest` → `text-base tracking-wide`. Exemplo: 'Insira seu código aqui...' → 'Seu código'.
- **Ressalva da conferência:** Atualizar src/components/__tests__/TokenInput.test.tsx:96 (procura o exemplo /Insira seu código/) e incluir em `arquivos`. Reduzir também o ícone interno `w-10 h-10` → `w-6 h-6` e o texto do botão `text-lg` → `text-control`, para acompanhar a altura h-11.
- **Destino:** Backlog

### 9.11 Telas de ponto e jornada (36)

#### tempo-1 · Corrigir o degradê inválido que deixa o botão 'Saída' ilegível

- **Correção** · impacto alto · /ponto, /faltas, /esocial
- **Problema:** A classe to-destructive/70/70 não existe; o degradê termina transparente. No botão 'Saída' o texto escuro fica sobre vermelho escuro que some à direita; em /faltas o ícone do cabeçalho e o filete do card também desaparecem.
- **Usuário percebe:** O botão de bater a saída parece apagado ou desativado e mal dá para ler.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:58` e 343; `src/pages/FaltasPage.tsx:207` e 253. Contagem: 4 ocorrências (PontoClockRegister 1, FaltasPage 2, ESocialPage:730 1)
- **Destino:** Etapa E004

#### tempo-2 · Impedir que os ícones dos botões de ponto sejam esmagados

- **Correção** · impacto médio · /ponto
- **Problema:** Nos botões de 138px o ícone não tem shrink-0: 'Retorno Almoço' fica sem ícone e 'Saída Almoço' com ~5px a 1366 e 375.
- **Usuário percebe:** Dois dos quatro botões aparecem sem ícone ou com um risco no lugar dele.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:354` e 336. Contagem: 2 de 4 botões a 1366 e 375; 0 a 1920
- **Correção sugerida:** Ícone: h-4 w-4 mr-2 → h-4 w-4 shrink-0 mr-2 (linhas 349 e 354); botão com px-3 e text-control.
- **Ressalva da conferência:** A medida proposta não fecha: com texto de 14px o rótulo 'Retorno Almoço' tem ~100px; +16 de ícone +8 de margem +24 de px-3 = ~148px num botão de 138px. Mudança: ícone h-4 w-4 shrink-0 mr-1; botão px-1.5 text-control; grade gap-3 → gap-2 (~132px, cabe a 1366 e a 375). O text-control só vale depois da correção de E042.
- **Destino:** Backlog

#### tempo-3 · Fazer a barra de 8 abas da Gestão da Equipe caber na tela

- **Correção** · impacto alto · /ponto
- **Problema:** A TabsList é inline-flex sem quebra nem rolagem: a página estoura 731px em 375 e a barra passa 16px do limite do conteúdo em 1366.
- **Usuário percebe:** No celular a página inteira desliza para o lado; no notebook a última aba encosta na borda.
- **Evidência:** `src/pages/PontoPage.tsx:733`; `src/components/ui/tabs.tsx:14`. Contagem: 1 barra com 8 abas
- **Destino:** Etapa E022

#### tempo-4 · Quebrar linha nas ações do cabeçalho de /ponto no celular

- **Correção** · impacto médio · /ponto
- **Problema:** Os 4 botões do cabeçalho ficam numa linha só; 'Mais ações' sai 7px da tela em 375.
- **Usuário percebe:** O botão de três pontos aparece cortado na borda direita.
- **Evidência:** `src/pages/PontoPage.tsx:468`; `src/components/layout/PageLayout.tsx:97`. Contagem: 1 tela; estouro de 7px
- **Destino:** Etapa E003

#### tempo-5 · Manter os cartões do Ponto dentro da tela do celular com letra ampliada

- **Correção** · impacto baixo · /ponto · **só pelo código**
- **Problema:** As grades 'gap-6 lg:grid-cols-3' não definem coluna no celular; a coluna automática cresce com o nome e o card passa 303px da tela.
- **Usuário percebe:** Com um colaborador de nome comprido, o card da equipe sai da tela no celular.
- **Evidência:** `src/pages/PontoPage.tsx:651` e 620. Contagem: 2 grades; 303px medidos com nome extremo em 375
- **Correção sugerida:** grid gap-6 lg:grid-cols-3 → grid grid-cols-1 gap-6 lg:grid-cols-3 nas linhas 620 e 651.
- **Ressalva da conferência:** O aceite 'a página não rola' depende também de tempo-4 (7px do cabeçalho). Citar a dependência ou medir só os cards.
- **Destino:** Backlog

#### tempo-6 · Ajustar proporção e densidade de /ponto

- **Ajuste** · impacto alto · /ponto
- **Problema:** Card de 7 dias com 178px a menos que os vizinhos; dois números de 48px; tabela com linhas de 30px e cabeçalho de 9px; três botões lima e um vermelho com o mesmo peso; chama pulsando sem parar.
- **Usuário percebe:** A tela parece desalinhada, com um buraco à direita, números enormes e uma tabela miúda no fim.
- **Evidência:** `src/components/ponto/PontoWeekSummary.tsx:26`; `src/components/ponto/PontoClockRegister.tsx:322`; `src/components/ponto/PontoStreakCard.tsx:98` e 93; `src/components/ponto/PontoUltimasBatidasCard.tsx:200`. Contagem: alturas 428/428/250; 2 números de 48px; 0 de 5 linhas visíveis a 1366; 35% dos textos &lt;12px
- **Destino:** Etapa E091

#### tempo-7 · Reescrever em português os rótulos de jogo e o 'Entrada Às' de /ponto

- **Correção** · impacto médio · /ponto
- **Problema:** 'Streak de Pontualidade', 'Lvl' e 'PRO PLAYER' em inglês; capitalize gera 'Entrada Às'; a legenda do gráfico usa emoji como cor.
- **Usuário percebe:** Termos estranhos numa tela de registro legal de ponto.
- **Evidência:** `src/components/ponto/PontoStreakCard.tsx:70` e 77, 85; `src/components/ponto/PontoClockRegister.tsx:411`; `src/components/ponto/PontoCharts.tsx:150`. Contagem: 5 textos
- **Correção sugerida:** 'Streak de Pontualidade' → 'Sequência de pontualidade'; 'Lvl' → 'Nível'; retirar 'PRO PLAYER' ou trocar por 'Destaque'; capitalize → first-letter:uppercase; legenda: dois pontos coloridos (bg-success / bg-destructive, h-2 w-2 rounded-full) + texto.
- **Ressalva da conferência:** Incluir 'Melhor streak' → 'Melhor sequência' (6 textos). Em vez de first-letter:uppercase, usar o label do array buttons pelo tipo: hoje 'saida_almoco' vira 'saida almoco', sem acento. Retirar 'PRO PLAYER' (decidir, sem alternativa). Atualizar src/components/__tests__/PontoStreakCard.test.tsx (linhas 41 e 46 cobram os textos antigos). Aceite: rg -n -i 'streak de|melhor streak|Lvl |PRO PLAYER' nos componentes, fora de testes, dá 0.
- **Destino:** Backlog

#### tempo-8 · Centralizar os dígitos e fazer matrículas longas caberem no quiosque

- **Correção** · impacto médio · /ponto/kiosk
- **Problema:** tracking-[1em] soma um espaço depois do último dígito (18px fora do centro) e cada dígito ocupa ~58px: em 375 só cabem ~4.
- **Usuário percebe:** Os números ficam tortos no campo e, no celular, a matrícula de 5 dígitos some pela lateral.
- **Evidência:** `src/pages/PontoKioskPage.tsx:371` e 400, 370. Contagem: 2 campos (matrícula e PIN)
- **Correção sugerida:** tracking-[1em] → tracking-[0.3em] pl-[0.3em] e acrescentar aria-label 'Matrícula' e 'PIN pessoal'.
- **Ressalva da conferência:** pl-[0.3em] substitui o px-3 do Input, então o texto continua ~6px fora do centro e o aceite de 2px falha. Usar tracking-[0.3em] pl-[calc(0.75rem+0.3em)]. Sete dígitos ocupam ~230px e cabem a 375.
- **Destino:** Backlog

#### tempo-9 · Centralizar na altura o conteúdo do quiosque

- **Ajuste** · impacto médio · /ponto/kiosk
- **Problema:** O bloco fica colado no topo: acaba em y=508 e sobram 572px (53%) em 1920x1080.
- **Usuário percebe:** No monitor do totem metade da tela fica vazia embaixo e o campo fica alto demais.
- **Evidência:** `src/pages/PontoKioskPage.tsx:347`. Contagem: 260px vazios a 1366 e 572px a 1920
- **Correção sugerida:** mt-12 → my-auto, com o contêiner da página em flex min-h-dvh flex-col.
- **Ressalva da conferência:** O bloco precisa de w-full (max-w-md com mx-auto encolhe dentro de coluna flex): w-full max-w-md mx-auto my-auto. O contêiner é 'min-h-screen bg-slate-50 dark:bg-slate-950 p-6': trocar por flex min-h-dvh flex-col. Aceite: a 1920x1080, o espaço entre o fim do cabeçalho e o relógio e o espaço abaixo do cartão diferem em até 40px (medir do topo da tela não fecha, o cabeçalho sozinho ocupa ~104px).
- **Destino:** Backlog

#### tempo-10 · Manter o tamanho dos ícones dos KPIs de divergências no celular

- **Correção** · impacto médio · /admin/ponto/divergencias
- **Problema:** Ícones de 32px sem shrink-0: em 375 viram ~6px ('Não resolvidas'), 0 ('Sem colaborador') e 20px ('Sem batida').
- **Usuário percebe:** Alguns cards aparecem sem ícone ou com um risquinho.
- **Evidência:** `src/pages/AdminPontoDivergenciasPage.tsx:256`. Contagem: 3 de 4 ícones em 375; cards com 96 e 112px
- **Correção sugerida:** h-8 w-8 → h-6 w-6 shrink-0; na linha 255 pt-6 gap-4 → p-4 gap-3 e min-w-0 no texto.
- **Ressalva da conferência:** Fazer junto ou depois de tempo-12: com o recuo duplo atual o card tem 132px e, com p-4, ícone de 24px e gap-3, sobram ~62px para 'colaborador' (~71px). Sem o recuo duplo o card vai a ~155px e cabe.
- **Destino:** Backlog

#### tempo-11 · Mostrar erro em vez de lista vazia quando a consulta falha

- **Correção** · impacto alto · /admin/ponto/divergencias, /horas-extras, /jornadas, /escalas, /turnos, /faltas, /feriados · **só pelo código**
- **Problema:** Sete telas ignoram a falha da consulta e exibem o estado vazio. Em divergências surge um visto verde com 'Nenhuma divergência'; em /turnos o hook já devolve 'erro' e a tela não usa.
- **Usuário percebe:** Se a internet ou o banco falhar, a tela afirma que não há nada pendente.
- **Evidência:** `src/pages/AdminPontoDivergenciasPage.tsx:72` e 319; `src/pages/HorasExtrasPage.tsx:71`; `src/pages/JornadasPage.tsx:120`; `src/pages/EscalasPage.tsx:54`; `src/components/turnos/useTurnosEscalas.ts:145`; `src/pages/FaltasPage.tsx:100`; `src/pages/FeriadosPage.tsx:36`. Contagem: 7 de 11 telas do grupo; /ponto, /banco-horas e /controle-acesso já tratam
- **Destino:** Etapa E108

#### tempo-12 · Ajustar proporção e densidade de /admin/ponto/divergencias

- **Ajuste** · impacto médio · /admin/ponto/divergencias
- **Problema:** Recuo duplo de 24px, título de 30px em negrito, card de 132px para uma linha de filtros e campos sem rótulo; no celular o cabeçalho não empilha e os filtros não ocupam a largura.
- **Usuário percebe:** A tela parece de outro sistema: mais estreita, título maior e um bloco grande antes da lista.
- **Evidência:** `src/pages/AdminPontoDivergenciasPage.tsx:234` e 237, 235, 268, 272, 293, 329. Contagem: 48px de largura perdidos; 3 campos sem rótulo; card de filtros de 132px
- **Correção sugerida:** 1) space-y-6 p-6 → PageLayout (title, description, actions='Atualizar'), o que resolve recuo, título text-h1 e empilhamento. 2) Retirar CardHeader 'Filtros' e deixar a linha com p-4. 3) Selects w-[200px] → w-full sm:w-[200px]; busca min-w-[240px] → w-full sm:min-w-[240px]. 4) aria-label 'Tipo', 'Situação', 'Buscar'. 5) Coluna Δ: text-right no cabeçalho e na célula, rótulo 'Diferença (s)'. 6) 'Criar batida' por linha: variant default → outline.
- **Ressalva da conferência:** Passar backTo={false} ao PageLayout: em rota com mais de um segmento ele cria um botão Voltar para '/admin/ponto', caminho que não achei em src/App.tsx. A tabela não aparece nas capturas (sem dados): itens 5 e 6 são só pelo código.
- **Destino:** Backlog

#### tempo-13 · Parar de cortar as letras nos seletores de duas linhas

- **Correção** · impacto médio · /horas-extras, /turnos, /banco-horas
- **Problema:** O valor usa leading-none com truncate: a caixa tem 11px de altura e corta as pernas de p, j, g e ç.
- **Usuário percebe:** 'Aprovadas e rejeitadas' aparece com a parte de baixo das letras cortada.
- **Evidência:** `src/components/horas-extras/FiltroSelectConteudo.tsx:42`. Contagem: 1 componente usado em 3 arquivos (HistoricoSolicitacoes, BarraFiltrosEscalas, ExtratoBancoHoras); corte visto em /horas-extras
- **Correção sugerida:** mt-[4px] text-[11px] leading-none → mt-0.5 text-caption leading-tight.
- **Destino:** Backlog

#### tempo-14 · Truncar nomes longos no histórico de horas extras

- **Correção** · impacto médio · /horas-extras
- **Problema:** O nome tem truncate, mas a célula não tem largura máxima; a coluna vai a 499px, surge rolagem de 53px e a coluna Ações é cortada.
- **Usuário percebe:** Com um nome comprido, os botões de ver e excluir saem da tela.
- **Evidência:** `src/components/horas-extras/HistoricoSolicitacoes.tsx:461` e 466. Contagem: 1 coluna; 53px de rolagem a 1366 com nome extremo
- **Correção sugerida:** Linha 461: CLASSE_CELULA → cn(CLASSE_CELULA, 'max-w-[240px]').
- **Destino:** Backlog

#### tempo-15 · Ajustar proporção e densidade de /horas-extras

- **Ajuste** · impacto médio · /horas-extras
- **Problema:** Só 2 de 10 linhas do histórico visíveis a 1366; textos de 9 a 11px em metade da tela; botão principal de 31px; Horas alinhadas à esquerda; aviso de 'nenhuma pendente' com 314px.
- **Usuário percebe:** Letra miúda e muita rolagem para consultar o histórico, mesmo sem nada para aprovar.
- **Evidência:** `src/components/horas-extras/CabecalhoSolicitacoes.tsx:76` e 58; `src/components/horas-extras/HistoricoSolicitacoes.tsx:162` e 440; `src/components/horas-extras/AprovacoesPendentes.tsx:467`. Contagem: tabela em y=665; 2 de 10 linhas; 50% dos textos &lt;12px; vazio de 314px
- **Destino:** Etapa E094

#### tempo-16 · Padronizar altura de linha, alinhamento de números e Ações das tabelas simples

- **Padronização** · impacto alto · /jornadas, /escalas, /faltas, /feriados, /controle-acesso
- **Problema:** Linhas de 56 a 73px (célula p-4 + botão de 36px), números à esquerda, Ações à esquerda deixando 80 a 180px mortos na borda, cabeçalho que some ao rolar.
- **Usuário percebe:** Cabem poucas linhas, os números não se comparam na vertical e os botões flutuam no meio da linha.
- **Evidência:** `src/components/ui/table.tsx:1`; `src/pages/JornadasPage.tsx:277` e 290; `src/pages/EscalasPage.tsx:271` e 279; `src/pages/FaltasPage.tsx:424` e 435; `src/pages/FeriadosPage.tsx:207`; `src/pages/ControleAcessoPage.tsx:212`. Contagem: 5 tabelas: 69, 69, 73, 56 e 56px por linha; nenhuma com cabeçalho fixo
- **Destino:** Etapa E081

#### tempo-17 · Levar a ação principal para o cabeçalho da página

- **Padronização** · impacto médio · /escalas, /controle-acesso, /jornadas, /faltas
- **Problema:** Em /escalas e /controle-acesso o botão ocupa sozinho uma faixa de 60px; em /jornadas e /faltas fica dentro do card e menor (h-8). /feriados já usa o cabeçalho.
- **Usuário percebe:** O botão de criar muda de lugar e de tamanho de tela para tela.
- **Evidência:** `src/pages/EscalasPage.tsx:159`; `src/pages/ControleAcessoPage.tsx:101`; `src/pages/JornadasPage.tsx:181`; `src/pages/FaltasPage.tsx:277`. Contagem: 4 telas; 60px de altura em 2 delas
- **Correção sugerida:** Passar o Dialog com o botão para a prop actions do PageLayout, com Button padrão (h-9), como em FeriadosPage.tsx:105; remover a div flex justify-end.
- **Ressalva da conferência:** Aceite: 'a 1ª linha da tabela de /escalas começa em y &lt;= 215 (hoje 271)' — 271 é o topo da primeira linha, não o do card.
- **Destino:** Backlog

#### tempo-18 · Dar orientação e botão aos estados vazios

- **Padronização** · impacto médio · /jornadas, /escalas, /faltas, /controle-acesso
- **Problema:** Sem registros aparece só uma linha cinza dentro da tabela. Em /faltas a mesma frase aparece também quando a aba filtrada não tem resultado.
- **Usuário percebe:** Quem abre a tela pela primeira vez não sabe o que fazer; ao filtrar, parece que não existe falta nenhuma.
- **Evidência:** `src/pages/JornadasPage.tsx:332`; `src/pages/EscalasPage.tsx:327`; `src/pages/FaltasPage.tsx:504`; `src/pages/ControleAcessoPage.tsx:219`. Contagem: 4 telas
- **Destino:** Etapa E121

#### tempo-19 · Mostrar tipo, método e status com nome legível

- **Padronização** · impacto médio · /jornadas, /escalas, /feriados, /controle-acesso, /faltas
- **Problema:** Os selos imprimem o valor do banco ('cracha', 'qrcode', 'nfc', 'nacional', 'personalizada'), enquanto os formulários da mesma tela mostram 'Crachá', 'QR Code', 'NFC'.
- **Usuário percebe:** Palavras sem acento e em minúsculas, diferentes das escolhidas no cadastro.
- **Evidência:** `src/pages/ControleAcessoPage.tsx:240`; `src/pages/JornadasPage.tsx:285`; `src/pages/EscalasPage.tsx:278`; `src/pages/FeriadosPage.tsx:201`; `src/pages/FaltasPage.tsx:443`. Contagem: 5 telas, 5 colunas
- **Destino:** Etapa E143

#### tempo-20 · Não quebrar horários em várias linhas

- **Correção** · impacto médio · /jornadas, /escalas
- **Problema:** A faixa de horário não tem whitespace-nowrap: 3 linhas em /jornadas a 375 (linha de 93px) e 2 linhas em /escalas a 1366 quando há um nome longo.
- **Usuário percebe:** '08:00', o traço e '17:00' aparecem empilhados.
- **Evidência:** `src/pages/JornadasPage.tsx:288`; `src/pages/EscalasPage.tsx:282`. Contagem: 2 colunas
- **Correção sugerida:** TableCell de horário: + whitespace-nowrap tabular-nums e o mesmo separador ' – ' nas duas telas; em /escalas o nome com max-w-[320px] truncate e title.
- **Ressalva da conferência:** Acrescentar .slice(0, 5) nos dois horários: ao editar, as próprias telas cortam o valor em 5 caracteres (HH:MM), sinal de que ele pode vir com segundos.
- **Destino:** Backlog

#### tempo-21 · Mostrar o período das faltas em dd/mm/aaaa numa linha só

- **Correção** · impacto alto · /faltas
- **Problema:** A data sai crua do banco (2026-12-18 → 2026-10-24) e quebra no meio: 2 linhas a 1366 e 5 a 375 (linha de 133px).
- **Usuário percebe:** Datas em formato americano e partidas ao meio.
- **Evidência:** `src/pages/FaltasPage.tsx:432` e 433. Contagem: 6 de 6 linhas
- **Destino:** Etapa E024

#### tempo-22 · Tornar as abas de /faltas alcançáveis no celular

- **Correção** · impacto alto · /faltas
- **Problema:** Título e abas dividem uma linha sem quebra dentro de um card com overflow-hidden: 88px ficam escondidos, sem rolagem.
- **Usuário percebe:** No celular não dá para tocar em 'Injustificadas' e 'Aprovadas' aparece cortada.
- **Evidência:** `src/pages/FaltasPage.tsx:256` e 259. Contagem: 1 barra; 88px cortados em 375
- **Destino:** Etapa E002

#### tempo-23 · Ajustar proporção e densidade de /faltas

- **Ajuste** · impacto médio · /faltas
- **Problema:** KPIs com respiro desigual (16px em cima, 24px embaixo) e 5 números coloridos de mesmo peso; em 375 o 5º card sobra sozinho; Motivo truncado sem dica; subtítulo com 'workflow'.
- **Usuário percebe:** Os cartões parecem descentrados e nada indica que há faltas esperando decisão.
- **Evidência:** `src/pages/FaltasPage.tsx:212` e 209, 447, 205. Contagem: 5 cards; 3 textos truncados sem dica
- **Correção sugerida:** 1) CardContent pt-4 → p-4 nos 5. 2) Card 'Total' com col-span-2 md:col-span-1. 3) Cor só em 'Pendentes' quando > 0; demais números em text-foreground. 4) Motivo: + title={f.motivo}. 5) Subtítulo: 'Registre, aprove e acompanhe as ausências'.
- **Ressalva da conferência:** O col-span-2 md:col-span-1 vai no motion.div que envolve o card 'Total', não no Card (o filho da grade é o motion.div). title={f.motivo ?? undefined}. Contagem: na imagem a 1366 só vi 1 motivo cortado nas linhas visíveis; escrever 'motivos longos truncados sem dica'.
- **Destino:** Backlog

#### tempo-24 · Nomear as colunas e os campos da grade semanal de jornada

- **Correção** · impacto médio · /jornadas
- **Problema:** No diálogo da grade os 7 campos de saída não têm rótulo, não há cabeçalho Entrada/Saída e a caixa 'Útil' é nativa de 13px. No cadastro, o exemplo diz 'E: Comercial 44h'.
- **Usuário percebe:** Duas colunas de horário iguais, sem dizer qual é entrada e qual é saída.
- **Evidência:** `src/pages/JornadasPage.tsx:91` e 99, 196. Contagem: 7 campos sem rótulo, 7 caixas de 13px, 1 erro de digitação
- **Correção sugerida:** 1) Linha de cabeçalho text-label: Dia, Entrada, Saída, Dia útil. 2) aria-label={`Saída ${label}`} no 2º Input. 3) input nativo → Checkbox do ui (16px, área >= 24px). 4) 'E: Comercial 44h' → 'Ex.: Comercial 44h'.
- **Ressalva da conferência:** Pôr também aria-label={`Entrada ${label}`} no 1º campo, que hoje é lido só como 'Seg'. A caixa passa a usar onCheckedChange e aria-label `Dia útil ${label}`.
- **Destino:** Backlog

#### tempo-25 · Tornar visível o ícone de relógio dos campos de hora no tema escuro

- **Correção** · impacto médio · /jornadas, /escalas, /banco-horas, /turnos
- **Problema:** O projeto não define color-scheme no tema escuro; o navegador desenha o ícone do campo de hora em preto sobre fundo escuro.
- **Usuário percebe:** O reloginho que abre o seletor de hora fica praticamente invisível.
- **Evidência:** `src/pages/EscalasPage.tsx:219`; `src/pages/JornadasPage.tsx:92`. Contagem: 9 arquivos usam type=time; 0 definições de color-scheme no CSS
- **Destino:** Etapa E008

#### tempo-26 · Mostrar o sinal de menos em saldos negativos abaixo de 1 hora

- **Correção** · impacto alto · /banco-horas
- **Problema:** formatarHoras usa Math.trunc: -15 minutos vira -0 e sai '0h15'. No card 'Saldos negativos' aparece '0h15' em vermelho ao lado de '-3h45' e '-1h00'.
- **Usuário percebe:** Um colaborador que deve 15 minutos aparece como se tivesse 15 minutos a favor.
- **Evidência:** `src/components/horas-extras/horasExtrasComum.ts:244` e 246. Contagem: 1 função compartilhada (tela, exportação e horas extras); 1 caso visível
- **Destino:** Etapa E146

#### tempo-27 · Ajustar proporção e densidade de /banco-horas

- **Ajuste** · impacto alto · /banco-horas
- **Problema:** As linhas esticam para 70px só para igualar a coluna lateral (a mesma linha mede 38px no celular); dois botões lima lado a lado; busca com 108px corta o próprio texto; menu de ações com 22px.
- **Usuário percebe:** Só 4 lançamentos por tela com muito vazio entre eles, e dúvida sobre qual é o botão principal.
- **Evidência:** `src/pages/BancoHorasPage.tsx:116`; `src/components/banco-horas/ExtratoBancoHoras.tsx:568` e 347, 711; `src/components/banco-horas/CabecalhoBancoHoras.tsx:112`; `src/components/banco-horas/LancamentoBancoHorasDialog.tsx:70`. Contagem: 4 de 8 linhas a 1366; 2 primários; 10 alvos &lt;24px; 48% dos textos &lt;12px
- **Destino:** Etapa E093

#### tempo-28 · Mostrar o domingo inteiro no calendário semanal a 1366

- **Correção** · impacto alto · /turnos
- **Problema:** A grade tem largura mínima de 832px e o card só 778px: a coluna de domingo fica cortada ao meio, sem barra visível.
- **Usuário percebe:** A semana parece acabar no sábado; o turno de domingo aparece cortado.
- **Evidência:** `src/components/turnos/CalendarioSemanal.tsx:370`. Contagem: 1 das 7 colunas; ~50px ocultos
- **Destino:** Etapa E023

#### tempo-29 · Trocar o esqueleto eterno e a mensagem errada de /turnos sem dados

- **Correção** · impacto médio · /turnos
- **Problema:** Com zero escalas o 'Resumo da semana' continua piscando como se carregasse; e sem colaboradores o calendário diz 'para os filtros atuais' mesmo sem filtro.
- **Usuário percebe:** A tela parece travada carregando e culpa um filtro que não existe.
- **Evidência:** `src/components/turnos/ColunaLateralTurnos.tsx:174`; `src/components/turnos/CalendarioSemanal.tsx:422`. Contagem: 2 estados
- **Correção sugerida:** 1) Separar carregando de vazio: com total 0 mostrar 'Nenhuma escala nesta semana.' em text-body text-muted-foreground. 2) Sem filtro ativo: 'Nenhum colaborador cadastrado' + botão para Colaboradores; com filtro: manter a frase + 'Limpar filtros'.
- **Ressalva da conferência:** CalendarioSemanal não recebe os filtros: incluir src/components/turnos/TurnosConteudo.tsx nos arquivos, passando filtroAtivo e onLimparFiltros. Manter o portão !entradaConcluida só para quando há dados. O card também serve ao mês: usar 'Nenhuma escala neste período.'
- **Destino:** Backlog

#### tempo-30 · Ajustar proporção e densidade de /turnos

- **Ajuste** · impacto alto · /turnos
- **Problema:** Títulos dos cards laterais com 10px, menores que os itens de 13px; horário do turno com 8px; 'Ver todos' com 15px de altura; em 1920 a grade fica com ~52px mortos de cada lado; busca sem rótulo.
- **Usuário percebe:** É preciso apertar os olhos para ler o horário do turno, e os títulos somem.
- **Evidência:** `src/components/turnos/ColunaLateralTurnos.tsx:72` e 143, 87; `src/components/turnos/CalendarioSemanal.tsx:279` e 145; `src/components/turnos/BarraFiltrosEscalas.tsx:105`. Contagem: 56% dos textos &lt;12px (27 com 8px, 74 com 9px); 2 alvos de 15px; 1 campo sem rótulo
- **Destino:** Etapa E104

#### tempo-31 · Paginar os registros de acesso

- **Padronização** · impacto alto · /controle-acesso
- **Problema:** A tela desenha todos os registros de uma vez: 86 linhas viram 4398px de rolagem a 1366 e 7686px no celular, e crescem a cada dia.
- **Usuário percebe:** Rolagem interminável para achar um acesso, com o cabeçalho sumindo.
- **Evidência:** `src/pages/ControleAcessoPage.tsx:223`. Contagem: 86 linhas; 7 visíveis
- **Correção sugerida:** Fatiar a lista em 25 por página e usar o AppPagination já existente (page, total, pageSize, label 'Mostrando 1–25 de 86').
- **Ressalva da conferência:** Citar onPageChange na mudança (prop obrigatória).
- **Destino:** Backlog

#### tempo-32 · Ajustar proporção e densidade de /controle-acesso

- **Ajuste** · impacto médio · /controle-acesso
- **Problema:** Única tela do grupo com título sem ícone e sem descrição (junto de /jornadas, que tem descrição); KPIs com respiro desigual; no celular 4 cards empilhados levam a tabela a y=701; data com segundos inúteis.
- **Usuário percebe:** No celular é preciso rolar uma tela inteira de números antes de ver qualquer registro.
- **Evidência:** `src/pages/ControleAcessoPage.tsx:61` e 62, 245. Contagem: 4 cards; tabela em y=701 em 375
- **Correção sugerida:** 1) PageLayout: + icon (Fingerprint h-5 w-5) e description 'Entradas e saídas registradas por local'. 2) grid-cols-1 → grid-cols-2. 3) CardContent pt-4 → p-4; ícones h-8 w-8 → h-6 w-6 shrink-0. 4) Data com formatDateTime (sem segundos), whitespace-nowrap tabular-nums, text-xs → text-body.
- **Ressalva da conferência:** 1) Problema: reescrever como 'única tela do grupo com PageLayout sem ícone e sem descrição'. 2) formatDateTime devolve '23/12/2026, 18:36', com vírgula: ajustar o aceite a esse texto. 3) Com descrição e ícone o cabeçalho cresce a 375: aceite 'primeira linha da tabela em y &lt;= 540 (hoje 701)'.
- **Destino:** Backlog

#### tempo-33 · Corrigir a concordância do texto do estado vazio

- **Correção** · impacto baixo · /feriados, /horas-extras
- **Problema:** A frase é montada com o nome no singular: 'Não há feriado cadastrados ainda. Comece criando o primeiro!'. Com nomes femininos piora ('Nenhum solicitação de férias encontrado').
- **Usuário percebe:** Erro de português na primeira tela de quem ainda não cadastrou nada.
- **Evidência:** `src/components/ui/empty-state.tsx:87`; `src/pages/FeriadosPage.tsx:176`. Contagem: 1 componente, 13 usos em todo o sistema
- **Destino:** Retirado da lista: duplicado de esta-15

#### tempo-34 · Dar superfície de card à lista de feriados e botão no padrão

- **Ajuste** · impacto baixo · /feriados
- **Problema:** A lista fica direto no fundo da página, sem a superfície de card das outras tabelas; no tema claro sai cinza sobre cinza. O botão principal tem degradê e sombra próprios.
- **Usuário percebe:** A tabela parece solta no fundo, diferente de Jornadas e Escalas.
- **Evidência:** `src/pages/FeriadosPage.tsx:181` e 108. Contagem: 1 tabela, 1 botão
- **Correção sugerida:** Linha 181: + bg-card e shadow-elevated → shadow-card. Linha 108: remover as classes de degradê e sombra e usar o Button padrão.
- **Destino:** Backlog

#### tempo-35 · Padronizar o rodapé dos diálogos com Cancelar e Salvar

- **Padronização** · impacto médio · /jornadas, /escalas, /faltas, /feriados, /controle-acesso, /banco-horas
- **Problema:** Seis telas terminam o diálogo com um botão de largura total colado ao último campo e sem Cancelar; Turnos usa Cancelar e Salvar à direita.
- **Usuário percebe:** Cada formulário fecha de um jeito, e falta uma saída clara além do X.
- **Evidência:** `src/pages/JornadasPage.tsx:255` e 111; `src/pages/EscalasPage.tsx:247`; `src/pages/FaltasPage.tsx:404`; `src/pages/FeriadosPage.tsx:162`; `src/pages/ControleAcessoPage.tsx:182`; `src/components/banco-horas/LancamentoBancoHorasDialog.tsx:122`. Contagem: 7 diálogos em 6 telas
- **Correção sugerida:** Trocar o botão w-full por DialogFooter com Button outline 'Cancelar' (fecha) e Button padrão com o verbo atual, ambos h-9; campos com space-y-4 e 6px entre rótulo e campo.
- **Ressalva da conferência:** Cancelar deve chamar a mesma função do X (handleOpenChange(false) em /jornadas e /escalas, onOpenChange(false) em /feriados), que já limpa o modo de edição. Só setOpen(false) deixaria o formulário no registro anterior.
- **Destino:** Backlog

#### tempo-36 · Reservar o lima cheio para a ação principal em /escalas

- **Ajuste** · impacto médio · /escalas
- **Problema:** O selo 'Ativa' usa o mesmo lima sólido do botão 'Nova Escala' e se repete em quase todas as linhas.
- **Usuário percebe:** A coluna Status chama mais atenção que o nome da escala e que o botão de criar.
- **Evidência:** `src/pages/EscalasPage.tsx:285`. Contagem: 5 selos em 6 linhas
- **Correção sugerida:** Ativa: variant default → outline com ponto verde (bg-success h-2 w-2 rounded-full) + texto; Inativa continua secondary.
- **Destino:** Backlog

### 9.12 Telas de ausências e estrutura (33)

#### ausest-1 · Impedir que as abas do Plano de Cargos fiquem sobrepostas ao conteúdo no celular

- **Correção** · impacto alto · /cargos-salarios
- **Problema:** A lista de abas recebe flex-wrap, mas o componente base fixa h-10. Em 375px as 5 abas viram 3 linhas e vazam da caixa de 40px.
- **Usuário percebe:** 'Mercado' aparece escrito em cima de 'Selecione um plano para ver os fatores.'; as duas frases ficam ilegíveis.
- **Evidência:** `src/pages/PlanoCargosSalariosPage.tsx:52`; `src/components/ui/tabs.tsx:14`. Contagem: 1 lista com 5 abas; 3 linhas em 375px
- **Destino:** Etapa E021

#### ausest-2 · Fazer a barra de ações de Férias quebrar de linha

- **Correção** · impacto alto · /ferias
- **Problema:** O grupo de botões do cabeçalho é flex sem flex-wrap, e o contêiner de ações do PageLayout também não quebra.
- **Usuário percebe:** No celular, Atualizar, Relatório e Simulador ficam 298px fora da tela e não dá para tocar. Com texto longo também estoura 52px em 1366.
- **Evidência:** `src/pages/FeriasPage.tsx:174`; `src/components/layout/PageLayout.tsx:97`. Contagem: 298px fora da tela em 375
- **Destino:** Etapa E003

#### ausest-3 · Dar rolagem lateral às abas de Férias no celular

- **Correção** · impacto alto · /ferias
- **Problema:** A lista de abas é inline-flex sem contêiner com rolagem própria.
- **Usuário percebe:** No celular as últimas abas ficam cortadas (327px a mais que a tela).
- **Evidência:** `src/pages/FeriasPage.tsx:336`. Contagem: 5 abas; 327px de excesso em 375
- **Destino:** Etapa E002

#### ausest-4 · Reorganizar a linha do card Pagamento Art. 145 no celular

- **Correção** · impacto alto · /ferias
- **Problema:** A linha do alerta é flex justify-between sem empilhar, e o grupo ícone + período + selo não quebra.
- **Usuário percebe:** No celular o botão 'Confirmar pagamento' sai cortado (42px), o selo dobra em 2 a 3 linhas e o ícone fica esmagado. Em 1366 o selo 'Violação Grave' também dobra.
- **Evidência:** `src/components/ferias/FeriasAlertasPagamentoCard.tsx:74` e 76. Contagem: todas as linhas do card; 42px de estouro (261 com texto longo)
- **Destino:** Etapa E095

#### ausest-5 · Conter o botão 'Ver Histórico' dentro do card de Insights

- **Correção** · impacto médio · /ferias
- **Problema:** O rodapé do insight coloca texto e botão lado a lado sem quebra numa coluna estreita.
- **Usuário percebe:** 'Ver Histórico' sai do cartão verde e encosta na borda do card de fora, em claro e escuro.
- **Evidência:** `src/components/ferias/FeriasInsights.tsx:150` e 157. Contagem: 2 botões (Ver Histórico, Ver Trilha)
- **Destino:** Etapa E095

#### ausest-6 · Eliminar o vazio entre KPIs e abas em Férias

- **Correção** · impacto alto · /ferias
- **Problema:** KPIs (149px) dividem a linha com o card Insights (476px). A diferença vira área morta em todas as abas, e três margens mb-8 se somam ao space-y-6.
- **Usuário percebe:** Um retângulo preto de ~790x325px no meio da tela; as abas só aparecem em y=714 e nenhuma solicitação cabe na primeira tela.
- **Evidência:** `src/pages/FeriasPage.tsx:326` e 331; `src/components/ferias/FeriasKPIs.tsx:28`. Contagem: 5 abas; ~790x325px em 1366 e ~1206x205px em 1920
- **Destino:** Etapa E020

#### ausest-7 · Ajustar proporção e densidade de /ferias

- **Ajuste** · impacto médio · /ferias
- **Problema:** Alertas em 3 colunas até no celular, rolagem dentro do card, botão gigante na aba Períodos, paginação ativa em branco sobre limão e linhas de 85 a 87px.
- **Usuário percebe:** Rótulos espremidos no celular, lista de alertas em janelinha de 5 linhas e um botão duas vezes maior que os outros.
- **Evidência:** `src/components/ferias/FeriasAlertasCriticosCard.tsx:78` e 79, 102; `src/components/ferias/GerenciamentoPeriodos.tsx:201`; `src/components/ferias/FeriasTable.tsx:65`; `src/pages/FeriasPage.tsx:473`; `src/components/ferias/FeriasDashboard.tsx:66`. Contagem: 7 pontos
- **Destino:** Etapa E095

#### ausest-8 · Trocar códigos e jargão por texto de RH em Férias

- **Correção** · impacto alto · /ferias
- **Problema:** A tela mostra o UUID do colaborador, caminho storage://, nome de rotina interna, 'cron diário' e exemplo de valor em formato americano.
- **Usuário percebe:** No alerta de pagamento atrasado aparece um código no lugar do nome da pessoa: não dá para saber de quem é o atraso.
- **Evidência:** `src/components/ferias/FeriasAlertasPagamentoCard.tsx:84` e 116, 120; `src/pages/FeriasPage.tsx:229`; `src/components/ferias/FeriasReconciliacaoHistoricoCard.tsx:46` e 56. Contagem: 6 textos
- **Destino:** Etapa E143

#### ausest-9 · Corrigir acentos perdidos na agenda de férias

- **Correção** · impacto médio · /ferias · **só pelo código**
- **Problema:** Letras acentuadas foram gravadas como interrogação no código.
- **Usuário percebe:** Na falha de carga lê-se 'N?o foi poss?vel carregar a agenda de f?rias.' e, no aviso de volume, 'J? carregamos ... solicita??es'.
- **Evidência:** `src/components/ferias/CalendarioFerias.tsx:114` e 166. Contagem: 2 frases
- **Correção sugerida:** 'Não foi possível carregar a agenda de férias.' e 'Já carregamos {n} solicitações nesta agenda.'; revisar as frases vizinhas dos dois blocos.
- **Ressalva da conferência:** O regex do aceite também pega os comentários das L29-33 (solicita??es, seguran?a): corrigir esses comentários na mesma mudança ou restringir o aceite aos textos exibidos.
- **Destino:** Backlog

#### ausest-10 · Mostrar os 12 meses da programação sem rolagem lateral

- **Correção** · impacto alto · /ferias/programacao
- **Problema:** Cada mês é uma coluna fixa de 256px com mínimo de 400px de altura, em faixa com rolagem horizontal e sem indicação de continuação.
- **Usuário percebe:** Só 3,8 dos 12 meses cabem em 1366 (5,8 em 1920). Para ver dezembro é preciso arrastar, enquanto as colunas ficam quase vazias.
- **Evidência:** `src/components/ferias/programacao/KanbanMes.tsx:43` e 95. Contagem: 12 colunas; 8,2 fora da vista em 1366
- **Correção sugerida:** L95: grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6. L43: min-h-[400px] w-64 shrink-0 para min-h-40 w-full. O arrastar entre meses continua.
- **Destino:** Backlog

#### ausest-11 · Ajustar proporção e densidade de /ferias/programacao

- **Ajuste** · impacto médio · /ferias/programacao
- **Problema:** Preenchimento duplicado, filtros com três larguras diferentes, nome truncado sem dica e cores fora dos tokens.
- **Usuário percebe:** A página começa 24px mais à direita que as outras; no celular sobram só 279px úteis; nomes cortados sem como ler.
- **Evidência:** `src/pages/FeriasProgramacaoPage.tsx:54` e 79, 91, 103; `src/components/ferias/programacao/CardProgramacao.tsx:99` e 31. Contagem: 12 nomes truncados sem title; 6 pontos
- **Correção sugerida:** L54: space-y-4 p-6 para space-y-6 (o contêiner já dá p-page). Filtros: w-32/w-48/w-64 para w-full sm:w-32 / w-full sm:w-48 / w-full sm:w-64, com aria-label em cada um. CardProgramacao:99: title com o nome completo. L31: azul cru para bg-info/10 text-info; amber para warning.
- **Ressalva da conferência:** Coordenar com o ausest-29 se a página passar a usar PageLayout, para não mexer duas vezes no mesmo recuo.
- **Destino:** Backlog

#### ausest-12 · Tornar visíveis os botões de ação que só surgem com o mouse

- **Correção** · impacto alto · /locais-trabalho, /departamentos, /ferias/programacao, /ferias
- **Problema:** Editar, Excluir, Detalhes e o menu de aprovação têm opacity-0 e só aparecem no hover da linha.
- **Usuário percebe:** Em Locais de Trabalho a coluna 'Ações' parece vazia; em Departamentos não há sinal de que dá para editar. No celular, sem mouse, os botões ficam invisíveis.
- **Evidência:** `src/pages/LocaisTrabalhoPage.tsx:227` e 237; `src/pages/DepartamentosPage.tsx:148`; `src/components/ferias/programacao/CardProgramacao.tsx:115`; `src/components/ferias/GerenciamentoPeriodos.tsx:272`. Contagem: 5 pontos em 4 telas
- **Destino:** Etapa E132

#### ausest-13 · Compactar as linhas das tabelas de cadastro para 44 a 48px

- **Padronização** · impacto alto · /times, /sindicatos, /lotacoes, /locais-trabalho, /departamentos, /centros-custo, /cargos, /cargos-salarios
- **Problema:** A célula base usa p-4 (16px em cima e embaixo) e os botões de linha têm 36px; cada linha chega a 65 a 69px.
- **Usuário percebe:** Cargos mostra 5 de 13 registros, Centros de Custo e Departamentos 7 de 8: rolar para ver listas curtas.
- **Evidência:** `src/components/ui/table.tsx:1`; `src/components/layout/EntityPageContainer.tsx:141`; `src/pages/CargosPage.tsx:201`. Contagem: 8 telas; linhas de 65 a 69px
- **Destino:** Etapa E081

#### ausest-14 · Impedir que códigos e valores partam em duas linhas nas tabelas

- **Correção** · impacto médio · /times, /sindicatos, /lotacoes, /locais-trabalho, /departamentos, /centros-custo, /cargos
- **Problema:** Código, CNPJ, CBO, data, nível e salário não têm whitespace-nowrap; o navegador quebra no hífen e no espaço do 'R$'.
- **Usuário percebe:** No celular aparece 'LOT-' / '003', 'CC-' / '010', '60.887.096/0001-' / '60'. Com valor alto, em 1366, 'R$' fica numa linha e o número em outra.
- **Evidência:** `src/pages/SindicatosPage.tsx:194`; `src/pages/LotacoesPage.tsx:186`; `src/pages/CentrosCustoPage.tsx:177`; `src/pages/CargosPage.tsx:209` e 215; `src/pages/TimesPage.tsx:179`. Contagem: 7 telas em 375; 2 em 1366 com conteúdo extremo
- **Correção sugerida:** Acrescentar whitespace-nowrap nas células e títulos de código, CNPJ, CBO, CEP, data-base, nível, salário e 'Grupo no Zapp'; tabular-nums em salário e CNPJ. Nome com min-w-[160px] para não virar coluna de uma palavra.
- **Ressalva da conferência:** O CEP de Locais só pode ser afirmado pelo código: a demonstração mostra '—'. O selo 'SUB-DEPTO' também está no ausest-24: aplicar uma vez só.
- **Destino:** Backlog

#### ausest-15 · Separar os botões do rodapé das janelas no celular

- **Correção** · impacto médio · /departamentos, /cargos
- **Problema:** O rodapé padrão das janelas empilha os botões no celular sem nenhum espaço entre eles; só há space-x-2 a partir de sm.
- **Usuário percebe:** 'Salvar' e 'Cancelar' ficam grudados, 0px entre eles: fácil tocar no errado.
- **Evidência:** `src/components/ui/dialog.tsx:48`. Contagem: todas as janelas que usam DialogFooter; vistas 2 neste grupo
- **Destino:** Etapa E041

#### ausest-16 · Padronizar o rodapé das janelas de cadastro com Cancelar e Salvar

- **Padronização** · impacto médio · /times, /sindicatos, /lotacoes, /centros-custo, /cargos-salarios
- **Problema:** Cinco janelas usam um único botão de largura total dentro do formulário, sem Cancelar; Departamentos e Cargos usam rodapé com os dois.
- **Usuário percebe:** Cada cadastro fecha de um jeito; em metade deles a única saída é o X pequeno no canto.
- **Evidência:** `src/pages/TimesPage.tsx:163`; `src/pages/SindicatosPage.tsx:170`; `src/pages/LotacoesPage.tsx:157`; `src/pages/CentrosCustoPage.tsx:153`; `src/components/pcs/PcsPlanoHeader.tsx:150`. Contagem: 5 janelas sem Cancelar contra 2 com
- **Correção sugerida:** Trocar o botão w-full por &lt;DialogFooter> com Button variant="outline" 'Cancelar' (fecha) e Button 'Salvar'. Espaço entre campos: space-y-3 para space-y-4; rótulo e campo em space-y-2.
- **Ressalva da conferência:** São 6 janelas, não 5: incluir a de PcsBenchmarkTab ('Salvar referência'). Manter os rótulos atuais dos botões. Lotações já usa space-y-4.
- **Destino:** Backlog

#### ausest-17 · Devolver o foco à linha editada ao fechar a janela

- **Correção** · impacto baixo · /times, /ferias, /departamentos, /cargos · **só pelo código**
- **Problema:** A mesma janela serve para criar e editar e tem como gatilho só o botão 'Novo'. Ao fechar a edição, o foco vai para 'Novo Time'; em Férias, Departamentos e Cargos, onde a janela abre sem gatilho, o foco se perde.
- **Usuário percebe:** Quem usa teclado volta ao topo da página depois de cada edição.
- **Evidência:** `src/pages/TimesPage.tsx:122`; `src/pages/CargosPage.tsx:257`. Contagem: 4 telas medidas
- **Destino:** Etapa E128

#### ausest-18 · Avisar quando a lista falhar ao carregar, em vez de dizer que está vazia

- **Correção** · impacto alto · /times, /sindicatos, /lotacoes, /centros-custo, /afastamentos, /ferias/programacao, /cargos-salarios · **só pelo código**
- **Problema:** As telas leem só data e isLoading da consulta. Em falha, a lista assume vazio e mostra 'Nenhum ... cadastrado'. Locais, Departamentos e Cargos já usam o aviso de erro com 'tentar de novo'.
- **Usuário percebe:** Com a conexão fora, parece que os cadastros sumiram.
- **Evidência:** `src/pages/TimesPage.tsx:33`; `src/pages/SindicatosPage.tsx:28`; `src/pages/LotacoesPage.tsx:29`; `src/pages/CentrosCustoPage.tsx:31`; `src/pages/AfastamentosPage.tsx:53`; `src/pages/FeriasProgramacaoPage.tsx:41`; `src/pages/PlanoCargosSalariosPage.tsx:21`. Contagem: 7 telas
- **Destino:** Etapa E108

#### ausest-19 · Dar orientação e botão aos estados vazios

- **Padronização** · impacto médio · /times, /sindicatos, /lotacoes, /centros-custo, /locais-trabalho, /afastamentos, /ferias, /ferias/programacao
- **Problema:** Quatro telas mostram só uma linha cinza; três mandam 'Comece criando o primeiro!' sem oferecer botão; a programação exibe 12 meses com '0 colaboradores'.
- **Usuário percebe:** Primeiro acesso sem saber o próximo passo.
- **Evidência:** `src/pages/TimesPage.tsx:234`; `src/pages/SindicatosPage.tsx:235`; `src/pages/LotacoesPage.tsx:223`; `src/pages/CentrosCustoPage.tsx:216`; `src/pages/AfastamentosPage.tsx:310`; `src/pages/FeriasPage.tsx:406`; `src/components/ferias/FeriasColetivasTab.tsx:124`; `src/components/ferias/GerenciamentoPeriodos.tsx:245`. Contagem: 8 telas
- **Destino:** Etapa E121

#### ausest-20 · Corrigir a frase e o ícone do estado vazio padrão

- **Correção** · impacto médio · /departamentos, /cargos, /locais-trabalho, /afastamentos, /ferias
- **Problema:** A frase junta nome no singular com 'cadastrados' no plural. Na variante com botão, o ícone usa a cor escura de texto sobre fundo escuro translúcido.
- **Usuário percebe:** 'Não há departamento cadastrados ainda.' e um ícone quase invisível no tema escuro.
- **Evidência:** `src/components/ui/empty-state.tsx:87` e 39. Contagem: 5 telas do grupo; componente usado no sistema todo
- **Destino:** Retirado da lista: duplicado de esta-15

#### ausest-21 · Orientar a criar o primeiro plano quando não existe nenhum

- **Correção** · impacto médio · /cargos-salarios
- **Problema:** Sem planos, quatro abas dizem 'Selecione um plano', mas a lista está vazia. A frase fica solta à esquerda, sem cartão, com 364px vazios abaixo.
- **Usuário percebe:** A tela manda escolher algo que não existe; parece quebrada.
- **Evidência:** `src/components/pcs/PcsFatoresTab.tsx:14`; `src/components/pcs/PcsAvaliacaoTab.tsx:47`; `src/components/pcs/PcsGradesTab.tsx:29`; `src/components/pcs/PcsEquidadeTab.tsx:83`. Contagem: 4 de 5 abas
- **Correção sugerida:** A página já escolhe sozinha o plano mais recente, então planoId nulo significa que não há plano. Trocar as 4 frases por &lt;EmptyState title="Nenhum plano de cargos ainda" description="Crie o primeiro plano para definir fatores, avaliar cargos e gerar a matriz salarial." />, com ação que abre a janela 'Novo plano'.
- **Ressalva da conferência:** O botão exige subir o estado de abertura da janela, hoje dentro de PcsPlanoHeader, para PlanoCargosSalariosPage: esforço P -> M e incluir os dois arquivos.
- **Destino:** Backlog

#### ausest-22 · Ajustar proporção e densidade de /cargos-salarios

- **Ajuste** · impacto médio · /cargos-salarios
- **Problema:** Aba Mercado tem segundo botão limão e um cartão inteiro para uma frase; tabela sem fundo de cartão; termos em inglês no formulário.
- **Usuário percebe:** Dois botões principais competindo; tabela que se confunde com o fundo; 'Overlap' e 'Steps' sem tradução.
- **Evidência:** `src/components/pcs/PcsBenchmarkTab.tsx:79` e 85, 122, 146; `src/components/pcs/PcsPlanoHeader.tsx:132` e 142. Contagem: 6 pontos
- **Correção sugerida:** 'Nova referência': variant="outline" (o primário é 'Novo plano'); cartão da frase vira linha simples flex flex-wrap items-center justify-between gap-4. Tabela: acrescentar bg-card e border-border. P25 a P90: tabular-nums whitespace-nowrap. 'Overlap (%)' para 'Sobreposição (%)', 'Steps' para 'Degraus por faixa', inclusive nos selos do cabeçalho.
- **Ressalva da conferência:** Traduzir também os selos do cabeçalho: 'Overlap {…}%' (L95) e '{…} steps' (L98). O aceite nunca chega a 0 por causa da variável setOverlap; usar: rg "Overlap \(|Overlap \{|>Steps&lt;|\} steps" src/components/pcs/PcsPlanoHeader.tsx = 0.
- **Destino:** Backlog

#### ausest-23 · Ajustar proporção e densidade de /cargos

- **Ajuste** · impacto alto · /cargos
- **Problema:** Um KPI único ocupa 1 de 4 colunas e gasta 105px de altura; o salário é a coisa mais chamativa; 'Lvl' em inglês; descrição de 10px cortada sem dica; um contêiner de ações vazio cria espaço extra no celular.
- **Usuário percebe:** ~793x82px vazios ao lado do '13', lista começando em y389 e só 5 de 13 cargos na tela.
- **Evidência:** `src/pages/CargosPage.tsx:179` e 177, 205, 212, 215. Contagem: 14 textos truncados sem title; 5 pontos
- **Destino:** Etapa E105

#### ausest-24 · Ajustar proporção e densidade de /departamentos

- **Ajuste** · impacto médio · /departamentos
- **Problema:** Código interno de 9px com 50% de opacidade em toda linha e 'SUB-DEPTO' azul em caixa alta repetido, sem dizer de qual departamento.
- **Usuário percebe:** Linhas mais altas por causa de um texto ilegível e uma coluna azul que chama mais que o nome.
- **Evidência:** `src/pages/DepartamentosPage.tsx:108` e 123, 97. Contagem: 8 linhas; 22% dos textos da tela abaixo de 12px
- **Correção sugerida:** Remover a linha 'ID:' (L107 a 111). 'SUB-DEPTO' e 'UNIDADE RAIZ' para 'Subdepartamento' e 'Principal', text-caption text-muted-foreground. 'C. Custo' para 'Centro de custo'. Chip do centro: text-[11px] font-bold para text-caption font-medium whitespace-nowrap.
- **Destino:** Backlog

#### ausest-25 · Ajustar proporção e densidade de /centros-custo

- **Ajuste** · impacto médio · /centros-custo
- **Problema:** Descrição limitada a 200px e cortada sem title, com espaço livre à direita; coluna de ações alinhada à esquerda.
- **Usuário percebe:** 8 descrições terminam em '...' em 1366 e não há como ler o resto sem abrir a edição.
- **Evidência:** `src/pages/CentrosCustoPage.tsx:178` e 170, 140. Contagem: 9 textos truncados sem title
- **Correção sugerida:** L178: max-w-[200px] para max-w-[420px], com title={c.descricao ?? undefined}. L170: className="w-24 text-right" e L185: flex justify-end gap-1. L140: 'E: CC-001' para 'Ex.: CC-001'.
- **Destino:** Backlog

#### ausest-26 · Ajustar proporção e formato de /sindicatos

- **Ajuste** · impacto médio · /sindicatos
- **Problema:** Data-base exibida como foi gravada (2026-05-01), enquanto o exemplo do campo pede o mês ('E: Janeiro'); ações alinhadas à esquerda.
- **Usuário percebe:** Data em formato de sistema e dúvida sobre o que digitar.
- **Evidência:** `src/pages/SindicatosPage.tsx:196` e 165, 187. Contagem: 2 de 2 linhas
- **Correção sugerida:** Na tabela, quando o valor for aaaa-mm-dd, mostrar dd/mm/aaaa (sem passar por fuso); texto livre fica como está. Placeholder 'Ex.: maio' ou 'Ex.: 01/05/2026', conforme o tipo real da coluna. Ações: título text-right e botões justify-end. 'Email' para 'E-mail'.
- **Ressalva da conferência:** Retirar a formatação de data e seu aceite. Escopo que fica: placeholder -> 'Ex.: maio', Ações alinhadas à direita e 'Email' -> 'E-mail'. Aceite: rg "E: Janeiro|>Email&lt;" src/pages/SindicatosPage.tsx = 0 e ícones encostados à direita em 1366. Impacto M -> B.
- **Destino:** Backlog

#### ausest-27 · Usar a mesma aparência de 'Ativo' em todos os cadastros

- **Padronização** · impacto médio · /lotacoes, /centros-custo, /locais-trabalho, /departamentos, /cargos
- **Problema:** Lotações e Centros de Custo usam selo limão cheio (cor da ação principal); os outros três usam verde suave de 10px.
- **Usuário percebe:** A coluna de selos limão compete com o botão 'Novo' e a mesma informação muda de cor entre telas.
- **Evidência:** `src/pages/LotacoesPage.tsx:189`; `src/pages/CentrosCustoPage.tsx:180`; `src/pages/LocaisTrabalhoPage.tsx:214`; `src/pages/DepartamentosPage.tsx:135`; `src/pages/CargosPage.tsx:222`. Contagem: 5 telas, 2 aparências
- **Destino:** Etapa E142

#### ausest-28 · Padronizar lugar e altura do botão principal e da busca

- **Padronização** · impacto médio · /times, /sindicatos, /lotacoes, /locais-trabalho, /departamentos, /centros-custo, /cargos
- **Problema:** O botão 'Novo' aparece em 4 lugares (dentro do cartão com 32px, linha própria com 36px, cabeçalho com 36px, barra de busca com 44px). A barra padrão usa 44px, fora do padrão de 36px, e a busca não tem rótulo para leitor de tela.
- **Usuário percebe:** Em cada cadastro o botão muda de lugar e tamanho. Lotações perde 60px só com ele; em Locais, no celular, o atualizar ocupa uma linha inteira sozinho.
- **Evidência:** `src/pages/TimesPage.tsx:123`; `src/pages/LotacoesPage.tsx:117`; `src/pages/LocaisTrabalhoPage.tsx:111`; `src/components/ui/data-table-toolbar.tsx:54` e 176; `src/pages/DepartamentosPage.tsx:87`. Contagem: 7 telas, 4 posições, 3 alturas (32, 36, 44)
- **Correção sugerida:** Levar o botão principal para actions do PageLayout em todas (h-9 text-control). data-table-toolbar: h-11 para h-9 em busca, filtros, atualizar e novo; w-11 para w-9; remover mb-6 (já há space-y-6); aria-label={searchPlaceholder} na busca; no celular, busca e atualizar na mesma linha. Departamentos: 'Ver Organograma' h-11 font-bold para h-9.
- **Ressalva da conferência:** Fazer em EntityPageContainer: desenhar onAdd nas actions do cabeçalho, sem deixar de alimentar o EmptyList. Em Departamentos, o botão principal fica ao lado de 'Ver Organograma'. DataTableToolbar é citado em 13 arquivos: conferir também telas fora do grupo.
- **Destino:** Backlog

#### ausest-29 · Unificar título, descrição e ícone do cabeçalho das páginas

- **Padronização** · impacto médio · /ferias, /ferias/programacao, /afastamentos, /times, /sindicatos, /lotacoes, /locais-trabalho, /departamentos, /centros-custo, /cargos, /cargos-salarios
- **Problema:** A descrição não tem tamanho definido (16px) e o título usa peso médio, fora do token. Quatro telas não têm ícone; as outras usam ícones com degradês diferentes, inclusive dois tons de alerta.
- **Usuário percebe:** Descrição quase do tamanho de um subtítulo e quadradinhos azul-limão, laranja-azul e vermelho-laranja sem significado.
- **Evidência:** `src/components/layout/PageLayout.tsx:93` e 94; `src/pages/DepartamentosPage.tsx:66`; `src/pages/CargosPage.tsx:160`; `src/pages/AfastamentosPage.tsx:136`. Contagem: 11 telas; 4 sem ícone; 4 combinações de cor
- **Correção sugerida:** PageLayout: h1 text-2xl font-medium para text-h1; descrição com text-body. Remover gradient de Departamentos, Cargos e Afastamentos (fica o padrão). Passar icon em Times, Sindicatos e Centros de Custo. Programação de Férias passar a usar PageLayout.
- **Ressalva da conferência:** gradient é obrigatório em EntityPageContainer: torná-lo opcional (incluir src/components/layout/EntityPageContainer.tsx) antes de remover das páginas, senão o typecheck falha. Em Afastamentos, trocar também o ícone text-white por text-primary-foreground.
- **Destino:** Backlog

#### ausest-30 · Trocar o botão vermelho 'Novo Afastamento' pela cor de ação padrão

- **Correção** · impacto alto · /afastamentos
- **Problema:** O botão principal tem degradê vermelho-laranja com texto preto, enquanto o botão que conclui o mesmo cadastro é limão.
- **Usuário percebe:** Parece botão de excluir ou alerta; é a única tela do grupo com ação principal nessa cor.
- **Evidência:** `src/pages/AfastamentosPage.tsx:140`. Contagem: 1 botão
- **Destino:** Etapa E077

#### ausest-31 · Ajustar proporção e densidade de /afastamentos

- **Ajuste** · impacto médio · /afastamentos
- **Problema:** KPIs altos e centralizados com 5 cores, perícias com altura fixa de 400px, campo CID com borda laranja fixa, gráfico com cores cruas e formulário com rodapé que deixa vazar texto.
- **Usuário percebe:** A lista só começa em y530; um cartão de 482px para uma linha; o campo CID parece estar com erro; no celular o 5º KPI fica sozinho.
- **Evidência:** `src/components/afastamentos/AfastamentoStats.tsx:45` e 36, 35; `src/pages/AfastamentosPage.tsx:384` e 176, 431, 436; `src/components/afastamentos/AfastamentoForm.tsx:324` e 439. Contagem: 9 pontos; 377px vazios no cartão de perícias
- **Destino:** Etapa E096

#### ausest-32 · Remover o destaque laranja permanente do CID e usar cores de status do sistema

- **Correção** · impacto médio · /afastamentos · **só pelo código**
- **Problema:** O destaque do CID compara com o endereço da página (window.location.search); sem parâmetros isso é texto vazio, sempre contido, então todo CID fica laranja e ampliado 110%. Os status usam fundos claros crus (bg-blue-100 etc.) que não acompanham o tema escuro.
- **Usuário percebe:** Todos os CIDs parecem alerta e os selos de status viram manchas claras no tema escuro.
- **Evidência:** `src/components/afastamentos/AfastamentoTable.tsx:99` e 32, 126. Contagem: todas as linhas com CID; 5 status com cor crua
- **Destino:** Etapa E096

#### ausest-33 · Trocar os textos de exportação e filtro de Afastamentos por linguagem direta

- **Ajuste** · impacto baixo · /afastamentos
- **Problema:** Mensagens com autoelogio e botão 'Filtrar Tipo' que também filtra status, sem mostrar quando há status aplicado.
- **Usuário percebe:** 'Exportação PDF concluída com excelência' e 'PDF (Auditoria Detalhada 10/10)' não dizem o que é o arquivo; filtro de status ativo fica invisível.
- **Evidência:** `src/pages/AfastamentosPage.tsx:289` e 295, 186. Contagem: 3 textos
- **Correção sugerida:** 'PDF gerado.'; 'PDF detalhado'; botão 'Filtros' com a contagem quando houver tipo ou status aplicado ('Filtros (2)').
- **Ressalva da conferência:** Opcional: na mesma mudança, 'Erro ao gerar PDF avançado' (L291) -> 'Erro ao gerar PDF'.
- **Destino:** Backlog

### 9.13 Telas de folha (37)

#### folha-1 · Empilhar cada etapa do processamento da folha para acabar com a sobreposição

- **Correção** · impacto alto · /folha/calcular
- **Problema:** As 5 etapas ficam lado a lado num cartão de cerca de 700px (cerca de 117px cada), mas cada uma põe ícone de 48px, textos, selo e seta na mesma linha. Nome, descrição e selo se sobrepõem; 'Conferência' e 'Fechamento' saem cortados.
- **Usuário percebe:** Não dá para ler em que etapa a folha está.
- **Evidência:** `src/components/folha/FolhaPipeline.tsx:86` e 34, 58. Contagem: 5 de 5 etapas sobrepostas em 1366 e em 1920
- **Destino:** Etapa E011

#### folha-2 · Impedir que a trilha de auditoria da folha corte data e mensagem

- **Correção** · impacto médio · /folha/calcular
- **Problema:** O bloco de texto não tem min-w-0 e a mensagem tem largura máxima fixa de 300px dentro de um cartão de 338px. A linha estoura e a hora some na borda ('25/12 11').
- **Usuário percebe:** Não vê a hora do evento nem o fim da mensagem, e não há como ler o resto.
- **Evidência:** `src/components/folha/FolhaAuditTimeline.tsx:78` e 64. Contagem: todas as linhas visíveis da trilha em 1366
- **Destino:** Etapa E088

#### folha-3 · Mostrar a quantidade de colaboradores como número, não como dinheiro

- **Correção** · impacto alto · /folha/calcular
- **Problema:** O cartão de KPI formata qualquer valor como moeda, inclusive o de Colaboradores, que aparece 'R$ 0,00'.
- **Usuário percebe:** Lê 'Colaboradores R$ 0,00' no primeiro cartão da tela.
- **Evidência:** `src/components/folha/FolhaKPIs.tsx:49` e 90. Contagem: 1 de 7 cartões
- **Destino:** Etapa E012

#### folha-4 · Redistribuir os 7 KPIs da folha para o valor caber inteiro

- **Correção** · impacto alto · /folha/calcular
- **Problema:** Sete colunas em 1366 dão cerca de 141px por cartão, com overflow-hidden. Um total de 9 dígitos é cortado nos 7. Em 375 sobra 1 cartão órfão; em md fica 4+3. 'Encargos (INSS+FGTS)' quebra linha e deixa o cartão mais alto (132 contra 116px). O carregamento desenha 6 cartões e a tela tem 7.
- **Usuário percebe:** O total da folha perde os últimos dígitos sem aviso.
- **Evidência:** `src/components/folha/FolhaKPIs.tsx:88` e 30, 77. Contagem: 7 de 7 cartões cortados com R$ 123.456.789 em 1366
- **Destino:** Etapa E012

#### folha-5 · Ajustar proporção e densidade de /folha/calcular

- **Ajuste** · impacto médio · /folha/calcular
- **Problema:** O topo tem 13 ações em 3 fileiras (cerca de 115px) e espreme o título em 2 linhas; há três botões cheios de cores diferentes. Os dois cartões da coluna esquerda estão colados (0px) e abaixo deles sobram cerca de 480px.
- **Usuário percebe:** Precisa procurar a ação certa entre 13 botões de peso parecido e vê um buraco grande à esquerda.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:245` e 335, 324; `src/components/folha/FolhaESocialSync.tsx:178`. Contagem: 13 ações, 3 fileiras, 3 botões cheios, 0px entre cartões, cerca de 480px mortos
- **Destino:** Etapa E088

#### folha-6 · Trazer os gráficos da folha para o tema e nomear as séries em português

- **Correção** · impacto médio · /folha/calcular
- **Problema:** A grade usa cinza-claro fixo e vira linha branca pontilhada forte no escuro. As séries não têm nome e a legenda mostra o nome interno do campo.
- **Usuário percebe:** As linhas de fundo chamam mais atenção que os dados, e a legenda diz 'proventosMedios'.
- **Evidência:** `src/components/folha/FolhaDashboard.tsx:80` e 125, 156, 147, 155. Contagem: 3 cores fixas e 2 séries sem nome
- **Correção sugerida:** '#e2e8f0' → 'hsl(var(--border))'; '#f59e0b' → 'hsl(var(--warning))'; name="Colaboradores" e name="Proventos médios"; eixos de 10px → 12px.
- **Destino:** Backlog

#### folha-7 · Trocar termos em inglês e de sistema por português do DP

- **Padronização** · impacto médio · /folha/calcular, /folha/compliance, /provisoes, /obrigacoes-fiscais, /contabilidade
- **Problema:** Telas do DP exibem inglês e jargão técnico: 'Headcount', 'Audit Smart Validation', 'Score', 'Pipeline', 'Idempotência', 'Edge Function', 'What-If', 'Capa contábil integrada ao DP'.
- **Usuário percebe:** Lê palavras que não são do trabalho dele e não sabe o que o quadro mede.
- **Evidência:** `src/components/folha/FolhaDashboard.tsx:118`; `src/components/folha/FolhaValidationAlerts.tsx:106` e 114; `src/components/folha/FolhaPipeline.tsx:79`; `src/components/folha/MetricasFolhaDashboard.tsx:51` e 106; `src/pages/ProvisoesPage.tsx:434`; `src/pages/ObrigacoesFiscaisPage.tsx:536` e 712; `src/pages/ContabilidadePage.tsx:317`. Contagem: 10 textos em 5 telas
- **Correção sugerida:** Headcount vs Proventos Médios → Colaboradores e proventos médios; Audit Smart Validation → Conferência automática; Score → Nota; Pipeline de Processamento → Etapas da folha; Idempotência (24h) → Repetições evitadas (24h); Idempotência por endpoint → Repetições evitadas por operação; Histórico de Execuções (Edge Function) → Histórico de cálculos; 'emitida pela edge fgts-digital, com protocolo e hash SHA-256 para auditoria' → 'com protocolo e registro para auditoria'; Análise de impacto "What-If" → Simule o impacto de mudanças nos tributos; Capa contábil… → Contas usadas nos lançamentos da folha.
- **Ressalva da conferência:** mudanca: o número é o total de operações registradas em 24h (sucessos, conflitos e falhas somados), não repetições evitadas. Usar 'Operações da folha (24h)' e 'Operações por tipo'. Incluir src/components/folha/SimuladorWhatIf.tsx:119 e :126 ('Simulador What-if' → 'Simulador de cenários'), visível no topo de /folha/calcular. aceite: trocar 'pela edge' por 'emitida pela edge', senão o comentário em ObrigacoesFiscaisPage.tsx:272 impede o zero.
- **Destino:** Backlog

#### folha-8 · Exibir dinheiro sempre com centavos corretos

- **Correção** · impacto alto · /folha, /folha/calcular, /holerites, /provisoes
- **Problema:** Em /folha a moeda usa mínimo de 0 casas, então a tabela mostra 'R$ 23.387,6' ao lado de 'R$ 23.329,42'. Nos KPIs animados falta decimals={2} e o contador arredonda: /provisoes mostra R$ 59.772,00, e a soma da tabela é R$ 59.772,23.
- **Usuário percebe:** O total do cartão não bate com a tabela, e há valor com uma casa só.
- **Evidência:** `src/pages/FolhaPage.tsx:42` e 164; `src/pages/ProvisoesPage.tsx:270`; `src/pages/HoleritesPage.tsx:187`; `src/components/folha/FolhaKPIs.tsx:49`; `src/components/dashboard/AnimatedNumber.tsx:12`. Contagem: 4 KPIs animados sem decimals={2} e 1 formatador com 0 casas
- **Destino:** Etapa E139

#### folha-9 · Mostrar competência como MM/AAAA nas telas da folha

- **Padronização** · impacto médio · /folha, /folha/compliance, /provisoes, /obrigacoes-fiscais, /financeiro-bancario, /contabilidade
- **Problema:** A competência sai como está no banco ('2026-12', e '2026-12-01' no histórico de provisões), enquanto os seletores mostram 12/2026. Já existe formatCompetencia em src/utils/format.ts, sem uso nessas telas.
- **Usuário percebe:** Vê o mesmo mês escrito de três formas e precisa converter de cabeça.
- **Evidência:** `src/pages/FolhaPage.tsx:212` e 287, 180; `src/pages/FolhaCompliancePage.tsx:238`; `src/pages/ProvisoesPage.tsx:466`; `src/components/obrigacoes/GuiasTable.tsx:66`; `src/components/obrigacoes/FgtsDigitalTable.tsx:87`; `src/components/obrigacoes/DeclaracoesTable.tsx:47`; `src/pages/FinanceiroBancarioPage.tsx:283`; `src/pages/ContabilidadePage.tsx:159`. Contagem: 12 exibições cruas em 8 arquivos (as acima mais FolhaPage:246, DeclaracoesTable:103 e FGTSDigitalDashboard:190) e 1 dica de busca
- **Destino:** Etapa E140

#### folha-10 · Deixar as ações da linha da folha sempre visíveis

- **Correção** · impacto alto · /folha
- **Problema:** Os botões Auditoria e Visualizar só aparecem com o mouse sobre a linha. Sem mouse, a última coluna fica em branco; com teclado, o foco cai num botão invisível.
- **Usuário percebe:** Acha que a folha não abre: a coluna de ações está vazia.
- **Evidência:** `src/pages/FolhaPage.tsx:229`. Contagem: 2 ações em 4 de 4 linhas
- **Destino:** Etapa E087

#### folha-11 · Ajustar proporção e densidade de /folha

- **Ajuste** · impacto médio · /folha
- **Problema:** Linha de 69px e busca de 44px entre botões de 36px. No celular, 'Exportar' some e os rótulos dos cartões ficam com 10px, com valores centralizados em 3 colunas.
- **Usuário percebe:** Cabem poucas folhas na tela; no celular o texto é miúdo e não há como exportar.
- **Evidência:** `src/pages/FolhaPage.tsx:93` e 290, 292, 169. Contagem: linha 69px (meta 44–48), 4 rótulos abaixo de 12px, 1 ação perdida no celular
- **Destino:** Etapa E087

#### folha-12 · Corrigir a concordância do vazio da folha

- **Correção** · impacto baixo · /folha
- **Problema:** O vazio monta a frase no masculino com qualquer nome: 'Nenhum folha encontrado / Não há folha cadastrados ainda'.
- **Usuário percebe:** Lê uma frase errada logo no primeiro acesso.
- **Evidência:** `src/pages/FolhaPage.tsx:188`; `src/components/ui/empty-state.tsx:87`. Contagem: 1 tela deste grupo; o componente é compartilhado
- **Destino:** Retirado da lista: duplicado de esta-15

#### folha-13 · Dar título e trilha de navegação à tela de compliance da folha

- **Correção** · impacto alto · /folha/compliance
- **Problema:** PageLayout é usado sem título, e só um parágrafo com margem negativa fica a cerca de 12px do cabeçalho. A trilha de navegação mostra 'Folha de Pagamento > Detalhes', porque a rota não tem rótulo.
- **Usuário percebe:** Abre a tela e não sabe onde está.
- **Evidência:** `src/pages/FolhaCompliancePage.tsx:151` e 153; `src/components/layout/Breadcrumbs.tsx:91`. Contagem: única das 10 telas do grupo sem título
- **Destino:** Etapa E059

#### folha-14 · Ajustar proporção e densidade de /folha/compliance

- **Ajuste** · impacto médio · /folha/compliance
- **Problema:** O filtro 'Todas competências' não cabe em 160px. Campos têm 36px e botões 32px na mesma linha. O CSV é o botão mais forte da tela. Cada evento ocupa de 131 a 171px.
- **Usuário percebe:** Vê só 3 eventos por vez e um filtro escrito 'Todas…'.
- **Evidência:** `src/pages/FolhaCompliancePage.tsx:178` e 204, 231. Contagem: cerca de 3,3 eventos visíveis; 4px de diferença entre campo e botão
- **Correção sugerida:** w-40 → w-48 com aria-label nos dois filtros; botões h-8 → h-9; CSV em outline; cartão p-4 → px-4 py-3 com data, usuário e código na mesma linha dos totais (cerca de 80px por evento); em 375, filtros em 2 colunas.
- **Ressalva da conferência:** aceite: '6 ou mais eventos visíveis' não cabe. A lista já começa em y=280 e desce cerca de 70px com o título de folha-13; com 88px por evento cabem 4 a 5. Trocar por 'evento sem motivo com até 90px de altura e 4 ou mais visíveis em 1366x768'.
- **Destino:** Backlog

#### folha-15 · Trocar cores fixas por cores do tema na folha e na contabilidade

- **Padronização** · impacto alto · /holerites, /folha/compliance, /folha/calcular, /provisoes, /contabilidade · **só pelo código**
- **Problema:** Há cores fixas do Tailwind em vez das do tema. O pior caso é o nome do colaborador em Holerites, em cinza quase preto: sobre o cartão escuro fica com contraste próximo de 1,2:1. O ícone azul de Holerites também destoa das demais telas.
- **Usuário percebe:** No tema escuro, o nome do colaborador na lista de holerites praticamente some.
- **Evidência:** `src/pages/HoleritesPage.tsx:250` e 256, 259, 130; `src/pages/FolhaCompliancePage.tsx:53` e 54; `src/components/folha/FolhaKPIs.tsx:141`; `src/pages/ProvisoesPage.tsx:247` e 252; `src/pages/ContabilidadePage.tsx:189`. Contagem: 31 linhas em 10 arquivos
- **Correção sugerida:** slate-800 → text-foreground; emerald → success; rose → destructive; amber → warning; blue → info; gradiente da página de Holerites → from-primary to-primary-glow; roxo/índigo → from-info to-info/70; slate-950/400 → bg-muted text-muted-foreground.
- **Ressalva da conferência:** contagem: 28 linhas em 10 arquivos, não 31. aceite: incluir teal e red no rg, para pegar os finais de gradiente de HoleritesPage L172 e L173.
- **Destino:** Backlog

#### folha-16 · Não mostrar R$ 0,00 quando os holerites falham ao carregar

- **Correção** · impacto alto · /holerites
- **Problema:** Com a consulta em erro, a tela avisa no quadro de baixo, mas os 3 KPIs continuam em R$ 0,00 e 'Distribuir em massa' segue ativo.
- **Usuário percebe:** Lê que a folha do mês é zero e pode tentar distribuir holerites que não carregaram.
- **Evidência:** `src/pages/HoleritesPage.tsx:187` e 131. Contagem: 3 zeros falsos e 1 ação ativa
- **Destino:** Etapa E112

#### folha-17 · Ajustar proporção e densidade de /holerites

- **Ajuste** · impacto médio · /holerites
- **Problema:** Dois filtros ocupam uma coluna inteira de 1/4 da tela: 257px de cartão e o resto vazio. Os campos têm 44px e os rótulos 10px.
- **Usuário percebe:** A tabela fica estreita ao lado de um vão sem uso.
- **Evidência:** `src/pages/HoleritesPage.tsx:133` e 150, 143, 184. Contagem: cerca de 248px mortos em 1366 e 440px em 1920; 2 campos de 44px
- **Destino:** Etapa E089

#### folha-18 · Ajustar proporção e densidade de /rubricas

- **Ajuste** · impacto médio · /rubricas
- **Problema:** Linha de 61px por causa do espaço interno da célula. Editar e Excluir são botões de 28px com ícone de 12px. O 'X' de não incide quase não aparece. Os KPIs somam margem extra ao espaço da página.
- **Usuário percebe:** Vê 7 rubricas por vez e mira em ícones miúdos.
- **Evidência:** `src/pages/RubricasPage.tsx:502` e 514, 469, 384, 487. Contagem: 7 de 15 linhas visíveis; 30 botões de 28px
- **Correção sugerida:** Células com py-2 (linha de cerca de 48px); botões h-7 w-7 → h-8 w-8 com ícone h-4 w-4; /30 → text-muted-foreground; tirar mb-6; text-[9px] e [10px] → text-badge; 'Ações' alinhado à direita.
- **Ressalva da conferência:** problema: tirar 'Os KPIs somam margem extra' (o mb-6 substitui a margem do space-y-6, não soma). mudanca: tirar 'tirar mb-6'; usar text-caption no lugar de text-badge, que hoje vale 10px.
- **Destino:** Backlog

#### folha-19 · Ajustar proporção e densidade de /provisoes

- **Ajuste** · impacto alto · /provisoes
- **Problema:** A tabela só começa em y=509: abas, KPIs de 107px e uma barra de referência de 70px vêm antes. Na mesma linha há dinheiro em 3 tamanhos (10, 12 e 16px). No celular, 4 KPIs empilhados somam cerca de 500px.
- **Usuário percebe:** Vê 3 de 22 provisões e quase não lê INSS e FGTS.
- **Evidência:** `src/pages/ProvisoesPage.tsx:280` e 413, 416, 402, 233, 289. Contagem: 3 de 22 linhas visíveis; linha de 67px; campo de 34px ao lado de botões de 36px
- **Destino:** Etapa E099

#### folha-20 · Tornar visível o ícone do calendário nos campos de mês no tema escuro

- **Correção** · impacto médio · /holerites, /provisoes, /contabilidade
- **Problema:** O app não informa ao navegador qual é o tema (color-scheme), então o ícone nativo do campo de mês sai preto sobre fundo escuro.
- **Usuário percebe:** Não vê onde clicar para trocar a competência.
- **Evidência:** `src/pages/HoleritesPage.tsx:147`; `src/pages/ProvisoesPage.tsx:286`; `src/components/contabilidade/ProvisoesTab.tsx:67`. Contagem: 3 campos neste grupo; 8 campos de mês no app; 0 declarações de color-scheme em src
- **Destino:** Etapa E008

#### folha-21 · Conter as 8 abas de Obrigações Fiscais dentro da tela do celular

- **Correção** · impacto alto · /obrigacoes-fiscais
- **Problema:** A lista de abas tem cerca de 860px e não rola por dentro, então empurra o documento inteiro 512px para o lado.
- **Usuário percebe:** No celular a página toda desliza de lado e as abas DCTFWeb a Simulações ficam fora da vista.
- **Evidência:** `src/pages/ObrigacoesFiscaisPage.tsx:490`; `src/components/ui/tabs.tsx:14`. Contagem: 512px de rolagem lateral em 375, nas 8 abas
- **Destino:** Etapa E002

#### folha-22 · Fazer os totais de FGTS e INSS caberem no cartão

- **Correção** · impacto alto · /obrigacoes-fiscais
- **Problema:** Em 375, com valores comuns, o cartão corta os centavos ('R$ 17.016,0', 'R$ 65.937,0'). O 5º cartão fica sozinho na última fileira. Em 1366, valores de 9 dígitos viram 2 linhas e desnivelam a fileira.
- **Usuário percebe:** Lê o total de INSS cortado no celular.
- **Evidência:** `src/components/obrigacoes/ObrigacoesKPIs.tsx:24` e 31. Contagem: 2 de 5 cartões cortados em 375 com dado comum; 1 cartão órfão
- **Destino:** Etapa E026

#### folha-23 · Corrigir cor e texto da situação de DCTFWeb e SEFIP

- **Correção** · impacto alto · /obrigacoes-fiscais
- **Problema:** O mapa de cores não conhece 'transmitida' nem 'processado', e o que não conhece vira amarelo de pendente. O texto sai cru, em minúsculas. O SEFIP usa um emoji de visto no lugar do ícone do sistema.
- **Usuário percebe:** Declaração já transmitida parece pendente.
- **Evidência:** `src/components/obrigacoes/DeclaracoesTable.tsx:49` e 105, 50, 109. Contagem: 5 de 6 selos amarelos indevidos na massa vista (2 transmitida, 3 processado)
- **Destino:** Etapa E142

#### folha-24 · Ajustar proporção e densidade de /obrigacoes-fiscais

- **Ajuste** · impacto médio · /obrigacoes-fiscais
- **Problema:** Valores de guia alinhados à esquerda; linha de 61px com botão de 28px. Nas abas FGTS Digital e DCTFWeb há dois primários. Em FGTS Digital a tabela só começa em y=729, com 0 linhas à vista. O DARF usa 1 de 3 colunas.
- **Usuário percebe:** Não compara valores numa coluna e precisa rolar para achar a guia do FGTS Digital.
- **Evidência:** `src/components/obrigacoes/GuiasTable.tsx:47` e 107; `src/pages/ObrigacoesFiscaisPage.tsx:541` e 648; `src/components/obrigacoes/DarfTab.tsx:50`. Contagem: 3 tabelas com dinheiro à esquerda; 2 abas com primário duplicado; 0 de 1 linha visível em FGTS Digital
- **Destino:** Etapa E100

#### folha-25 · Impedir que Bancário e Contabilidade passem da largura do celular

- **Correção** · impacto alto · /financeiro-bancario, /contabilidade
- **Problema:** A linha do topo não quebra e tem seletor de largura fixa (250 e 200px) mais botões. Como ela está numa grade sem coluna limitada, estica todos os cartões junto.
- **Usuário percebe:** No celular os botões 'Gerar Arquivo', 'Gerar Lançamentos' e 'Exportar SPED' ficam cortados ou fora da tela.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:270` e 277, 269; `src/pages/ContabilidadePage.tsx:146` e 153, 145. Contagem: 302px e 308px de rolagem lateral em 375; 8 blocos fora da tela em cada uma
- **Destino:** Etapa E027

#### folha-26 · Dar à situação do lote e do lançamento a cor do que ela significa

- **Correção** · impacto alto · /financeiro-bancario, /contabilidade · **só pelo código**
- **Problema:** O selo recebe verde fixo. Remessa com situação 'erro', prevista no banco, apareceria em verde. O texto sai cru, em minúsculas.
- **Usuário percebe:** Um arquivo de pagamento com erro pareceria concluído.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:520` e 563; `src/pages/ContabilidadePage.tsx:300`. Contagem: 3 selos com verde fixo
- **Destino:** Etapa E142

#### folha-27 · Tornar 'Importar Retorno' usável e visível pelo teclado

- **Correção** · impacto médio · /financeiro-bancario · **só pelo código**
- **Problema:** Um campo de arquivo invisível e sem rótulo cobre um botão que não recebe clique. Pelo teclado, o foco passa por um campo que não se vê e depois por um botão que não faz nada.
- **Usuário percebe:** Quem usa teclado aperta Enter em 'Importar Retorno' e nada acontece.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:458` e 463. Contagem: 1 ação, 2 paradas de foco
- **Correção sugerida:** Campo de arquivo com className 'sr-only', tabIndex -1 e ref; botão real com onClick que aciona o campo e disabled={processingRetorno}; tirar pointer-events-none.
- **Destino:** Backlog

#### folha-28 · Ajustar proporção e densidade de /financeiro-bancario

- **Ajuste** · impacto médio · /financeiro-bancario
- **Problema:** Três cartões de 182px com botões de 44px empurram o histórico para y=617. Os botões têm três estilos diferentes, e o principal usa gradiente azul-limão que não existe em outra tela. Quantidades estão alinhadas à esquerda.
- **Usuário percebe:** Três botões grandes disputam atenção e o histórico fica no rodapé.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:399` e 372, 515. Contagem: 3 botões de 44px; 1ª linha em y=617; 2 gradientes fora do padrão
- **Destino:** Etapa E090

#### folha-29 · Trocar o 'Pronto para Envio' fixo por uma situação verdadeira

- **Correção** · impacto alto · /contabilidade
- **Problema:** O cartão 'Status SPED' mostra 'Pronto para Envio' escrito no código, mesmo com 0 contas e 0 lançamentos.
- **Usuário percebe:** Acredita que o SPED pode ser enviado quando não há nada nele.
- **Evidência:** `src/pages/ContabilidadePage.tsx:216`. Contagem: 1 texto fixo, visto com 0 lançamentos
- **Destino:** Etapa E113

#### folha-30 · Ajustar proporção e densidade de /contabilidade

- **Ajuste** · impacto baixo · /contabilidade
- **Problema:** Entre KPIs e abas há 48px, o dobro das outras seções, porque a margem soma com o espaço da grade. O histórico só começa em y=567. Os três KPIs têm ícone de 48px.
- **Usuário percebe:** A tabela de lançamentos começa no fim da tela.
- **Evidência:** `src/pages/ContabilidadePage.tsx:186` e 236. Contagem: 48px contra 24px; 1ª linha em y=567
- **Correção sugerida:** Tirar mb-6; ícone p-3 h-6 → p-2 h-5; cabeçalho dos cartões p-6 → p-4; tirar a descrição da L236, que não ajuda e não é em tempo real; células da tabela em py-2.
- **Ressalva da conferência:** aceite: 1ª linha em y até 515, pois as reduções propostas somam cerca de 55px (567 → cerca de 510).
- **Destino:** Backlog

#### folha-31 · Fazer a lista de conversas rolar por dentro no Canal Contabilidade

- **Correção** · impacto alto · /contabilidade/canal · **só pelo código**
- **Problema:** A grade tem altura fixa, mas a linha dela é automática e cresce com a lista. Num teste isolado com 30 conversas, os dois painéis foram a 2072px dentro de uma grade de 508px e a lista não rolou. No celular, o painel 'Selecione uma conversa' ocupa cerca de metade da altura e a conversa abre abaixo da lista.
- **Usuário percebe:** Com muitas conversas, o campo de resposta vai parar no fim de uma página enorme; no celular, toca na conversa e nada muda à vista.
- **Evidência:** `src/pages/CanalContabilidadePage.tsx:193` e 311, 348, 350. Contagem: 2 painéis; 2072px em vez de 508px com 30 conversas (teste isolado de CSS)
- **Correção sugerida:** Grade com 'lg:grid-rows-[minmax(0,1fr)] lg:h-[calc(100vh-260px)]' e 'min-h-0' nos dois cartões. Abaixo de lg: sem conversa aberta, esconder o painel vazio ('hidden lg:flex'); com conversa aberta, esconder a lista e mostrar 'Voltar às conversas' no topo do painel, com altura de calc(100dvh-220px).
- **Ressalva da conferência:** mudanca em 375: o topo fixo e a barra inferior ocupam mais de 220px (os painéis começam em y=291 e a barra em cerca de 745). Usar altura de cerca de calc(100dvh-370px) com mínimo de 360px, ou ajustar o aceite para 'campo de resposta visível acima da barra inferior'.
- **Destino:** Backlog

#### folha-32 · Impedir que e-mail longo empurre o selo para fora do cartão de contato

- **Correção** · impacto médio · /contabilidade/canal
- **Problema:** O bloco de texto do contato não encolhe. Com um e-mail de 34 letras, o selo 'Ativo' fica a cerca de 2px da borda do cartão, contra 24px nos outros; um e-mail maior o joga para fora.
- **Usuário percebe:** O selo do terceiro contato aparece torto, colado na borda.
- **Evidência:** `src/pages/CanalContabilidadePage.tsx:506` e 509. Contagem: 1 de 3 contatos em 1366
- **Correção sugerida:** L506 com gap-3; bloco de texto com min-w-0; nome e e-mail com truncate e title; selo com shrink-0 e cor de situação (bg-success/10 text-success) no lugar do verde-limão de botão.
- **Destino:** Backlog

#### folha-33 · Avisar quando a leitura falha, em vez de mostrar lista vazia

- **Padronização** · impacto alto · /folha, /folha/compliance, /rubricas, /provisoes, /obrigacoes-fiscais, /financeiro-bancario, /contabilidade, /contabilidade/canal · **só pelo código**
- **Problema:** Sete telas não tratam o erro da consulta e mostram o vazio comum. /folha/compliance avisa, mas não deixa tentar de novo. O componente certo já existe (EstadoErroConsulta) e é usado em Holerites.
- **Usuário percebe:** A internet falha e a tela diz que não há rubricas, guias ou remessas.
- **Evidência:** `src/pages/FolhaPage.tsx:50`; `src/pages/RubricasPage.tsx:85`; `src/pages/ProvisoesPage.tsx:53`; `src/pages/ObrigacoesFiscaisPage.tsx:60`; `src/pages/FinanceiroBancarioPage.tsx:71`; `src/pages/ContabilidadePage.tsx:75`; `src/pages/CanalContabilidadePage.tsx:95`; `src/pages/FolhaCompliancePage.tsx:216`. Contagem: 7 telas sem aviso na tela e 1 sem 'Tentar novamente'
- **Destino:** Etapa E108

#### folha-34 · Dar orientação e ação aos estados vazios

- **Padronização** · impacto médio · /rubricas, /folha/compliance, /holerites, /financeiro-bancario, /contabilidade, /contabilidade/canal, /obrigacoes-fiscais
- **Problema:** Os vazios só dizem que não há nada, sem indicar o próximo passo. A aba Plano de Contas não mostra mensagem alguma, só o cabeçalho da tabela. Rubricas e compliance usam o mesmo texto com e sem filtro.
- **Usuário percebe:** Fica diante de uma tabela em branco sem saber o que fazer.
- **Evidência:** `src/pages/ContabilidadePage.tsx:330`; `src/pages/RubricasPage.tsx:426`; `src/pages/FolhaCompliancePage.tsx:222`; `src/pages/CanalContabilidadePage.tsx:319` e 519; `src/pages/FinanceiroBancarioPage.tsx:506`. Contagem: 6 vazios citados em 5 telas, 1 deles sem mensagem; o mesmo vale para Holerites e as tabelas de guias
- **Destino:** Etapa E121

#### folha-35 · Dar nome aos botões e chaves que hoje só têm ícone

- **Correção** · impacto médio · /folha/calcular, /obrigacoes-fiscais, /rubricas
- **Problema:** No celular o texto do botão some e nada o substitui, então o botão fica sem nome. As chaves Ativo de Rubricas não dizem de qual rubrica são. 'Servidor' e 'Auto' não explicam o que fazem nem no computador.
- **Usuário percebe:** No celular vê uma fileira de ícones sem saber qual calcula e qual encerra a folha.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:274` e 285, 304; `src/pages/ObrigacoesFiscaisPage.tsx:403`; `src/pages/RubricasPage.tsx:491`. Contagem: 7 elementos sem nome em /folha/calcular e 10 em /rubricas (medição)
- **Correção sugerida:** aria-label e title nos botões. 'Servidor' → 'Calcular folha'; 'Auto' → 'Calcular guias'. Em 375, texto visível em 'Encerrar'. Switch com aria-label={`Ativar rubrica ${r.descricao}`}.
- **Ressalva da conferência:** contagem: /folha/calcular tem 7 ícones de informação sem nome em qualquer largura e mais 9 botões em 375; /rubricas tem 15 chaves (a medição para em 10); /obrigacoes-fiscais tem 1 em 375. mudanca: dar aria-label ao gatilho da dica do KPI ('Sobre ' + título) e área de 24px. arquivos: acrescentar FolhaKPIs e, em src/components/folha, SimuladorWhatIf, Simulador13Dialog, RubricasDialog, LancamentosDialog, CNABDialog, RelatorioContabilDialog e ReabrirFolhaDialog; sem eles o aceite não zera. esforco: M.
- **Destino:** Backlog

#### folha-36 · Trocar a janela artesanal do histórico de provisões pelo Dialog do sistema

- **Correção** · impacto médio · /provisoes · **só pelo código**
- **Problema:** O detalhe do cálculo é uma div fixa sem papel de diálogo, sem fechar no Esc e sem prender o foco. A linha que o abre só responde ao mouse. A tabela tem 6 colunas e o vazio ocupa 4.
- **Usuário percebe:** Aperta Esc e a janela não fecha, ao contrário das outras do sistema.
- **Evidência:** `src/pages/ProvisoesPage.tsx:507` e 461, 452. Contagem: 1 janela fora do padrão
- **Destino:** Retirado da lista: duplicado de aces-11 (janela) e aces-25 (linha por teclado). Levar colSpan 4 para 6

#### folha-37 · Mostrar no celular os dados que a tabela esconde à direita

- **Ajuste** · impacto médio · /rubricas, /provisoes
- **Problema:** Em 375 as tabelas rolam por dentro sem nenhum sinal. Em Rubricas somem INSS, Ativo, Editar e Excluir; em Provisões some o Total.
- **Usuário percebe:** Acha que não dá para editar rubrica no celular e não vê o total provisionado.
- **Evidência:** `src/pages/RubricasPage.tsx:502`; `src/pages/ProvisoesPage.tsx:419`. Contagem: 2 tabelas; pelo menos 4 colunas escondidas em Rubricas e 1 em Provisões
- **Correção sugerida:** Abaixo de md, trocar a tabela por cartões como /folha já faz (lista md:hidden e tabela hidden md:block): Rubricas com código, descrição, tipo, incidências, chave Ativo e ações; Provisões com nome, tipo, total em destaque e principal/INSS/FGTS abaixo.
- **Ressalva da conferência:** contagem: 6 colunas escondidas em Rubricas (INSS, IRRF, FGTS, Auto, Ativo, Ações) e 3 em Provisões (INSS, FGTS, Total).
- **Destino:** Backlog

### 9.14 Telas de benefícios (28)

#### ben-1 · Fazer a barra de abas rolar dentro dela mesma no celular

- **Correção** · impacto alto · /beneficios, /convenios, /planos-saude
- **Problema:** O componente de abas tem largura livre e não rola: em 375px passa da tela 54px (/beneficios), 69px (/convenios) e 21px (/planos-saude), e a página inteira passa a rolar para o lado.
- **Usuário percebe:** A última aba aparece cortada e a tela balança para o lado ao deslizar.
- **Evidência:** `src/components/ui/tabs.tsx:14`; `src/pages/ConveniosPage.tsx:235`. Contagem: 3 das 7 telas com abas do grupo
- **Destino:** Etapa E002

#### ben-2 · Impedir que o botão de novo lançamento saia da tela no celular

- **Correção** · impacto alto · /descontos
- **Problema:** Abas e botão dividem uma linha que não quebra: em 375px 'Novo Empréstimo' passa 134px da borda e o de adiantamento passa 150px.
- **Usuário percebe:** No celular a ação principal da tela não aparece inteira.
- **Evidência:** `src/pages/DescontosPage.tsx:183`. Contagem: 1 linha, 2 abas afetadas
- **Destino:** Etapa E003

#### ben-3 · Caber a tabela de despesas em 1366 sem cortar a coluna Ações

- **Correção** · impacto alto · /despesas
- **Problema:** A tabela fica 30px mais larga que o card em 1366 e corta Ações. Ao mesmo tempo o nome quebra em 3 linhas e a data em 2, deixando a linha com 93px e só 4 de 10 despesas visíveis.
- **Usuário percebe:** Os botões de aprovar e excluir ficam pela metade e é preciso rolar muito para ver poucas despesas.
- **Evidência:** `src/pages/DespesasPage.tsx:390` e 397, 401. Contagem: 8 colunas; 10 de 10 linhas com quebra em 1366
- **Destino:** Etapa E025

#### ben-4 · Corrigir a grade que estoura a página de brindes no celular

- **Correção** · impacto alto · /promo-brindes, /promo-brindes/vinculos
- **Problema:** O envoltório 'grid gap-6' não limita a coluna, então ela cresce até a largura da tabela. Em 375px a página rola 228px em /promo-brindes e 26px em /promo-brindes/vinculos, levando junto busca e botão. O quadrado do ícone do item também encolhe.
- **Usuário percebe:** No celular busca, botão e tabela saem da tela juntos.
- **Evidência:** `src/pages/PromoBrindesPage.tsx:132` e 244; `src/pages/VinculosPromoPage.tsx:120`. Contagem: 2 envoltórios em 2 telas
- **Destino:** Etapa E030

#### ben-5 · Devolver a largura inteira ao formulário de benefício

- **Correção** · impacto alto · /beneficios/novo, /beneficios/beneficio-plano-saude/editar
- **Problema:** A seção já é uma grade de 2 colunas e a página coloca outra grade dentro dela. Tudo cai na primeira coluna: os campos usam cerca de 440 dos 896px, a metade direita fica vazia e os botões ficam soltos na outra ponta.
- **Usuário percebe:** Campos apertados à esquerda, um vazio à direita e o Salvar longe do que foi preenchido.
- **Evidência:** `src/pages/BeneficioFormPage.tsx:114`; `src/components/forms/FormSection.tsx:20`. Contagem: 1 grade duplicada, 2 rotas
- **Destino:** Etapa E103

#### ben-6 · Remover a segunda seta de voltar do formulário de benefício

- **Correção** · impacto médio · /beneficios/novo, /beneficios/beneficio-plano-saude/editar
- **Problema:** O layout já mostra um botão de voltar. A página usa o espaço do ícone para outra seta, clara sobre quadrado limão (quase invisível no escuro), que é um desenho clicável e não um botão.
- **Usuário percebe:** Duas setas lado a lado, uma delas quase ilegível e sem acesso pelo teclado.
- **Evidência:** `src/pages/BeneficioFormPage.tsx:103`. Contagem: 1 ocorrência, 2 rotas
- **Destino:** Retirado da lista: duplicado de nave-15

#### ben-7 · Mostrar seguradora e apólice no lugar do código interno do seguro

- **Correção** · impacto alto · /seguros-vida
- **Problema:** Na aba Colaboradores a coluna Seguro imprime o identificador do registro (na demonstração 'seguro-vida-1'; em produção será o id gravado).
- **Usuário percebe:** Não dá para saber em qual seguro a pessoa está.
- **Evidência:** `src/pages/SegurosVidaPage.tsx:695`. Contagem: 1 coluna, 3 de 3 linhas
- **Destino:** Etapa E144

#### ben-8 · Padronizar valores em reais com duas casas

- **Padronização** · impacto alto · /planos-saude, /pensoes, /vales, /convenios, /seguros-vida
- **Problema:** Cada tela monta o valor à mão. Em /planos-saude sai 'R$ 570', 'R$ 74,4' e 'R$ 38,4'; em /vales o negativo sai 'R$ -97,00' e o 'R$' se separa do número em 2 linhas. O projeto já tem formatCurrency.
- **Usuário percebe:** O mesmo seguro aparece como 'R$ 74,4' numa tela e 'R$ 74,40' em outra; parece erro de digitação.
- **Evidência:** `src/pages/PlanosSaudePage.tsx:505` e 664, 667; `src/pages/PensoesPage.tsx:327`; `src/pages/ValesPage.tsx:277`; `src/pages/ConveniosPage.tsx:224`; `src/pages/SegurosVidaPage.tsx:415`. Contagem: 7 formatações manuais em 5 arquivos
- **Destino:** Etapa E139

#### ben-9 · Alinhar valores à direita nas tabelas de dinheiro

- **Padronização** · impacto médio · /beneficios, /descontos, /despesas, /convenios, /vales, /planos-saude, /seguros-vida, /pensoes
- **Problema:** Quase todas as colunas de valor do grupo ficam à esquerda, e em 'Custo por tipo' ficam no centro; os centavos não se alinham. Só /promo-brindes e a lista de /beneficios alinham à direita.
- **Usuário percebe:** Para achar o maior valor é preciso ler linha por linha.
- **Evidência:** `src/pages/ValesPage.tsx:406` e 574; `src/pages/SegurosVidaPage.tsx:543`; `src/pages/ConveniosPage.tsx:478`; `src/pages/DespesasPage.tsx:400`; `src/components/descontos/EmprestimosTable.tsx:65`; `src/components/descontos/AdiantamentosTable.tsx:37`; `src/components/convenios/ConsignadosPanel.tsx:339`; `src/pages/PlanosSaudePage.tsx:486`; `src/components/beneficios/CustoBeneficiosPorTipo.tsx:104`. Contagem: 12 tabelas em 8 telas (evidência de 1 linha por arquivo, 2 em Vales)
- **Correção sugerida:** Título e célula de valor: sem classe (ou text-center) -> 'text-right tabular-nums'. Aplicar também a Dias Úteis e % / Valor.
- **Ressalva da conferência:** Retirar a frase sobre 'Custo por tipo' no centro, a rota /beneficios, o arquivo CustoBeneficiosPorTipo.tsx e '(ou text-center)' da mudança. Contagem: 13 tabelas em 7 telas (descontos 2, despesas 1, convênios 3, vales 3, planos 2, seguros 1, pensões 1). Já alinham à direita: /promo-brindes, a lista de /beneficios e o custo por tipo. Aceite: o rg só pega as células com fmt direto; manter a conferência visual das demais.
- **Destino:** Backlog

#### ben-10 · Usar verde, não limão, para situação ativa ou aprovada

- **Padronização** · impacto médio · /convenios, /vales, /pensoes, /descontos, /despesas
- **Problema:** O selo 'Ativo' usa a variante padrão, que é o limão cheio dos botões. Em /despesas, Aprovado, Integrado à folha e Pago têm todos essa cor. A aba Consignados e /beneficios já usam verde.
- **Usuário percebe:** Cada linha parece ter um botão; o que chama atenção é o normal, e Aprovado e Pago não se distinguem.
- **Evidência:** `src/pages/ConveniosPage.tsx:334` e 481; `src/pages/ValesPage.tsx:410`; `src/pages/PensoesPage.tsx:331`; `src/components/descontos/EmprestimosTable.tsx:79`; `src/pages/DespesasPage.tsx:40` e 42. Contagem: 7 pontos em 5 arquivos, mais 'pago' em DespesasPage
- **Destino:** Etapa E142

#### ben-11 · Trocar códigos internos por nomes legíveis em tipos e situações

- **Padronização** · impacto médio · /beneficios, /beneficios/novo, /descontos, /despesas, /convenios, /vales, /planos-saude, /seguros-vida, /promo-brindes
- **Problema:** O valor gravado vai direto para a tela, às vezes só com a primeira letra maiúscula: 'Plano_saude', 'Bem_estar', 'Alimentacao', 'Refeicao', 'Doenca', 'em_analise', 'enfermaria'. CustoBeneficiosPorTipo já tem uma lista de nomes que ninguém mais usa.
- **Usuário percebe:** Palavras sem acento e com sublinhado, com cara de sistema inacabado.
- **Evidência:** `src/pages/BeneficiosPage.tsx:171`; `src/components/beneficios/BeneficiosDashboard.tsx:24`; `src/pages/BeneficioFormPage.tsx:129`; `src/pages/DespesasPage.tsx:395`; `src/pages/ConveniosPage.tsx:331`; `src/pages/ValesPage.tsx:405` e 722; `src/pages/PlanosSaudePage.tsx:502`; `src/pages/SegurosVidaPage.tsx:843` e 857; `src/components/descontos/EmprestimosTable.tsx:79`; `src/pages/PromoBrindesPage.tsx:255`. Contagem: 12 pontos em 9 arquivos
- **Destino:** Etapa E143

#### ben-12 · Escrever datas e competências no formato brasileiro

- **Padronização** · impacto médio · /despesas, /descontos, /vales
- **Problema:** A data da despesa sai '2026-12-21' e a competência sai '2026-12' em adiantamentos e recargas, enquanto as colunas vizinhas usam dd/mm/aaaa.
- **Usuário percebe:** Duas formas de data na mesma linha.
- **Evidência:** `src/pages/DespesasPage.tsx:401`; `src/components/descontos/AdiantamentosTable.tsx:38`; `src/pages/ValesPage.tsx:716`. Contagem: 3 pontos em 3 arquivos
- **Destino:** Etapa E141

#### ben-13 · Reduzir a altura das linhas para caber 8 registros em 1366x768

- **Padronização** · impacto alto · /beneficios, /descontos, /convenios, /vales, /planos-saude, /seguros-vida, /pensoes, /promo-brindes/vinculos
- **Problema:** A célula tem 16px em cima e embaixo e os botões de ícone têm 36px, o que dá linhas de 65 a 73px. As listas longas mostram só 5 ou 6 registros em 1366x768.
- **Usuário percebe:** Rola-se a página para ver 11 pessoas que caberiam quase todas na tela.
- **Evidência:** `src/components/ui/table.tsx:1`; `src/pages/ValesPage.tsx:413`. Contagem: 8 telas; linha de 69px em 6 delas
- **Destino:** Etapa E081

#### ben-14 · Colocar o botão de novo registro na linha das abas ou do título

- **Padronização** · impacto médio · /convenios, /vales, /seguros-vida, /despesas, /pensoes, /promo-brindes/vinculos
- **Problema:** O botão principal ocupa sozinho uma linha inteira entre as abas e a tabela: 52px (36 do botão e 16 de margem) ou 60px, com o resto da faixa vazio. O PageLayout já aceita 'actions' ao lado do título.
- **Usuário percebe:** Uma faixa vazia separa o menu da lista em quase todas as telas.
- **Evidência:** `src/pages/ConveniosPage.tsx:242` e 384; `src/pages/ValesPage.tsx:304` e 469, 632; `src/pages/SegurosVidaPage.tsx:432` e 616; `src/pages/DespesasPage.tsx:242`; `src/pages/PensoesPage.tsx:176`; `src/pages/VinculosPromoPage.tsx:121`. Contagem: 11 linhas em 6 telas (a 11ª é SegurosVidaPage.tsx:727)
- **Correção sugerida:** Sem abas (/despesas, /pensoes, vínculos): mover o Dialog para actions do PageLayout. Com abas: linha única 'flex flex-wrap items-center justify-between gap-2' com TabsList e o botão da aba ativa, como em /descontos.
- **Ressalva da conferência:** /vales usa Tabs com defaultValue: a mudança precisa controlar a aba (value/onValueChange) para trocar o botão. Aceite: ampliar o rg para 'flex justify-end( mb-4)?">' para cobrir também Pensões e Vínculos.
- **Destino:** Backlog

#### ben-15 · Nomear e alinhar à direita a coluna de ações

- **Padronização** · impacto médio · /convenios, /seguros-vida, /pensoes
- **Problema:** A última coluna não tem título e os ícones ficam à esquerda da célula, soltos a 60–145px da borda. Com texto longo, em /convenios e /pensoes os dois ícones empilham e a linha vai a cerca de 105px; em /vales e /planos-saude também empilham.
- **Usuário percebe:** Lápis e lixeira parecem fora do lugar e, com nome comprido, viram uma torre.
- **Evidência:** `src/pages/ConveniosPage.tsx:324` e 470; `src/pages/SegurosVidaPage.tsx:530` e 688; `src/pages/PensoesPage.tsx:313`. Contagem: 5 colunas sem título em 3 telas; o empilhamento atinge também /vales e /planos-saude
- **Correção sugerida:** &lt;TableHead>&lt;/TableHead> -> &lt;TableHead className="text-right">Ações&lt;/TableHead>; envolver os botões em &lt;div className="flex justify-end gap-1">, como em PromoBrindesPage.tsx:272. Aplicar só esse envoltório em ValesPage e PlanosSaudePage.
- **Ressalva da conferência:** Acrescentar /vales e /planos-saude em rotas, já que a mudança mexe nelas.
- **Destino:** Backlog

#### ben-16 · Dar orientação e botão ao estado vazio das listas

- **Padronização** · impacto médio · /descontos, /despesas, /convenios, /vales, /planos-saude, /seguros-vida, /pensoes, /promo-brindes, /promo-brindes/vinculos
- **Problema:** Lista vazia mostra só uma frase cinza ('Nenhum plano', 'Nenhum sinistro'), em três estilos diferentes. O projeto já tem EmptyList com botão. Em /promo-brindes o texto é o mesmo para catálogo vazio e busca sem resultado.
- **Usuário percebe:** Quem entra pela primeira vez não sabe o que fazer.
- **Evidência:** `src/pages/PlanosSaudePage.tsx:564`; `src/pages/ValesPage.tsx:457`; `src/pages/SegurosVidaPage.tsx:603`; `src/pages/PensoesPage.tsx:358`; `src/pages/ConveniosPage.tsx:372`; `src/pages/DespesasPage.tsx:384`; `src/components/descontos/EmprestimosTable.tsx:153`; `src/pages/PromoBrindesPage.tsx:295`; `src/pages/VinculosPromoPage.tsx:243`. Contagem: 15 listas em 9 telas
- **Destino:** Etapa E121

#### ben-17 · Mostrar erro de carregamento em vez de lista vazia

- **Correção** · impacto alto · /beneficios, /descontos, /despesas, /convenios, /vales, /planos-saude, /seguros-vida, /pensoes, /promo-brindes, /promo-brindes/vinculos · **só pelo código**
- **Problema:** As dez páginas leem só dados e carregando; nenhuma trata falha da consulta. Se a leitura falhar, a tela diz 'Nenhuma pensão cadastrada'. O componente EstadoErroConsulta existe e só o painel de consignados o usa neste grupo.
- **Usuário percebe:** Numa queda de rede a tela afirma que não há pensões ou descontos, e a pessoa pode acreditar.
- **Evidência:** `src/pages/PensoesPage.tsx:81`; `src/pages/ValesPage.tsx:40`; `src/pages/SegurosVidaPage.tsx:203`; `src/pages/ConveniosPage.tsx:66`; `src/pages/DespesasPage.tsx:95`; `src/pages/PlanosSaudePage.tsx:204`; `src/pages/DescontosPage.tsx:52`; `src/pages/PromoBrindesPage.tsx:42`; `src/pages/VinculosPromoPage.tsx:51`. Contagem: 10 páginas sem isError (busca por isError/EstadoErro nas páginas sem resultado)
- **Destino:** Etapa E108

#### ben-18 · Usar a cor primária no botão Novo Benefício

- **Correção** · impacto médio · /beneficios
- **Problema:** O botão principal e o quadrado do ícone usam degradê roxo, cor de gamificação. As outras telas do grupo usam limão.
- **Usuário percebe:** A mesma ação muda de cor de uma tela para outra.
- **Evidência:** `src/pages/BeneficiosPage.tsx:96` e 82. Contagem: 2 pontos, 1 arquivo
- **Destino:** Etapa E077

#### ben-19 · Dar estado vazio e cores distintas aos gráficos de benefícios

- **Correção** · impacto médio · /beneficios
- **Problema:** Sem adesões, os dois gráficos viram cards em branco de cerca de 360px. Com dados, 5 cores fixas servem 7 tipos, então dois pares de tipos ficam da mesma cor.
- **Usuário percebe:** Meia tela em branco sem explicação; na pizza, plano de saúde e seguro de vida parecem a mesma coisa.
- **Evidência:** `src/components/beneficios/BeneficiosDashboard.tsx:89` e 120, 36. Contagem: 2 gráficos; 5 cores para 7 tipos
- **Correção sugerida:** Quando a soma de adesões for 0, exibir no lugar do gráfico 'Nenhuma adesão registrada ainda' com atalho para a aba Gestão, em h-32. Trocar as cores fixas por pelo menos 8 tokens de gráfico do tema.
- **Ressalva da conferência:** O tema só tem 5 tokens de gráfico (--chart-1 a --chart-5). Trocar 'pelo menos 8 tokens de gráfico' por: hsl(var(--chart-1..5)) mais hsl(var(--info)), hsl(var(--coins)) e hsl(var(--muted-foreground)). O zero de adesões com 7 benefícios é efeito da demonstração; o estado real a citar é empresa sem adesões. O atalho para a aba Gestão exige controlar as Tabs em BeneficiosPage.tsx: incluir o arquivo ou retirar o atalho.
- **Destino:** Backlog

#### ben-20 · Ajustar proporção e densidade de /beneficios

- **Ajuste** · impacto médio · /beneficios
- **Problema:** Indicadores com número pequeno e ícone de 12px; gráficos com textos de 10 e 16px; margem dobrada na busca; campo de busca de 44px ao lado de controles de 36px e sem nome acessível.
- **Usuário percebe:** Números importantes miúdos, legenda grande e busca mais alta que o resto.
- **Evidência:** `src/components/beneficios/BeneficiosDashboard.tsx:73` e 70, 106, 125, 105; `src/components/ui/data-table-toolbar.tsx:46` e 54; `src/pages/BeneficiosPage.tsx:173` e 182. Contagem: 9 ajustes em 3 arquivos
- **Correção sugerida:** Valor do indicador text-xl -> text-data; ícone h-3 w-3 -> h-4 w-4; legenda 16px -> 12px (wrapperStyle fontSize 12); eixo 10 -> 12 e width 100 -> 130; 'adisões' -> 'adesões'; barra de busca mb-6 -> sem margem na página; campo h-11 -> h-9 com aria-label; valor text-xs -> text-body; custo total text-success -> text-foreground (custo não é sucesso).
- **Ressalva da conferência:** Retirar 'margem dobrada', a evidência data-table-toolbar.tsx:46 e o ajuste do mb-6 (8 ajustes). DataTableToolbar é compartilhado (Férias, Exames, EPIs, Folha, Auditoria, Medidas e outros) e filtros e botões dele também são h-11: baixar só o campo desalinha as outras telas. Trocar os 8 h-11 do arquivo por h-9 (e h-11 w-11 por h-9 w-9), ou não mexer na altura. Nome acessível: aria-label={searchPlaceholder}. Retirar 'ao lado de controles de 36px': nesta tela não há controle ao lado.
- **Destino:** Backlog

#### ben-21 · Ajustar proporção e alinhamento do formulário de benefício

- **Ajuste** · impacto médio · /beneficios/novo, /beneficios/beneficio-plano-saude/editar
- **Problema:** Elegibilidade fica 27px abaixo do campo vizinho, com rótulo em caixa-alta diferente dos demais e marcação nativa de 13px. A Descrição tem uma linha só. 'Benefício não encontrado' é beco sem saída.
- **Usuário percebe:** Um campo desnivelado, caixinhas difíceis de acertar e nenhuma saída quando o registro não existe.
- **Evidência:** `src/pages/BeneficioFormPage.tsx:145` e 146, 151, 170, 110. Contagem: 5 ajustes, 1 arquivo
- **Destino:** Etapa E103

#### ben-22 · Ajustar proporção e textos de /descontos

- **Ajuste** · impacto alto · /descontos
- **Problema:** Uma faixa em inglês sem informação ocupa 66px no topo, os cards somam margem extra e a tabela só começa em 504px. O título não é o do menu ('Descontos & Consignados').
- **Usuário percebe:** O primeiro texto é propaganda em inglês; a lista só aparece no meio da tela.
- **Evidência:** `src/pages/DescontosPage.tsx:173` e 176, 169, 165; `src/components/descontos/FinancialSummaryCards.tsx:22` e 23; `src/components/descontos/EmprestimosTable.tsx:69`; `src/components/descontos/AdiantamentosTable.tsx:42`. Contagem: 8 ajustes em 4 arquivos
- **Correção sugerida:** Remover a faixa das linhas 173-178; título e aba do navegador -> 'Descontos e Consignados'; cards gap-6 mb-8 -> gap-4 sem mb; fundos em degradê -> Card padrão; progresso e selo de adiantamento -> estilo text-caption/text-badge sem caixa-alta, igual ao de empréstimos.
- **Ressalva da conferência:** Aceite: 504 - 66 (faixa) - 8 (mb-8 de 32 para 24) = 430. Trocar '&lt;= 410px' por '&lt;= 432px'. Título: usar o texto exato do menu, 'Descontos & Consignados' (AppSidebar.tsx:181), ou dizer que o menu também muda. Remover o import de Sparkles se ficar sem uso.
- **Destino:** Backlog

#### ben-23 · Ajustar proporção e densidade de /despesas

- **Ajuste** · impacto médio · /despesas
- **Problema:** Indicadores colados no topo do card, ícones de 32px que encolhem com valor alto, vermelho para um pendente normal e legenda em código ('Aprovado + folha + pago'). É a única tela do grupo sem descrição.
- **Usuário percebe:** Os ícones pesam mais que os números e o vermelho faz parecer que há erro.
- **Evidência:** `src/pages/DespesasPage.tsx:205` e 206, 224, 208, 236, 202, 363. Contagem: 4 cards e título, 1 arquivo
- **Correção sugerida:** CardContent pt-4 -> p-4; ícones h-8 w-8 -> h-6 w-6 shrink-0; valor pendente text-destructive -> text-warning; valores text-2xl font-bold -> text-data tabular-nums; grade md:grid-cols-4 -> sm:grid-cols-2 lg:grid-cols-4; 'Aprovado + folha + pago' -> 'Valor aprovado ou pago'; acrescentar ícone e descrição ao PageLayout; carregamento centralizado com p-8, como nas outras telas.
- **Ressalva da conferência:** Problema: /despesas é a única tela de lista do grupo sem descrição (o formulário de benefício também não tem). No aceite, retirar 'mesma altura', que já passa hoje, e manter recuo igual, ícone de 24px e o rg.
- **Destino:** Backlog

#### ben-24 · Ajustar proporção de /planos-saude

- **Ajuste** · impacto médio · /planos-saude
- **Problema:** O card fica a 8px das abas (24px nas outras telas), a tabela tem moldura dupla (recuo de 24px mais 16px da célula), o título não tem ícone e o exemplo do parentesco saiu 'E: Cônjuge'.
- **Usuário percebe:** A tela irmã de Seguros de Vida tem outro desenho para a mesma lista.
- **Evidência:** `src/pages/PlanosSaudePage.tsx:368` e 382, 384, 367, 111. Contagem: 5 ajustes, 1 arquivo
- **Correção sugerida:** Tabs -> className="space-y-4"; CardContent pt-6 -> p-0 nas 2 abas; retirar os subtítulos 'Planos' e 'Seguros' (repetem a aba) e levar o botão à linha das abas; acrescentar icon ao PageLayout; 'E: Cônjuge' -> 'Ex.: Cônjuge'.
- **Ressalva da conferência:** Levar o botão à linha das abas exige controlar a aba (hoje defaultValue) para alternar Novo Plano e Novo Seguro.
- **Destino:** Backlog

#### ben-25 · Ajustar proporção e leitura de /promo-brindes/vinculos

- **Ajuste** · impacto médio · /promo-brindes/vinculos
- **Problema:** O card gasta cerca de 75px com o título 'Relacionamentos Ativos', recuado 8px em relação às colunas. Uma coluna de 100px traz só uma seta. Sem nome de time ou brinde, a célula mostra só o ícone, sem traço.
- **Usuário percebe:** Só 5 vínculos visíveis e linhas com ícones coloridos sem dizer de quem são.
- **Evidência:** `src/pages/VinculosPromoPage.tsx:191` e 198, 210, 219, 222. Contagem: 5 ajustes, 1 arquivo
- **Correção sugerida:** Remover o CardHeader; remover a coluna da seta (colSpan 5 -> 4); nomes com '?? "—"'; ícones text-info/text-warning -> text-muted-foreground; quantidade 'text-center font-mono' -> 'text-right tabular-nums'.
- **Ressalva da conferência:** Retirar do problema e de usuario_percebe as linhas 'sem dizer de quem são'; manter '?? "—"' só como proteção. usuario_percebe: 'Só 5 vínculos visíveis e uma coluna inteira ocupada por uma seta'. Impacto B a M. No título da coluna Quantidade, usar também text-right.
- **Destino:** Backlog

#### ben-26 · Trocar as ações em texto dos consignados por ações compactas

- **Ajuste** · impacto médio · /convenios
- **Problema:** Na aba Consignados cada linha tem até três botões escritos (Registrar parcela, Suspender, Cancelar), que quebram em 2 linhas e levam a linha a 97px; as outras abas usam ícones. A tabela também fica fora de card.
- **Usuário percebe:** A aba parece de outro sistema e mostra só 4 empréstimos.
- **Evidência:** `src/components/convenios/ConsignadosPanel.tsx:349` e 359, 319. Contagem: até 3 botões por linha, 5 linhas
- **Correção sugerida:** Manter 'Registrar parcela' em size sm e levar Suspender/Cancelar para botões de ícone h-8 w-8 com title e aria-label, em 'flex justify-end gap-1'; envolver a tabela em Card com CardContent p-0. Manter os data-testid.
- **Ressalva da conferência:** Com 'Registrar parcela' escrito a coluna de ações fica com cerca de 190px, quase a largura atual, e nome e instituição continuam em 2 linhas. Usar os 3 (e Reativar) como botões de ícone h-8 w-8, igual a EmprestimosTable.tsx (PlusCircle 'Registrar parcela paga', XCircle 'Cancelar'), com title e aria-label. O aceite de 49px só vale com ben-13 (py-2); sozinho, usar '&lt;= 73px, ações em uma linha só'. Cancelar hoje não pede confirmação; ao virar ícone, usar ConfirmDialog.
- **Destino:** Backlog

#### ben-27 · Padronizar o rodapé das janelas de cadastro

- **Padronização** · impacto baixo · /despesas, /convenios, /vales, /planos-saude, /seguros-vida, /pensoes, /descontos, /promo-brindes, /promo-brindes/vinculos
- **Problema:** Em seis telas a janela termina num botão Salvar de largura total sem Cancelar; em descontos e brindes há Cancelar e botão à direita.
- **Usuário percebe:** Às vezes há como desistir por botão, às vezes só pelo X.
- **Evidência:** `src/pages/PensoesPage.tsx:289`; `src/pages/ValesPage.tsx:374`; `src/pages/PlanosSaudePage.tsx:466`; `src/pages/PromoBrindesPage.tsx:214`. Contagem: 6 telas sem Cancelar e 3 com
- **Correção sugerida:** Usar DialogFooter com Button variant="outline" 'Cancelar' e botão primário sem w-full, como em PromoBrindesPage.tsx:214-222.
- **Ressalva da conferência:** Incluir ConsignadosPanel.tsx:293 (janela 'Contratar', manter o data-testid). Contagem: 13 janelas em 6 telas sem Cancelar (convênios 3, vales 3, seguros 3, planos 2, pensões 1, despesas 1). As janelas de beneficiários em PlanosSaudePage:85 e SegurosVidaPage:90 também precisam ser conferidas.
- **Destino:** Backlog

#### ben-28 · Dar nome acessível à busca de brindes

- **Correção** · impacto baixo · /promo-brindes · **só pelo código**
- **Problema:** O campo de busca só tem texto de exemplo, sem rótulo.
- **Usuário percebe:** Quem usa leitor de tela não ouve para que serve o campo.
- **Evidência:** `src/pages/PromoBrindesPage.tsx:137`. Contagem: 1 campo (medição semLabel=1)
- **Destino:** Retirado da lista: duplicado de aces-16, que cita PromoBrindes:136

### 9.15 Telas de documentos (31)

#### documentos-1 · Fazer os dados do documento quebrarem de linha no celular em /assinaturas

- **Correção** · impacto alto · /assinaturas
- **Problema:** Em 375px a linha com colaborador, tipo e datas não quebra e passa por cima do selo de status e do botão de olho; a data sai do card.
- **Usuário percebe:** No celular o texto fica embaralhado com o selo e não dá para ler quem assinou nem quando.
- **Evidência:** `src/pages/AssinaturasPage.tsx:160` e 166, 183. Contagem: 82px de rolagem lateral em 375 (100px com texto longo); todos os cards da lista
- **Destino:** Etapa E036

#### documentos-2 · Trocar a cor do ícone do cabeçalho de /assinaturas para ele aparecer

- **Correção** · impacto médio · /assinaturas
- **Problema:** O ícone usa text-primary dentro de um quadrado com degradê primary: limão sobre limão.
- **Usuário percebe:** Vê um quadrado limão vazio ao lado do título, como se a imagem não tivesse carregado.
- **Evidência:** `src/pages/AssinaturasPage.tsx:72`; `src/components/layout/PageLayout.tsx:31`. Contagem: 1 tela do grupo
- **Correção sugerida:** De w-6 h-6 text-primary para h-5 w-5 text-primary-foreground, igual a /canal-etica e /esocial.
- **Destino:** Backlog

#### documentos-3 · Ajustar proporção e densidade de /assinaturas

- **Ajuste** · impacto baixo · /assinaturas
- **Problema:** Nos indicadores o ícone (32px) é maior que o número (24px); busca e filtros têm alturas diferentes (36 x 32px); o título trunca sem dica.
- **Usuário percebe:** O olho vai para os desenhos, não para quantos documentos estão pendentes; a fileira de filtros parece torta.
- **Evidência:** `src/pages/AssinaturasPage.tsx:94` e 99, 165. Contagem: 4 indicadores e 5 botões de filtro
- **Correção sugerida:** Ícone do indicador w-8 h-8 para h-5 w-5; número text-2xl font-bold para text-data; rótulo text-xs para text-caption; botões de filtro (linha 124) de size sm (h-8) para h-9, igual à busca; título com title.
- **Ressalva da conferência:** Tirar o title do título (já está em documentos-1) do problema e da mudança. Nos filtros, pôr className h-9 capitalize. A troca de text-xs por text-caption não muda o tamanho (12px nos dois): é só padronização.
- **Destino:** Backlog

#### documentos-4 · Fazer os botões do cabeçalho de /esocial caberem no celular

- **Correção** · impacto alto · /esocial
- **Problema:** Os 3 botões ficam numa única fileira que não quebra: nem a área de ações do PageLayout nem o bloco da página têm flex-wrap.
- **Usuário percebe:** No celular a tela inteira anda para o lado e os botões de gerar eventos somem pela direita.
- **Evidência:** `src/pages/ESocialPage.tsx:238`; `src/components/layout/PageLayout.tsx:97`. Contagem: 338px de rolagem lateral em 375; 8 elementos fora da tela
- **Destino:** Etapa E003

#### documentos-5 · Mostrar em cor e texto certos o status dos eventos e logs do eSocial

- **Correção** · impacto alto · /esocial
- **Problema:** Nos logs, tudo que não é enviado sai vermelho; o servidor grava simulado em transmissão que deu certo, logo sai vermelho. Na lista de eventos, qualquer status fora de enviado e erro fica laranja, com ícone de envio e o texto cru do banco.
- **Usuário percebe:** Transmissão que deu certo aparece como falha, e evento concluído parece pendente.
- **Evidência:** `src/components/esocial/tabs.tsx:102`; `supabase/functions/enviar-esocial/index.ts:213`; `src/pages/ESocialPage.tsx:175` e 190. Contagem: 2 listas (Eventos e Logs)
- **Destino:** Etapa E142

#### documentos-6 · Tornar visíveis e nomear as caixas de seleção e o campo de mês de /esocial

- **Correção** · impacto alto · /esocial
- **Problema:** As caixas de seleção usam borda a 40% e somem no tema escuro; nenhuma tem nome para leitor de tela. O campo de competência não tem rótulo e perde a marca de foco.
- **Usuário percebe:** Não percebe que dá para selecionar eventos e transmitir em lote; pelo teclado não sabe que está no campo de mês.
- **Evidência:** `src/pages/ESocialPage.tsx:573` e 594, 421. Contagem: 10 controles sem nome, 3 campos sem rótulo, 10 alvos menores que 24px
- **Correção sugerida:** Retirar o className das duas caixas (volta ao padrão do Checkbox) e pôr aria-label Selecionar todos e Selecionar evento {tipo}. Campo de mês: aria-label Competência, h-9, manter o anel de foco. Busca: aria-label Buscar evento.
- **Ressalva da conferência:** Campo de mês com h-9 dentro da caixa com p-1 e borda ficaria com 46px, mais alto que a busca (36px): pôr h-9 na caixa (linha 414, sem p-1) e h-full no campo. A caixa padrão continua com 16px, então a mudança não resolve os 10 alvos menores que 24px: ampliar a área de clique com relative before:absolute before:-inset-2 ou tirar esse número da contagem. Dar aria-label Filtrar por status ao seletor, que é o terceiro campo sem rótulo.
- **Destino:** Backlog

#### documentos-7 · Avisar quando o filtro de /esocial não encontra eventos

- **Correção** · impacto médio · /esocial · **só pelo código**
- **Problema:** A mensagem de vazio só considera a lista completa; se a busca ou o filtro zera o resultado, sobra só a linha Selecionar Todos.
- **Usuário percebe:** Digita uma busca e a lista some sem explicação; parece que travou.
- **Evidência:** `src/pages/ESocialPage.tsx:561` e 579. Contagem: 1 lista
- **Correção sugerida:** Depois do vazio geral, tratar filteredEventos.length === 0 com EmptySearch de ui/empty-state e botão que limpa busca e status, como /governanca-dados já faz.
- **Ressalva da conferência:** Aceite: o botão do componente se chama 'Limpar busca'.
- **Destino:** Backlog

#### documentos-8 · Ajustar proporção e densidade de /esocial

- **Ajuste** · impacto alto · /esocial
- **Problema:** Cabeçalho de cerca de 155px, números de 30px e filtros em 2 fileiras empurram a lista para y=572. Painel lateral tem texto de 9 a 11px, título truncado sem dica e ícone esmagado. Dois botões limão disputam atenção.
- **Usuário percebe:** Abre a tela e vê só 2 eventos; precisa rolar para trabalhar e força a vista no painel da direita.
- **Evidência:** `src/pages/ESocialPage.tsx:292` e 294, 308, 271; `src/components/esocial/ESocialPendenciasCard.tsx:129`. Contagem: 4 indicadores de 30px, 2 primários, 2 eventos visíveis em 1366x768
- **Destino:** Etapa E097

#### documentos-9 · Fazer as abas rolarem dentro da própria faixa no celular

- **Correção** · impacto alto · /lgpd, /governanca-dados
- **Problema:** A faixa de abas é uma fileira sem quebra nem rolagem interna; no celular empurra a página inteira para o lado.
- **Usuário percebe:** No celular a tela anda para o lado e as abas Retenção, Alertas e Trilha somem.
- **Evidência:** `src/pages/LGPDPage.tsx:372`; `src/pages/GovernancaDadosPage.tsx:380`; `src/components/ui/tabs.tsx:14`. Contagem: 580px de rolagem lateral em /lgpd (7 abas) e 28px em /governanca-dados (2 abas), em 375
- **Destino:** Etapa E002

#### documentos-10 · Mostrar por inteiro a opção Criptografada no diálogo Nova entrada

- **Correção** · impacto médio · /governanca-dados
- **Problema:** As duas caixas ficam lado a lado em meia coluna sem quebrar; em 375 a segunda sai do diálogo.
- **Usuário percebe:** No celular não consegue ler nem marcar Criptografada.
- **Evidência:** `src/pages/GovernancaDadosPage.tsx:763` e 751. Contagem: 1 diálogo (cadastro e edição)
- **Correção sugerida:** Linha 763: flex flex-wrap items-end gap-x-4 gap-y-2. Linha 751: grid-cols-1 sm:grid-cols-2 gap-4.
- **Destino:** Backlog

#### documentos-11 · Dar a linha inteira ao título do comunicado no celular

- **Correção** · impacto médio · /comunicacao-interna
- **Problema:** Título e selos dividem uma fileira que não quebra; além disso os botões invisíveis de editar e excluir reservam 64px à direita.
- **Usuário percebe:** No celular o título fica em 3 a 5 linhas estreitas com espaço vazio ao lado.
- **Evidência:** `src/pages/ComunicacaoInternaPage.tsx:227` e 228. Contagem: 3 de 3 comunicados em 375
- **Correção sugerida:** Linha 227: flex flex-wrap items-center gap-x-2 gap-y-1. Linha 228: acrescentar w-full sm:w-auto e trocar text-sm por text-heading.
- **Ressalva da conferência:** Na linha 228, text-heading já define família e peso: retirar também font-display e font-semibold.
- **Destino:** Backlog

#### documentos-12 · Mostrar o protocolo inteiro no Canal de Ética da comunicação

- **Correção** · impacto alto · /comunicacao-interna
- **Problema:** O protocolo é cortado nos 8 primeiros caracteres, que são iguais em todos os relatos (ETICA-20).
- **Usuário percebe:** Todas as linhas têm o mesmo protocolo; não dá para localizar o relato que alguém informou.
- **Evidência:** `src/pages/ComunicacaoInternaPage.tsx:577`. Contagem: todas as linhas da tabela
- **Destino:** Refutado na segunda conferência: Artefato do dado fictício. O protocolo real tem exatamente 8 caracteres: a coluna usa DEFAULT substring(gen_random_uuid()::text from 1 for 8) e nenhuma das duas telas envia protocolo ao criar o relato. Logo slice(0, 8) mostra o protocolo inteiro e diferente em cada linha. 'ETICA-2026-003' só existe na demonstração.

#### documentos-13 · Mostrar os ícones de ação sem depender do mouse

- **Correção** · impacto médio · /comunicacao-interna, /auditoria
- **Problema:** Editar, excluir e ver detalhes ficam com opacidade zero até o mouse passar; no toque e no teclado continuam invisíveis.
- **Usuário percebe:** No celular ou tablet não descobre como editar ou excluir um comunicado.
- **Evidência:** `src/pages/ComunicacaoInternaPage.tsx:267` e 278; `src/pages/AuditoriaPage.tsx:255`. Contagem: 3 botões em 2 telas
- **Destino:** Etapa E132

#### documentos-14 · Ajustar proporção e densidade de /comunicacao-interna

- **Ajuste** · impacto médio · /comunicacao-interna
- **Problema:** A frase Comunicados em tempo real ocupa uma faixa própria; margens somam com o espaço do layout; o selo Ativo é limão igual a botão; Marcar como lido tem 24px de altura e texto de 11px.
- **Usuário percebe:** Os comunicados começam mais abaixo do que precisam e o selo parece clicável.
- **Evidência:** `src/pages/ComunicacaoInternaPage.tsx:307` e 313, 246, 231. Contagem: 3 botões de 24px, 1 faixa extra, 2 margens duplicadas
- **Correção sugerida:** Levar o aviso de tempo real para a fileira das abas, à direita. Remover mb-4 e mb-6 (o layout já dá space-y-6). Marcar como lido de h-6 text-[11px] para h-8 text-control. Selo Ativo de default para outline com text-badge. Número dos indicadores para text-data.
- **Ressalva da conferência:** Retirar 'margens somam com o espaço do layout', '2 margens duplicadas' e 'Remover mb-4 e mb-6': no Tailwind v4 o mb-\* substitui o space-y-6 (medido: 24px entre indicadores e abas). Tirar o mb-4 até aumentaria o vão de 16 para 24px. Aceite: os indicadores sobem cerca de 32px em 1366 (de y=195 para y=162), não 40px.
- **Destino:** Backlog

#### documentos-15 · Trocar códigos internos por palavras em português nos selos e colunas

- **Padronização** · impacto médio · /canal-etica, /comunicacao-interna, /auditoria, /lgpd, /documentos
- **Problema:** Várias listas imprimem o valor do banco: discriminacao, assedio, em_analise, media, batidas_ponto, INSERT, UPDATE. Os rótulos corretos já existem nos formulários e filtros das mesmas telas.
- **Usuário percebe:** Lê palavras sem acento, com sublinhado ou em inglês e não reconhece o mesmo nome que escolheu no formulário.
- **Evidência:** `src/pages/CanalEticaPage.tsx:224` e 229; `src/pages/ComunicacaoInternaPage.tsx:580` e 585; `src/pages/AuditoriaPage.tsx:237` e 242; `src/pages/LGPDPage.tsx:533`; `src/pages/DocumentosPage.tsx:389`. Contagem: 8 pontos em 5 telas
- **Destino:** Etapa E143

#### documentos-16 · Diferenciar por cor as prioridades do canal de ética

- **Correção** · impacto médio · /canal-etica
- **Problema:** Só a prioridade crítica muda de cor; baixa, média e alta usam o mesmo selo cinza.
- **Usuário percebe:** Uma denúncia de alta prioridade parece igual a uma de baixa.
- **Evidência:** `src/pages/CanalEticaPage.tsx:226`. Contagem: 3 dos 4 níveis com a mesma cor
- **Correção sugerida:** Crítica em destructive, Alta em warning (bg-warning/15 text-warning), Média em secondary, Baixa em outline.
- **Ressalva da conferência:** O Badge já tem a variante pronta: usar variant="warning" para Alta, sem classes soltas.
- **Destino:** Backlog

#### documentos-17 · Ajustar proporção e densidade de /canal-etica

- **Ajuste** · impacto médio · /canal-etica
- **Problema:** Nova Denúncia ocupa uma faixa só dela, enquanto as outras telas põem a ação ao lado do título. A caixa Denúncia anônima é a do navegador, branca.
- **Usuário percebe:** Perde cerca de 60px de tela e procura o botão num lugar diferente das outras páginas.
- **Evidência:** `src/pages/CanalEticaPage.tsx:130` e 182. Contagem: 1 faixa de 36px mais 24px de espaço; 1 caixa nativa
- **Correção sugerida:** Passar o diálogo com seu botão para a propriedade actions do PageLayout e remover a faixa. Trocar o input nativo pelo Checkbox de ui/checkbox, já usado em /comunicacao-interna.
- **Ressalva da conferência:** Na troca pelo Checkbox, mudar onChange para onCheckedChange e manter o id ligado ao rótulo.
- **Destino:** Backlog

#### documentos-18 · Dar mensagem certa e próximo passo aos estados vazios

- **Padronização** · impacto médio · /documentos, /auditoria, /assinaturas, /contratos-gerados, /configuracoes/contratos-templates, /lgpd, /canal-etica, /comunicacao-interna
- **Problema:** Em /documentos e /auditoria a frase manda criar o primeiro, mas não há botão, e em auditoria ninguém cria registro. Nas demais o vazio é só uma frase sem ação. Vazio por filtro e vazio de verdade usam o mesmo texto.
- **Usuário percebe:** Não sabe se não há nada cadastrado ou se o filtro escondeu, nem o que fazer em seguida.
- **Evidência:** `src/components/ui/empty-state.tsx:87`; `src/pages/DocumentosPage.tsx:353`; `src/pages/AuditoriaPage.tsx:200`; `src/pages/AssinaturasPage.tsx:209`; `src/pages/ContratosGeradosPage.tsx:343`; `src/pages/ContratoTemplatesPage.tsx:97`; `src/pages/LGPDPage.tsx:426`; `src/pages/CanalEticaPage.tsx:245`; `src/pages/ComunicacaoInternaPage.tsx:490`. Contagem: 8 telas; /governanca-dados já faz certo
- **Destino:** Etapa E121

#### documentos-19 · Mostrar erro com Tentar novamente quando a lista não carrega

- **Padronização** · impacto alto · /documentos, /gerador-documentos, /assinaturas, /configuracoes/contratos-templates, /lgpd, /canal-etica, /comunicacao-interna · **só pelo código**
- **Problema:** As páginas leem só dados e carregando; quando a consulta falha, mostram a mesma tela de lista vazia. Em /assinaturas o hook já devolve o erro e a página ignora.
- **Usuário percebe:** Numa falha de conexão lê nenhuma denúncia ou nenhum documento e acredita que é verdade.
- **Evidência:** `src/pages/DocumentosPage.tsx:101`; `src/pages/GeradorDocumentosPage.tsx:259`; `src/pages/AssinaturasPage.tsx:41`; `src/pages/ContratoTemplatesPage.tsx:43`; `src/pages/LGPDPage.tsx:129`; `src/pages/CanalEticaPage.tsx:48`; `src/pages/ComunicacaoInternaPage.tsx:95`. Contagem: 7 telas; /auditoria, /contratos-gerados e /governanca-dados já tratam
- **Destino:** Etapa E108

#### documentos-20 · Ajustar proporção e densidade de /documentos

- **Ajuste** · impacto alto · /documentos
- **Problema:** Linha de 69px mostra só 6 documentos; 66 linhas vêm todas de uma vez, sem paginação nem cabeçalho fixo. A célula Nome usa flex e fica desalinhada; os ícones não ficam sob Ações, que está à direita. Botão principal em degradê laranja e escrito Upload.
- **Usuário percebe:** Rola 4.400px para achar um documento, perde os títulos das colunas e vê um botão de cor diferente do resto do sistema.
- **Evidência:** `src/pages/DocumentosPage.tsx:374` e 396, 286, 372, 293, 300. Contagem: 396 botões de 36px (6 por linha), 6 de 66 linhas visíveis, 4.447px abaixo da dobra
- **Destino:** Etapa E101

#### documentos-21 · Ajustar proporção e densidade de /auditoria

- **Ajuste** · impacto médio · /auditoria
- **Problema:** Três margens de baixo somam com o espaço do layout e criam vão de cerca de 64px; o card Atividade por usuário fica antes da trilha; busca de 44px ao lado de filtros de 36px.
- **Usuário percebe:** A trilha só começa no meio da tela e aparecem 4 registros de 38.
- **Evidência:** `src/pages/AuditoriaPage.tsx:149` e 159, 186; `src/components/ui/data-table-toolbar.tsx:46` e 54; `src/components/auditoria/AtividadeUsuarioPanel.tsx:77`. Contagem: 3 margens duplicadas; tabela em y=479; linha de 65px
- **Correção sugerida:** Remover mb-6 da linha 149 e do card; passar className mb-0 à barra de busca. Busca da barra compartilhada de h-11 para h-9. Células com py-2: linha para 48px. Cabeçalho fixo.
- **Ressalva da conferência:** Só uma margem é duplicada: o mb-6 interno da barra de busca (24px a mais, vão de 48px e não 64px). Os mb-6 da linha 149 e do card substituem o space-y-6 e não somam: tirar da mudança, da contagem e das evidências. Mudança: className mb-0 na barra, busca de h-11 para h-9, células com py-2. Retirar cabeçalho fixo (o Table tem overflow-auto) e o arquivo AtividadeUsuarioPanel. Aceite: o cabeçalho da tabela começa antes de y=405 (hoje 431) com pelo menos 6 linhas visíveis. A barra é usada em cerca de 8 telas.
- **Destino:** Backlog

#### documentos-22 · Ajustar proporção e densidade de /governanca-dados

- **Ajuste** · impacto médio · /governanca-dados
- **Problema:** Linhas de 65px deixam 5 de 12 visíveis; prazo de retenção não fica alinhado à direita; a lupa está presa por medida fixa e fica cerca de 2px fora do centro.
- **Usuário percebe:** Rola para ver metade do inventário e não compara prazos de relance.
- **Evidência:** `src/pages/GovernancaDadosPage.tsx:396` e 525, 529. Contagem: 5 de 12 linhas visíveis; tabela em y=415
- **Correção sugerida:** Células com py-2: linha para 48px. Retenção com text-right tabular-nums no título e na célula. Lupa: envolver o campo num div relative e usar top-1/2 -translate-y-1/2. Ações com justify-end. Cabeçalho fixo.
- **Ressalva da conferência:** A lupa está cerca de 3 a 4px acima do centro, não 2. Com justify-end nas ações, pôr text-right também no título Ações. Retirar cabeçalho fixo ou definir max-h (o Table já tem overflow-auto).
- **Destino:** Backlog

#### documentos-23 · Ajustar proporção e densidade de /lgpd

- **Ajuste** · impacto médio · /lgpd
- **Problema:** Cinco indicadores em 2 colunas deixam 1 sozinho no celular; número de 18px com rótulo de 10px; Revogar tem 28px de altura; prazo legal aparece como vem do banco; total da trilha aparece como 22014.84, sem formato brasileiro.
- **Usuário percebe:** Lê data invertida e número com ponto no lugar da vírgula, e o botão Revogar é pequeno para clicar.
- **Evidência:** `src/pages/LGPDPage.tsx:336` e 362, 455, 539; `src/components/lgpd/TrilhaAcessoPiiTab.tsx:327`. Contagem: 5 indicadores, 2 botões de 28px, 1 data e 1 número sem formato
- **Correção sugerida:** Último indicador com col-span-2 md:col-span-1; número text-lg para text-data; rótulo 10px para text-caption; remover mb-6; botões h-7 para h-8; prazo legal em dd/mm/aaaa com o conversor de data local; total com toLocaleString('pt-BR').
- **Ressalva da conferência:** 22014.84 é artefato: a contagem real é inteira. Trocar por 'total da trilha sai sem separador de milhar' e tirar 'número com ponto no lugar da vírgula'. Retirar 'remover mb-6' (não soma; medido 24px até as abas). Data: usar formatDate de src/utils/format.ts, que converte AAAA-MM-DD sem erro de fuso.
- **Destino:** Backlog

#### documentos-24 · Pôr as telas de contratos no mesmo cabeçalho e recuo das demais

- **Padronização** · impacto médio · /contratos-gerados, /configuracoes/contratos-templates
- **Problema:** As duas páginas não usam PageLayout: título em outro peso, ícone solto e recuo próprio que soma com o do sistema. A de modelos se chama Modelos de Contrato na tela e Templates de Contrato no menu.
- **Usuário percebe:** Ao trocar de tela o título pula de lugar e muda de estilo; o nome do menu não bate com o da página.
- **Evidência:** `src/pages/ContratosGeradosPage.tsx:252` e 255; `src/pages/ContratoTemplatesPage.tsx:70` e 73; `src/components/layout/AppSidebar.tsx:242`. Contagem: 2 telas; título em x=303 e x=312 contra 280 nas outras
- **Destino:** Etapa E058

#### documentos-25 · Ajustar proporção e densidade de /contratos-gerados

- **Ajuste** · impacto médio · /contratos-gerados
- **Problema:** Números de 30px; dois filtros ativos em limão cheio ao mesmo tempo; Enviado e Assinado com o mesmo selo; ano com 2 dígitos.
- **Usuário percebe:** Os filtros parecem botões principais e não distingue contrato assinado de só enviado.
- **Evidência:** `src/pages/ContratosGeradosPage.tsx:276` e 313, 320, 62, 371. Contagem: 4 números de 30px; 10 botões de filtro em 2 fileiras
- **Correção sugerida:** text-3xl para text-data nos 4 indicadores, gap-3 para gap-4. Filtro ativo de default para secondary; período vira Select h-9 na mesma linha da busca. Assinado em success, Enviado em info. Datas em dd/MM/yyyy HH:mm.
- **Ressalva da conferência:** Incluir success e info no tipo de STATUS_META (linhas 56 a 59), que hoje só aceita 4 variantes. Passar os botões de status para h-9, igual à busca e ao novo seletor de período.
- **Destino:** Backlog

#### documentos-26 · Ajustar proporção e densidade de /configuracoes/contratos-templates

- **Ajuste** · impacto médio · /configuracoes/contratos-templates
- **Problema:** Dois painéis de acompanhamento vêm antes da biblioteca de modelos, que fica abaixo da dobra; o vazio de contratos vencendo gasta muito espaço; verde e âmbar fora das cores do sistema; carregando é só texto.
- **Usuário percebe:** Entra para editar um modelo e precisa rolar para encontrá-lo.
- **Evidência:** `src/pages/ContratoTemplatesPage.tsx:86` e 95, 104; `src/components/contratos/ContratosAssinaturaKPICard.tsx:63` e 71; `src/components/contratos/ContratosVencendoPanel.tsx:87`. Contagem: 2 painéis antes da lista; 4 usos de cor crua
- **Correção sugerida:** Pôr o card Biblioteca como primeiro bloco e os dois painéis depois. Vazio do painel de py-10 para py-6. emerald para text-success e amber para text-warning. Carregando com 3 Skeleton h-12. Nome do modelo com title.
- **Ressalva da conferência:** Mover 'Biblioteca como primeiro bloco' para propostas além do refinamento e tirar do problema, da contagem e do aceite. Manter: py-10 para py-6, cores para text-success e text-warning (inclusive ContratosVencendoPanel linha 182), 3 Skeleton h-12 e title no nome. Contagem: 5 linhas com cor crua. Aceite: rg 'emerald|amber' nos 2 componentes sem resultado; rg 'Carregando…' src/pages/ContratoTemplatesPage.tsx sem resultado. Dimensão: proporcao. Impacto B.
- **Destino:** Backlog

#### documentos-27 · Fazer os chips de categoria do gerador filtrarem de verdade

- **Correção** · impacto alto · /gerador-documentos
- **Problema:** Todos, Admissão e os outros chips têm cursor de clique e efeito de mouse, mas nenhuma ação e nenhum fica marcado. Os cards também são áreas clicáveis que o teclado não alcança.
- **Usuário percebe:** Clica em Admissão e nada acontece.
- **Evidência:** `src/pages/GeradorDocumentosPage.tsx:322` e 340. Contagem: 1 fileira de chips sem função; 6 áreas clicáveis em div
- **Correção sugerida:** Trocar os chips por Button size sm com estado de categoria, variante secondary no ativo e aria-pressed, filtrando os cards. Mover o clique do card para o botão Gerar Documento.
- **Ressalva da conferência:** Retirar a parte dos cards inacessíveis pelo teclado: o botão Gerar Documento dentro de cada card recebe foco e o Enter dispara o clique do card. Sai também 'Mover o clique do card', a evidência 340 e o 'com Tab' do aceite. Contagem: 8 chips sem função (os cards são 8, não 6). Aceite: clicar em Admissão mostra só Contrato de Trabalho e o chip fica com aria-pressed=true.
- **Destino:** Backlog

#### documentos-28 · Ajustar proporção e densidade de /gerador-documentos

- **Ajuste** · impacto médio · /gerador-documentos
- **Problema:** Cards da mesma fileira têm 208 e 192px e os botões ficam desalinhados; cada modelo tem ícone de uma cor e Recibo de Entrega usa o vermelho de erro; margem dupla acima da grade.
- **Usuário percebe:** A grade parece torta e o recibo parece um aviso de problema.
- **Evidência:** `src/pages/GeradorDocumentosPage.tsx:330` e 339, 70, 317. Contagem: 2 fileiras desiguais, 16px de diferença; 7 cores de ícone
- **Correção sugerida:** h-full no motion.div, h-full flex flex-col no Card e mt-auto na área do botão. Ícone único: bg-primary/10 text-primary, categoria só no selo. Título text-sm para text-heading, botão text-xs para text-control. Remover mb-6.
- **Ressalva da conferência:** Retirar 'margem dupla acima da grade', a evidência 317 e 'Remover mb-6': o vão medido é 24px, sem duplicação. Aceite só em 1366: em 1920 os cards já têm a mesma altura. Aplicar o ícone único também ao diálogo de geração, que usa o mesmo degradê.
- **Destino:** Backlog

#### documentos-29 · Usar a mesma cor no ícone do cabeçalho em todo o grupo

- **Padronização** · impacto baixo · /documentos, /auditoria, /lgpd, /governanca-dados, /comunicacao-interna
- **Problema:** Cada tela escolhe o próprio degradê: laranja, azul, esmeralda. As demais usam o limão padrão do PageLayout; a esmeralda nem é cor do sistema.
- **Usuário percebe:** A cor muda de tela para tela sem querer dizer nada.
- **Evidência:** `src/pages/DocumentosPage.tsx:282`; `src/pages/AuditoriaPage.tsx:135`; `src/pages/LGPDPage.tsx:255`; `src/pages/GovernancaDadosPage.tsx:368`; `src/pages/ComunicacaoInternaPage.tsx:304`. Contagem: 5 telas, 4 degradês diferentes
- **Correção sugerida:** Remover a propriedade gradient das 5 páginas e usar o padrão. Em /governanca-dados trocar também o ícone de text-white para text-primary-foreground.
- **Destino:** Backlog

#### documentos-30 · Explicar o que fazer quando o link de ciência é inválido

- **Correção** · impacto médio · /ciencia-medida/:token
- **Problema:** A tela mostra só Link de ciência inválido, sem próximo passo; a tela irmã de assinatura já orienta a conferir o endereço e pedir novo link ao RH.
- **Usuário percebe:** O colaborador abre o link no celular, vê um aviso vermelho e não sabe com quem falar.
- **Evidência:** `src/pages/CienciaMedidaPage.tsx:106` e 202; `src/pages/AssinarContratoPage.tsx:178`. Contagem: 1 tela; 3 mensagens de erro
- **Correção sugerida:** Usar o mesmo card centralizado de /assinar-contrato: ícone, Link inválido e Verifique se o endereço copiado está completo. Se o problema persistir, solicite um novo link ao RH. No erro de carregamento, botão Tentar novamente.
- **Ressalva da conferência:** São 4 mensagens de erro (linhas 106, 119, 128 e 130), não 3. As de link expirado e de muitas tentativas já orientam a pessoa: manter o texto e só usar o mesmo card. Tentar novamente apenas na de carregamento (linha 130).
- **Destino:** Backlog

#### documentos-31 · Igualar título e largura das telas públicas de assinatura e verificação

- **Padronização** · impacto baixo · /assinar-contrato/:token, /ciencia-medida/:token, /verificar-contrato, /verificar-contrato/:hash, /verificar-ciencia, /verificar-ciencia/:hash
- **Problema:** Verificação tem título de 30px; assinatura e ciência não têm título principal; larguras de 577 e 672px.
- **Usuário percebe:** Quem assina e depois confere o recibo sente que mudou de site.
- **Evidência:** `src/pages/VerificarContratoPage.tsx:81`; `src/pages/VerificarCienciaPage.tsx:98`; `src/pages/AssinarContratoPage.tsx:191`; `src/pages/CienciaMedidaPage.tsx:181`. Contagem: 6 rotas em 4 páginas; 2 títulos de 30px, 2 páginas sem h1
- **Correção sugerida:** Título em h1 com text-h1 (24px) nas 4 páginas. Largura única max-w-2xl nas 4.
- **Ressalva da conferência:** Largura de 576px, não 577. Em AssinarContrato são 4 estados com max-w-xl (linhas 140, 191, 215 e 313): trocar os 4 e garantir um h1 em cada estado com título.
- **Destino:** Backlog

### 9.16 Telas de saúde e segurança (30)

#### sst-1 · Sair do esqueleto infinito no Dashboard SST

- **Correção** · impacto alto · /admin/sst/dashboard
- **Problema:** A tela só testa isLoading || !data. Se a consulta falha ou volta vazia, os 8 blocos cinza ficam para sempre. Visto com dados cheios e com vazios, em 1366, 1920 e 375.
- **Usuário percebe:** A tela parece travada carregando e nunca diz o que houve.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:30` e 20. Contagem: 1 tela; 8 esqueletos permanentes; 0 tratamento de erro
- **Destino:** Etapa E110

#### sst-2 · Quebrar os botões do cabeçalho de /sst no celular

- **Correção** · impacto alto · /sst
- **Problema:** Os três botões ficam em uma fila sem quebra; em 375 passam 206px da tela.
- **Usuário percebe:** No celular, 'Registrar Incidente' some da tela.
- **Evidência:** `src/pages/SSTPage.tsx:162`. Contagem: 1 fila; 206px de estouro em 375
- **Destino:** Etapa E003

#### sst-3 · Rolar as 7 abas de /sst dentro da própria barra

- **Correção** · impacto alto · /sst
- **Problema:** A barra de abas é inline-flex sem rolagem própria; em 375 passa 311px, nas 7 abas.
- **Usuário percebe:** No celular, NRs, OS e LTCAT e Incidentes ficam fora da tela.
- **Evidência:** `src/pages/SSTPage.tsx:266`. Contagem: 7 abas; 311px de estouro em 375
- **Destino:** Etapa E002

#### sst-4 · Trocar os rótulos cortados da pizza de ASOs por legenda

- **Correção** · impacto médio · /sst
- **Problema:** O rótulo sai da pizza e é cortado pela borda do gráfico em 1366 e dos dois lados em 375; mostra o código cru (retorno_trabalho).
- **Usuário percebe:** Não dá para ler o tipo de exame no gráfico.
- **Evidência:** `src/components/sst/SSTExamesTab.tsx:59` e 58. Contagem: 1 gráfico; cortado em 1366 e 375
- **Correção sugerida:** label externo → legenda em lista (cor + nome em português + quantidade e %) em text-caption, ao lado da pizza e abaixo dela no celular
- **Ressalva da conferência:** Os nomes em português vêm do mapa único criado em sst-25: executar depois dele ou usar o mesmo mapa.
- **Destino:** Backlog

#### sst-5 · Segurar 'Novo agendamento' dentro do cartão em 375

- **Correção** · impacto médio · /admin/sst/agendamentos
- **Problema:** Título e botão dividem uma fila sem quebra; em 375 o botão passa 11px e encosta no título.
- **Usuário percebe:** O botão sai do cartão e a tela balança para o lado.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:285`. Contagem: 1 cabeçalho; 11px de estouro em 375
- **Correção sugerida:** flex flex-row items-center justify-between → acrescentar flex-wrap gap-4
- **Destino:** Backlog

#### sst-6 · Corrigir o diálogo de agendamento cortado em 375

- **Correção** · impacto alto · /admin/sst/agendamentos
- **Problema:** A fila 'Usar minha localização' + 'Buscar clínicas próximas' não quebra e alarga a grade: campos e botão ficam cortados à direita e o título fica sobre o X.
- **Usuário percebe:** No celular não dá para ver o fim dos campos nem o botão de busca.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:360`. Contagem: 1 diálogo; 2 botões na fila
- **Destino:** Etapa E037

#### sst-7 · Quebrar o cabeçalho de extintores e CAT no celular sem esmagar ícones

- **Correção** · impacto médio · /admin/sst/extintores, /admin/sst/cat
- **Problema:** Título e botão disputam uma fila: o título vai para 3 linhas, o ícone de 32/28px encolhe para ~10px e Novo Extintor passa 3px. Ícones dos KPIs também viram pontos.
- **Usuário percebe:** Cabeçalho espremido e ícones que parecem sujeira na tela.
- **Evidência:** `src/pages/AdminExtintoresPage.tsx:326` e 329, 444; `src/pages/AdminCatPage.tsx:254` e 257. Contagem: 2 telas; título em 3 linhas em 375
- **Destino:** Etapa E003

#### sst-8 · Trocar a tabela crua de CAT pela tabela padrão

- **Correção** · impacto médio · /admin/sst/cat
- **Problema:** A tabela é HTML cru, sem recuo entre colunas: em 375 os cabeçalhos colam (NúmeroColaboradorData) e a linha tem 33px, abaixo dos 44px.
- **Usuário percebe:** Colunas emendadas e linhas apertadas demais para acertar a ação.
- **Evidência:** `src/pages/AdminCatPage.tsx:434` e 437. Contagem: 1 tabela, 8 colunas; linha de 33px
- **Destino:** Retirado da lista: duplicado de comp-24, que cita AdminCatPage. Levar py-2 e whitespace-nowrap em Número, Data e Prazo

#### sst-9 · Manter as 3 ações da clínica em uma linha

- **Correção** · impacto alto · /admin/sst/clinicas
- **Problema:** A coluna Ações tem 128px (96px úteis) para 3 botões de 36px: a lixeira cai para baixo em toda linha, até em 1920, e a linha fica com 105px.
- **Usuário percebe:** Lixeira solta embaixo e só 2 clínicas visíveis.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:482` e 521. Contagem: 3 botões por linha; 3 de 3 linhas quebradas
- **Destino:** Etapa E031

#### sst-10 · Mostrar erro de carregamento em vez de lista vazia ou zerada

- **Correção** · impacto alto · /sst, /admin/sst/clinicas, /admin/sst/agendamentos, /admin/sst/aso, /epis, /admin/sst/epis, /admin/sst/extintores, /admin/sst/cat, /admin/sst/regimento, /exames · **só pelo código**
- **Problema:** Nenhuma das 10 páginas trata falha da consulta. Quando a busca falha, a lista cai no valor vazio e a tela afirma que não há registro. Em CAT, extintores e ASO isso esconde obrigação legal.
- **Usuário percebe:** 'Nenhuma CAT registrada' quando na verdade a internet ou o banco falhou.
- **Evidência:** `src/pages/AdminCatPage.tsx:144`; `src/pages/AdminExtintoresPage.tsx:164`; `src/pages/AdminRegimentoInternoPage.tsx:124`; `src/pages/EPIsPage.tsx:72` e 78; `src/pages/ExamesPage.tsx:57`; `src/pages/AdminClinicasPartnersPage.tsx:70`. Contagem: 0 uso de isError nas 10 páginas
- **Destino:** Etapa E108

#### sst-11 · Dar ação ao vazio e esqueleto ao carregamento

- **Padronização** · impacto médio · /admin/sst/clinicas, /admin/sst/agendamentos, /admin/sst/aso, /admin/sst/epis, /admin/sst/extintores, /admin/sst/cat, /admin/sst/regimento
- **Problema:** O vazio é uma frase solta sem próximo passo, ora no centro, ora à esquerda. Seis telas carregam com o texto 'Carregando...' e a tela pula quando os dados chegam.
- **Usuário percebe:** Tela nova parece quebrada: uma frase e nenhum botão para começar.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:470` e 466; `src/pages/AdminAgendamentoExamesPage.tsx:441`; `src/pages/AdminAsoWorkflowPage.tsx:284`; `src/pages/AdminEpisFichasPage.tsx:393`; `src/pages/AdminExtintoresPage.tsx:461` e 459; `src/pages/AdminCatPage.tsx:431`; `src/pages/AdminRegimentoInternoPage.tsx:498`. Contagem: 7 vazios sem ação
- **Destino:** Etapa E121

#### sst-12 · Remover a margem dupla e o limite de largura das páginas

- **Padronização** · impacto médio · /admin/sst/dashboard, /admin/sst/aso, /admin/sst/epis, /admin/sst/extintores, /admin/sst/cat, /admin/sst/regimento
- **Problema:** O conteúdo principal já tem 24px (p-page) e a página soma mais 24px: 1014px úteis em vez de 1062 em 1366, e 279 em vez de 327 em 375. As 3 com container ainda param em ~1352px e perdem 132px de cada lado em 1920.
- **Usuário percebe:** Telas do mesmo módulo mudam de margem; no celular o conteúdo fica espremido.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:46`; `src/pages/AdminAsoWorkflowPage.tsx:163`; `src/pages/AdminExtintoresPage.tsx:325`; `src/pages/AdminEpisFichasPage.tsx:244`; `src/pages/AdminCatPage.tsx:253`; `src/pages/AdminRegimentoInternoPage.tsx:305`. Contagem: 6 páginas; 3 com container (o dashboard também na linha 32)
- **Destino:** Etapa E058

#### sst-13 · Padronizar título de página e número de KPI

- **Padronização** · impacto médio · /admin/sst/dashboard, /admin/sst/clinicas, /admin/sst/agendamentos, /admin/sst/aso, /admin/sst/epis, /admin/sst/extintores, /admin/sst/cat, /admin/sst/regimento
- **Problema:** Título vai de 24 a 30px e o número do KPI de 24 a 30px (48px na conformidade). O número compete com o título e com a lista.
- **Usuário percebe:** Cada tela do módulo parece de um sistema diferente.
- **Evidência:** `src/pages/AdminSstDashboardPage.tsx:48` e 60; `src/pages/AdminAsoWorkflowPage.tsx:166` e 179; `src/pages/AdminExtintoresPage.tsx:328`; `src/pages/AdminCatPage.tsx:256`; `src/pages/AdminClinicasPartnersPage.tsx:211`; `src/pages/AdminAgendamentoExamesPage.tsx:255`; `src/pages/AdminEpisFichasPage.tsx:260`; `src/pages/AdminRegimentoInternoPage.tsx:365`. Contagem: 8 telas com texto de 30px ou mais
- **Destino:** Etapa E058

#### sst-14 · Alinhar busca, filtros e botão de criar em /epis e /exames

- **Correção** · impacto médio · /epis, /exames
- **Problema:** A barra não ocupa a largura (busca com 225px e dica cortada), tem margem inferior própria que joga o botão 12px abaixo e campos de 44px ao lado de botão de 32px. Em 375 o ícone de filtro fica sozinho em uma linha.
- **Usuário percebe:** 'Buscar por colaborador ou n' cortado e botão Novo torto ao lado dos campos.
- **Evidência:** `src/pages/EPIsPage.tsx:257` e 278; `src/pages/ExamesPage.tsx:219` e 226; `src/components/exames/ExameFormDialog.tsx:98`; `src/components/ui/data-table-toolbar.tsx:46` e 54. Contagem: 2 telas; busca 225px; desnível 12px; alturas 32 e 44px
- **Correção sugerida:** DataTableToolbar recebe className='flex-1 w-full mb-0' nas duas telas; campos h-11 → h-11 md:h-9; botão size sm (h-8) → padrão h-9; em 375, busca e filtro na mesma linha
- **Ressalva da conferência:** A dica cortada só ocorre em /exames ('Buscar EPI...' cabe). Falta na mudança o que põe filtro e busca na mesma linha em 375: na barra, 'flex flex-col md:flex-row' → 'flex flex-row', com a busca flex-1 min-w-0 e o grupo de filtros w-auto. data-table-toolbar é compartilhado: a troca de altura vale para todas as telas que o usam.
- **Destino:** Backlog

#### sst-15 · Ajustar proporção e densidade de /sst

- **Ajuste** · impacto alto · /sst
- **Problema:** KPIs de 154px com ícones de 48px, cartão de índice e gráficos empurram a tabela para y=903: 0 de 11 linhas em 1366. Em 375 o 5º KPI fica órfão. Dois botões em destaque (limão e degradê vermelho-laranja) disputam a atenção.
- **Usuário percebe:** Precisa rolar a tela toda para achar quem está com exame vencido.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:54` e 65, 82; `src/pages/SSTPage.tsx:171` e 245; `src/components/sst/GerarPgrButton.tsx:80`; `src/components/sst/SSTEPIsTab.tsx:39` e 115. Contagem: 0/11 linhas em 1366; KPI 154px; 2 botões em destaque
- **Destino:** Etapa E106

#### sst-16 · Ajustar proporção e densidade de /exames

- **Ajuste** · impacto alto · /exames
- **Problema:** O gráfico lateral tem 224px de altura e reserva 25% da largura ao longo de 1067px de tabela: 843px mortos. A tabela espremida quebra nome, tipo, resultado e médico (3 linhas): linha de 81px, 4 de 11 visíveis. A barra 'Retorno' usa a cor do trilho e não aparece.
- **Usuário percebe:** Metade da tela vazia à direita e a lista toda quebrada à esquerda.
- **Evidência:** `src/pages/ExamesPage.tsx:218`; `src/components/exames/ExameTable.tsx:105` e 127; `src/components/exames/ExameTipoChart.tsx:18`. Contagem: 4/11 linhas em 1366; 843px mortos; linha 81px
- **Destino:** Etapa E098

#### sst-17 · Ajustar proporção e densidade de /epis

- **Ajuste** · impacto médio · /epis
- **Problema:** Cartão lateral de 174px ao lado de 609px de tabela (435px mortos). Linha de 86px porque CA e estoque quebram. O selo escreve 'CA' antes de um valor que já traz CA. Estoque e quantidade à esquerda; ações de 28px.
- **Usuário percebe:** 'CA CA 34567' em duas linhas e estoque difícil de comparar.
- **Evidência:** `src/pages/EPIsPage.tsx:255`; `src/components/epis/EpiCatalogoTable.tsx:70` e 49, 114; `src/components/epis/EpiEntregasTable.tsx:109`. Contagem: 3/5 linhas em 1366; linha 86px; 435px mortos
- **Correção sugerida:** lg:grid-cols-4 → tabela em largura total com o gráfico abaixo; selo tira o prefixo CA repetido e usa whitespace-nowrap; Estoque e Qtd → text-right tabular-nums whitespace-nowrap; h-7 w-7 → h-8 w-8; TableCell py-2; cartões de KPI com h-full
- **Ressalva da conferência:** Remover do problema, da mudança, do aceite e de usuario_percebe tudo sobre 'CA CA'; usuario_percebe: 'Quantidade e unidade em duas linhas e estoque difícil de comparar'. Os 435px sem uso são estimativa: o gráfico saiu vazio pelo dado fictício e cresce com até 9 categorias. Manter whitespace-nowrap no selo do CA. Aceite: linha até 56px, ao menos 4 de 5 visíveis em 1366 (5 com sst-14 aplicado), Estoque e Qtd à direita.
- **Destino:** Backlog

#### sst-18 · Ajustar proporção e densidade de /admin/sst/cat

- **Ajuste** · impacto médio · /admin/sst/cat
- **Problema:** Em 6 colunas, 2 títulos quebram e os números ficam em alturas diferentes (y=254 e 274); em tablet, 4 colunas deixam 2 cartões órfãos. O formulário mantém 2 colunas em 375 e corta a data do acidente.
- **Usuário percebe:** Números desalinhados na fila e data cortada no celular.
- **Evidência:** `src/pages/AdminCatPage.tsx:414` e 281. Contagem: 6 KPIs, 2 desalinhados em 20px
- **Correção sugerida:** md:grid-cols-4 → md:grid-cols-3; título do KPI em text-caption com altura mínima de 2 linhas e número na base (flex-col justify-between h-full); formulário grid-cols-2 → grid-cols-1 sm:grid-cols-2
- **Ressalva da conferência:** A data cortada depende do idioma do navegador do robô (mm/dd/yyyy com AM/PM): escrever 'campo de data e hora sem folga em 158px, ícone do calendário some'. Aceite: em 375 o formulário tem 1 coluna.
- **Destino:** Backlog

#### sst-19 · Ajustar proporção de /admin/sst/regimento

- **Ajuste** · impacto médio · /admin/sst/regimento
- **Problema:** 'Notificar pendentes' dentro de um KPI estica a fila para 154px e deixa ~40px mortos nos outros 3. O nome do documento vigente tem 18px ao lado de números de 30px e é cortado sem dica; o título da versão também.
- **Usuário percebe:** Três cartões meio vazios e título 'Demonstração — …' sem como ler o resto.
- **Evidência:** `src/pages/AdminRegimentoInternoPage.tsx:387` e 354, 504. Contagem: 4 KPIs; fila de 154px
- **Correção sugerida:** botão sai do KPI → cabeçalho do cartão de pendentes (outline, h-9); KPIs em até 114px e grid-cols-2 no celular; títulos truncados com title; título da versão → text-body font-medium
- **Ressalva da conferência:** O título cortado foi visto em 375; em 1366 o título fictício cabe. 'Notificar pendentes' vai ao lado de 'Exportar CSV': os dois com a mesma altura (h-9) e o cabeçalho com flex-wrap, pois em 375 ele já está apertado. O selo da versão (v12) no KPI Vigente deve ficar na mesma linha do título para respeitar os 114px.
- **Destino:** Backlog

#### sst-20 · Ajustar proporção de /admin/sst/extintores

- **Ajuste** · impacto baixo · /admin/sst/extintores
- **Problema:** 2 dos 6 rótulos quebram e os cartões ficam com 96 e 108px, com conteúdo colado no topo. Situação mostrada em maiúsculas cruas.
- **Usuário percebe:** Fila de cartões irregular.
- **Evidência:** `src/pages/AdminExtintoresPage.tsx:439` e 442, 487. Contagem: 6 KPIs, 2 alturas
- **Correção sugerida:** gap-3 → gap-4; CardContent pt-4 → p-4 h-full flex-col justify-between; rótulo com altura mínima de 2 linhas; Capacidade text-right tabular-nums e Ações text-right
- **Ressalva da conferência:** Problema: 'o conteúdo tem 96 ou 108px: 2 dos 6 números ficam 12px mais baixos'. usuario_percebe: 'Números desalinhados na fila'. Falta na mudança a situação: ATIVO → Ativo, VENCIDO → Vencido, MANUTENCAO → Em manutenção. Aceite: os 6 números com o mesmo y e nenhum status em maiúsculas (a altura igual já passa hoje). A parte do status é só pelo código: a lista estava vazia na captura.
- **Destino:** Backlog

#### sst-21 · Ajustar busca e KPIs de /admin/sst/clinicas

- **Ajuste** · impacto médio · /admin/sst/clinicas
- **Problema:** A lupa fica solta fora do campo e encolhe em 375; Nova clínica está 3px fora da linha dos campos; 4 KPIs empilhados tomam ~500px no celular; CNPJ sem máscara.
- **Usuário percebe:** Lupa perdida na tela e CNPJ difícil de conferir.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:243` e 492. Contagem: 1 busca; 4 KPIs; 1 coluna de CNPJ
- **Correção sugerida:** lupa → dentro do campo (absolute left-3, input pl-10); busca, filtro e botão com h-9 e items-center; KPIs grid gap-4 → grid-cols-2 md:grid-cols-4; {c.cnpj} → formatCNPJ(c.cnpj) whitespace-nowrap
- **Destino:** Backlog

#### sst-22 · Manter Salvar visível nos formulários longos

- **Correção** · impacto alto · /admin/sst/clinicas, /admin/sst/cat
- **Problema:** Em 1366x768 a janela mostra 691px, mas o conteúdo tem 1131px (clínica) e 813px (CAT). O rodapé rola junto e some. Em 375 a clínica chega a 1699px.
- **Usuário percebe:** Abre o cadastro e não acha o botão Salvar.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:268` e 450; `src/pages/AdminCatPage.tsx:271`. Contagem: 2 diálogos
- **Correção sugerida:** DialogContent com overflow-y-auto → flex flex-col max-h-[90vh]; corpo com overflow-y-auto flex-1; rodapé fixo com border-t e pt-4
- **Ressalva da conferência:** Em CAT o botão chama 'Registrar CAT' e fica dentro do &lt;form>: o flex-col com rolagem vai no form, para o rodapé continuar enviando. Aceite: Cancelar e Salvar/Registrar CAT visíveis ao abrir.
- **Destino:** Backlog

#### sst-23 · Não afirmar '100% Adequado / ESTÁVEL' sem ASO

- **Correção** · impacto alto · /sst
- **Problema:** Com 0 ASO o índice vira 100% por padrão. O selo ESTÁVEL é texto fixo: aparece também com vencidos.
- **Usuário percebe:** Empresa sem nenhum exame aparece como 100% em dia.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:42` e 110. Contagem: 1 indicador; 1 selo fixo
- **Destino:** Etapa E111

#### sst-24 · Tirar os segundos das datas

- **Padronização** · impacto baixo · /admin/sst/agendamentos, /admin/sst/epis, /admin/sst/cat, /admin/sst/regimento
- **Problema:** toLocaleString sem opções mostra '12/03/2026, 14:30:00'. Os segundos alargam a coluna e não servem para nada.
- **Usuário percebe:** Data comprida e difícil de ler de relance.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:475`; `src/pages/AdminEpisFichasPage.tsx:403`; `src/pages/AdminCatPage.tsx:455` e 461; `src/pages/AdminRegimentoInternoPage.tsx:477`. Contagem: 5 pontos nas listas + 1 no diálogo de agendamentos (linha 530)
- **Correção sugerida:** toLocaleString('pt-BR') → toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) com tabular-nums whitespace-nowrap
- **Ressalva da conferência:** dateStyle 'short' em pt-BR mantém o ano com 4 dígitos: ok com o padrão dd/mm/aaaa. Exceção do aceite: linha 418 do regimento (CSV).
- **Destino:** Backlog

#### sst-25 · Traduzir códigos crus de tipo, categoria e situação

- **Correção** · impacto médio · /sst, /admin/sst/aso, /admin/sst/clinicas, /epis, /admin/sst/regimento, /exames
- **Problema:** Telas exibem o valor do banco: periodico, retorno_trabalho, ativo, PUBLICADO. Na aba Exames de /sst nem há mapa de nomes. Em /exames, tipo fora do mapa some do gráfico e a soma fica em 81%.
- **Usuário percebe:** Lê 'retorno_trabalho' em vez de 'Retorno ao trabalho'.
- **Evidência:** `src/components/sst/SSTExamesTab.tsx:122`; `src/pages/AdminAsoWorkflowPage.tsx:261`; `src/pages/AdminClinicasPartnersPage.tsx:519`; `src/components/epis/EpiCatalogoTable.tsx:89`; `src/components/exames/ExameTable.tsx:110`; `src/components/exames/ExameTipoChart.tsx:29`. Contagem: 6 telas
- **Destino:** Etapa E143

#### sst-26 · Trocar cores soltas por tokens de estado

- **Padronização** · impacto médio · /sst, /admin/sst/dashboard, /admin/sst/extintores
- **Problema:** Verde, âmbar, azul e laranja diretos da paleta convivem com success, warning e info do sistema; em /sst são degradês por KPI, sem relação com o estado.
- **Usuário percebe:** Muita cor na tela e nenhuma indica o que é urgente.
- **Evidência:** `src/components/sst/SSTKPIs.tsx:45`; `src/pages/AdminSstDashboardPage.tsx:117`; `src/pages/AdminExtintoresPage.tsx:317`. Contagem: 5 degradês em SSTKPIs (45–49), 2 cores no dashboard (117–118), 4 em extintores
- **Destino:** Retirado da lista: duplicado de cor-37 (indicadores de SST) e cor-42 (Dashboard SST e Extintores)

#### sst-27 · Trocar emojis por ícones do sistema

- **Padronização** · impacto baixo · /sst, /admin/sst/regimento, /exames
- **Problema:** As 7 abas de /sst usam emoji colorido como ícone; regimento comemora com emoji e exames marca vencido com emoji de alerta. O desenho muda por aparelho e ignora o tema.
- **Usuário percebe:** Abas com aparência de mensagem de celular no meio do sistema.
- **Evidência:** `src/pages/SSTPage.tsx:268`; `src/pages/AdminRegimentoInternoPage.tsx:445`; `src/components/exames/ExameTable.tsx:119`. Contagem: 7 abas + 2 textos
- **Destino:** Retirado da lista: duplicado de comp-58 e comp-62

#### sst-28 · Dar rótulo aos campos que só têm dica

- **Correção** · impacto médio · /admin/sst/clinicas, /admin/sst/aso, /admin/sst/epis, /admin/sst/regimento, /epis, /exames
- **Problema:** Filtros, buscas, título e conteúdo do regimento e Descrição/CA da ficha não têm rótulo. A dica some ao digitar e o leitor de tela não anuncia o campo.
- **Usuário percebe:** Depois de preencher, não sabe mais o que é cada campo.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:251`; `src/pages/AdminAsoWorkflowPage.tsx:221`; `src/pages/AdminEpisFichasPage.tsx:340` e 346; `src/pages/AdminRegimentoInternoPage.tsx:327` e 332; `src/components/ui/data-table-toolbar.tsx:51`. Contagem: 6 telas; 2 campos sem rótulo medidos em clínicas e 2 em fichas
- **Destino:** Retirado da lista: duplicado de aces-20, aces-15, aces-16 e aces-17

#### sst-29 · Devolver o foco ao fechar a edição de exame

- **Correção** · impacto baixo · /exames · **só pelo código**
- **Problema:** O diálogo de edição abre por estado, sem gatilho; ao fechar, o foco cai no corpo da página (medido).
- **Usuário percebe:** Quem usa teclado volta ao topo da página a cada edição.
- **Evidência:** `src/pages/ExamesPage.tsx:279`. Contagem: 1 diálogo
- **Destino:** Etapa E128

#### sst-30 · Deixar um só botão primário no diálogo de agendamento e trocar jargão

- **Ajuste** · impacto baixo · /admin/sst/agendamentos, /admin/sst/clinicas, /admin/sst/regimento
- **Problema:** 'Buscar clínicas próximas' e 'Confirmar agendamento' são ambos primários. Textos usam jargão: Haversine, partners, HTML permitido.
- **Usuário percebe:** Não sabe qual botão conclui nem o que é 'Haversine'.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:245` e 364; `src/pages/AdminClinicasPartnersPage.tsx:201`; `src/pages/AdminRegimentoInternoPage.tsx:332`. Contagem: 2 primários; 3 textos
- **Correção sugerida:** Buscar clínicas próximas → variant secondary; 'Busca por geolocalização (Haversine)…' → 'Encontre a clínica credenciada mais próxima'; 'Rede de partners' → 'Rede de clínicas credenciadas'; 'Conteúdo (HTML permitido)' → rótulo 'Conteúdo do regimento' com ajuda 'Aceita formatação em HTML'
- **Ressalva da conferência:** Tirar o regimento (rota, evidência e texto 'HTML permitido'): repete sst-28. Contagem: 2 primários e 2 textos, em 2 telas. Aceite: grep -E 'Haversine|partners para' nas 2 páginas = 0.
- **Destino:** Backlog

### 9.17 Telas de talentos (35)

#### talentos-1 · Mostrar a coluna Ações inteira nas tabelas de Premiações em 1366

- **Correção** · impacto alto · /premiacoes
- **Problema:** A coluna lateral de no mínimo 212px entra já em 1280px e deixa cerca de 834px para tabelas com largura mínima de 906px (Campanhas) e 893px (Pagamentos). A coluna Ações fica cortada e o menu de três pontos sai da vista.
- **Usuário percebe:** Os botões 'Revisar', 'Excluir rascunho' e 'Ver campanha' aparecem cortados na borda.
- **Evidência:** `src/pages/PremiacoesPage.tsx:761`; `src/components/premiacoes/PagamentosTab.tsx:367`; `src/components/premiacoes/CampanhaTabela.tsx:494`; `src/components/premiacoes/PagamentosTabela.tsx:179`. Contagem: 2 tabelas (Campanhas e Pagamentos)
- **Destino:** Etapa E028

#### talentos-2 · Mostrar o menu de ações na tabela Todos os Ciclos em 1366

- **Correção** · impacto alto · /avaliacao
- **Problema:** Em 1366 a tabela passa 39px da caixa e a coluna Ações fica fora da vista. A coluna Descrição já está espremida a uma palavra ('Registro…'). Com nome longo o excesso sobe para 259px, porque o nome tem truncate sem largura máxima.
- **Usuário percebe:** O cabeçalho aparece como 'AÇ' cortado e não há menu nas linhas.
- **Evidência:** `src/components/avaliacao/TodosCiclosTable.tsx:296` e 293, 246. Contagem: 6 linhas sem menu visível
- **Correção sugerida:** Cabeçalho e célula de Descrição: acrescentar hidden 2xl:table-cell. Nome do ciclo: acrescentar block max-w-[320px] e title={c.nome} ao truncate que já existe.
- **Ressalva da conferência:** Mudança: ao esconder Descrição abaixo de 1536px, levar o texto dela para o title do nome do ciclo, para a informação continuar acessível.
- **Destino:** Backlog

#### talentos-3 · Caber a tabela de Processos do Recrutamento em 1366

- **Correção** · impacto alto · /recrutamento
- **Problema:** A tabela tem largura mínima de 1120px em 1060px úteis. Rola 60px, corta o botão 'Ver perfil' e esconde o menu ⋮.
- **Usuário percebe:** O último botão da linha aparece pela metade e o menu some.
- **Evidência:** `src/components/recrutamento/TabelaCandidatos.tsx:77` e 403. Contagem: 1 tabela, todas as linhas
- **Destino:** Etapa E032

#### talentos-4 · Impedir que a barra do Pipeline corte o filtro de vagas em 1366

- **Correção** · impacto alto · /recrutamento
- **Problema:** A partir de 768px as abas, a busca de 320px e o filtro de 256px dividem uma linha. Em 1366 isso passa 63px da área útil.
- **Usuário percebe:** O filtro 'Todas as Vagas' aparece cortado na borda, sem a seta.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:620` e 650, 651, 679. Contagem: 63px de excesso
- **Destino:** Etapa E033

#### talentos-5 · Conter as abas do Recrutamento na tela do celular

- **Correção** · impacto alto · /recrutamento
- **Problema:** A lista de abas tem rolagem própria, mas o elemento que a envolve cresce com o conteúdo porque o pai usa items-start. Em 375 passa 198px e a página inteira rola de lado.
- **Usuário percebe:** A tela desliza para o lado e as abas Processos e Analytics ficam fora da vista.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:620` e 637. Contagem: 198px de excesso em 375
- **Destino:** Etapa E002

#### talentos-6 · Deixar legível o selo de anos de experiência no tema escuro

- **Correção** · impacto alto · /recrutamento
- **Problema:** O selo usa fundo claro fixo com o texto claro do tema escuro. Contraste medido: 1,29:1, quando o mínimo é 4,5:1.
- **Usuário percebe:** A coluna Experiência mostra um retângulo claro sem texto.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:814`. Contagem: 1 ponto, em todas as linhas da aba Candidatos
- **Destino:** Etapa E005

#### talentos-7 · Exibir sempre os botões de ação das linhas

- **Padronização** · impacto alto · /recrutamento, /premiacoes
- **Problema:** Os botões só aparecem ao passar o mouse na linha. No toque e no teclado continuam invisíveis.
- **Usuário percebe:** A coluna Ações ou Auditoria parece vazia.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:834` e 847, 857; `src/components/premiacoes/PainelAuditoriaRoi.tsx:219`; `src/components/premiacoes/CampaignWizard.tsx:231`. Contagem: 5 botões em 3 arquivos
- **Destino:** Etapa E132

#### talentos-8 · Colocar editar e excluir lado a lado em Movimentações

- **Correção** · impacto alto · /movimentacoes
- **Problema:** A coluna Ações tem 96px, menos 32px de respiro: sobram 64px para dois botões de 36px. Eles empilham e cada linha fica com 105px.
- **Usuário percebe:** Lixeira embaixo do lápis e linhas muito altas; cabem no máximo 4 registros na tela.
- **Evidência:** `src/pages/MovimentacoesPage.tsx:594` e 604, 772. Contagem: 2 tabelas, 7 linhas
- **Destino:** Etapa E029

#### talentos-9 · Ajustar datas, salário e espaçamento de /movimentacoes

- **Ajuste** · impacto médio · /movimentacoes
- **Problema:** A data sai crua do banco (2026-10-24), embora o formulário mostre 24/10/2026, e quebra em duas linhas com nome longo. O salário fica à esquerda e sem centavos (R$ 4.370). As abas ficam a 8px do card.
- **Usuário percebe:** Datas em formato estrangeiro e valores difíceis de comparar na coluna.
- **Evidência:** `src/pages/MovimentacoesPage.tsx:603` e 784, 782, 770, 480. Contagem: 2 colunas de data, 1 de salário, 2 abas
- **Correção sugerida:** Data: {t.data_vigencia} → {formatDate(t.data_vigencia)} de @/utils/format, com whitespace-nowrap tabular-nums. Salário: formatCurrency de @/utils/format, com text-right tabular-nums no título e na célula. TabsContent: acrescentar mt-4.
- **Ressalva da conferência:** Mudança: importar formatDate e formatCurrency de src/utils/format.ts, porque a página ainda não os usa. O mt-4 vale também para o TabsContent de promoções.
- **Destino:** Backlog

#### talentos-10 · Eliminar o buraco no meio de Medidas Disciplinares sem registros

- **Correção** · impacto alto · /medidas-disciplinares
- **Problema:** Sem medidas, a Linha do Tempo não desenha nada, mas a coluna de dois terços continua reservada. Sobra um retângulo vazio de 708x297px em 1366 (cerca de 1077x297px em 1920) e a lista começa em y=842, fora da primeira tela.
- **Usuário percebe:** Um grande vazio preto no centro, como se algo não tivesse carregado.
- **Evidência:** `src/pages/MedidasDisciplinaresPage.tsx:211` e 212; `src/components/medidas-disciplinares/MedidasTimeline.tsx:41`. Contagem: 1 bloco
- **Destino:** Etapa E035

#### talentos-11 · Ajustar proporção e densidade de /medidas-disciplinares

- **Ajuste** · impacto médio · /medidas-disciplinares
- **Problema:** O botão Nova Medida tem 32px ao lado de campos de 44px e fica 12px abaixo deles, por causa da margem inferior da barra. A escala de progressão são 4 barras coloridas sem nome. As colunas do quadro têm 520px fixos, com 465px vazios.
- **Usuário percebe:** Botão desalinhado da busca, legenda de cores que não se explica e quadro com colunas altas e vazias.
- **Evidência:** `src/pages/MedidasDisciplinaresPage.tsx:233`; `src/components/ui/data-table-toolbar.tsx:46` e 54; `src/components/medidas-disciplinares/MedidasGravityScale.tsx:70`; `src/components/medidas-disciplinares/MedidasKanban.tsx:138`. Contagem: 3 ajustes
- **Correção sugerida:** Barra: passar className="mb-0" ao DataTableToolbar e h-11 ao botão Nova Medida. Escala: escrever o nome do nível sob cada barra em text-caption. Quadro: h-[520px] → max-h-[520px] min-h-[160px].
- **Ressalva da conferência:** Mudança: no ScrollArea, max-h só na raiz não gera rolagem, porque o viewport usa h-full. Aplicar também [&>[data-radix-scroll-area-viewport]]:max-h-[520px]. Na escala, os quatro nomes com setas não cabem em cerca de 288px: usar grid grid-cols-4 gap-1 com text-caption centralizado, sem as setas. Passar mb-0 pelo className de DataTableToolbar só nesta página, sem alterar o componente compartilhado.
- **Destino:** Backlog

#### talentos-12 · Esconder números zerados quando a análise de reincidência falha

- **Correção** · impacto alto · /medidas-disciplinares/analytics
- **Problema:** Com erro de carga, a tela mostra 'Não foi possível carregar a análise' e, logo abaixo, seis KPIs com 0, três blocos 'Sem medidas aplicadas no período' e o mapa vazio. O zero vem de resumo?.x ?? 0.
- **Usuário percebe:** Parece que não há medidas, quando na verdade o sistema não conseguiu consultar.
- **Evidência:** `src/pages/MedidasAnalyticsPage.tsx:355` e 388, 436. Contagem: 6 KPIs, 3 blocos e 1 mapa falsos
- **Correção sugerida:** Envolver tudo de cards-resumo até o mapa mensal em {!isError && !periodoInvalido && (...)}. No erro ficam só os filtros e a mensagem.
- **Destino:** Backlog

#### talentos-13 · Trocar o ícone de adicionar no botão Tentar novamente

- **Padronização** · impacto baixo · /medidas-disciplinares/analytics
- **Problema:** O componente de estado vazio põe sempre o ícone + na ação principal, até em 'Tentar novamente' e 'Limpar busca'.
- **Usuário percebe:** Um botão '+ Tentar novamente', que sugere criar algo.
- **Evidência:** `src/components/ui/empty-state.tsx:46`; `src/pages/MedidasAnalyticsPage.tsx:360`. Contagem: 1 componente compartilhado
- **Destino:** Retirado da lista: duplicado de esta-20

#### talentos-14 · Ajustar proporção e densidade de /medidas-disciplinares/analytics

- **Ajuste** · impacto médio · /medidas-disciplinares/analytics
- **Problema:** A mensagem de erro ou vazio ocupa 362px e empurra o conteúdo para y=667. A legenda diz 'quanto mais escura a célula', mas a cor varia pela opacidade do vermelho e no tema escuro o valor maior fica mais vivo, não mais escuro.
- **Usuário percebe:** Precisa rolar para ver qualquer número e a legenda não combina com o que vê.
- **Evidência:** `src/components/ui/empty-state.tsx:31`; `src/pages/MedidasAnalyticsPage.tsx:610` e 591. Contagem: 4 mensagens de estado e 1 legenda
- **Correção sugerida:** Nos 4 EmptyState desta página, className mb-6 → py-8 mb-6. Legenda: 'Quanto mais escura a célula' → 'Quanto mais forte o vermelho', em text-caption. Tabela do mapa: acrescentar w-full e células w-12 → w-full min-w-12.
- **Ressalva da conferência:** Aceite: com py-8 a mensagem mede cerca de 263px, então trocar 'até 240px' por 'até 270px'. Mudança: aplicar o className aos 4 EmptyState da página (linhas 342, 351, 361 e 383), não ao componente compartilhado.
- **Destino:** Backlog

#### talentos-15 · Avisar quando a lista falha em vez de mostrar vazio

- **Correção** · impacto alto · /medidas-disciplinares, /movimentacoes, /recrutamento · **só pelo código**
- **Problema:** As consultas de medidas, transferências, promoções e candidatos só tratam o carregamento. Se a busca falhar, a lista vira [] e a tela diz que não há registros.
- **Usuário percebe:** Numa falha de conexão, parece que os registros sumiram.
- **Evidência:** `src/pages/MedidasDisciplinaresPage.tsx:64`; `src/pages/MovimentacoesPage.tsx:123` e 139; `src/pages/RecrutamentoPage.tsx:788`. Contagem: 4 listas em 3 telas
- **Destino:** Etapa E108

#### talentos-16 · Orientar o usuário nas listas vazias

- **Padronização** · impacto médio · /movimentacoes, /medidas-disciplinares, /recrutamento
- **Problema:** Movimentações mostra só 'Nenhuma transferência'. Medidas sugere usar filtros mesmo sem filtro e não oferece botão. A aba Candidatos não mostra mensagem nenhuma: ficam só os títulos das colunas.
- **Usuário percebe:** Tela sem registro e sem indicação do próximo passo.
- **Evidência:** `src/pages/MovimentacoesPage.tsx:627` e 808; `src/components/medidas-disciplinares/MedidasTable.tsx:377`; `src/pages/RecrutamentoPage.tsx:788`. Contagem: 4 listas
- **Destino:** Etapa E121

#### talentos-17 · Mostrar o nome completo das abas em 1366

- **Correção** · impacto médio · /avaliacao, /premiacoes
- **Problema:** As abas dividem a barra em partes iguais (7 e 4). As curtas sobram e as longas são cortadas: 'Metas &…', 'Feedba…', 'Compe…' e 'Simulador …'.
- **Usuário percebe:** Precisa adivinhar o nome da aba.
- **Evidência:** `src/pages/AvaliacaoPage.tsx:1187` e 116; `src/pages/PremiacoesPage.tsx:432` e 106. Contagem: 4 abas cortadas de 11
- **Correção sugerida:** listClassName: lg:grid lg:grid-cols-N → 2xl:grid 2xl:grid-cols-N (abaixo disso já é flex). CLASSE_ABA: lg:w-full → lg:flex-auto 2xl:w-full e px-2.5 → px-2. Não tocar em containerClassName nem CLASSE_ABA_TEXTO, que são âncoras protegidas em /avaliacao.
- **Ressalva da conferência:** Mudança: acrescentar lg:min-w-0 à classe da aba, para que entre 1024 e 1280 ela encolha com reticências em vez de vazar do contêiner protegido (lg:overflow-visible). Não alterar as âncoras de docs/protegido/desempenho-layout.baseline.json.
- **Destino:** Backlog

#### talentos-18 · Reposicionar o marcador da aba ativa quando a largura muda

- **Correção** · impacto médio · /avaliacao, /premiacoes
- **Problema:** O marcador da aba só recalcula a posição ao clicar ou rolar. Quando a largura da janela muda, ele fica com o tamanho antigo: em 1920 cobre cerca de 95px de uma aba de 175px.
- **Usuário percebe:** O fundo da aba selecionada fica deslocado e não cobre o nome.
- **Evidência:** `src/components/animate-ui/primitives/effects/highlight.tsx:237`. Contagem: 1 componente compartilhado por todas as abas animadas
- **Correção sugerida:** No mesmo efeito, criar um ResizeObserver no container que chama onScroll e desconectá-lo na limpeza.
- **Ressalva da conferência:** Problema: acrescentar que o deslocamento também ocorre ao recolher o menu lateral, não só ao redimensionar a janela.
- **Destino:** Backlog

#### talentos-19 · Evitar sobreposição dos nomes das etapas do ciclo no celular

- **Correção** · impacto médio · /avaliacao
- **Problema:** Cinco rótulos de 11px dividem cerca de 285px. Cada um tem 57px e 'Planejamento' ou 'Encerramento' precisam de cerca de 72px, então os textos se sobrepõem.
- **Usuário percebe:** Lê 'PlanejamentoAvaliaçõesFeedbacks' tudo junto.
- **Evidência:** `src/components/avaliacao/CicloAtivoPanel.tsx:317` e 302. Contagem: 5 rótulos
- **Correção sugerida:** Rótulo das etapas que não são a atual: acrescentar sr-only sm:not-sr-only. No celular fica visível só o nome da etapa atual; os 5 marcadores continuam. Se não houver etapa atual, mostrar o primeiro e o último.
- **Destino:** Backlog

#### talentos-20 · Mostrar iniciais quando a foto do colaborador não carrega

- **Correção** · impacto médio · /avaliacao
- **Problema:** As fotos usam imagem simples sem plano B. Se o endereço existe mas falha, aparece o ícone de imagem quebrada; as iniciais só entram quando não há endereço.
- **Usuário percebe:** Ícone de imagem quebrada no lugar do rosto nos cards de PDI.
- **Evidência:** `src/components/avaliacao/PdiCard.tsx:142`; `src/components/avaliacao/PdiDetalheDialog.tsx:191`; `src/components/avaliacao/NineBoxLateral.tsx:150`. Contagem: 7 imagens em 6 arquivos
- **Correção sugerida:** Trocar cada &lt;img> por Avatar + AvatarImage + AvatarFallback de @/components/ui/avatar, mantendo tamanho e cor das iniciais atuais.
- **Destino:** Backlog

#### talentos-21 · Dizer o que cada filtro 'Todos' filtra em Desempenho

- **Correção** · impacto médio · /avaliacao
- **Problema:** Na aba Auditoria há quatro filtros seguidos com 'Todos', 'Todas', 'Todos', 'Todos'; no Nine-Box, dois 'Todos'; no PDI, um. O nome só existe para leitor de tela. Status e tipo saem sem acento porque vêm crus do banco ('Concluido', 'Experiencia').
- **Usuário percebe:** Não sabe se o filtro é de módulo, responsável ou período sem abrir um por um.
- **Evidência:** `src/components/avaliacao/AuditoriaFiltros.tsx:85` e 116; `src/components/avaliacao/NineBoxFiltros.tsx:94` e 108; `src/components/avaliacao/auditoriaComum.ts:397`; `src/components/avaliacao/TodosCiclosTable.tsx:326` e 303. Contagem: 7 filtros e 2 colunas
- **Correção sugerida:** Auditoria: 'Todos os módulos', 'Todas as ações', 'Todos os responsáveis', 'Qualquer período'. Nine-Box: 'Todos os departamentos', 'Todos os cargos'. PDI: 'Todos os status' só no select, sem mudar a pílula 'Todos'. Tabela: mapa de rótulos (Concluído, Em andamento, Experiência) no lugar do texto cru.
- **Ressalva da conferência:** Mudança: a opção 'Todas' de AuditoriaFiltros.tsx:99 também precisa de nome. auditoriaComum.ts:397 é o filtro de período ('Todo o período'). No PDI o seletor de status usa os mesmos rótulos das pílulas: trocar só o texto do seletor, não o da pílula.
- **Destino:** Backlog

#### talentos-22 · Ajustar proporção e densidade de /avaliacao

- **Ajuste** · impacto médio · /avaliacao
- **Problema:** Em Metas e PDI, 'Nova Meta' e 'Novo PDI' ocupam sozinhos uma faixa de 64px logo abaixo de 'Novo Ciclo': dois botões limão empilhados. Na Auditoria, 'Exportar' também é limão e cai sozinho numa segunda linha.
- **Usuário percebe:** Dois botões principais competindo e um vazio antes do conteúdo.
- **Evidência:** `src/pages/AvaliacaoPage.tsx:1396` e 1537; `src/components/avaliacao/AuditoriaFiltros.tsx:179`. Contagem: 3 abas
- **Correção sugerida:** Mostrar no lugar de 'Novo Ciclo' o botão da aba aberta: Novo Ciclo em Ciclos, Nova Meta em Metas, Novo PDI em PDI, removendo as duas faixas flex justify-end. Exportar da Auditoria → variant outline h-9 e busca com min-w-[180px].
- **Ressalva da conferência:** Mudança: só Metas e PDI trocam o botão do cabeçalho; nas demais abas (Ciclos, Feedbacks, Nine-Box, Competências e Auditoria) 'Novo Ciclo' continua. Aceite: exigir que 'Exportar' não seja verde. Reduzir a busca de 240 para 180px libera cerca de 60px e o botão pede cerca de 107px, então caber na mesma linha só vale se os seletores também encolherem.
- **Destino:** Backlog

#### talentos-23 · Mostrar os nomes completos dos parâmetros do simulador

- **Correção** · impacto médio · /premiacoes
- **Problema:** Em 1366 cada card tem cerca de 187px. Ícone e campo tomam quase tudo e o nome é cortado no meio da letra.
- **Usuário percebe:** Lê 'Colaborad' e 'Salári médi'.
- **Evidência:** `src/components/premiacoes/ScenarioParameterCard.tsx:165` e 168, 131. Contagem: 2 rótulos de 5
- **Correção sugerida:** Ícone do card: flex → hidden 2xl:flex, liberando 36px. Rótulo: text-[11.5px] → text-caption.
- **Destino:** Backlog

#### talentos-24 · Ajustar proporção e densidade de /premiacoes

- **Ajuste** · impacto alto · /premiacoes
- **Problema:** 5 KPIs em grade de 3 gastam duas linhas e deixam uma célula vazia; a busca encolhe até 160px e corta o texto; linhas de campanha têm 26px de respiro em cima e embaixo; no fluxo de pagamento a etapa 'Conciliado' cai para outra linha; na Auditoria os valores ficam à esquerda; '1 colaboradores premiados'.
- **Usuário percebe:** A tabela só começa perto do fim da tela e nenhuma ou uma campanha aparece sem rolar.
- **Evidência:** `src/pages/PremiacoesPage.tsx:501` e 656, 561; `src/components/premiacoes/CampanhaTabela.tsx:300`; `src/components/premiacoes/PagamentosFluxo.tsx:80`; `src/components/premiacoes/PainelAuditoriaRoi.tsx:154`. Contagem: 6 ajustes
- **Correção sugerida:** KPIs: min-[1440px]:grid-cols-5 → xl:grid-cols-5. Busca: min-w-[160px] → min-w-[240px]. Linhas de CampanhaTabela: py-[26px] → py-3. Fluxo: min-[1420px]:flex-nowrap → xl:flex-nowrap (depende de talentos-1). Auditoria: Valor Aprovado e Folha Real com text-right tabular-nums, células p-4 → px-4 py-3. Texto: 1 → 'colaborador premiado'.
- **Ressalva da conferência:** Mudança: py-[26px] se repete em 7 células de CampanhaTabela.tsx (linhas 300, 317, 332, 361, 390, 395 e 417) e todas precisam mudar juntas. O fluxo em uma linha só cabe depois do talentos-1: declarar a dependência.
- **Destino:** Backlog

#### talentos-25 · Parar de cortar a perna das letras g e ç nos selos

- **Correção** · impacto médio · /treinamentos, /pesquisas-clima
- **Problema:** O selo tem altura de linha igual à da fonte e o texto interno esconde o excesso. O que desce abaixo da linha é cortado.
- **Usuário percebe:** Lê 'Onboardinq' e 'Lideranca' em vez de 'Onboarding' e 'Liderança'.
- **Evidência:** `src/components/treinamentos/TreinamentoBadges.tsx:165` e 170; `src/components/pesquisas/CardPesquisa.tsx:85` e 90. Contagem: 2 componentes de selo
- **Correção sugerida:** leading-none → leading-4 nos dois selos; em pesquisas py-1 → py-0.5 para manter a altura; acrescentar title={tema.rotulo} no texto truncado de pesquisas.
- **Destino:** Backlog

#### talentos-26 · Evitar que um avatar cubra as iniciais do vizinho

- **Correção** · impacto baixo · /treinamentos
- **Problema:** Os avatares de 28px se sobrepõem 8px e o fundo é translúcido. O seguinte tapa a segunda letra do anterior.
- **Usuário percebe:** 'GA' vira 'G' e 'CL' parece 'CI'.
- **Evidência:** `src/components/treinamentos/TreinamentoParticipantes.tsx:110`; `src/components/treinamentos/TreinamentoCursoCard.tsx:309`; `src/components/treinamentos/TrilhaCard.tsx:249`. Contagem: 4 pilhas em 3 arquivos
- **Correção sugerida:** -space-x-2 → -space-x-1 e bg-card no Avatar de AvatarParticipante, por baixo da cor translúcida.
- **Destino:** Backlog

#### talentos-27 · Impedir que o rótulo do filtro invada a seta em Treinamentos

- **Correção** · impacto médio · /treinamentos
- **Problema:** O rótulo do filtro não quebra nem trunca. Em 1366, 'OBRIGATORIEDADE' (Catálogo) e 'PERÍODO DE EMISSÃO' (Certificados) passam por cima da seta.
- **Usuário percebe:** Texto encavalado na seta do filtro.
- **Evidência:** `src/components/treinamentos/treinamentosFiltrosComum.tsx:47`. Contagem: 2 filtros visíveis, 1 componente
- **Correção sugerida:** whitespace-nowrap → w-full truncate, com title={label}; tracking-[0.08em] → tracking-normal.
- **Ressalva da conferência:** Mudança: só truncar troca a sobreposição por 'OBRIGATORIE…', e piora quando o texto subir para 12px. Encurtar também os dois rótulos: 'Obrigatoriedade' → 'Exigência' (TreinamentosCatalogoFiltros.tsx:88) e 'Período de emissão' → 'Emissão' (CertificadosFiltros.tsx:100), mantendo o truncate como proteção. Incluir os dois arquivos. Aceite: acrescentar 'e nenhum rótulo mostra reticências em 1366'.
- **Destino:** Backlog

#### talentos-28 · Encurtar o botão do card de certificado

- **Correção** · impacto médio · /treinamentos
- **Problema:** 'Visualizar certificado' não cabe em nenhum dos 6 cards em 1366. O botão de copiar código tem 22px, abaixo do mínimo de 24px.
- **Usuário percebe:** Lê 'Visualizar certifica…' em todos os cards.
- **Evidência:** `src/components/treinamentos/CertificadoCard.tsx:221` e 204. Contagem: 6 de 6 cards
- **Correção sugerida:** 'Visualizar certificado' → 'Visualizar' (o aria-label já traz o nome completo); h-[22px] w-[22px] → h-6 w-6.
- **Destino:** Backlog

#### talentos-29 · Ajustar proporção e densidade de /treinamentos

- **Ajuste** · impacto médio · /treinamentos
- **Problema:** Linhas de 82px mostram 4 de 6 treinamentos em 1366. KPIs de 26px e filtros de 44px roubam altura. Na aba Catálogo os botões empilham e o cabeçalho cresce 32px.
- **Usuário percebe:** Poucos treinamentos por tela e a página pula ao trocar de aba.
- **Evidência:** `src/components/treinamentos/TreinamentosTabela.tsx:55` e 64; `src/components/treinamentos/TreinamentosKpis.tsx:83`; `src/components/treinamentos/TreinamentosFiltros.tsx:65`; `src/pages/TreinamentosPage.tsx:800`. Contagem: 5 ajustes
- **Correção sugerida:** Células py-3.5 → py-2; descrição line-clamp-2 → line-clamp-1 com title, em text-caption; KPI text-[26px] → text-data; busca h-11 → h-10, mantendo a altura igual à dos filtros; ações do cabeçalho flex-wrap → sm:flex-nowrap com shrink-0.
- **Ressalva da conferência:** Aceite: a linha não chega a 56px, porque a célula Participantes (avatares de 28px mais a barra) mede cerca de 49px e o ícone 42px; com py-2 fica em cerca de 65px. Trocar por 'linha até 66px e pelo menos 5 dos 6 treinamentos visíveis em 1366x768'. Mudança: só com flex-nowrap o cabeçalho continua mais alto no Catálogo, porque a descrição quebra em duas linhas ao lado dos dois botões; encurtar a descrição (TreinamentosPage.tsx:701 e 705) para 'Acompanhe os treinamentos e o desenvolvimento da equipe'. A troca h-11 → h-10 vale também para buscas e botões 'Limpar' dos filtros das outras abas (Catálogo, Trilhas, Inscrições, Turmas e Certificados), senão ficam desalinhados do seletor comum.
- **Destino:** Backlog

#### talentos-30 · Remover sino e menu repetidos em Pesquisas de Clima

- **Correção** · impacto médio · /pesquisas-clima
- **Problema:** A página coloca mais um sino de notificações no próprio cabeçalho, o terceiro na mesma tela. Cada card tem dois menus ⋯ idênticos, no topo e no rodapé.
- **Usuário percebe:** Três sinos e dois menus iguais por card.
- **Evidência:** `src/pages/PesquisasClimaPage.tsx:416`; `src/components/pesquisas/CardPesquisa.tsx:247` e 345. Contagem: 1 sino e 1 menu a mais por card (5 cards)
- **Correção sugerida:** Remover &lt;NotificationCenter /> da página e a importação. Remover o MenuAcoes do rodapé (linha 345) e manter o do topo.
- **Destino:** Backlog

#### talentos-31 · Ajustar proporção e textos cortados de /pesquisas-clima

- **Ajuste** · impacto médio · /pesquisas-clima
- **Problema:** Datas por extenso não cabem no card ('Atualizado em 28 de jun. de 2…') e fogem do padrão dd/mm/aaaa. 'Participação mé…' é cortado por 8px. Cantos de 14, 12 e 10px não existem na escala.
- **Usuário percebe:** Datas e títulos incompletos.
- **Evidência:** `src/components/pesquisas/pesquisasComum.ts:183`; `src/components/pesquisas/IndicadorPesquisa.tsx:85`; `src/components/pesquisas/CardPesquisa.tsx:230`. Contagem: 5 cards e 1 KPI
- **Correção sugerida:** Data: "dd 'de' MMM'.' 'de' yyyy" → 'dd/MM/yyyy'. KPI: gap-x-2.5 → gap-x-2 e título sem tracking-wide. Cantos: rounded-[14px] e rounded-[12px] → rounded-xl; rounded-[10px] → rounded-lg.
- **Ressalva da conferência:** Mudança: atualizar pesquisasComum.test.ts (linhas 115 e 123), que fixa o formato por extenso, e o comentário acima de formatarData, que o descreve como referência aprovada. No indicador, reduzir o espaço ganha só cerca de 9px para uma falta de 8px; mais seguro pôr col-span-2 no título, já que a variação ocupa apenas a segunda linha. Risco B → M, por mudar um formato antes aprovado.
- **Destino:** Backlog

#### talentos-32 · Separar os botões do rodapé das janelas no celular

- **Correção** · impacto médio · /pesquisas-clima, /avaliacao
- **Problema:** No celular o rodapé empilha os botões sem nenhum espaço. O espaçamento só existe a partir de 640px.
- **Usuário percebe:** 'Criar ciclo' e 'Cancelar' grudados, fácil tocar no errado.
- **Evidência:** `src/components/ui/dialog.tsx:48`. Contagem: 1 componente, todas as janelas do sistema
- **Destino:** Etapa E041

#### talentos-33 · Reservar espaço para o X no título das janelas no celular

- **Correção** · impacto baixo · /premiacoes
- **Problema:** O título centralizado usa a largura toda e o X fica por cima, a 12px do canto. 'Configurar Nova Campanha de Incentivo' encosta no X em 375.
- **Usuário percebe:** O X se mistura com a última letra do título.
- **Evidência:** `src/components/ui/dialog.tsx:44` e 34. Contagem: 1 janela vista; vale para títulos longos em qualquer janela
- **Correção sugerida:** DialogHeader: acrescentar px-6 sm:pl-0 sm:pr-8.
- **Ressalva da conferência:** Mudança: não aplicar no DialogHeader. Pelo menos 9 janelas passam p-4, p-5 ou p-6 no cabeçalho, e o sm:pl-0 sobreviveria à fusão de classes e zeraria a margem esquerda delas no desktop. Aplicar no DialogTitle: 'px-6 sm:pl-0 sm:pr-6'.
- **Destino:** Backlog

#### talentos-34 · Acelerar a entrada do conteúdo ao trocar de aba

- **Ajuste** · impacto alto · /recrutamento, /treinamentos, /pesquisas-clima, /premiacoes, /avaliacao
- **Problema:** Cada bloco leva 520ms e o próximo espera mais 120ms. O último da fila só começa após 1,32s e termina perto de 1,8s. Cerca de 700ms após o clique, boa parte da tela ainda está apagada. O alvo é 150 a 250ms.
- **Usuário percebe:** Clica na aba e espera quase dois segundos para ler tudo.
- **Evidência:** `src/components/ui/entradaGlobal.ts:82` e 83. Contagem: 1 configuração usada por cerca de 91 arquivos
- **Correção sugerida:** duracaoMs 520 → 240 e intervaloMs 120 → 30. O último bloco termina em cerca de 0,57s. Atualizar os testes que fixam os valores antigos.
- **Ressalva da conferência:** Mudança: em /premiacoes as linhas usam régua própria em src/components/premiacoes/premiacoesEntrada.ts (início 0,46s, passo 0,08s, duração 0,8s), que não muda com entradaGlobal. Incluir o arquivo (início 0,06, passo 0,03, duração 0,24) ou o aceite de 700ms falha. Testes a atualizar: DashboardEntrada.test.ts e EntradaHorasExtras.test.tsx:154. Manter intactas as âncoras protegidas de /avaliacao. Contagem: cerca de 68 arquivos citam a configuração, não 91. A régua atual está documentada em docs/motion-regua-global.md como padrão pedido: confirmar com o dono antes de mudar.
- **Destino:** Backlog

#### talentos-35 · Ajustar proporção e densidade de /recrutamento

- **Ajuste** · impacto médio · /recrutamento
- **Problema:** Em 1920 as 5 colunas fixas deixam cerca de 210px mortos. O número do Analytics tem 30px. Na aba Candidatos a pretensão fica à esquerda e em verde, a linha tem 69px e o card usa canto de 24px. A coluna vazia traz duas mensagens para a mesma coisa. O subtítulo diz '10/10', que não significa nada para o usuário.
- **Usuário percebe:** Sobra de um lado em tela grande, valores difíceis de comparar e texto estranho no título.
- **Evidência:** `src/components/recrutamento/PipelineColumn.tsx:72` e 165; `src/components/recrutamento/AnalyticsRecrutamento.tsx:142`; `src/pages/RecrutamentoPage.tsx:818` e 764, 459. Contagem: 6 ajustes
- **Correção sugerida:** Coluna: w-[272px] shrink-0 → min-w-[272px] flex-1. Vazio: manter só 'Arraste candidatos para esta etapa'. KPI: text-[30px] → text-data. Pretensão: text-right tabular-nums text-foreground, no título também. Linhas: py-4 → py-2. Card: rounded-3xl → rounded-2xl. Subtítulo → 'Gestão de vagas, candidatos e processos seletivos'.
- **Ressalva da conferência:** Mudança: a última coluna (Contratado) traz 'Processo concluído' no rodapé, não a mensagem de arrastar; sem 'Solte aqui' ela ficaria sem orientação, então manter ali a caixa vazia com 'Nenhum contratado ainda'. Atualizar PipelineBoard.test.tsx:199, que espera 5 textos 'Solte aqui'. A verificação de 'w-[272px]' na linha 212 continua passando com min-w-[272px].
- **Destino:** Backlog

### 9.18 Telas de administração (22)

#### admin-1 · Quebrar em linhas o cabeçalho de /admin/telemetria no celular

- **Correção** · impacto alto · /admin/telemetria
- **Problema:** Em 375px o grupo de 4 botões não quebra e cria 156px de rolagem horizontal na página; o título cai em 2 linhas e o ícone de 28px encolhe para ~11px.
- **Usuário percebe:** No celular 'Limpar +7d' e 'Atualizar' ficam cortados e a tela anda para o lado.
- **Evidência:** `src/pages/AdminTelemetriaPage.tsx:231` e 239, 233. Contagem: 1 cabeçalho, 4 botões, 156px de excesso em 375px
- **Destino:** Etapa E003

#### admin-2 · Conter a grade de verificações de /admin/diagnostico-migracao em 375px

- **Correção** · impacto alto · /admin/diagnostico-migracao
- **Problema:** A grade só declara colunas a partir de md; abaixo disso a coluna implícita cresce com o texto sem quebra e gera 240px de rolagem horizontal. O truncate de cada item não atua.
- **Usuário percebe:** No celular os cartões saem da tela e o selo OK/Falha fica fora da vista.
- **Evidência:** `src/pages/AdminDiagnosticoMigracaoPage.tsx:297` e 313. Contagem: 1 grade, 240px de excesso em 375px
- **Correção sugerida:** linha 297: 'grid gap-4 md:grid-cols-2' → 'grid grid-cols-1 gap-4 md:grid-cols-2' (minmax(0,1fr) faz o truncate atuar)
- **Ressalva da conferência:** usuario_percebe está errado: não há selo OK/Falha por item; o ícone de status fica à esquerda e continua visível. O que some é a borda direita, o fim do texto longo e, no cartão 'Circuit breakers', a contagem de falhas e o botão 'Reset'. Trocar por: 'No celular os cartões saem da tela, o texto é cortado e o botão Reset fica fora da vista'. Mudança: incluir também a linha 334 → 'flex flex-wrap items-center justify-between gap-3 …', porque nome + selo + contagem + botão somam mais que os ~279px internos. Acrescentar ao aceite: 'o botão Reset aparece inteiro dentro do cartão'.
- **Destino:** Backlog

#### admin-3 · Fazer as 6 abas de /seguranca rolarem dentro da própria barra

- **Correção** · impacto alto · /seguranca
- **Problema:** A TabsList é inline-flex centralizada, sem largura máxima; o overflow-x-auto dela nunca atua e a página inteira ganha 382px de rolagem horizontal em 375px, nas 6 abas.
- **Usuário percebe:** No celular a tela toda desliza para o lado e é difícil achar as últimas abas.
- **Evidência:** `src/pages/SegurancaPage.tsx:186`. Contagem: 1 barra, 6 abas, 382px de excesso em 375px
- **Destino:** Etapa E002

#### admin-4 · Impedir que selos quebrem em 2 linhas e ícones encolham em 375px

- **Correção** · impacto médio · /admin/operacao, /admin/diagnostico-migracao
- **Problema:** O Badge não tem whitespace-nowrap nem shrink-0 e os ícones de título não têm shrink-0. Em 375px 'sem worker', 'últimos 7 dias', '0 jobs' e OK/Alerta/Falha quebram em 2 linhas e ícones de 16px caem para ~9px.
- **Usuário percebe:** Selos viram bolhas de duas linhas e os ícones ficam minúsculos no celular.
- **Evidência:** `src/components/ui/badge.tsx:6`; `src/pages/AdminOperacaoPage.tsx:80`; `src/pages/AdminDiagnosticoMigracaoPage.tsx:232`. Contagem: 1 componente Badge; 1 SectionCard usado em 6 seções; 1 linha de resumo
- **Correção sugerida:** badge.tsx:6: acrescentar 'whitespace-nowrap shrink-0'; AdminOperacaoPage:80 'h-4 w-4' → 'h-4 w-4 shrink-0'; AdminDiagnosticoMigracaoPage:232 → 'flex flex-wrap items-center justify-between gap-2 mb-6'
- **Ressalva da conferência:** Badge tem 602 usos no sistema. Em badge.tsx acrescentar só 'whitespace-nowrap'; retirar 'shrink-0' da proposta, porque impediria selo com truncate/max-w de encolher. Selo que precise quebrar usa 'whitespace-normal' no className. Incluir 'shrink-0' também no ícone da linha 254 do diagnóstico (encolhe do mesmo jeito em 375px); sem isso o aceite 'ícones de título medem 16px nas 2 telas' falha. Impacto M, risco M.
- **Destino:** Backlog

#### admin-5 · Exibir o título em /admin/idempotencia e /admin/operacao

- **Correção** · impacto alto · /admin/idempotencia, /admin/operacao
- **Problema:** As duas telas usam PageTitle como cabeçalho, mas ele só altera o título da aba do navegador e não desenha nada. Sobra o botão 'Atualizar' sozinho, jogado à esquerda pelo justify-between.
- **Usuário percebe:** A tela abre sem nome, só com um botão solto no canto esquerdo.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:53`; `src/pages/AdminOperacaoPage.tsx:187` e 192. Contagem: 2 telas
- **Destino:** Etapa E059

#### admin-6 · Remover o padding duplicado de /admin/idempotencia e /admin/security

- **Ajuste** · impacto médio · /admin/idempotencia, /admin/security
- **Problema:** O MainLayout já aplica p-page e as duas páginas somam p-4/p-6 (security ainda usa container). Em 375px sobram 295px e 279px de conteúdo dos 327 possíveis; em 1920 a security perde 132px de cada lado.
- **Usuário percebe:** O conteúdo fica mais estreito e desalinhado do resto do sistema.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:51`; `src/pages/AdminSecurityPage.tsx:126`. Contagem: 2 ocorrências
- **Destino:** Etapa E058

#### admin-7 · Mostrar erro de consulta em vez de vazio nas telas de monitoramento

- **Correção** · impacto alto · /admin/security, /admin/operacao, /admin/idempotencia, /admin/telemetria, /seguranca · **só pelo código**
- **Problema:** Nenhuma dessas páginas lê isError das consultas: a falha cai no ramo de lista vazia e exibe mensagem positiva ('Sistema saudável', 'Nenhum alerta aberto', 'Isso é bom!').
- **Usuário percebe:** Quando a consulta falha, a tela diz que está tudo bem.
- **Evidência:** `src/pages/AdminOperacaoPage.tsx:413` e 246; `src/pages/AdminSecurityPage.tsx:171`; `src/pages/SegurancaPage.tsx:392`. Contagem: 5 páginas; em /admin/operacao, 6 consultas; em /seguranca, 5
- **Destino:** Etapa E108

#### admin-8 · Criar o estado vazio de alertas e logins em /seguranca

- **Correção** · impacto médio · /seguranca
- **Problema:** Sem dados, o cartão 'Alertas Recentes' fica totalmente em branco; as tabelas das abas Alertas e Tentativas de Login mapeiam direto e deixam só o cabeçalho.
- **Usuário percebe:** Não dá para saber se não há alertas ou se a tela travou.
- **Evidência:** `src/pages/SegurancaPage.tsx:226` e 392, 461. Contagem: 3 listas
- **Correção sugerida:** Quando length for 0: EmptyState compacto no cartão ('Nenhum alerta recente') e uma TableRow com TableCell colSpan e texto 'Nenhum alerta registrado' / 'Nenhuma tentativa de login registrada'
- **Ressalva da conferência:** O EmptyState de ui/empty-state.tsx não tem variante compacta (py-16, título de 18px). No cartão usar className='py-6' ou um parágrafo 'py-6 text-center text-sm text-muted-foreground'. Nas tabelas, copiar o padrão já existente nas abas Firewall e Geo (TableCell colSpan com text-center py-12), com colSpan 6 em Alertas e 5 em Logins. Fazer junto com admin-7 (mesmos ramos).
- **Destino:** Backlog

#### admin-9 · Ajustar proporção e densidade de /admin/operacao

- **Ajuste** · impacto alto · /admin/operacao
- **Problema:** KPIs com número de 30px e ícone de 32px, e seções de ~160px empilhadas em largura total para uma frase. O primeiro dado real aparece em y=1364 e os alertas de segurança em y=1180 (página de 2030px). 'Buscar' tem 32px ao lado de campos de 36px.
- **Usuário percebe:** É preciso rolar quase duas telas de caixas vazias até ver algo útil.
- **Evidência:** `src/pages/AdminOperacaoPage.tsx:204` e 206, 186; `src/components/admin/UnifiedAuditSection.tsx:99`. Contagem: 3 KPIs, 6 seções curtas, 1 botão
- **Correção sugerida:** KPI 'text-3xl font-bold' → 'text-data tabular-nums' (3x); ícones 'h-8 w-8' → 'h-6 w-6' (3x); seções curtas dentro de 'grid grid-cols-1 gap-6 lg:grid-cols-2', na mesma ordem (Auditoria e Backups em largura total); EmptyState local 'py-6' → 'py-4'; 'Buscar' com className 'h-9'
- **Ressalva da conferência:** Retirar do problema 'O primeiro dado real aparece em y=1364': as seções estão vazias porque o ambiente fictício não responde a essas RPCs. Manter que cada seção vazia ocupa ~160px em largura total e que 'Alertas de Segurança Ativos' só começa em y=1180 (a DLQ fica sempre vazia por projeto). Na grade acrescentar 'items-start', para uma lista de 10 consultas não esticar o cartão vizinho. A evidência do botão era um trecho de 9 caracteres (size="sm", linha 99); trocada pela linha 110. Impacto M, não A: tela técnica de administrador.
- **Destino:** Backlog

#### admin-10 · Ajustar proporção e densidade de /admin/security

- **Ajuste** · impacto alto · /admin/security
- **Problema:** O primeiro alerta só começa em y=713 de 768. KPIs em 30px; 'Críticos 0' vermelho mesmo zerado; cada alerta de 116px gasta ~40px com o bloco '{}' vazio; o selo 'Nova' cai na 2a linha com 8px de recuo (linha de 76px); carregamento é texto puro.
- **Usuário percebe:** O zero vermelho assusta e os alertas de verdade ficam fora da primeira tela.
- **Evidência:** `src/pages/AdminSecurityPage.tsx:147` e 198, 170; `src/components/seguranca/RegressoesRlsPanel.tsx:157` e 114. Contagem: 3 KPIs, 1 bloco por alerta, 1 selo, 2 textos de carregamento, 2 botões 'Atualizar'
- **Correção sugerida:** KPIs 'text-3xl font-bold' → 'text-data tabular-nums' com CardHeader 'pb-2' e CardContent 'pb-4'; vermelho só se criticalCount > 0; exibir details só com Object.keys(a.details).length > 0; célula do selo em 'flex items-center gap-2' sem 'ml-2'; textos de carregamento → Skeleton 'h-24'; botão do painel 'Atualizar' → 'Atualizar varredura'
- **Ressalva da conferência:** Remover do problema o bloco '{}' e a linha de 76px. Os inserts de security_alerts encontrados nas migrations gravam details preenchido, então '{}' vem do dado fictício; e a linha cresce porque política, operação e problema fictícios também quebram. Esconder details vazio pode ficar como proteção, sem peso no achado. No aceite, retirar 'linha da tabela RLS com até 48px'. CardHeader já tem pb-2 (não é mudança). Dependência de E042: CardContent usa cn(), que descarta 'text-data' quando há 'text-destructive' na mesma classe; pôr o número num &lt;p className='text-data'> dentro do CardContent ou fazer depois de E042. O selo 'Nova' em flex com gap-2 sem ml-2 permanece. Aceite final: rg 'text-3xl' = 0; 'Críticos 0' em cor neutra; carregamento com Skeleton; só 1 botão chamado 'Atualizar'. Impacto M.
- **Destino:** Backlog

#### admin-11 · Ajustar proporção e densidade de /seguranca

- **Ajuste** · impacto médio · /seguranca
- **Problema:** KPIs de 126px com número de 30px e ícone decorativo de 48px repetindo o de 16px (alturas 194/126 com rótulo longo). Terceiro cartão deixa vazio de ~519x402px. Eixos e legenda do gráfico saem em 16px. A mesma ação tem 2 nomes e 2 alturas ('Resolver' h-7 e 'Marcar Resolvido' h-8). Datas sem ano e marcador solto quando falta IP.
- **Usuário percebe:** A visão geral parece desmontada: um buraco grande à direita e textos do gráfico maiores que o resto.
- **Evidência:** `src/pages/SegurancaPage.tsx:169` e 178, 319, 341, 248, 531. Contagem: 4 KPIs, 1 cartão, 3 elementos do gráfico, 2 botões, 4 datas
- **Correção sugerida:** 'text-3xl' → 'text-data tabular-nums'; remover o bloco 168-170; Card do KPI e motion.div com 'h-full'; Card da linha 319 com 'lg:col-span-2'; XAxis/YAxis tick={{ fontSize: 12 }} e Legend wrapperStyle={{ fontSize: 12 }}; 'Resolver' → variant outline, h-8 e texto 'Marcar resolvido'; datas 'dd/MM HH:mm' e 'HH:mm' → 'dd/MM/yyyy HH:mm'; marcador só quando houver ip_address
- **Ressalva da conferência:** Remover '(alturas 194/126 com rótulo longo)' e a mudança 'h-full': a diferença só aparece com texto injetado (x1366); os 4 rótulos são fixos e com eles os cartões já têm 126px iguais. Tirar do aceite 'os 4 KPIs têm a mesma altura', que já passa hoje. O botão da tabela também deve virar 'Marcar resolvido' (hoje 'Marcar Resolvido'). Na linha 586 o formato vira 'dd/MM/yyyy HH:mm'.
- **Destino:** Backlog

#### admin-12 · Ajustar proporção e densidade de /admin/diagnostico-migracao

- **Ajuste** · impacto médio · /admin/diagnostico-migracao
- **Problema:** Cartões esticados pela altura do vizinho (Infra 202px vazios de 374; Cron 145 de 260). Detalhe cortado em 68px sem title. Monitor reserva 48px sem amostra e mostra '—' em vermelho, como se fosse falha.
- **Usuário percebe:** Metade dos cartões é espaço vazio e um traço vermelho sugere problema que não existe.
- **Evidência:** `src/pages/AdminDiagnosticoMigracaoPage.tsx:262` e 276, 313, 297. Contagem: 1 grade, 1 monitor, 2 textos truncados por item
- **Correção sugerida:** grade: acrescentar 'items-start'; linhas 312-313: title={c.label} e title={c.detail}; tone undefined quando health.last não existir; altura 'h-12' só com amostras, senão 'h-auto'
- **Ressalva da conferência:** Retirar 'items-start', a evidência da linha 297 (já é de admin-2), os números 202/145 do problema e o aceite dos 24px. Retitular: 'Corrigir o monitor sem amostra e os detalhes cortados em /admin/diagnostico-migracao'; dimensão estado. Incluir 'Taxa de falha': com 0 amostras mostra '0%' em verde; deve ser '—' neutro. usuario_percebe: 'Um traço vermelho sugere falha antes da primeira medição, e não dá para ler quais rotinas estão faltando'. Aceite: sem amostra, 'Status atual' e 'Taxa de falha' mostram '—' em cor neutra; o title do detalhe traz o texto inteiro. Impacto B, esforço P.
- **Destino:** Backlog

#### admin-13 · Reduzir o lima decorativo e igualar os cartões de /backup

- **Ajuste** · impacto médio · /backup
- **Problema:** 7 blocos lima além do botão (ícone do título, 3 caixas de ícone, 3 faixas de 2px) disputam com a única ação primária, que ainda sobrescreve a variante com gradiente e shadow-lg. KPIs com alturas ~93 e ~77px quando o rótulo quebra.
- **Usuário percebe:** Tudo brilha igual e o botão de backup não se destaca.
- **Evidência:** `src/pages/BackupPage.tsx:131` e 129, 94, 128, 144. Contagem: 3 caixas, 3 faixas, 1 botão, 1 cartão
- **Correção sugerida:** caixa: 'bg-gradient-to-br'+gradient → 'bg-primary/10' com ícone 'text-primary'; remover a faixa da linha 129; motion.div e Card com 'h-full'; botão sem override de gradiente (variante default); cartão do histórico 'shadow-elevated' → 'shadow-card'
- **Ressalva da conferência:** Retirar o trecho dos '~93 e ~77px' e a mudança 'h-full': só ocorre com texto injetado (x1366: 94/94/78); em 1366 os 3 KPIs já têm a mesma altura, então esse aceite não falha hoje. Retitular sem 'igualar os cartões'. Remover também as chaves 'gradient' do array (linhas 112, 114 e 119), que ficam sem uso. Dependência de E043: ícone 'text-primary' sobre 'bg-primary/10' no tema claro fica em ~1,25:1 até o token de texto existir. Atenção: no CSS gerado 'shadow-card' só define cor de sombra (não há boxShadow.card no tailwind.config.js), então o cartão ficará sem sombra, como os demais. Aceite: rg 'bg-gradient' no arquivo = 0 e só o botão 'Exportar JSON' e o ícone do título em lima sólido.
- **Destino:** Backlog

#### admin-14 · Trocar cores cruas do Tailwind por tokens de status nas telas admin

- **Padronização** · impacto médio · /admin/telemetria, /admin/idempotencia, /admin/operacao, /admin/security, /admin/diagnostico-migracao
- **Problema:** 21 linhas usam emerald/amber/yellow/orange direto, enquanto /seguranca e /admin/ambientes-dr usam success/warning. O mesmo 'alerta' aparece em 3 tons diferentes e sem versão por tema.
- **Usuário percebe:** Verde e amarelo mudam de tom de uma tela para outra.
- **Evidência:** `src/pages/AdminDiagnosticoMigracaoPage.tsx:234`; `src/pages/AdminIdempotenciaPage.tsx:68`; `src/pages/AdminSecurityPage.tsx:31`; `src/pages/AdminOperacaoPage.tsx:217`; `src/components/admin/telemetry/TelemetryStatsCards.tsx:33`; `src/components/seguranca/RegressoesRlsPanel.tsx:82`. Contagem: 21 linhas em 7 arquivos (diagnóstico 8, idempotência 4, telemetria 4, security 3, operação 1, painel RLS 1)
- **Destino:** Retirado da lista: duplicado de cor-42 e cor-32. Levar RegressoesRlsPanel:82

#### admin-15 · Traduzir termos em inglês e trocar emojis por ícones nas telas admin

- **Padronização** · impacto médio · /admin/telemetria, /admin/idempotencia, /admin/operacao, /admin/diagnostico-migracao, /seguranca
- **Problema:** Cabeçalhos e selos misturam inglês com português e usam emoji como ícone de status, que muda de desenho conforme o sistema e não segue a cor do tema.
- **Usuário percebe:** Lê 'Completed', 'CLOSED', '3 calls' e 'Reset' no meio de uma tela em português.
- **Evidência:** `src/pages/AdminIdempotenciaPage.tsx:106`; `src/components/admin/telemetry/TelemetryTable.tsx:42` e 77; `src/pages/AdminOperacaoPage.tsx:314` e 361; `src/pages/SegurancaPage.tsx:506` e 590. Contagem: 4 cabeçalhos em idempotência, 4 em telemetria, 3 emojis de severidade, 3 termos em operação, 2 em diagnóstico, 3 em segurança mais 1 emoji
- **Correção sugerida:** Completed/Pending/Failed/Conflict 409 → Concluídas/Pendentes/Falhas/Conflitos (409); Records/Limit/Offset/Count → Registros/Limite/Deslocamento/Contagem; 'calls' → 'chamadas'; 'runs/24h' → 'execuções/24h'; 'job Lovable' → 'tarefa agendada'; b.state CLOSED/OPEN/HALF_OPEN → Normal/Bloqueado/Em teste; Reset → Reiniciar; IP Address → Endereço IP; User Agent → Navegador; emojis → ícone lucide h-4 w-4 (ou nenhum, no cabeçalho)
- **Ressalva da conferência:** Incluir src/components/admin/telemetry/TelemetryFilters.tsx: as opções 'Lentas', 'Muito Lentas', 'Erros' e 'Personalizado' usam os mesmos emojis (🟡 🔴 ❌ 📅), senão filtro e tabela ficam diferentes. Linha 361 → 'Nenhuma tarefa agendada.'. A coluna 'Count' mostra row.count_mode → 'Modo de contagem'. Só traduzir o texto exibido: as comparações com 'CLOSED' e 'HALF_OPEN' (linha 330) ficam. Aceite: incluir '>Limit&lt;|>Count&lt;|Conflict 409|⚠️|📅|>\{b.state\}|job Lovable' no rg, em 6 arquivos.
- **Destino:** Backlog

#### admin-16 · Nomear e igualar a altura dos filtros de /admin/telemetria

- **Correção** · impacto médio · /admin/telemetria · **só pelo código**
- **Problema:** Os 2 seletores não têm rótulo nem aria-label (medição: semLabel=2) e os botões de período, exibidos ao lado, têm 32px contra 36px dos seletores.
- **Usuário percebe:** O leitor de tela não diz o que cada filtro faz e a barra fica em degraus quando se escolhe período personalizado.
- **Evidência:** `src/components/admin/telemetry/TelemetryFilters.tsx:37` e 48, 64. Contagem: 2 seletores, 2 botões
- **Correção sugerida:** SelectTrigger com aria-label 'Filtrar por severidade' e 'Filtrar por período' (conforme o filtro de cada linha); botões 'text-xs' → 'h-9 text-control'
- **Ressalva da conferência:** 'h-9 text-control' não basta: size='sm' ainda injeta 'text-xs', que é utility e vence 'text-control' (definida em @layer base). Trocar por remover size='sm' e className='text-xs' nas linhas 64 e 76; o tamanho padrão já é h-9 com text-control. Dar aos 2 botões aria-label 'Data inicial' e 'Data final', pois depois de escolhidos mostram só a data.
- **Destino:** Backlog

#### admin-17 · Alinhar à direita os números de 'Consultas lentas' em /admin/manutencao

- **Ajuste** · impacto baixo · /admin/manutencao · **só pelo código**
- **Problema:** Média, Chamadas e Cache são numéricos e ficam à esquerda, sem tabular-nums. Na mesma tela o botão de limpar filtros tem 32px ao lado de campos de 36px.
- **Usuário percebe:** É difícil comparar qual consulta é mais lenta olhando a coluna.
- **Evidência:** `src/pages/AdminManutencaoObservabilidadePage.tsx:216` e 225, 308. Contagem: 3 cabeçalhos, 3 células, 1 botão
- **Correção sugerida:** linhas 216-218: acrescentar 'text-right'; linhas 225-227: 'font-mono text-xs' → 'text-right font-mono text-xs tabular-nums'; botão da linha 308 com className 'h-9'
- **Ressalva da conferência:** Nas células, o padrão-alvo reserva JetBrains para código: 'font-mono text-xs' → 'text-right text-sm tabular-nums'. No botão, retirar size='sm' em vez de só somar h-9.
- **Destino:** Backlog

#### admin-18 · Remover a trilha duplicada e acentuar os nomes das rotas admin

- **Correção** · impacto médio · /admin/ambientes-dr, /admin/manutencao, /admin/diagnostico-migracao, /admin/idempotencia, /admin/operacao, /admin/security, /admin/telemetria
- **Problema:** Em subpáginas o cabeçalho global já mostra a trilha e o PageLayout repete a mesma logo abaixo. As rotas admin não estão em routeLabels, então saem do slug: 'Idempotencia', 'Operacao', 'Ambientes dr', 'Security'.
- **Usuário percebe:** O mesmo caminho aparece duas vezes seguidas, com palavras sem acento ou em inglês.
- **Evidência:** `src/components/layout/PageLayout.tsx:68`; `src/components/layout/Header.tsx:54`; `src/components/layout/Breadcrumbs.tsx:97`. Contagem: 2 instâncias da trilha; 7 rotas admin sem rótulo; 3 telas do grupo com duplicação
- **Destino:** Etapa E126

#### admin-19 · Manter o ícone dos cartões de módulo em /design-system no celular

- **Correção** · impacto baixo · /design-system
- **Problema:** Em 375px o ícone do cartão 'Colaboradores' é espremido até sumir e o texto encosta na borda, porque o ícone não tem shrink-0 e o texto não pode encolher.
- **Usuário percebe:** Um dos cartões aparece sem ícone e com o nome colado na borda.
- **Evidência:** `src/pages/DesignSystemPage.tsx:119` e 120, 121. Contagem: 1 molde usado em 6 cartões
- **Correção sugerida:** 'px-5' → 'px-4'; ícone com 'shrink-0'; span com 'min-w-0 truncate' e title={g.name}
- **Ressalva da conferência:** Com px-4 sobram ~90px para o nome, que mede ~118px: o truncate cortaria 'Colaboradores'. Melhor empilhar no celular, já que o cartão tem 96px de altura: 'flex flex-col items-start justify-center gap-2 px-4 sm:flex-row sm:items-center sm:justify-start sm:gap-3 sm:px-5' e ícone 'shrink-0'. Aceite: em 375px os 6 ícones medem 24px e os 6 nomes aparecem inteiros.
- **Destino:** Backlog

#### admin-20 · Atualizar a vitrine /design-system para os tokens em vigor

- **Padronização** · impacto baixo · /design-system
- **Problema:** A referência visual ensina o que o sistema não usa: título de 30px e exemplo de 36px, um segundo h1, nome de outro produto ('Task Gifts') e sombras que não existem no Tailwind. O exemplo 'Gradient Success' tem texto branco sobre lima, quase ilegível.
- **Usuário percebe:** Quem consulta a página copia tamanhos e botões errados.
- **Evidência:** `src/pages/DesignSystemPage.tsx:81` e 82, 134, 277; `src/components/ui/button.tsx:24`. Contagem: 2 h1, 3 sombras inexistentes, 1 variante de botão (usada também em 2 diálogos)
- **Destino:** Etapa E150

#### admin-21 · Usar o botão primário padrão na tela 'Instabilidade Detectada'

- **Padronização** · impacto baixo · /admin/manutencao
- **Problema:** Na tela de falha por rota (vista em /admin/manutencao, vale para todas), 'Ir ao início' é branco no escuro e preto no claro, fora da cor primária, e os botões têm 44px, acima da escala de 32/36/40.
- **Usuário percebe:** No momento de erro o botão principal não parece do sistema.
- **Evidência:** `src/components/RouteErrorBoundary.tsx:130` e 125. Contagem: 2 botões em 1 componente
- **Correção sugerida:** linha 130: 'flex-1 h-11 rounded-xl gap-2 bg-foreground text-background hover:bg-foreground/90' → 'flex-1 h-10 gap-2' (variante default); linha 125: 'flex-1 h-11 rounded-xl gap-2 shadow-xs' → 'flex-1 h-10 gap-2'
- **Ressalva da conferência:** Os 44px são o alvo mínimo de toque no celular: usar 'flex-1 h-11 sm:h-10 gap-2' nos dois botões. Ajustar o aceite: rg 'bg-foreground|rounded-xl gap-2' = 0; botões com 40px em 1366 e 44px em 375; botão lima nos 2 temas. Rotas: escrever 'todas (componente de falha)'; /admin/manutencao só aparece por causa do dado fictício.
- **Destino:** Backlog

#### admin-22 · Tirar nomes de tabela do banco dos títulos e vazios

- **Ajuste** · impacto baixo · /admin/manutencao, /admin/ambientes-dr
- **Problema:** Títulos e mensagens de vazio citam objetos internos do banco, que não ajudam a decidir nada e alongam o título.
- **Usuário percebe:** Lê 'v_audit_events_unified' ou 'dp_environments' sem saber o que fazer.
- **Evidência:** `src/pages/AmbientesDrPage.tsx:404` e 435; `src/pages/AdminManutencaoObservabilidadePage.tsx:193` e 246, 380, 457. Contagem: 2 vazios e 4 títulos
- **Correção sugerida:** Títulos sem o parêntese; vazios → 'Nenhum ambiente cadastrado ou visível para o seu acesso.' e 'Nenhum passo de recuperação cadastrado ou visível para o seu acesso.'
- **Ressalva da conferência:** visto=false: nas capturas, /admin/manutencao mostra a tela de erro e /admin/ambientes-dr tem dados, então nenhum desses textos aparece. Opcional, mesmo padrão em /admin/operacao: 'Dead-Letter Queue (fila_processamento)' e 'Conflitos de Concorrência (folha_pagamento)' sem o parêntese, mantendo 'Dead-Letter Queue', exigido pelo teste adminOperacao-dlq-096.
- **Destino:** Backlog

### 9.19 Telas de configuração e acesso (22)

#### config-1 · Empilhar os botões do rodapé do cadastro de empresa no celular

- **Correção** · impacto alto · /empresas/novo, /empresas/editar/mock-empresa-1
- **Problema:** O rodapé é uma linha flex justify-end sem quebra; px-8 e px-12 somam mais que os 375px e o primeiro botão sai pela esquerda.
- **Usuário percebe:** No celular, 'Descartar Alterações' aparece cortado e só se lê 'erações'.
- **Evidência:** `src/pages/EmpresaFormPage.tsx:333` e 334, 338. Contagem: 1 rodapé, 2 botões, 2 rotas; 7 elementos fora da tela em 375
- **Destino:** Etapa E038

#### config-2 · Trazer o botão 'Novo Workflow' de volta para a tela no celular

- **Correção** · impacto alto · /workflows
- **Problema:** Abas e botão ficam na mesma linha flex sem quebra; a linha passa 165px dos 375px.
- **Usuário percebe:** No celular a página desliza para o lado e o botão de criar workflow não aparece.
- **Evidência:** `src/pages/WorkflowsPage.tsx:215` e 216. Contagem: 165px de rolagem horizontal em 375, nas 4 abas
- **Destino:** Etapa E003

#### config-3 · Conter as abas de 'Relógios de ponto' na largura do celular

- **Correção** · impacto alto · /integracoes
- **Problema:** A TabsList é inline-flex sem largura máxima nem rolagem própria; com 4 abas ela estoura o cartão.
- **Usuário percebe:** No celular a página inteira desliza 31px e a aba 'Justificativas' aparece cortada.
- **Evidência:** `src/components/ponto/relogio/RelogiosPanel.tsx:445`; `src/components/ui/tabs.tsx:14`. Contagem: 31px de rolagem horizontal em 375; 4 abas
- **Destino:** Etapa E002

#### config-4 · Mostrar todas as abas de Configurações, sem esconder seis delas

- **Correção** · impacto alto · /configuracoes
- **Problema:** 18 abas numa faixa única com a barra de rolagem oculta. Em 1366 cabem 12; Integ., Webhooks, Integ. Logs, Auditoria, BD e Saúde/Sync ficam fora sem indicação. Quatro nomes são abreviações.
- **Usuário percebe:** Num notebook, a pessoa não descobre que existem Auditoria ou Webhooks.
- **Evidência:** `src/pages/ConfiguracoesPage.tsx:73` e 74, 49, 51. Contagem: 6 de 18 abas ocultas em 1366; 14 de 18 em 375
- **Destino:** Etapa E039

#### config-5 · Dar nome aos controles que só mostram ícone no cadastro de empresa e no login

- **Correção** · impacto médio · /empresas/novo, /empresas/editar/mock-empresa-1, /login
- **Problema:** No celular o texto das abas some com hidden e resta só o ícone, sem nome. No login, o botão de olho não tem aria-label e sua área é só o ícone de 16px.
- **Usuário percebe:** No celular as abas do cadastro são ícones sem explicação; quem usa leitor de tela ouve só 'botão' no olho da senha.
- **Evidência:** `src/pages/EmpresaFormPage.tsx:151`; `src/pages/LoginPage.tsx:530` e 533. Contagem: todas as abas do formulário em 375 e 1 botão sem nome no login em todas as larguras
- **Correção sugerida:** EmpresaFormPage 151: remover hidden sm:inline e mostrar o texto sempre (a faixa já tem overflow-x-auto); px-6 para px-3 sm:px-6. LoginPage 528-531: acrescentar aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} e trocar right-3 por right-1 com h-9 w-9 e conteúdo centralizado.
- **Ressalva da conferência:** contagem: 3 abas sem nome em 375 e 1 botão sem nome no login. mudanca: manter o botão do olho depois do Input no código, porque os testes e2e de login usam getByLabel(/senha/).first() e o novo nome 'Mostrar senha' também casa. O px-6 fica na linha 148.
- **Destino:** Backlog

#### config-6 · Igualar a distância entre rótulo e campo no componente Label

- **Padronização** · impacto médio · /login, /workflows, /empresas/novo, /empresas/editar/mock-empresa-1, /administracao-papeis
- **Problema:** O Label não define display. Como elemento em linha, ele ignora a margem vertical do space-y-2; quando está dentro de um flex, a margem funciona. O mesmo formulário fica com duas distâncias.
- **Usuário percebe:** No login, 'Email' fica colado ao campo e 'Senha' fica afastado do dela.
- **Evidência:** `src/components/ui/label.tsx:1`; `src/pages/LoginPage.tsx:483`; `src/pages/WorkflowsPage.tsx:244`. Contagem: no login, do centro do texto ao campo: 11px em 'Email' e 17px em 'Senha'; 1 componente corrige as telas que usam space-y-2
- **Correção sugerida:** label.tsx: acrescentar block ao labelVariants. WorkflowsPage, blocos das linhas 243, 255, 281 e 332: &lt;div> para &lt;div className="space-y-2">.
- **Ressalva da conferência:** aceite: 'Senha' divide a linha com o link 'Esqueci minha senha', que é mais alto, então sobra 1 a 2px de diferença. Escrever: 'a margem entre rótulo (ou linha do rótulo) e campo é de 8px nos dois, com diferença visual de até 2px'.
- **Destino:** Backlog

#### config-7 · Separar os botões do rodapé das janelas no celular

- **Padronização** · impacto médio · /usuarios, /administracao-papeis
- **Problema:** O DialogFooter empilha os botões em telas pequenas, mas só tem espaço horizontal (sm:space-x-2); no celular a distância é 0.
- **Usuário percebe:** 'Enviar convite' e 'Cancelar' ficam grudados e é fácil tocar no errado.
- **Evidência:** `src/components/ui/dialog.tsx:48`. Contagem: 0px entre botões em 375 nas 2 janelas vistas; 1 componente compartilhado
- **Destino:** Etapa E041

#### config-8 · Colocar botão de ação nos estados vazios de usuários e workflows

- **Correção** · impacto médio · /usuarios, /workflows
- **Problema:** O vazio de usuários chama EmptyList sem onCreate e gera 'Não há usuário cadastrados ainda. Comece criando o primeiro!' sem botão. O de workflows é só texto.
- **Usuário percebe:** A tela manda criar o primeiro item, com erro de português, e não oferece onde clicar.
- **Evidência:** `src/pages/UsuariosPage.tsx:120`; `src/components/ui/empty-state.tsx:87`; `src/pages/WorkflowsPage.tsx:364`. Contagem: 2 estados vazios sem ação; o de usuários ocupa cerca de 340px
- **Correção sugerida:** UsuariosPage 120: trocar EmptyList por EmptyState com título 'Nenhum usuário nesta empresa', ação 'Convidar usuário' (setConvidarAberto(true)) e className py-8. WorkflowsPage 361-367: usar EmptyState com ação 'Novo Workflow' (setOpen(true)) e className py-8.
- **Ressalva da conferência:** usuario_percebe: não dizer que não há onde clicar, pois 'Convidar usuário' e 'Novo Workflow' existem no topo. Escrever: 'a tela manda criar o primeiro, com erro de português, e o botão está longe do texto'. contagem: o bloco de usuários mede cerca de 312px, não 340. mudanca: passar a ação só quando houver empresaAtualId, como no botão do topo (que fica desabilitado sem empresa). Se corrigir a frase em empty-state.tsx:87, incluir o arquivo na lista.
- **Destino:** Backlog

#### config-9 · Exibir o CNPJ da empresa com pontuação

- **Correção** · impacto médio · /empresas, /empresas/editar/mock-empresa-1
- **Problema:** O CNPJ é impresso como veio do banco, embora exista formatCNPJ em src/utils/format.ts:177.
- **Usuário percebe:** Aparece 12345678000190 em vez de 12.345.678/0001-90, difícil de conferir.
- **Evidência:** `src/pages/EmpresasPage.tsx:118`; `src/pages/EmpresaFormPage.tsx:118`. Contagem: 2 pontos em 2 telas
- **Correção sugerida:** EmpresasPage 118: empresa.cnpj || 'CNPJ não informado' para formatCNPJ(empresa.cnpj, 'CNPJ não informado'), com tabular-nums. EmpresaFormPage 118: ${empresa?.cnpj} para ${formatCNPJ(empresa?.cnpj)}.
- **Ressalva da conferência:** mudanca: importar formatCNPJ de '@/utils/format' nos dois arquivos. Na aba Empresa de /configuracoes o CNPJ também aparece sem pontuação; opcional incluir.
- **Destino:** Backlog

#### config-10 · Trazer o ícone do título para a paleta em Papéis e Configurações

- **Padronização** · impacto baixo · /administracao-papeis, /configuracoes
- **Problema:** Papéis usa índigo/violeta e text-white, cores fora dos tokens. Configurações usa cinza até foreground com ícone primary-foreground: no tema claro fica escuro sobre escuro.
- **Usuário percebe:** Um ícone roxo que não existe no resto do sistema e, no tema claro, uma engrenagem que não se enxerga.
- **Evidência:** `src/pages/AdministracaoPapeisPage.tsx:161` e 162; `src/pages/ConfiguracoesPage.tsx:70`. Contagem: 2 telas
- **Correção sugerida:** Papéis: text-white para text-primary-foreground e from-indigo-500 to-violet-600 para from-primary to-primary-glow. Configurações 70: from-muted-foreground to-foreground para from-primary to-primary-glow.
- **Ressalva da conferência:** usuario_percebe: 'não existe no resto do sistema' é falso, porque OnboardingPage:607, SSTKPIs:49 e FolhaKPIs:141 também usam índigo/roxo. Escrever 'um ícone roxo fora da paleta do sistema'.
- **Destino:** Backlog

#### config-11 · Ajustar proporção e densidade de /empresas

- **Ajuste** · impacto médio · /empresas
- **Problema:** A barra de busca e ações tem 44px, acima do padrão de 36px, e soma mb-6 ao espaço que o layout já dá. O estado 'Ativa' é um ícone cinza de pessoas, não um selo.
- **Usuário percebe:** Barra maior que nas outras telas e dificuldade de ver quais empresas estão ativas.
- **Evidência:** `src/components/ui/data-table-toolbar.tsx:54` e 176, 46; `src/pages/EmpresasPage.tsx:131`. Contagem: 3 controles de 44px; 1 margem duplicada; 1 campo de busca sem rótulo
- **Correção sugerida:** data-table-toolbar 54, 153 e 176: h-11 para h-9 (w-11 para w-9); 46: remover mb-6; campo da linha 50: acrescentar aria-label={searchPlaceholder}. EmpresasPage 131: ícone Users para CheckCircle dentro de Badge, com text-success-text se ativa e text-muted-foreground se inativa.
- **Ressalva da conferência:** problema e contagem: tirar a margem mb-6 duplicada (não existe). mudanca: NÃO remover mb-6, pois outras telas usam a barra fora de space-y-6. h-11 aparece em 8 linhas (54, 82, 103, 113, 126, 153, 165, 176): trocar todas por h-11 md:h-9 (e w-11 md:w-9 em 153), mantendo 44px no toque. text-success-text não existe no CSS: usar text-success, cuja leitura é resolvida pela correção E043. Importar Badge e CheckCircle e tirar Users do import. aceite: em 1366px busca e botões medem 36px e em 375px 44px; rg "h-11" src/components/ui/data-table-toolbar.tsx | rg -v "md:h-9|sm:hidden|w-full" dá 0.
- **Destino:** Backlog

#### config-12 · Ajustar proporção e densidade do cadastro de empresa

- **Ajuste** · impacto médio · /empresas/novo, /empresas/editar/mock-empresa-1
- **Problema:** Formulário em largura total: CNPJ chega a 1370px em 1920 e UF, de 2 letras, tem 326px em 1366. Há dois botões principais com a mesma ação e textos diferentes; na edição o rodapé diz 'Finalizar Cadastro'. Rótulo de 12px ao lado de rótulos de 14px.
- **Usuário percebe:** Campos enormes para dados curtos e dúvida sobre qual botão salva.
- **Evidência:** `src/pages/EmpresaFormPage.tsx:343` e 177, 325, 278, 166. Contagem: 2 botões principais; 1 formulário sem largura máxima; 1 rótulo e 1 raio fora do padrão
- **Correção sugerida:** Envolver abas e rodapé em max-w-4xl mx-auto w-full. Linha 177: md:grid-cols-1 para md:grid-cols-2. UF: limitar a max-w-24. Linha 278: remover text-xs. Linha 166: rounded-3xl para rounded-2xl. Retirar o botão de salvar do topo (126-138) e, no rodapé, usar 'Salvar Alterações' na edição e 'Cadastrar Empresa' no cadastro.
- **Ressalva da conferência:** mudanca: rounded-3xl aparece também na linha 168 (camada 'Logo Empresa'); trocar nas duas. contagem: 1 raio fora do padrão em 2 linhas. Fazer depois de config-1, pois os dois alteram o rodapé.
- **Destino:** Backlog

#### config-13 · Ajustar espaço e alinhamento de /usuarios

- **Ajuste** · impacto baixo · /usuarios · **só pelo código**
- **Problema:** O cartão de bloqueios tem mt-6 somado ao espaço entre seções. A coluna 'Erros', numérica, fica à esquerda.
- **Usuário percebe:** Vão maior que o normal entre os blocos e números que não se comparam em coluna.
- **Evidência:** `src/pages/UsuariosPage.tsx:166`; `src/components/usuarios/BloqueiosLoginCard.tsx:114`. Contagem: 1 margem duplicada; 1 coluna numérica à esquerda
- **Destino:** Refutado na segunda conferência: O defeito principal não existe. O mt-6 não se soma ao espaço do layout: as margens verticais se fundem. A medição fecha exata: 162 (início) + 312 (bloco vazio) + 24 = 498, a posição medida do cartão. O aceite de 24px já passa hoje. Sobra só uma coluna numérica à esquerda, não vista em imagem (a captura mostra erro no cartão), fraco demais para achado próprio.

#### config-14 · Ajustar proporção e densidade de /administracao-papeis

- **Ajuste** · impacto médio · /administracao-papeis
- **Problema:** A tabela começa em y=533 com linhas de 65px: só 3 de 12 aparecem. Data com segundos e UUID quebram em 2 linhas no histórico. Os botões de Ações mudam de lugar a cada linha. O aviso usa termos de banco de dados. 'Administrador' usa o vermelho de erro.
- **Usuário percebe:** É preciso rolar muito para ver poucas pessoas, e os avisos parecem mensagens de programador.
- **Evidência:** `src/pages/AdministracaoPapeisPage.tsx:70` e 367, 281, 74, 191. Contagem: 3 de 12 linhas em 1366 (meta 8); botões de Ações entre x=1191 e x=1257
- **Correção sugerida:** Linha 70: toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) e whitespace-nowrap na célula. Linhas 260 e 367: UUID em block max-w-40 truncate com title. Linha 281: flex-wrap gap-1 para flex-nowrap justify-end gap-1. Células das tabelas: py-2. Linha 74: 'destructive' para 'secondary'. Aviso da linha 191: 'Nenhum papel cadastrado ainda. Enquanto isso, vale o perfil do sistema antigo.', com o detalhe técnico removido.
- **Ressalva da conferência:** mudanca, aviso: 'vale o perfil do sistema antigo' é FALSO; com a tabela vazia ninguém vê os dados de governança. Usar: 'Nenhum papel cadastrado. Até alguém receber o papel de administrador, os dados de LGPD e auditoria não aparecem para ninguém.' O teste src/pages/__tests__/AdministracaoPapeisPage.test.tsx:201-208 exige 'dp_has_role()' e o nome da migration no aviso: atualizar o teste na mesma PR ou manter o detalhe técnico em texto secundário. UUID: truncar só na linha 367 e em 'Concedido por'; na 260 ele já cabe em 1 linha e é a única identificação da pessoa. contagem: tirar '(meta 8)', pois com linha de 48px cabem cerca de 5. aceite: 'subsistema dp_' existe também nas linhas 5, 8, 156, 160, 252 e 442; trocar por rg "return 'destructive'|dp_\\* está vazia" dá 0.
- **Destino:** Backlog

#### config-15 · Ajustar proporção e alinhamento das abas de /configuracoes

- **Ajuste** · impacto médio · /configuracoes
- **Problema:** Campos com até 1170px em 1920, enquanto a aba Ponto usa só 448px. O botão Salvar tem 3 tamanhos. Benefícios mostra o código 'plano_saude' e valor à esquerda. Comissão mostra '23.5%' e data com segundos. A faixa superior muda de cor por aba, sem significado.
- **Usuário percebe:** Cada aba parece um sistema diferente, com botões, larguras e formatos próprios.
- **Evidência:** `src/components/settings/InlineTabs.tsx:87` e 210, 305; `src/components/settings/ComissaoConfigTab.tsx:237` e 232; `src/components/settings/BeneficiosSettingsTab.tsx:214` e 205, 132; `src/components/settings/MFASetup.tsx:261`; `src/components/settings/UserRolesTab.tsx:202`. Contagem: Salvar com 44, 36 e 32px; pelo menos 4 cores de faixa superior; 2 percentuais com ponto decimal
- **Correção sugerida:** Abas de formulário: max-w-4xl mx-auto (Ponto: max-w-md para o mesmo). Botões Salvar: px-8 h-11 para h-9 com o padding padrão. Faixa: from-xp to-store, from-warning to-destructive e demais para from-primary to-primary-glow. Benefícios: valor e cabeçalho com text-right tabular-nums; tipo com rótulo legível ('Plano de saúde'). Comissão 235 e 237: toLocaleString('pt-BR') no percentual; 232: dateStyle e timeStyle 'short'. MFASetup: agrupar 'Ativar 2FA' e 'Ver Códigos' em flex flex-wrap gap-2, ambos h-9. UserRolesTab 202: 'user' para 'Usuário'.
- **Ressalva da conferência:** contagem: nos botões de salvar das abas há 44px (InlineTabs 87, 210, 352 e Comissão 197) e 36px (Empresa); o de 32px não foi encontrado, tirar. mudanca: 'Tipo' de benefício é texto livre digitado pelo usuário, então o rótulo legível precisa de alternativa (sem código conhecido, mostrar o texto como está). InlineTabs 493 (janela de alerta, h-11 mt-2) também deve ir a h-9 para o aceite valer. A faixa from-warning to-destructive do MFASetup:184 indica 2FA desligado: manter, tem significado.
- **Destino:** Backlog

#### config-16 · Ajustar proporção e alinhamento dos cartões de /integracoes

- **Ajuste** · impacto médio · /integracoes
- **Problema:** Cartões da mesma linha com alturas diferentes. O botão do WhatsApp tem 36px sem ícone, e os demais 32px com ícone. Emojis de 24px fazem papel de ícone. A tabela de coletores só começa em y=977.
- **Usuário percebe:** Bordas inferiores desencontradas e botões em alturas diferentes; para ver os relógios é preciso rolar a tela inteira.
- **Evidência:** `src/pages/IntegracoesPage.tsx:77` e 135, 84, 114. Contagem: alturas 214, 198 e 178px na 1ª linha em 1366; 7 cartões em 3 colunas deixam 719px vazios
- **Correção sugerida:** Cartões (79, 113, 152, 193, 243) e seus invólucros: h-full flex flex-col, com o botão em mt-auto. Linha 77: lg:grid-cols-3 para lg:grid-cols-4. Botão da linha 133: size="sm", com ícone Settings h-4 w-4 como os demais. Emojis text-2xl para ícone lucide h-5 w-5 em quadro p-2 rounded-lg bg-muted. Rótulos dos botões: 'Configurar' em todos, exceto importação.
- **Ressalva da conferência:** mudanca: retirar 'lg:grid-cols-3 para lg:grid-cols-4'. Em 1366 cada cartão cairia para cerca de 253px (205px úteis) e, a partir de 1024px, menos ainda; título, ícone e selo não cabem e o título já quebra em 2 linhas com 3 colunas. Manter 3 colunas. problema e usuario_percebe: tirar a tabela em y=977, que a mudança não resolve. Os emojis de Contabilidade, eSocial e Relógio são texto na lista integracoesFixas (campo icon): trocar por componente lucide ali também.
- **Destino:** Backlog

#### config-17 · Corrigir a coluna SLA repetida na tabela de Execuções

- **Correção** · impacto médio · /workflows
- **Problema:** O cabeçalho tem 8 colunas, com 'SLA' duas vezes, mas cada linha tem 7 células. A última coluna fica sempre vazia e o texto de vazio ocupa só 6 colunas.
- **Usuário percebe:** Aparece uma segunda coluna 'SLA' no fim da tabela, sempre em branco.
- **Evidência:** `src/pages/WorkflowsPage.tsx:438` e 440, 446. Contagem: 8 cabeçalhos para 7 células
- **Destino:** Etapa E134

#### config-18 · Ajustar textos, ícones e controles de /workflows

- **Ajuste** · impacto médio · /workflows
- **Problema:** A lista de tipos é montada do código: sai 'Ferias', 'Admissao' e 'Custom', com emoji. O cartão mostra o código do tipo. Botões de linha têm 28px. A janela só tem 'Criar Workflow', sem Cancelar.
- **Usuário percebe:** Palavras sem acento, emojis no lugar de ícones e uma janela sem botão de desistir.
- **Evidência:** `src/pages/WorkflowsPage.tsx:275` e 382, 404, 344. Contagem: 8 tipos sem rótulo próprio; 3 botões h-7 por definição ou execução
- **Correção sugerida:** Criar mapa tipoLabels (Férias, Afastamento, Ajuste de ponto, Despesa, Documento, Admissão, Desligamento, Personalizado) e usar nas linhas 275, 400, 471 e 582. Emojis de tipoIcons para ícones lucide h-4 w-4. h-7 para h-8 nas linhas 404, 515 e 527. Janela: DialogFooter com 'Cancelar' (outline) e 'Criar Workflow', ambos sem w-full a partir de sm.
- **Ressalva da conferência:** contagem: 3 botões h-7 no arquivo (Excluir por definição; Aprovar e Rejeitar por execução). mudanca: trocar também os emojis de reserva '⚙️' (382) e '📋' (471) e prever tipo desconhecido (mostrar o texto original).
- **Destino:** Backlog

#### config-19 · Tornar a área de envio da importação usável por teclado e com texto verdadeiro

- **Correção** · impacto alto · /importacao
- **Problema:** A área é uma div com onClick, sem foco nem papel de botão. O texto promete 'Arraste', mas não há onDrop. O subtítulo diz 'Excel ou CSV' e o campo aceita só .xlsx.
- **Usuário percebe:** Quem arrasta o arquivo não consegue enviar, quem usa só o teclado não alcança a área e quem tem CSV não consegue escolher.
- **Evidência:** `src/pages/ImportacaoPage.tsx:80` e 84, 71. Contagem: 1 área clicável sem foco; 2 textos incorretos; 0 ocorrências de onDrop no arquivo
- **Correção sugerida:** Linha 79: div para button type="button" com w-full e focus-visible:ring-2 focus-visible:ring-ring. Linha 84: 'Arraste ou clique para selecionar' para 'Clique para escolher a planilha'. Linha 71: 'via Excel ou CSV' para 'a partir de uma planilha Excel (.xlsx)'.
- **Ressalva da conferência:** mudanca: dentro do button, trocar os &lt;p> por &lt;span className="block"> (p em button é HTML inválido). arquivos: acrescentar src/pages/__tests__/ImportacaoPage.test.tsx, que procura 'Arraste ou clique para selecionar' nas linhas 86, 146 e 160 e quebraria.
- **Destino:** Backlog

#### config-20 · Ajustar largura e contorno de /importacao

- **Ajuste** · impacto médio · /importacao
- **Problema:** O conteúdo tem 576px centralizados sob um título à esquerda, com 243px vazios de cada lado em 1366 e cerca de 520px em 1920. A borda tracejada quase some no escuro. Cartões vizinhos usam p-8, p-4 e p-6.
- **Usuário percebe:** Uma coluna estreita solta no meio da tela, e a área de envio não parece uma área de envio.
- **Evidência:** `src/pages/ImportacaoPage.tsx:76` e 81, 95, 216. Contagem: 576 de 1062px usados em 1366; 3 espaçamentos internos em 3 cartões; 1 coluna de salário à esquerda
- **Correção sugerida:** Linha 76: max-w-xl para max-w-4xl e space-y-4 para space-y-6. Linha 78: p-8 para p-6. Linha 95: p-4 para p-6. Linha 81: border-border/50 para border-muted-foreground/50 e p-12 para p-8. Linhas 184 e 216: acrescentar text-right tabular-nums.
- **Ressalva da conferência:** A coluna de salário (184 e 216) só aparece depois de carregar a planilha; foi vista só no código.
- **Destino:** Backlog

#### config-21 · Dar leitura aos textos apagados do login

- **Correção** · impacto médio · /login
- **Problema:** Textos de 12px usam branco a 35% e 40% e cinza a 50%. Os contrastes medidos são 3,21, 3,77 e 2,42 no escuro (1,98 no claro), abaixo de 4,5.
- **Usuário percebe:** As descrições dos recursos e a linha de segurança no rodapé quase não se leem.
- **Evidência:** `src/pages/LoginPage.tsx:268` e 233, 634. Contagem: 6 de 24 textos reprovados em 1366; 1 de 10 em 375
- **Correção sugerida:** Linha 268: text-white/35 para text-white/60. Linha 233: text-white/40 para text-white/60. Linha 634: text-muted-foreground/50 para text-muted-foreground.
- **Destino:** Backlog

#### config-22 · Corrigir a hierarquia do título na página 404

- **Ajuste** · impacto baixo · /rota-inexistente
- **Problema:** O h1 é o número '404', com 60px e 30% de opacidade; a mensagem útil é o h2. O botão principal diz 'Dashboard', sem indicar a ação.
- **Usuário percebe:** O maior elemento da tela é um número apagado que não ajuda, e o botão não diz o que faz.
- **Evidência:** `src/pages/NotFoundPage.tsx:13` e 14, 16. Contagem: 1 texto de 60px (máximo de vitrine: 30px)
- **Destino:** Retirado da lista: duplicado de nave-26

### 9.20 Percurso do administrador (27)

#### perc-admin-1 · Mostrar o rótulo da aba ativa na ficha do colaborador

- **Correção** · impacto alto · /colaboradores/:id
- **Problema:** As 9 abas da ficha não têm 'relative z-10', exigido pelo próprio componente: o indicador cobre ícone e texto da aba ativa. Também falta inline-flex e nowrap, então o ícone fica acima do texto e a barra chega a 74px.
- **Usuário percebe:** A aba em que está aparece como um retângulo vazio; 'Jornada & Ponto' quebra em 2 ou 3 linhas.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:342` e 339; `src/components/ui/animated-tabs.tsx:116`. Contagem: 9 abas em 1 tela; visto nos temas claro e escuro
- **Destino:** Etapa E013

#### perc-admin-2 · Desfazer a sobreposição das 5 etapas do pipeline da folha

- **Correção** · impacto alto · /folha/calcular
- **Problema:** Em 1366 o cartão tem cerca de 700px e divide 5 colunas (~117px cada) com ícone, texto, selo e seta na mesma linha. O conteúdo não cabe e invade a etapa seguinte.
- **Usuário percebe:** 'Fechamen' cortado, selo 'Pendente' em cima do ícone vizinho; não dá para ler em que etapa a folha está.
- **Evidência:** `src/components/folha/FolhaPipeline.tsx:86` e 34. Contagem: 5 etapas em 1 componente
- **Destino:** Etapa E011

#### perc-admin-3 · Mostrar Colaboradores como número, não como R$, nos indicadores da folha

- **Correção** · impacto alto · /folha/calcular
- **Problema:** Todos os 7 cartões usam formato de moeda, inclusive a contagem de pessoas. 'Total Bruto' usa seta de queda. O esqueleto tem 6 cartões e o conteúdo tem 7, o que faz a grade saltar.
- **Usuário percebe:** Lê 'Colaboradores R$ 0,00' e vê seta para baixo em proventos.
- **Evidência:** `src/components/folha/FolhaKPIs.tsx:49` e 91, 100, 77, 88. Contagem: 1 valor, 1 ícone e 1 esqueleto (6 contra 7 cartões)
- **Destino:** Etapa E012

#### perc-admin-4 · Subir a etapa da folha para antes dos gráficos e separar os cartões colados

- **Ajuste** · impacto alto · /folha/calcular
- **Problema:** Os gráficos (y~400 a 680) vêm antes do pipeline, que só começa em ~705px. A coluna esquerda não tem espaçamento vertical: pipeline e quadro de validação ficam a 0px, enquanto a direita usa 24px.
- **Usuário percebe:** Precisa rolar para saber se a folha está calculada ou fechada, e vê dois cartões grudados.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:332` e 335, 359. Contagem: 1 bloco fora de ordem; 1 coluna sem espaçamento
- **Destino:** Etapa E088

#### perc-admin-5 · Agrupar as ações secundárias da folha em um menu 'Mais ações'

- **Ajuste** · impacto médio · /folha/calcular
- **Problema:** O topo tem 13 a 14 controles em 3 linhas com o mesmo peso visual. Rubricas, lançamentos, 13º, simulador e relatório competem com calcular, encerrar e pagar.
- **Usuário percebe:** Um paredão de botões antes de qualquer número; a ação principal não se destaca.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:288` e 289, 326. Contagem: 13 a 14 controles em 3 linhas
- **Destino:** Virou proposta, porque muda a estrutura do sistema

#### perc-admin-6 · Dizer por que 'Encerrar' está desabilitado

- **Ajuste** · impacto médio · /folha/calcular
- **Problema:** O botão depende da situação do fechamento, mas fica apagado sem dica nem texto de apoio.
- **Usuário percebe:** Quer fechar a folha, o botão não responde e não sabe o que falta.
- **Evidência:** `src/pages/FolhaPagamentoPage.tsx:296`. Contagem: 1 botão
- **Correção sugerida:** Envolver o botão em Tooltip (com &lt;span tabIndex={0}> por estar desabilitado): 'Calcule a folha antes de encerrar' ou 'Folha já encerrada', conforme o status de fechamento já disponível. Nenhuma mudança na regra.
- **Destino:** Backlog

#### perc-admin-7 · Parar de cortar data e mensagem na trilha da folha

- **Correção** · impacto médio · /folha/calcular
- **Problema:** O bloco de texto não tem min-w-0 e a mensagem tem largura máxima fixa de 300px, maior que a coluna. O conteúdo alarga a área de rolagem e a borda direita corta. O tipo do evento sai cru.
- **Usuário percebe:** Lê '25/12 11' sem os minutos, frases cortadas e 'VALIDACAO' sem acento.
- **Evidência:** `src/components/folha/FolhaAuditTimeline.tsx:64` e 78, 67. Contagem: 1 componente; todas as linhas da trilha
- **Destino:** Etapa E088

#### perc-admin-8 · Dar nome às séries do gráfico de evolução da folha

- **Correção** · impacto médio · /folha/calcular
- **Problema:** As duas linhas do gráfico não têm 'name', então a legenda mostra o nome interno do campo.
- **Usuário percebe:** A legenda diz 'proventosMedios'.
- **Evidência:** `src/components/folha/FolhaDashboard.tsx:155` e 147. Contagem: 2 séries
- **Destino:** Retirado da lista: duplicado de folha-6

#### perc-admin-9 · Mostrar inteiros os rótulos da Saúde RH no Dashboard

- **Correção** · impacto alto · /dashboard
- **Problema:** As métricas ficam em 2 colunas dentro de uma coluna estreita e o rótulo é truncado. O próprio código já registra o problema, mas só corrige o modo compacto, que o Dashboard não usa.
- **Usuário percebe:** Lê 'P...', 'F...' ou só '.' ao lado das porcentagens e não sabe o que é cada uma.
- **Evidência:** `src/components/dashboard/WorkforceHealthScore.tsx:237` e 258. Contagem: todos os rótulos de métrica do componente
- **Destino:** Etapa E010

#### perc-admin-10 · Exibir a Saúde RH uma vez só no Dashboard

- **Ajuste** · impacto médio · /dashboard
- **Problema:** A mesma nota de saúde aparece no cartão ao lado do Painel de Comando e de novo, logo abaixo, no cartão de saúde e resumo. Isso empurra Alertas e Próximas Atividades para y~713.
- **Usuário percebe:** Vê duas vezes a nota 64 e precisa rolar para ver os alertas.
- **Evidência:** `src/pages/DashboardPage.tsx:592` e 614; `src/components/dashboard/SaudeResumoCard.tsx:23`. Contagem: 2 exibições na mesma tela
- **Destino:** Etapa E084

#### perc-admin-11 · Ajustar a grade de indicadores do Dashboard para 4 colunas

- **Correção** · impacto médio · /dashboard
- **Problema:** A grade tem 5 colunas e só 4 cartões, deixando uma coluna vazia de ~215px.
- **Usuário percebe:** Um buraco à direita dos indicadores, como se faltasse um cartão.
- **Evidência:** `src/pages/DashboardPage.tsx:531`. Contagem: 1 grade; 4 cartões em 5 colunas
- **Destino:** Etapa E084

#### perc-admin-12 · Renomear 'Férias Pendentes' para o que o cartão conta

- **Correção** · impacto médio · /dashboard
- **Problema:** O cartão conta férias já aprovadas que começam em até 30 dias, mas o título diz 'Pendentes', palavra que em Férias significa aguardando aprovação.
- **Usuário percebe:** Acha que há férias para aprovar e, no módulo, encontra outro número.
- **Evidência:** `src/pages/DashboardPage.tsx:563` e 109. Contagem: 1 cartão
- **Correção sugerida:** title 'Férias Pendentes' -> 'Férias a iniciar'; manter 'Próximos 30 dias'. A consulta não muda.
- **Destino:** Backlog

#### perc-admin-13 · Rebaixar o botão 'Configurações' e tirar a cara de botão da competência

- **Ajuste** · impacto médio · /dashboard
- **Problema:** 'Configurações' usa a variante mais chamativa e vira o destaque da tela, apesar de ser ação eventual. A competência tem borda, sombra e 44px de altura, mas é só texto.
- **Usuário percebe:** O olho vai para Configurações; clica em '12/2026' para trocar o mês e nada acontece.
- **Evidência:** `src/components/dashboard/DashboardHeader.tsx:46` e 59. Contagem: 1 botão e 1 falso botão
- **Destino:** Etapa E084

#### perc-admin-14 · Deixar só pendências no Painel de Comando

- **Ajuste** · impacto médio · /dashboard
- **Problema:** Quatro botões de manutenção ficam dentro do painel de pendências e repetem as ações do cartão Status do Sistema. A mensagem 'Tudo tranquilo hoje!' só aparece depois deles, e o 1o rótulo é cortado.
- **Usuário percebe:** No lugar do que precisa resolver, vê 'Limpar Cache' e 'Limpeza'; lê 'Admissões previstas h...'.
- **Evidência:** `src/components/dashboard/MorningBriefing.tsx:271` e 335, 234. Contagem: 4 botões, 1 mensagem fora de ordem, 1 rótulo cortado
- **Destino:** Virou proposta, porque muda a estrutura do sistema

#### perc-admin-15 · Remover sinais falsos de clique em Próximas Atividades

- **Correção** · impacto médio · /dashboard
- **Problema:** Os itens ganham brilho ao passar o mouse e 'Ver todas' é azul como link, mas nenhum tem ação.
- **Usuário percebe:** Clica na atividade para abrir o registro e nada acontece.
- **Evidência:** `src/components/dashboard/ProximasAtividadesCard.tsx:87` e 134. Contagem: todos os itens da lista e 1 falso link
- **Destino:** Etapa E084

#### perc-admin-16 · Fechar o vazio de ~350px entre indicadores e abas em Férias

- **Correção** · impacto alto · /ferias
- **Problema:** O painel lateral de insights tem ~476px e divide a linha com indicadores bem mais baixos. Sobra um vazio de y 336 a 695, com ~790px de largura, e as abas descem para y~695.
- **Usuário percebe:** Meia tela em branco; precisa rolar para chegar às solicitações.
- **Evidência:** `src/pages/FeriasPage.tsx:326` e 331; `src/components/ferias/FeriasInsights.tsx:95`. Contagem: 1 tela; ~350px por ~790px vazios
- **Destino:** Etapa E020

#### perc-admin-17 · Dar largura total à tabela de Exames e alinhar 'Novo Exame'

- **Ajuste** · impacto alto · /exames
- **Problema:** O gráfico lateral tira ~270px da tabela em 1366. Selo de resultado e médico quebram em até 3 linhas e cada linha chega a 81px. O botão fica ~12px abaixo dos filtros e o texto da busca é cortado.
- **Usuário percebe:** Só 4 de 11 exames na tela, botão desalinhado e busca 'Buscar por colaborador ou n'.
- **Evidência:** `src/pages/ExamesPage.tsx:217` e 218, 219; `src/components/exames/ExameTable.tsx:127`. Contagem: 11 linhas de 81px; 1 botão desalinhado em 12px
- **Destino:** Etapa E098

#### perc-admin-18 · Tornar visível a barra 'Retorno' no gráfico de exames

- **Correção** · impacto médio · /exames
- **Problema:** A série usa bg-accent, cor neutra de fundo quase igual ao trilho da barra nos dois temas.
- **Usuário percebe:** 'Retorno' tem quantidade, mas a barra parece vazia.
- **Evidência:** `src/components/exames/ExameTipoChart.tsx:18`. Contagem: 1 de 5 séries
- **Correção sugerida:** 'bg-accent' -> 'bg-info'.
- **Destino:** Backlog

#### perc-admin-19 · Impedir a quebra de CPF e do selo de passagem na lista de colaboradores

- **Correção** · impacto médio · /colaboradores
- **Problema:** CPF e selo '2ª passagem' não têm nowrap e quebram em duas linhas em 1366. A coluna é centralizada, o que também dificulta comparar números.
- **Usuário percebe:** Lê '111.222.333-' em uma linha e '44' na outra; só 4 de 13 pessoas cabem na tela.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:202` e 224, 78. Contagem: 1 coluna e 1 selo; 13 linhas de 67px
- **Destino:** Etapa E014

#### perc-admin-20 · Remover o selo verde de verificado que aparece em toda ficha

- **Correção** · impacto médio · /colaboradores/:id
- **Problema:** O escudo verde sobre a foto é fixo no código e não depende de nenhum dado; aparece inclusive em pessoa desligada.
- **Usuário percebe:** Entende que o cadastro foi verificado ou que a pessoa está ativa, sem que isso seja verdade.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:297` e 298. Contagem: 1 selo em todas as fichas
- **Destino:** Etapa E086

#### perc-admin-21 · Pôr as ações de clínica em uma linha e a lupa dentro da busca

- **Correção** · impacto médio · /admin/sst/clinicas
- **Problema:** Três botões de ícone ficam soltos em uma coluna de 128px e a lixeira cai para a 2a linha, deixando a linha com 105px. A lupa fica fora do campo de busca.
- **Usuário percebe:** Só 2 clínicas visíveis, lixeira desalinhada e lupa solta à esquerda do campo.
- **Evidência:** `src/pages/AdminClinicasPartnersPage.tsx:482` e 521, 243. Contagem: 3 botões por linha; 3 linhas de 105px; 1 lupa
- **Destino:** Etapa E031

#### perc-admin-22 · Tirar a barra solta e os segundos da lista de agendamentos

- **Correção** · impacto médio · /admin/sst/agendamentos
- **Problema:** Agendamento sem clínica imprime cidade e UF vazias, sobrando '/'. A data usa o formato completo, com segundos.
- **Usuário percebe:** Vê um '/' sozinho embaixo do traço e horário '21:00:00'.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:467` e 475. Contagem: 1 célula de clínica e 2 datas (tabela L475 e janela de ação L530)
- **Correção sugerida:** Mostrar cidade/UF só quando houver cidade; trocar toLocaleString('pt-BR') por formatDateTime de '@/utils/format', conferindo que sai 'dd/MM/yyyy HH:mm'.
- **Destino:** Backlog

#### perc-admin-23 · Trocar o jargão e deixar um só botão primário no agendamento de exame

- **Ajuste** · impacto médio · /admin/sst/agendamentos
- **Problema:** O subtítulo cita o nome da fórmula de distância. A janela tem dois botões limão: buscar clínicas e confirmar.
- **Usuário percebe:** Lê '(Haversine)' sem entender e hesita entre os dois botões destacados.
- **Evidência:** `src/pages/AdminAgendamentoExamesPage.tsx:245` e 298, 364. Contagem: 2 textos e 1 botão
- **Destino:** Retirado da lista: duplicado de sst-30. Levar os títulos 'Agendamento de exames' e 'Novo agendamento'

#### perc-admin-24 · Explicar o vazio filtrado em Divergências de ponto e oferecer limpar filtros

- **Ajuste** · impacto alto · /admin/ponto/divergencias
- **Problema:** A tela abre filtrada em 'Sem batida' e 'Não resolvidas'. Sem resultado, mostra um check verde de 48px, igual a 'tudo certo', mesmo podendo haver divergências de outro tipo.
- **Usuário percebe:** Conclui que não há nada a resolver e segue para a folha.
- **Evidência:** `src/pages/AdminPontoDivergenciasPage.tsx:60` e 318. Contagem: 1 estado vazio
- **Correção sugerida:** Com qualquer filtro ou busca ativa: ícone Search h-8 w-8 text-muted-foreground, texto 'Nenhuma divergência "Sem batida" não resolvida' (conforme o filtro) e botão outline 'Ver todas', que põe tipo e status em 'todos' e limpa a busca. Check verde só sem filtro.
- **Destino:** Backlog

#### perc-admin-25 · Dizer de onde vem o ASO quando a lista está vazia

- **Ajuste** · impacto médio · /admin/sst/aso
- **Problema:** A tabela vazia só diz 'Nenhum ASO encontrado', sem explicar a origem nem separar lista vazia de filtro sem resultado.
- **Usuário percebe:** Não sabe se falta cadastrar, esperar a clínica ou trocar o filtro.
- **Evidência:** `src/pages/AdminAsoWorkflowPage.tsx:284`. Contagem: 1 estado vazio
- **Destino:** Etapa E121

#### perc-admin-26 · Acertar o formato aceito na Importação

- **Correção** · impacto médio · /importacao
- **Problema:** O subtítulo promete Excel ou CSV, mas a área de envio e o seletor de arquivo só aceitam .xlsx.
- **Usuário percebe:** Prepara um CSV e não consegue selecioná-lo.
- **Evidência:** `src/pages/ImportacaoPage.tsx:71` e 85. Contagem: 2 textos em contradição
- **Destino:** Retirado da lista: duplicado de config-19

#### perc-admin-27 · Explicar os botões apagados e aproximar a competência em Gestão Bancária

- **Ajuste** · impacto médio · /financeiro-bancario
- **Problema:** 'Gerar Arquivo' e 'Gerar CSV PIX' ficam desabilitados até escolher a competência, mas o seletor está no extremo oposto e nada liga uma coisa à outra. O aviso previsto no código nunca aparece, porque o botão já está travado.
- **Usuário percebe:** Os dois botões principais estão apagados e não sabe o que fazer.
- **Evidência:** `src/pages/FinanceiroBancarioPage.tsx:270` e 398, 427. Contagem: 2 botões e 1 seletor
- **Destino:** Etapa E090

### 9.21 Percurso do RH (25)

#### perc-rh-1 · Mostrar o nome da aba ativa na ficha do colaborador

- **Correção** · impacto alto · /colaboradores/:id
- **Problema:** O indicador da aba ativa cobre o texto. As 9 abas não têm relative z-10, exigido pelo componente, nem inline-flex e whitespace-nowrap. O ícone cai sobre o texto e a faixa chega a 74px.
- **Usuário percebe:** A aba aberta vira um retângulo escuro sem nome, e 'Jornada & Ponto' ocupa duas linhas.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:342` e 351; `src/components/ui/animated-tabs.tsx:116`. Contagem: 9 abas em 1 tela; retângulo sem texto visto em 2 capturas (Resumo e Pessoal)
- **Destino:** Etapa E013

#### perc-rh-2 · Desfazer a troca entre as abas Registros e Ajustes do Ponto

- **Correção** · impacto alto · /ponto · **só pelo código**
- **Problema:** A aba Registros mostra PontoAdjustmentRequests (Central de Ajustes) e a aba Ajustes mostra GestaoRegistrosPonto (controle de registros).
- **Usuário percebe:** Quem vai aprovar um ajuste clica em Ajustes e cai na tabela de batidas.
- **Evidência:** `src/pages/PontoPage.tsx:740` e 769, 743, 773. Contagem: 2 abas trocadas em 8
- **Destino:** Etapa E092

#### perc-rh-3 · Levar 'Revisar pendências' direto à aba de ajustes

- **Ajuste** · impacto alto · /ponto · **só pelo código**
- **Problema:** As 3 linhas e o botão do cartão Pendências usam irParaGestao, que só troca a aba principal. A sub-aba continua em Visão Geral, sem nenhuma pendência na tela.
- **Usuário percebe:** Clica em 'Solicitações de ajuste' e chega a um painel de indicadores; precisa procurar a aba certa.
- **Evidência:** `src/pages/PontoPage.tsx:97` e 661; `src/components/ponto/PontoPendenciasCard.tsx:100`. Contagem: 4 pontos de clique no cartão levam ao mesmo lugar genérico
- **Destino:** Etapa E092

#### perc-rh-4 · Reduzir o selo de ambiente certificado do Ponto a uma linha

- **Ajuste** · impacto médio · /ponto
- **Problema:** Um cartão fixo de 70px mais 24px de margem fica acima das abas em toda visita, sem ação nem dado do dia. O conteúdo de trabalho desce 94px.
- **Usuário percebe:** A primeira faixa colorida da tela é um aviso institucional, não as pendências.
- **Evidência:** `src/pages/PontoPage.tsx:546` e 554. Contagem: 1 cartão de 70px em 1 tela; nas duas abas principais
- **Destino:** Etapa E091

#### perc-rh-5 · Fechar o vazio de 350px no topo de Férias

- **Correção** · impacto alto · /ferias
- **Problema:** A grade põe os 6 indicadores (150px) ao lado do cartão de insights (476px). Sobra um buraco de y=336 a 694 e as abas começam em y=694. FeriasKPIs ainda soma mb-8 ao mb-8 da grade.
- **Usuário percebe:** Abre Férias e vê uma área em branco; para achar as solicitações precisa rolar sempre.
- **Evidência:** `src/pages/FeriasPage.tsx:326` e 331; `src/components/ferias/FeriasKPIs.tsx:28`. Contagem: 1 tela; cerca de 350px vazios; 0 linhas de solicitação na dobra
- **Destino:** Etapa E020

#### perc-rh-6 · Manter CPF e selo de passagem em uma linha na lista de colaboradores

- **Correção** · impacto médio · /colaboradores
- **Problema:** A célula Identificação não impede a quebra: o CPF parte no hífen e o selo '2ª passagem' também quebra. A linha vai a 67 a 71px e só 4 de 13 aparecem.
- **Usuário percebe:** Lê o CPF em dois pedaços e vê poucos colaboradores por vez.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:202` e 224. Contagem: 2 células por linha; 4 de 13 linhas visíveis em 1366x768
- **Destino:** Etapa E014

#### perc-rh-7 · Deixar as ações da lista de colaboradores sempre visíveis

- **Ajuste** · impacto médio · /colaboradores
- **Problema:** O grupo Ver, Editar e Excluir fica a 40% de opacidade e só acende com o mouse. O botão desabilitado soma outra redução e quase some.
- **Usuário percebe:** Os ícones parecem desativados; no toque nunca acendem.
- **Evidência:** `src/components/colaboradores/ColaboradorTable.tsx:237`. Contagem: 3 botões por linha em 1 tabela
- **Destino:** Etapa E085

#### perc-rh-8 · Mostrar a matrícula no resumo da ficha do colaborador

- **Ajuste** · impacto médio · /colaboradores/:id
- **Problema:** O resumo fixo traz Status, Admissão, Salário e Documento. A matrícula só aparece na aba Pessoal, na última linha da identificação.
- **Usuário percebe:** Para confirmar a matrícula precisa trocar de aba.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:302` e 320. Contagem: 4 campos no resumo, 0 com matrícula
- **Destino:** Etapa E086

#### perc-rh-9 · Colocar a lista de desligamentos antes do gráfico de rotatividade

- **Ajuste** · impacto alto · /desligamentos
- **Problema:** O gráfico de 234px fica entre o aviso de atenção e a lista. A tabela começa em y=947, fora da dobra.
- **Usuário percebe:** Vê que 2 processos precisam de atenção, mas nenhum deles sem rolar.
- **Evidência:** `src/pages/DesligamentosPage.tsx:187` e 200. Contagem: 0 de 3 linhas visíveis em 1366x768; tabela em y=947
- **Correção sugerida:** Mover o bloco TurnoverChart para depois de GestaoDesligamentos. Nada muda dentro dos componentes.
- **Destino:** Backlog

#### perc-rh-10 · Truncar nome e motivo para caber a coluna Ações em Desligamentos

- **Correção** · impacto médio · /desligamentos
- **Problema:** O nome não trunca e ocupa até 3 linhas (linha de 81px). As 10 colunas passam 35px da área e cortam Ações.
- **Usuário percebe:** O menu de ações some na borda direita e exige rolagem lateral.
- **Evidência:** `src/components/desligamentos/GestaoDesligamentos.tsx:371` e 395. Contagem: 1 tabela, 10 colunas, 35px cortados em 1366
- **Destino:** Etapa E018

#### perc-rh-11 · Dizer o que cada botão da Calculadora de Rescisão faz

- **Ajuste** · impacto médio · /calculadora-rescisao
- **Problema:** Os dois botões finais usam termos técnicos: 'Calcular Local' e 'Calcular Servidor'. O destaque está no primeiro e nada explica a diferença.
- **Usuário percebe:** Não sabe qual resultado vale para conferir a rescisão.
- **Evidência:** `src/pages/CalculadoraRescisaoPage.tsx:812` e 825. Contagem: 2 botões em 1 tela
- **Correção sugerida:** 'Calcular Local' -> 'Simular agora'; 'Calcular Servidor' -> 'Conferir no sistema'. Abaixo, text-caption: 'A simulação é imediata. A conferência usa o cálculo oficial do sistema.'
- **Destino:** Backlog

#### perc-rh-12 · Trocar a coluna de filtros de Holerites por uma barra horizontal

- **Ajuste** · impacto médio · /holerites
- **Problema:** Um cartão lateral de 248px guarda só 2 campos. A tabela fica com cerca de 790px dos 1062px e sobra vazio abaixo do cartão.
- **Usuário percebe:** Tabela apertada ao lado de uma coluna quase vazia.
- **Evidência:** `src/pages/HoleritesPage.tsx:133` e 135. Contagem: 2 campos em 25% da largura, 1 tela
- **Destino:** Etapa E089

#### perc-rh-13 · Deixar um único botão primário em eSocial e Banco de Horas

- **Padronização** · impacto médio · /esocial, /banco-horas
- **Problema:** Em eSocial, 'Gerar Eventos Periódicos' e 'Novo Evento' têm o mesmo limão. Em Banco de Horas, 'Exportar' e 'Lançar horas' ficam lado a lado em limão.
- **Usuário percebe:** Dois botões chamam igual atenção; exportar parece tão importante quanto lançar.
- **Evidência:** `src/pages/ESocialPage.tsx:520` e 271; `src/components/banco-horas/CabecalhoBancoHoras.tsx:112`. Contagem: 2 telas, 2 primários em cada
- **Correção sugerida:** 'Novo Evento' -> variant outline, sem gradiente. 'Exportar' -> variant outline padrão, apagando de CLASSES_EXPORTAR o fundo, a borda e o hover limão. Ficam primários 'Gerar Eventos Periódicos' e 'Lançar horas'.
- **Destino:** Backlog

#### perc-rh-14 · Desativar a aba Conciliação do eSocial enquanto estiver indisponível

- **Ajuste** · impacto baixo · /esocial
- **Problema:** A aba já se declara '(indisponível)', mas continua clicável e é a segunda da lista, antes de Logs de Transmissão.
- **Usuário percebe:** Clica e chega a uma tela sem saída.
- **Evidência:** `src/pages/ESocialPage.tsx:326` e 330. Contagem: 1 aba em 5
- **Correção sugerida:** Acrescentar disabled ao TabsTrigger e movê-lo para o fim da lista. Texto '(indisponível)' -> '(em breve)' só se houver data; senão, manter.
- **Destino:** Backlog

#### perc-rh-15 · Levar as ações prioritárias para antes dos gráficos em Admissões

- **Ajuste** · impacto médio · /admissoes
- **Problema:** Dois gráficos de cerca de 190px ficam entre os indicadores e o bloco com Ações Prioritárias, Próximas Admissões e SLA, que começa em y=549 e é cortado.
- **Usuário percebe:** Vê gráficos quase vazios antes de saber quem está atrasado.
- **Evidência:** `src/components/admissoes/AdmissoesDashboard.tsx:1077` e 1241. Contagem: 1 tela; 2 gráficos antes de 4 painéis de ação
- **Destino:** Virou proposta, porque muda a estrutura do sistema

#### perc-rh-16 · Limitar o nome do médico a uma linha na tabela de Exames

- **Correção** · impacto médio · /exames
- **Problema:** A célula Médico não trunca e ocupa até 3 linhas, porque o gráfico lateral de 254px estreita a tabela. A linha vai a 81px.
- **Usuário percebe:** Só 4 de 11 exames aparecem sem rolar.
- **Evidência:** `src/components/exames/ExameTable.tsx:127`; `src/pages/ExamesPage.tsx:291`. Contagem: 4 de 11 linhas visíveis; linha de 81px
- **Destino:** Etapa E098

#### perc-rh-17 · Pedir confirmação antes de marcar uma guia como paga

- **Correção** · impacto alto · /obrigacoes-fiscais
- **Problema:** O botão 'Paga' grava a baixa com a data de hoje em 1 clique. O botão some depois e não há como desfazer pela tela.
- **Usuário percebe:** Um clique errado dá baixa em uma guia de FGTS ou INSS que não foi paga.
- **Evidência:** `src/components/obrigacoes/GuiasTable.tsx:108`; `src/pages/ObrigacoesFiscaisPage.tsx:529` e 626. Contagem: 3 tabelas (FGTS, FGTS Digital, INSS) com o mesmo botão
- **Destino:** Etapa E118

#### perc-rh-18 · Trocar o botão 'Auto' por um rótulo que diga o que ele calcula

- **Ajuste** · impacto médio · /obrigacoes-fiscais
- **Problema:** O botão que calcula as guias de FGTS e INSS do mês se chama 'Auto'. No celular o texto some e resta um raio sem nome.
- **Usuário percebe:** Não entende o botão ao lado de 'Gerar Guia'.
- **Evidência:** `src/pages/ObrigacoesFiscaisPage.tsx:403` e 399. Contagem: 1 botão
- **Destino:** Retirado da lista: duplicado de folha-35

#### perc-rh-19 · Pôr as guias vencidas em primeiro e nomear o período dos totais

- **Ajuste** · impacto médio · /obrigacoes-fiscais
- **Problema:** 'Vencidas' é o último dos 5 indicadores. 'Total FGTS' e 'Total INSS' somam todas as guias carregadas, mas ficam sob um seletor de mês que não os altera.
- **Usuário percebe:** Troca o mês, os valores não mudam e ele lê o total histórico como se fosse do mês.
- **Evidência:** `src/components/obrigacoes/ObrigacoesKPIs.tsx:18` e 20; `src/pages/ObrigacoesFiscaisPage.tsx:358`. Contagem: 5 indicadores; 2 com rótulo ambíguo
- **Destino:** Etapa E100

#### perc-rh-20 · Alinhar os valores das guias à direita

- **Padronização** · impacto baixo · /obrigacoes-fiscais
- **Problema:** A coluna Valor das guias fica à esquerda e sem algarismos de largura fixa. A coluna 'Pagamento' mostra, na verdade, o código de barras.
- **Usuário percebe:** É difícil comparar valores e o nome da coluna sugere data ou forma de pagamento.
- **Evidência:** `src/components/obrigacoes/GuiasTable.tsx:47` e 67, 50. Contagem: 1 componente usado em 3 tabelas
- **Destino:** Etapa E100

#### perc-rh-21 · Carregar as guias por aba, sem travar a tela de Obrigações

- **Ajuste** · impacto médio · /obrigacoes-fiscais · **só pelo código**
- **Problema:** Um único indicador de carregamento substitui abas e tabelas enquanto qualquer uma das 6 consultas não termina.
- **Usuário percebe:** Espera a consulta mais lenta mesmo querendo ver só o FGTS.
- **Evidência:** `src/pages/ObrigacoesFiscaisPage.tsx:484`. Contagem: 6 consultas em 1 condição
- **Correção sugerida:** Mostrar as abas sempre. Dentro de cada TabsContent, TableSkeleton enquanto a consulta daquela aba carrega.
- **Destino:** Backlog

#### perc-rh-22 · Abrir a correção de salários em Provisões sem recarregar o sistema

- **Correção** · impacto médio · /provisoes
- **Problema:** 'Corrigir' usa window.location.href: recarrega tudo e abre a lista geral. O aviso dá só a quantidade, não os nomes.
- **Usuário percebe:** A tela pisca, volta ao início da lista e ele não sabe quem está sem salário.
- **Evidência:** `src/pages/ProvisoesPage.tsx:224` e 215. Contagem: 1 botão
- **Correção sugerida:** window.location.href -> navigate do react-router. Listar no aviso os nomes já disponíveis em inconsistencias, cada um como link para /colaboradores/editar/:id, com até 5 e '+N'. Conferir antes se a consulta traz id e nome.
- **Destino:** Backlog

#### perc-rh-23 · Mostrar o andamento da exportação do SPED

- **Correção** · impacto médio · /contabilidade · **só pelo código**
- **Problema:** 'Exportar SPED' não desabilita nem gira durante o processamento. Ao lado, 'Gerar Lançamentos' fica apagado sem dizer que falta escolher a folha.
- **Usuário percebe:** Clica, nada muda e clica de novo; no outro botão, não sabe por que está bloqueado.
- **Evidência:** `src/pages/ContabilidadePage.tsx:178` e 166. Contagem: 2 botões; o de SPED não está na lista de esta-12
- **Correção sugerida:** Exportar SPED: estado exportando, disabled, Spinner e texto 'Exportando…'. Gerar Lançamentos: title 'Escolha a folha primeiro' em um span externo quando não houver folha.
- **Destino:** Backlog

#### perc-rh-24 · Dar mensagem ao Plano de Contas vazio

- **Correção** · impacto baixo · /contabilidade
- **Problema:** A tabela do plano só percorre a lista. Sem contas, resta o cabeçalho, sem texto. A aba vizinha, de lançamentos, já tem mensagem.
- **Usuário percebe:** Não sabe se não há contas ou se a tela falhou.
- **Evidência:** `src/pages/ContabilidadePage.tsx:330`. Contagem: 1 tabela sem estado vazio
- **Destino:** Etapa E121

#### perc-rh-25 · Mostrar carregamento e vazio nas mensagens do Canal Contabilidade

- **Correção** · impacto baixo · /contabilidade/canal · **só pelo código**
- **Problema:** A consulta de mensagens não expõe carregamento e o painel só percorre a lista. Ao trocar de conversa, o corpo fica em branco.
- **Usuário percebe:** Abre a conversa e acha que ela não tem mensagens.
- **Evidência:** `src/pages/CanalContabilidadePage.tsx:106` e 390. Contagem: 1 painel sem carregamento nem vazio
- **Correção sugerida:** Ler isLoading da consulta: 3 Skeleton de h-12 alternados à esquerda e à direita. Com lista vazia: 'Nenhuma mensagem nesta conversa', em text-body text-muted-foreground centralizado.
- **Destino:** Backlog

### 9.22 Percurso do gestor e do colaborador (28)

#### perc-gestor-colaborador-1 · Mostrar o nome da aba ativa no dossiê do colaborador

- **Correção** · impacto alto · /colaboradores/:id
- **Problema:** O indicador deslizante fica por cima da aba ativa, porque os 9 gatilhos usam o componente cru sem relative z-10. O próprio componente avisa que isso é obrigatório. Sem inline-flex, o ícone também cai em cima do rótulo.
- **Usuário percebe:** A aba em que a pessoa está aparece como uma caixa preta vazia, e as outras mostram o ícone acima do texto.
- **Evidência:** `src/pages/ColaboradorDetalhesPage.tsx:342` e 12; `src/components/ui/animated-tabs.tsx:116`. Contagem: 9 gatilhos em 1 arquivo; visto em 1366 e 375
- **Destino:** Etapa E013

#### perc-gestor-colaborador-2 · Colocar o relógio de ponto na primeira tela do celular

- **Ajuste** · impacto alto · /ponto
- **Problema:** Em 375px vêm antes do relógio o banner de certificação (y≈214–350) e 4 KPIs empilhados (446–852). Os botões de batida ficam em y≈1070–1180, com dobra útil em ~745.
- **Usuário percebe:** Quem abre a tela para bater o ponto rola mais de uma tela, quatro vezes por dia.
- **Evidência:** `src/pages/PontoPage.tsx:546` e 616, 619. Contagem: 2 blocos antes do relógio, cerca de 540px em 375
- **Destino:** Etapa E091

#### perc-gestor-colaborador-3 · Trocar os nomes das abas Registros e Ajustes na gestão de ponto

- **Correção** · impacto alto · /ponto
- **Problema:** A aba "Registros" abre a Central de Ajustes e a aba "Ajustes" abre o controle de registros. Os nomes estão invertidos em relação ao conteúdo.
- **Usuário percebe:** O gestor clica em Ajustes para aprovar e cai na lista de registros.
- **Evidência:** `src/pages/PontoPage.tsx:741` e 744, 769, 773. Contagem: 2 abas
- **Destino:** Etapa E092

#### perc-gestor-colaborador-4 · Levar o card Pendências de Ponto direto à lista de ajustes

- **Ajuste** · impacto médio · /ponto
- **Problema:** "Revisar" no card de pendências só muda para Gestão da Equipe, que abre em Visão Geral. O gestor ainda precisa descobrir a aba certa entre 8.
- **Usuário percebe:** Clica em Revisar pendências e vê gráficos, não as pendências.
- **Evidência:** `src/pages/PontoPage.tsx:661` e 97. Contagem: 1 card
- **Destino:** Etapa E092

#### perc-gestor-colaborador-5 · Dar rolagem própria às barras de abas no celular

- **Correção** · impacto alto · /portal, /ponto, /ferias
- **Problema:** A base TabsList não limita a largura nem rola. Em 375px a barra passa da tela: 406px no portal, 731px na gestão de ponto e 327px em férias.
- **Usuário percebe:** Só 2 ou 3 abas aparecem, sem sinal de que há mais; no portal, Meus Dados, Pesquisas e Regimento SST ficam fora da tela.
- **Evidência:** `src/components/ui/tabs.tsx:14`; `src/pages/PortalPage.tsx:216`; `src/pages/FeriasPage.tsx:336`. Contagem: 1 base; 56 usos de TabsList, 41 sem grade, quebra ou rolagem na mesma linha
- **Destino:** Etapa E002

#### perc-gestor-colaborador-6 · Tirar o vazio de 330px que empurra as férias para baixo

- **Ajuste** · impacto alto · /ferias
- **Problema:** Os 6 KPIs têm 150px de altura e dividem a linha com o cartão de Insights, de 475px. Sobram cerca de 330px vazios, e a primeira linha de dado fica em y=980. O link "Ver Histórico" ainda passa da borda do cartão estreito.
- **Usuário percebe:** Metade da tela fica em branco e nenhuma solicitação aparece ao abrir.
- **Evidência:** `src/pages/FeriasPage.tsx:326` e 331, 335. Contagem: 0 de 12 linhas visíveis em 1366x768
- **Destino:** Etapa E020

#### perc-gestor-colaborador-7 · Mostrar as horas extras pendentes antes dos indicadores no celular

- **Ajuste** · impacto médio · /horas-extras
- **Problema:** Em 375px os 4 indicadores empilham em uma coluna (y 235–558). O primeiro cartão pendente começa em y≈697 e os botões de decisão ficam em y≈855, abaixo da dobra.
- **Usuário percebe:** O gestor abre no celular para aprovar e precisa rolar uma tela de números.
- **Evidência:** `src/pages/HorasExtrasPage.tsx:154` e 151; `src/components/horas-extras/HorasExtrasKpis.tsx:84`. Contagem: 4 indicadores, cerca de 340px em 375
- **Destino:** Etapa E094

#### perc-gestor-colaborador-8 · Fazer o filtro de vagas caber em 1366 no Recrutamento

- **Correção** · impacto médio · /recrutamento
- **Problema:** Abas, busca de 320px e filtro de 256px ficam na mesma linha já a partir de 768px. Em 1366, com o menu lateral aberto, a soma passa 63px da área útil.
- **Usuário percebe:** O seletor "Todas as Vagas" aparece cortado na borda direita, sem a seta.
- **Evidência:** `src/pages/RecrutamentoPage.tsx:620` e 650. Contagem: 1 barra; 63px de sobra medidos em 1366
- **Destino:** Etapa E033

#### perc-gestor-colaborador-9 · Mostrar o nome inteiro das pessoas no organograma do celular

- **Correção** · impacto médio · /organograma
- **Problema:** Nome e cargo dividem a linha, e o cargo tem shrink-0: quem encolhe é o nome. Em 375px sobra espaço para cerca de 6 letras.
- **Usuário percebe:** Lê "Willia… SUPERVISOR COMERCIAL": o cargo inteiro e a pessoa cortada.
- **Evidência:** `src/components/organograma/EmployeeRow.tsx:39` e 41. Contagem: Todos os 5 nomes visíveis na captura de 375 cortados
- **Destino:** Retirado da lista: duplicado de inicio-7, que traz também tamanho de texto e dica

#### perc-gestor-colaborador-10 · Dar um único aviso ao aprovar ajustes de ponto em lote

- **Correção** · impacto médio · /ponto · **só pelo código**
- **Problema:** O lote chama a mesma mutação da decisão individual, que avisa a cada sucesso. No fim ainda sai o aviso do lote: para N itens, N+1 avisos.
- **Usuário percebe:** Aprova 10 ajustes e recebe 11 avisos empilhados; o resumo se perde no meio.
- **Evidência:** `src/components/ponto/PontoAdjustmentRequests.tsx:175` e 187, 201. Contagem: N+1 avisos por lote; o mesmo vale para erros
- **Correção sugerida:** Aceitar um campo silencioso?: boolean nas variáveis da mutação, não emitir toast em onSuccess/onError quando for true, e passá-lo na linha 187.
- **Destino:** Backlog

#### perc-gestor-colaborador-11 · Dizer hora e situação da batida no lugar de "+50 XP"

- **Ajuste** · impacto médio · /ponto · **só pelo código**
- **Problema:** Depois de bater, a tela mostra por 5 s "Ponto Confirmado!" e "+50 XP • Assiduidade", sem tipo nem hora. A mensagem de que a foto está em conferência some, porque a janela fecha logo após o registro. Não há outro uso de XP nas telas de ponto.
- **Usuário percebe:** Não sabe se registrou entrada ou saída, nem a que horas.
- **Evidência:** `src/components/ponto/PontoClockRegister.tsx:393` e 395, 230. Contagem: 1 cartão
- **Correção sugerida:** "Ponto Confirmado!" → "Entrada registrada às 08:02" (rótulo do tipo + hora da batida); "+50 XP • Assiduidade" → "Foto em conferência" quando houve foto, sem linha extra quando não houve. Atualizar PontoClockRegister.test.tsx:222.
- **Destino:** Backlog

#### perc-gestor-colaborador-12 · Mostrar tipo e hora na tela de sucesso do quiosque

- **Ajuste** · impacto médio · /ponto/kiosk · **só pelo código**
- **Problema:** A tela final fica 3 s com "Ponto Registrado!" e "Bom trabalho", sem dizer qual batida entrou nem a hora. Enquanto o GPS responde (até 8 s), os botões só apagam.
- **Usuário percebe:** Sai do totem sem confirmar se marcou almoço ou saída; na espera, acha que travou.
- **Evidência:** `src/pages/PontoKioskPage.tsx:510` e 220. Contagem: 1 tela de sucesso e 4 botões sem estado de espera
- **Correção sugerida:** Guardar { tipo, hora } ao registrar. Linha 510: "Ponto Registrado!" → "Entrada às 08:02", com "Ponto registrado. Bom trabalho, {nome}." abaixo. No passo de ação, com loading, trocar o rótulo do botão tocado por "Registrando…" com Spinner.
- **Destino:** Backlog

#### perc-gestor-colaborador-13 · Usar ícones diferentes nos quatro botões do quiosque

- **Padronização** · impacto baixo · /ponto/kiosk · **só pelo código**
- **Problema:** Entrada, Saída Almoço, Retorno Almoço e Saída usam o mesmo relógio e só mudam de cor. Na tela /ponto as mesmas ações usam LogIn, Coffee e LogOut.
- **Usuário percebe:** Precisa ler cada rótulo; quem não distingue cores não tem outra pista.
- **Evidência:** `src/pages/PontoKioskPage.tsx:445` e 469. Contagem: 4 botões, 1 ícone
- **Correção sugerida:** Linha 445: Clock → LogIn; 453 e 461: Clock → Coffee; 469: Clock → LogOut. Manter tamanho e cor.
- **Destino:** Backlog

#### perc-gestor-colaborador-14 · Parar de empurrar o campo do quiosque quando a voz fala

- **Correção** · impacto médio · /ponto/kiosk
- **Problema:** A pílula "Assistente de Voz Ativo" entra no fluxo da página a cada fala e sai em seguida. Relógio, campo e botões descem e sobem junto.
- **Usuário percebe:** O botão muda de lugar na hora do toque.
- **Evidência:** `src/pages/PontoKioskPage.tsx:328`. Contagem: 1 elemento, a cada fala do totem
- **Correção sugerida:** Acrescentar fixed top-4 left-1/2 -translate-x-1/2 z-10 à linha 328, trocando a animação de y por só opacity para não brigar com o translate.
- **Destino:** Backlog

#### perc-gestor-colaborador-15 · Fazer 6 dígitos caberem no campo do quiosque em 375px

- **Correção** · impacto baixo · /ponto/kiosk
- **Problema:** Texto de 36px com 1em entre letras gasta cerca de 60px por dígito. No celular o campo útil tem ~251px: aparecem 4 dígitos, e o PIN aceita 6.
- **Usuário percebe:** Os últimos números somem do campo e não dá para conferir a matrícula.
- **Evidência:** `src/pages/PontoKioskPage.tsx:371` e 400. Contagem: 2 campos
- **Destino:** Retirado da lista: duplicado de tempo-8

#### perc-gestor-colaborador-16 · Destacar o Registrar Ponto na primeira tela do portal

- **Ajuste** · impacto alto · /portal
- **Problema:** Em 375px o cartão de perfil ocupa 300px (y 235–535) com avatar de 80px. Registrar Ponto fica em y≈704–736, em contorno, 32px de altura e texto de 12px, colado na barra inferior.
- **Usuário percebe:** Vê o próprio nome em destaque e precisa procurar o botão que usa todo dia.
- **Evidência:** `src/components/portal/PortalOverviewTab.tsx:110` e 111, 186, 191. Contagem: 1 cartão e 1 botão
- **Destino:** Etapa E102

#### perc-gestor-colaborador-17 · Colocar o Acesso Rápido do portal em duas colunas no celular

- **Ajuste** · impacto médio · /portal
- **Problema:** Os 8 atalhos empilham em uma coluna em 375px, com cerca de 84px cada. São uns 670px de rolagem para uma lista de links.
- **Usuário percebe:** Rola quase uma tela inteira para achar um atalho.
- **Evidência:** `src/components/portal/PortalOverviewTab.tsx:314` e 332. Contagem: 8 cartões, cerca de 670px → 400px
- **Destino:** Etapa E102

#### perc-gestor-colaborador-18 · Dar saída da aba Financeiro para o holerite completo

- **Ajuste** · impacto médio · /portal, /holerites
- **Problema:** A aba lista até 3 holerites com bruto e líquido e para aí: sem abrir, sem baixar e sem link. Para ver o documento é preciso voltar à Visão Geral e achar o atalho.
- **Usuário percebe:** Vê o valor, toca no cartão e nada acontece.
- **Evidência:** `src/components/portal/PortalFinanceiroTab.tsx:14`; `src/pages/PortalPage.tsx:246`. Contagem: 0 ações na aba
- **Correção sugerida:** Passar navigate ao componente, como as outras abas já recebem, e pôr ao lado do título um Button variant="link" size="sm" "Ver todos os holerites" → navigate('/holerites').
- **Destino:** Backlog

#### perc-gestor-colaborador-19 · Escrever Assinar e Assinado nos contratos do portal

- **Ajuste** · impacto médio · /portal
- **Problema:** O contrato que espera assinatura só se distingue por um lápis de 32px entre baixar e excluir. Depois de assinado o lápis some, e nenhum selo confirma.
- **Usuário percebe:** Não percebe que tem algo a assinar e, depois, fica em dúvida se assinou.
- **Evidência:** `src/components/portal/PortalDocumentosTab.tsx:353` e 358. Contagem: 1 ação sem texto e 0 selos de assinado
- **Correção sugerida:** Botão da linha 354: size="icon" → size="sm" variant="outline" com PenTool e o texto "Assinar". Quando signedPaths tem o caminho, mostrar Badge variant="success" "Assinado" ao lado do tipo.
- **Destino:** Backlog

#### perc-gestor-colaborador-20 · Deixar os selos descerem no comunicado e na notificação do celular

- **Correção** · impacto médio · /comunicacao-interna, /notificacoes
- **Problema:** Título e selos ficam numa linha que não quebra. Em 375px os selos tomam a largura e o título vira uma coluna de ~50px.
- **Usuário percebe:** "Nova política de home office" aparece em 5 linhas de uma palavra.
- **Evidência:** `src/pages/ComunicacaoInternaPage.tsx:227`; `src/pages/NotificacoesPage.tsx:353`. Contagem: 2 listas; títulos em 3 a 5 linhas nos 3 comunicados vistos
- **Destino:** Retirado da lista: manter não se aplica: ver documentos-11

#### perc-gestor-colaborador-21 · Fazer os botões do rodapé da contratação caberem em 375px

- **Correção** · impacto alto · /contratacao · **só pelo código**
- **Problema:** Voltar e o botão principal (px-10, texto de 18px, sem quebra) dividem ~295px úteis. Pelo cálculo, "Assinar Contrato" pede cerca de 255px, mais ~100px do Voltar. O cartão tem overflow-hidden e corta a sobra.
- **Usuário percebe:** O botão de assinar ou de avançar aparece cortado na direita do celular.
- **Evidência:** `src/pages/ContratacaoPage.tsx:659` e 667, 605, 340. Contagem: 2 rodapés (passos Documentos e Contrato); medida calculada, passo não capturado
- **Destino:** Etapa E040

#### perc-gestor-colaborador-22 · Tirar o quadro de assinatura de dentro da caixa rolável do contrato

- **Ajuste** · impacto médio · /contratacao · **só pelo código**
- **Problema:** O quadro fica no fim da caixa de 500px que rola o contrato, e tem touch-none. No celular há duas rolagens uma dentro da outra, e arrastar sobre o quadro não rola.
- **Usuário percebe:** Vê o botão Assinar apagado e não encontra onde assinar; ao tentar rolar, risca o quadro.
- **Evidência:** `src/pages/ContratacaoPage.tsx:632` e 655; `src/components/admissao/SignaturePad.tsx:82`. Contagem: 1 passo
- **Correção sugerida:** Fechar a caixa rolável depois do contrato (linha 643) e pôr o bloco "Assinatura Eletrônica" (647–656) logo abaixo, fora dela. Trocar o divisor da linha 645 pelo space-y-6 do passo.
- **Destino:** Backlog

#### perc-gestor-colaborador-23 · Mostrar o nome da etapa da contratação no celular

- **Ajuste** · impacto médio · /contratacao · **só pelo código**
- **Problema:** Os nomes das etapas ficam escondidos abaixo de 640px. O candidato, que usa celular, vê 4 ícones e "Etapa 1 de 4".
- **Usuário percebe:** Não sabe o que vem depois nem o que cada ícone quer dizer.
- **Evidência:** `src/pages/ContratacaoPage.tsx:318` e 296. Contagem: 4 rótulos escondidos
- **Correção sugerida:** Linha 296: 'Etapa {step + 1} de {STEPS.length}' → 'Etapa {step + 1} de {STEPS.length}: {STEPS[step].label}'.
- **Destino:** Backlog

#### perc-gestor-colaborador-24 · Tirar o nome da ferramenta do texto sob a assinatura

- **Correção** · impacto médio · /contratacao · **só pelo código**
- **Problema:** Sob o quadro de assinatura está "Certificado digitalmente via Lovable Cloud". É nome de fornecedor em texto jurídico para o candidato. O reda-13 cobre só o rodapé de TokenInput.
- **Usuário percebe:** Lê o nome de uma empresa desconhecida na hora de assinar o contrato de trabalho.
- **Evidência:** `src/components/admissao/SignaturePad.tsx:110`. Contagem: 1 texto
- **Correção sugerida:** → "Assinatura eletrônica nos termos da MP 2.200-2/2001." Atualizar SignaturePad.test.tsx:49–51.
- **Destino:** Backlog

#### perc-gestor-colaborador-25 · Dizer o que falta quando o botão de assinar está apagado

- **Ajuste** · impacto médio · /assinar-contrato/:token, /ciencia-medida/:token, /contratacao · **só pelo código**
- **Problema:** Nas três telas o botão final fica desabilitado até cumprir condições (nome, CPF, aceite, confirmação ou assinatura), sem nenhum texto que diga quais.
- **Usuário percebe:** Toca no botão, nada acontece, e desiste ou liga para o RH.
- **Evidência:** `src/pages/AssinarContratoPage.tsx:386`; `src/pages/CienciaMedidaPage.tsx:333`; `src/pages/ContratacaoPage.tsx:665`. Contagem: 3 botões finais
- **Correção sugerida:** Enquanto bloqueado, mostrar sob o botão um &lt;p> text-caption text-muted-foreground ligado por aria-describedby: "Preencha nome e CPF e marque o aceite para assinar."; "Marque a confirmação para registrar."; "Assine no quadro para continuar."
- **Destino:** Backlog

#### perc-gestor-colaborador-26 · Orientar o próximo passo no link de ciência ou assinatura inválido

- **Ajuste** · impacto baixo · /ciencia-medida/:token, /assinar-contrato/:token
- **Problema:** A ciência mostra só "Link de ciência inválido.", sem dizer o que fazer. A assinatura orienta bem, mas repete embaixo "Token de assinatura inválido." em letra de código.
- **Usuário percebe:** Fica parado na tela, sem saber a quem recorrer.
- **Evidência:** `src/pages/CienciaMedidaPage.tsx:106`; `src/pages/AssinarContratoPage.tsx:200`. Contagem: 2 telas
- **Destino:** Retirado da lista: duplicado de documentos-30. Levar a retirada da linha repetida em AssinarContratoPage:200

#### perc-gestor-colaborador-27 · Dar largura total ao campo de código na verificação pública

- **Correção** · impacto baixo · /verificar-contrato, /verificar-ciencia
- **Problema:** Campo e botão dividem a linha em 375px. Sobram cerca de 192px para um código de 64 caracteres, e só uns 15 aparecem.
- **Usuário percebe:** Cola o código e não consegue conferir se foi inteiro.
- **Evidência:** `src/pages/VerificarContratoPage.tsx:99`; `src/pages/VerificarCienciaPage.tsx:114`. Contagem: 2 telas
- **Correção sugerida:** flex gap-2 → flex flex-col gap-2 sm:flex-row nas duas linhas.
- **Destino:** Backlog

#### perc-gestor-colaborador-28 · Impedir que os nomes das etapas do ciclo se sobreponham em 375px

- **Correção** · impacto médio · /avaliacao
- **Problema:** Cinco etapas dividem a largura igualmente e os rótulos não cabem em ~57px. Os textos se atropelam. Área protegida: o ajuste vale só abaixo de 640px e não toca nas âncoras de desktop.
- **Usuário percebe:** Lê "PlanejamentoAvaliaçõesFeedbacksCalibração" grudado.
- **Evidência:** `src/components/avaliacao/CicloAtivoPanel.tsx:317` e 302. Contagem: 5 rótulos, 4 encontros sobrepostos
- **Destino:** Retirado da lista: duplicado de talentos-19

<!-- prettier-ignore-end -->
