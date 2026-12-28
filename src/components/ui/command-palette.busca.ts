/**
 * E129: busca do CommandPalette — pontuação por qualidade da correspondência e
 * normalização de acentos. Módulo próprio para o componente continuar exportando
 * só componentes (react-refresh/only-export-components).
 */
/** Campos que a busca lê. O palette passa `CommandItem` inteiro e recebe de volta o mesmo tipo. */
export interface ComandoBuscavel {
  label: string;
  description?: string;
  keywords?: string[];
}

/* ─── Busca ─── */
/**
 * E129: ordena por qualidade da correspondência — rótulo que começa com o termo,
 * palavra do rótulo que começa com o termo, rótulo que contém, palavra-chave ou
 * descrição que contém e, por último, letras em sequência.
 */
export function filtrarComandos<T extends ComandoBuscavel>(comandos: T[], termo: string): T[] {
  const q = normalizar(termo.trim());
  if (!q) return comandos;
  const pontuar = (c: ComandoBuscavel): number => {
    const rotulo = normalizar(c.label);
    if (rotulo.startsWith(q)) return 0;
    if (rotulo.split(/\s+/).some((palavra) => palavra.startsWith(q))) return 1;
    if (rotulo.includes(q)) return 2;
    const extras = [c.description ?? '', ...(c.keywords ?? [])];
    if (extras.some((extra) => normalizar(extra).includes(q))) return 3;
    return fuzzyMatch(c.label, q) || extras.some((extra) => fuzzyMatch(extra, q)) ? 4 : 5;
  };
  return comandos
    .map((c, indice) => ({ c, indice, nota: pontuar(c) }))
    .filter((item) => item.nota < 5)
    .sort((a, b) => a.nota - b.nota || a.indice - b.indice)
    .map((item) => item.c);
}

/* ─── Fuzzy match ─── */
/** E129: "ferias" e "férias" são a mesma busca. */
export function normalizar(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function fuzzyMatch(text: string, query: string): boolean {
  const t = normalizar(text);
  const q = normalizar(query);
  // Direct includes
  if (t.includes(q)) return true;
  // Fuzzy: all chars in order
  let ti = 0;
  for (let qi = 0; qi < q.length; qi++) {
    const found = t.indexOf(q[qi], ti);
    if (found === -1) return false;
    ti = found + 1;
  }
  return true;
}

