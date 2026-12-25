# Auditoria técnica: 20 dimensões (edição de 25/12/2026)

- **Commit auditado:** `171b09e` (main), em produção na Vercel desde 2026-12-25 06:50 UTC.
- **Método:** 5 frentes de leitura do código em paralelo + conferência direta dos achados graves no banco de produção
  (`frjbfeamybqsejlvmqbl`, somente SELECT), no GitHub, na Vercel e no Sentry. Nada foi alterado, instalado ou corrigido, e
  nenhuma credencial encontrada foi testada.
- **Escopo:** o roteiro "Auditoria técnica exaustiva, rumo ao 10/10" anuncia 22 dimensões e descreve 20. Foram auditadas as 20.
- **Nota geral ponderada: 5,7/10** (era 4,9 em 28/11 e 8,2 em 13/11). Pesos: ×3 Segurança, Autenticação, Autorização e
  Integridade; ×2 Banco, Tipagem, Validação, Testes e Arquitetura; ×1 as demais (soma 33). Média simples: 5,7.
- **Edições anteriores:** este arquivo atualiza a edição de 28/11 no mesmo endereço. O texto de 28/11, com as 96 ações citadas em
  `RECONFERENCIA_2026-12-05/`, continua em
  [`171b09e`](https://github.com/adm01-debug/Departamento_Pessoal_V3/blob/171b09e95bbc1e44ad6d9e7cd7386ad57d5f151c/docs/auditoria/AUDITORIA_TECNICA_2026-11-28.md).
- **Anexos:** código de correção, contagens e comandos de cada frente em
  [`anexos-tecnica-2026-12-25/`](./anexos-tecnica-2026-12-25/README.md).

> **Repositório público, falhas abertas descritas.** A edição de 28/11 omitia o caminho técnico das falhas abertas. Em 25/12 o dono
> decidiu que o relatório completo fica no repositório. Por isso as ações de segurança do Top 10 são as mais urgentes. Nenhum
> segredo aparece por valor (só arquivo e linha) e nenhum dado pessoal de colaborador foi copiado: só tabelas, colunas e contagens.

**Como ler a evidência.** "Confirmado ao vivo" = consulta ou log de 25/12. "Confirmado no código" = lido no commit auditado, sem
observar o efeito em produção. **NÃO VERIFICADO** = não foi possível provar. **NÃO AUDITÁVEL** = faltou acesso (lista na seção 7).

## 1. Inventário

| Item              | Valor (25/12/2026)                                                                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repositório       | `adm01-debug/Departamento_Pessoal_V3`, público, 181 branches, 109 PRs abertas, 1.325 mescladas, 19 issues abertas, 0 releases                                  |
| Stack             | React 19.3 + TypeScript strict + Vite 8 + Tailwind; Vitest 5.1; Playwright 1.65; Supabase Postgres 17 + Edge Functions (Deno); Vercel (plano Pro)              |
| Código            | 5.554 arquivos versionados. `src`: 1.338 arquivos de produção (318.010 linhas) + testes. Edges: 46.586 linhas                                                  |
| Telas e rotas     | 125 rotas, 114 com carregamento sob demanda, 192 arquivos em `src/pages`                                                                                       |
| Endpoints         | 79 Edge Functions (13 com `verify_jwt = false`, todas com autenticação própria ou públicas de propósito)                                                       |
| Banco             | 418 tabelas (260 vazias), 5.431 colunas, 63 views, 10 matviews, 514 funções (376 SECURITY DEFINER), 485 triggers, 719 policies, 1.481 índices, 582 FKs, 175 MB |
| Dados             | 16 colaboradores em 2 empresas, 6 folhas (3 pagas), 14 logins (4 ativos em 30 dias)                                                                            |
| Migrations        | 1.358 no repositório (349 são marcadores sem DDL); 1.331 no ledger                                                                                             |
| Rotinas agendadas | 41 jobs no `pg_cron` + `agendador-edge.yml` a cada 15 min                                                                                                      |
| Testes            | 993 arquivos Vitest (~9.992 casos), 133 arquivos Deno (866 casos), 36 specs E2E, 40 simulações de migration em Postgres descartável                            |
| CI                | 23 workflows; ruleset da main com 12 checks obrigatórios, sem bypass, 0 aprovações exigidas                                                                    |
| Integrações       | gov.br SSO, Resend, WhatsApp Evolution, OpenAI/DeepSeek, ViaCEP/BrasilAPI, Turnstile (não ligado no front), relógio Henry/AtecSoft, Metabase, webhooks HMAC    |
| Desligadas        | Bitrix24 (edge responde 410; PR #1860 remove o resíduo)                                                                                                        |
| Não transmitem    | eSocial, FGTS Digital e DCTFWeb: preparam o arquivo ou o evento, sem envio real ao governo (`enviar-esocial/index.ts:151`, `fgts-digital/index.ts:151`)        |
| Ambientes         | Um projeto Supabase só (produção). Preview, E2E e produção usam o mesmo banco                                                                                  |
| Último deploy     | Front 2026-12-25 06:50 UTC (`171b09e`). Dos 10 últimos deploys de produção, 6 ficaram BLOQUEADOS na Vercel e 4 subiram                                         |

### O que mudou desde 28/11

| Falha apontada em 28/11                                        | Situação em 25/12                                                                                          |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Escalada de privilégio por vínculo/papel de exibição           | **Fechada** (`20261129140000`, `20261214130000`)                                                           |
| Usuário logado podia bloquear o login de outros                | **Fechada** (execução das 3 RPCs revogada de `authenticated`)                                              |
| IRRF divergente em férias, 13º e guias                         | **Fechada no código**: as três edges importam `_shared/irrf.ts`                                            |
| Guias calculadas sobre `salario_base` do cadastro              | **Fechada no código**: `gerar-guias/index.ts:175-197` parte de `folha_itens`                               |
| Folha gravada sem transação                                    | **Parcial**: existe RPC transacional, mas `calcular-folha` a chama com a permissão errada (Top 10, ação 1) |
| Dois motores de folha                                          | **Aberta**                                                                                                 |
| Logger do front não gravava                                    | **Fechada** (`loggerService.ts:194-206`)                                                                   |
| Dois `QueryClient`                                             | **Fechada** (só `src/lib/queryClient.ts:26` em produção)                                                   |
| Sentry fora do build de produção                               | **Aberta** (healthcheck de 25/12 06:48 UTC)                                                                |
| 14 de 20 buckets sem limites                                   | **Quase fechada**: restam 2 sem tamanho/tipo e 1 sem tipo                                                  |
| Privilégios de `anon` em ~335 tabelas                          | **Fechada**: 0 de 418 tabelas com SELECT ou escrita para `anon`                                            |
| 31 FKs sem índice                                              | **Fechada**: 0 FK sem índice na primeira coluna                                                            |
| Índices duplicados                                             | **Aberta**: 39 grupos com as mesmas colunas (candidatos, conferir antes de remover)                        |
| `auth.uid()` avaliado por linha nas policies                   | **Aberta**: 471 policies                                                                                   |
| Triggers de divergência e provisão desligados                  | **Fechada**: 0 trigger desligado                                                                           |
| Lock otimista anulado pela ordem dos triggers                  | **Aberta**: `tr_increment_version_folhas` ainda dispara antes de `trg_folha_optimistic_lock`               |
| Exclusão de colaborador apaga histórico; CPF único global      | **Aberta** (confirmado ao vivo)                                                                            |
| Bypass permanente no ruleset                                   | **Fechada**: `bypass_actors` vazio                                                                         |
| Administradores sem MFA                                        | **Aberta**: 1 de 8                                                                                         |
| Sem staging, sem kill switch, sem runbook de rollback do front | **Aberta**                                                                                                 |

## 2. Dimensões

Cada ação traz `[prioridade | impacto/esforço | tipo]`. Prioridade: 🔴 agora, 🟠 sprint 1, 🟡 sprint 2, 🟢 backlog. O código proposto e o
critério de aceite detalhado de cada ação estão no anexo indicado pelo identificador (A1, AZ-2, 6.1...).

### 1. Arquitetura: 6,0/10

**Por quê:** pastas claras, zero ciclo de import estático e gateway de dados com boas proteções. Pesam o contrato falso do cliente de
dados, 124 arquivos de tela falando direto com o banco e dois motores de folha.

- **Evidência:** `src/integrations/supabase/client.ts:578-581` entrega um `Proxy` tipado como o SDK completo, mas `.returns()` e
  `.filter()` não existem em runtime. São 13 cadeias em 3 arquivos (`afastamentoService.ts:58`, `medidasDisciplinaresService.ts:34`,
  `HoleritesPage.tsx:66`) e o cartão de pendências (`DashboardPage.tsx:256`). Confirmado no código; efeito na tela NÃO VERIFICADO.
- **Evidência:** sem `.limit()`, a bridge corta em 100 linhas em silêncio (`external-db-bridge/index.ts:645`); 361 consultas em 138
  arquivos sem limite explícito (estimativa por script).
- **Evidência:** UPDATE em lote com filtro diferente de `eq` é sempre recusado (`index.ts:534-541`), o que quebra a aprovação de ponto em
  lote (`GestaoRegistrosPonto.tsx:94-106`) e mais 2 pontos.
- **Evidência:** folha calculada no navegador (`calculoLoteService.ts:614-692`) e na edge (`calcular-folha`); ADR 0005/0006 mandam
  retornar `Result` e há 0 usos.
- **Para o 10:** contrato igual ao runtime, um só motor de folha, UI sem acesso direto a dados, ADR da bridge.
- **Ações (anexo A):**
  - `[🔴 | Alto/Baixo | Código]` A1: acrescentar `returns` e `filter` ao builder. Aceite: as três telas abrem com dados e um teste roda o builder real.
  - `[🔴 | Alto/Médio | Código]` A2: resposta truncada vira erro em folha, CNAB, PIX e eSocial. Aceite: 101 colaboradores geram 101 holerites.
  - `[🟠 | Alto/Baixo | Código]` A3: RPC para as 3 escritas sempre recusadas.
  - `[🟡 | Alto/Alto | Código]` A4: retirar `processarLote` do navegador.
  - `[🟢 | Médio/Médio | Config]` A5: `no-restricted-imports` com baseline de 124 que só desce.

### 2. Autenticação: 5,5/10

**Por quê:** login bem construído (PKCE, limite por IP e por e-mail, bloqueio que falha fechado, logout global). O segundo fator quase só
existe na tela.

- **Evidência ao vivo:** 8 administradores, **1** com MFA verificado. Nenhuma policy ou migration consulta o claim `aal`.
- **Evidência:** 14 de 79 edges exigem AAL2; faltam `pagar-desligamento`, `calcular-rescisao`, `calcular-13-salario`, `calcular-ferias`,
  `distribuir-holerites`, `adiantamento-salarial`, `emprestimo-consignado`, `importacao` e `admin-usuarios`.
- **Evidência:** o cálculo pelo navegador grava `folha_itens` sem AAL2, enquanto a edge equivalente exige (`calcular-folha/index.ts:88-91`).
- **Evidência:** `PerfilPage.tsx:167-187` troca a senha sem pedir a atual; `supabase/config.toml` sem bloco `[auth]`.
- **Atenção:** definir `TURNSTILE_SECRET_KEY` hoje derruba todo login, porque o front não envia o token (`auth-login/index.ts:80-86`).
- **Para o 10:** AAL2 exigido no banco para papel, folha e dinheiro; Auth versionado; reautenticação para trocar senha.
- **Ações (anexo B):**
  - `[🔴 | Alto/Baixo | Processo]` cadastrar MFA nos 7 administradores restantes (decisão do dono).
  - `[🟠 | Alto/Médio | Migration + Código]` AU-1: policy restritiva `aal2` na escrita de 12 tabelas e nas 9 edges. Aceite: token `aal1` recebe 42501/403.
  - `[🟠 | Médio/Baixo | Config]` AU-3 e AU-4: CAPTCHA no Auth com token no front; `[auth]` versionado e comparado no CI.
  - `[🟠 | Médio/Baixo | Código]` AU-5 e AU-6: reautenticar para trocar senha; gov.br com nível mínimo e conferência de `sub`.

### 3. Autorização: 4,5/10

**Por quê:** RLS em 418 de 418 tabelas, `anon` sem privilégio em tabela e o núcleo (colaborador, folha, holerite) por papel. Mas há funções
que passam por cima da RLS e 126 tabelas em que basta ser da empresa para escrever.

- **Crítico, confirmado no código:** `relatorio/index.ts:165-230` e `cache/index.ts:165-187` conferem só o vínculo com a empresa e leem com
  `service_role` folha, ponto, férias, afastamento e colaborador (com CPF). Ao vivo existem **3 usuários sem papel de gestão**: a exposição é
  real hoje, não futura.
- **Crítico, confirmado ao vivo:** `solicitacoes_hora_extra`, `eventos_variaveis` e `ajustes_ponto` têm policy única `ALL` só por empresa.
  Um colaborador pode aprovar a própria hora extra e lançar provento para si, e a folha lê os dois (`calculoLoteService.ts:224, 317`).
- **Alto, confirmado no código:** `processar-ponto-offline/index.ts:150-190` aceita qualquer `colaborador_id` da empresa.
- **Alto, confirmado ao vivo:** 126 tabelas com escrita só por empresa, entre elas `certificados_digitais`, `cnab_configuracoes`,
  `guias_fgts`, `guias_inss`, `esocial_eventos`, `webhooks_config`, `parametros_sistema`, `banco_horas` e `beneficios`.
- **Alto, confirmado ao vivo:** `authenticated` tem SELECT nas colunas `certificados_digitais.senha_encriptada`, `webhooks.secret`,
  `webhooks_config.secret`, `pensoes.agencia/conta` e `colaboradores.cpf/salario_base/conta`. Hoje `certificados_digitais`,
  `webhooks_config` e `pensoes` estão vazias e `webhooks` tem 1 linha: corrigir antes do primeiro cadastro.
- **Médio:** `metricas`, `metabase-embed`, `integracao` e `notificacao` só conferem vínculo; `is_admin` é global, não por empresa.
- **Falso verde:** `scripts/audit-edge-authz.mjs:31` audita uma lista fixa que não inclui as funções acima.
- **Para o 10:** toda escrita por papel ou titular, segredo inacessível no banco, quem pede nunca aprova, prova por papel no CI.
- **Ações (anexo B):**
  - `[🔴 | Alto/Baixo | Código]` AZ-1: `relatorio` responde 410 e `cache` perde `query_cached` (nenhuma tela chama as duas leituras).
  - `[🔴 | Alto/Baixo | Migration]` AZ-2: separar quem pede de quem aprova. Aceite: papel `user` recebe 42501.
  - `[🔴 | Alto/Baixo | Código]` AZ-3: titular ou RH no ponto offline.
  - `[🟠 | Alto/Médio | Migration]` AZ-6 e AZ-7: revogar as colunas secretas e pessoais; servir por RPC com papel.
  - `[🟠 | Alto/Alto | Migration]` AZ-5: 126 tabelas em lotes, começando por certificado, CNAB, guias e eSocial.
  - `[🟠 | Médio/Baixo | Código]` AZ-4 e AZ-8: papel nas 4 edges; gate por exceção justificada, não por lista.

### 4. Banco de Dados: 6,0/10

**Por quê:** tipos certos (132 colunas de dinheiro em `numeric`, 0 `timestamp` sem fuso), 0 FK sem índice e processo de migration acima da
média. Perde por histórico não reproduzível, rotinas quebradas e uma policy que derruba uma tela.

- **Confirmado ao vivo:** a policy `fprog_select` de `ferias_programacao` lê `auth.users`, e `authenticated` não tem esse privilégio. Toda
  leitura da programação de férias falha (`useProgramacaoFerias.ts:68`); 58 erros registrados até 25/12 07:07 UTC.
- **Confirmado ao vivo:** `notificar-asos-vencendo-diario` e `notificar-backup-parado-diario` falharam 7 de 7 vezes na semana
  (`logs_sistema.categoria` não existe). A correção está pronta na PR #1892.
- **Confirmado ao vivo:** 17 constraints `NOT VALID`; `empresa_id` anulável em 111 de 212 tabelas; 170 FKs sem ação de exclusão definida;
  755 índices não únicos nunca usados; `audit_log_unified_archive` sem chave primária; 48 tabelas com comentário.
- **Evidência:** 349 de 1.358 migrations são marcadores sem DDL e o replay do zero reprova (`RECONCILIACAO_DRIFT_MIGRATIONS.md:92-94`); o lote
  de produção é uma lista escrita à mão (`canonical-migrations.yml:533-699`); seeds inválidos em `supabase/seeds/`.
- **Para o 10:** banco reconstruível do zero no CI, lote derivado do ledger, integridade declarativa completa.
- **Ações (anexo E):**
  - `[🔴 | Alto/Baixo | Migration]` trocar o subselect de `auth.users` por `sou_o_colaborador(colaborador_id)` em `fprog_select`. Aceite: RH lista a programação e a telemetria para de registrar o erro.
  - `[🔴 | Alto/Baixo | Migration]` A4.1: aplicar a PR #1892. Aceite: os dois jobs com sucesso no dia seguinte.
  - `[🟠 | Médio/Médio | Migration]` validar as 17 constraints e tornar `empresa_id` obrigatório nas tabelas de negócio.
  - `[🟠 | Alto/Médio | Código]` A4.3: lote derivado de repositório menos ledger.
  - `[🟡 | Médio/Baixo | Migration]` `(select auth.uid())` nas 471 policies; revisar os 39 grupos de índices repetidos.
  - `[🟡 | Alto/Alto | Processo]` A4.4: squash com reconstrução testada (depende de staging).

### 5. CI/CD: 7,0/10

**Por quê:** pipeline raro para o porte: 12 checks obrigatórios, todas as actions presas por SHA, CodeQL, gitleaks, SBOM, proveniência e
ratchets. Falta o que protege produção.

- **Ao vivo:** main com 41 checks verdes e 4 vermelhos em `171b09e`: smoke pós-deploy (2), gitleaks e Supabase Preview. O gitleaks fica
  vermelho de propósito até a chave legada ser revogada; o healthcheck falha pelo Sentry ausente. Alarme sempre vermelho deixa de avisar.
- **Evidência:** o rollback de edge ensinado na issue automática não executa: não existe input `ref`
  (`canonical-edge-functions.yml:33-40, 388`).
- **Evidência:** E2E autenticado só roda depois do merge e contra o banco de produção (`e2e.yml:70, 119-121, 206`).
- **Evidência:** verde por omissão: sem o segredo do banco, o check obrigatório passa (`ci.yml:634-644`); testes de isolamento saem com
  `exit 0` (`ci.yml:416-421`).
- **Evidência:** o dry-run de migration trava tabela em produção sem `lock_timeout` (`canonical-migrations.yml:739-760`).
- **Para o 10:** staging, aprovação para produção, rollback ensaiado, E2E no caminho do merge, versão publicada.
- **Ações (anexo D):**
  - `[🔴 | Alto/Baixo | Config]` A5.2: ausência de segredo reprova. `[🔴 | Alto/Baixo | Config]` A5.0: input `rollback_sha`.
  - `[🟠 | Médio/Baixo | Config]` A5.4: `lock_timeout` e lista fora do YAML. `[🟠 | Médio/Baixo | Config]` A5.6: fila de merge.
  - `[🟡 | Alto/Médio | Config]` A5.1 e A5.3: staging, revisor em `production` e E2E autenticado como gate.
  - `[🟢 | Médio/Baixo | Config]` A5.5: release com notas geradas (hoje 0 releases).

### 6. Integridade de Dados: 5,5/10

**Por quê:** RPCs transacionais em rescisão, consignado e provisão, versão na folha e trilhas append-only. O caminho principal da folha é o
que está frágil.

- **Crítico:** `calcular-folha/index.ts:115` usa o cliente do usuário nas 4 RPCs `qa198_*` (`:713, 779, 881, 906`). Ao vivo, `authenticated`
  **não** pode executá-las. O cálculo no servidor recebe 42501 e devolve 500. Não observei uma chamada real; a versão publicada da edge
  NÃO FOI VERIFICADA. O último item de folha gravado é de 27/07/2026.
- **Crítico:** o lote do navegador ignora erro em 7 leituras (`calculoLoteService.ts:276, 287, 304, 316, 417, 458, 479`) e grava folha sem
  hora extra, falta ou consignado, com auditoria "100% de conformidade" (`CalculoFolhaWizard.tsx`).
- **Alto, ao vivo:** excluir um colaborador apaga em cascata holerites, ponto, férias, afastamentos, desligamentos, histórico salarial e
  pensões. `UNIQUE(cpf)` e `UNIQUE(matricula)` são globais e impedem readmissão ou o mesmo CPF na segunda empresa.
- **Alto, ao vivo:** as 3 folhas pagas não têm nenhum item. Se é dado real ou carga de teste: NÃO VERIFICADO.
- **Alto, ao vivo:** sem trigger de auditoria em `user_roles`, `folha_itens`, `eventos_variaveis`, `pensoes`, `pix_itens`,
  `solicitacoes_hora_extra`, `ajustes_ponto`, `historico_salarial` e `empresas`.
- **Médio:** chave de idempotência da folha descartada pelo Zod (anexo C, N13); lock otimista ainda anulado pela ordem dos triggers.
- **Para o 10:** uma rota transacional de folha, leitura completa ou erro, histórico trabalhista impossível de apagar.
- **Ações (anexo C):**
  - `[🔴 | Alto/Baixo | Código]` 6.1: usar o cliente `service_role` nas 4 RPCs, já depois de AAL2 e papel. Aceite: cálculo real com HTTP 200.
  - `[🔴 | Alto/Baixo | Código]` 6.2 e 6.3: paginar e abortar em erro de leitura.
  - `[🟠 | Alto/Médio | Migration]` 6.5 e 6.7: auditoria nas tabelas citadas; RESTRICT no histórico; unicidade por empresa (decisão do dono).
  - `[🟠 | Alto/Baixo | Código]` 6.4: idempotência obrigatória onde há dinheiro.
  - `[🟠 | Médio/Baixo | Migration]` renomear `trg_folha_optimistic_lock` para disparar antes do incremento de versão.
  - `[🟡 | Médio/Médio | Migration]` 6.6: RPCs para CNAB, PIX, verbas de rescisão e parcela de consignado.

### 7. Documentação: 5,5/10

**Por quê:** runbooks e documentos para agentes são bons e atuais. O resto engana quem chega.

- **Evidência:** 445 arquivos em `docs/` e 32 `.md` na raiz; 32 de 33 guias em `docs/guides/` são moldes vazios; 37 arquivos em `docs/api/`
  descrevem uma API que não existe; quatro guias de deploy errados.
- **Evidência:** `docs/BACKUP.md` promete S3 em duas regiões, sem nada que sustente; `CONTRIBUTING.md:10-11` aponta outro repositório;
  `CHANGELOG.md` parado em 27/07; sem OpenAPI, diagrama ER ou dicionário de dados.
- **Para o 10:** README como porta de entrada, um lugar por assunto, contrato e dicionário gerados, gate de coerência.
- **Ações (anexo D):** `[🟠 | Alto/Baixo | Documentação]` A7.1 e A7.2: README e arquivamento · `[🟡 | Médio/Médio | Código]` A7.3 e A7.4: OpenAPI e
  dicionário gerados · `[🟢 | Médio/Baixo | Código]` A7.5 e A7.6: ADR única e gate.

### 8. Infraestrutura/DevOps: 5,0/10

**Por quê:** hospedagem gerenciada, CDN, HSTS e headers versionados com teste de paridade. Sem staging, sem backup comprovado e com uma chave
administrativa exposta.

- **Ao vivo:** `backup_logs` tem 1 linha, de 26/11/2026, e os 20 buckets têm 0 objetos: não há backup lógico recente comprovável. PITR do
  Supabase: NÃO AUDITÁVEL.
- **Evidência:** a chave `service_role` de um projeto legado está no histórico público e constava ativa em 21/12
  (`INCIDENTE_SERVICE_ROLE_HISTORICO_2026-12-13.md`). Se ainda funciona hoje: NÃO VERIFICADO (não testei).
- **Evidência:** `e2e.yml:70, 206` obriga os testes a usar o banco de produção; sem infraestrutura como código; 24 arquivos-esqueleto em
  `docker/` e `monitoring/`; ambiente `Production` do GitHub sem revisor.
- **Ao vivo:** 6 dos 10 últimos deploys de produção ficaram bloqueados na Vercel (motivo NÃO VERIFICADO).
- **Para o 10:** staging, backup fora do projeto com restauração ensaiada, configuração reproduzível.
- **Ações (anexo E):** `[🔴 | Alto/Baixo | Processo]` A8.2: revogar a chave (só o dono) · `[🟠 | Alto/Médio | Config]` A4.5 e A8.3: backup cifrado
  externo e restauração semanal · `[🟡 | Alto/Médio | Config]` A8.1: staging · `[🟢 | Baixo/Baixo | Config]` A8.5 e A8.6: remover esqueletos.

### 9. Logging/Monitoring: 5,0/10

**Por quê:** o logger do front mascara dado pessoal e voltou a gravar. Mas quem deveria avisar está mudo.

- **Ao vivo:** o healthcheck de 25/12 06:48 UTC registra `VITE_SENTRY_DSN` ausente no build de produção: "Erros de usuário NÃO são
  reportados". Nos últimos 30 dias não há evento deste sistema no Sentry.
- **Ao vivo:** os alertas de ASO vencendo e de backup parado falham todo dia (dimensão 4).
- **Evidência:** `_shared/logger.ts` tem 0 importadores; sem ID de requisição ponta a ponta; healthcheck a cada 6 h e alerta só por issue;
  erro em tela sem login não é gravado (`loggerService.ts:205-218`).
- **Para o 10:** log estruturado com ID em todas as edges, monitor externo por minuto, alerta que chega ao responsável.
- **Ações (anexo E):** `[🔴 | Alto/Baixo | Config]` definir `VITE_SENTRY_DSN` em Production, junto de A9.5 (tirar dado pessoal da URL enviada) ·
  `[🟠 | Alto/Baixo | Config]` A9.2: monitor externo com aviso por WhatsApp ou e-mail · `[🟡 | Alto/Médio | Código]` A9.1: wrapper único nas edges ·
  `[🟢 | Baixo/Baixo | Migration]` A9.7: agendar a purga.

### 10. Observabilidade: 4,0/10

**Por quê:** há telemetria própria do gateway e tela de administração, mas sem rastreamento de erro em produção, sem trace e sem SLO medido.

- **Ao vivo:** 9.737 linhas de telemetria desde 15/11, 9.630 com erro. Cerca de 9,5 mil vêm de um só usuário, desde 17/12, consultando o ciclo
  fictício `mock-ciclo-3`. O dado de demonstração só liga em desenvolvimento (`desempenhoMock.ts:53-60`), logo a origem provável é um
  computador de desenvolvimento apontado para produção (inferido). Esse ruído esconde os 58 erros reais de férias.
- **Ao vivo:** p50 de 52 ms, p95 de 136 ms e p99 de 3.181 ms nas consultas registradas, que são só as lentas ou com erro.
- **Evidência:** sem `tracePropagationTargets`; `release` do Sentry fixo em `dp-v2@unknown` (`main.tsx:25`); 22 edges sem Sentry; taxa de erro com
  denominador errado (`metrics/index.ts:116-118`); `docs/SLO.md` depende de um Prometheus que não existe; sem feature flag.
- **Para o 10:** erro, métrica e trace ligados pelo mesmo ID, SLO calculado e flag em tempo de execução.
- **Ações (anexo E):** `[🔴 | Alto/Baixo | Código]` A10.1: release e ambiente corretos · `[🟠 | Médio/Baixo | Código]` parar o ruído: não consultar com
  id que não seja UUID · `[🟡 | Médio/Médio | Código]` A10.2 e A10.3: trace e métricas por edge · `[🟡 | Médio/Médio | Migration]` A10.6: flags.

### 11. Lógica de Negócio: 5,0/10

**Por quê:** regras isoladas, INSS e IRRF centralizados com teste de paridade e máquinas de estado no banco. Mas há erros de valor
confirmados e nada pronto para 2027. Paridade prova que os motores concordam, não que estão certos.

- **Crítico, prazo 01/01/2027:** `faixas_inss` e `faixas_irrf` só têm 2025 e 2026 (ao vivo) e as edges não leem essas tabelas. Em 2027 o INSS
  recusa o cálculo, o holerite é recusado pelo schema e o IRRF usa 2026 em silêncio. A PR #1890 corrige o bloqueio e o silêncio; faltam os
  valores oficiais.
- **Crítico:** ponto lido sem paginação: 1.000 linhas na edge (`calcular-folha/index.ts:379`) e 100 no navegador
  (`calculoLoteService.ts:304`), ou seja, cerca de 5 pessoas com 22 dias cada. Hoje há 120 registros aprovados no banco.
- **Alto:** quem entra no meio do mês recebe salário cheio e quem está em `ferias` ou `afastado` sai da folha
  (`calcular-folha/index.ts:334, 524`).
- **Alto, reproduzido:** avos da rescisão exigem 16 dias em vez de 15 (`rescisaoCalc.ts:71`; `calcular-rescisao/motor.ts:64`), perdendo 1/12.
- **Alto:** média de variáveis das férias sempre zero (`calcular-ferias/index.ts:159-171`); INSS sobre a dobra de férias (`:193`); IRRF de maio
  a dezembro de 2025 com a tabela de janeiro a abril (`tabelas.ts:32, 50`); hora extra aprovada anula a falta do dia.
- **Médio:** 59 datas lidas em UTC exibem o dia anterior; seguro-desemprego com valores vencidos; dinheiro em `float` fora dos tributos.
- **Para o 10:** um motor no servidor, parâmetros por vigência no banco, exemplos oficiais como teste de aceite.
- **Ações (anexo C):**
  - `[🔴 | Alto/Médio | Código + Migration]` 11.1: mesclar a PR #1890 e publicar 2027 assim que saírem as portarias.
  - `[🔴 | Alto/Baixo | Código]` 11.2, 11.5 e 11.7: avos, férias e IRRF por vigência. Aceite: as quatro linhas de exemplo do anexo.
  - `[🟠 | Alto/Médio | Código]` 11.4: proporcionalidade e afastados. `[🟠 | Alto/Baixo | Código]` 11.6: regra de hora extra (definir com o RH).
  - `[🟡 | Alto/Médio | Código + Migration]` 11.3 e 11.8: motor único e rescisão recalculada no servidor.
  - `[🟡 | Médio/Baixo | Código]` 11.10 e 11.11: datas locais e centavos exatos.
  - Levantar rescisões já pagas com fração de 15 dias. Pontos de interpretação trabalhista: **confirmar com a contabilidade**.

### 12. Manutenibilidade: 6,0/10

**Por quê:** decisões bem registradas, pouco código morto e zero TODO solto. Funções enormes e cópias demais.

- **Evidência:** 489 de 1.338 arquivos acima de 200 linhas, 131 acima de 500; `AvaliacaoPage.tsx:122` com função de 1.493 linhas; 32 cópias de
  `formatCurrency`; 5 validadores de CPF; 152 scripts descartáveis em `scripts/`.
- **Para o 10:** nenhum arquivo manual acima de 500 linhas, uma implementação por regra, ferramenta de código morto no CI.
- **Ações (anexo A):** `[🟠 | Médio/Baixo | Código]` M2 e M3: utilitários únicos e limpeza · `[🟡 | Alto/Alto | Código]` M1: dividir
  `cnabService.ts`, `AvaliacaoPage.tsx` e mais três · `[🟢 | Baixo/Baixo | Config]` M4: um só robô de dependências.

### 13. Operacionalidade: 5,5/10

**Por quê:** canário pós-deploy e 14 runbooks. Faltam as peças que seguram um incidente de folha.

- **Evidência:** rollback do front sem runbook (`scripts/rollback.sh:7-10` só imprime erro); nenhuma flag em tempo de execução; circuit breaker em
  2 integrações; 45 páginas mostram "nenhum registro" quando a consulta falhou (`estado-erro-varredura.test.ts:16, 39`).
- **Para o 10:** voltar versão em menos de 5 minutos, desligar integração sem deploy, incidente de folha com passo a passo.
- **Ações (anexo D):** `[🔴 | Alto/Baixo | Processo]` A13.1: runbook e ensaio de rollback · `[🟠 | Médio/Médio | Código]` A13.6: erro diferente de vazio ·
  `[🟡 | Alto/Médio | Migration + Código]` A13.2 e A13.3: flags e chave por integração · `[🟡 | Médio/Baixo | Migration]` A13.7: fila no `pg_cron`.

### 14. Performance: 5,5/10

**Por quê:** 114 rotas sob demanda, cache de consulta e de assets, orçamento de bundle que bloqueia. O que mais pesa é leitura truncada, não
lentidão.

- **Evidência:** `DashboardPage` importada direto (`App.tsx:17`) leva gráficos e gerador de PDF para a tela de login; bundle de 8.806 KB, sem medir o
  carregamento inicial; Lighthouse só avisa acima de 10 s; folha em lote com 2 escritas por pessoa em série.
- **Ao vivo:** 2 estouros de tempo em `folhas_pagamento` e 1 deadlock em `registros_ponto`, todos em 17/12. LCP real: NÃO VERIFICADO.
- **Para o 10:** carga inicial abaixo de 250 KB gzip, LCP medido em campo, paginação obrigatória.
- **Ações (anexo A):** `[🟠 | Alto/Baixo | Código]` P2: Dashboard e PDF sob demanda · `[🟠 | Médio/Baixo | Config]` P3 e P4: medir o inicial e travar LCP ·
  `[🟡 | Médio/Médio | Migration]` P5: resumo do Dashboard em uma RPC.

### 15. Qualidade de Código: 7,0/10

**Por quê:** gates acima da média, 0 `@ts-ignore`, 0 `catch` vazio, 1 `console.log`. Perde onde o erro é ignorado.

- **Evidência:** 75 consultas descartam `error`, 7 delas na folha e 8 no CNAB; `no-unused-vars` desligado (`eslint.config.js:40`); testes fora do lint;
  commitlint configurado e nunca executado; 243 funções acima de 200 linhas (estimativa por script).
- **Para o 10:** nenhum erro de consulta ignorado, regra de não usado ligada, título de PR validado.
- **Ações (anexo A):** `[🔴 | Alto/Baixo | Código]` Q1: `unwrap` nas 15 consultas de dinheiro e regra de lint · `[🟠 | Médio/Baixo | Config]` Q2 ·
  `[🟢 | Baixo/Baixo | Config]` Q3.

### 16. Segurança: 5,0/10

**Por quê:** headers fortes, CORS por lista, webhooks com HMAC, guarda de SSRF, DOMPurify, 0 alerta de Dependabot e de secret scanning. Pesam a
chave legada exposta, a senha de teste em texto e as falhas da dimensão 3.

- **Crítico:** chave `service_role` legada no histórico público (dimensão 8), com dados pessoais segundo o documento do incidente.
- **Alto:** senha da conta E2E em texto em 10 linhas: `PENDENCIAS.md:92`, sete `scripts/_tmp-*.mjs` e dois arquivos de
  `LEVANTAMENTO_EXAUSTIVO_2026-11-29/`. O gitleaks não reconhece. Lista exata no anexo B.
- **Alto:** dado de conta real em 2 arquivos `docs/ninebox-aprovacao-gestor-vinculo-*.sql`; `canonical-sql-diag.yml:21-28` pode publicar resultado
  com dado pessoal em artefato baixável por qualquer conta do GitHub.
- **Médio:** upload público da admissão grava o tipo informado pelo cliente (`admissao-publica/index.ts:125`); pen test não iniciado
  (`PENDENCIAS.md:94`); 1 log de rotação, de 30/08.
- **Conferido ao vivo:** nenhum workflow publica cópia do banco como artefato; a última execução do diagnóstico SQL foi em 22/12 e
  o artefato dele expira em 1 dia.
- **Baixo:** 6 alertas do CodeQL em scripts `_tmp-*`; `external-db-bridge/debug-test.ts` esquecido; `allowMixedContent: true` no Android
  (`capacitor.config.ts:31`).
- **Para o 10:** 0 credencial exposta, rotação cumprida, pen test sem achado alto, prova por papel no CI.
- **Ações (anexo B):**
  - `[🔴 | Alto/Baixo | Processo]` SE-1: revogar a chave legada e avaliar comunicação LGPD (só o dono).
  - `[🔴 | Alto/Baixo | Código + Processo]` SE-2: trocar a senha E2E primeiro, depois apagar os arquivos.
  - `[🔴 | Alto/Baixo | Config]` SE-3: retirar `allow_pii`. `[🔴 | Alto/Baixo | Código]` 19.1: conferir os bytes no upload público.
  - `[🟡 | Médio/Médio | Processo]` SE-5: pen test depois das correções de autorização (custo, decisão do dono).

### 17. Testes: 7,0/10

**Por quê:** 9.992 casos no front, 866 nas edges, 40 simulações de migration e paridade fiscal no centavo. A quantidade não pegou os defeitos
graves desta edição.

- **Evidência:** 282 arquivos simulam o cliente de dados e o mock acrescenta o método que falta (`afastamentoService.test.ts:55`); o teste de
  `calcular-folha` procura texto no código e não a permissão; 29 edges sem teste, entre elas `pix-lote`, `cnab-remessa` e `admin-usuarios`.
- **Evidência:** E2E de folha só confere se a tela abre; testes de isolamento em banco real não rodam por falta de projeto; `coverage` sem `include`.
- **Para o 10:** RLS por papel sobre o schema final, cinco fluxos de negócio de ponta a ponta, edges de dinheiro cobertas.
- **Ações (anexo D):** `[🟠 | Alto/Médio | Código]` A17.1 e A17.4: RLS por papel e edges sensíveis · `[🟠 | Médio/Baixo | Config]` A17.5: piso por pasta ·
  `[🟡 | Alto/Médio | Código]` A17.2 e A17.3: isolamento e E2E de negócio em staging.

### 18. Tipagem: 7,0/10

**Por quê:** `strict` ligado, 0 `@ts-ignore`, `any` quase eliminado fora de 3 áreas. O tipo do cliente aceita o que não existe.

- **Evidência:** 22 chamadas `.rpc()` usam funções ausentes de `types.ts` e compilam; 232 `as unknown as`; resposta de edge e de tabela sem
  validação em runtime; Zod 4 no front e 3 nas edges; tipos gerados à mão, com 64 tabelas em baseline de divergência.
- **Para o 10:** tabela inexistente reprova na compilação, tipos gerados no CI, contrato único entre front e edge.
- **Ações (anexo A):** `[🟠 | Alto/Médio | Código]` T1 e T2: tipo honesto e geração no CI · `[🟡 | Alto/Médio | Código]` T3: Zod na saída da folha, rescisão e
  CNAB · `[🟢 | Médio/Médio | Config]` T4 e T5.

### 19. Validação: 6,5/10

**Por quê:** 62 de 79 edges com Zod, corpo limitado a 256 KB e chave PIX validada por tipo. Documentos e formulários ficaram para trás.

- **Evidência:** `empresaSchema` aceita qualquer texto de 14 caracteres como CNPJ (`src/schemas/empresa.ts:5`; PR #1980 aberta); CPF no banco só
  conta dígitos; cerca de 98 de 142 formulários sem schema (estimativa); `gerar-pgr` e `parse-afdt` sem schema.
- **Para o 10:** um validador por documento, no front, na edge e no banco; formulários de dinheiro e saúde com schema.
- **Ações (anexo C):** `[🔴 | Alto/Baixo | Código]` 19.1 · `[🟠 | Alto/Baixo | Código]` 19.2: mesclar a PR #1980 e apagar as cópias ·
  `[🟠 | Alto/Médio | Migration]` 19.3: dígito verificador no banco · `[🟡 | Médio/Médio | Código]` 19.4 a 19.7.

### 20. Operações/Processos: 6,0/10

**Por quê:** fluxo de trabalho escrito e vigiado por automação, bypass eliminado. O processo supõe que o CI substitui a revisão.

- **Ao vivo:** 0 aprovações exigidas e 0 de 28 mudanças recentes com revisão (Scorecard); 109 PRs abertas, a maioria de ajustes visuais desde 23/12;
  0 releases.
- **Evidência:** `src/calculators`, edges de cálculo, `pix-lote` e `cnab-remessa` fora do `CODEOWNERS`; a revisão de code owner não morde com 0
  aprovações (PR #1988 propõe o conserto); hotfix e post-mortem sem prática definida; backlog em 7 lugares.
- **Para o 10:** segunda pessoa nos caminhos de dinheiro, fila do dono com prazo, notas de versão para o RH.
- **Ações (anexo D):** `[🟠 | Alto/Baixo | Config]` A20.1: donos na lógica de dinheiro com "antes e depois" de 3 holerites · `[🟠 | Médio/Baixo | Processo]`
  A20.2 e A20.3: prazo e hotfix · `[🟢 | Médio/Baixo | Processo]` A20.4 a A20.8.

## 3. Scorecard

| #   | Dimensão             | Peso | 13/11   | 28/11   | 25/12   | Gap principal                                               |
| --- | -------------------- | ---- | ------- | ------- | ------- | ----------------------------------------------------------- |
| 1   | Arquitetura          | ×2   | 8,0     | 5,0     | 6,0     | Cliente de dados com contrato falso; dois motores de folha  |
| 2   | Autenticação         | ×3   | 9,0     | 5,0     | 5,5     | 1 de 8 administradores com MFA; nada exige no banco         |
| 3   | Autorização          | ×3   | 7,5     | 4,0     | 4,5     | Qualquer vinculado lê a folha e aprova a própria hora extra |
| 4   | Banco de Dados       | ×2   | 8,0     | 5,0     | 6,0     | Não se reconstrói do zero; policy e crons quebrados         |
| 5   | CI/CD                | ×1   | 8,5     | 7,0     | 7,0     | Sem staging; rollback de edge que não executa               |
| 6   | Integridade de Dados | ×3   | 8,5     | 4,0     | 5,5     | Cálculo da folha no servidor chama RPC sem permissão        |
| 7   | Documentação         | ×1   | 8,0     | 4,0     | 5,5     | Cerca de 350 documentos vencidos ou de fachada              |
| 8   | Infra/DevOps         | ×1   | 8,0     | 5,0     | 5,0     | Backup sem prova desde 26/11; chave legada exposta          |
| 9   | Logging/Monitoring   | ×1   | 7,5     | 3,0     | 5,0     | Erro de usuário não é reportado; alertas falhando           |
| 10  | Observabilidade      | ×1   | 7,5     | 2,0     | 4,0     | Sem Sentry em produção, trace ou SLO medido                 |
| 11  | Lógica de Negócio    | ×1   | 8,5     | 4,0     | 5,0     | Erros de valor confirmados; 2027 sem tabela                 |
| 12  | Manutenibilidade     | ×1   | 8,0     | 5,0     | 6,0     | 131 arquivos acima de 500 linhas; regras copiadas           |
| 13  | Operacionalidade     | ×1   | 8,0     | 4,0     | 5,5     | Sem rollback ensaiado nem flag em tempo de execução         |
| 14  | Performance          | ×1   | 7,5     | 5,0     | 5,5     | Leitura cortada em 100 linhas; login pesado                 |
| 15  | Qualidade de Código  | ×1   | 8,5     | 7,0     | 7,0     | 75 consultas ignoram o erro                                 |
| 16  | Segurança            | ×3   | 8,5     | 6,0     | 5,0     | Chave administrativa e senha de teste públicas              |
| 17  | Testes               | ×2   | 8,5     | 6,0     | 7,0     | Mocks escondem quebra; RLS por papel sem prova final        |
| 18  | Tipagem              | ×2   | 8,5     | 6,0     | 7,0     | Tabela e função inexistentes compilam                       |
| 19  | Validação            | ×2   | 8,0     | 5,0     | 6,5     | CNPJ sem dígito; upload público sem conferir conteúdo       |
| 20  | Operações/Processos  | ×1   | 7,5     | 5,0     | 6,0     | Zero revisão na lógica de dinheiro; 109 PRs paradas         |
|     | **Nota ponderada**   | 33   | **8,2** | **4,9** | **5,7** | Σ(nota × peso) = 188,0 ÷ 33                                 |

A nota de 13/11 mediu a existência do controle, não o conteúdo; por isso não serve de comparação direta. Segurança caiu em relação a 28/11 porque a
chave legada (incidente de 13/12) e a senha de teste entraram na conta.

## 4. Top 10 ações por ROI

**1. `[🔴] [Integridade] — Fazer o cálculo da folha no servidor gravar`** · Impacto Alto · Esforço Baixo · Código
Arquivos: `supabase/functions/calcular-folha/index.ts:115, 713, 779, 881, 906`. Trocar o cliente do usuário pelo cliente `service_role` só nas 4 RPCs
`qa198_*`, que já rodam depois de AAL2 e papel; não conceder EXECUTE a `authenticated`.
Aceite: cálculo real da empresa de teste com HTTP 200 e teste que reprova se a RPC for chamada pelo cliente do usuário.

**2. `[🔴] [Autorização] — Fechar relatorio, cache e processar-ponto-offline`** · Alto · Baixo · Código
Arquivos: `relatorio/index.ts:165-230`, `cache/index.ts:165-187`, `processar-ponto-offline/index.ts:150-190`. Responder 410 em `relatorio`, remover
`query_cached`, exigir titular ou RH no ponto offline.
Aceite: papel `user` recebe 403 ou 410 nas três; teste Deno negativo.

**3. `[🔴] [Segurança] — Revogar a chave do projeto legado e trocar a senha E2E`** · Alto · Baixo · Processo (só o dono)
Arquivos: `INCIDENTE_SERVICE_ROLE_HISTORICO_2026-12-13.md`, 10 linhas listadas no anexo B. Girar o segredo ou pausar o projeto legado; trocar a senha e
só então apagar as linhas.
Aceite: chave antiga responde 401, gitleaks verde na main, senha antiga não entra.

**4. `[🔴] [Autorização] — Quem pede não aprova`** · Alto · Baixo · Migration (dono)
Tabelas: `solicitacoes_hora_extra`, `eventos_variaveis`, `ajustes_ponto`, `ferias_solicitacoes`, `despesas`. SQL no anexo B (AZ-2).
Aceite: papel `user` recebe 42501 ao aprovar ou lançar; gestor recebe 42501 na própria solicitação.

**5. `[🔴] [Logging] — Voltar a enxergar falha`** · Alto · Baixo · Config + Migration (dono)
Definir `VITE_SENTRY_DSN` em Production na Vercel, com filtro de dado pessoal (A9.5); aplicar a PR #1892.
Aceite: healthcheck verde; erro provocado aparece no Sentry; os dois jobs com sucesso no dia seguinte.

**6. `[🔴] [Lógica de Negócio] — Folha completa ou erro`** · Alto · Baixo · Código
Arquivos: `calcular-folha/index.ts:335, 379`, `calculoLoteService.ts:139-479`, `external-db-bridge/index.ts:645`. Paginar com ordem estável, checar `error` nas
7 leituras e devolver aviso de resposta truncada.
Aceite: 60 colaboradores × 31 dias somam 1.860 registros; erro em qualquer leitura não grava nada.

**7. `[🔴] [Lógica de Negócio] — Preparar 2027 antes de 01/01`** · Alto · Médio · Código + Migration
Arquivos: `_shared/inss.ts`, `_shared/irrf.ts`, `src/calculators/tabelas.ts`, `src/schemas/common.ts`. Mesclar a PR #1890 e publicar as faixas quando saírem as
portarias.
Aceite: folha 2027-01 calcula; ano sem tabela mostra erro claro.

**8. `[🔴] [Arquitetura] — Consertar as telas que o cliente de dados quebra`** · Alto · Baixo · Código + Migration
Arquivos: `src/integrations/supabase/client.ts:452-565`, policy `fprog_select`. Acrescentar `returns` e `filter`; trocar o subselect de `auth.users`.
Aceite: Afastamentos, Medidas, Holerites e Programação de Férias abrem com dados, em produção.

**9. `[🔴] [Lógica de Negócio] — Corrigir avos, férias e IRRF de 2025`** · Alto · Baixo · Código
Arquivos: `rescisaoCalc.ts:71`, `calcular-rescisao/motor.ts:64`, `calcular-ferias/index.ts:159-193`, `tabelas.ts:32, 50`.
Aceite: exemplos do anexo C (11.2, 11.5, 11.7) passam; lista das rescisões pagas com fração de 15 dias.

**10. `[🟠] [Autenticação] — MFA para os 8 administradores e AAL2 no banco`** · Alto · Médio · Processo + Migration (dono)
Cadastrar os 7 que faltam; depois a policy restritiva do anexo B (AU-1).
Aceite: 8 de 8 com TOTP; escrita com `aal1` recusada em folha, papel e dados bancários.

Logo abaixo do corte: backup externo com restauração testada, staging, motor único de folha, 126 tabelas com escrita por papel e colunas secretas.

## 5. Roadmap

- 🔴 **Quick wins (1 a 3 dias):** ações 1 a 9; retirar `allow_pii`; conferir bytes do upload público; segredo ausente reprova no CI; rollback de edge que
  funcione; runbook de rollback do front.
- 🟠 **Sprint 1 (1 a 2 semanas):** ação 10; colunas secretas e 126 tabelas (primeiro lote); auditoria nas 9 tabelas; exclusão de colaborador bloqueada;
  proporcionalidade e regra de hora extra; backup externo com restauração semanal; monitor externo; RLS por papel e testes das edges de dinheiro;
  donos na lógica de dinheiro; README e arquivamento.
- 🟡 **Sprint 2 (2 a 4 semanas):** staging e E2E como gate; motor de folha e de rescisão só no servidor; parâmetros legais por vigência; tipo honesto do
  cliente e validação de resposta; wrapper único das edges com ID de requisição; flags; squash das migrations; pen test.
- 🟢 **Backlog:** dividir arquivos gigantes; schema compartilhado; ADRs; releases com notas para o RH; remoção de esqueletos e do resíduo do Bitrix24.

### Decisões que são só do dono

1. Revogar ou pausar o projeto legado e avaliar a comunicação LGPD.
2. Autorizar as migrations de permissão, auditoria e exclusão (ações 4, 5, 8 e 10).
3. MFA obrigatório para administradores.
4. Custo de staging, backup externo e pen test.
5. Regra de hora extra aprovada e pontos trabalhistas marcados no anexo C, com o RH e a contabilidade.
6. Manter o repositório público com falhas abertas descritas ou torná-lo privado até corrigir.
7. Confirmar se as 3 folhas pagas sem itens e os 16 colaboradores são dado real ou teste.

## 6. Nota final: 5,7/10

O sistema evoluiu em um mês: fechou as duas falhas mais graves de permissão de 28/11, unificou o imposto, eliminou o acesso anônimo e tem um CI melhor
que o de muita empresa grande. A maturidade é de um produto em fim de construção, não de um sistema pronto para pagar gente sem conferência: o cálculo da
folha no servidor não grava, o do navegador pode gravar incompleto, um colaborador consegue ver a folha e aprovar a própria hora extra, e quando algo
falha ninguém é avisado. Quase tudo isso se resolve com mudanças pequenas. Com os quick wins e o sprint 1 a nota projetada fica perto de 7 (estimativa);
passar de 8 exige staging, motor único no servidor, restauração de backup ensaiada e uma segunda pessoa revisando a lógica de dinheiro.

## 7. O que não pôde ser auditado

| Item                                                           | Por quê                                                     | O que falta                       |
| -------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------- |
| **NÃO AUDITÁVEL** Configuração do Auth, PITR, rede, plano      | O conector de gestão do Supabase nega acesso a este projeto | Token de leitura da API de gestão |
| **NÃO AUDITÁVEL** Versão publicada de cada edge e advisors     | Idem                                                        | Idem                              |
| **NÃO AUDITÁVEL** Gateway MCP na Cloudflare                    | Código fora deste repositório                               | Acesso ao repositório do worker   |
| **NÃO VERIFICADO** Headers, LCP e telas em produção            | A rede desta sessão não alcança o site                      | Navegador com sessão de teste     |
| **NÃO VERIFICADO** Valores das variáveis da Vercel e das edges | Não foram abertos, por regra                                | Conferência pelo dono             |
| **NÃO VERIFICADO** Consultas mais lentas do banco              | `pg_stat_statements` não está visível nesta conexão         | Permissão de leitura              |
| **NÃO VERIFICADO** Se a chave legada ainda funciona            | Credencial encontrada não é testada                         | Teste pelo dono após a revogação  |
| **NÃO VERIFICADO** `tsc`, ESLint, Vitest e cobertura locais    | Nenhuma dependência foi instalada; valeu o resultado do CI  | Nada: CI verde em `171b09e`       |
