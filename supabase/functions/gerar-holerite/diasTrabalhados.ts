/**
 * folha-paga-0335: a referência do holerite é o número de DIAS distintos com
 * marcação, não o número de batidas — quatro batidas no mesmo dia inflavam a
 * referência para quatro dias. Sem nenhum registro, mantém o padrão de 30.
 */
export function contarDiasComMarcacao(registros: Array<{ data?: string | null }> | null | undefined): number {
  const dias = new Set<string>();
  for (const r of registros ?? []) {
    if (r?.data) dias.add(r.data);
  }
  return dias.size || 30;
}
