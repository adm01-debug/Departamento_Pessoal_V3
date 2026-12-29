import type { CandidatoRow } from '@/types/recrutamento';

/**
 * Regras do formulário de candidato, fora do componente para o arquivo do
 * diálogo exportar só componente (react-refresh) e para o teste cobrir a
 * validação sem renderizar. Espelha `candidatoSchema`
 * (src/schemas/recrutamento.ts:28) para o erro aparecer antes do servidor.
 */
export interface CandidatoFormValores {
  nome: string;
  email: string | null;
  telefone: string | null;
  cpf: string | null;
  linkedin: string | null;
  formacao: string | null;
  experiencia_anos: number | null;
  pretensao_salarial: number | null;
  origem: string | null;
  observacoes: string | null;
  resumo_para_gestor: string | null;
}

/** Mesma regra de `candidatos_resumo_sem_contato` no banco: e-mail, CPF ou telefone com DDD. */
const TEM_CONTATO = /@|\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}|\(?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}/;

export function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

export function validarCandidato(v: CandidatoFormValores): string | null {
  if (!v.nome.trim()) return 'Informe o nome do candidato.';
  if (v.nome.trim().length > 200) return 'O nome passa de 200 caracteres.';
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return 'E-mail inválido.';
  if (v.cpf && v.cpf.length !== 11) return 'O CPF precisa ter 11 dígitos.';
  if (v.experiencia_anos !== null && (v.experiencia_anos < 0 || v.experiencia_anos > 70))
    return 'Anos de experiência deve ficar entre 0 e 70.';
  if (v.pretensao_salarial !== null && v.pretensao_salarial < 0) return 'A pretensão salarial não pode ser negativa.';
  if (v.resumo_para_gestor && TEM_CONTATO.test(v.resumo_para_gestor))
    return 'O resumo para o gestor não leva e-mail, telefone nem CPF.';
  return null;
}
