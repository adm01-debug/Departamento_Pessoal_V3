import type { DivisorPorData } from '@/calculators/tabelas';
import { formatDate } from '@/utils/format';

/** Junta os divisores que os itens da folha gravaram em `detalhes.divisor_hora`, sem repetir, por data. */
export function divisoresUsados(detalhes: unknown[]): DivisorPorData[] {
  const usados = new Map<string, DivisorPorData>();
  for (const d of detalhes) {
    const lista = (d as { divisor_hora?: unknown } | null)?.divisor_hora;
    if (!Array.isArray(lista)) continue;
    for (const { de, horas } of lista as DivisorPorData[]) usados.set(`${de}|${horas}`, { de, horas });
  }
  return [...usados.values()].sort((a, b) => a.de.localeCompare(b.de));
}

/** "salário ÷ 210, desde 16/12/2026"; sem data é a jornada menor do cadastro de alguém. */
export function descreverDivisor({ de, horas }: DivisorPorData): string {
  return de ? `salário ÷ ${horas}, desde ${formatDate(de)}` : `salário ÷ ${horas}, pela jornada do cadastro`;
}
