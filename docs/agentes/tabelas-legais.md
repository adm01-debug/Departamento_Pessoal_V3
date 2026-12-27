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

## As duas chaves

- `POLITICA_SEM_TABELA`: `'recusar'` avisa e não calcula. `'provisoria'` calcula com a última tabela publicada, marca
  tela e holerite como provisórios e não deixa a folha fechar até recalcular.
- `DIVISOR_EC_141_LIGADO`: `false` mantém 220 horas em qualquer competência. `true` usa 210 desde 16/12/2026 e 200
  desde 16/12/2027 (Decreto nº 13.173/2026, art. 5º). A troca cai no meio de dezembro: antes de ligar, o cálculo de
  12/2026 e de 12/2027 precisa separar as horas de antes e de depois do dia 16.

O banco tem uma cópia por ano (`faixas_inss` e `faixas_irrf`) que não alimenta o cálculo. Se ela divergir da fonte
única, a tela registra um aviso.
