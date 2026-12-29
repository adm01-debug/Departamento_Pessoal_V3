-- dados ficticios: empresa A (e outra B), admin, rh, gestor, comum, rh da B
set session_replication_role=replica;
insert into public.empresas(id,razao_social,cnpj) values ('00000000-0000-4000-8000-0000000000a1','Empresa A Teste','00000000000191'),('00000000-0000-4000-8000-0000000000b1','Empresa B Teste','00000000000272') on conflict do nothing;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000001','admin@teste.invalid'),('00000000-0000-4000-8000-000000000002','rh@teste.invalid'),('00000000-0000-4000-8000-000000000003','gestor@teste.invalid'),('00000000-0000-4000-8000-000000000004','comum@teste.invalid'),('00000000-0000-4000-8000-000000000005','rhb@teste.invalid') on conflict do nothing;
insert into public.user_roles(user_id,role) values ('00000000-0000-4000-8000-000000000001','admin'),('00000000-0000-4000-8000-000000000002','rh'),('00000000-0000-4000-8000-000000000003','gestor'),('00000000-0000-4000-8000-000000000004','user'),('00000000-0000-4000-8000-000000000005','rh') on conflict do nothing;
insert into public.user_empresas(user_id,empresa_id) select ('00000000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-4000-8000-0000000000a1' from generate_series(1,4) n on conflict do nothing;
insert into public.user_empresas(user_id,empresa_id) values ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-0000000000b1') on conflict do nothing;
insert into public.colaboradores(id,empresa_id,user_id,nome_completo,cpf,nome_mae,data_admissao,cargo,departamento,salario_base,pis_pasep,rg,conta,agencia,pix_chave,status) values
 ('00000000-0000-4000-8000-0000000000c3','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-000000000003','Gestor Ficticio','11111111111','Mae','2020-01-01','Gerente','Vendas',9000,'11111111111','111','1','1','a','ativo'),
 ('00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-000000000004','Comum Ficticio','22222222222','Mae','2020-01-01','Vendedor','Vendas',2000,'22222222222','222','2','2','b','ativo'),
 ('00000000-0000-4000-8000-0000000000c9','00000000-0000-4000-8000-0000000000a1',null,'Outro Ficticio','33333333333','Mae','2020-01-01','Vendedor','Vendas',3000,'33333333333','333','3','3','c','ativo') on conflict do nothing;
-- o Comum e o Outro respondem ao Gestor: sem isso ele nao le nem decide nada
update public.colaboradores set supervisor_id='00000000-0000-4000-8000-0000000000c3' where id in ('00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000c9');
set session_replication_role=origin;
-- a semente entra com os gatilhos desligados: o historico de cargo e feito aqui
do $$ begin if to_regclass('public.colaborador_cargos_historico') is not null then
  insert into public.colaborador_cargos_historico(empresa_id,colaborador_id,cargo_id,cargo,desde) select empresa_id,id,cargo_id,cargo,data_admissao from public.colaboradores;
end if; end $$;
select vault.create_secret(repeat('chave-ficticia-',4),'dados_bancarios_key');
refresh materialized view public.mv_turnover_rate; refresh materialized view public.mv_headcount_daily; refresh materialized view public.mv_afastamento_summary; refresh materialized view public.mv_ferias_balance;
