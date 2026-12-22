# Realtime

## Publications

| publication | all tables | insert | update | delete | truncate |
|---|---|---|---|---|---|
| supabase_realtime | não | sim | sim | sim | sim |
| supabase_realtime_messages_publication | não | sim | não | não | não |

## Tabelas publicadas (Postgres Changes)

| publication | tabela | replica identity |
|---|---|---|
| supabase_realtime | public.admissoes | full |
| supabase_realtime | public.afastamentos | full |
| supabase_realtime | public.afdt_divergencias | default |
| supabase_realtime | public.audit_log | full |
| supabase_realtime | public.colaboradores | full |
| supabase_realtime | public.comunicados | full |
| supabase_realtime | public.desligamentos | full |
| supabase_realtime | public.ferias | full |
| supabase_realtime | public.folhas_pagamento | full |
| supabase_realtime | public.notificacoes | full |
| supabase_realtime | public.registros_ponto | full |
| supabase_realtime | public.security_alerts | default |
| supabase_realtime | public.solicitacoes_ajuste_ponto | full |
| supabase_realtime_messages_publication | realtime.messages |  |

## Broadcast / Presence (policies em realtime.messages)

_nenhum_
