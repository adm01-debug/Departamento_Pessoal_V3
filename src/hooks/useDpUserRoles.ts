/**
 * ADMINISTRAÇÃO DE PAPÉIS DO SUBSISTEMA dp_* — leitura e escrita de
 * `public.dp_user_roles`, a tabela que `public.dp_has_role()` consulta e que
 * decide o acesso de todas as policies e views dp_*.
 *
 * Medido no canônico em 09/12/2026: a tabela existe com ZERO linhas, e é essa
 * a razão de a autorização do subsistema dp_* não conceder nada a ninguém. A
 * tabela viva de papéis é `public.user_roles` (12 linhas, enum `app_role`),
 * administrada em `src/components/settings/UserRolesTab.tsx`; a carga de uma
 * para a outra é feita por
 * `supabase/migrations/20261209210000_dp_autorizacao_por_papel.sql`.
 *
 * Quem lê o que: a policy `admin_full` (admin|rh por `dp_has_role`) libera a
 * tabela inteira; a `own_roles` (`user_id = auth.uid()`) garante que qualquer
 * usuário leia os próprios papéis. Quem não tem papel nenhum lê zero linhas —
 * e é por isso que a tela precisa do aviso de tabela vazia.
 *
 * Revogação é LÓGICA (`active = false`) e nunca DELETE: papel revogado é
 * histórico de acesso, prova de quem pôde ver o que e até quando.
 */
import { useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useNow } from '@/hooks/useNow';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { validateTablePayload } from '@/schemas/validate';
import {
  ERRO_CONCEDER_EXIGE_ADMIN,
  ERRO_PAPEL_JA_VIGENTE,
  ERRO_REVOGAR_EXIGE_ADMIN,
  PAPEL_ADMINISTRADOR,
  administradoresVigentes,
  motivoBloqueioConcessao,
  motivoBloqueioRevogacao,
  notaDeHistorico,
  papeisVigentesDoUsuario,
  papelVigente,
  podeEscreverCatalogoLgpd,
  type PapelDp,
} from '@/schemas/papeisAcesso';
import type { Enums, Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type AtribuicaoPapelDp = Tables<'dp_user_roles'>;

/** Linha de `dp_user_roles` com o estado que a tela precisa para decidir. */
export interface AtribuicaoComEstado extends AtribuicaoPapelDp {
  /** `active` e não vencido — ver `papelVigente`. */
  vigente: boolean;
  /** `true` quando o papel existe mas já venceu (`expires_at` no passado). */
  vencido: boolean;
}

/** Usuário como a tela de papéis o apresenta. */
export interface UsuarioComPapeis {
  userId: string;
  /** Papéis dp_* vigentes, na ordem da hierarquia do enum. */
  papeis: PapelDp[];
  /** Todas as atribuições dp_* do usuário, vigentes ou não (histórico). */
  atribuicoes: AtribuicaoComEstado[];
  /** Papéis do sistema antigo (`public.user_roles`), só para identificar quem é quem. */
  papeisLegados: Enums<'app_role'>[];
  /** `true` quando é o usuário logado. */
  euMesmo: boolean;
}

export const CHAVE_PAPEIS_DP = ['dp-user-roles', 'todos'] as const;
export const CHAVE_PAPEIS_LEGADOS = ['user-roles-list'] as const;

export interface ValoresConcessao {
  userId: string;
  papel: PapelDp;
  /** ISO 8601 ou `null` para papel sem vencimento. */
  expiresAt: string | null;
  notes: string | null;
}

export function useDpUserRoles() {
  const queryClient = useQueryClient();
  const { user, isAdmin, isReady } = useAuth();
  const usuarioCorrente = user?.id ?? null;
  const autor = user?.email ?? user?.id ?? null;
  const agoraMs = useNow();

  const papeisQuery = useQuery({
    enabled: isReady,
    queryKey: CHAVE_PAPEIS_DP,
    queryFn: async (): Promise<AtribuicaoPapelDp[]> => {
      const { data, error } = await supabase
        .from('dp_user_roles')
        .select('*')
        .order('granted_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  /**
   * `public.user_roles` está na denylist do bridge: a única leitura possível é
   * a RPC `admin_list_user_roles` (mesmo caminho do UserRolesTab). Serve para
   * saber QUEM existe — `dp_user_roles` vazia não lista usuário nenhum, e uma
   * tela de concessão sem usuários não deixa ninguém sair do impasse.
   */
  const legadosQuery = useQuery({
    enabled: isReady,
    queryKey: CHAVE_PAPEIS_LEGADOS,
    queryFn: async (): Promise<{ user_id: string; role: Enums<'app_role'> }[]> => {
      // `Args: never` nos tipos gerados: a RPC não leva argumento.
      const { data, error } = await supabase.rpc('admin_list_user_roles');
      if (error) throw error;
      return (data ?? []).map((linha) => ({ user_id: linha.user_id, role: linha.role }));
    },
  });

  // `useNow` é o padrão do repo para "agora" estável no render: sem ele, papel
  // vencido só mudaria de estado no próximo refetch.
  const agora = useMemo(() => new Date(agoraMs), [agoraMs]);

  const atribuicoes = useMemo<AtribuicaoComEstado[]>(
    () =>
      (papeisQuery.data ?? []).map((linha) => {
        const vigente = papelVigente(linha, agora);
        return { ...linha, vigente, vencido: linha.active && !vigente };
      }),
    [papeisQuery.data, agora]
  );

  const papeisDoUsuarioCorrente = useMemo<PapelDp[]>(
    () => (usuarioCorrente ? papeisVigentesDoUsuario(atribuicoes, usuarioCorrente, agora) : []),
    [atribuicoes, usuarioCorrente, agora]
  );

  /**
   * Seletor derivado: o usuário logado tem este papel vigente?
   *
   * `isAdmin` entra só para `admin`, e pelo mesmo motivo documentado em
   * `usePapeisGovernanca`: admin de `public.user_roles` é migrado para
   * `dp_user_roles` pela 20261209210000, então o atalho não amplia acesso —
   * evita apenas travar a tela no intervalo entre as duas tabelas. Qualquer
   * outro papel exige linha vigente em `dp_user_roles`.
   */
  const temPapel = useCallback(
    (papel: PapelDp): boolean => {
      if (papel === PAPEL_ADMINISTRADOR && isAdmin) return true;
      return papeisDoUsuarioCorrente.includes(papel);
    },
    [papeisDoUsuarioCorrente, isAdmin]
  );

  const ehAdmin = temPapel(PAPEL_ADMINISTRADOR);

  const usuarios = useMemo<UsuarioComPapeis[]>(() => {
    const legados = legadosQuery.data ?? [];
    const ids = new Set<string>([...atribuicoes.map((a) => a.user_id), ...legados.map((l) => l.user_id)]);
    return Array.from(ids)
      .map((userId) => ({
        userId,
        papeis: papeisVigentesDoUsuario(atribuicoes, userId, agora),
        atribuicoes: atribuicoes.filter((a) => a.user_id === userId),
        papeisLegados: Array.from(new Set(legados.filter((l) => l.user_id === userId).map((l) => l.role))),
        euMesmo: userId === usuarioCorrente,
      }))
      .sort((a, b) => {
        if (a.euMesmo !== b.euMesmo) return a.euMesmo ? -1 : 1;
        if (a.papeis.length !== b.papeis.length) return b.papeis.length - a.papeis.length;
        return a.userId.localeCompare(b.userId);
      });
  }, [atribuicoes, legadosQuery.data, agora, usuarioCorrente]);

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: CHAVE_PAPEIS_DP });
  };

  const conceder = useMutation({
    mutationFn: async (valores: ValoresConcessao) => {
      if (!ehAdmin) throw new Error(ERRO_CONCEDER_EXIGE_ADMIN);
      const bloqueio = motivoBloqueioConcessao({
        userId: valores.userId,
        papel: valores.papel,
        atribuicoes,
        agora: new Date(),
      });
      if (bloqueio) throw new Error(bloqueio);

      const existente = atribuicoes.find((a) => a.user_id === valores.userId && a.role === valores.papel);
      const notas = notaDeHistorico({
        acao: existente ? 'reativado' : 'concedido',
        autor,
        quando: new Date(),
        anterior: valores.notes ?? existente?.notes ?? null,
      });

      // UNIQUE (user_id, role) em dp_user_roles: papel já revogado se REATIVA,
      // não se insere de novo — insert cairia em conflito e perderia o histórico.
      if (existente) {
        const payload: TablesUpdate<'dp_user_roles'> = {
          active: true,
          expires_at: valores.expiresAt,
          granted_at: new Date().toISOString(),
          granted_by: usuarioCorrente,
          notes: notas,
        };
        const { data, error } = await supabase
          .from('dp_user_roles')
          .update(validateTablePayload('dp_user_roles', payload, 'useDpUserRoles.reativar'))
          .eq('id', existente.id)
          .select('id');
        if (error) throw error;
        if (!data?.length) throw new Error('Papel não encontrado ou sem permissão.');
        return;
      }

      const payload: TablesInsert<'dp_user_roles'> = {
        user_id: valores.userId,
        role: valores.papel,
        active: true,
        expires_at: valores.expiresAt,
        granted_by: usuarioCorrente,
        notes: notas,
      };
      const { error } = await supabase
        .from('dp_user_roles')
        .insert(validateTablePayload('dp_user_roles', payload, 'useDpUserRoles.conceder'));
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Papel concedido');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao conceder o papel.')),
  });

  const revogar = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      if (!ehAdmin) throw new Error(ERRO_REVOGAR_EXIGE_ADMIN);
      const alvo = atribuicoes.find((a) => a.id === id);
      if (!alvo) throw new Error('Papel não encontrado ou sem permissão.');

      const bloqueio = motivoBloqueioRevogacao({
        alvo,
        usuarioCorrente,
        atribuicoes,
        agora: new Date(),
      });
      if (bloqueio) throw new Error(bloqueio);

      // Revogação lógica: a linha fica, com active = false e a nota de quem
      // revogou. DELETE apagaria a prova de que o acesso existiu.
      const payload: TablesUpdate<'dp_user_roles'> = {
        active: false,
        notes: notaDeHistorico({ acao: 'revogado', autor, quando: new Date(), anterior: alvo.notes }),
      };
      const { data, error } = await supabase
        .from('dp_user_roles')
        .update(validateTablePayload('dp_user_roles', payload, 'useDpUserRoles.revogar'))
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Papel não encontrado ou sem permissão.');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Papel revogado');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao revogar o papel.')),
  });

  const reativar = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      if (!ehAdmin) throw new Error(ERRO_CONCEDER_EXIGE_ADMIN);
      const alvo = atribuicoes.find((a) => a.id === id);
      if (!alvo) throw new Error('Papel não encontrado ou sem permissão.');
      if (papelVigente(alvo, new Date())) throw new Error(ERRO_PAPEL_JA_VIGENTE);

      const payload: TablesUpdate<'dp_user_roles'> = {
        active: true,
        // Papel vencido reativado sem tirar o vencimento voltaria vencido.
        expires_at: null,
        granted_at: new Date().toISOString(),
        granted_by: usuarioCorrente,
        notes: notaDeHistorico({ acao: 'reativado', autor, quando: new Date(), anterior: alvo.notes }),
      };
      const { data, error } = await supabase
        .from('dp_user_roles')
        .update(validateTablePayload('dp_user_roles', payload, 'useDpUserRoles.reativar'))
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Papel não encontrado ou sem permissão.');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Papel reativado');
    },
    onError: (erro: Error) => toast.error(safeErrorMessage(erro, 'Erro ao reativar o papel.')),
  });

  return {
    atribuicoes,
    usuarios,
    isLoading: isReady ? papeisQuery.isPending : true,
    isError: papeisQuery.isError,
    erro: papeisQuery.error
      ? safeErrorMessage(papeisQuery.error, 'Não foi possível carregar os papéis de acesso.')
      : null,
    /** Erro só da lista de usuários do sistema antigo: a tela segue utilizável. */
    erroUsuarios: legadosQuery.error
      ? safeErrorMessage(legadosQuery.error, 'Não foi possível listar os usuários do sistema.')
      : null,
    refetch: () => {
      void papeisQuery.refetch();
      void legadosQuery.refetch();
    },
    /** `true` quando `dp_user_roles` não tem nenhuma linha — ninguém vê governança. */
    tabelaVazia: !papeisQuery.isPending && !papeisQuery.isError && atribuicoes.length === 0,
    usuarioCorrente,
    papeisDoUsuarioCorrente,
    temPapel,
    ehAdmin,
    podeConceder: ehAdmin,
    podeEscreverCatalogoLgpd: podeEscreverCatalogoLgpd(papeisDoUsuarioCorrente),
    administradoresVigentes: administradoresVigentes(atribuicoes, agora),
    conceder: conceder.mutateAsync,
    revogar: revogar.mutateAsync,
    reativar: reativar.mutateAsync,
    isSalvando: conceder.isPending || revogar.isPending || reativar.isPending,
    /** `id` da atribuição em gravação — a tela desabilita só a linha tocada. */
    atribuicaoEmGravacao: revogar.isPending
      ? revogar.variables?.id
      : reativar.isPending
        ? reativar.variables?.id
        : undefined,
  };
}
