export * from './trabalhistas';
// `calcularAdicionalNoturno` é a fórmula canônica do adicional noturno do
// projeto (hora reduzida 60/52.5 aplicada uma única vez). Exportada aqui para
// que o motor de folha (`utils/folhaCalc`) pare de manter uma cópia própria.
export { calcularAdicionalNoturno } from './beneficios';
export {
  HORA_NOTURNA_INICIO_MIN,
  HORA_NOTURNA_FIM_MIN,
  FATOR_HORA_REDUZIDA,
  horaParaMinutos,
  minutosNoturnos,
  calcularAdicionalNoturnoPorJanela,
} from './adicionalNoturno';
export type { ResultadoAdicionalNoturno } from './adicionalNoturno';
