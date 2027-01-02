import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { lerTodasAsPaginas } from '@/lib/paginacao';
import { useEmpresas } from './useEmpresas';

type OrganogramaColab = Pick<
  Tables<'colaboradores'>,
  'id' | 'nome_completo' | 'departamento' | 'email' | 'foto_url' | 'cargo'
>;

export interface OrganogramaNodeData extends Tables<'departamentos'> {
  colaboradores: OrganogramaColab[];
  sub_departamentos: OrganogramaNodeData[];
}

export function useOrganograma() {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const query = useQuery({
    queryKey: ['organograma_hierarquico', empresaId],
    enabled: true,
    queryFn: async () => {
      // Buscar departamentos com informações de parentesco, só da empresa
      // selecionada (a coluna empresa_id existe; sem o filtro o organograma
      // mostrava a estrutura de outras empresas e escondia os colaboradores
      // cujo departamento homônimo não era da mesma empresa — E069).
      const { data: deps, error: depsError } = empresaId
        ? await supabase.from('departamentos').select('*').eq('empresa_id', empresaId).order('nome')
        : { data: [], error: null };

      if (depsError) throw depsError;

      // Buscar todos os colaboradores ativos para distribuir nos departamentos.
      // A árvore precisa da hierarquia inteira, então pagina até o fim em vez
      // de deixar o teto de 1000 linhas cortar colaborador (etapa 246/TR-20).
      // Filtro de empresa explícito: usa índice e não depende de quem lê a
      // policy para entender o escopo (a RLS continua valendo).
      const cols = await lerTodasAsPaginas<OrganogramaColab>(
        (inicio, fim) =>
          supabase
            .from('v_colaboradores_pii_projetada')
            .select('id, nome_completo, departamento, email, foto_url, cargo')
            .eq('status', 'ativo')
            .eq('empresa_id', empresaId as string)
            .order('id')
            .range(inicio, fim),
        'colaboradores do organograma'
      );

      // Montar estrutura hierárquica
      const departamentosMap = new Map<string, OrganogramaNodeData>();
      const rootDepartamentos: OrganogramaNodeData[] = [];

      deps?.forEach((d) => {
        departamentosMap.set(d.id, {
          ...d,
          colaboradores: cols.filter((c) => c.departamento === d.nome),
          sub_departamentos: [],
        });
      });

      departamentosMap.forEach((d) => {
        if (d.departamento_pai_id && departamentosMap.has(d.departamento_pai_id)) {
          departamentosMap.get(d.departamento_pai_id)!.sub_departamentos.push(d);
        } else {
          rootDepartamentos.push(d);
        }
      });

      return rootDepartamentos;
    },
  });

  return {
    dados: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
