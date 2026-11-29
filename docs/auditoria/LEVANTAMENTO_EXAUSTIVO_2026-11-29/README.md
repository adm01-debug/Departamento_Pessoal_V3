# Planejado × implementado — Departamento Pessoal V3 (29/11/2026)

Levantamento de **tudo o que os documentos do repositório planejaram, prometeram ou declararam entregue**, conferido item a item no código e no banco de produção. Este diretório lista o que **não foi implementado** e o que foi **implementado só em parte**, com a evidência de cada veredito e o documento de origem.

## Resultado

|                                 | Itens    | %    |
| ------------------------------- | -------- | ---- |
| Planejados (após deduplicação)  | 13170    | 100% |
| **Não implementados**           | **3626** | 28%  |
| **Implementados parcialmente**  | **3824** | 29%  |
| Não verificáveis neste ambiente | 426      | 3%   |
| Implementados (confirmados)     | 5294     | 40%  |

## Por área

Ordenadas por impacto de negócio: folha, fiscal e rescisão primeiro.

| Área                                                                                  | Planejados | Não implementados | Parciais | Não verificáveis | Implementados |
| ------------------------------------------------------------------------------------- | ---------- | ----------------- | -------- | ---------------- | ------------- |
| [Folha de pagamento](./01-folha-pagamento.md)                                         | 643        | **136**           | **275**  | 3                | 229           |
| [eSocial, fiscal e guias](./02-esocial-fiscal-guias.md)                               | 454        | **139**           | **203**  | 3                | 109           |
| [Rescisão e desligamento](./03-rescisao-desligamento.md)                              | 287        | **44**            | **86**   | 4                | 153           |
| [Segurança, RBAC, LGPD e auditoria](./04-seguranca-rbac-lgpd-auditoria.md)            | 1110       | **202**           | **325**  | 58               | 525           |
| [Banco, migrations e RLS](./05-banco-migrations-rls.md)                               | 1383       | **183**           | **399**  | 46               | 755           |
| [Ponto e jornada](./06-ponto-jornada.md)                                              | 435        | **106**           | **156**  | 8                | 165           |
| [Férias e afastamentos](./07-ferias-afastamentos.md)                                  | 282        | **58**            | **72**   | 8                | 144           |
| [Benefícios, descontos e consignado](./08-beneficios-descontos-consignado.md)         | 228        | **64**            | **61**   | 0                | 103           |
| [Admissão e onboarding](./09-admissao-onboarding.md)                                  | 318        | **40**            | **75**   | 13               | 190           |
| [Colaboradores, cadastros e organização](./10-colaboradores-cadastros-organizacao.md) | 695        | **148**           | **158**  | 14               | 375           |
| [Documentos, contratos e assinatura](./11-documentos-contratos-assinatura.md)         | 298        | **68**            | **71**   | 10               | 149           |
| [SST e saúde ocupacional](./12-sst-saude-ocupacional.md)                              | 185        | **46**            | **42**   | 0                | 97            |
| [Edge functions e backend](./13-edge-functions-backend.md)                            | 418        | **59**            | **166**  | 25               | 168           |
| [Integrações externas](./14-integracoes-externas.md)                                  | 403        | **134**           | **154**  | 27               | 88            |
| [Avaliação, Nine Box e feedback](./15-avaliacao-ninebox-feedback.md)                  | 336        | **44**            | **70**   | 18               | 204           |
| [Recrutamento e seleção](./16-recrutamento-selecao.md)                                | 122        | **13**            | **14**   | 1                | 94            |
| [Treinamentos](./17-treinamentos.md)                                                  | 363        | **33**            | **70**   | 22               | 238           |
| [Relatórios, dashboards e IA](./18-relatorios-dashboards-ia.md)                       | 445        | **165**           | **147**  | 11               | 122           |
| [Infra, CI, deploy e observabilidade](./19-infra-ci-deploy-observabilidade.md)        | 1199       | **218**           | **397**  | 70               | 514           |
| [Testes e qualidade](./20-testes-qualidade.md)                                        | 1766       | **910**           | **384**  | 53               | 419           |
| [UI, UX, design system e PWA](./21-ui-ux-design-system-pwa.md)                        | 1140       | **567**           | **299**  | 12               | 262           |
| [Outros](./22-outros.md)                                                              | 660        | **249**           | **200**  | 20               | 191           |
| **Total**                                                                             | **13170**  | **3626**          | **3824** | **426**          | **5294**      |

A planilha [`pendencias.csv`](./pendencias.csv) traz os 7876 itens não implementados, parciais e não verificáveis numa linha cada, para filtrar e ordenar.

## Como foi feito

1. **Extração.** 50 lotes de fontes lidos por inteiro: os mais de 300 documentos de `docs/` (inclusive `_archive/`, `auditoria/`, `ninebox-*`, `guides/`, `adr/`), os planos e relatórios da raiz, `analise-prs/`, runbooks de `infra/` e READMEs de `scripts/` e `supabase/`, o contexto gerado da branch `contexto` (regras, lacunas, inventário), `inventario/estado/*.json`, as issues e PRs abertas no GitHub, os TODO/stub/mock do código e as diferenças entre migrations e o banco real. Saíram 18839 itens brutos.
2. **Deduplicação.** A mesma entrega aparece em vários planos (V2 a V19, planos de 50 e 100 etapas, levantamentos). Três rodadas de fusão por área reduziram para 13170 itens canônicos, cada um com todas as fontes que o citam.
3. **Verificação.** Cada item foi conferido no código (rotas, telas, componentes importados e usados, hooks, services, edge functions e quem as invoca, workflows, testes) e no snapshot do banco canônico `frjbfeamybqsejlvmqbl` (tabelas, colunas, RLS, policies, funções). Migration sem correspondência no banco real não conta como aplicada.
4. **Contraprova.** Todo veredito "falta" passou por um refutador encarregado de achar a implementação. Todo veredito "implementado" passou por um crítico encarregado de achar mock, stub, tela sem rota ou fluxo pela metade.
5. **Reconferência pela janela de execução.** A verificação começou sobre `cc9b25ae65` (19/11/2026) e, por reinícios causados por limite de uso, avançou até a `main` chegar a `068b8bc` (27/11/2026) — 137 commits e 768 arquivos adiante (lista em `commits-desde-19-11.txt`). Antes de publicar, uma rodada dedicada reconferiu individualmente, já sobre `068b8bc`: os 60 itens que tinham ficado sem veredito (lotes perdidos por limite de uso) e os itens cuja evidência citava um arquivo de código efetivamente alterado nesses 137 commits — excluindo churn de infraestrutura (workflows de CI, lockfile, arquivo de tipos gerado) que muda em quase todo PR e não indica mudança de funcionalidade. Essa rodada ajustou o status de 155 itens e preencheu os 60 sem veredito. Em seguida, os 3154 itens reconferidos passaram pelo mesmo par refutador/crítico adversarial da primeira passada (seção 4) — o refutador reverteu 12 vereditos de falta para implementado e confirmou a falta em 1730; o crítico confirmou 1289 implementações e rebaixou 8. Nenhum item ficou sem resposta em nenhuma das duas rodadas.

## Como ler

- **Não implementado:** nada encontrado no código nem no banco. A coluna de evidência diz o que foi procurado e onde.
- **Parcial:** existe parte. Exemplos: tabela sem tela, tela sem salvar, service sem chamador, edge sem invocação, cálculo simulado, migration que não chegou ao banco.
- **Não verificável:** depende de produção, deploy, segredo ou serviço externo que não dá para ler daqui. A coluna diz como verificar.
- **Status nos docs:** o que o documento de origem dizia. "Declarado concluído" ao lado de um veredito "não implementado" é uma divergência entre documentação e código.

## Limites

- Deploy das edge functions e o conteúdo do pg_cron não são legíveis pelo papel de leitura do snapshot. Itens que dependem disso aparecem como não verificáveis.
- A verificação é estática: lê código e catálogo do banco, não executa fluxos com dados reais.
- Itens extraídos de planos antigos podem descrever algo que foi substituído por outro desenho. Nesses casos o veredito diz o que existe hoje no lugar.
