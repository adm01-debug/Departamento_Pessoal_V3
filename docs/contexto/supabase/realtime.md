# Realtime

## Publications

| publication | all tables | insert | update | delete | truncate |
|---|---|---|---|---|---|
| supabase_realtime | não | sim | sim | sim | sim |
| supabase_realtime_messages_publication | não | sim | não | não | não |

## Tabelas publicadas (Postgres Changes)

| publication | tabela | replica identity |
|---|---|---|
| supabase_realtime | public.afdt_divergencias | default |
| supabase_realtime | public.security_alerts | default |
| supabase_realtime_messages_publication | realtime.messages |  |

## Broadcast / Presence (policies em realtime.messages)

_nenhum_
