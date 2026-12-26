# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-26 23:28 UTC

- **functions** alterado (1): `public.comissao_pode_ajustar(_empresa_id uuid)`

## 2026-12-26 14:19 UTC

- **functions** alterado (7): `public.colaborador_contrato(c colaboradores)`, `public.comissao_pode_ajustar(_empresa_id uuid)`, `public.folha_do_colaborador(_folha_id uuid)`, `public.is_admin(_user_id uuid)`, `public.pode_gerir_pessoas(_empresa_id uuid)`, `public.pode_gerir_rh(_empresa_id uuid)`, `public.sou_o_colaborador(_colaborador_id uuid)`

## 2026-12-25 18:20 UTC

- **functions** alterado (4): `public.alert_stale_backup()`, `public.notificar_asos_vencendo()`, `public.notificar_backup_parado()`, `public.notificar_ferias_pagamento_d5()`

## 2026-12-25 01:05 UTC

- **colunas** adicionado (31): `public.contratos_produzidos.chave_negocio`, `public.contratos_produzidos.criado_em`, `public.contratos_produzidos.dono`, `public.contratos_produzidos.tipo`, `public.contratos_produzidos.versao`, `public.evento_fila_motivos.destino`, `public.evento_fila_motivos.mais_antiga`, `public.evento_fila_motivos.motivo`, `public.evento_fila_motivos.quantidade`, `public.evento_inbox_erros.erro`, `public.evento_inbox_erros.evento_id`, `public.evento_inbox_erros.primeiro_em`, `public.evento_inbox_erros.resolvido_em`, `public.evento_inbox_erros.tentativas`, `public.evento_inbox_erros.tipo`, `public.evento_inbox_erros.ultimo_em`, `public.evento_publicacao_falha.dados`, `public.evento_publicacao_falha.ids`, `public.evento_publicacao_falha.republicado_em`, `public.evento_publicacao_falha.versao`, `public.evento_rota_entrada.origem`, `public.evento_rota_entrada.testes_recebidos`, `public.evento_rota_entrada.ultimo_teste_recebido_em`, `public.evento_rota_saude.ativo`, `public.evento_rota_saude.destino`, `public.evento_rota_saude.situacao`, `public.evento_rota_saude.ultima_entrega_real_em`, `public.evento_rota_saude.ultimo_teste_em`, `public.evento_rota_saude.ultimo_teste_entregue_em`, `public.evento_rota_saude.ultimo_teste_erro`, `public.evento_rota_saude.ultimo_teste_status`
- **constraints** adicionado (5): `public.contratos_produzidos.contratos_produzidos_pkey`, `public.contratos_produzidos.contratos_produzidos_tipo_check`, `public.contratos_produzidos.contratos_produzidos_versao_check`, `public.evento_inbox_erros.evento_inbox_erros_evento_id_fkey`, `public.evento_inbox_erros.evento_inbox_erros_pkey`
- **functions** adicionado (9): `public.evento_inbox_ao_receber()`, `public.evento_inbox_processar(p_evento_id uuid, p_processar text)`, `public.eventos_cron_valido(p_token text)`, `public.eventos_destino_ativar(p_nome text, p_ativo boolean)`, `public.eventos_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean, p_max_tentativas integer)`, `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)`, `public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)`, `public.eventos_rota_testar(p_origem text, p_destino text)`, `public.eventos_segredo_destino(p_nome text)`
- **functions** removido (1): `public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)`
- **functions** alterado (6): `public.eventos_finalizar(p_evento_id uuid, p_destino text, p_ok boolean, p_erro text)`, `public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)`, `public.eventos_reenfileirar(p_evento_id uuid, p_destino text)`, `public.eventos_reenviar_janela(p_destino text, p_de timestamp with time zone, p_ate timestamp with time zone)`, `public.eventos_reprocessar_entrada(p_evento_id uuid)`, `public.eventos_reservar_lote(p_limite integer)`
- **grants** adicionado (10): `public.contratos_produzidos:dp_mcp_role`, `public.contratos_produzidos:service_role`, `public.evento_fila_motivos:dp_mcp_role`, `public.evento_fila_motivos:service_role`, `public.evento_inbox_erros:dp_mcp_role`, `public.evento_inbox_erros:service_role`, `public.evento_rota_entrada:dp_mcp_role`, `public.evento_rota_entrada:service_role`, `public.evento_rota_saude:dp_mcp_role`, `public.evento_rota_saude:service_role`
- **indexes** adicionado (5): `public.contratos_produzidos_pkey`, `public.evento_inbox_erros_abertos_idx`, `public.evento_inbox_erros_pkey`, `public.evento_publicacao_falha_aberta_idx`, `public.outbox_entregas_destino_idx`
- **lints** adicionado (5): `rls_no_policies:public.contratos_produzidos`, `rls_no_policies:public.evento_inbox_erros`, `view_security_definer:public.evento_fila_motivos`, `view_security_definer:public.evento_rota_entrada`, `view_security_definer:public.evento_rota_saude`
- **migrations** adicionado (1): `20261224200000_promo_eventos_kit_0201`
- **tabelas** adicionado (2): `public.contratos_produzidos`, `public.evento_inbox_erros`
- **triggers** adicionado (1): `public.evento_inbox.trg_evento_inbox_processar`
- **views** adicionado (3): `public.evento_fila_motivos`, `public.evento_rota_entrada`, `public.evento_rota_saude`
- **views** alterado (1): `public.evento_fila_saude`

## 2026-12-22 20:13 UTC

- Snapshot inicial.

