import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useEmpresaStore, isGlobalQueryKey } from './useEmpresas';

const STORAGE_KEY = 'empresa-storage';

/**
 * Etapa 318 do QA (CEN-40): o middleware `persist` do store de empresas grava
 * `empresaAtualId` em `localStorage`, mas não ouve o evento `storage` — a aba
 * que não recebeu o clique continuava mostrando, com cache quente, dados da
 * empresa anterior. Este hook espelha a troca nas abas passivas.
 *
 * Montado uma única vez em `App.tsx`: `useEmpresas` é usado por vários
 * componentes e registraria N listeners.
 */
export function useEmpresaTabSync(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const aoMudarArmazenamento = (e: StorageEvent) => {
      // O navegador não dispara `storage` na aba que escreveu, por isso
      // `trocarEmpresa` continua invalidando o cache localmente.
      if (e.key !== STORAGE_KEY || !e.newValue) return;

      let novoId: unknown;
      try {
        const gravado = JSON.parse(e.newValue) as { state?: { empresaAtualId?: unknown } };
        novoId = gravado?.state?.empresaAtualId ?? null;
      } catch {
        return;
      }

      // `rehydrate` grava de volta no localStorage; sem esta comparação cada
      // aba reagiria à escrita da outra num laço.
      if (novoId === useEmpresaStore.getState().empresaAtualId) return;

      void useEmpresaStore.persist.rehydrate();

      // Mesmo predicado de `trocarEmpresa`, para as duas abas limparem o
      // mesmo conjunto de chaves.
      queryClient.removeQueries({
        predicate: (query) => !isGlobalQueryKey(query.queryKey[0]),
      });

      toast.info('A empresa ativa foi alterada em outra aba.');
    };

    window.addEventListener('storage', aoMudarArmazenamento);
    return () => window.removeEventListener('storage', aoMudarArmazenamento);
  }, [queryClient]);
}
