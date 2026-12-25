# Anexos da auditoria técnica de 25/12/2026

Detalhe das 20 dimensões: evidência, código de correção, critério de aceite, contagens e comandos. O relatório é
[`AUDITORIA_TECNICA_2026-11-28.md`](../AUDITORIA_TECNICA_2026-11-28.md) (atualizado no mesmo endereço). As notas que valem são as dele.

| Anexo                                                            | Dimensões         | Ações                 |
| ---------------------------------------------------------------- | ----------------- | --------------------- |
| [A](./A-arquitetura-manutencao-performance-qualidade-tipagem.md) | 1, 12, 14, 15, 18 | A1 a A6, M, P, Q, T   |
| [B](./B-autenticacao-autorizacao-seguranca.md)                   | 2, 3, 16          | AU, AZ, SE            |
| [C](./C-integridade-negocio-validacao.md)                        | 6, 11, 19         | 6.x, 11.x, 19.x       |
| [D](./D-cicd-documentacao-operacao-testes-processos.md)          | 5, 7, 13, 17, 20  | A5, A7, A13, A17, A20 |
| [E](./E-banco-infra-logging-observabilidade.md)                  | 4, 8, 9, 10       | A4, A8, A9, A10       |

## Respostas do banco aos pontos "CONFIRMAR NO BANCO"

Consultas de leitura em `frjbfeamybqsejlvmqbl`, em 25/12/2026.

| Ponto                                                        | Resposta                                                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| RLS em todas as tabelas                                      | Sim, 418 de 418; 719 policies                                                                       |
| Tabelas com RLS e sem policy                                 | 26, todas internas ou de homologação (acesso negado a todos)                                        |
| Escrita só por empresa, sem papel nem titular (AZ-5)         | 126 tabelas (a leitura estática estimava 138 a 140)                                                 |
| Hora extra, eventos variáveis e ajustes de ponto (AZ-2, N12) | Confirmado: policy `ALL` só por empresa                                                             |
| Pensões legíveis por qualquer vinculado (AZ-7)               | Confirmado; a tabela tem 0 linhas                                                                   |
| Colunas secretas legíveis por `authenticated` (AZ-6)         | Confirmado; `certificados_digitais`, `webhooks_config` e `user_mfa` com 0 linhas, `webhooks` com 1  |
| Privilégios de `anon` em tabelas                             | Nenhum: 0 de 418 com SELECT, INSERT, UPDATE ou DELETE                                               |
| Usuários sem papel de gestão vinculados a empresa (AZ-1)     | 3. A exposição de `relatorio` e `cache` vale hoje                                                   |
| Administradores com MFA                                      | 1 de 8                                                                                              |
| RPCs `qa198_*` (N1)                                          | Migration aplicada; EXECUTE só para `service_role`                                                  |
| Colunas `categoria` e `metadata` em `logs_sistema` (A4.1)    | Não existem; os dois jobs falharam 7 de 7 vezes                                                     |
| Triggers de auditoria ausentes (6.5)                         | Confirmado em 9 tabelas, entre elas `user_roles`, `folha_itens`, `eventos_variaveis` e `pensoes`    |
| `empresa_id` anulável (A4.7)                                 | 111 de 212 tabelas                                                                                  |
| FKs sem ação de exclusão (A4.7)                              | 170 de 582                                                                                          |
| Faixas de 2027 (N2)                                          | Não existem: `faixas_inss` e `faixas_irrf` têm só 2025 e 2026                                       |
| Limites dos buckets (V, SE-4)                                | 20 buckets privados; 2 sem tamanho nem tipo, 1 sem tipo                                             |
| Ruleset vivo                                                 | 12 checks, sem bypass, 0 aprovações                                                                 |
| Achado novo, fora dos anexos                                 | `fprog_select` lê `auth.users` sem permissão: a programação de férias não abre (58 erros até 25/12) |
