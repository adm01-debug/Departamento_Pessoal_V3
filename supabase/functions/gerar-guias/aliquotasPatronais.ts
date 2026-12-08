/**
 * Alíquotas patronais em pontos-base (1/10000) a partir do cadastro da empresa.
 *
 * Antes `gerar-guias` usava 20% de INSS patronal, 3% de RAT e 5,8% de terceiros
 * fixos, sem olhar `empresas.regime_tributario`, `rat`, `fap`, `terceiros` nem
 * `aliquota_encargos_folha` — o que gerava GPS acima ou abaixo do devido.
 * `rat`, `fap`, `terceiros` e `aliquota_encargos_folha` guardam frações
 * (0,03 = 3%), como na tela Configurações > Empresa.
 */
export interface EmpresaEncargos {
  regime_tributario?: string | null;
  rat?: number | null;
  fap?: number | null;
  terceiros?: number | null;
  aliquota_encargos_folha?: number | null;
}

export interface AliquotasPatronaisBp {
  inssPatronal: bigint;
  rat: bigint;
  terceiros: bigint;
}

const paraBp = (fracao: number) => BigInt(Math.round(fracao * 10000));
const num = (v: number | null | undefined, padrao = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? v : padrao;

export function aliquotasPatronaisBp(empresa: EmpresaEncargos | null | undefined): AliquotasPatronaisBp {
  const e = empresa ?? {};
  if (e.regime_tributario === 'simples_nacional' || e.regime_tributario === 'mei') {
    // Contribuição patronal está dentro do DAS.
    return { inssPatronal: 0n, rat: 0n, terceiros: 0n };
  }
  if (typeof e.aliquota_encargos_folha === 'number' && Number.isFinite(e.aliquota_encargos_folha)) {
    // Alíquota efetiva revisada substitui o bloco INSS + RAT + terceiros.
    return { inssPatronal: paraBp(e.aliquota_encargos_folha), rat: 0n, terceiros: 0n };
  }
  return {
    inssPatronal: 2000n,
    rat: paraBp(num(e.rat, 0.02) * num(e.fap, 1)),
    terceiros: paraBp(num(e.terceiros, 0.058)),
  };
}
