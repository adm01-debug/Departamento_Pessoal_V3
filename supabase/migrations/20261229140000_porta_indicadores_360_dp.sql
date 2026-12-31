-- E313 · porta `indicadores-360` do Departamento Pessoal (decisão do dono Q70, 23/12/2026; contrato versão 1.7).
--
-- O painel 360 lê cada sistema dono por esta porta, em intervalo fixo, e não recalcula conta de outro sistema.
-- Modelo publicado aos donos: Promo_360_V1/docs/contratos/indicadores-360/_modelo.md.
-- Pedido ao DP: Promo_360_V1/docs/plano/PEDIDOS-AOS-DONOS.md, etapas 112, 113, 114 e 237.
--
-- Regras que a função respeita:
--   * devolve indicador JA CALCULADO, lido do banco de agora. Nenhuma view materializada: elas so mudam quando
--     alguem pede a troca, e um numero velho no painel de hoje seria pior que numero nenhum.
--   * sem dado -> o item NAO vai na resposta. Nunca zero no lugar de "sem dado".
--   * so vale o que aconteceu a partir da data de estreia (Q51, Q55).
--   * sem dado pessoal alem da chave do colaborador: nada de nome, CPF, telefone, e-mail, salario ou motivo de saude.
--   * todo item e total do sistema ou detalhado por setor: o total nao e a soma dos setores, e a conta feita no
--     conjunto de todas as pessoas (quem esta sem setor tambem conta).
--   * a empresa da chave e um recorte opcional: relatorio de linha unica (empresa unica). Se a tabela de chaves
--     nao estiver ligada a empresas, o campo fica NULL e a porta devolve o DP inteiro.
--
-- A chave de leitura fica no cabecalho `X-Indicadores-Chave` (porta atras da borda do Supabase, que ja usa
-- `Authorization`). A tabela guarda so o hash sha256; o valor em claro fica no Vault de quem consome.
-- Chave ausente, revogada ou vencida -> 42501, que a borda entrega como 401.
--
-- Verificacao: 20261229140000_porta_indicadores_360_dp.verify.sql · Reversao: supabase/rollback/20261229140000_porta_indicadores_360_dp_rollback.sql

create extension if not exists pgcrypto with schema extensions;

-- 1. CHAVES DE LEITURA ---------------------------------------------------------
create table if not exists public.indicadores_360_chaves (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  empresa_id uuid,
  chave_hash text not null unique,
  ativo boolean not null default true,
  expira_em timestamptz,
  criado_em timestamptz not null default now()
);
comment on table public.indicadores_360_chaves is
  'Chaves de leitura da porta indicadores-360 (Q70). Uma por consumidor; guarda so o hash sha256 do valor.';

alter table public.indicadores_360_chaves enable row level security;
-- Ninguem le esta tabela por PostgREST: a funcao SECURITY DEFINER e a unica porta.
revoke all on table public.indicadores_360_chaves from anon, authenticated;
do $$ begin
  if to_regrole('service_role') is not null then
    grant select, insert, update, delete on table public.indicadores_360_chaves to service_role;
  end if;
end $$;

-- 2. UMA LINHA DO PAYLOAD (`item.dp`) ------------------------------------------
-- Evita repetir sete campos em cada item: recorte completo, periodo fechado e referencia que abre no DP.
create or replace function public.indicadores_360_dp_item(
  p_codigo text, p_setor text, p_tipo text, p_inicio date, p_fim date,
  p_valor numeric, p_unidade text, p_n_amostra bigint, p_referencia text
) returns jsonb
language sql
immutable
set search_path = pg_catalog, public, pg_temp
as $fn$
  select jsonb_build_object(
    'codigo', p_codigo,
    'recorte', jsonb_build_object('empresa', null, 'setor', p_setor, 'pessoa', null,
                                  'cliente', null, 'ramo', null, 'produto', null),
    'periodo', jsonb_build_object('tipo', p_tipo, 'inicio', to_char(p_inicio, 'YYYY-MM-DD'), 'fim', to_char(p_fim, 'YYYY-MM-DD')),
    'valor', p_valor,
    'unidade', p_unidade,
    'n_amostra', p_n_amostra,
    'referencia_abrir', p_referencia
  );
$fn$;
comment on function public.indicadores_360_dp_item(text, text, text, date, date, numeric, text, bigint, text) is
  'Uma linha do payload da porta indicadores-360. Uso interno da funcao da porta.';
revoke all on function public.indicadores_360_dp_item(text, text, text, date, date, numeric, text, bigint, text) from public;

-- 3. O CADASTRO DO DP, NO MESMO FORMATO -------------------------------------------------------
-- Bloco `cadastros` (contrato 1.4): o mesmo `chave` dos itens. Sem nome de exibicao nao vira cadastro.
create or replace function public.indicadores_360_dp_cadastros(p_empresa_id uuid, p_situacao_ativa text[])
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $fn$
  with dep as (
    select d.id, d.nome
      from public.departamentos d
     where p_empresa_id is null or d.empresa_id = p_empresa_id
  ),
  pes as (
    select c.id, c.nome, c.nome_completo, c.departamento, c.cargo, c.unidade,
           coalesce(c.supervisor_id, c.gestor_id) as chefe
      from public.colaboradores c
     where (p_empresa_id is null or c.empresa_id = p_empresa_id)
       and c.status::text = any (p_situacao_ativa)
  )
  select jsonb_build_object(
    'setores', coalesce((
      select jsonb_agg(jsonb_build_object('chave', d.id::text, 'nome', left(btrim(d.nome), 120), 'ativo', true) order by d.nome)
        from dep d
       where d.nome is not null and btrim(d.nome) <> ''), '[]'::jsonb),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'chave', p.id::text,
               'nome', left(btrim(coalesce(nullif(btrim(p.nome), ''), p.nome_completo)), 120),
               'setor', (select d.id::text from dep d where d.nome = p.departamento limit 1),
               'cargo', left(btrim(p.cargo), 120),
               'unidade', left(btrim(p.unidade), 120),
               'chefe', p.chefe::text,
               'situacao', 'ativo') order by p.nome)
        from pes p
       where coalesce(nullif(btrim(p.nome), ''), p.nome_completo) is not null), '[]'::jsonb)
  );
$fn$;
comment on function public.indicadores_360_dp_cadastros(uuid, text[]) is
  'Bloco cadastros da porta: setores e pessoas com a chave que os itens usam (id do DP). Nada de CPF, e-mail ou foto.';
revoke all on function public.indicadores_360_dp_cadastros(uuid, text[]) from public;

-- 4. A PORTA ---------------------------------------------------------------------------------
create or replace function public.indicadores_360_dp(p_chave text)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  -- Data de estreia (Q55): antes dela o dado ainda nao e real e nao entra na conta.
  c_estreia constant date := date '2027-01-05';
  -- Quem conta como pessoa do quadro: afastada e de ferias continua empregada; admissao em curso tambem.
  c_quadro constant text[] := array['ativo', 'ferias', 'afastado', 'admissao'];
  c_site constant text := 'https://departamento-pessoal-v3.vercel.app';
  v_empresa uuid;
  v_chave_ok boolean := false;
  v_itens jsonb := '[]'::jsonb;
  v_agora timestamptz := now();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_inicio_mes date;
  v_fim_mes date;
  v_inicio_12m date;
  v_ini date;
  v_total bigint;
  v_valor numeric;
  v_n bigint;
  v_rec record;
begin
  -- ---- 1. autenticacao da chave ----
  select c.empresa_id, true into v_empresa, v_chave_ok
    from public.indicadores_360_chaves c
   where c.chave_hash = encode(extensions.digest(coalesce(p_chave, ''), 'sha256'), 'hex')
     and c.ativo
     and (c.expira_em is null or c.expira_em > v_agora)
   limit 1;

  -- Select sem linha zera a variavel: NULL nao pode passar por chave valida, por isso "is not true".
  if v_chave_ok is not true then
    raise exception 'chave invalida para indicadores-360' using errcode = '42501';
  end if;

  -- Sem empresa na chave, o DP inteiro; com empresa, so ela.
  v_inicio_mes := date_trunc('month', v_hoje)::date;
  v_fim_mes := (date_trunc('month', v_hoje) + interval '1 month - 1 day')::date;
  v_inicio_12m := (v_hoje - interval '12 months')::date;
  v_ini := greatest(v_inicio_mes, c_estreia);

  if v_hoje >= c_estreia then
    -- ---- 2. P10.F2.I01 quadro de pessoal: ativos hoje, admissoes e desligamentos do mes ----
    select count(*) into v_total
      from public.colaboradores c
     where c.status::text = any (c_quadro) and (v_empresa is null or c.empresa_id = v_empresa);
    if v_total > 0 then
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F2.I01', null, 'agora', v_ini, v_hoje,
        v_total, 'pessoas', v_total, c_site || '/colaboradores');
    end if;

    select count(*) into v_n
      from public.colaboradores c
     where c.data_admissao between v_ini and v_hoje
       and (v_empresa is null or c.empresa_id = v_empresa);
    if v_n > 0 then
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F2.I01', null, 'mes', v_ini, v_fim_mes,
        v_n, 'admissoes', v_n, c_site || '/colaboradores?filtro=admitidos');
    end if;

    select count(*) into v_n
      from public.colaboradores c
     where coalesce(c.data_demissao, c.data_desligamento) between v_ini and v_hoje
       and (v_empresa is null or c.empresa_id = v_empresa);
    if v_n > 0 then
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F2.I01', null, 'mes', v_ini, v_fim_mes,
        v_n, 'desligamentos', v_n, c_site || '/colaboradores?filtro=desligados');
    end if;

    for v_rec in
      select c.departamento as setor, count(*) as qtd
        from public.colaboradores c
       where c.status::text = any (c_quadro) and (v_empresa is null or c.empresa_id = v_empresa)
         and nullif(btrim(c.departamento), '') is not null
       group by 1
    loop
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F2.I01', v_rec.setor, 'agora', v_ini, v_hoje,
        v_rec.qtd, 'pessoas', v_rec.qtd, c_site || '/colaboradores');
    end loop;

    -- ---- 3. P10.F2.I06 rotatividade: desligamentos do ano sobre o quadro medio ----
    select count(*) into v_total
      from public.colaboradores c
     where coalesce(c.data_demissao, c.data_desligamento) between v_inicio_12m and v_hoje
       and (v_empresa is null or c.empresa_id = v_empresa);
    select avg(saldo) into v_valor
      from (
        select (select count(*)
                  from public.colaboradores c
                 where c.data_admissao is not null and c.data_admissao <= m.dia
                   and (coalesce(c.data_demissao, c.data_desligamento) is null or coalesce(c.data_demissao, c.data_desligamento) > m.dia)
                   and (v_empresa is null or c.empresa_id = v_empresa))::numeric as saldo
          from (select generate_series(date_trunc('month', v_inicio_12m)::date, date_trunc('month', v_hoje)::date, interval '1 month')::date as dia) m
      ) y;
    if v_total > 0 and coalesce(v_valor, 0) > 0 then
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F2.I06', null, 'ano', v_inicio_12m, v_hoje,
        round((v_total::numeric * 100.0) / v_valor, 2), '%', v_total, c_site || '/rotatividade');
    end if;

    -- ---- 4. P10.F3.I01 ferias a vencer: periodo aquisitivo fechado e a ate 90 dias do prazo de concessao ----
    -- O prazo de concessao e de 12 meses depois de fechar o periodo aquisitivo.
    for v_rec in
      select c.departamento as setor, count(*) as qtd
        from public.periodos_aquisitivos pa
        join public.colaboradores c on c.id = pa.colaborador_id
       where pa.status = 'adquirido'
         and (v_empresa is null or c.empresa_id = v_empresa)
         and nullif(btrim(c.departamento), '') is not null
         and (pa.data_fim + interval '12 months')::date - v_hoje <= 90
       group by 1
    loop
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F3.I01', v_rec.setor, 'agora', v_hoje, v_fim_mes,
        v_rec.qtd, 'periodos', v_rec.qtd, c_site || '/ferias?alerta=vencendo');
    end loop;

    -- ---- 5. P10.F1.I03 atestados e afastamentos: quantidade e dias, so pelo tipo (nunca o motivo medico) ----
    select count(*), coalesce(sum(coalesce(a.dias_afastamento,
             (least(coalesce(a.data_fim_real, a.data_fim_prevista, v_hoje), v_hoje) - a.data_inicio) + 1)), 0)
      into v_n, v_valor
      from public.afastamentos a
     where (v_empresa is null or a.empresa_id = v_empresa)
       and a.data_inicio between v_ini and v_hoje;
    if v_n > 0 then
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F1.I03', null, 'mes', v_ini, v_fim_mes,
        v_n, 'afastamentos', v_n, c_site || '/afastamentos');
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F1.I03', null, 'mes', v_ini, v_fim_mes,
        v_valor, 'dias', v_n, c_site || '/afastamentos');
    end if;

    for v_rec in
      select a.tipo, count(*) as qtd
        from public.afastamentos a
       where (v_empresa is null or a.empresa_id = v_empresa)
         and a.data_inicio between v_ini and v_hoje
       group by 1
    loop
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F1.I03', null, 'mes', v_ini, v_fim_mes,
        v_rec.qtd, 'afastamentos:' || v_rec.tipo, v_rec.qtd, c_site || '/afastamentos?tipo=' || v_rec.tipo);
    end loop;

    -- ---- 6. P10.F2.I05 horas extras do mes (o banco de horas ainda nao sai daqui) ----
    select count(*), coalesce(sum(extract(epoch from rp.horas_extras) / 3600.0), 0) into v_n, v_valor
      from public.registros_ponto rp
     where (v_empresa is null or rp.empresa_id = v_empresa)
       and rp.data between v_ini and v_hoje
       and rp.horas_extras is not null and rp.horas_extras > interval '0';
    if v_n > 0 then
      v_itens := v_itens || public.indicadores_360_dp_item('P10.F2.I05', null, 'mes', v_ini, v_fim_mes,
        round(v_valor, 2), 'h', v_n, c_site || '/ponto?filtro=horas-extras');
    end if;
  end if;

  return jsonb_build_object(
    'contrato_versao', '1.7',
    'fonte', 'dp',
    'gerado_em', to_char(v_agora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'sinal_de_vida', to_char(v_agora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'data_de_estreia', to_char(c_estreia, 'YYYY-MM-DD'),
    'itens', v_itens,
    'cadastros', public.indicadores_360_dp_cadastros(v_empresa, c_quadro)
  );
end;
$$;
comment on function public.indicadores_360_dp(text) is
  'Porta somente-leitura indicadores-360 do DP (contrato 1.7). Indicador ja calculado, so a partir da data de estreia, sem dado pessoal alem da chave.';
revoke all on function public.indicadores_360_dp(text) from public;
grant execute on function public.indicadores_360_dp(text) to anon, authenticated;

-- 5. TABELA NOVA ENTRA NA GUARDA DE EXCLUSAO ----------------------------------
select public.aplicar_trilha_exclusao();

notify pgrst, 'reload schema';
