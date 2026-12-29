# PADRÃO-ALVO — Departamento_Pessoal_V3

Padrão decidido a partir do que já predomina no código (menor mudança para chegar à consistência). As etapas do
[PLANO-150.md](./PLANO-150.md) usam só os tokens desta página. Medições e evidências: [AUDITORIA.md](./AUDITORIA.md).

**Como ler:** a parte A (escala, espaço, proporção) é regra comum e serve para os outros sistemas. A parte B (cores e
identidade) é só deste sistema: a marca não muda, muda apenas o que hoje não se consegue ler.

**Duas camadas de token:** primitivo (`--text-body`, `--primary`) → semântico (`text-body`, `bg-primary`, `text-primary`).
Camada de componente só onde já existe (`Button`, `Card`, `Input`, `Dialog`, `Table`).

**Área protegida:** `/avaliacao` (Gestão de Desempenho) tem layout congelado
(`docs/protegido/DESEMPENHO-LAYOUT-PROTEGIDO.md`). Toda etapa que mexa em token global ou componente base só está pronta com
`npm run verificar:layout` e `npm run verificar:tipografia` passando.

---

## A. Regra comum (reaproveitável nos outros sistemas)

### A1. Texto — 8 papéis

| Papel                      | Classe                         | Tamanho / altura / peso | Tracking  | Família      | Onde usar                                   |
| -------------------------- | ------------------------------ | ----------------------- | --------- | ------------ | ------------------------------------------- |
| Título de página           | `text-h1`                      | 24 px / 1,3 / 600       | −0,025em  | Outfit       | um por tela                                 |
| Título de seção            | `text-h3`                      | 18 px / 1,4 / 600       | −0,025em  | Outfit       | divide blocos da página                     |
| Título de card e de janela | `text-heading`                 | 16 px / 1,3 / 600       | −0,025em  | Outfit       | `CardTitle`, `DialogTitle`                  |
| Corpo e controle           | `text-body` · `text-control`   | 14 px / 1,5 / 400 · 500 | 0         | Plus Jakarta | célula, parágrafo · botão, campo, aba, menu |
| Apoio e rótulo             | `text-caption` · `text-label`  | 12 px / 1,4 / 400 · 500 | 0         | Plus Jakarta | data, legenda, ajuda · rótulo de campo      |
| Sobrelinha e selo          | `text-overline` · `text-badge` | 12 px / 1,4 / 500       | 0,1em · 0 | Plus Jakarta | cabeçalho de grupo · selo de status         |
| Número de destaque         | `text-data`                    | 24 px / 1,1 / 600       | −0,025em  | Outfit       | KPI (teto 32 px)                            |
| Vitrine                    | `text-display`                 | 30 px / 1,2 / 600       | −0,025em  | Outfit       | só login e páginas públicas                 |

- **Nada abaixo de 12 px**, inclusive em gráfico. **Nada a partir de 30 px** em tela de trabalho.
- Campos com 16 px abaixo de 768 px (evita o zoom automático do iPhone); 14 px acima disso.
- Exceção: os 7 indicadores de `/folha/calcular` usam `text-h3` (18 px), porque o valor em reais precisa caber inteiro.
- Tamanhos fixos: não crescem com a largura da tela. Razão título ÷ corpo: 24 ÷ 14 = 1,71.
- Pesos carregados = pesos usados = 400, 500, 600 e 700.
- Número em coluna: `text-numeric` (algarismos de largura igual) e alinhado à direita. `font-mono` só para código, hash e protocolo.
- Linha de leitura de 50 a 75 caracteres (`max-w-prose`) em texto corrido.

### A2. Espaço — grade de 4 px

Escala: **4, 8, 12, 16, 24, 32, 48, 64** (`1 2 3 4 6 8 12 16`). 6 px (`1.5`) só dentro de selo, chip e botão.

| Uso                                 | Valor                          | Classe               |
| ----------------------------------- | ------------------------------ | -------------------- |
| Borda da página                     | 24 px · 16 px abaixo de 768 px | `p-page`             |
| Entre seções da página              | 24 px                          | `space-y-6`          |
| Dentro do card                      | 24 px · 16 px no celular       | padrão do `Card`     |
| Entre campos de formulário          | 16 px                          | `gap-4`              |
| Rótulo → campo · campo → ajuda/erro | 8 px · 4 px                    | `space-y-2` · `mt-1` |
| Entre botões na mesma barra         | 8 px                           | `gap-2`              |
| Entre cards da mesma fileira        | 16 px                          | `gap-4`              |

### A3. Forma

| Item      | Valores                                                                                      | Classe                                                       |
| --------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Raio      | 8 (selo, item de menu, aba) · 12 (botão, campo, barra de abas) · 16 (card, janela) · círculo | `rounded-sm` · `rounded-lg` · `rounded-2xl` · `rounded-full` |
| Sombra    | card · camada flutuante · foco de marca                                                      | `shadow-card` · `shadow-elevated` · `shadow-glow`            |
| Borda     | 1 px, uma cor, sem opacidade                                                                 | `border border-border`                                       |
| Camadas   | base 0 · fixo na rolagem 10 · navegação 40 · janela 50 · aviso 100 · tour 200                | `z-sticky` · `z-nav` · `z-modal` · `z-toast` · `z-tour`      |
| Movimento | 200 ms (150–250), curva `ease-out`, nada em repetição infinita fora de "carregando"          | `duration-base`                                              |

`prefers-reduced-motion` desliga deslocamento e escala no app inteiro.

### A4. Controles

| Item       | Regra                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Altura     | 32 px compacto (`h-8`) · **36 px padrão (`h-9`)** · 40 px destaque (`h-10`). Campo e botão na mesma linha têm a mesma altura |
| Toque      | área de pelo menos 44 × 44 px quando o ponteiro é o dedo (`pointer-coarse`); 24 × 24 px no mouse                             |
| Hierarquia | primário (limão), secundário (`outline`), terciário (`ghost`), destrutivo (`destructive`). **Um primário por tela**          |
| Ícone      | 16 px ao lado de texto · 20 px em destaque · até 24 px solto. Só Lucide, espessura 2                                         |
| Foco       | anel de 2 px sempre visível, contraste ≥ 3:1                                                                                 |
| Estados    | hover, foco, pressionado, desativado, enviando e erro (`aria-invalid`) em todo controle                                      |

### A5. Layout

| Item                | Regra                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Largura do conteúdo | lista, painel e detalhe: 100% da área útil. Formulário e configuração: `max-w-4xl` (896 px) centralizado, igual em todas                                                              |
| Menu lateral        | 256 px aberto · 64 px recolhido, sem faixa morta                                                                                                                                      |
| Pontos de quebra    | só `sm md lg xl 2xl` (640, 768, 1024, 1280, 1536)                                                                                                                                     |
| Janelas             | 4 larguras: **460** confirmação · **560** formulário curto · **720** formulário · **960** tabela ou etapas. Altura máxima 90% da tela com rolagem interna; margem de 16 px no celular |
| Fileira de cards    | mesma altura (`items-stretch`), número de colunas = número de cards, sem coluna sobrando                                                                                              |
| Primeiro dado útil  | aparece sem rolar em 1366 × 768                                                                                                                                                       |

### A6. Tabela

Cabeçalho de 40 px fixo na rolagem; linha de 48 px (duas linhas de texto só em nome + cargo); **pelo menos 8 linhas em
1366 × 768**; texto à esquerda, número à direita; texto longo trunca com dica (`Tooltip`); lista vazia mostra ícone, frase e botão
de criar; paginação única (`AppPagination`).

### A7. Formulário

Rótulo sempre visível (texto de exemplo não é rótulo); obrigatório marcado; erro abaixo do campo dizendo como corrigir e
ligado a ele (`aria-describedby`); máscara pt-BR em CPF, CNPJ, CEP, telefone, PIS e valores.

### A8. Retorno

Toda busca de dados tem carregando (esqueleto no formato do conteúdo), vazio e erro com "Tentar novamente". Toda ação trava o
botão durante o envio e confirma sucesso ou falha, uma vez só. Ação destrutiva pede confirmação citando o item.

### A9. Texto e formatos

Português do Brasil, um termo por conceito (menu = título = trilha = aba do navegador), verbo no botão, só a primeira letra
maiúscula, sem emoji na interface. Datas `dd/mm/aaaa`, competência `MM/AAAA`, valores `R$ 1.234,56`, decimais com vírgula,
valor ausente com travessão (—). Status sempre com rótulo em português, nunca o valor cru do banco.

### A10. Navegação

Um item ativo por tela; trilha a partir do 2º nível; um Voltar por tela, que preserva filtro e rolagem; aba e filtro na URL;
janela fecha no Esc e devolve o foco ao botão que a abriu.

---

## B. Próprio deste sistema (identidade — não muda)

### B1. Marca

Limão `68 100% 48%`, azul-marinho no tema escuro, cinza-claro no tema claro, títulos em Outfit e interface em Plus Jakarta Sans.
Continuam iguais.

### B2. Cor de texto separada da cor de fundo

O problema medido: a mesma cor serve para pintar botão e para escrever. Limão escrito em fundo branco dá **1,25:1** e vermelho
escrito no azul-marinho dá **1,99:1** (o mínimo é 4,5:1). A correção cria um token só para texto; o fundo do botão continua
igual.

| Token novo           | Claro         | Escuro        | Alimenta           |
| -------------------- | ------------- | ------------- | ------------------ |
| `--primary-text`     | `68 100% 22%` | = `--primary` | `text-primary`     |
| `--success-text`     | `142 71% 27%` | = `--success` | `text-success`     |
| `--warning-text`     | `38 92% 29%`  | = `--warning` | `text-warning`     |
| `--info-text`        | `199 89% 33%` | = `--info`    | `text-info`        |
| `--destructive-text` | `0 72% 46%`   | `0 84% 63%`   | `text-destructive` |
| `--coins-text`       | `45 93% 26%`  | = `--coins`   | `text-coins`       |
| `--streak-text`      | `24 95% 35%`  | = `--streak`  | `text-streak`      |
| `--xp-text`          | `262 83% 58%` | `262 83% 69%` | `text-xp`          |

Implementação: `theme.extend.textColor` em `tailwind.config.js` (compilado em teste isolado no Tailwind v4: muda `text-destructive` sem
tocar em `bg-destructive` nem em `text-destructive-foreground`).

### B3. Demais ajustes de contraste

| Token                                                              | Hoje                         | Alvo                         | Contraste hoje → alvo       |
| ------------------------------------------------------------------ | ---------------------------- | ---------------------------- | --------------------------- |
| `--muted-foreground` (claro)                                       | `240 10% 46%`                | `240 10% 44%`                | 4,37 → ≥ 4,5 sobre `muted`  |
| `--input` (claro · escuro)                                         | `240 8% 87%` · `216 37% 16%` | `240 8% 57%` · `216 20% 43%` | 1,25–1,38 · 1,11–1,22 → ≥ 3 |
| `--ring` (claro)                                                   | `68 100% 48%`                | `68 100% 29%`                | 1,13–1,25 → ≥ 3             |
| `--success-foreground`, `--info-foreground`, `--streak-foreground` | branco / quase branco        | `240 20% 6%`                 | 2,2–3,2 → ≥ 6               |
| `text-muted-foreground/NN`                                         | 163 usos com opacidade       | sem opacidade                | 1,6–4,3 → 5,3–5,6           |

### B4. Papéis de cor permitidos em tela

`background` · `foreground` · `card` · `popover` · `muted` · `border` · `input` · `ring` · `primary` · `secondary` · `destructive` · `success` ·
`warning` · `info` · `chart-1…5` (só gráfico) · `xp`, `coins`, `streak` (só premiações). Hex, `rgb()`, paleta crua do Tailwind
(`bg-blue-500`), `text-white` e cor de módulo em botão ficam proibidos.

---

## C. Tabela de migração — valor atual → token

| Hoje                                                                          |                             Ocorrências | Vira                                                                         |
| ----------------------------------------------------------------------------- | --------------------------------------: | ---------------------------------------------------------------------------- |
| `text-[6px]` a `text-[11.5px]`                                                |                                 ≈ 2.390 | `text-caption`, `text-label`, `text-badge` ou `text-overline` (12 px)        |
| `text-[12px]`                                                                 |                                     131 | `text-caption`                                                               |
| `text-[12.5px]`, `text-[13px]`, `text-[13.5px]`, `text-[14.5px]`              |                                   ≈ 200 | `text-body` ou `text-control`                                                |
| `text-[15px]`, `text-[17px]`, `text-[17.5px]`                                 |                                    ≈ 40 | `text-heading`                                                               |
| `text-xl` em título de seção                                                  |                                      30 | `text-h3`                                                                    |
| `text-2xl` em título de página                                                |                                      99 | `text-h1`                                                                    |
| `text-[18–26px]`, `text-xl`, `text-3xl` em número                             |                                    ≈ 60 | `text-data`                                                                  |
| `text-3xl`, `text-4xl` em título de tela de trabalho                          |                                    ≈ 10 | `text-h1`                                                                    |
| `uppercase tracking-…` montado à mão                                          |                                     425 | `text-overline`                                                              |
| `font-display` / `font-body` com nomes trocados                               |                             979 / 1.109 | nomes passam a bater com o papel (`display` = Outfit, `body` = Plus Jakarta) |
| `gap-2.5`, `p-2.5`, `p-3.5`, `gap-3.5`                                        |                                   ≈ 615 | 8, 12 ou 16 px da escala                                                     |
| `p-[…px]`, `gap-[…px]`                                                        | ≈ 280 fora dos módulos citados no plano | valor mais próximo da escala                                                 |
| `rounded-xl`                                                                  |                                   1.199 | `rounded-lg` (mesmos 12 px)                                                  |
| `rounded-[…px]`, `rounded-3xl`                                                |                                   ≈ 150 | 8, 12 ou 16 px                                                               |
| `shadow-xs`, `shadow-sm`                                                      |                                     198 | `shadow-card`                                                                |
| `shadow-md`, `lg`, `xl`, `2xl`                                                |                                     131 | `shadow-elevated` em camada flutuante; em botão, remover                     |
| sombra escrita à mão (`shadow-` com valor entre colchetes)                    |                                      54 | `shadow-glow` no primário; nos demais, remover                               |
| `border-border/5…/85`                                                         |                                   1.620 | `border-border`                                                              |
| `z-[60]`, `z-[100]`, `z-[200]`                                                |                                      11 | `z-modal`, `z-toast`, `z-tour`                                               |
| 17 larguras de janela                                                         |                                     129 | 460, 560, 720 ou 960 px                                                      |
| `h-7` em botão com texto                                                      |                                     162 | `h-8`                                                                        |
| `h-11` em barra de busca e botão de página                                    |                                      74 | `h-9`                                                                        |
| `bg-emerald-*`, `text-green-*`                                                |                            parte de 443 | `success`                                                                    |
| `bg-amber-*`, `text-yellow-*`, `text-orange-*`                                |                            parte de 443 | `warning`                                                                    |
| `text-red-*`, `bg-rose-*`                                                     |                            parte de 443 | `destructive`                                                                |
| `text-blue-*`, `bg-sky-*`                                                     |                            parte de 443 | `info`                                                                       |
| `bg-slate-*`, `text-gray-*`                                                   |                            parte de 443 | `muted`, `card`, `muted-foreground`                                          |
| hex em gráfico                                                                |                            297 no total | `hsl(var(--chart-1…5))`                                                      |
| classes sem CSS (`shadow-glow-sm`, `duration-fast`, `p-section`, `z-sticky`…) |                                38 nomes | token criado ou classe trocada, uma a uma no plano                           |

---

## D. Referências de mercado (proporção, não cópia)

| Referência                                                                                                                                                                  | Medida publicada                                                                                                                          | Uso aqui                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Factorial (RH/folha) — F0, escala tipográfica (também React + Tailwind + shadcn/Radix)](https://unpkg.com/@factorialco/f0-core@5.10.0/src/tokens/typography.ts)            | base 14/20px · sm 12/16px · lg 16/24px · xl 18/28px · 2xl 22/28px · pesos 400/500/600                                                     | Sustenta text-body 14, text-caption 12, text-heading 16 e text-h3 18. O h1 de 24px fica 2px acima do título do concorrente direto: é teto, não piso. Ressalva: o F0 ainda tem um xs de 10px; nosso mínimo de 12px é mais rígido. |
| [Factorial (RH/folha) — F0 React, tabela, campo e janela](https://unpkg.com/@factorialco/f0-react@19.1.0/dist/CoachmarkProvider-BZcFlFJA.js)                                | linha de tabela 48px · linha de lista 68px · campo 32/40px · janela 480/640/800/960px                                                     | Confirma linha de 44–48px. Nosso campo h-9 (36px) fica no meio dos dois tamanhos do F0. Usar a mesma ideia de poucas larguras fixas de janela, em vez de uma largura por tela.                                                   |
| [Factorial (RH/folha) — F0, regra de hierarquia de títulos](https://unpkg.com/@factorialco/f0-react@19.1.0/dist/docs/components/F0Heading.md)                               | 2 níveis de título · 1 título grande por tela                                                                                             | Regra de aceite: um único text-h1 por rota; cards e seções só com text-heading ou text-h3.                                                                                                                                       |
| [Gusto (folha de pagamento) — tema padrão do Embedded React SDK](https://raw.githubusercontent.com/Gusto/embedded-react-sdk/main/src/contexts/ThemeProvider/theme.ts)       | corpo 16/24px · pequeno 14/20px · mínimo 12/18px · H1 32 · H2 24 · H3 20 · H4 18px · rótulo 16px/500 · raio 8px                           | Reforça o piso de 12px. É o limite alto da comparação: não copiar corpo 16 e H1 32 em tela de trabalho; os 16px valem só para campo no celular, como o padrão-alvo já prevê.                                                     |
| [BambooHR (RH) — bastidores do redesenho 2024](https://www.bamboohr.com/resources/ebooks/behind-the-scenes-ui-2024)                                                         | sem medidas em px publicadas; a referência é qualitativa                                                                                  | Justifica cortar altura de cabeçalho, faixas de indicadores e vazios antes da tabela, para mostrar pelo menos 8 linhas em 1366x768.                                                                                              |
| [Workday Canvas (RH) — tamanhos de componente](https://design.workday.com/design-system/tokens/size)                                                                        | campo e botão 40px · botão menor 32px · mínimo interativo 24px · célula de tabela 56px                                                    | Campo e botão com a mesma altura vêm do mesmo token: aplicar igual (h-9 com h-9). Linha de 56px é o extremo folgado do RH; 44–48px rende mais linhas no notebook. O mínimo de 24px coincide com o nosso alvo de clique.          |
| [Workday Canvas (RH) — tipografia](https://design.workday.com/design-system/tokens/type)                                                                                    | apoio 10/12/14px · corpo 16/18/20px · cabeçalho 24/28/32px · título 40/48/56px                                                            | Apoia separar papel (corpo, apoio, título) de tamanho. O menor cabeçalho deles, 24px, é o nosso text-h1. Não adotar o apoio de 10px nem corpo acima de 16px.                                                                     |
| [IBM Carbon — data table, especificações](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/specifications)                                     | linha 24/32/40/48/64px · célula 14px/400 · cabeçalho de coluna 14px/600 · título da tabela 20px · padding lateral 16px                    | Tabela com linha de 48px: célula text-body, cabeçalho e paginação com a mesma altura da linha. Nome + cargo em duas linhas é o único caso que justifica passar de 48px.                                                          |
| [IBM Carbon — campo de texto](https://carbondesignsystem.com/components/text-input/style/)                                                                                  | altura 32/40/48px · texto 14px · rótulo 12px · rótulo→campo 8px · ajuda 4px · padding lateral 16px                                        | Confirma text-label 12 com valor em 14. Usar 8px entre rótulo e campo e 4px entre campo e ajuda/erro, iguais em todos os formulários.                                                                                            |
| [IBM Carbon — janela (modal)](https://carbondesignsystem.com/components/modal/style/)                                                                                       | em 1312px: 24/36/48/72% da tela · altura máx. 48/72/84/96% · em 320px: 100% · título 20px · corpo 14px · padding 16px                     | Janela nunca pode sair da tela: altura máxima com rolagem interna, e largura total em 375px. A nossa mantém título text-heading 16, mais contido.                                                                                |
| [Atlassian — tipografia](https://atlassian.design/foundations/typography)                                                                                                   | corpo 14/20px · apoio 12/16px · título de página 24/28px · título de janela 20/24px · número de destaque 16/24/28px                       | Referência mais próxima do padrão-alvo: text-h1 24, text-body 14, text-caption 12 e text-data 24. Mostra que número de indicador acima de 32px é exagero em tela de trabalho.                                                    |
| [Atlassian — larguras de janela no componente publicado](https://unpkg.com/@atlaskit/modal-dialog@17.5.2/dist/cjs/internal/width.js)                                        | small 400 · medium 600 (padrão) · large 800 · x-large 968px                                                                               | Somada a Factorial e Polaris, indica três faixas: confirmação cerca de 400–480px, formulário 600–640px, tabela ou etapas 800–960px. No Tailwind: max-w-md (448), max-w-2xl (672) e max-w-4xl (896).                              |
| [Shopify Polaris — tokens de texto e espaço](https://unpkg.com/@shopify/polaris-tokens@9.4.2/dist/css/styles.css)                                                           | corpo 13/20px (celular 16/24px) · título de card 14/20px · heading-lg 20/24px · card padding 16px · vão entre cards 16px · célula 6px     | Confirma aumentar o texto do campo para 16px no celular e manter 14 no computador. Card p-6 é mais folgado que o Polaris: onde a tabela mostra menos de 8 linhas, o respiro do card é o primeiro lugar a rever.                  |
| [Salesforce Lightning — densidade confortável x compacta](https://developer.salesforce.com/blogs/2018/08/new-density-settings-for-the-lightning-experience-ui-in-winter-19) | card: padding 16 → 8px vertical e 12px horizontal; título 16 → 14px; entrelinha 1,5 → 1,3 = +20% de informação · rótulo à esquerda = +30% | Para ganhar densidade, reduzir espaço e entrelinha, nunca a letra: é a saída para os textos de 9 a 11px. Rótulo à esquerda mudaria a estrutura do formulário; fica fora do refino.                                               |
