import type { ReactNode } from 'react';
import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Session, AuthError } from '@supabase/supabase-js';
import { sanitizePlainText } from '@/utils/sanitizeHtml';
import { loggerService } from '@/services/loggerService';
import { pushNotificationService } from '@/services/pushNotificationService';
import { queryClient } from '@/lib/queryClient';
import { enviarOuGuardarBatidas, limparArmazenamentoExcetoBatidas } from '@/lib/sessaoLocal';
import { toast } from 'sonner';
import { validatePasswordFull } from '@/utils/passwordPolicy';
import { papeisDevOverride } from '@/lib/papeisDevOverride';
import { marcarSaidaPedida } from '@/lib/saidaPedida';

// Enum canônico do banco (migrations 20251220135248 + 20261112010000):
// ('admin','gestor','rh','user','supervisor','coordenador').
export type AppRole = 'admin' | 'gestor' | 'rh' | 'user' | 'supervisor' | 'coordenador';

export interface User {
  id: string;
  email: string;
  name?: string;
  roles: AppRole[];
}

/**
 * Estado da leitura dos papeis do usuario. Existe para separar "ainda nao sei"
 * e "falhei ao descobrir" de "descobri que o usuario nao tem o papel".
 *
 * Por que importa: `fetchUserRoles` cai em `['user']` quando o RPC
 * `get_user_roles` falha ou estoura o timeout. Sem este estado, uma falha de
 * rede rebaixa silenciosamente um gestor a `user` e a tela diz "Acesso
 * Restrito" — o usuario legitimo acha que perdeu permissao. Com ele, a guarda
 * consegue mostrar "nao foi possivel verificar" em vez de negar.
 */
export type RolesStatus = 'loading' | 'success' | 'error';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isReady: boolean;
  isAdmin: boolean;
  hasRole: (role: AppRole) => boolean;
  /** Ver `RolesStatus`: `error` NAO significa "sem permissao". */
  rolesStatus: RolesStatus;
  /** Descricao da falha de leitura dos papeis; `null` quando nao houve. */
  rolesError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * seguranca--0056: encerra as OUTRAS sessoes do usuario (outros
   * dispositivos/navegadores), mantendo a atual.
   */
  signOutOutrasSessoes: () => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_INIT_TIMEOUT_MS = 10000;
const USER_ROLES_TIMEOUT_MS = 5000;

/**
 * Resultado da leitura de papeis. O fallback `['user']` continua igual ao de
 * antes — o que muda e que a falha passa a ser REPORTADA em `erro`, em vez de
 * virar indistinguivel de "o usuario e mesmo so user".
 */
interface ResultadoPapeis {
  roles: AppRole[];
  erro: string | null;
}

async function fetchUserRoles(userId: string): Promise<ResultadoPapeis> {
  // Cenário E2E: papéis declarados pelo próprio teste, apenas em DEV
  // (ver `src/lib/papeisDevOverride.ts`). Em produção é sempre `null`.
  const papeisDev = papeisDevOverride();
  if (papeisDev) return { roles: papeisDev, erro: null };
  try {
    const { data, error } = await supabase.rpc('get_user_roles', { _user_id: userId });
    if (error) {
      loggerService.error('Error fetching user roles', { userId, error });
      return { roles: ['user'], erro: error.message || 'Falha ao consultar os papéis do usuário.' };
    }
    return { roles: (data as AppRole[]) || ['user'], erro: null };
  } catch (e) {
    loggerService.error('Exception fetching user roles', { userId }, e as Error);
    return { roles: ['user'], erro: (e as Error)?.message || 'Falha ao consultar os papéis do usuário.' };
  }
}

function fetchUserRolesWithTimeout(userId: string): Promise<ResultadoPapeis> {
  return new Promise((resolve) => {
    const timeoutId = window.setTimeout(() => {
      loggerService.warn('User roles fetch timed out', { userId });
      resolve({ roles: ['user'], erro: 'Tempo esgotado ao verificar as permissões do usuário.' });
    }, USER_ROLES_TIMEOUT_MS);

    fetchUserRoles(userId)
      .then((resultado) => {
        window.clearTimeout(timeoutId);
        resolve(resultado);
      })
      .catch((error) => {
        window.clearTimeout(timeoutId);
        loggerService.error('Failed to fetch user roles', { userId }, error);
        resolve({ roles: ['user'], erro: (error as Error)?.message || 'Falha ao verificar as permissões.' });
      });
  });
}

function buildUser(
  supabaseUser: { id: string; email?: string | null; user_metadata?: Record<string, unknown> },
  roles: AppRole[]
): User {
  return {
    id: supabaseUser.id,
    email: supabaseUser.email || '',
    name: supabaseUser.user_metadata?.name as string | undefined,
    roles,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [rolesStatus, setRolesStatus] = useState<RolesStatus>('loading');
  const [rolesError, setRolesError] = useState<string | null>(null);
  // Ref espelha `isReady` para leitura no callback do timeout de inicialização
  // sem re-executar o useEffect (que re-subscreveria em onAuthStateChange).
  const isReadyRef = useRef(false);
  // Ref espelha `user`: `signOut` mantem identidade estavel (nao pode depender de
  // `user`, senao o callback do contexto e recriado a cada login) e ainda assim
  // precisa do id atual — sem o ref, a closure do primeiro render veria null.
  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const markReady = useCallback(() => {
    setLoading(false);
    setIsReady(true);
    isReadyRef.current = true;
  }, []);

  const enrichUserWithRoles = useCallback(
    async (supabaseUser: { id: string; email?: string | null; user_metadata?: Record<string, unknown> }) => {
      const { roles, erro } = await fetchUserRolesWithTimeout(supabaseUser.id);
      setUser((prevUser) => (prevUser && prevUser.id === supabaseUser.id ? buildUser(supabaseUser, roles) : prevUser));
      setRolesError(erro);
      setRolesStatus(erro ? 'error' : 'success');
    },
    []
  );

  const applySession = useCallback(
    (nextSession: Session | null) => {
      if (nextSession?.user) {
        setSession(nextSession);
        setUser(buildUser(nextSession.user, ['user']));
        void enrichUserWithRoles(nextSession.user);
      } else {
        setSession(null);
        setUser(null);
        setRolesStatus('loading');
        setRolesError(null);
      }
      markReady();
    },
    [enrichUserWithRoles, markReady]
  );

  // P1-028: ref estável para o callback, evita re-execução do useEffect a cada render.
  const applySessionRef = useRef(applySession);
  useEffect(() => {
    applySessionRef.current = applySession;
  }, [applySession]);

  useEffect(() => {
    let isMounted = true;

    const authInitTimeout = window.setTimeout(() => {
      if (isMounted && !isReadyRef.current) {
        loggerService.warn('Auth initialization timed out');
        markReady();
      }
    }, AUTH_INIT_TIMEOUT_MS);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!isMounted) return;
      loggerService.info('Auth state changed', { event, userId: newSession?.user?.id });
      if (event === 'SIGNED_IN') marcarSaidaPedida(false);
      applySession(newSession);
    });

    const initializeAuth = async () => {
      try {
        const {
          data: { session: initialSession },
          error,
        } = await supabase.auth.getSession();
        if (error) throw error;
        if (isMounted) applySession(initialSession);
      } catch (e) {
        loggerService.error('Auth initialization error', {}, e as Error);
        if (isMounted) {
          applySession(null);
        }
      } finally {
        window.clearTimeout(authInitTimeout);
      }
    };

    void initializeAuth();

    return () => {
      isMounted = false;
      window.clearTimeout(authInitTimeout);
      subscription.unsubscribe();
    };
  }, [applySession, markReady]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      // H20: o cliente do produto usa a Edge para aplicar rate-limit e lockout
      // próprios. Isso NÃO bloqueia chamadas diretas ao endpoint de senha do
      // Supabase Auth; CAPTCHA/rate limits do Auth hospedado continuam sendo
      // controles obrigatórios de produção e são verificados no gate externo.
      const SUPABASE_URL =
        (supabase as unknown as { supabaseUrl?: string }).supabaseUrl ?? import.meta.env.VITE_SUPABASE_URL;
      // Chave pública canônica: VITE_SUPABASE_PUBLISHABLE_KEY (única suportada).
      const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if (!SUPABASE_URL || !ANON_KEY) {
        throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY são obrigatórias');
      }
      // Dev local: VITE_SUPABASE_FUNCTIONS_BASE=/functions/v1 roteia pela bridge
      // do Vite (proxy reescreve Origin p/ allowlist). Produção: URL absoluta.
      // Etapa 101: gate por `import.meta.env.DEV`, não só por ausência do valor
      // — a variável pode chegar ao build de produção (.env.example a traz
      // ativa) e, sem o gate, derrubaria o login nesse ambiente.
      const FUNCTIONS_BASE = import.meta.env.DEV
        ? import.meta.env.VITE_SUPABASE_FUNCTIONS_BASE?.trim() || `${SUPABASE_URL}/functions/v1`
        : `${SUPABASE_URL}/functions/v1`;

      const res = await fetch(`${FUNCTIONS_BASE}/auth-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
        body: JSON.stringify({ email, password }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        code?: string;
        error?: string | { code?: string; message?: string };
        locked_until?: string;
        session?: { access_token: string; refresh_token: string };
      };

      if (!res.ok || !body.success) {
        // `createErrorResponse` returns { error: { code, message } }, while
        // older auth-login paths return top-level string/code. Accept both
        // shapes so a protective 503 is never presented as bad credentials.
        const structuredError = typeof body.error === 'object' && body.error !== null ? body.error : undefined;
        const code = body.code ?? structuredError?.code ?? '';
        const message = typeof body.error === 'string' ? body.error : structuredError?.message;
        if (code === 'ACCOUNT_LOCKED' || res.status === 429) {
          const msg = message ?? 'Conta temporariamente bloqueada por excesso de tentativas.';
          loggerService.warn('Login blocked - account locked or rate limited', { code });
          throw Object.assign(new Error(msg), { code });
        }
        throw Object.assign(new Error(message ?? 'Credenciais inválidas.'), { code });
      }

      // Hydrate the Supabase client session from the token returned by the edge function.
      const session = body.session!;
      const { error: sessionErr } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
      if (sessionErr) throw sessionErr;

      // Check if MFA challenge is required (user enrolled TOTP → nextLevel = aal2)
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.nextLevel === 'aal2' && aalData.currentLevel !== 'aal2') {
        const { data: factorsData } = await supabase.auth.mfa.listFactors();
        const totpFactor = factorsData?.totp?.[0];
        const mfaErr = new Error('Autenticação de dois fatores necessária.');
        (mfaErr as Error & { code: string; factorId: string }).code = 'mfa_required';
        (mfaErr as Error & { code: string; factorId: string }).factorId = totpFactor?.id || '';
        throw mfaErr;
      }

      loggerService.info('User signed in');

      // P4-076: Pre-fetch dados críticos após login
      // - Não bloqueia a transição de página (fire-and-forget)
      // - AbortController garante cancelamento se logout ocorrer durante pre-fetch
      // - Fallback graceful: erro de pre-fetch nunca quebra o login
      const controller = new AbortController();
      const prefetchTimeout = window.setTimeout(() => controller.abort(), 10_000);

      void Promise.all([
        // Empresas do tenant (necessário em quase todas as páginas)
        queryClient.prefetchQuery({
          queryKey: ['empresas'],
          queryFn: async () => {
            const { data, error } = await supabase
              .from('empresas')
              .select('id, razao_social, nome_fantasia, cnpj')
              .limit(10);
            if (error) throw error;
            return data;
          },
        }),
        // Colaboradores ativos (dashboard + listagens)
        queryClient.prefetchQuery({
          queryKey: ['colaboradores', { status: 'ativo', limit: 50 }],
          queryFn: async () => {
            const { data, error } = await supabase
              .from('v_colaboradores_pii_projetada')
              .select('id, nome_completo, empresa_id, cargo, status, data_admissao')
              .eq('status', 'ativo')
              .limit(50);
            if (error) throw error;
            return data;
          },
        }),
      ])
        .then(() => loggerService.debug('Pre-fetch post-login concluído'))
        .catch((err) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          loggerService.warn('Pre-fetch post-login falhou (não bloqueia login)');
        })
        .finally(() => window.clearTimeout(prefetchTimeout));
    } catch (e) {
      const err = e as AuthError | Error;
      loggerService.warn('Sign in failed', { reason: 'authentication_failed' });
      throw err;
    }
  }, []); // queryClient e supabase são singletons de módulo — deps estáveis, excluídas de propósito

  const signOut = useCallback(async () => {
    marcarSaidaPedida(true);
    // Primeiro de tudo: o envio das batidas pendentes precisa do token.
    const batidasGuardadas = await enviarOuGuardarBatidas();
    try {
      // Antes de matar a sessão: o cancelamento do push precisa do JWT para
      // desativar a inscrição no banco (RLS por usuário).
      const userId = userRef.current?.id;
      if (userId) await pushNotificationService.unsubscribeCurrentDevice(userId);
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (e) {
      // Saída que falhou não revogou nada: um 401 daqui em diante é expiração de verdade.
      marcarSaidaPedida(false);
      loggerService.error('Sign out error', {}, e as Error);
    } finally {
      // removeQueries antes de clear(): clear() só descarta as entradas, os
      // observers ainda montados voltam a buscar e repovoam o cache com o JWT
      // anterior. Remover cancela as buscas e deixa o cache realmente vazio.
      await queryClient.removeQueries();
      queryClient.clear();
      try {
        limparArmazenamentoExcetoBatidas();
      } catch {
        /* private browsing */
      }
      try {
        sessionStorage.clear();
      } catch {
        /* private browsing */
      }
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {
        /* caches API unavailable */
      }
      setUser(null);
      setSession(null);
      setRolesStatus('loading');
      setRolesError(null);
      loggerService.info('User signed out - all local state cleared');
      if (batidasGuardadas > 0) {
        toast.warning(
          `${batidasGuardadas} batida(s) de ponto ainda não enviada(s) ficaram guardadas neste aparelho. Entre de novo com internet e abra a tela de Ponto para enviar.`,
          { duration: 10000 }
        );
      }
    }
  }, []);

  const signOutOutrasSessoes = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'others' });
    if (error) {
      loggerService.error('Sign out others error', {}, error as Error);
      throw error;
    }
    loggerService.info('Other sessions signed out');
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const pwCheck = await validatePasswordFull(password);
    if (!pwCheck.valid) {
      throw new Error(`Senha fraca: ${pwCheck.errors.join('; ')}`);
    }
    if (pwCheck.warnings?.length) {
      loggerService.warn('Password breach warning on signup', { warning_count: pwCheck.warnings.length });
    }
    try {
      const sanitizedName = sanitizePlainText(name.trim(), 100);
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: sanitizedName } },
      });
      if (error) throw error;
      loggerService.info('User signed up');
    } catch (e) {
      loggerService.error('Sign up error', {}, e as Error);
      throw e;
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (error) throw error;
      loggerService.info('Password reset email sent');
    } catch (e) {
      loggerService.error('Password reset request error', {}, e as Error);
      throw e;
    }
  }, []);

  const isAdmin = useMemo(() => user?.roles?.includes('admin') ?? false, [user]);
  const hasRole = useCallback((role: AppRole) => user?.roles?.includes(role) ?? false, [user]);

  const value = useMemo(
    () => ({
      user,
      session,
      loading,
      isReady,
      isAdmin,
      hasRole,
      rolesStatus,
      rolesError,
      signIn,
      signOut,
      signOutOutrasSessoes,
      signUp,
      resetPassword,
    }),
    [
      user,
      session,
      loading,
      isReady,
      isAdmin,
      hasRole,
      rolesStatus,
      rolesError,
      signIn,
      signOut,
      signOutOutrasSessoes,
      signUp,
      resetPassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
