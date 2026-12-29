import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { jornadaService, type Jornada } from '@/services/jornadaService';
import { useEmpresas } from '@/hooks/useEmpresas';
import { safeErrorMessage } from '@/utils/safeError';
import type { Insertable } from '@/integrations/supabase/database.types';
import type { TablesUpdate } from '@/integrations/supabase/types';

/**
 * ponto-jorn-0031: leitura e escrita de jornadas num hook só, para a página e
 * a aba de ponto do dossiê usarem o mesmo cache (`['jornadas', empresaId]`).
 */
export function useJornadas() {
  const queryClient = useQueryClient();
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id ?? null;

  const query = useQuery<Jornada[]>({
    queryKey: ['jornadas', empresaId],
    enabled: !!empresaId,
    queryFn: () => jornadaService.listarJornadas(empresaId as string),
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['jornadas'] });

  const criar = useMutation({
    mutationFn: (d: Omit<Insertable<'jornadas'>, 'empresa_id'>) =>
      jornadaService.criarJornada(d as Insertable<'jornadas'>, empresaId as string),
    onSuccess: () => {
      invalidar();
      toast.success('Jornada criada!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao salvar jornada.')),
  });

  const atualizar = useMutation({
    mutationFn: ({ id, ...d }: { id: string } & TablesUpdate<'jornadas'>) =>
      jornadaService.atualizarJornada(id, d, empresaId as string),
    onSuccess: () => {
      invalidar();
      toast.success('Jornada atualizada!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao atualizar jornada.')),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => jornadaService.excluirJornada(id, empresaId as string),
    onSuccess: () => {
      invalidar();
      toast.success('Jornada excluída!');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao excluir jornada.')),
  });

  return {
    jornadas: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    isError: query.isError,
    refetch: query.refetch,
    empresaId,
    criar,
    atualizar,
    excluir,
  };
}
