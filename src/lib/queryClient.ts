import { MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';
import { loggerService } from '@/services/loggerService';

/**
 * Etapa 190 do QA (HK-19): ~60 mutations do front chamam `.mutate()` sem
 * `onError`, então a falha de gravação não virava mensagem nenhuma — o erro
 * ficava retido no objeto da mutation. Esta é a rede de segurança padrão.
 *
 * `MutationCache` e não `defaultOptions.mutations.onError`: o `defaultOptions`
 * é sobrescrito por qualquer `onError` local, então a rede sumiria exatamente
 * onde há tratamento parcial. A guarda abaixo preserva quem já trata.
 */
const mutationCache = new MutationCache({
  onError: (error, _variables, _context, mutation) => {
    if (mutation.options.onError) return;
    loggerService.error('MUTATION_UNHANDLED', {
      mutationKey: mutation.options.mutationKey,
      erro: safeErrorMessage(error),
    });
    toast.error(safeErrorMessage(error));
  },
});

export const queryClient = new QueryClient({
  mutationCache,
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

export function invalidateQueries(key: string | string[]) {
  queryClient.invalidateQueries({ queryKey: Array.isArray(key) ? key : [key] });
}

export function prefetchQuery<T>(key: string | string[], queryFn: () => Promise<T>) {
  queryClient.prefetchQuery({ queryKey: Array.isArray(key) ? key : [key], queryFn });
}

export function setQueryData<T>(key: string | string[], data: T) {
  queryClient.setQueryData(Array.isArray(key) ? key : [key], data);
}

export function getQueryData<T>(key: string | string[]): T | undefined {
  return queryClient.getQueryData(Array.isArray(key) ? key : [key]);
}
