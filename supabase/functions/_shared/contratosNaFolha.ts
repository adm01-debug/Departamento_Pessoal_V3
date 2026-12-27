/**
 * Quem a folha calcula: só empregado, por lista do que entra. PJ e representante
 * recebem por conta a pagar. Estagiário não é empregado (Lei 11.788/2008, art. 3º):
 * a bolsa não tem INSS nem FGTS, e a folha não tem esse cálculo. Sem tipo de
 * contrato também não entra; a tela mostra quem ficou de fora (ForaDaFolhaAviso).
 */
export const CONTRATOS_NA_FOLHA: Array<'clt' | 'temporario' | 'intermitente' | 'aprendiz'> = [
  'clt',
  'temporario',
  'intermitente',
  'aprendiz',
];
