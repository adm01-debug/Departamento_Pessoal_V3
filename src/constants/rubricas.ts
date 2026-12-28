/**
 * Rubricas padrão de folha de pagamento (conforme eSocial).
 * Centralizado para sincronizar Frontend, Backend e Migrations.
 */

export type TipoRubrica = 'provento' | 'desconto' | 'informativa';

export interface RubricaPadrao {
  codigo: string;
  descricao: string;
  tipo: TipoRubrica;
  incide_inss: boolean;
  incide_irrf: boolean;
  incide_fgts: boolean;
}

export const RUBRICAS_PADRAO: RubricaPadrao[] = [
  {
    codigo: '1000',
    descricao: 'Salário Base',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1001',
    descricao: 'Horas Extras 50%',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1002',
    descricao: 'Horas Extras 100%',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1003',
    descricao: 'DSR sobre Horas Extras',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1004',
    descricao: 'Adicional Noturno',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1005',
    descricao: 'Adicional de Insalubridade',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1006',
    descricao: 'Adicional de Periculosidade',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1007',
    descricao: 'Salário Família',
    tipo: 'provento',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '1008',
    descricao: 'Gratificações',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  { codigo: '1009', descricao: 'Comissões', tipo: 'provento', incide_inss: true, incide_irrf: true, incide_fgts: true },

  {
    codigo: '5000',
    descricao: 'Desconto INSS',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5001',
    descricao: 'Desconto IRRF',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5002',
    descricao: 'Desconto Vale Transporte',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5003',
    descricao: 'Pensão Alimentícia',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5004',
    descricao: 'Adiantamento Salarial',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5005',
    descricao: 'Faltas e Atrasos',
    tipo: 'desconto',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },

  // Codigos que os motores de folha realmente emitem e que o catalogo canonico
  // ja possui (20261209140000_rubricas_catalogo_canonico.sql e
  // 20261214170000_qa133_rubricas_ferias_catalogo.sql). Sem estas entradas o
  // validador de rubrica do eSocial nao reconhece o codigo e deixa passar
  // incidencia divergente sem checar nada.
  {
    codigo: '1010',
    descricao: 'Salário-Família',
    tipo: 'provento',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5010',
    descricao: 'Desconto Vale Transporte',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5015',
    descricao: 'Pensão Alimentícia',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5016',
    descricao: 'Desconto Consignado',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5017',
    descricao: 'Adiantamento Salarial',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5020',
    descricao: 'Coparticipação de Benefício',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5099',
    descricao: 'Descontos Diversos',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },

  // O recibo de férias já pagou: sai na folha para não pagar duas vezes (natureza 9221 no eSocial).
  {
    codigo: '5018',
    descricao: 'Férias já pagas no recibo',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '5019',
    descricao: '1ª parcela do 13º já paga com as férias',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },

  // Ferias: na folha pelo recibo (_shared/feriasNaFolha.ts) e em gerar_rubricas_ferias (1050 a 1056).
  { codigo: '1050', descricao: 'Férias', tipo: 'provento', incide_inss: true, incide_irrf: true, incide_fgts: true },
  {
    codigo: '1051',
    descricao: '1/3 Constitucional Férias',
    tipo: 'provento',
    incide_inss: true,
    incide_irrf: true,
    incide_fgts: true,
  },
  {
    codigo: '1052',
    descricao: 'Abono Pecuniário',
    tipo: 'provento',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '1053',
    descricao: '1/3 sobre Abono',
    tipo: 'provento',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '1054',
    descricao: 'INSS Férias',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '1055',
    descricao: 'IRRF Férias',
    tipo: 'desconto',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
  {
    codigo: '1056',
    descricao: 'Adiantamento 13º nas Férias (Lei 4.749/65)',
    tipo: 'provento',
    incide_inss: false,
    incide_irrf: false,
    // A 1ª parcela não tem INSS nem IRRF, mas tem FGTS (Lei 8.036/90, art. 15).
    incide_fgts: true,
  },
  {
    // Só aparece com a chave DOBRA_FORA_DO_INSS ligada (_shared/tabelasLegais.ts).
    codigo: '1057',
    descricao: 'Dobra das férias vencidas',
    tipo: 'provento',
    incide_inss: false,
    incide_irrf: true,
    incide_fgts: false,
  },

  {
    codigo: '7000',
    descricao: 'FGTS (Base)',
    tipo: 'informativa',
    incide_inss: false,
    incide_irrf: false,
    incide_fgts: false,
  },
];
