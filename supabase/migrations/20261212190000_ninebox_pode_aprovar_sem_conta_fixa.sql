-- 20261212190000_ninebox_pode_aprovar_sem_conta_fixa
--
-- CAUSA (drift medido em 2026-12-12 contra o banco canonico
-- frjbfeamybqsejlvmqbl): o corpo vivo de public.pode_aprovar_colaborador
-- ainda contem `auth.uid() = '2a1f0c4f-7587-49a7-81aa-e7e35cf0848d'::uuid`,
-- o literal da conta pessoal do Abner. A 20261115150000 (aplicada e presente
-- no ledger) define o mesmo corpo SEM o literal -- inclusive documenta o
-- DESVIO DELIBERADO no proprio cabecalho -- e o sidecar dela reprova
-- exatamente esse literal. Ou seja: o banco esta fora do contrato que o
-- repositorio ja mergeou.
--
-- EFEITO DE NEGOCIO HOJE: nenhum. A tabela public.ninebox_permissoes_homologacao
-- tem 1 linha, `habilitado=true` mas `expira_em = 2026-11-30` -- vencida.
-- Logotipo: 0 admissoes ativas. O literal nao autoriza ninguem. Depois desta
-- migration, quem libera a excecao volta a ser a linha vigente em
-- ninebox_permissoes_homologacao (o desenho registrado no repo), nunca uma
-- conta fixa no codigo.
--
-- RISCO: a excecao de homologacao passa a valer para qualquer gestor com
-- linha vigente na tabela (administrada por RLS/DB), em vez de uma conta
-- unica. E o contrato da 20261115150000. Nao ha autoaprovacao nem ampliacao
-- de empresa: as duas continuam no corpo.
--
-- REVERSIVEL: o corpo antigo esta na 20261115150000 + diff no PR.

begin;

do $$
begin
  if to_regclass('public.ninebox_permissoes_homologacao') is null then
    raise exception 'preflight: public.ninebox_permissoes_homologacao nao existe -- pode_aprovar_colaborador le essa tabela';
  end if;
  if to_regprocedure('public.get_user_empresas(uuid)') is null then
    raise exception 'preflight: public.get_user_empresas(uuid) nao existe -- e o isolamento por empresa';
  end if;
end $$;

-- corpo verbatim da 20261115150000 (sem o literal da conta fixa)
-- ── 1/4 · public.pode_aprovar_colaborador(uuid) ─────────────────────────────
-- Corpo do canonico MENOS o literal de UUID (ver DESVIO DELIBERADO no
-- cabecalho). O canonico vivo tem 1.115 chars sem CR / md5
-- 379623e7a46e48461c04c17369891823; o corpo deste arquivo tem 1042 chars /
-- md5 93db329a80ddcd93c79a1ef9b98be70d. Unica funcao nao verbatim das quatro.
-- Guarda o papel 'gestor', a mesma empresa, a nao-autoaprovacao e a validade
-- da excecao de homologacao. A 20261017090000 (732 chars) nao tem nenhuma.
CREATE OR REPLACE FUNCTION public.pode_aprovar_colaborador(p_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.colaboradores alvo
     WHERE alvo.id = p_colaborador_id
       AND alvo.empresa_id IS NOT NULL
       AND alvo.empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
       AND EXISTS (
         SELECT 1 FROM public.user_roles ur
          WHERE ur.user_id = auth.uid() AND ur.role::text = 'gestor'
       )
       AND (
         EXISTS (
           SELECT 1 FROM public.colaboradores gestor
            WHERE gestor.id = alvo.supervisor_id
              AND gestor.empresa_id = alvo.empresa_id
              AND gestor.user_id = auth.uid()
              AND gestor.id <> alvo.id
         )
         OR (
           EXISTS (
             SELECT 1 FROM public.ninebox_permissoes_homologacao h
              WHERE h.user_id = auth.uid()
                AND h.habilitado = true
                AND h.expira_em > now()
           )
           -- Evita autoaprovacao se o avaliado for vinculado a mesma conta.
           AND alvo.user_id IS DISTINCT FROM auth.uid()
         )
       )
  );
$function$;

revoke all on function public.pode_aprovar_colaborador(uuid) from public, anon;
grant execute on function public.pode_aprovar_colaborador(uuid) to authenticated;

comment on function public.pode_aprovar_colaborador(uuid) is
  'Gestor responsavel normal ou excecao temporaria de homologacao da conta Abner; restrito as empresas do usuario, sem autoaprovacao.';

-- o contrato fica mensuravel: mesma funcao, sem literal de uuid

commit;
