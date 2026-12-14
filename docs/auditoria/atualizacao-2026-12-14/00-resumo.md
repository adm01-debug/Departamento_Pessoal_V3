# O que falta no sistema (14/12)

65 itens abertos, achados numa varredura por 12 agentes (um por área), cada item com evidência em código ou banco ao vivo. 27 dependem de decisão, credencial ou aprovação do dono. Lista completa: `docs/auditoria/atualizacao-2026-12-14/itens-por-area.csv`.

Esta varredura não repete o `LEVANTAMENTO_EXAUSTIVO_2026-11-29` (25 arquivos, já na main) nem os 18 PRs hoje abertos por outros agentes (`gh api .../pulls`, 2026-12-13/14) — é um corte novo, por leitura de código e banco ao vivo nesta sessão, em 12 áreas funcionais do sistema.

## Por tipo

| Situação                                  | Itens |
| ----------------------------------------- | ----- |
| Implementado com falha                    | 23    |
| Existe, mas falta ligar de ponta a ponta  | 14    |
| Parado ou bloqueado                       | 9     |
| Iniciado e abandonado                     | 8     |
| Planejado e nunca iniciado                | 5     |
| Regra de negócio indefinida (decisão sua) | 4     |
| Regressão: voltou a quebrar               | 2     |

## Por impacto no negócio

| Impacto | Itens |
| ------- | ----- |
| Alto    | 30    |
| Médio   | 25    |
| Baixo   | 10    |

## Por área (maiores)

| Área                                       | Itens |
| ------------------------------------------ | ----- |
| SST (exames, CAT, EPIs, obrigações legais) | 7     |
| eSocial e integrações governamentais       | 7     |
| Documentos/contratos                       | 5     |
| Banco de dados (migrations/RLS)            | 5     |
| Ponto                                      | 4     |
| Férias/Afastamentos/Faltas/Feriados        | 4     |
| Desligamento/Rescisão                      | 4     |
| Segurança/RBAC/LGPD/auditoria              | 4     |
| Infra/CI/deploy                            | 4     |
| Dashboard/Relatórios                       | 4     |

## O que mais pesa no negócio

1. **Produção está vermelha agora.** O healthcheck de produção falhou na última execução (14/12, 00:51 UTC) e o teste de permissões (RLS) contra o banco real vem falhando em praticamente todo merge na `main` desde 13/12 — confirmado ao vivo via `gh api .../actions/workflows/healthcheck.yml/runs` e `.../ci.yml/runs?branch=main`. Mexer nisso é CI/infra, então é item da regra 8 — fica para você decidir se eu abro branch de correção.
2. **Ponto batido fora do raio da empresa passa como válido.** Quem adultera o app (ou chama a API do banco direto) manda a coordenada que quiser; o servidor só grava o que o celular mandou, não confere a distância. Risco de fraude de ponto sem detecção. `src/services/pontoService.ts:84-121`.
3. **3 migrations de segurança (RLS) foram aplicadas direto em produção fora do pipeline aprovado** (`canonical-migrations.yml`), sem rastro no ledger oficial — mesmo já estando no ar, não há como provar pelo processo padrão que elas rodaram como deveriam. Regra 8: decisão sua.
4. **Colaborador comum não vê suas próprias férias** no Portal (RLS só libera para RH/gestor) e **qualquer funcionário edita ou apaga falta de qualquer colega** (RLS da tabela `faltas` não distingue papel). Dois buracos de permissão em produção, achados por leitura direta das policies no banco ao vivo.
5. **Nenhum evento eSocial é de fato transmitido ao governo** — o sistema monta e assina o XML, mas o envio real está desligado por design, e a "assinatura digital" é um valor simulado, não certificado ICP-Brasil. Para a maioria dos tipos de evento (remuneração, pagamentos, afastamento, ASO, agentes nocivos), o gerador nem monta XML válido — cai num JSON cru dentro de CDATA. Isso é regra de negócio/compliance, decisão sua sobre priorizar.
6. **Pedido de exclusão LGPD pode ser marcado "concluído" sem apagar nada** — risco de compliance direto.
7. **SST sem CIPA/SESMT/DDS/APR/Permissão de Trabalho** — nenhum desses módulos, exigidos por lei, existe no sistema; e é possível admitir colaborador sem ASO aprovado, porque o sistema não verifica.
8. **Pagamento de salário (CNAB/PIX) continua saindo pelo navegador**, sem passar pelas edges com teto de valor, dupla aprovação e hash de auditoria que já existem prontas — estão atrás de uma flag desligada por padrão.

Itens 2, 4, 6 e 8 não dependem de decisão: são bugs/RLS corrigíveis direto por um agente, em branch própria, um de cada vez. Os demais pedem seu sinal (prioridade, infra, ou são compliance/negócio).
