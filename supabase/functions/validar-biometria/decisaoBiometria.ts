// Etapa 208 / IN-09: a ausência de resposta do verificador não pode ser lida
// como reprovação. Depois do QA-043 esta função não chama provedor de IA
// (LGPD art. 5, II): ela só decide entre "pendente por falta de cadastro" e
// "pendente por fila de conferência humana". Nenhum caminho produz veredito
// automático, então `fn_audit_biometric_failure` não é disparada por falha
// técnica — que era o defeito original (`isMatch=false` servindo de inicial
// e de resultado ao mesmo tempo).
export type StatusBiometria = 'pendente' | 'valido' | 'invalido';

export interface DecisaoBiometria {
  status: StatusBiometria;
  analise: string;
  validadoPor: string;
  requerConferenciaHumana: boolean;
}

export function decidirBiometria(temFotoReferencia: boolean): DecisaoBiometria {
  if (!temFotoReferencia) {
    return {
      status: 'pendente',
      analise: 'Foto de referencia nao cadastrada. Necessario atualizacao cadastral.',
      validadoPor: 'System Guard',
      requerConferenciaHumana: true,
    };
  }
  return {
    status: 'pendente',
    analise: 'Foto registrada para conferencia humana. Nao ha verificacao automatica de identidade.',
    validadoPor: 'Fila de conferencia humana (RH)',
    requerConferenciaHumana: true,
  };
}
