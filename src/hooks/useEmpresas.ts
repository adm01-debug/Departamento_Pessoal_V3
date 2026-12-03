/**
 * @fileoverview Hook para gerenciamento de empresas
 * @module hooks/useEmpresas
 */
import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeErrorMessage } from '@/utils/safeError';

import type { RegimeTributario } from '@/constants/regimes';
import type { Tables } from '@/integrations/supabase/types';
import { validateTablePayload } from '@/schemas/validate';

export interface Empresa {
  id: string;
  cnpj: string | null;
  razao_social: string;
  nome_fantasia: string | null;
  inscricao_estadual: string | null;
  inscricao_municipal: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  telefone: string | null;
  email: string | null;
  logo_url: string | null;
  ativa: boolean;
  // Arquitetura de grupo (Onda 1)
  regime_tributario: RegimeTributario;
  aliquota_simples: number | null;
  fap: number | null;
  rat: number | null;
  terceiros: number | null;
  simples_anexo: 'I' | 'II' | 'III' | 'IV' | 'V' | null;
  aliquota_encargos_folha: number | null;
  cor_identificacao: string | null;
  ordem_exibicao: number | null;
  exigir_pin_quiosque: boolean;
  created_at: string;
  updated_at: string;
}

/** Modo de visualização dos dados de empresa. */
export type EmpresaModo = 'consolidado' | 'empresa_unica';

/**
 * Ordem de exibição do grupo: `ordem_exibicao` crescente, nulos no fim, empate
 * resolvido pelo nome. Mesmo critério do `.order()` em `useGrupo.ts`, aplicado
 * aqui em memória porque a escolha da empresa de abertura cruza duas consultas
 * (empresas × vínculos do usuário).
 */
export function compararOrdemExibicao(a: Empresa, b: Empresa): number {
  const ordemA = a.ordem_exibicao ?? Number.MAX_SAFE_INTEGER;
  const ordemB = b.ordem_exibicao ?? Number.MAX_SAFE_INTEGER;
  if (ordemA !== ordemB) return ordemA - ordemB;
  return a.razao_social.localeCompare(b.razao_social, 'pt-BR');
}

export interface UserEmpresa {
  id: string;
  user_id: string;
  empresa_id: string;
  is_default: boolean;
  created_at: string;
  empresa?: Empresa;
}

interface EmpresaStore {
  empresaAtualId: string | null;
  modo: EmpresaModo;
  setEmpresaAtual: (id: string | null) => void;
  setModo: (modo: EmpresaModo) => void;
}

// Store para empresa selecionada (persiste no localStorage).
// `modo`: 'consolidado' = todas as empresas do grupo (default);
//         'empresa_unica' = filtra por `empresaAtualId`.
export const useEmpresaStore = create<EmpresaStore>()(
  persist(
    (set) => ({
      empresaAtualId: null,
      modo: 'consolidado',
      setEmpresaAtual: (id) => set({ empresaAtualId: id }),
      setModo: (modo) => set({ modo }),
    }),
    {
      name: 'empresa-storage',
      version: 2,
    }
  )
);

/**
 * Chaves de cache NÃO vinculadas à empresa ativa (sessão, usuário, tabelas
 * de domínio nacionais). Só estas sobrevivem à troca de tenant.
 */
export const GLOBAL_QUERY_KEYS: readonly string[] = [
  'user-empresas',
  'todas-empresas',
  'auth-user',
  'user-roles',
  'user-permissions',
  'profile',
  'perfil',
  'feature-flags',
  'cid10',
  'nacionalidades',
  'etnias',
  'municipios',
  'tabelas-referencia-nacionais',
];

export function isGlobalQueryKey(key: unknown): boolean {
  return typeof key === 'string' && GLOBAL_QUERY_KEYS.includes(key);
}

interface UseEmpresasReturn {
  userEmpresas: UserEmpresa[] | undefined;
  todasEmpresas: Empresa[] | undefined;
  empresaAtual: Empresa | null;
  empresaAtualId: string | null;
  modo: EmpresaModo;
  isConsolidado: boolean;
  setModo: (modo: EmpresaModo) => void;
  loadingEmpresas: boolean;
  loadingTodas: boolean;
  criarEmpresa: UseMutationResult<Tables<'empresas'>, Error, Partial<Empresa>>;
  atualizarEmpresa: UseMutationResult<Tables<'empresas'>, Error, Partial<Empresa> & { id: string }>;
  associarUsuario: UseMutationResult<unknown, Error, { userId: string; empresaId: string; isDefault?: boolean }>;
  definirEmpresaPadrao: UseMutationResult<void, Error, string>;
  trocarEmpresa: (empresaId: string) => void;
  temMultiplasEmpresas: boolean;
}

const ensureSingleResult = <T>(data: T | null, entity: string): T => {
  if (!data) {
    throw new Error(`Nenhum registro de ${entity} foi retornado pela operação.`);
  }
  return data;
};

export function useEmpresas(): UseEmpresasReturn {
  const queryClient = useQueryClient();
  const { empresaAtualId, modo, setEmpresaAtual, setModo } = useEmpresaStore();
  const { user, isAdmin } = useAuth();

  // Buscar empresas do usuário
  const { data: userEmpresas, isLoading: loadingEmpresas } = useQuery({
    queryKey: ['user-empresas', user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase.rpc('get_my_user_empresas', {});

      if (error) throw error;
      return (data ?? []) as (UserEmpresa & { empresa: Empresa })[];
    },
  });

  // Empresas acessíveis à sessão. O JWT é encaminhado ao banco externo para
  // que o RLS aplique o mesmo escopo para usuários comuns e administradores.
  const { data: todasEmpresas, isLoading: loadingTodas } = useQuery({
    // Cache de empresas é identidade-sensível: reutilizar a chave entre login
    // de usuários diferentes poderia exibir por alguns minutos a lista da
    // sessão anterior antes da nova consulta sob RLS concluir.
    queryKey: ['todas-empresas', user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('empresas').select('*').order('razao_social');

      if (error) {
        if (error.code === '42501') return [];
        throw error;
      }

      return data as Empresa[];
    },
  });

  // Empresa atual - buscamos os dados da empresa separadamente se necessário
  const empresaVinculo = userEmpresas?.find((ue) => ue.empresa_id === empresaAtualId);
  // Se não encontrar vínculo, mas houver ID selecionado, buscamos em todas as empresas
  const empresaAtualData = todasEmpresas?.find((e) => e.id === (empresaVinculo?.empresa_id || empresaAtualId));

  // Se não há empresa selecionada, usar a padrão
  const empresaDefaultVinculo = userEmpresas?.find((ue) => ue.is_default);
  const empresaDefault = todasEmpresas?.find((e) => e.id === empresaDefaultVinculo?.empresa_id);

  // Determinamos a empresa "efetiva" (prioridade: Seleção atual > Padrão > Primeira da lista vinculada > Primeira da lista global)
  //
  // A versão anterior usava `userEmpresas[0]`, isto é, a ordem em que o RPC
  // get_my_user_empresas devolveu os vínculos — e esse RPC não tem ORDER BY.
  // Para quem está vinculado a mais de uma empresa SEM `is_default` (há contas
  // assim no canônico), a empresa de abertura mudava de login para login. Aqui
  // a escolha passa pelo mesmo critério de ordenação que `useGrupo.ts` usa na
  // lista de empresas do grupo: `ordem_exibicao` crescente, nulos no fim,
  // empate pelo nome. Assim a abertura é sempre a mesma e o dono controla qual
  // é, pelo campo que já existe para isso.
  const empresaPrimeiraVinculada = todasEmpresas
    ?.filter((e) => userEmpresas?.some((ue) => ue.empresa_id === e.id))
    .sort(compararOrdemExibicao)[0];
  const empresaPrimeiraGlobal = todasEmpresas?.[0];
  const empresaEfetiva = empresaAtualData || empresaDefault || empresaPrimeiraVinculada || empresaPrimeiraGlobal;

  // Mesmo motivo de `empresaPrimeiraVinculada`: este id é GRAVADO no store
  // abaixo, então pegar `userEmpresas[0]` persistia a empresa sorteada pelo
  // RPC. O `??` final mantém o gatilho de pé no caso em que há vínculo mas as
  // empresas não vieram (RLS devolveu lista vazia) — aí não há o que escolher.
  const primeiraEmpresaId = empresaPrimeiraVinculada?.id ?? userEmpresas?.[0]?.empresa_id ?? null;
  useEffect(() => {
    // Sincroniza o ID no store apenas se houver uma empresa disponível e NENHUMA seleção ativa
    if (primeiraEmpresaId && !empresaAtualId) {
      const targetId = empresaDefault?.id ?? primeiraEmpresaId;
      const timer = setTimeout(() => setEmpresaAtual(targetId), 0);
      return () => clearTimeout(timer);
    }
  }, [primeiraEmpresaId, empresaAtualId, empresaDefault?.id, setEmpresaAtual]);

  // Criar empresa
  const criarEmpresa = useMutation({
    mutationFn: async (empresa: Partial<Empresa>) => {
      // UX guard only; the bridge independently verifies global admin scope
      // because its external service key bypasses database RLS.
      if (!isAdmin) throw new Error('Apenas administradores podem criar empresas.');
      const insertData = {
        // The generic bridge must authorize tenant writes before Postgres
        // generates defaults. Supplying the UUID makes new-company creation
        // explicitly scopeable and rejects unscoped inserts server-side.
        id: crypto.randomUUID(),
        razao_social: empresa.razao_social || '',
        nome_fantasia: empresa.nome_fantasia,
        cnpj: empresa.cnpj,
        inscricao_estadual: empresa.inscricao_estadual,
        inscricao_municipal: empresa.inscricao_municipal,
        cep: empresa.cep,
        logradouro: empresa.logradouro,
        numero: empresa.numero,
        complemento: empresa.complemento,
        bairro: empresa.bairro,
        cidade: empresa.cidade,
        uf: empresa.uf,
        telefone: empresa.telefone,
        email: empresa.email,
        logo_url: empresa.logo_url,
        ativa: empresa.ativa ?? true,
      };

      const { data, error } = await supabase
        .from('empresas')
        .insert(validateTablePayload('empresas', insertData, 'useEmpresas:empresas'))
        .select()
        .maybeSingle();

      if (error) throw error;
      return ensureSingleResult(data, 'empresa');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todas-empresas'] });
      queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
      toast.success('Empresa criada com sucesso!');
    },
    onError: (error: Error) => {
      toast.error(safeErrorMessage(error, 'Erro ao criar empresa.'));
    },
  });

  // Atualizar empresa
  const atualizarEmpresa = useMutation({
    mutationFn: async ({ id, ...dados }: Partial<Empresa> & { id: string }) => {
      if (!isAdmin) throw new Error('Apenas administradores podem atualizar empresas.');
      const { data, error } = await supabase
        .from('empresas')
        .update(validateTablePayload('empresas', dados, 'useEmpresas:empresas'))
        .eq('id', id)
        .select()
        .maybeSingle();

      if (error) throw error;
      return ensureSingleResult(data, 'empresa');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todas-empresas'] });
      queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
      toast.success('Empresa atualizada!');
    },
    onError: (error: Error) => {
      toast.error(safeErrorMessage(error, 'Erro ao atualizar empresa.'));
    },
  });

  // Associar usuário a empresa
  const associarUsuario = useMutation({
    mutationFn: async ({
      userId,
      empresaId,
      isDefault = false,
    }: {
      userId: string;
      empresaId: string;
      isDefault?: boolean;
    }) => {
      if (!isAdmin) throw new Error('Apenas administradores podem associar usuários a empresas.');
      const { data, error } = await supabase.rpc('admin_associar_usuario_empresa', {
        p_user_id: userId,
        p_empresa_id: empresaId,
        p_is_default: isDefault,
      });

      if (error) throw error;
      return ensureSingleResult(data, 'vínculo de usuário/empresa');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
      toast.success('Usuário associado à empresa!');
    },
    onError: (error: Error) => {
      toast.error(safeErrorMessage(error, 'Erro ao associar usuário.'));
    },
  });

  // Definir empresa padrão
  const definirEmpresaPadrao = useMutation({
    mutationFn: async (empresaId: string) => {
      const { error } = await supabase.rpc('set_own_default_empresa', { p_empresa_id: empresaId });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-empresas'] });
      toast.success('Empresa padrão atualizada!');
    },
  });

  const trocarEmpresa = (empresaId: string) => {
    if (empresaId === empresaAtualId) return;

    setEmpresaAtual(empresaId);

    // Invalidação por DENYLIST (fail-safe): tudo é considerado tenant-scoped,
    // exceto chaves globais/sessão explicitamente listadas. Uma allowlist deixava
    // qualquer chave nova (ex.: 'sst-extintores') servindo cache da empresa anterior.
    // removeQueries (não invalidate): invalidação continua servindo o dado da
    // empresa anterior enquanto o refetch corre — a tela pisca os números do
    // outro tenant. Remover força estado de carregando.
    queryClient.removeQueries({
      predicate: (query) => !isGlobalQueryKey(query.queryKey[0]),
    });

    toast.success('Contexto de empresa alterado');
  };

  return {
    userEmpresas,
    todasEmpresas,
    empresaAtual: empresaEfetiva ?? null,
    empresaAtualId: empresaEfetiva?.id || null,
    modo,
    isConsolidado: modo === 'consolidado',
    setModo,
    loadingEmpresas,
    loadingTodas,
    criarEmpresa,
    atualizarEmpresa,
    associarUsuario,
    definirEmpresaPadrao,
    trocarEmpresa,
    temMultiplasEmpresas: (userEmpresas?.length ?? 0) > 1,
  };
}
