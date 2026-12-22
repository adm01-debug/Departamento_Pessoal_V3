# Resgate de trabalho de agentes encontrado em bancos Docker orfaos

Estes arquivos **nao sao migrations** e **nao devem ser aplicados automaticamente**.
Cada `.sql` traz a definicao (DDL) de objetos que existiam em bancos de teste criados por agentes
(volumes Docker orfaos) e que **nao apareciam em nenhuma migration** deste repositorio nem de outro.

Foram preservados aqui para nao se perder nada antes da limpeza desses volumes. Muitos itens sao
sondas descartaveis (`dbg*`, `trg1`, `nova3`...). Outros podem ser trabalho real; revisar e, se for o
caso, transformar em migration propria.

| Arquivo (hash do esquema) | Bancos que o continham | Objetos                                                                                                                         |
| ------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `0e8ae4418ef3.sql`        | 1                      | POLICY:ferias_tenant_isol                                                                                                       |
| `39867f244a24.sql`        | 1                      | FUNCTION:fn_double                                                                                                              |
| `5f975ac4ba36.sql`        | 1                      | FUNCTION:registrar_batida_ponto_legado                                                                                          |
| `e5987e3c6f38.sql`        | 1                      | TRIGGER:trg_prevent_empty_empresa_* (6) e trg_audit_delete_* (10) — recriados em migration propria         |

Revisao de 22/12/2026 (item por item, com evidencia no repositorio):

- `0e8ae4418ef3.sql` (POLICY `ferias_tenant_isol`) — **aplicado** como migration
  `supabase/migrations/20261222121000_rls_ferias_tenant_isolamento.sql` (+ `.verify.sql`): `public.ferias`
  estava liberada a `authenticated` por uma policy `FOR ALL USING (true)`.
- `5f975ac4ba36.sql` (`registrar_batida_ponto_legado`) — copia primitiva de `public.registrar_batida_ponto`, hoje
  endurecida por `20261215180000_ponto_geofence_no_servidor.sql`. Sem chamador no codigo: NAO aplicado.
- `39867f244a24.sql` (`fn_double`) — sonda sobre tabela `usuarios` inexistente: NAO aplicado.
- `e5987e3c6f38.sql` (15 triggers) — **aplicado** (idempotente) como migration
  `supabase/migrations/20261222153000_rls_audit_delete_triggers_tenants.sql` (+ `.verify.sql`). As migrations
  `20260719170000_security_indexes_constraints.sql` e `20260719190000_audit_delete_trigger.sql` criam os
  mesmos gatilhos, mas dentro de um `DO` com `EXCEPTION` por tabela — o loop esconde a falha e nao ha garantia
  de que o gatilho exista no banco. Sem `trg_audit_delete_*`, um DELETE em `ferias`, `asos`, `dependentes`,
  `documentos`, `beneficios`, `despesas`, `contas_bancarias`, `historico_rescisoes` ou `folhas_pagamento`
  nao deixa rastro (exigencia LGPD); sem `trg_prevent_empty_empresa_*`, um `empresa_id = ''` passa. O
  `.verify.sql` exige os 16 gatilhos presentes em `public`.
