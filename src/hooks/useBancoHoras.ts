import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { bancoHorasService, type RegistroBancoHorasDaEmpresa } from '@/services/bancoHorasService';
import { useEmpresas } from '@/hooks/useEmpresas';
import { safeErrorMessage } from '@/utils/safeError';
import type { Insertable } from '@/integrations/supabase/database.types';

/**
 * ponto-jorn-0036: a página montava a query inline e `bancoHorasService.registrar`
 * não tinha nenhum consumidor — o RH não tinha como lançar horas pela tela,
 * só por SQL. Aqui os dois caminhos compartilham a família de chaves
 * `['banco_horas', empresaId]`, que `useSaldoBancoHoras` também usa.
 */
export function useBancoHoras(limite = 2000) {
  const queryClient = useQueryClient();
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id ?? null;

  const query = useQuery<RegistroBancoHorasDaEmpresa[]>({
    queryKey: ['banco_horas', empresaId, limite],
    enabled: !!empresaId,
    queryFn: () => bancoHorasService.listarDaEmpresa(empresaId as string, limite),
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['banco_horas'] });

  const registrar = useMutation({
    mutationFn: (d: Omit<Insertable<'banco_horas'>, 'empresa_id'>) =>
      bancoHorasService.registrar({ ...d, empresa_id: empresaId as string } as Insertable<'banco_horas'>),
    onSuccess: () => {
      invalidar();
      toast.success('Lançamento registrado no banco de horas.');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao registrar lançamento.')),
  });

  return {
    registros: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    empresaId,
    registrar,
  };
}
