import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useEmpresaStore, isGlobalQueryKey, type EmpresaModo } from '@/hooks/useEmpresas';

const EMPRESA_STORAGE_KEY = 'empresa-storage';

function lerEstadoEmpresa(
  newValue: string | null
): { empresaAtualId: string | null; modo?: EmpresaModo } | undefined {
  if (!newValue) return undefined;
  try {
    const parsed = JSON.parse(newValue) as {
      state?: { empresaAtualId?: string | null; modo?: EmpresaModo };
    };
    if (!parsed?.state) return undefined;
    return { empresaAtualId: parsed.state.empresaAtualId ?? null, modo: parsed.state.modo };
  } catch {
    return undefined;
  }
}

/**
 * QA 318 (CEN-40): com duas abas abertas, trocar de empresa numa delas deixava a
 * outra lendo, com cache quente, dado da empresa anterior. O `persist` do Zustand
 * grava no localStorage mas não ouve o evento `storage`; este hook ouve e aplica
 * a troca na aba passiva. Montar uma única vez (App), nunca dentro de `useEmpresas`.
 */
export function useEmpresaTabSync(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const aoTrocarEmOutraAba = (event: StorageEvent) => {
      if (event.key !== EMPRESA_STORAGE_KEY) return;
      const novo = lerEstadoEmpresa(event.newValue);
      if (!novo) return;
      // Sem esta comparação o setState regravaria o localStorage e as duas abas
      // entrariam em laço de eventos `storage`.
      if (novo.empresaAtualId === useEmpresaStore.getState().empresaAtualId) return;

      // Aplica o valor que veio no evento (é o que a outra aba gravou); não usar
      // `persist.rehydrate()`: ele relê o localStorage, que pode já ter sido
      // sobrescrito por esta aba.
      useEmpresaStore.setState({
        empresaAtualId: novo.empresaAtualId,
        modo: novo.modo ?? useEmpresaStore.getState().modo,
      });
      // Mesmo predicado de `trocarEmpresa` (denylist fail-safe). removeQueries e
      // não invalidate: invalidação serviria o dado da empresa anterior enquanto
      // o refetch corre.
      queryClient.removeQueries({
        predicate: (query) => !isGlobalQueryKey(query.queryKey[0]),
      });
      toast.info('A empresa ativa foi alterada em outra aba.');
    };

    window.addEventListener('storage', aoTrocarEmOutraAba);
    return () => window.removeEventListener('storage', aoTrocarEmOutraAba);
  }, [queryClient]);
}
