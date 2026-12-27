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
- Divisor da hora: não está no código. Fica em `parametros_fiscais` (tipo `divisor_hora`), com a data em que passa a
  valer, e muda em Configurações sem publicar nada. Sem parâmetro vale 220. Se a data cair no meio do mês, a hora de
  cada dia usa o divisor do dia. O Decreto nº 13.173/2026, art. 5º, fala em 210 desde 16/12/2026 e 200 desde
  16/12/2027; em 27/12/2026 aguardava o contador.

O banco tem uma cópia por ano (`faixas_inss` e `faixas_irrf`) que não alimenta o cálculo. Se ela divergir da fonte
única, a tela registra um aviso.
