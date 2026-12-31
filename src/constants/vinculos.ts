/** Vínculos de trabalho, na ordem do enum `tipo_contrato` do banco. */
export const VINCULOS = ['clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante'] as const;

export type Vinculo = (typeof VINCULOS)[number];

export const VINCULO_LABEL: Record<Vinculo, string> = {
  clt: 'CLT (Efetivo)',
  pj: 'PJ (Prestador)',
  estagiario: 'Estagiário',
  temporario: 'Temporário',
  intermitente: 'Intermitente',
  aprendiz: 'Jovem Aprendiz',
  representante: 'Representante comercial',
};

export const OPCOES_VINCULO = VINCULOS.map((value) => ({ value, label: VINCULO_LABEL[value] }));

/** Prestam serviço por contrato próprio: sem folha, ponto, férias, piso nem CNPJ de registro. */
export const semRegistro = (vinculo?: string | null) => vinculo === 'pj' || vinculo === 'representante';
