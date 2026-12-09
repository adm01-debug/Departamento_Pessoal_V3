# Insumo do banco canônico — tabelas de log sem retenção (etapa 235)

Medido em 2026-12-07 no projeto canônico `frjbfeamybqsejlvmqbl` por SQL read-only na Management
API, com as consultas prescritas em `docs/qa/04-PLANO.md` (etapa 235). **Nenhum dado foi apagado.**
Etapa somente de diagnóstico: a decisão de prazo e a migration de retenção são da etapa 236.

## Achado que corrige o plano

O plano manda excluir a lista de `public.config_retencao` — **essa tabela não existe** no canônico
(`ERROR 42P01`). A retenção viva está em duas funções:

- `enforce_log_retention()` — apaga por prazo fixo em: **audit_log_unified (180 d)**,
  security_alerts resolvidos (90 d), query_telemetry (30 d), metricas_processamento (30 d),
  login_attempts (90 d).
- `run_lgpd_purge()` / `purge_old_records` — usa `lgpd_politicas_retencao`, que guarda **3**
  políticas por *categoria de dado* (candidatos 24 m, ex-colaboradores base 240 m, ex-colaboradores
  sensível 60 m). Não é lista de tabela de log.

Consequência para a etapa 236: não há `config_retencao` para estender. O caminho real é acrescentar
tabelas à `enforce_log_retention()` (ou criar a função irmã), respeitando a regra de que
`purge_old_records` filtra por `created_at` literal.

## Totais

| Medida | Valor |
| --- | --- |
| Tabelas cujo nome casa log/audit/auditoria/telemetr | 60 |
| Cobertas por `enforce_log_retention()` | 5 |
| **Sem retenção nenhuma** | 57 |
| Sem coluna `created_at` (não podem entrar em `purge_old_records` sem ganhar suporte) | 8 |
| Tamanho total do banco | ~69,8 MB (o maior log, `audit_log_unified`, tem 24,8 MB) |

O problema é **conformidade com a LGPD**, não custo de disco.

## Tabelas medidas

| Tabela | Linhas (estimativa) | Bytes | Coluna(s) de data | Retenção hoje |
| --- | --- | --- | --- | --- |
| `audit_log_unified` | 23862 | 24797184 | **(nenhuma)** | sim |
| `pii_access_logs` | 5617 | 3588096 | created_at | **não** |
| `login_attempts` | 4241 | 2547712 | created_at | sim |
| `audit_log` | 1205 | 1900544 | created_at | **não** |
| `auditoria_logs` | 566 | 1007616 | created_at | **não** |
| `query_telemetry` | 86 | 262144 | created_at | sim |
| `dp_audit_log_2026_07` | 59 | 204800 | created_at | **não** |
| `ferias_audit_log` | 26 | 188416 | created_at | **não** |
| `dp_audit_log_2026_10` | 31 | 172032 | created_at | **não** |
| `dp_audit_log_2026_11` | 30 | 172032 | created_at | **não** |
| `dp_audit_log_2026_08` | 31 | 172032 | created_at | **não** |
| `dp_audit_log_2026_09` | 31 | 172032 | created_at | **não** |
| `dp_audit_log_2026_12` | 1 | 131072 | created_at | **não** |
| `premiacoes_auditoria` | 10 | 106496 | created_at | **não** |
| `whatsapp_mensagens_logs` | 32 | 98304 | created_at | **não** |
| `dp_audit_log_2027_01` | 0 | 81920 | created_at | **não** |
| `dp_audit_log_default` | 0 | 81920 | created_at | **não** |
| `login_lockouts` | 7 | 81920 | created_at | **não** |
| `dp_audit_log_2027_02` | 0 | 81920 | created_at | **não** |
| `dp_data_catalog` | 10 | 81920 | created_at | **não** |
| `backup_logs` | 1 | 65536 | **(nenhuma)** | **não** |
| `dp_audit_config` | 3 | 65536 | **(nenhuma)** | **não** |
| `auditoria` | 0 | 57344 | created_at | **não** |
| `logs_sistema` | 13 | 57344 | created_at | **não** |
| `despesas_aprovacoes_log` | 9 | 49152 | created_at | **não** |
| `lgpd_retencao_logs` | 16 | 49152 | created_at | **não** |
| `catalogo_cursos` | 3 | 49152 | created_at | **não** |
| `folha_auditoria` | 0 | 49152 | created_at | **não** |
| `webhook_logs` | 0 | 40960 | created_at | **não** |
| `ferias_reconciliacao_logs` | 0 | 40960 | **(nenhuma)** | **não** |
| `audit_logs` | 0 | 40960 | created_at | **não** |
| `homologacoes_rescisao` | 0 | 40960 | created_at | **não** |
| `login_rate_limits` | 0 | 40960 | created_at | **não** |
| `trilha_auditoria_ponto` | 0 | 32768 | created_at | **não** |
| `ferias_aprovacoes_log` | 0 | 32768 | created_at | **não** |
| `folha_eventos_auditoria` | 0 | 32768 | created_at | **não** |
| `ponto_auditoria` | 0 | 32768 | created_at | **não** |
| `rate_limit_logs` | 0 | 32768 | created_at | **não** |
| `auditoria_contratual` | 0 | 32768 | created_at | **não** |
| `conformidade_ponto_logs` | 0 | 32768 | timestamp | **não** |
| `catalogo_infracoes` | 0 | 32768 | created_at | **não** |
| `provisao_logs` | 0 | 24576 | created_at | **não** |
| `webhooks_logs` | 0 | 24576 | created_at | **não** |
| `descricoes_logradouro` | 0 | 24576 | created_at | **não** |
| `esocial_transmissao_logs` | 0 | 24576 | created_at | **não** |
| `logs_integracoes` | 0 | 24576 | created_at | **não** |
| `logs_sincronizacao` | 0 | 24576 | created_at | **não** |
| `log_envio_relatorios` | 0 | 24576 | created_at | **não** |
| `medidas_disciplinares_workflow_log` | 0 | 24576 | created_at | **não** |
| `ninebox_permissoes_homologacao` | 1 | 24576 | **(nenhuma)** | **não** |
| `fgts_digital_logs` | 0 | 24576 | created_at | **não** |
| `ponto_auditoria_fraude` | 0 | 24576 | created_at | **não** |
| `provisao_auditoria` | 0 | 24576 | created_at | **não** |
| `audit_log_unified_archive` | 0 | 24576 | **(nenhuma)** | **não** |
| `auditoria_acesso_bancario` | 0 | 16384 | created_at | **não** |
| `automacao_logs` | 0 | 16384 | created_at | **não** |
| `integracao_logs` | 0 | 16384 | created_at | **não** |
| `audit_log_unified_falhas` | -1 | 16384 | **(nenhuma)** | **não** |
| `bitrix24_sync_logs` | 0 | 16384 | created_at | **não** |
| `dp_audit_log` | 183 | 0 | created_at | **não** |

## Lista curta para a etapa 236 (maior risco primeiro)

Registro de acesso a dado pessoal sem retenção declarada, com volume relevante:

- `pii_access_logs` — 5617 linhas, 3588096 bytes
- `audit_log` — 1205 linhas, 1900544 bytes
- `auditoria_logs` — 566 linhas, 1007616 bytes
- `dp_audit_log_2026_07` — 59 linhas, 204800 bytes
- `ferias_audit_log` — 26 linhas, 188416 bytes
- `dp_audit_log_2026_08` — 31 linhas, 172032 bytes
- `dp_audit_log_2026_09` — 31 linhas, 172032 bytes
- `dp_audit_log_2026_10` — 31 linhas, 172032 bytes
- `dp_audit_log_2026_11` — 30 linhas, 172032 bytes
- `dp_audit_log_2026_12` — 1 linhas, 131072 bytes
- `premiacoes_auditoria` — 10 linhas, 106496 bytes
- `whatsapp_mensagens_logs` — 32 linhas, 98304 bytes
- `dp_audit_log_2027_02` — 0 linhas, 81920 bytes
- `dp_data_catalog` — 10 linhas, 81920 bytes
- `login_lockouts` — 7 linhas, 81920 bytes
- `dp_audit_log_2027_01` — 0 linhas, 81920 bytes
- `dp_audit_log_default` — 0 linhas, 81920 bytes
- `dp_audit_config` — 3 linhas, 65536 bytes
- `backup_logs` — 1 linhas, 65536 bytes

Sem `created_at` (precisam de coluna de data antes de entrar na purga):

- `audit_log_unified`
- `audit_log_unified_archive`
- `audit_log_unified_falhas`
- `backup_logs`
- `conformidade_ponto_logs`
- `dp_audit_config`
- `ferias_reconciliacao_logs`
- `ninebox_permissoes_homologacao`
