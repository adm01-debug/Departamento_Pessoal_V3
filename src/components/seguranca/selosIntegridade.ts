/**
 * Regras puras do painel de selos de integridade.
 *
 * Em arquivo próprio para o painel exportar só o componente (regra
 * `react-refresh/only-export-components`, que o `lint:ci` reprova com mais de
 * um aviso).
 */

/** Linha devolvida por `public.sec_verify_seals_admin()`. */
export interface SeloIntegridadeRow {
  tabela: string;
  selados: number;
  divergentes: number;
}

export interface ResumoSelos {
  tabelas: number;
  selados: number;
  divergentes: number;
  tabelasComDivergencia: number;
}

export function resumirSelos(linhas: SeloIntegridadeRow[]): ResumoSelos {
  return {
    tabelas: linhas.length,
    selados: linhas.reduce((soma, l) => soma + (l.selados ?? 0), 0),
    divergentes: linhas.reduce((soma, l) => soma + (l.divergentes ?? 0), 0),
    tabelasComDivergencia: linhas.filter((l) => (l.divergentes ?? 0) > 0).length,
  };
}

/** Divergência primeiro; depois mais selos; depois nome, para ordem estável. */
export function ordenarSelos(linhas: SeloIntegridadeRow[]): SeloIntegridadeRow[] {
  return [...linhas].sort((a, b) => {
    const porDivergencia = (b.divergentes ?? 0) - (a.divergentes ?? 0);
    if (porDivergencia !== 0) return porDivergencia;
    const porSelados = (b.selados ?? 0) - (a.selados ?? 0);
    if (porSelados !== 0) return porSelados;
    return a.tabela.localeCompare(b.tabela);
  });
}
