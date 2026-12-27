/**
 * Onde cada feriado vale. Mesma regra de `public.feriado_vale_em` e
 * `public.local_do_colaborador` (migration 20261228130000): o feriado de São Paulo
 * não paga 100% a quem trabalha em Rio Verde.
 */
export interface Local {
  uf: string | null;
  cidade: string | null;
}

export interface FeriadoCadastrado extends Local {
  data: string;
}

/** 'Sao Paulo' e 'São Paulo' são a mesma cidade. */
const semAcento = (s: string | null | undefined): string =>
  (s ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const igual = (a: string | null | undefined, b: string | null | undefined): boolean => {
  const x = semAcento(a);
  const y = semAcento(b);
  return !x || !y || x === y;
};

/** Feriado sem lugar vale em todo lugar; lugar desconhecido recebe todos. */
export const feriadoValeEm = (f: Local, l: Local): boolean => igual(f.uf, l.uf) && igual(f.cidade, l.cidade);

/** Lugar da pessoa: o do departamento dela; sem isso, o da empresa. */
export function lugarPorDepartamento(
  departamentos: Array<Local & { nome: string }>,
  empresa: Local | null,
): (departamento: string | null | undefined) => Local {
  const chave = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();
  const porNome = new Map<string, Local>();
  for (const d of departamentos) if (d.uf && !porNome.has(chave(d.nome))) porNome.set(chave(d.nome), d);
  return (nome) => porNome.get(chave(nome)) ?? { uf: empresa?.uf ?? null, cidade: empresa?.cidade ?? null };
}
