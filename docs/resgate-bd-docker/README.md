# Resgate de trabalho de agentes encontrado em bancos Docker orfaos

Estes arquivos **nao sao migrations** e **nao devem ser aplicados automaticamente**.
Cada `.sql` traz a definicao (DDL) de objetos que existiam em bancos de teste criados por agentes
(volumes Docker orfaos) e que **nao apareciam em nenhuma migration** deste repositorio nem de outro.

Foram preservados aqui para nao se perder nada antes da limpeza desses volumes. Muitos itens sao
sondas descartaveis (`dbg*`, `trg1`, `nova3`...). Outros podem ser trabalho real; revisar e, se for o
caso, transformar em migration propria.

Backup completo (esquema + dados logicos de todos os bancos auditados): `D:\Backups\docker-db-dumps-20261221`.

| Arquivo (hash do esquema) | Bancos que o continham | Objetos |
|---|---|---|
| `39867f244a24.sql` | 1 | FUNCTION:fn_double |
| `5f975ac4ba36.sql` | 1 | FUNCTION:registrar_batida_ponto_legado |
| `e5987e3c6f38.sql` | 1 | TRIGGER:trg_prevent_empty_empresa_despesas, TRIGGER:trg_audit_delete_documentos, TRIGGER:trg_prevent_empty_empresa_folhas_pagamento, TRIGGER:trg_prevent_empty_empresa_admissoes, TRIGGER:trg_audit_delete_ferias, TRIGGER:trg_audit_delete_beneficios, TRIGGER:trg_audit_delete_asos, TRIGGER:trg_prevent_empty_empresa_registros_ponto, TRIGGER:trg_audit_delete_historico_rescisoes, TRIGGER:trg_audit_delete_dependentes, TRIGGER:trg_audit_delete_folhas_pagamento, TRIGGER:trg_prevent_empty_empresa_colaboradores, TRIGGER:trg_audit_delete_contas_bancarias, TRIGGER:trg_audit_delete_despesas, TRIGGER:trg_prevent_empty_empresa_batidas_ponto |
