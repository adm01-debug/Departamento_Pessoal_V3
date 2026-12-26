import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { queryClient } from '@/lib/queryClient';
import { SESSION_FP_KEY, comPrazo, enviarOuGuardarBatidas, limparSessaoLocal } from '@/lib/sessaoLocal';

// Só entra o que não muda durante o uso: tela e fuso mudam ao acoplar um monitor ou
// viajar e derrubavam a sessão. O prefixo identifica a fórmula: valor gravado por
// versão anterior é regravado em vez de virar anomalia na publicação.
const FP_VERSAO = 'v2:';

function computeSessionFingerprint(): string {
  const components = [navigator.userAgent, navigator.language, navigator.hardwareConcurrency?.toString() || ''];
  let hash = 0;
  const str = components.join('|');
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return FP_VERSAO + hash.toString(36);
}

async function forceLogout(reason: string) {
  queryClient.removeQueries();
  queryClient.clear();
  // Nesta ordem: o envio das batidas e a revogação no servidor precisam do token,
  // e trocar de página antes de terminar cancelaria os dois.
  await enviarOuGuardarBatidas();
  await comPrazo(supabase.auth.signOut());
  limparSessaoLocal();
  window.location.href = `/login?reason=${encodeURIComponent(reason)}`;
}

export function useSecurityMonitor() {
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    let encerrando = false;
    const encerrar = () => {
      if (encerrando) return;
      encerrando = true;
      void forceLogout('session_anomaly');
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user?.id) {
        lastUserId.current = null;
        return;
      }

      const currentId = session.user.id;

      // Detect unexpected user change mid-session (potential session fixation)
      if (lastUserId.current && lastUserId.current !== currentId) {
        encerrar();
        return;
      }

      lastUserId.current = currentId;

      // Session fingerprint binding — detect token theft across browsers
      const currentFp = computeSessionFingerprint();
      const storedFp = sessionStorage.getItem(SESSION_FP_KEY);

      if (!storedFp?.startsWith(FP_VERSAO)) {
        sessionStorage.setItem(SESSION_FP_KEY, currentFp);
      } else if (storedFp !== currentFp) {
        encerrar();
        return;
      }
    });

    return () => subscription?.unsubscribe();
  }, []);
}
