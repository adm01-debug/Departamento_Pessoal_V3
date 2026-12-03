import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { EdgeFunctionInvokeError } from '@/services/edgeFunctionsService';

/** Etapa 310: código devolvido pelas edges que exigem sessão aal2. */
export const AAL2_REQUIRED_CODE = 'AAL2_REQUIRED';

export function isAal2Required(error: unknown): boolean {
  return error instanceof EdgeFunctionInvokeError && error.code === AAL2_REQUIRED_CODE;
}

/**
 * Etapa 310: elevação de sessão (aal1 → aal2) disparada quando uma edge
 * responde `AAL2_REQUIRED`. Mesmo mecanismo que `ProtectedRoute` usa no
 * primeiro acesso: `mfa.listFactors` + `mfa.challengeAndVerify`.
 */
export function useStepUpMfa() {
  const [pending, setPending] = useState(false);
  const [factorId, setFactorId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [noEnrolledFactor, setNoEnrolledFactor] = useState(false);

  const begin = useCallback(async () => {
    setError('');
    setNoEnrolledFactor(false);
    const { data } = await supabase.auth.mfa.listFactors();
    const totp = data?.totp?.find((f) => f.status === 'verified');
    if (!totp) {
      setNoEnrolledFactor(true);
      return false;
    }
    setFactorId(totp.id);
    setPending(true);
    return true;
  }, []);

  const verify = useCallback(
    async (code: string) => {
      if (!factorId) return false;
      setLoading(true);
      setError('');
      try {
        const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
          factorId,
          code: code.replace(/\s/g, ''),
        });
        if (verifyError) throw verifyError;
        setPending(false);
        return true;
      } catch {
        setError('Código inválido ou expirado. Tente novamente.');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [factorId]
  );

  const cancel = useCallback(() => {
    setPending(false);
    setError('');
  }, []);

  return { pending, loading, error, noEnrolledFactor, begin, verify, cancel };
}
