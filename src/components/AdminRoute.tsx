/**
 * Guarda de rota ADMIN — exige o papel `admin` E o MFA.
 *
 * RESPONSABILIDADES, AGORA SEPARADAS: este componente decide QUEM pode entrar
 * (papel `admin`); o portao de MFA mora no `MfaGate`, compartilhado com o
 * `PermissionRoute`. A maquina de estados e as telas do MFA foram movidas NA
 * INTEGRA para la, entao o comportamento desta rota e EXATAMENTE o de antes:
 * mesmos textos, mesmas condicoes, mesmo fail-closed e o mesmo
 * `VITE_E2E_BYPASS_MFA`.
 */
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AcessoRestrito, ErroVerificacaoPermissao, MfaGate, VerificandoPrivilegios } from './MfaGate';

interface AdminRouteProps {
  children: React.ReactNode;
}

export function AdminRoute({ children }: AdminRouteProps) {
  const { user, isReady, isAdmin, loading, rolesStatus, rolesError } = useAuth();

  // QA-216: `isReady` significa "sessao resolvida", NAO "papeis resolvidos" —
  // o AuthContext aplica a sessao com `['user']` e so depois busca os papeis.
  // Sem olhar `rolesStatus`, o admin legitimo via "Acesso Restrito" piscar; se o
  // RPC de papeis falhasse, ficava negado ate recarregar. Mesma sequencia de
  // `PermissionRoute` (que ja era a referencia correta).
  const verificando = !isReady || (loading && !user) || (!!user && rolesStatus === 'loading');
  if (verificando) return <VerificandoPrivilegios />;

  if (!user) return <Navigate to="/login" replace />;

  // Falha tecnica nunca vira negativa: o admin pensaria que perdeu o acesso.
  if (!isAdmin && rolesStatus === 'error') {
    return <ErroVerificacaoPermissao permission="admin" detalhe={rolesError ?? 'erro desconhecido'} />;
  }

  if (!isAdmin) return <AcessoRestrito />;

  return <MfaGate>{children}</MfaGate>;
}
