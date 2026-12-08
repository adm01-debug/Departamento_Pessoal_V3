/**
 * @fileoverview Barrel re-export — mantém compatibilidade com imports existentes.
 * Módulos movidos para arquivos separados dentro de src/calculators/
 */
export { SALARIO_MINIMO_2026 } from './tabelas';
export { calcularINSS, calcularIRRF, calcularFGTS } from './impostos';
export { calcularHorasExtras, calcularDSR, calcular13Salario } from './trabalhista-base';
export {
  calcularDecimo13,
  calcularFerias,
  calcularAdicionalNoturno,
  calcularPericulosidade,
  calcularInsalubridade,
  calcularDescontoVT,
  calcularPensaoAlimenticia,
  calcularSobreaviso,
  calcularProntidao,
  calcularGratificacao,
  calcularComissao,
  calcularAdicionalTransferencia,
  calcularSalarioMaternidade,
  calcularAuxilioDoenca,
  calcularDiarias,
  calcularQuilometragem,
  calcularMedias,
  calcularValeAlimentacao,
  calcularPlanoSaude,
} from './beneficios';
export type { ParamsDecimo13, GrauInsalubridade } from './beneficios';
export { calcularRescisao, calcularSeguroDesemprego, calcularEncargos, calcularProRata, calcularPLR } from './rescisao';
export type { TipoRescisao } from './rescisao';
