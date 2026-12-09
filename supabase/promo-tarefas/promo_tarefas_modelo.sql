-- =============================================================================
-- promo-tarefas — migration-MODELO (RB-003 · DD-88 · anexo de tarefas §2.2–2.3)
--
-- Cada sistema copia este arquivo para `supabase/migrations/<versão sem colisão>_promo_tarefas.sql`
-- na PR de adoção (a versão segue a regra de cada repositório). Não é aplicado
-- daqui: este repositório não tem banco.
--
-- Tabelas (9 do módulo + acesso_usuario): tarefas, tarefa_quadros, tarefa_colunas,
-- tarefa_checklist, tarefa_comentarios, tarefa_anexos, tarefa_eventos,
-- regras_tarefa, tarefa_inbox. GRANT + RLS + policy na mesma migration.
--
-- Quem é "eu": o colaborador do DP V3 ligado ao login (`acesso_usuario`,
-- desenho de acessos §4.5/§4.9). Conta inativa ou vencida = ninguém (corrige K5).
-- Nada é apagado: não há DELETE para o app (cancelar com motivo, RN-11).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Quem é o usuário logado no vocabulário do DP V3
-- -----------------------------------------------------------------------------
-- Cópia local por sistema, alimentada pelos eventos `colaborador.*` e
-- `acesso.provisionar|alterado|revogar` do DP (RB-006); até lá, carga manual
-- pela TI (service_role). Quando o componente `promo-acessos` existir, ele é o
-- dono desta tabela (mesmo nome e colunas: `create ... if not exists`).
create table if not exists public.acesso_usuario (
  colaborador_id  uuid primary key,              -- colaboradores.id do DP V3
  auth_user_id    uuid unique,                   -- auth.users.id deste sistema
  email           text not null,                 -- e-mail corporativo (login Google)
  ativo           boolean not null default true,
  valido_ate      timestamptz,                   -- null = sem prazo
  departamento_id text,                          -- taxonomia do DP V3 (Parte 4.0)
  chefe_id        uuid,                          -- colaborador_id do chefe imediato
  atualizado_em   timestamptz not null default now()
);
create index if not exists acesso_usuario_departamento_idx on public.acesso_usuario (departamento_id);
create index if not exists acesso_usuario_chefe_idx on public.acesso_usuario (chefe_id);

alter table public.acesso_usuario enable row level security;
revoke all on public.acesso_usuario from anon, authenticated;
grant select on public.acesso_usuario to authenticated;
grant all on public.acesso_usuario to service_role;
drop policy if exists acesso_usuario_ler_proprio on public.acesso_usuario;
create policy acesso_usuario_ler_proprio on public.acesso_usuario
  for select to authenticated using (auth_user_id = auth.uid());

-- auth.uid() → colaborador_id; NULL se a conta está inativa ou vencida.
create or replace function public.tarefas_meu_colaborador_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.colaborador_id
    from public.acesso_usuario u
   where u.auth_user_id = auth.uid()
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
$$;

-- Gancho de permissão das tarefas. Hoje: nível P (responsável ou criador),
-- o chefe imediato do responsável e a fila sem dono do meu departamento.
-- Visão de departamento inteiro / todos depende do NÍVEL DO PAPEL, que é do
-- `promo-acessos`: quando `acesso_pode(...)` existir, o corpo desta função passa
-- a ser `select public.acesso_pode('tarefa', p_acao, p_responsavel_id, p_criado_por_id, ...)`.
create or replace function public.tarefas_pode(
  p_acao text,
  p_responsavel_id uuid,
  p_criado_por_id uuid,
  p_time_id text
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_meu_dep text;
begin
  if v_eu is null then
    return false;                                   -- sem login, inativo ou vencido
  end if;
  if p_acao not in ('ler', 'editar', 'comentar') then
    return false;                                   -- outras ações nascem com o promo-acessos
  end if;
  if p_responsavel_id = v_eu or p_criado_por_id = v_eu then
    return true;                                    -- nível P
  end if;
  if p_responsavel_id is not null and exists (
       select 1 from public.acesso_usuario r
        where r.colaborador_id = p_responsavel_id and r.chefe_id = v_eu) then
    return true;                                    -- chefe imediato do responsável
  end if;
  if p_responsavel_id is null and p_time_id is not null then
    select u.departamento_id into v_meu_dep from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_dep is not null and v_meu_dep = p_time_id;  -- fila sem dono do meu time
  end if;
  return false;
end;
$$;

revoke all on function public.tarefas_meu_colaborador_id() from public, anon;
revoke all on function public.tarefas_pode(text, uuid, uuid, text) from public, anon;
grant execute on function public.tarefas_meu_colaborador_id() to authenticated, service_role;
grant execute on function public.tarefas_pode(text, uuid, uuid, text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 1. Quadros e colunas (cada coluna aponta para um dos 6 status padrão)
-- -----------------------------------------------------------------------------
create table if not exists public.tarefa_quadros (
  id         uuid primary key default gen_random_uuid(),
  sistema    text not null,
  time_id    text not null,
  nome       text not null,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

create table if not exists public.tarefa_colunas (
  id                uuid primary key default gen_random_uuid(),
  quadro_id         uuid not null references public.tarefa_quadros(id),
  nome              text not null,
  status            text not null check (status in ('backlog','todo','doing','waiting','done','cancelled')),
  posicao           int not null default 0,
  limite_cartoes    int check (limite_cartoes is null or limite_cartoes > 0),
  ativo             boolean not null default true
);
create index if not exists tarefa_colunas_quadro_idx on public.tarefa_colunas (quadro_id, posicao);

-- -----------------------------------------------------------------------------
-- 2. Regras gatilho → tarefa (§2.3). Dono: o sistema de destino.
-- -----------------------------------------------------------------------------
create table if not exists public.regras_tarefa (
  id                uuid primary key default gen_random_uuid(),
  sistema           text not null,                       -- o sistema dono (destino): 'finance', 'supply', ...
  nome              text not null,
  evento            text not null,                       -- ex.: 'pagamento.solicitado'
  -- lista simples [{campo, op, valor}] sobre `dados` do evento; sem código livre.
  -- op: eq, neq, gt, gte, lt, lte, in, existe
  condicao          jsonb not null default '[]'::jsonb check (jsonb_typeof(condicao) = 'array'),
  tipo              text not null,                       -- ex.: 'pagar_fornecedor'
  titulo_modelo     text not null,                       -- com marcadores {campo}
  descricao_modelo  text,
  time_id           text not null,
  quadro_id         uuid references public.tarefa_quadros(id),
  coluna_id         uuid references public.tarefa_colunas(id),
  -- {"tipo":"fixo","colaborador_id":...} | {"tipo":"campo","campo":"..."};
  -- papel/rodízio/carteira/alçada nascem com promo-acessos e Singu (tarefa fica na fila do time).
  responsavel       jsonb not null default '{"tipo":"fila"}'::jsonb,
  sla_horas_uteis   numeric check (sla_horas_uteis is null or sla_horas_uteis > 0),
  prazo_campo       text,                                -- campo de `dados` com o prazo (ISO)
  checklist_modelo  jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist_modelo) = 'array'),
  -- chave de negócio: modelo com marcadores (ex.: '{compra_id}:{parcela}'); sem ela, o evento_id.
  chave_negocio     text,
  conclusao         text not null default 'manual' check (conclusao in ('manual','por_evento','no_dono')),
  evento_conclusao  text,                                -- ex.: 'pagamento.efetuado'
  prioridade        text not null default 'medium' check (prioridade in ('low','medium','high','urgent')),
  campos_travados   text[] not null default '{}',
  ativa             boolean not null default true,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  check (conclusao <> 'por_evento' or evento_conclusao is not null),
  -- fechar por evento precisa achar a MESMA tarefa no 2º evento: só pela chave de negócio.
  check (evento_conclusao is null or chave_negocio is not null)
);
create index if not exists regras_tarefa_evento_idx on public.regras_tarefa (evento) where ativa;
create index if not exists regras_tarefa_conclusao_idx on public.regras_tarefa (evento_conclusao) where ativa;

-- -----------------------------------------------------------------------------
-- 3. A tarefa (§2.2)
-- -----------------------------------------------------------------------------
create table if not exists public.tarefas (
  id                  uuid primary key default gen_random_uuid(),
  sistema             text not null,
  tipo                text not null default 'avulsa',
  titulo              text not null check (length(btrim(titulo)) > 0),
  descricao           text,
  responsavel_id      uuid,                             -- colaborador do DP V3
  time_id             text,
  criado_por_id       uuid,                             -- null = criada por regra
  quadro_id           uuid references public.tarefa_quadros(id),
  coluna_id           uuid references public.tarefa_colunas(id),
  posicao             int not null default 0,
  status              text not null default 'todo'
                      check (status in ('backlog','todo','doing','waiting','done','cancelled')),
  motivo_espera       text,
  prioridade          text not null default 'medium' check (prioridade in ('low','medium','high','urgent')),
  etiquetas           text[] not null default '{}',
  prazo               timestamptz,
  sla_horas_uteis     numeric,
  lembrar_em          timestamptz,
  avisado_em          timestamptz,
  inicio_previsto     timestamptz,
  fim_previsto        timestamptz,
  recurso_id          uuid,
  origem_evento       text,
  origem_evento_id    uuid,
  ref_tipo            text,
  ref_id              uuid,
  pedido_id           uuid,
  item_id             uuid,
  os_id               uuid,
  compra_id           uuid,
  regra_id            uuid references public.regras_tarefa(id),
  tarefa_mae_sistema  text,
  tarefa_mae_id       uuid,
  conclusao           text not null default 'manual' check (conclusao in ('manual','por_evento','no_dono')),
  evento_conclusao    text,
  campos_travados     text[] not null default '{}',
  versao              bigint not null default 1,
  chave_idempotencia  text,
  motivo_cancelamento text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  iniciada_em         timestamptz,
  concluida_em        timestamptz,
  status_mudou_em     timestamptz not null default now(),
  check (status <> 'waiting' or length(btrim(coalesce(motivo_espera, ''))) > 0),
  check (fim_previsto is null or inicio_previsto is null or fim_previsto >= inicio_previsto)
);
-- Trava 2 contra duplicata: um fato de negócio = uma tarefa por regra.
create unique index if not exists tarefas_chave_idempotencia_uidx
  on public.tarefas (chave_idempotencia) where chave_idempotencia is not null;
create index if not exists tarefas_responsavel_idx on public.tarefas (responsavel_id, status);
create index if not exists tarefas_time_fila_idx on public.tarefas (time_id, status) where responsavel_id is null;
create index if not exists tarefas_quadro_idx on public.tarefas (quadro_id, coluna_id, posicao);
create index if not exists tarefas_regra_idx on public.tarefas (regra_id);

-- -----------------------------------------------------------------------------
-- 4. Tabelas ao lado
-- -----------------------------------------------------------------------------
create table if not exists public.tarefa_checklist (
  id           uuid primary key default gen_random_uuid(),
  tarefa_id    uuid not null references public.tarefas(id),
  item         text not null,
  obrigatorio  boolean not null default false,
  posicao      int not null default 0,
  feito        boolean not null default false,
  feito_por_id uuid,
  feito_em     timestamptz
);
create index if not exists tarefa_checklist_tarefa_idx on public.tarefa_checklist (tarefa_id, posicao);

create table if not exists public.tarefa_comentarios (
  id         uuid primary key default gen_random_uuid(),
  tarefa_id  uuid not null references public.tarefas(id),
  autor_id   uuid not null,                              -- colaborador do DP V3
  texto      text not null check (length(btrim(texto)) > 0),
  mencoes    uuid[] not null default '{}',
  criado_em  timestamptz not null default now()
);
create index if not exists tarefa_comentarios_tarefa_idx on public.tarefa_comentarios (tarefa_id, criado_em);

create table if not exists public.tarefa_anexos (
  id              uuid primary key default gen_random_uuid(),
  tarefa_id       uuid not null references public.tarefas(id),
  caminho         text not null,                         -- Storage do sistema dono
  tipo            text,
  hash_sha256     text,
  enviado_por_id  uuid not null,
  criado_em       timestamptz not null default now()
);
create index if not exists tarefa_anexos_tarefa_idx on public.tarefa_anexos (tarefa_id);

-- Histórico e fila de saída (para o "Minhas tarefas" do Zapp, §2.4), em ordem por `seq`.
create table if not exists public.tarefa_eventos (
  seq        bigint generated always as identity primary key,
  tarefa_id  uuid not null references public.tarefas(id),
  tipo       text not null,                              -- tarefa.criada | tarefa.atualizada | tarefa.concluida | ...
  versao     bigint not null,
  autor_id   uuid,                                       -- null = regra/evento
  dados      jsonb not null default '{}'::jsonb,
  criado_em  timestamptz not null default now()
);
create index if not exists tarefa_eventos_tarefa_idx on public.tarefa_eventos (tarefa_id, seq);

-- Trava 1 contra duplicata: cada evento recebido uma vez só.
create table if not exists public.tarefa_inbox (
  evento_id      uuid primary key,
  tipo           text not null,
  origem         text,
  dados          jsonb not null default '{}'::jsonb,
  recebido_em    timestamptz not null default now(),
  processado_em  timestamptz,
  resultado      jsonb
);

-- -----------------------------------------------------------------------------
-- 5. Gatilhos da tarefa: carimbos, versão, histórico e a trava de conclusão
-- -----------------------------------------------------------------------------
create or replace function public.tarefas_antes_de_gravar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- "Fechar por evento" só fecha quando o evento chega (ex.: pagamento.efetuado):
    -- ninguém marca feito à mão, nem admin, nem API. Só a função do inbox liga a chave.
    if new.status = 'done' and old.status <> 'done' and old.conclusao = 'por_evento'
       and coalesce(current_setting('promo_tarefas.via_evento', true), '') <> 'sim' then
      raise exception 'tarefa % só conclui pelo evento %', old.id, old.evento_conclusao
        using errcode = 'P0001', hint = 'conclusao_por_evento';
    end if;
    if new.status is distinct from old.status then
      new.status_mudou_em := now();
      if new.status = 'doing' and old.iniciada_em is null then new.iniciada_em := now(); end if;
      if new.status in ('done', 'cancelled') then
        new.concluida_em := coalesce(new.concluida_em, now());
        new.lembrar_em := null;
        new.avisado_em := null;
      elsif old.status in ('done', 'cancelled') then
        new.concluida_em := null;
      end if;
      if new.status <> 'waiting' then new.motivo_espera := null; end if;
    end if;
    new.versao := old.versao + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

-- Histórico gravado como dono (o app não escreve em tarefa_eventos direto).
create or replace function public.tarefas_registrar_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo text;
begin
  if tg_op = 'INSERT' then
    v_tipo := 'tarefa.criada';
  elsif new.status is distinct from old.status and new.status = 'done' then
    v_tipo := 'tarefa.concluida';
  elsif new.status is distinct from old.status and new.status = 'cancelled' then
    v_tipo := 'tarefa.cancelada';
  else
    v_tipo := 'tarefa.atualizada';
  end if;
  insert into public.tarefa_eventos (tarefa_id, tipo, versao, autor_id, dados)
  values (new.id, v_tipo, new.versao, public.tarefas_meu_colaborador_id(),
          jsonb_build_object('status', new.status, 'responsavel_id', new.responsavel_id, 'prazo', new.prazo));
  return new;
end;
$$;
revoke all on function public.tarefas_registrar_evento() from public, anon, authenticated;

drop trigger if exists tarefas_antes_de_gravar on public.tarefas;
create trigger tarefas_antes_de_gravar before update on public.tarefas
  for each row execute function public.tarefas_antes_de_gravar();
drop trigger if exists tarefas_registrar_evento on public.tarefas;
create trigger tarefas_registrar_evento after insert or update on public.tarefas
  for each row execute function public.tarefas_registrar_evento();

-- Item obrigatório pendente impede concluir.
create or replace function public.tarefas_conferir_checklist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Conclusão por evento (o fato já aconteceu lá fora) não é barrada: travar aqui
  -- faria o remetente reenviar para sempre. O checklist vale para quem fecha à mão.
  if coalesce(current_setting('promo_tarefas.via_evento', true), '') = 'sim' then
    return new;
  end if;
  if new.status = 'done' and old.status <> 'done' and exists (
       select 1 from public.tarefa_checklist c
        where c.tarefa_id = new.id and c.obrigatorio and not c.feito) then
    raise exception 'tarefa % tem item obrigatório pendente no checklist', new.id
      using errcode = 'P0001', hint = 'checklist_obrigatorio';
  end if;
  return new;
end;
$$;
revoke all on function public.tarefas_conferir_checklist() from public, anon, authenticated;
drop trigger if exists tarefas_conferir_checklist on public.tarefas;
create trigger tarefas_conferir_checklist before update on public.tarefas
  for each row execute function public.tarefas_conferir_checklist();

-- -----------------------------------------------------------------------------
-- 6. Funções de regra (puras) e o processamento do evento
-- -----------------------------------------------------------------------------
-- Valor de `dados` por caminho com pontos ('fornecedor.nome').
create or replace function public.tarefas_valor(p_dados jsonb, p_campo text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select p_dados #> string_to_array(p_campo, '.')
$$;

-- Troca {campo} pelo valor em `dados` (texto); marcador sem valor vira vazio.
create or replace function public.tarefas_preencher_modelo(p_modelo text, p_dados jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_saida text := p_modelo;
  v_marcador text;
  v_valor jsonb;
begin
  if p_modelo is null then return null; end if;
  for v_marcador in select distinct m[1] from regexp_matches(p_modelo, '\{([A-Za-z0-9_.]+)\}', 'g') as m loop
    v_valor := public.tarefas_valor(p_dados, v_marcador);
    v_saida := replace(v_saida, '{' || v_marcador || '}',
                       coalesce(case jsonb_typeof(v_valor) when 'string' then v_valor #>> '{}' else v_valor::text end, ''));
  end loop;
  return v_saida;
end;
$$;

-- Condição da regra: todas as linhas precisam valer (E lógico).
create or replace function public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  c jsonb;
  v jsonb;
  esperado jsonb;
  op text;
begin
  for c in select * from jsonb_array_elements(coalesce(p_condicao, '[]'::jsonb)) loop
    op := c->>'op';
    v := public.tarefas_valor(p_dados, c->>'campo');
    esperado := c->'valor';
    if op = 'existe' then
      if v is null or v = 'null'::jsonb then return false; end if;
      continue;
    end if;
    if v is null or v = 'null'::jsonb then return false; end if;
    if op = 'eq' then
      if v <> esperado then return false; end if;
    elsif op = 'neq' then
      if v = esperado then return false; end if;
    elsif op = 'in' then
      if not (jsonb_typeof(esperado) = 'array' and esperado @> jsonb_build_array(v)) then return false; end if;
    elsif op in ('gt', 'gte', 'lt', 'lte') then
      if jsonb_typeof(v) <> 'number' or jsonb_typeof(esperado) <> 'number' then return false; end if;
      if (op = 'gt'  and not (v::numeric >  esperado::numeric))
      or (op = 'gte' and not (v::numeric >= esperado::numeric))
      or (op = 'lt'  and not (v::numeric <  esperado::numeric))
      or (op = 'lte' and not (v::numeric <= esperado::numeric)) then
        return false;
      end if;
    else
      raise exception 'operador de condição desconhecido: %', op using errcode = '22023';
    end if;
  end loop;
  return true;
end;
$$;

-- Recebe um evento da malha e cria/conclui tarefas pelas regras ativas.
-- Chamada só pela edge `tarefas-inbox` (service_role), depois de conferir a assinatura.
create or replace function public.tarefas_processar_evento(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_dados jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.regras_tarefa%rowtype;
  v_chave text;
  v_id uuid;
  v_resp uuid;
  v_prazo timestamptz;
  v_criadas uuid[] := '{}';
  v_concluidas uuid[] := '{}';
  v_resultado jsonb;
begin
  if p_evento_id is null or coalesce(btrim(p_tipo), '') = '' then
    raise exception 'evento sem evento_id ou tipo' using errcode = '22023';
  end if;

  -- Trava 1: o mesmo evento_id só entra uma vez (repetido = nada a fazer).
  insert into public.tarefa_inbox (evento_id, tipo, origem, dados)
  values (p_evento_id, p_tipo, p_origem, coalesce(p_dados, '{}'::jsonb))
  on conflict (evento_id) do nothing;
  if not found then
    return jsonb_build_object('repetido', true, 'criadas', '[]'::jsonb, 'concluidas', '[]'::jsonb);
  end if;

  -- Criar
  for r in select * from public.regras_tarefa where ativa and evento = p_tipo order by criado_em, id loop
    continue when not public.tarefas_avaliar_condicao(r.condicao, p_dados);
    v_chave := r.id::text || ':' || coalesce(nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), ''), p_evento_id::text);
    v_resp := case r.responsavel->>'tipo'
                when 'fixo'  then nullif(r.responsavel->>'colaborador_id', '')::uuid
                when 'campo' then nullif(public.tarefas_valor(p_dados, r.responsavel->>'campo') #>> '{}', '')::uuid
                else null                                   -- fila do time
              end;
    v_prazo := case when r.prazo_campo is not null
                    then nullif(public.tarefas_valor(p_dados, r.prazo_campo) #>> '{}', '')::timestamptz
                    else null end;                         -- prazo em horas úteis: RB-005 (DP V3)

    -- Trava 2: mesma chave de negócio por regra = mesma tarefa.
    insert into public.tarefas (
      sistema, tipo, titulo, descricao, responsavel_id, time_id, quadro_id, coluna_id,
      status, prioridade, prazo, sla_horas_uteis, origem_evento, origem_evento_id,
      ref_tipo, ref_id, pedido_id, item_id, os_id, compra_id,
      regra_id, conclusao, evento_conclusao, campos_travados, chave_idempotencia
    ) values (
      r.sistema, r.tipo,
      public.tarefas_preencher_modelo(r.titulo_modelo, p_dados),
      public.tarefas_preencher_modelo(r.descricao_modelo, p_dados),
      v_resp, r.time_id, r.quadro_id, r.coluna_id,
      coalesce((select c.status from public.tarefa_colunas c where c.id = r.coluna_id), 'todo'),
      r.prioridade, v_prazo, r.sla_horas_uteis, p_tipo, p_evento_id,
      p_dados->>'ref_tipo',
      nullif(p_dados->>'ref_id', '')::uuid, nullif(p_dados->>'pedido_id', '')::uuid,
      nullif(p_dados->>'item_id', '')::uuid, nullif(p_dados->>'os_id', '')::uuid,
      nullif(p_dados->>'compra_id', '')::uuid,
      r.id, r.conclusao, r.evento_conclusao, r.campos_travados, v_chave
    )
    on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
    returning id into v_id;

    if v_id is not null then
      insert into public.tarefa_checklist (tarefa_id, item, obrigatorio, posicao)
      select v_id, i->>'item', coalesce((i->>'obrigatorio')::boolean, false), (ord - 1)::int
        from jsonb_array_elements(r.checklist_modelo) with ordinality as t(i, ord);
      v_criadas := v_criadas || v_id;
    end if;
  end loop;

  -- Concluir (trava 3: tarefa já concluída ignora o evento repetido do mesmo fato).
  perform set_config('promo_tarefas.via_evento', 'sim', true);
  for r in select * from public.regras_tarefa where ativa and evento_conclusao = p_tipo loop
    v_chave := nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), '');
    continue when v_chave is null;
    v_chave := r.id::text || ':' || v_chave;
    for v_id in
      update public.tarefas t
         set status = 'done'
       where t.regra_id = r.id
         and t.chave_idempotencia = v_chave
         and t.status not in ('done', 'cancelled')
      returning t.id
    loop
      v_concluidas := v_concluidas || v_id;
    end loop;
  end loop;
  perform set_config('promo_tarefas.via_evento', '', true);

  v_resultado := jsonb_build_object('repetido', false,
                                    'criadas', to_jsonb(v_criadas),
                                    'concluidas', to_jsonb(v_concluidas));
  update public.tarefa_inbox set processado_em = now(), resultado = v_resultado where evento_id = p_evento_id;
  return v_resultado;
end;
$$;
revoke all on function public.tarefas_processar_evento(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.tarefas_processar_evento(uuid, text, text, jsonb) to service_role;

-- Atualização vinda de fora (edge `tarefas-api`, ex.: "Minhas tarefas" do Zapp, §2.4):
-- confere a versão (quem tem a versão velha perde: 409) e os campos travados.
create or replace function public.tarefas_api_atualizar(
  p_tarefa_id uuid,
  p_versao bigint,
  p_patch jsonb,
  p_autor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tarefas%rowtype;
  v_permitidos constant text[] := array['status','motivo_espera','prioridade','prazo','lembrar_em','descricao','titulo','posicao'];
  k text;
begin
  select * into t from public.tarefas where id = p_tarefa_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'nao_encontrada');
  end if;
  if t.versao <> p_versao then
    return jsonb_build_object('ok', false, 'erro', 'versao_desatualizada', 'versao', t.versao);
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (v_permitidos)) then
      return jsonb_build_object('ok', false, 'erro', 'campo_nao_permitido', 'campo', k);
    end if;
    if k = any (t.campos_travados) then
      return jsonb_build_object('ok', false, 'erro', 'campo_travado', 'campo', k);
    end if;
  end loop;

  update public.tarefas set
    status        = coalesce(p_patch->>'status', status),
    motivo_espera = case when p_patch ? 'motivo_espera' then p_patch->>'motivo_espera' else motivo_espera end,
    prioridade    = coalesce(p_patch->>'prioridade', prioridade),
    prazo         = case when p_patch ? 'prazo' then (p_patch->>'prazo')::timestamptz else prazo end,
    lembrar_em    = case when p_patch ? 'lembrar_em' then (p_patch->>'lembrar_em')::timestamptz else lembrar_em end,
    descricao     = case when p_patch ? 'descricao' then p_patch->>'descricao' else descricao end,
    titulo        = coalesce(p_patch->>'titulo', titulo),
    posicao       = coalesce((p_patch->>'posicao')::int, posicao)
  where id = p_tarefa_id
  returning * into t;

  update public.tarefa_eventos set autor_id = p_autor_id
   where tarefa_id = p_tarefa_id and versao = t.versao and autor_id is null;
  return jsonb_build_object('ok', true, 'versao', t.versao);
end;
$$;
revoke all on function public.tarefas_api_atualizar(uuid, bigint, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.tarefas_api_atualizar(uuid, bigint, jsonb, uuid) to service_role;

-- Leitura para outro sistema (edge `tarefas-api`): tarefas do colaborador
-- (abertas + fechadas nos últimos 30 dias) e o histórico depois de `p_desde_seq`.
create or replace function public.tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint default 0)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'tarefas', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.prazo nulls last, t.created_at)
        from public.tarefas t
       where t.responsavel_id = p_responsavel_id
         and (t.status not in ('done', 'cancelled') or t.updated_at > now() - interval '30 days')
    ), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.seq)
        from (select ev.* from public.tarefa_eventos ev
                join public.tarefas t on t.id = ev.tarefa_id
               where t.responsavel_id = p_responsavel_id and ev.seq > coalesce(p_desde_seq, 0)
               order by ev.seq limit 500) e
    ), '[]'::jsonb),
    'ultimo_seq', (select coalesce(max(ev.seq), 0) from public.tarefa_eventos ev)
  )
$$;
revoke all on function public.tarefas_api_listar(uuid, bigint) from public, anon, authenticated;
grant execute on function public.tarefas_api_listar(uuid, bigint) to service_role;

-- -----------------------------------------------------------------------------
-- 7. GRANT + RLS + policy (nada de DELETE para o app; anon não vê nada)
-- -----------------------------------------------------------------------------
alter table public.tarefa_quadros     enable row level security;
alter table public.tarefa_colunas     enable row level security;
alter table public.regras_tarefa      enable row level security;
alter table public.tarefas            enable row level security;
alter table public.tarefa_checklist   enable row level security;
alter table public.tarefa_comentarios enable row level security;
alter table public.tarefa_anexos      enable row level security;
alter table public.tarefa_eventos     enable row level security;
alter table public.tarefa_inbox       enable row level security;

revoke all on public.tarefa_quadros, public.tarefa_colunas, public.regras_tarefa, public.tarefas,
              public.tarefa_checklist, public.tarefa_comentarios, public.tarefa_anexos,
              public.tarefa_eventos, public.tarefa_inbox
  from anon, authenticated;
grant all on public.tarefa_quadros, public.tarefa_colunas, public.regras_tarefa, public.tarefas,
             public.tarefa_checklist, public.tarefa_comentarios, public.tarefa_anexos,
             public.tarefa_eventos, public.tarefa_inbox
  to service_role;

-- Configuração (quadros, colunas, regras): qualquer colaborador ativo lê;
-- mudar é do coordenador do time pela ação "Robôs/Configurar" do promo-acessos (por enquanto, TI via service_role).
grant select on public.tarefa_quadros, public.tarefa_colunas, public.regras_tarefa to authenticated;
drop policy if exists tarefa_quadros_ler on public.tarefa_quadros;
create policy tarefa_quadros_ler on public.tarefa_quadros
  for select to authenticated using (public.tarefas_meu_colaborador_id() is not null);
drop policy if exists tarefa_colunas_ler on public.tarefa_colunas;
create policy tarefa_colunas_ler on public.tarefa_colunas
  for select to authenticated using (public.tarefas_meu_colaborador_id() is not null);
drop policy if exists regras_tarefa_ler on public.regras_tarefa;
create policy regras_tarefa_ler on public.regras_tarefa
  for select to authenticated using (public.tarefas_meu_colaborador_id() is not null);

-- Tarefas: o app grava só as colunas de trabalho; origem, chave, regra, conclusão,
-- travas e versão são da regra/gatilho.
grant select on public.tarefas to authenticated;
grant insert (sistema, tipo, titulo, descricao, responsavel_id, time_id, criado_por_id, quadro_id, coluna_id,
              posicao, status, motivo_espera, prioridade, etiquetas, prazo, lembrar_em, inicio_previsto,
              fim_previsto, recurso_id, ref_tipo, ref_id, pedido_id, item_id, os_id, compra_id)
  on public.tarefas to authenticated;
drop policy if exists tarefas_ler on public.tarefas;
create policy tarefas_ler on public.tarefas
  for select to authenticated
  using (public.tarefas_pode('ler', responsavel_id, criado_por_id, time_id));
drop policy if exists tarefas_criar on public.tarefas;
create policy tarefas_criar on public.tarefas
  for insert to authenticated
  with check (
    criado_por_id = public.tarefas_meu_colaborador_id()
    and regra_id is null and chave_idempotencia is null and conclusao = 'manual'
  );
drop policy if exists tarefas_editar on public.tarefas;
create policy tarefas_editar on public.tarefas
  for update to authenticated
  using (public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id))
  with check (public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id));

grant update (titulo, descricao, responsavel_id, quadro_id, coluna_id, posicao, status, motivo_espera,
              prioridade, etiquetas, prazo, lembrar_em, avisado_em, inicio_previsto, fim_previsto,
              recurso_id, motivo_cancelamento)
  on public.tarefas to authenticated;

-- Checklist, comentários e anexos seguem a tarefa.
create or replace function public.tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public.tarefas_pode(p_acao, t.responsavel_id, t.criado_por_id, t.time_id)
      from public.tarefas t where t.id = p_tarefa_id), false)
$$;
revoke all on function public.tarefas_pode_na_tarefa(text, uuid) from public, anon;
grant execute on function public.tarefas_pode_na_tarefa(text, uuid) to authenticated, service_role;

grant select, insert on public.tarefa_checklist to authenticated;
grant update (feito, feito_por_id, feito_em, item, posicao) on public.tarefa_checklist to authenticated;
drop policy if exists tarefa_checklist_ler on public.tarefa_checklist;
create policy tarefa_checklist_ler on public.tarefa_checklist
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));
drop policy if exists tarefa_checklist_criar on public.tarefa_checklist;
create policy tarefa_checklist_criar on public.tarefa_checklist
  for insert to authenticated with check (public.tarefas_pode_na_tarefa('editar', tarefa_id));
drop policy if exists tarefa_checklist_editar on public.tarefa_checklist;
create policy tarefa_checklist_editar on public.tarefa_checklist
  for update to authenticated
  using (public.tarefas_pode_na_tarefa('editar', tarefa_id))
  with check (public.tarefas_pode_na_tarefa('editar', tarefa_id)
              and (feito_por_id is null or feito_por_id = public.tarefas_meu_colaborador_id()));

grant select, insert on public.tarefa_comentarios to authenticated;
drop policy if exists tarefa_comentarios_ler on public.tarefa_comentarios;
create policy tarefa_comentarios_ler on public.tarefa_comentarios
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));
drop policy if exists tarefa_comentarios_criar on public.tarefa_comentarios;
create policy tarefa_comentarios_criar on public.tarefa_comentarios
  for insert to authenticated
  with check (autor_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('comentar', tarefa_id));

grant select, insert on public.tarefa_anexos to authenticated;
drop policy if exists tarefa_anexos_ler on public.tarefa_anexos;
create policy tarefa_anexos_ler on public.tarefa_anexos
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));
drop policy if exists tarefa_anexos_criar on public.tarefa_anexos;
create policy tarefa_anexos_criar on public.tarefa_anexos
  for insert to authenticated
  with check (enviado_por_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('editar', tarefa_id));

-- Histórico: só leitura para quem vê a tarefa (escrita pelo gatilho).
grant select on public.tarefa_eventos to authenticated;
drop policy if exists tarefa_eventos_ler on public.tarefa_eventos;
create policy tarefa_eventos_ler on public.tarefa_eventos
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));

-- tarefa_inbox: sem policy para authenticated/anon (só service_role, que ignora RLS).
