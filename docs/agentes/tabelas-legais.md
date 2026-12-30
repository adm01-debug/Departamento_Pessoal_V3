# Tabelas legais da folha

Ler quando: sair salário mínimo, portaria do INSS, tabela do seguro-desemprego ou lei nova de IRRF/PLR.

Fonte única: `supabase/functions/_shared/tabelasLegais.ts`. Cada valor tem começo e fim de validade, norma e link.
A tela e as Edge Functions leem o mesmo arquivo. `src/calculators/__tests__/faixasDoBanco.test.ts` reprova cópia dos
números, buraco e sobreposição de datas.

## Quando sair a norma

1. Abra a norma no site oficial (planalto.gov.br, gov.br ou Diário Oficial). Notícia não serve.
2. No período que está com `valor: null`, preencha o valor, a norma e o link, e apague `previsao`.
3. Acrescente o período seguinte com `valor: null` e a previsão de publicação.
4. No teste, troque os casos que esperam a recusa por valores calculados à mão nas bordas das faixas.
5. Ao entrar na `main`, tela e funções são publicadas no mesmo merge. A tela da folha passa a listar em
   "Cálculos para refazer" o que foi calculado sem a tabela.

| Tabela | Costuma sair | Entra junto |
| --- | --- | --- |
| Salário mínimo | fim de dezembro | nada |
| INSS, teto e salário-família | 9 a 13 de janeiro, depois do INPC de dezembro | os três vêm da mesma portaria |
| Seguro-desemprego | por volta de 11 de janeiro (vale do dia 11, não do dia 1º) | nada |
| IRRF, dependente, simplificado e PLR | só por lei, sem data | confira a página "Tributação" do ano na Receita |

## O que decide sem mexer nos números

- `POLITICA_SEM_TABELA`, no mesmo arquivo: `'recusar'` avisa e não calcula. `'provisoria'` calcula com a última tabela
  publicada, marca tela e holerite como provisórios e não deixa a folha fechar até recalcular. Guia de recolhimento e
  seguro-desemprego não saem provisórios em nenhuma das duas.
- Divisor da hora: 220 até 15/12/2026, 210 desde 16/12/2026 e 200 desde 16/12/2027 (Decreto nº 13.173/2026, art. 5º).
  Manda o que estiver em `parametros_fiscais` (tipo `divisor_hora`); sem linha lá, `DIVISOR_HORA`. Muda na tela da
  folha, com motivo, sem publicar nada (administrador ou RH de todas as empresas; `definir_divisor_hora`). Se a data cair
  no meio do mês, a hora de cada dia usa o divisor do dia. Jornada menor no cadastro continua valendo. A folha grava em
  `folha_itens.detalhes.divisor_hora` o que usou.

## Férias na folha do mês

`_shared/feriasNaFolha.ts`, na tela e na função. O recibo de férias paga tudo antes; a folha tira os dias de férias do
salário (1/30 por dia; mês de 31 paga o dia 31; mês curto conta 30), põe férias e 1/3 na parte de cada mês, cobra o INSS
do mês uma vez só e desconta o que o recibo já pagou (`5018` e `5019`). O IRRF das férias é separado e fica no mês do
início. Linha de `eventos_variaveis` com `origem_ferias_id` não entra na folha. Férias aprovadas sem recibo calculado
param o cálculo; pedido sem aprovação e recibo sem pagamento registrado viram aviso.

O banco tem uma cópia por ano (`faixas_inss` e `faixas_irrf`) que não alimenta o cálculo. Se ela divergir da fonte
única, a tela registra um aviso.
