import type { ReactNode } from 'react';
import { createContext, useContext } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useEmpresas, type Empresa } from '@/hooks/useEmpresas';

interface EmpresaContextType {
  empresas: Empresa[];
  empresaAtual: Empresa | null;
  /** Id da empresa ativa — discriminador das chaves de cache por empresa. */
  empresaAtualId: string | null;
  loading: boolean;
  setEmpresaAtual: (empresa: Empresa | null) => void;
  refresh: () => Promise<void>;
}

const EmpresaContext = createContext<EmpresaContextType | undefined>(undefined);

/**
 * EmpresaProvider now delegates 100% to useEmpresas (Zustand + React Query).
 * This eliminates the dual-state problem (C1/M1) — both useEmpresa() and
 * useEmpresas() now share the same single source of truth.
 */
export function EmpresaProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { userEmpresas, todasEmpresas, empresaAtual, loadingEmpresas, trocarEmpresa } = useEmpresas();

  // E069: get_my_user_empresas devolve só os ids do vínculo (sem `empresa`);
  // os dados vêm de `todasEmpresas`, cruzados por empresa_id. Mantém
  // `ue.empresa` como fallback para quem ainda fornece o objeto embutido.
  const empresas: Empresa[] = (userEmpresas || [])
    .map((ue) => ue.empresa ?? todasEmpresas?.find((e) => e.id === ue.empresa_id))
    .filter((e): e is Empresa => !!e);

  const setEmpresaAtual = (empresa: Empresa | null) => {
    if (empresa) trocarEmpresa(empresa.id);
  };

  // Implementação real do contrato: invalida o cache de vínculos do usuário
  // e a lista global de empresas, forçando refetch em background.
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['user-empresas'] }),
      queryClient.invalidateQueries({ queryKey: ['todas-empresas'] }),
      queryClient.invalidateQueries({ queryKey: ['grupo-empresas-escopo'] }),
    ]);
  };

  return (
    <EmpresaContext.Provider
      value={{
        empresas,
        empresaAtual: empresaAtual ?? null,
        empresaAtualId: empresaAtual?.id ?? null,
        loading: loadingEmpresas,
        setEmpresaAtual,
        refresh,
      }}
    >
      {children}
    </EmpresaContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useEmpresa() {
  const context = useContext(EmpresaContext);
  if (!context) throw new Error('useEmpresa must be used within EmpresaProvider');
  return context;
}
