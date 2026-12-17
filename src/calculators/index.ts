export * from './trabalhistas';
export * from './adicionalNoturno';
// `calcularAdicionalNoturno` é a fórmula canônica do adicional noturno do
// projeto (hora reduzida 60/52.5 aplicada uma única vez). Exportada aqui para
// que o motor de folha (`utils/folhaCalc`) pare de manter uma cópia própria.
export { calcularAdicionalNoturno } from './beneficios';
