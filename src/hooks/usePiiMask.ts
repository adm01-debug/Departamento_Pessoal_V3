import { useContext, useMemo } from 'react';
import { AuthContext } from '@/contexts/AuthContext';
import { maskBankAccount, maskCpfDisplay, maskEmail, maskGeneric, maskPiiDeep, maskPisDisplay } from '@/utils/piiMask';

// Exibição condicionada por papel (LGPD) para valores já carregados:
// admin/rh veem PII completo — RH precisa de CPF/PIS para operar
// folha/admissão. Demais papéis recebem a versão mascarada.
// ATENÇÃO: isto é formatação de tela, NÃO controle de acesso. Quem impede
// o vazamento é o banco (view v_colaboradores_pii_projetada + rpc_colaboradores_rh).
export function usePiiMask() {
  const auth = useContext(AuthContext);
  const canViewPii = auth?.hasRole('admin') || auth?.hasRole('rh') || false;

  return useMemo(
    () => ({
      canViewPii,
      cpf: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskCpfDisplay(v)),
      pis: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskPisDisplay(v)),
      bankAccount: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskBankAccount(v)),
      email: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskEmail(v)),
      phone: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskGeneric(v)),
      /** Documento de identidade — mesma régua do CPF: só admin/rh vê inteiro. */
      rg: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskGeneric(v)),
      /** Endereço residencial. CEP/logradouro/número juntos localizam a pessoa. */
      endereco: (v: string | null | undefined) => (canViewPii ? (v ?? '') : maskGeneric(v)),
      // Chave PIX varia por tipo: CPF, Email, Telefone, CNPJ ou aleatória.
      pix: (tipo: string | null | undefined, chave: string | null | undefined) => {
        if (canViewPii) return chave ?? '';
        const t = (tipo ?? '').toLowerCase();
        if (t === 'cpf') return maskCpfDisplay(chave);
        if (t === 'email') return maskEmail(chave);
        return maskGeneric(chave);
      },
      // Mascara profunda para payloads arbitrários (auditoria, exports).
      deep: (v: unknown) => (canViewPii ? v : maskPiiDeep(v)),
    }),
    [canViewPii]
  );
}
