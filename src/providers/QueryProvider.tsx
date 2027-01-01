// V15-348
import { type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { queryClient } from '@/lib/queryClient';

/**
 * QueryProvider — usa o mesmo QueryClient que AuthContext, useSessionTimeout e
 * useSecurityMonitor importam de `@/lib/queryClient`. Com dois clientes, o
 * `queryClient.clear()` do logout limpava um cache que nenhuma tela lia e os
 * dados do usuário anterior seguiam no cache das telas.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {import.meta.env.VITE_PREVIA_SEM_DEVTOOLS === 'true' ? null : <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
