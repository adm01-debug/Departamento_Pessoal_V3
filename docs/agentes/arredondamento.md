# Política de arredondamento de dinheiro

Vale para todo cálculo de folha, férias, rescisão, 13º e encargos — front e edge.

## A regra

1. **Toda soma intermediária é feita em centavos inteiros.** Nunca acumule `float`
   verba a verba; converta cada parcela com `centavos()` e some os inteiros.
2. **O arredondamento acontece uma vez só**, no fim da verba. Arredondar em cada
   passo é o que fazia a mesma verba fechar diferente no front e na edge.
3. **A fonte da verdade é o motor da folha** (`supabase/functions/calcular-folha`).
   Se o front divergir do motor, o motor está certo.

## Quem trunca e quem arredonda

| Natureza | Regra | Função |
| --- | --- | --- |
| Tributos e contribuições (INSS, IRRF, FGTS, encargos) | **truncar** em centavos (IN RFB 2110/2022) | `truncCents` |
| Verbas de pagamento (salário, horas extras, adicional, férias, 13º, rescisão) | **arredondar half-up** (0,005 sobe) | `roundCents` |
| Soma de verbas já convertidas | inteiros de centavos | `somaCents` |

O truncamento dos tributos já é o comportamento de `_shared/inss.ts`, `_shared/irrf.ts`
e `src/calculators/impostos.ts` (soma em milésimos de centavo e truncagem única).
Não troque por `Math.round` só porque "arredondar é mais justo" — a norma manda truncar.

## Onde ficam as funções

- Front: `src/lib/money.ts` — `centavos`, `reais`, `truncCents`, `roundCents`, `somaCents`, tipo `Centavos`.
- Edge: `supabase/functions/_shared/money.ts` — espelho com as mesmas assinaturas.
- São **dois arquivos de propósito**: a edge não importa de `src/`. O teste
  `src/lib/__tests__/money.test.ts` compara os dois valor por valor e falha se divergirem.

## Armadilhas

- `2.675 * 100` em IEEE754 dá `267.49999999999997`: use `centavos()` (que aplica
  `Number.EPSILON`) em vez de `Math.round(v * 100)` solto.
- `0,005` arredonda para cima (`100.565 → 100.57`); `-2,675` vai para `-2,67`
  (half-up é "para cima", não "para longe do zero").
- Não remova `decimal.js` do `package.json`: `src/utils/folhaCalc.ts` ainda o usa.

## Onde j? est? aplicada

| Etapa | O que passou a usar a pol?tica |
| --- | --- |
| 115 | f?rias: `src/calculators/beneficios.ts` e `supabase/functions/calcular-ferias` (bruto em `somaCents`) |
| 116 | folha: motor da edge (`calcular-folha/index.ts:513-635`) e lote do front (`calculoLoteService.ts`, `trabalhista-base.ts`, `beneficios.calcularHorasExtrasComDsr`) |
<<<<<<< HEAD
| 117 | rescis?o: motor do front (`src/utils/rescisaoCalc.ts:42-43`), espelho da edge (`calcular-rescisao/motor.ts:12-13`), `src/calculators/rescisao.ts` e `src/calculators/beneficios.ts` |

Na **rescis?o** (etapa 117), arredondam: saldo de sal?rio, aviso indenizado, desconto de aviso do art. 487 ?2?, f?rias proporcionais e seu ter?o, 13?, multa do art. 477 ?8?, totais de proventos/descontos/l?quido/saldo devedor e a parcela estimada do seguro-desemprego. Continuam truncando: FGTS da rescis?o, multa do FGTS, INSS e IRRF ? e as bases informativas dessas linhas, para o percentual exibido bater com o valor retido. **Art. 479/480 ? a ?nica verba de pagamento truncada de prop?sito:** ? o teto de responsabilidade civil das partes (50% dos dias restantes do contrato a prazo), fixado pela su?te de rescis?o ? arredondar mudaria 5 asser??es sem corrigir diverg?ncia nenhuma entre front e edge.
=======
>>>>>>> 2b0abd5268 (fix(folha): aplicar a politica unica de arredondamento no motor da folha)

Na folha isso mudou 3 verbas: horas extras 50%, horas extras 100% e DSR sobre
horas extras **arredondam** (antes a edge truncava e o front arredondava ? o
mesmo colaborador fechava diferente nos dois motores); sal?rio-fam?lia, faltas,
adicional noturno, pens?o, VT e coparticipa??o j? arredondavam e s? trocaram o
`Math.round` solto pelo helper. As bases tribut?rias e o FGTS passam a somar em
centavos inteiros e continuam **truncando** (IN RFB 2110/2022).
