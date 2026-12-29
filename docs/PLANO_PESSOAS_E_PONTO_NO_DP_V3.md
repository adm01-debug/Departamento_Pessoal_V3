# Plano — Colaboradores e ponto no Departamento Pessoal V3

> Criado em 26/12/2026, decidido pelo dono no mesmo dia. Este arquivo é plano, não regra: `AGENTS.md` vence.
> Marque `[x]` no mesmo PR que conclui a etapa. Tarefas e responsáveis: fila privada `Promo_Ecossistema`, itens 146 e 183 a 189.
> Repositório público: nunca registrar aqui nome, CPF, PIS, telefone ou qualquer dado de pessoa.

## Resultado

O DP V3 é o único dono de pessoas e ponto. Os outros sistemas leem dele. O banco antigo do People Hub fica copiado,
pausado e nunca é excluído. Nenhum sistema está em uso ainda, então tudo é ensaiado antes em banco de teste.

## Decisões do dono

- Carga **única**, já completa, juntando o cadastro do Bitrix e o do banco antigo. Não carregar um antes do outro.
- Desligados do banco antigo entram como histórico.
- Uma pessoa do RH confere as diferenças.
- Há relógio Henry com AtecSoft nas duas sedes, RV e SP.

## Pontos de partida

- Banco antigo, segundo a documentação de março/2026: 53 colaboradores, 26 departamentos, 32 cargos, 6 jornadas,
  397 dias de ponto, 537 batidas, 26 faltas e afastamentos, 18 feriados. Contagem atual: NÃO VERIFICADO.
- Bitrix: 95 cadastros. DP V3: 16 cadastros de exemplo e nenhum lote de relógio (consulta de 26/12/2026).
- O AtecSoft continua sendo o registro oficial do ponto.

## Regra de identidade

1. Código do usuário no Bitrix. 2. CPF. 3. Sede + código do AtecSoft, porque o mesmo código pode ser de pessoas
   diferentes em RV e SP. O nome nunca decide sozinho: sem duas provas, o caso vai para conferência do RH.

## Etapas

### A. Em paralelo

- [ ] **1. Copiar o banco antigo** (183). Reativar, copiar, contar, restaurar em banco de teste, pausar de novo.
      Pronto quando: a cópia restaurada tem a mesma contagem.
- [ ] **2. Mapa campo a campo** (184). Pronto quando: todo campo tem destino ou motivo registrado.
- [ ] **3. Regras de acesso por papel aplicadas** (146). Pronto quando: provado por papel, antes de qualquer dado real.
- [ ] **4. Telas de conferência do RH** (187). Diferenças entre origens e cadastro incompleto. Pronto quando: uma
      diferença é resolvida e fica registrado quem resolveu e quando.
- [ ] **5. Cópia do banco do AtecSoft de cada sede** (188). Pronto quando: os dois arquivos abrem para leitura.

### B. Ensaio

- [ ] **6. Juntar as origens em banco de teste** (185). Pronto quando: as contagens fecham, rodar de novo não duplica
      e a lista de diferenças foi aprovada pelo RH.

### C. Carga única

- [ ] **7. Entrar no DP** (186), com o sim do dono e os números na mão. Os 16 de exemplo são arquivados.
- [ ] **8. Ponto antigo como histórico** (186). Marcado com a origem, sem avisos e sem recalcular o oficial.
- [ ] **9. Fator X, Zapp e demais leem do DP** (189). Pronto quando: nenhuma chamada ao banco antigo no código.

### D. Ponto oficial

- [ ] **10. Leitor do AtecSoft em RV e depois em SP** (188). Detalhe em `PLANO_INTEGRACAO_PONTO_HENRY_ATECSOFT.md`.
- [ ] **11. Conferir com dois meses já fechados.** Pronto quando: espelho do DP igual ao do AtecSoft, em cada sede.
- [ ] **12. Desligar o robô antigo do ponto.** O banco antigo continua pausado.

## Cenários simulados

Modelos simples, com dados inventados e durações estimadas; servem para escolher a ordem, não como promessa de prazo.

| Pergunta                          | Resultado                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| Uma carga ou duas?                | Uma: 111 avisos aos outros sistemas em vez de 159, e incompletos caem de 59 para cerca de 28 |
| Etapas em fila ou em paralelo?    | Pessoas prontas em cerca de 17 dias em fila e 11 em paralelo                                 |
| Onde o prazo trava?               | Cerca de dois terços é espera por acesso e conferência, não programação                      |
| Esperar um mês novo de ponto?     | Cerca de 48 dias; conferindo com meses fechados, cerca de 21                                 |
| Cruzar pelo nome?                 | 95% das simulações trocaram ao menos uma pessoa; com duas provas, nenhuma                    |
| Sortear 10 pessoas para conferir? | Só acha um erro em 3 cadastros em 29% das vezes; por isso a comparação cobre todos           |

## Se algo der errado

- CPF repetido ou divergente: não grava; vai para a lista do RH.
- Pessoa que trabalhou nas duas sedes: um cadastro, um código por sede.
- Batida que já existe no AtecSoft: vale a do AtecSoft; a antiga fica só como histórico.
- Carga interrompida: rodar de novo não duplica.
- Dado sensível: só o RH acessa; nunca em GitHub, mural ou IA externa.
