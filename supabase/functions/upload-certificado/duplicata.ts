/**
 * Etapa 201 do QA (ER-30).
 *
 * O upload fazia um `insert` puro: duplo clique gravava dois certificados para
 * a mesma empresa e quem fosse assinar não sabia qual era o válido. A regra de
 * "é a mesma credencial?" fica aqui, isolada, para ser provada sem subir a edge.
 *
 * Identidade da credencial = empresa + subject (nome do titular) + validade
 * final + ativo. O `valid_to` entra porque renovação com a mesma titularidade
 * tem data nova; o `subject` sozinho recusaria renovação legítima.
 */
export interface ChaveCertificado {
  empresaId: string;
  subject: string;
  validTo: string;
}

export const CODIGO_DUPLICADO = 'CERTIFICADO_DUPLICADO';

export function chaveCertificado(c: ChaveCertificado): string {
  return [
    String(c.empresaId).trim().toLowerCase(),
    String(c.subject).trim().toLowerCase(),
    String(c.validTo).trim(),
  ].join('|');
}

/** Mensagem entregue ao RH quando já existe certificado com a mesma identidade. */
export function mensagemDuplicado(existenteId: string): string {
  return `Já existe um certificado ativo para esta empresa com o mesmo titular e a mesma validade (id ${existenteId}). ` +
    'Nada foi gravado — se a intenção é substituir, revogue o certificado atual antes de subir outro.';
}

/**
 * Consulta a duplicata lógica. Devolve o id existente, `null` quando livre e
 * lança quando a própria consulta falha (não dá para garantir unicidade).
 */
export async function buscarCertificadoDuplicado(
  admin: {
    from: (t: string) => any;
  },
  c: ChaveCertificado,
): Promise<string | null> {
  const { data, error } = await admin
    .from('certificados_digitais')
    .select('id')
    .eq('empresa_id', c.empresaId)
    .eq('subject', c.subject)
    .eq('valid_to', c.validTo)
    .eq('ativo', true)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data?.id as string | undefined) ?? null;
}
