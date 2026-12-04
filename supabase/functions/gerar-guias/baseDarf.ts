// Etapa 107 (RN-03): a DARF é o IRRF efetivamente retido na competência.
// A regra fica isolada aqui para ser provada sem subir a edge inteira.

/** Status de folha cujo conteúdo já reflete o cálculo real do mês. */
export function competenciaTemFolha(status: string | null | undefined): boolean {
  return status === 'calculada' || status === 'fechada' || status === 'paga';
}

export interface BaseDarf {
  origem: 'folha' | 'cadastro';
  valorCents: bigint;
  /** Valor que o cadastro daria; só quando a folha é a base (diferença auditável). */
  estimativaCadastroCents: bigint | null;
  aviso?: string;
}

/**
 * Escolhe a base da DARF. `irrfFolhaCents === null` significa "não há folha
 * calculada nesta competência": a guia vira estimativa pelo cadastro e a
 * resposta carrega o aviso, para o RH não conciliar um número que não é
 * retenção real.
 */
export function baseDaDarf(irrfFolhaCents: bigint | null, irrfCadastroCents: bigint): BaseDarf {
  if (irrfFolhaCents !== null) {
    return {
      origem: 'folha',
      valorCents: irrfFolhaCents,
      estimativaCadastroCents: irrfFolhaCents === irrfCadastroCents ? null : irrfCadastroCents,
    };
  }
  return {
    origem: 'cadastro',
    valorCents: irrfCadastroCents,
    estimativaCadastroCents: null,
    aviso:
      'Guia estimada pelo salário do cadastro: esta competência ainda não tem folha calculada. Calcule a folha para o valor refletir o IRRF retido.',
  };
}
