/**
 * Rótulos legíveis para valores de domínio (tipo, categoria, prioridade, método...).
 * O código do banco continua sendo o valor de filtro, exportação e payload;
 * só o texto exibido ao usuário passa por `rotulo`.
 */
export const ROTULOS: Record<string, string> = {
  // Canal de ética — categoria
  assedio: 'Assédio',
  discriminacao: 'Discriminação',
  conflito_interesse: 'Conflito de interesse',
  seguranca: 'Segurança',
  // Canal de ética — prioridade
  critica: 'Crítica',
  media: 'Média',
  // Benefícios
  alimentacao: 'Alimentação',
  farmacia: 'Farmácia',
  educacao: 'Educação',
  saude: 'Saúde',
  odontologico: 'Odontológico',
  alimenticia: 'Alimentícia',
  doenca_grave: 'Doença grave',
  transporte: 'Transporte',
  vida: 'Seguro de vida',
  outros: 'Outros',
  // Tipos de afastamento e acidente
  tipico: 'Típico',
  trajeto: 'Trajeto',
  doenca_ocupacional: 'Doença ocupacional',
  // Controle de acesso
  cracha: 'Crachá',
  qrcode: 'QR Code',
  nfc: 'NFC',
  // Jornada / escala / ASO
  padrao: 'Padrão',
  flexivel: 'Flexível',
  periodico: 'Periódico',
  retorno_trabalho: 'Retorno ao trabalho',
  mudanca_funcao: 'Mudança de função',
  // Custo por tipo de benefício (dashboard de benefícios)
  auxilio_creche: 'Auxílio creche',
  cesta_basica: 'Cesta básica',
  plano_odonto: 'Plano odontológico',
  plano_saude: 'Plano de saúde',
  seguro_vida: 'Seguro de vida',
  vale_alimentacao: 'Vale alimentação',
  vale_refeicao: 'Vale refeição',
  vale_transporte: 'Vale transporte',
  // Vale alimentação / refeição
  va: 'Vale alimentação',
  vr: 'Vale refeição',
  // Auditoria
  insert: 'Inclusão',
  update: 'Alteração',
  delete: 'Exclusão',
  execute_calc: 'Cálculo',
};

/** Busca pelo valor exato, depois em minúsculas; sem correspondência, humaniza o código. */
export function rotulo(valor?: string | null, vazio = '—'): string {
  if (valor === null || valor === undefined || valor === '') return vazio;
  const direto = ROTULOS[valor];
  if (direto) return direto;
  const minusculo = ROTULOS[valor.toLowerCase()];
  if (minusculo) return minusculo;
  const humanizado = valor.replace(/_/g, ' ');
  return humanizado.charAt(0).toUpperCase() + humanizado.slice(1);
}
