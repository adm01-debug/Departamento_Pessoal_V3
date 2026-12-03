# 00 — Resumo para o dono

**Auditoria de QA do Departamento Pessoal V3** · 23/11/2026 · commit `127ccc8` da `main`
Nada foi alterado no sistema: esta auditoria só leu. O que fazer está em `04-PLANO.md`, em 318 etapas.

---

## Estado geral, sem rodeio

O sistema está mais perto de 80% do que de pronto, e a parte que falta não é acabamento: **o fluxo central
não completa**. Folha de pagamento não fecha, rescisão não é paga e guia fiscal sai com imposto calculado
por tabela do ano passado. Ao mesmo tempo, a base construída é boa — 7.943 testes passam, o código não tem
erro de tipagem, há 629 regras de acesso no banco e módulos de segurança bem escritos (o gateway de banco, o
coletor de ponto e o controle de idempotência estão entre os melhores que se vê). O problema não é falta de
engenharia: é que **os pedaços certos não estão ligados uns aos outros**, e os alarmes que deveriam avisar
isso estão desligados.

Três números resumem o retrato:

- **339 problemas** confirmados por evidência, dos quais **91 são graves** (9 críticos, 82 altos).
- **124** foram apurados rodando comando, teste ou consulta de verdade; os outros **215** foram apurados
  seguindo o código passo a passo. A diferença está marcada em cada item — nada aqui é chamado de "testado"
  sem ter sido.
- **5 problemas foram levantados e depois derrubados** por um segundo agente que tentou provar que não
  existiam. Eles estão listados no relatório para ninguém reabrir.

---

## Os 10 maiores riscos

Em ordem de urgência. Cada um tem etapa própria no plano.

| #   | O que está acontecendo                                                                                                                                                                                                                                                                                                                                              | O que isso custa                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | **Holerite nunca é gravado com valor, e por isso nenhuma folha fecha.** O sistema calcula a folha, mas o holerite de cada pessoa nasce com proventos e descontos zerados; o fechamento então recusa a competência por "folha vazia".                                                                                                                                | O mês não fecha. Sem fechar, não sai holerite, não sai pagamento e não sai obrigação. É o problema nº 1 do sistema. |
| 2   | **Nenhuma rescisão consegue ser paga.** A função que registra o pagamento grava um valor de etapa que o próprio banco recusa.                                                                                                                                                                                                                                       | Desligamento fica preso; verba rescisória não é baixada. Conserto de uma palavra.                                   |
| 3   | **A homologação da rescisão pula etapas.** Quem chama a função escolhendo a etapa marca a conferência como concluída sem que RH, financeiro e jurídico tenham conferido — e é essa marca que libera o pagamento.                                                                                                                                                    | Paga-se rescisão sem conferência. Risco financeiro e trabalhista.                                                   |
| 4   | **Dado de uma empresa aparece para outra.** Oito tabelas (transmissões do eSocial, logs do FGTS, certificados de treinamento, incidentes de segurança do trabalho, entre outras) só verificam o cargo da pessoa, não a empresa dela. E o log do sistema aceita como "administrador" quem se declara administrador no próprio cadastro.                              | Vazamento entre empresas clientes. O pior risco de imagem e de LGPD do sistema.                                     |
| 5   | **33 ações de exclusão em 30 telas apagam sem perguntar nada.** Uma delas apaga o documento de RH do arquivo e do banco num clique, sem volta.                                                                                                                                                                                                                      | Perda definitiva de documento com valor legal, por clique errado.                                                   |
| 6   | **A guia de imposto (DARF) é calculada errado duas vezes:** com a tabela de imposto de renda de 2025 e sobre o salário cadastrado, em vez do que a folha de fato pagou.                                                                                                                                                                                             | Guia recolhida em valor errado. Exposição a multa e a diferença a pagar.                                            |
| 7   | **Banco de horas não funciona como manda a lei.** Credita hora extra como hora comum (perde o adicional de 50% e 100%), nunca vence e nunca é pago.                                                                                                                                                                                                                 | Passivo trabalhista silencioso, crescendo todo mês.                                                                 |
| 8   | **Folha paga pode ser reaberta e recalculada por cima.** A reabertura não olha se os itens já foram pagos pelo banco, e o recálculo sobrescreve o que já saiu.                                                                                                                                                                                                      | Divergência entre o que foi pago e o que o sistema diz que foi pago.                                                |
| 9   | **Sair e entrar com outro usuário na mesma aba mantém o dado do anterior na tela.** O sistema tem duas "memórias" e a saída limpa a que ninguém usa.                                                                                                                                                                                                                | Uma pessoa vê dado de outra. Em RH, isso é dado pessoal e salário.                                                  |
| 10  | **Três furos de confiança no registro de ponto e nos documentos:** qualquer colaborador consegue registrar ponto em nome de um colega; o CPF está em texto puro no banco (a criptografia foi escrita e nunca aplicada); e a validação de identidade por foto é decidida por um robô de conversa, com a foto saindo para um fornecedor externo sem base documentada. | Ponto contestável na Justiça, dado pessoal exposto e conformidade de LGPD frágil.                                   |

Além desses: **eSocial, FGTS Digital e as guias não transmitem nada** — geram um número de protocolo criado
localmente, o que parece sucesso na tela. E **PIX e remessa bancária saem pelo navegador**, por um caminho
sem exigência de segundo fator e sem dupla aprovação, enquanto a versão protegida dessas funções existe no
sistema e nunca é chamada.

---

## Quantidade por gravidade

| Gravidade   | Quantos | O que significa                                                            |
| ----------- | ------- | -------------------------------------------------------------------------- |
| **Crítica** | 9       | Perda ou vazamento de dado, falha de segurança, ou fluxo principal parado. |
| **Alta**    | 82      | Função importante falha ou entrega resultado errado.                       |
| **Média**   | 182     | Funciona com defeito, ou é frágil e vai falhar quando o uso crescer.       |
| **Baixa**   | 66      | Acabamento e higiene.                                                      |
| **Total**   | **339** |                                                                            |

Os 91 problemas Críticos e Altos passaram por uma segunda rodada em que outro agente tentou derrubá-los: **65
foram confirmados, 61 confirmados com o impacto ou a contagem corrigidos e 5 caídos**. Essa rodada evitou
trabalho inútil — por exemplo, três contagens estavam infladas (uma dizia 129 problemas de banco onde havia
24), e um alarme de "arquivo de assinatura exposto na internet" caiu porque o arquivo nunca é gravado ali.

---

## O que não foi verificado

Isto é tão importante quanto a lista acima: define o que ainda pode aparecer.

1. **O banco de produção não foi consultado nenhuma vez.** Nenhuma das conexões disponíveis nesta sessão
   aponta para o banco do sistema. Tudo que se afirma sobre banco vale para o que está escrito nos arquivos
   de migração e para uma medição automática de 21/11/2026 — **não para o estado de agora**. E a auditoria
   provou que os dois divergem: 184 índices que existem no banco não existem em nenhum arquivo do projeto.
   **Toda correção de banco no plano começa por conferir o estado real.**
2. **Nenhuma tela foi aberta num navegador** e os testes de ponta a ponta não rodaram (falta uma senha de
   teste). Os problemas de interface foram apurados lendo o código, não clicando.
3. **Nenhuma função de servidor foi chamada de verdade**, para não escrever em produção.
4. **Os testes das funções de servidor não rodaram** (falta o programa `deno` no ambiente da auditoria), nem
   os de container (falta Docker).
5. **Não se sabe quais rotinas automáticas estão de fato rodando em produção** nem quais migrações foram
   realmente aplicadas: a conta usada pela automação não tem permissão de ver isso.
6. **Não foram auditados:** 13º salário, provisões, benefícios além do cadastro, recrutamento, avaliação de
   desempenho, importação em massa e o canal de ética — ficaram fora das 14 jornadas escolhidas.

---

## O que foi feito, em números

- **Fase 1 — mapa:** 14 camadas do sistema inventariadas (116 rotas, 110 telas, 1.010 componentes, 207
  hooks, 198 serviços, 69 funções de servidor, 391 tabelas, 629 regras de acesso, 21 automações de CI).
  Mapa e registro de cobertura em `01-INVENTARIO.md`.
- **Fase 2 — varredura:** 12 frentes em paralelo, uma por camada, com evidência obrigatória em cada item.
- **Verificação adversarial:** 6 agentes tentando derrubar os 91 problemas graves.
- **Fase 3 — simulação:** **263 cenários** em 14 jornadas, cruzando quem usa, em que estado está o dado, o
  que é digitado e em que condição (duplo clique, duas abas, rede caindo, sessão expirada, passos fora de
  ordem). **166 deram resultado diferente do esperado** e **14 revelaram problemas que nenhuma varredura por
  camada tinha encontrado** — incluindo os riscos 1, 3 e 9 desta página. Matriz em `02-CENARIOS.md`.
- **Executado de verdade:** verificação de tipos (0 erro), análise estática (1 aviso, dentro do limite),
  7.943 testes (passam, 10 ignorados) e 12 auditores internos do projeto (todos passam — mas vários passam
  **sem olhar o banco** quando falta credencial, o que dá uma falsa sensação de cobertura).

---

## O plano

**318 etapas**, em 8 ondas, cada uma do tamanho de uma PR pequena, com verificação concreta e ordem de
execução definida. **155 precisam da sua aprovação antes de ir para produção** — são as que mexem em banco,
automação de CI, segredo, infraestrutura ou apagam dado.

| Onda | O que resolve                                 | Etapas |
| ---- | --------------------------------------------- | ------ |
| 1    | Segurança e risco de perder dado              | 68     |
| 2    | Fluxos principais quebrados                   | 49     |
| 3    | Integridade de dados e regras trabalhistas    | 57     |
| 4    | Funcionalidades pela metade                   | 30     |
| 5    | Robustez: erro visível, concorrência, reenvio | 44     |
| 6    | Desempenho e volume                           | 20     |
| 7    | Experiência de uso e consistência             | 16     |
| 8    | Higiene: código morto, CI e alertas           | 34     |

**As três primeiras, nesta ordem:** `301` (descobrir no banco por que o holerite não é gravado — só
leitura), `302` (fazer o holerite ser gravado) e `303` (parar de travar a competência quando alguém é
desligado no meio do mês). São elas que destravam o fechamento da folha.

> **ATUALIZAÇÃO 01/12/2026 — as três já foram feitas.** A `301` leu o banco e virou a mesa: o gatilho que
> grava o holerite **existe, está habilitado e está correto**. A tabela está vazia porque nenhuma
> competência foi recalculada desde que o gatilho entrou, em 12/10/2026 — os itens de folha vivos são todos
> de 27/07/2026, e gatilho não enxerga linha anterior a ele. Por isso a `302` foi encerrada sem mudança
> nenhuma: não havia o que aplicar. A `303` foi corrigida e publicada (`615d5d1`).
>
> **O que destrava o fechamento da folha agora é um recálculo**: a competência `2026-07` é a única que não
> está `paga`, e recalculá-la faz o gatilho preencher o holerite. É escrita em produção, portanto decisão
> sua. Detalhe e evidência em `docs/qa/05-PROGRESSO.md` (etapa 301) e na nota da etapa 302 em
> `docs/qa/04-PLANO.md`.

**A mais barata de todas:** a etapa `063` troca uma palavra numa função do banco e volta a permitir o
pagamento de rescisão.
