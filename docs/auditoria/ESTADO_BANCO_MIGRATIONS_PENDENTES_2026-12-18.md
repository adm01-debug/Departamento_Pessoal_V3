> **RETRATADO em 21/12/2026 — este laudo está errado, não use.**
> As 21 migrations que a PR #1648 carregava estão aplicadas em produção, e o lote
> `canonical-migrations.yml` fecha 50/50 versões presentes. Os dois erros de método:
> `GET /rest/v1/rpc/<nome>` devolve 404 mesmo quando a função existe (PostgREST só aceita
> `POST`), e funções `RETURNS trigger` não aparecem no OpenAPI. Verificação refeita em
> [`ESTADO_BANCO_MIGRATIONS_VERIFICADO_2026-12-21.md`](./ESTADO_BANCO_MIGRATIONS_VERIFICADO_2026-12-21.md).

# Laudo de estado do banco — migrations pendentes

Medido em produção (`frjbfeamybqsejlvmqbl`) via PostgREST, com a chave
`SUPABASE_SECRET_KEY`. Código `404` = objeto inexistente; `200`/`400` = existe.

## Objetos criados pelas migrations pendentes

| Objeto | Tipo | Estado em produção |
|---|---|---|
| `public.colaboradores_publicos` | view | **AUSENTE (404)** |
| `public.comissao_percentual_historico` | tabela | **AUSENTE (404)** |
| `public.evento_destinos` | tabela | existe (200) |

## Funções (RPC) das migrations pendentes

| Função | Estado |
|---|---|
| `autorizar_comissao_percentual` | **AUSENTE** |
| `colaboradores_publicar_evento` | **AUSENTE** |
| `comissao_percentual_vigente` | **AUSENTE** |
| `comissao_pode_ajustar` | **AUSENTE** |
| `dp_e_gestor_ou_rh` | **AUSENTE** |
| `eventos_finalizar` | **AUSENTE** |
| `eventos_publicar` | **AUSENTE** |
| `eventos_receber` | **AUSENTE** |
| `eventos_reenfileirar` | **AUSENTE** |
| `eventos_reenviar_janela` | **AUSENTE** |
| `eventos_reprocessar_entrada` | **AUSENTE** |
| `eventos_reservar_lote` | existe (200) |
| `eventos_status` | **AUSENTE** |
| `ferias_publicar_evento` | **AUSENTE** |
| `mcp_query_sql` | **AUSENTE** |
| `ponto_distancia_metros` | **AUSENTE** |
| `refresh_passivo_trabalhista` | existe (400 = argumentos) |
| `registrar_batida_ponto` | **AUSENTE** |
| `rpc_colaboradores_rh` | **AUSENTE** |
| `salvar_comissao_percentual` | **AUSENTE** |

**17 de 20 funções não existem.** Comissão por percentual, publicação de eventos,
geofence no servidor, batida de ponto transacional, leitura pública de colaboradores
e o RPC do MCP estão todos sem lastro no banco.

## Migrations pendentes (20 arquivos + 20 sidecars)

`20261207100000_indices_fks_sem_indice` até `20261216092000_user_empresas_rls_por_empresa`,
listadas na PR #1648. Nenhuma está na `main`.

Bloqueio de classe Regra 8: alteração de banco de produção exige disparo do job
canônico (`canonical-migrations.yml`, `mode=apply`,
`confirm_project_ref=frjbfeamybqsejlvmqbl`) pelo dono.