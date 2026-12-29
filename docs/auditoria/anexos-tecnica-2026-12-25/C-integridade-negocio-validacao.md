# Parte C — Data Integrity (6), Lógica de Negócio (11), Validação (19)

> Anexo da [auditoria técnica de 25/12/2026](../AUDITORIA_TECNICA_2026-11-28.md). Leitura do código, feita antes da conferência ao vivo: as
> notas são sugestões da frente e valem as do relatório. Os pontos marcados "CONFIRMAR NO BANCO" foram respondidos no
> [índice dos anexos](./README.md).

Auditoria estática, só leitura, do clone `171b09e` (25/12/2026). O banco vivo não foi consultado: o que depende dele está marcado **CONFIRMAR NO BANCO**.
"Reproduzido" significa que copiei a função para um script em `/tmp` e executei com `node`. Testes, `tsc` e `deno check` não foram executados.
Valores legais conferidos na web em 25/12/2026; fontes no fim. Pontos de interpretação trabalhista estão marcados **CONFIRMAR COM A CONTABILIDADE**.

## Resumo dos achados

| ID  | Sev.    | Achado                                                                                                                                                        | Evidência                                                                                                                                            |
| --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | Crítica | `calcular-folha` chama RPCs exclusivas de `service_role` com o cliente do usuário; com a migration aplicada, o cálculo no servidor recebe 42501 e devolve 500 | `supabase/functions/calcular-folha/index.ts:115,713,779,881,906`; `supabase/migrations/20261219150000_rpc_substituir_folha_transacional.sql:263-271` |
| N2  | Crítica | Sem tabela 2027 no código: a partir de 01/01, folha, rescisão e holerite de 2027 falham nas edges. Publicar no banco só resolve INSS/IRRF do front            | `_shared/inss.ts`, `_shared/irrf.ts:54`, `src/schemas/common.ts` (`holeriteSchema`)                                                                  |
| N3  | Crítica | Leitura do ponto na folha sem paginação, com teto de 1.000 linhas: horas extras e faltas somem sem erro                                                       | `calcular-folha/index.ts:379`; `src/services/folha/calculoLoteService.ts:304`                                                                        |
| N4  | Crítica | Salário integral para admitido no meio do mês; quem está em `ferias`/`afastado` sai da folha                                                                  | `calcular-folha/index.ts:334,524`; `calculoLoteService.ts:143,503`                                                                                   |
| N5  | Alta    | Avos da rescisão exigem 16 dias, não 15: perde 1/12 de férias e de 13º                                                                                        | `src/utils/rescisaoCalc.ts:71`; `calcular-rescisao/motor.ts:64`                                                                                      |
| N6  | Alta    | O lote do navegador ignora erro em 7 leituras (ponto, HE, consignado, adiantamento, benefícios)                                                               | `calculoLoteService.ts:276,287,304,316,417,458,479`                                                                                                  |
| N7  | Alta    | HE aprovada: chave errada faz a falta do dia sumir e a HE do ponto ser substituída                                                                            | `calculoLoteService.ts` (mapa `porDia`) × `src/services/horasExtrasFolha.ts`                                                                         |
| N8  | Alta    | Média de variáveis das férias é sempre zero (`Number('02:00:00')` = NaN)                                                                                      | `calcular-ferias/index.ts:159-171`                                                                                                                   |
| N9  | Alta    | INSS cobrado sobre a dobra de férias (art. 137)                                                                                                               | `calcular-ferias/index.ts:193`; `src/calculators/beneficios.ts:77`                                                                                   |
| N10 | Alta    | IRRF de mai-dez/2025 usa a tabela de jan-abr                                                                                                                  | `src/calculators/tabelas.ts:32,50`; migration `20261214210000…sql:48-52`                                                                             |
| N11 | Alta    | Dois motores de folha gravam na mesma tabela; o do navegador não passa por AAL2                                                                               | `src/hooks/useCalculoFolha.ts`; `CalculoFolhaWizard.tsx:114`                                                                                         |
| N12 | Alta    | HE e eventos variáveis graváveis por qualquer membro da empresa (**CONFIRMAR NO BANCO**)                                                                      | `canonical_schema.sql:31525,31749`; `baseline/20260924/policies.json`                                                                                |
| N13 | Média   | Idempotência de `calcular-folha` é inoperante: o Zod descarta a chave enviada no corpo                                                                        | `src/services/edgeFunctionsService.ts:591-599`; `_shared/schemas/common.ts`                                                                          |

---

## 6. DATA INTEGRITY

**Nota sugerida:** 6,5/10 — A base é boa: RPCs transacionais em pagamento de rescisão, consignado e provisões, versão otimista na folha, hash canônico, trilhas append-only e idempotência reutilizável. Perde nota porque o motor do navegador grava item a item sem transação, há leituras truncadas ou com erro ignorado, a RPC transacional da folha é chamada com o papel errado e tabelas que definem valor de pagamento não têm trilha.

### Checklist

| Item                                       | Status             | Evidência                                                                                                                                                                                      |
| ------------------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transações atômicas multi-tabela           | ⚠️                 | Atômicas: `pagar_desligamento` (`20261210011000…sql:22`), `qa145_criar_consignado_com_margem`, `replace_monthly_provisions`. Não atômicas: lote do navegador, CNAB, PIX, itemizado da rescisão |
| Idempotência                               | ⚠️                 | `_shared/idempotency.ts` é bom, mas opcional (`:96` segue sem proteção quando não há chave) e inoperante na folha (N13)                                                                        |
| Validação server-side em todas as escritas | ❌                 | 201 `insert`, 164 `update`, 23 `upsert` e 98 `delete` partem do front; a barreira é RLS/CHECK/trigger                                                                                          |
| Consistência referencial por FK            | NÃO AUDITÁVEL aqui | Auditado à parte no banco vivo                                                                                                                                                                 |
| Política de soft × hard delete             | ❌                 | 98 deletes físicos em 87 tabelas; `deleted_at` em só 4 arquivos do front                                                                                                                       |
| Concorrência                               | ⚠️                 | `version` na folha (`fechar-folha/index.ts:184`, `reabrir-folha/index.ts:225`) e triggers; férias, benefícios, consignado e adiantamento sem lock                                              |
| Deduplicação em ingestão                   | ⚠️                 | Ponto REP usa `onConflict` (`ingest-ponto-rep/index.ts:89-268`); importação tem chave sintética; AFDT deduplica por hash sem unique localizado                                                 |
| Sanitização                                | ✅                 | 3 `dangerouslySetInnerHTML` reais, os três com HTML sanitizado; `escapeHtml`/`escapeCsvField` nas edges                                                                                        |
| UTF-8                                      | ✅                 | `TextDecoder('utf-8', { fatal: true })` em `_shared/contract.ts`. Há comentários corrompidos em `src/lib/money.ts`, sem efeito funcional                                                       |
| NULL/undefined                             | ⚠️                 | Erros descartados viram lista vazia (N6); `Number(x)                                                                                                                                           |     | 0` esconde tipo errado (N8) |
| Audit log de dados críticos                | ⚠️                 | 12 tabelas com `log_audit_change`; sem trigger em `folha_itens`, `pensoes`, `dependentes`, `user_roles` e outras                                                                               |

### Evidências principais

**N1 — RPC da folha chamada com o papel errado.**
`calcular-folha/index.ts:115` faz `const dbUntyped = userClient;`, cliente criado com a chave anon e o JWT do usuário (`:81`). As quatro chamadas `qa198_*` usam esse cliente. A migration revoga `EXECUTE` de `PUBLIC, anon, authenticated` e concede só a `service_role` (`:263-271`); o `.verify.sql` chega a falhar se `authenticated` puder executar.
Resultado lógico: a primeira gravação (`gravarCabecalho`) recebe `42501`, cai em `throw res.error` e vira HTTP 500.
Por que passou: nenhum teste de `calcular-folha` cita `service_role`, `authenticated` ou `42501`; o de reconciliação procura texto no código-fonte.
A edge irmã faz certo: `emprestimo-consignado/index.ts:172` usa `service.rpc`.
**CONFIRMAR NO BANCO:** se a migration está aplicada e qual versão da edge está publicada.

**N3 — Ponto truncado em 1.000 linhas.**
O próprio repo registra `max_rows: 1000`, medido em 07/12 (`docs/qa/05-PROGRESSO.md:931`), e tem `_shared/paginar.ts` para isso. Quatro edges o usam: `gerar-aej`, `gerar-afd`, `processar-ponto` e `ingest-ponto-rep`. A folha não.
Com 22 a 31 registros por pessoa/mês, o teto chega entre 33 e 46 colaboradores com ponto aprovado. Não há `.order()`, então nem se sabe quem ficou de fora. A paginação de `colaboradores` (`:335`) também não tem ordem estável.

**N6 — Erros de leitura ignorados no lote do navegador.**
Sete consultas desestruturam só `data`. Se a leitura do ponto falhar por rede ou RLS, a folha é gravada sem hora extra, sem falta e sem consignado, e o progresso conta "sucesso".
O assistente ainda grava na auditoria "Todos os colaboradores foram processados com conformidade eSocial" e `compliance: '100%'`, sem consultar `progress.errors` (`CalculoFolhaWizard.tsx`, bloco da auditoria). A trilha afirma algo que pode ser falso.

**N13 — Chave de idempotência descartada.**
O front envia `idempotency_key` no corpo. `calcularFolhaSchema` não declara o campo, e `z.object` remove chaves desconhecidas. A edge procura a chave em `data`, já sem ela, e `beginIdempotency` devolve `skipped`. O `version` ainda protege contra corrida, mas o replay prometido não existe.

**Outros fluxos não atômicos.**

- Lote do navegador: cabeçalho, itens, auditoria e totais em chamadas separadas; falha no meio deixa folha parcial.
- `persistirVerbasRescisorias` (`rescisaoService.ts:67-97`): apaga e depois insere; se o insert falhar, o detalhamento some e só gera um `warn`.
- Retorno CNAB (`cnabService.ts:1306-1322`): marca `cnab_itens` como pago e depois `folha_itens`, em duas chamadas.
- `pix-lote` (`:177-252`): lote, itens e auditoria com compensação manual.
- `registrarParcelaPaga` (`consignadoService.ts:102-113`): lê do cache da tela, soma 1 e grava. Dois cliques podem registrar uma parcela em vez de duas, e o update filtra só por `id`.

**Tabelas críticas sem trigger de auditoria** (busca em migrations e no baseline de 31/08): `folha_itens`, `dependentes`, `pensoes`, `emprestimos_consignados`, `adiantamentos_salariais`, `eventos_variaveis`, `rubricas_folha`, `banco_horas`, `user_roles`, `faixas_inss`, `faixas_irrf`, `configuracoes`, `empresas`, `verbas_rescisorias`, `provisoes_mensais`, `pix_lotes`, `cnab_remessas`, `historico_salarial`.
Algumas são auditadas pela edge, mas a escrita direta pelo front não passa por ela.
O hash de integridade prova o conteúdo de um retrato; não encontrei encadeamento com o registro anterior (0 migrations com `hash_anterior`/`prev_hash`).

### Gaps para 10/10

1. Uma única rota de gravação da folha, transacional e com o papel correto.
2. Leitura completa ou erro: nunca resultado parcial silencioso.
3. Idempotência obrigatória onde há dinheiro.
4. Trilha em toda tabela que altera valor pago ou permissão.
5. Política escrita de exclusão, aplicada no banco.

### Ações corretivas

**6.1 Corrigir o cliente das RPCs da folha** · Impacto Alto · Esforço Baixo · Código
Arquivo: `supabase/functions/calcular-folha/index.ts`.

```ts
// admin já passou por requireAal2 + requireRh acima
const dbRpc = admin as unknown as { rpc: (fn: string, args: unknown) => Promise<{ data: unknown; error: any }> };
// trocar dbUntyped.rpc('qa198_...') por dbRpc.rpc('qa198_...') nas 4 chamadas
```

Não conceder `EXECUTE` a `authenticated`: as funções são `SECURITY DEFINER` e não checam papel.
Aceite: teste que falha se `qa198_*` for chamada pelo cliente do usuário; cálculo real em homologação com HTTP 200 e `qa198_gravacao_completa = true`.

**6.2 Paginar as leituras em volume** · Alto · Baixo · Código
Arquivos: `calcular-folha/index.ts`, `calculoLoteService.ts`.

```ts
const pontoRows = await paginar(
  (ini, fim) =>
    admin
      .from('registros_ponto')
      .select(
        'id, colaborador_id, horas_extras, horas_extras_50, horas_extras_100, horas_noturnas, he_banco_horas, horas_falta'
      )
      .eq('empresa_id', empresa_id)
      .eq('aprovado', true)
      .gte('data', dataInicio)
      .lte('data', dataFim)
      .in('colaborador_id', colabIds)
      .order('id')
      .range(ini, fim),
  'folha:registros_ponto'
);
```

Aplicar também a eventos, dependentes e benefícios; ordenar `colaboradores` por `id`.
Aceite: teste com 60 colaboradores × 31 dias soma 1.860 registros.

**6.3 Falhar quando uma leitura falha** · Alto · Baixo · Código
Checar `error` nas 7 consultas do lote; abortar se `progress.errors > 0`; não gravar "100%" na auditoria.
Aceite: simular erro em cada leitura e confirmar que nenhum item é gravado.

**6.4 Fazer a idempotência valer** · Alto · Baixo · Código
Declarar `idempotency_key: z.string().min(16).max(128).optional()` em `calcularFolhaSchema` (front e edge). Criar `requireIdempotencyKey` para `pix-lote`, `cnab-remessa`, `pagar-desligamento` e `emprestimo-consignado`: sem chave, 400.
Aceite: duas chamadas iguais devolvem a mesma resposta com `idempotent-replay`.

**6.5 Trilha nas tabelas críticas** · Alto · Médio · Migration

```sql
CREATE TRIGGER audit_folha_itens AFTER INSERT OR UPDATE OR DELETE ON public.folha_itens
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();
```

Repetir para a lista acima. Conferir antes se a função atende tabelas sem `empresa_id` (caso de `pensoes`) e mascarar dado pessoal.
Aceite: alterar um valor gera linha com antes, depois e autor.

**6.6 RPCs para fluxos soltos** · Médio · Médio · Migration + Código
`cnab_confirmar_item`, `substituir_verbas_rescisorias`, `consignado_registrar_parcela` (com `SET parcelas_pagas = parcelas_pagas + 1` e trava no limite) e `pix_criar_lote`.
Aceite: falha provocada no segundo passo desfaz o primeiro.

**6.7 Política de exclusão** · Médio · Médio · Documentação + Migration
Definir três classes: legal (proibido apagar), cadastro (desativar) e operacional (pode apagar). Começar por `batidas_ponto`, `historico_salarial`, `pensoes`, `dependentes`, `periodos_aquisitivos`, `medidas_disciplinares`, `eventos_variaveis` e `rubricas_folha`.
Aceite: `DELETE` direto nas tabelas legais é recusado pelo banco.

### Delta vs auditoria de 13/11/2026 (nota 8,5)

| Gap apontado                      | Situação no código                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| #529 `pensoes.empresa_id` ausente | Contornado: `calcular-folha` e o front filtram por join com `colaboradores`. A coluna depende do banco |
| #499 `catalogo_cursos.metadata`   | CONFIRMAR NO BANCO                                                                                     |
| #528 tabelas sem `updated_at`     | CONFIRMAR NO BANCO                                                                                     |

A nota cai porque N1, N3, N6 e N13 não haviam sido vistos, não por regressão geral.

### NÃO VERIFICADO / NÃO AUDITÁVEL

Migrations aplicadas em produção, FKs, CHECKs e policies atuais; execução real das edges; quantidade de colaboradores por empresa.

---

## 11. LÓGICA DE NEGÓCIO

**Nota sugerida:** 5,5/10 — Regras isoladas, INSS e IRRF centralizados com teste de paridade, máquinas de estado no banco e centenas de testes. Mas há erros de valor confirmados (avos, férias, dobra, IRRF 2025, proporcionalidade), dois motores de folha divergentes e nenhuma preparação para 2027. Em folha, um conjunto assim não sustenta nota acima de 6.

### Checklist

| Item                              | Status | Evidência                                                                                                                                                     |
| --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras em camada própria          | ✅     | `src/calculators/`, `src/utils/*Calc.ts`, `_shared/{inss,irrf,money,adicionaisRisco}.ts`                                                                      |
| Testes das regras críticas        | ⚠️     | 256 casos em `calculators`, 151 em folha/rescisão/férias, 866 nas edges. Falta fronteira de 15 dias, volume e papel do banco                                  |
| Edge cases                        | ⚠️     | Zero, negativo e divisão por zero tratados; proporcionalidade e avos falham                                                                                   |
| Regras configuráveis por vigência | ❌     | Front lê INSS/IRRF do banco, inclusive ano atual e seguinte; edges, que são o motor autoritativo, têm tabela fixa. Demais parâmetros são fixos nos dois lados |
| Linguagem ubíqua                  | ✅     | Domínio em português, com citação da CLT                                                                                                                      |
| State machines                    | ⚠️     | 9 tabelas usam `validate_status_transition`; admin ignora o mapa                                                                                              |
| Datas, fuso e feriados            | ⚠️     | Ponto usa São Paulo corretamente; 59 pontos do front leem data pura como UTC                                                                                  |
| Decimal, não float                | ⚠️     | BigInt em tributos, 13º e guias; o resto é float com arredondamento                                                                                           |
| Fonte única no backend            | ❌     | Folha e rescisão calculadas e gravadas pelo navegador                                                                                                         |
| Aprovações                        | ⚠️     | PIX com segregação; ponto protegido; HE aberta                                                                                                                |

### Motores de cálculo: quantos são e onde divergem

A divergência "por ano-base inteiro" de agosto **foi corrigida em INSS e IRRF**: ambos selecionam o ano e `paridade-fiscal.test.ts` compara os dois lados.

| Parâmetro                             | Front (`tabelas.ts`)                                                                         | Edge                                       | Igual?                  | Por ano?                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------ | ----------------------- | ----------------------------- |
| INSS 2025 e 2026                      | sim                                                                                          | `_shared/inss.ts`                          | ✅                      | ✅                            |
| IRRF 2025 e 2026                      | sim                                                                                          | `_shared/irrf.ts`                          | ✅ (mesmo erro em 2025) | ✅, mas só por ano            |
| Dependente IRRF 189,59                | sim                                                                                          | sim                                        | ✅                      | fixo                          |
| Salário mínimo                        | por ano em `beneficios.ts:156` (insalubridade); 2026 fixo no seguro-desemprego e no cadastro | por ano (`adicionaisRisco.ts`, `motor.ts`) | ⚠️                      | parcial                       |
| Salário-família 67,54 / teto 1.980,38 | sim                                                                                          | `calcular-folha/index.ts:32-33`            | ✅                      | ❌ aplica 2026 a qualquer ano |
| Seguro-desemprego                     | desatualizado                                                                                | desatualizado                              | ✅                      | ❌                            |
| PLR                                   | sim                                                                                          | não há                                     | —                       | ❌                            |

Divergências que restam entre os motores de folha:

| Regra                                | Navegador (`calculoLoteService`) | Edge (`calcular-folha`)           |
| ------------------------------------ | -------------------------------- | --------------------------------- |
| HE aprovada fora do relógio          | entra                            | não entra                         |
| Desconto de VT                       | arredonda (`roundCents`)         | trunca (`trunc2`) — até 1 centavo |
| Erro de leitura                      | ignora                           | aborta                            |
| AAL2 (segundo fator)                 | não exige                        | exige                             |
| Status final                         | mantém `aberta`                  | `calculada`                       |
| Colaborador desligado após o cálculo | item permanece                   | item é removido                   |
| Descrição do noturno                 | "20%" fixo                       | percentual real                   |

A tela oferece os dois: assistente (`CalculoFolhaWizard.tsx:114`) e botão do servidor (`FolhaPagamentoPage.tsx:182`). O último que gravar vence.

### Evidências principais

**N2 — 2027 começa em 7 dias.**
INSS e salário mínimo falham de propósito quando o ano não existe, o que é a escolha correta. O problema é que não há caminho pronto:

- Edges têm só 2025 e 2026 e não leem `faixas_inss`/`faixas_irrf`.
- O front está melhor: `carregarFaixasDoBanco` busca também o ano atual e o seguinte em `faixas_inss`/`faixas_irrf` (`src/services/faixasTributariasService.ts:29-32`). Publicar 2027 no banco basta para INSS e IRRF ali, e faria front e edge divergirem (um calcula, o outro recusa). O salário mínimo do front continua fixo no código.
- `holeriteSchema` recusa competência fora de 2025/2026.
- Salário-família não falha: aplicaria 2026 em silêncio.
- `calcularFerias`, `calcularFolhaCompleta` e `calcularDecimo13` do front não passam o ano e usam 2026 por padrão.

**N4 — Proporcionalidade e afastados.**
Nenhum dos motores lê `data_admissao`. Quem entra no dia 20 recebe `salario_base` cheio, salvo lançamento manual de desconto.
Os dois filtram `status = 'ativo'`. O enum tem `ferias` e `afastado`; quem estiver assim fica sem holerite, e o recálculo na edge remove o item existente. Não encontrei rotina que mude o status automaticamente, então o efeito depende do uso manual.

**N5 — Avos exigem 16 dias.** Reproduzido:

| Início → fim            | Sistema | Devido |
| ----------------------- | ------- | ------ |
| 01/01 → 15/03           | 2       | 3      |
| 01/03 → 15/09           | 6       | 7      |
| 10/01 → 24/01 (15 dias) | 0       | 1      |
| 17/01 → 31/12 (13º)     | 11      | 12     |

A causa é subtrair datas sem contar o dia final. A lei fala em fração igual ou superior a 15 dias (13º) e superior a 14 dias (férias). `calcular-13-salario/avos.ts` conta certo: rescisão e 13º discordam no mesmo sistema. O teste de paridade não pega porque os dois motores de rescisão têm o mesmo erro.
O 13º da rescisão também deveria contar por mês do calendário, não a partir do dia da admissão.

**N7 — HE aprovada.** Reproduzido com a mesma lógica:

| Situação                        | Resultado          | Esperado                           |
| ------------------------------- | ------------------ | ---------------------------------- |
| Falta de 4h, 1h aprovada        | 1h extra, 0h falta | 0h extra, 3h falta                 |
| 3h extras no ponto, 1h aprovada | 1h extra           | regra a definir; perde 2h apuradas |

`calculoLoteService` indexa `porDia` pela data; `ajustarHeAprovadaNoPonto` busca `colaborador|data` e não encontra. O teste usa a chave correta e por isso passa.
**Corrigir só a chave cria outro erro:** 2h no ponto com 2h aprovadas viram 4h pagas, porque a função soma, embora o comentário diga o contrário.

**N8 — Média das férias zerada.**
`registros_ponto.horas_extras_50` e `horas_noturnas` são `interval` (`20261018140000_onda5_ponto_cols.sql:7-9`), entregues como texto. O código força o tipo para `number`; `Number('02:00:00') || 0` dá 0. Ninguém recebe média de HE ou noturno nas férias. O divisor também é fixo em 220 e o número de meses é `linhas / 30`.

**N9 — INSS sobre a dobra.**
A base soma `dobraFerias + dobraTerco`. A Lei 8.212/91, art. 28, §9º, "d", exclui a dobra do art. 137 do salário de contribuição. **CONFIRMAR COM A CONTABILIDADE** o tratamento de IRRF.

**N10 — IRRF de 2025.**
Desde 01/05/2025 a faixa isenta é 2.428,80 e o desconto simplificado 607,20. O código aplica 2.259,20 e 564,80 ao ano todo e chama a nova faixa de "tabela 2026". No cenário do desconto simplificado, retém a mais R$ 22,26 para bruto de 5.000 e R$ 24,38 para 10.000. Atinge recálculo e rescisão de maio a dezembro de 2025. A estrutura por ano não representa mudança no meio do ano.

**Rescisão, outros pontos.**

- IRRF do 13º com 0 dependentes (`rescisaoCalc.ts:398`), enquanto `calcular-13-salario` os considera: imposto a maior.
- `DesligamentoDetailSheet.tsx:336` grava o cálculo do navegador. `pagar_desligamento` paga `valor_liquido` sem recalcular.
- Seguro-desemprego rotulado 2026 usa 2.041,39 / 3.402,65 / teto 2.313,74. O vigente é 2.222,17 / 3.703,99 / 2.518,65. É informativo, mas aparece errado.
- `culpa_reciproca` e término natural aparecem como elegíveis ao seguro. **CONFIRMAR COM A CONTABILIDADE**.

**PLR.** As parcelas a deduzir de 15% (1.316,36) e 22,5% (2.303,89) não fecham com a própria tabela: a continuidade exige 1.317,23 e 2.304,76. Sem uso em tela hoje.

**13º com chave de idempotência.** `registro_id` é `uuid` e recebe um SHA-256 de 64 caracteres (`calcular-13-salario/index.ts:262`). Hoje a tela não envia a chave; quem enviar recebe 500.

**Base de cálculo das verbas (CONFIRMAR COM A CONTABILIDADE).**

- HE sobre o salário-base, sem periculosidade ou insalubridade (Súmula 264 do TST).
- DSR só sobre HE; adicional noturno habitual fica fora (Súmula 60).
- Falta injustificada não desconta o DSR da semana.
- Pensão percentual sobre o salário-base, não sobre a base fixada em sentença.
- Salário-família testado contra o salário-base, não contra a remuneração.

**Rubrica 1012 duplicada.** É "13º 2ª parcela" em `folhaCalc.ts:176` e "Periculosidade" em `calculoLoteService.ts:565` e `calcular-folha/index.ts:556`.

**Dinheiro em float.** `decimal.js` só aparece em `folhaCalc.ts`. `centavos()` promete meio centavo para cima, mas falhou em 131.242 de 2.000.000 valores terminados em meio centavo (6,6%): 8,575 vira 8,57; 10,075 vira 10,07. Há 52 arredondamentos soltos no front e 4 nas edges.

**Datas.** Em São Paulo, `new Date('2026-07-01')` é 30/06 (reproduzido). Afeta o recibo de férias (`feriasPDF.ts:51,196-197`), o aviso (`avisoFeriasPDF.ts:123`), o comunicado coletivo (`comunicadoFeriasColetivasPDF.ts:191`) e o Excel de desligamento (`desligamentoExcel.ts:42`). São 59 ocorrências em 31 arquivos.
Nas edges, "hoje" em UTC muda o dia após 21h: `enviar-esocial/index.ts:330` e `s2299.ts:78` ainda **inventam** a data de admissão ou desligamento quando ela falta.

**Máquinas de estado.**
`validate_status_transition` cobre `ferias`, `folhas_pagamento`, `desligamentos`, `faltas`, `solicitacoes_ajuste_ponto`, `vagas`, `pdis`, `pesquisas` e `ciclos_avaliacao`. Não encontrei mapa no banco para adiantamento, consignado, HE, admissão nem eSocial (que tem reserva por token).
`_is_admin_bypass()` deixa o administrador fazer qualquer transição, sem exigir motivo.

**Aprovações.**

| Fluxo           | Colaborador aprova o próprio?                                  | Evidência                                                          |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Ponto           | Não                                                            | `20261114000600…sql`, trigger `tr_bloquear_aprovacao_ponto_sem_rh` |
| Férias          | RH protegido; não vi trava de "gestor é o próprio colaborador" | `20261119140000…sql`; `feriasService.ts:241`                       |
| Avaliação       | Não                                                            | `pode_aprovar_colaborador`                                         |
| PIX             | Não; criador não aprova                                        | `pix-lote/index.ts:309-318`                                        |
| Hora extra      | **Possível**                                                   | policy `FOR ALL` por empresa                                       |
| Evento variável | **Possível criar**                                             | policy `FOR ALL` por empresa                                       |
| Adiantamento    | Só RH, sem segregação                                          | `20260924200000…sql:79`; `DescontosPage.tsx:122`                   |

`feriasService.aprovar` (`:234`) define `aprovada` direto, sem conferir o gestor, ao contrário de `aprovarRH`.
Nenhuma migration posterior às citadas restringe por nome as policies de HE; a de eventos tem `eventos_variaveis_tenant_all` em `20260809000000`. **CONFIRMAR NO BANCO**.

### Gaps para 10/10

Um motor só, no servidor; tabelas por vigência lidas do banco; proporcionalidade automática; exemplos oficiais como teste de aceite; aprovações segregadas no banco.

### Ações corretivas

**11.1 Preparar 2027 antes de 01/01** · Alto · Médio · Código + Migration
Curto prazo: publicar as portarias quando saírem em `_shared/inss.ts`, `irrf.ts`, `adicionaisRisco.ts`, `motor.ts`, `tabelas.ts` e `holeriteSchema`.
Estrutural:

```sql
CREATE TABLE public.parametros_legais (
  tipo text NOT NULL,              -- inss, irrf, salario_minimo, salario_familia, seguro_desemprego, plr
  vigencia daterange NOT NULL,
  dados jsonb NOT NULL,
  fonte_legal text NOT NULL,
  aprovado_por uuid,
  EXCLUDE USING gist (tipo WITH =, vigencia WITH &&)  -- requer btree_gist
);
```

Aceite: folha 2027-01 calcula com parâmetro novo sem deploy; ano sem parâmetro mostra erro claro na tela.

**11.2 Corrigir os avos** · Alto · Baixo · Código
Arquivos: `src/utils/rescisaoCalc.ts`, `calcular-rescisao/motor.ts`.

```ts
const diasRestantes = Math.round((fim.getTime() - dataReferencia.getTime()) / DIA_MS) + 1; // inclui o dia final
```

Verificar o caso em que o período fecha exatamente um mês, para não contar em dobro. No 13º, usar `avos13DoAno`.
Aceite: as quatro linhas da tabela passam, junto dos aniversários exatos e de 29/02. Levantar rescisões já pagas com exatamente 15 dias.

**11.3 Um motor de folha** · Alto · Médio · Código + Migration
Assistente passa a chamar `calcular-folha`; `folhaCalc` vira só simulação. Levar a regra de HE para a edge. Depois, retirar a escrita direta do navegador em `folha_itens`.
Fazer **depois** de 6.1 e 6.2. Aceite: nenhum `upsert` em `folha_itens` no front.

**11.4 Proporcionalidade e afastados** · Alto · Médio · Código
Ler `data_admissao`; admitido no mês recebe `salario/30 × dias`. Incluir `ferias` e `afastado` com regra própria (férias pagas à parte; primeiros 15 dias da empresa).
Aceite: admissão nos dias 1, 15, 20 e 31; férias de 10 dias; afastamento de 20 dias.

**11.5 Corrigir férias** · Alto · Baixo · Código
Converter `interval` com `intervalParaHoras` (movida para `_shared/pgInterval.ts`), usar a jornada real e tirar a dobra da base de INSS.
Aceite: 10h de HE 50% no período geram média maior que zero; INSS igual com e sem dobra.

**11.6 Definir e corrigir a regra de HE** · Alto · Baixo · Código
Decidir com o RH; sugestão: aprovado é limite do que o ponto apurou e só complementa quando não há batida. Usar uma chave única.

```ts
const abateFalta = Math.min(base.falta, aprovado);
const extra50 = Math.max(base.extra50, aprovado - abateFalta); // não soma o que o ponto já contou
```

Aceite: teste que passa pelo lote inteiro, não só pela função.

**11.7 IRRF por vigência e valores desatualizados** · Alto · Baixo · Código + Migration
Separar 2025 em jan-abr e mai-dez; atualizar seguro-desemprego e PLR; incluir dependentes no 13º da rescisão.
Aceite: exemplos conferidos na calculadora da Receita.

**11.8 Rescisão autoritativa no servidor** · Alto · Médio · Código
Edge recalcula e grava; `pagar_desligamento` recusa se o cálculo não tiver origem no servidor.
Aceite: alterar `valor_liquido` pelo navegador é recusado.

**11.9 Fechar HE e eventos variáveis** · Alto · Baixo · Migration

```sql
DROP POLICY IF EXISTS tenant_solicitacoes_hora_extra ON public.solicitacoes_hora_extra;
CREATE POLICY he_select ON public.solicitacoes_hora_extra FOR SELECT TO authenticated
  USING (public.sou_o_colaborador(colaborador_id) OR public.pode_gerir_pessoas(empresa_id));
CREATE POLICY he_insert ON public.solicitacoes_hora_extra FOR INSERT TO authenticated
  WITH CHECK (status = 'pendente' AND (public.sou_o_colaborador(colaborador_id) OR public.pode_gerir_pessoas(empresa_id)));
CREATE POLICY he_update ON public.solicitacoes_hora_extra FOR UPDATE TO authenticated
  USING (public.pode_gerir_pessoas(empresa_id) AND NOT public.sou_o_colaborador(colaborador_id))
  WITH CHECK (public.pode_gerir_pessoas(empresa_id));
```

Em `eventos_variaveis`, escrita só com `pode_gerir_rh`. Conferir antes os nomes de status e policies no banco.
Aceite: colaborador recebe 42501 ao aprovar a própria HE ou criar evento.

**11.10 Datas** · Médio · Baixo · Código
Trocar por `parseDateLocalISO`, já existente; proibir por ESLint `new Date(<campo data_*>)`; eSocial exige a data em vez de usar hoje.
Aceite: suíte com `TZ=America/Sao_Paulo`; PDF com a data exata.

**11.11 Arredondamento exato** · Médio · Médio · Código
Fazer contas em centavos BigInt ou `Decimal` até o fim. Aceite: 2.000.000 de valores sem falha.

### Delta vs auditoria de 13/11/2026 (nota 8,5)

O gap era "regras novas precisam de teste de contrato no front". Avançou: paridade fiscal, rescisão, férias e transição da folha. Continua insuficiente, porque paridade prova que os motores concordam, não que estão certos.

### NÃO VERIFICADO / NÃO AUDITÁVEL

Quantas folhas ou rescisões reais foram afetadas; convenções coletivas; qual motor o RH usa; banco de horas e eSocial foram vistos por amostragem; cobertura numérica de testes.

---

## 19. VALIDAÇÃO

**Nota sugerida:** 7,0/10 — Edges bem cobertas por Zod e limite de tamanho, bom tratamento de erro, upload com magic bytes no front e chave PIX validada por tipo. Faltam CNPJ no schema, validação no upload público, documentos no banco, limites de texto e schema em boa parte das telas.

### Checklist

| Item                      | Status | Evidência                                                                                        |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| Frontend                  | ⚠️     | Estimativa: 142 componentes de formulário; 43 com Zod no arquivo; 98 sem Zod nem react-hook-form |
| Backend                   | ⚠️     | Cerca de 57 de 79 edges com schema; 12 sem; 10 sem corpo                                         |
| Schema compartilhado      | ❌     | Cópia manual, já divergente; Zod 4 no front e 3.23.8 nas edges                                   |
| Mensagens claras          | ✅     | `createValidationErrorResponse` devolve campo e mensagem (422); nem todas as edges usam          |
| Upload MIME + magic bytes | ⚠️     | Front sim; upload público de admissão não                                                        |
| Formatos BR               | ⚠️     | CPF e PIS bons; CNPJ, CNH, título e contato fracos                                               |
| Limites de tamanho        | ⚠️     | 256 KB por corpo nas edges; `colaboradorSchema` quase sem `max`                                  |
| Sanitização de HTML       | ✅     | `sanitizeContractHtml` nos pontos de renderização                                                |
| Ranges numéricos          | ⚠️     | Bons nas edges; salário sem teto no cadastro                                                     |
| Relações e transições     | ⚠️     | Triggers em 9 tabelas                                                                            |
| Validators customizados   | ✅     | Piso salarial, idade mínima, férias e eSocial, com 259 testes em `schemas`                       |

### Edges que leem corpo sem schema

| Edge                                                                                                           | Validação hoje                                                                 | Prioridade                     |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------ |
| `processar-ponto`                                                                                              | manual, UUID e cursor                                                          | Média                          |
| `gerar-pgr`                                                                                                    | só `typeof empresa_id` (`:59-60`); responsável técnico e registro sem checagem | **Alta**: gera documento legal |
| `parse-afdt`                                                                                                   | valida linhas, não o corpo                                                     | **Alta**                       |
| `alertas-dp`                                                                                                   | só `typeof empresaId`                                                          | Baixa                          |
| `metabase-embed`                                                                                               | `req.json()` direto, sem limite de tamanho                                     | Média                          |
| `admissao-publica`                                                                                             | manual                                                                         | **Alta**: pública              |
| `disparo-webhooks`, `zapp-sync-identidades`, `colaboradores-api`, `training-image-generate`, `tabelas-dominio` | manual                                                                         | Baixa                          |
| `sincronizar-bitrix`                                                                                           | responde 410                                                                   | N/A                            |

### Evidências principais

**V1 — Upload público confia no nome do arquivo.** `admissao-publica/index.ts` checa tamanho, extensão e token, mas grava `file.type` informado pelo cliente, sem ler os bytes. É a única rota anônima de arquivo, e o RH abre o que chega.

**V2 — CNPJ sem dígito verificador no schema.** `empresaSchema` exige só 14 caracteres (`src/schemas/empresa.ts:5`), o que aceita até texto. O componente visual valida, mas o schema não. `cnpjSchema` valida formato. Existem três implementações: `masks.ts:142`, `encryptionService.ts:61`, `cnpj-input.tsx:45`. O CNPJ alfanumérico não é aceito em nenhuma. Há PR aberta sobre CNPJ, não examinada.

**V3 — CPF duplicado em código e fraco no banco.** `documentos.ts` é o validador oficial, mas `masks.ts:97-121` mantém outro, e `validatePIS` de `masks` aceita dígitos repetidos. O banco confere só 11 dígitos, com `NOT VALID` (`20260712214656…sql:4-8`). `importacao` na ação `validar` só verifica se CPF ou e-mail existe.

**V4 — CNH e título de eleitor** conferem só a quantidade de dígitos (`masks.ts:132-139`). Telefone e CEP são texto livre em `colaboradorSchema`.

**V5 — Schemas "sincronizados" divergem.** A edge aceita competência `2026-13` em `calcularFolhaSchema` (`\d{2}`); o front não. O comentário pede comparação manual por `diff`; não encontrei verificação automática.

**V6 — Validação parcial esconde campo ausente.** `validateInput` usa `.partial()` quando falta campo obrigatório: regras cruzadas não rodam e a ausência passa ao banco. `validateTablePayload` (341 usos) confere só nomes de coluna, não valores.

**V7 — Uploads internos fora da porteira única.** Seis arquivos chamam `.upload(` sem `validateUploadFile`. Parte envia PDF gerado pelo próprio sistema; conferir `SSTProgramasTab.tsx`, `ArquivosAdmissaoLista.tsx` e `PontoClockRegister.tsx`.

### Gaps para 10/10

Schema único gerado para os dois lados; validação de bytes no servidor; documentos validados no banco; formulários de dinheiro e saúde com Zod.

### Ações corretivas

**19.1 Validar bytes no upload público** · Alto · Baixo · Código

```ts
const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const tipoReal = hex.startsWith('25504446')
  ? 'application/pdf'
  : hex.startsWith('ffd8ff')
    ? 'image/jpeg'
    : hex.startsWith('89504e470d0a1a0a')
      ? 'image/png'
      : hex.startsWith('52494646') && hex.slice(16, 24) === '57454250'
        ? 'image/webp'
        : null;
if (!tipoReal) return createErrorResponse('Conteúdo de arquivo não permitido', 415, 'INVALID_FILE', undefined, req);
// upload com contentType: tipoReal
```

Aceite: HTML renomeado para `.pdf` é recusado.

**19.2 Um validador por documento** · Alto · Baixo · Código
Criar `validarCNPJ` em `src/lib/documentos.ts`, com o formato alfanumérico; usar em `empresaSchema`, `cnpjSchema` e no componente; remover cópias. Implementar CNH e título com dígito.
Aceite: uma única implementação por documento e testes com casos válidos, inválidos e repetidos.

**19.3 CPF, PIS e CNPJ no banco** · Alto · Médio · Migration
Função `IMMUTABLE` com dígito verificador, medir os inválidos, corrigir e então `VALIDATE CONSTRAINT`.
Aceite: insert direto com CPF inválido é recusado.

**19.4 Schema compartilhado** · Médio · Médio · Código + Config
Gerar `_shared/schemas` a partir de `src/schemas` no CI, na mesma versão do Zod. Paliativo imediato: teste de paridade com entradas iguais nos dois lados.
Aceite: mudar um lado só quebra o CI.

**19.5 Completar as edges** · Médio · Baixo · Código
`validateRequest` com `.strict()` em `gerar-pgr`, `parse-afdt`, `processar-ponto`, `alertas-dp` e `metabase-embed`.
Aceite: teste genérico envia corpo inválido a cada edge e espera 4xx.

**19.6 Formulários prioritários** · Médio · Alto · Código
Começar por `FaltasPage`, `PremiacoesPage`, `DespesasPage`, `ProvisoesPage`, `CNABDialog`, `FinanceiroBancarioPage`, `EPIsPage` e `SSTProgramasTab`. Separar `validateCreate` (completo) de `validateUpdate` (parcial).
Aceite: valores negativos, datas invertidas e textos acima do limite são recusados com mensagem no campo.

**19.7 Limites no cadastro** · Médio · Baixo · Código
Nome até 150, e-mail até 254, observações até 2.000, salário até 1.000.000, CEP por regex e telefone com 10 ou 11 dígitos.

### Delta vs auditoria de 13/11/2026 (nota 8,0)

O gap citado, validação manual em telas "não auditadas 1 a 1", **continua aberto** e agora tem estimativa: 98 de 142. A evidência de Zod em `sincronizar-bitrix` não vale mais: a edge foi aposentada e responde 410. A checagem de magic bytes no front está implantada.

### NÃO VERIFICADO / NÃO AUDITÁVEL

Limites de MIME e tamanho dos buckets em produção; conteúdo da PR de CNPJ; CHECKs vigentes. A contagem de formulários é heurística: não segue schemas importados por hooks ou serviços.

---

## Números medidos

| Medida                                                  | Valor                             | Como                                                     |
| ------------------------------------------------------- | --------------------------------- | -------------------------------------------------------- |
| Escritas no front (`insert`/`update`/`upsert`/`delete`) | 201 / 164 / 23 / 98               | `rg -c '\.insert\('` etc. em `src`, sem testes e mocks   |
| RPCs no front                                           | 149 em 79 arquivos                | `rg -c '\.rpc\('`                                        |
| Tabelas com delete físico no front                      | 87                                | script Python: `.delete()` + `from()` anterior           |
| `decimal.js`                                            | 1 arquivo                         | `rg -l "from 'decimal.js'"`                              |
| Arredondamento solto no front                           | 37 `Math.round` + 15 `Math.trunc` | `rg -c 'Math\.round\([^;]*\* ?100\) ?/ ?100'`            |
| Arredondamento solto nas edges                          | 3 + 1                             | mesmo comando                                            |
| Meio centavo arredondado errado                         | 131.242 de 2.000.000              | `node`, valores 0,005 a 20.000 com passo 0,01            |
| Datas puras lidas como UTC no front                     | 59 em 31 arquivos                 | `rg` por `new Date(<campo de data>)`                     |
| `toISOString()` cortado em data, edges                  | 16 em 12 arquivos                 | `rg`; parte é uso correto com `Date.UTC`                 |
| `useForm` / `zodResolver` / `z.object` no front         | 6 / 4 / 60                        | `rg -c`                                                  |
| `validateInput` / `validateTablePayload`                | 63 / 341                          | `rg -c`                                                  |
| Pontos de upload no front                               | 15 em 14 arquivos                 | `rg '\.upload\('`                                        |
| Edges analisadas                                        | 79                                | pastas de `supabase/functions` sem `_shared`             |
| Casos de teste: `calculators` / schemas / edges         | 256 / 259 / 866                   | `rg -c` por `it(`, `test(`, `Deno.test(`; não executados |
| Migrations com RPCs `qa198_*`                           | 1                                 | `rg -l qa198_folha supabase/migrations`                  |

## Achados transversais

1. **Segurança/Autorização:** confirmar em `pg_policies` as policies de `solicitacoes_hora_extra` e `eventos_variaveis` (N12). As duas alimentam pagamento.
2. **Autenticação:** a exigência de AAL2 no cálculo é contornada pelo motor do navegador (N11).
3. **Testes:** há testes que verificam texto do código-fonte (`calcular-folha/reconciliacao.test.ts`) e não comportamento; foi assim que N1 passou.
4. **Auditoria:** o assistente grava conformidade "100%" sem conferir erros.
5. **Documentação:** `docs/qa/05-PROGRESSO.md` marca a etapa 198 como concluída sem registrar chamada real pela edge.
6. **Performance:** o lote do navegador ainda consulta benefícios por colaborador dentro do laço.
7. Nenhum arquivo lido tentou dar instruções a este auditor. Nenhum segredo ou dado pessoal foi copiado para este relatório.

## Fontes externas dos valores legais

- IRRF desde 01/05/2025: [Guia Trabalhista](https://www.guiatrabalhista.com.br/guia/tabela_irf.html)
- Seguro-desemprego 2026: [Agência Gov / MTE](https://agenciagov.ebc.com.br/noticias/202601/mte-reajusta-valores-do-beneficio-seguro-desemprego)
- Lei 8.212/91, art. 28, §9º, "d", regra dos 15 dias e súmulas do TST: citadas de conhecimento próprio, sem abrir o texto oficial nesta sessão. INSS 2026 e salário-família também não foram conferidos em fonte externa.
