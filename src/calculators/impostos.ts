// Cálculos base: INSS, IRRF, FGTS
import type { FAIXAS_INSS_2026, FAIXAS_IRRF_2026 } from './tabelas';
import {
  DEDUCAO_DEPENDENTE_IRRF,
  ALIQUOTA_FGTS,
  TETO_INSS_2026,
  INSS_POR_ANO,
  IRRF_POR_ANO,
  IRRF_2026_ISENCAO_ATE,
  IRRF_2026_REDUCAO_ATE,
  IRRF_2026_REDUCAO_MAX,
  IRRF_2026_REDUCAO_A,
  IRRF_2026_REDUCAO_B,
} from './tabelas';

// Etapa 111 do QA: a mesma mensagem e o mesmo comportamento de
// `supabase/functions/_shared/inss.ts` — tabela de outro exercício nunca é usada.
//
// As constantes de `./tabelas` são a verdade homologada em código. O banco
// (`faixas_inss`/`faixas_irrf`) é a mesma verdade publicada pelo RH, e serve de
// override: quando o exercício existe lá, ele vence. Sem isso o exercício novo
// entrava no banco e o cálculo continuava lendo a constante — o número na tela
// ficava parado no ano em que o código foi compilado.
function tabelaPorAno<T>(tabelas: Record<number, T>, ano: number, imposto: 'INSS' | 'IRRF'): T {
  const override = faixasPublicadas[imposto]?.[ano];
  const tabela = override ?? tabelas[ano];
  if (!tabela) throw new Error(`Tabela ${imposto} não homologada para ${ano}`);
  return tabela as T;
}

/** Tabela vigente no exercício: a publicada pelo RH no banco ou, sem ela, a do código. */
export const tabelaINSS = (ano: number) => tabelaPorAno(INSS_POR_ANO, ano, 'INSS');
export const tabelaIRRF = (ano: number) => tabelaPorAno(IRRF_POR_ANO, ano, 'IRRF');

/** Faixas lidas do banco, por imposto e exercício. Ver `carregarFaixasDoBanco`. */
const faixasPublicadas: {
  INSS?: Record<number, { faixas: typeof FAIXAS_INSS_2026; teto: number }>;
  IRRF?: Record<number, { faixas: typeof FAIXAS_IRRF_2026; simplificado: number }>;
} = {};

/**
 * Publica no cálculo as faixas de INSS/IRRF que vieram de `faixas_inss` e
 * `faixas_irrf`. Chamado uma vez no boot (`carregarFaixasDoBanco`); até lá o
 * cálculo segue com as constantes, que são idênticas às do banco hoje.
 *
 * O `simplificado` do IRRF não está em `faixas_irrf` — ele vem de
 * `IRRF_POR_ANO`, e por isso só o `faixas` é substituído aqui.
 */
export function publicarFaixasDoBanco(
  inss: Record<number, { faixas: typeof FAIXAS_INSS_2026; teto: number }> | undefined,
  irrf: Record<number, { faixas: typeof FAIXAS_IRRF_2026; simplificado: number }> | undefined
): void {
  if (inss) faixasPublicadas.INSS = inss;
  if (irrf) faixasPublicadas.IRRF = irrf;
}

/** Só para teste: volta a usar exclusivamente as constantes de `./tabelas`. */
export function limparFaixasDoBanco(): void {
  delete faixasPublicadas.INSS;
  delete faixasPublicadas.IRRF;
}

interface FaixaINSSBanco {
  limite?: number | null;
  aliquota: number;
  teto?: number | null;
}

interface FaixaIRRFBanco {
  limite?: number | null;
  aliquota: number;
  deducao?: number | null;
}

/**
 * Traduz `faixas_inss` (uma linha por faixa, com `ano`) para o formato do
 * cálculo. `teto` vem repetido em todas as faixas do exercício; vale a maior.
 * Faixa sem `limite` é ignorada — o INSS tem teto e todas têm limite.
 */
export function inssDoBanco(linhas: FaixaINSSBanco[]): {
  faixas: typeof FAIXAS_INSS_2026;
  teto: number;
} | null {
  const validas = linhas.filter(
    (l): l is FaixaINSSBanco & { limite: number } => Number.isFinite(l.limite as number) && (l.limite as number) > 0
  );
  if (validas.length === 0) return null;

  const faixas = validas
    .slice()
    .sort((a, b) => a.limite - b.limite)
    .map((l) => ({ limite: l.limite, aliquota: l.aliquota }));

  const tetos = validas.map((l) => l.teto).filter((t): t is number => Number.isFinite(t as number));
  const teto = tetos.length > 0 ? Math.max(...tetos) : faixas[faixas.length - 1].limite;

  // Sem teto explícito no banco o resultado seria diferente do homologado:
  // melhor seguir com a constante do que publicar uma tabela incompleta.
  if (!Number.isFinite(teto) || teto <= 0) return null;

  return { faixas, teto };
}

/**
 * Traduz `faixas_irrf` para o formato do cálculo. `limite` nulo significa
 * "sem teto" e vira `Infinity`, como nas constantes.
 */
export function irrfDoBanco(
  linhas: FaixaIRRFBanco[],
  simplificado: number
): { faixas: typeof FAIXAS_IRRF_2026; simplificado: number } | null {
  if (linhas.length === 0) return null;

  const faixas = linhas
    .slice()
    .sort((a, b) => (a.limite ?? Number.MAX_SAFE_INTEGER) - (b.limite ?? Number.MAX_SAFE_INTEGER))
    .map((l) => ({
      limite: l.limite === null || l.limite === undefined ? Infinity : l.limite,
      aliquota: l.aliquota,
      deducao: l.deducao ?? 0,
    }));

  // O cálculo depende de exatamente uma faixa sem teto no topo.
  const semTeto = faixas.filter((f) => f.limite === Infinity).length;
  if (semTeto !== 1 || faixas[faixas.length - 1].limite !== Infinity) return null;

  return { faixas, simplificado };
}

// INSS progressivo em centavos: soma as contribuições das faixas em
// milésimos de centavo e trunca o total uma vez — acumular em float perdia
// 1 centavo em bases com centavos na fronteira da faixa (ex.: 1.700,50).
// Mesma convenção das edge functions (_shared/inss.ts). `ano` seleciona a
// tabela por ano-calendário. Ano sem tabela homologada FALHA (etapa 111 do QA):
// antes caía na tabela mais próxima e inventava o imposto, enquanto a edge
// recusava o mesmo caso — front e edge agora erram juntos e para o mesmo lado.
export function calcularINSS(salarioBruto: number, ano: number): number {
  if (!(salarioBruto > 0)) return 0; // captura também NaN/negativos

  const { faixas, teto } = tabelaINSS(ano);

  const baseCents = BigInt(Math.round(salarioBruto * 100));
  const tetoCents = BigInt(Math.round(teto * 100));
  const b = baseCents < tetoCents ? baseCents : tetoCents;

  let inssMilesimos = 0n;
  let anterior = 0n;
  for (const faixa of faixas) {
    if (b <= anterior) break;
    const limite = BigInt(Math.round(faixa.limite * 100));
    const aliquota = BigInt(Math.round(faixa.aliquota * 1000));
    const faixaCents = (b < limite ? b : limite) - anterior;
    inssMilesimos += faixaCents * aliquota;
    anterior = limite;
    if (b <= limite) break;
  }

  // IN RFB 2110/2022: truncar (não arredondar) na 2ª casa decimal
  return Number(inssMilesimos / 1000n) / 100;
}

export function calcularIRRF(
  salarioBruto: number,
  dependentes = 0,
  outrasDeducoes = 0,
  // Pensão alimentícia recebida é isenta de IRRF (Art. 6°, XXXIII, Lei 7.713/88)
  isPensaoAlimenticia = false,
  ano: number
): number {
  if (!(salarioBruto > 0)) return 0; // captura também NaN/negativos
  if (isPensaoAlimenticia) return 0; // rendimento isento — sem incidência de IRRF

  const descontoINSS = calcularINSS(salarioBruto, ano);

  // Tabela por ano-calendário, exata (sem cair no ano vizinho — etapa 111).
  const { faixas, simplificado } = tabelaIRRF(ano);

  // Opção 1: Deduções Legais
  const baseCalculoLegal = salarioBruto - descontoINSS - dependentes * DEDUCAO_DEPENDENTE_IRRF - outrasDeducoes;

  // Opção 2: Desconto Simplificado
  const baseCalculoSimplificado = salarioBruto - simplificado;

  // A Receita Federal utiliza a base que for mais benéfica para o contribuinte (menor imposto)
  const baseCalculo = Math.max(0, Math.min(baseCalculoLegal, baseCalculoSimplificado));

  if (baseCalculo <= 0) return 0;

  // Mesma convenção do INSS: centavos inteiros por faixa, truncamento único.
  const baseCents = BigInt(Math.round(baseCalculo * 100));
  let impostoMilesimos = 0n;
  let anteriorIrrf = 0n;
  for (const faixa of faixas) {
    if (baseCents <= anteriorIrrf) break;
    const limite = faixa.limite === Infinity ? baseCents : BigInt(Math.round(faixa.limite * 100));
    const aliquota = BigInt(Math.round(faixa.aliquota * 1000));
    const faixaCents = (baseCents < limite ? baseCents : limite) - anteriorIrrf;
    impostoMilesimos += faixaCents * aliquota;
    anteriorIrrf = limite;
    if (baseCents <= limite) break;
  }

  // IN RFB 2110/2022: truncar (não arredondar) na 2ª casa decimal
  const imposto = Math.max(0, Number(impostoMilesimos / 1000n) / 100);

  // Lei 15.270/2025: redução do imposto devido a partir de jan/2026 sobre os
  // rendimentos tributáveis mensais (salário bruto, não a base de cálculo).
  if (ano >= 2026 && salarioBruto <= IRRF_2026_REDUCAO_ATE) {
    const reducao =
      salarioBruto <= IRRF_2026_ISENCAO_ATE
        ? Math.min(imposto, IRRF_2026_REDUCAO_MAX)
        : Math.max(0, IRRF_2026_REDUCAO_A - IRRF_2026_REDUCAO_B * salarioBruto);
    return Math.max(0, Math.round((imposto - reducao) * 100) / 100);
  }

  return imposto;
}

export function calcularFGTS(salarioBruto: number): number {
  if (!(salarioBruto > 0)) return 0; // captura também NaN/negativos
  // IN RFB 2110/2022: truncar (não arredondar) na 2ª casa decimal
  return Math.trunc(salarioBruto * ALIQUOTA_FGTS * 100) / 100;
}
