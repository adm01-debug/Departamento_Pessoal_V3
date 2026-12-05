/**
 * Alíquota patronal efetiva sobre a folha, por regime tributário.
 *
 * Fonte única do cálculo: usada pelo resumo da tela de folha e pelas guias
 * (GPS/DARF/FGTS). Antes o custo da empresa era fixo em 27,8% e as guias
 * usavam 20% + 3% + 5,8% fixos, ignorando o cadastro da empresa
 * (`empresas.rat`, `fap`, `terceiros`, `regime_tributario`).
 *
 * Regimes:
 * - `simples_nacional` / `mei`: a contribuição patronal está dentro do DAS,
 *   então a alíquota é zero (só INSS do empregado e FGTS seguem separados).
 * - `lucro_presumido` / `lucro_real`: 20% de INSS patronal + RAT × FAP +
 *   terceiros, salvo quando a empresa informa `aliquota_encargos_folha`
 *   (alíquota efetiva revisada, ex.: desoneração da folha).
 */

export interface EncargosEmpresa {
  regime_tributario?: string | null;
  rat?: number | null;
  fap?: number | null;
  terceiros?: number | null;
  aliquota_encargos_folha?: number | null;
}

export interface AliquotasPatronais {
  inssPatronal: number;
  rat: number;
  terceiros: number;
  total: number;
  /** `true` quando `aliquota_encargos_folha` foi usada e substituiu o cálculo. */
  efetiva: boolean;
}

/** RAT padrão (1%) quando a empresa não informou; 20% do INSS patronal. */
const INSS_PATRONAL_PADRAO = 0.2;
const RAT_PADRAO = 0.02;

const num = (v: number | null | undefined, padrao = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? v : padrao;

export function aliquotasPatronais(empresa: EncargosEmpresa | null | undefined): AliquotasPatronais {
  if (!empresa) return { inssPatronal: 0, rat: 0, terceiros: 0, total: 0, efetiva: false };

  const regime = empresa.regime_tributario ?? null;
  if (regime === 'simples_nacional' || regime === 'mei') {
    return { inssPatronal: 0, rat: 0, terceiros: 0, total: 0, efetiva: false };
  }

  const efetivaInformada = empresa.aliquota_encargos_folha;
  if (typeof efetivaInformada === 'number' && Number.isFinite(efetivaInformada) && efetivaInformada >= 0) {
    return { inssPatronal: efetivaInformada, rat: 0, terceiros: 0, total: efetivaInformada, efetiva: true };
  }

  const inssPatronal = INSS_PATRONAL_PADRAO;
  const rat = num(empresa.rat, RAT_PADRAO) * num(empresa.fap, 1);
  const terceiros = num(empresa.terceiros, 0);
  return {
    inssPatronal,
    rat,
    terceiros,
    total: inssPatronal + rat + terceiros,
    efetiva: false,
  };
}
