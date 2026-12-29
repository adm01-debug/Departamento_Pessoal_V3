/**
 * A batida corrigida continua guardada em `batidas_ponto`, com `desconsiderada_em`, e deixa de contar no dia.
 * O filtro é feito aqui, e não na consulta, porque a função entra no ar antes de a coluna existir.
 */
export function contamNoDia<T extends object>(batidas: T[] | null | undefined): T[] {
  return (batidas ?? []).filter((b) => !(b as { desconsiderada_em?: string | null }).desconsiderada_em);
}
