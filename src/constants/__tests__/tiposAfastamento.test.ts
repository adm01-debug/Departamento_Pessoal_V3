import { describe, expect, it } from 'vitest';
import {
  TIPOS_AFASTAMENTO,
  TIPOS_AFASTAMENTO_OPCOES,
  TIPOS_AFASTAMENTO_VALORES,
  rotuloCompactoTipoAfastamento,
  rotuloTipoAfastamento,
} from '../tiposAfastamento';

/**
 * O enum `tipo_afastamento` vem do banco. Se alguem acrescentar um valor la e
 * esquecer desta constante, a tela passa a mostrar o valor cru em vez do rotulo.
 * Este teste trava essa divergencia no CI.
 */
const ENUM_BANCO = [
  'doenca',
  'acidente_trabalho',
  'acidente_trajeto',
  'licenca_maternidade',
  'licenca_paternidade',
  'licenca_casamento',
  'licenca_obito',
  'licenca_nao_remunerada',
  'servico_militar',
  'mandato_sindical',
  'suspensao_disciplinar',
  'outros',
] as const;

describe('tiposAfastamento', () => {
  it('cobre exatamente o enum tipo_afastamento do banco', () => {
    expect([...TIPOS_AFASTAMENTO_VALORES].sort()).toEqual([...ENUM_BANCO].sort());
  });

  it('nao tem valor duplicado', () => {
    expect(new Set(TIPOS_AFASTAMENTO_VALORES).size).toBe(TIPOS_AFASTAMENTO_VALORES.length);
  });

  it('toda entrada tem rotulo e rotulo compacto preenchidos', () => {
    for (const t of TIPOS_AFASTAMENTO) {
      expect(t.rotulo.trim()).not.toBe('');
      expect(t.rotuloCompacto.trim()).not.toBe('');
    }
  });

  it('rotulo compacto nunca e maior que o completo', () => {
    for (const t of TIPOS_AFASTAMENTO) {
      expect(t.rotuloCompacto.length).toBeLessThanOrEqual(t.rotulo.length);
    }
  });

  it('traduz os valores conhecidos', () => {
    expect(rotuloTipoAfastamento('acidente_trabalho')).toBe('Acidente de trabalho');
    expect(rotuloTipoAfastamento('licenca_maternidade')).toBe('Licença maternidade');
  });

  it('devolve o valor cru quando nao reconhece, sem esconder o registro', () => {
    expect(rotuloTipoAfastamento('afastamento_legado')).toBe('afastamento_legado');
    expect(rotuloTipoAfastamento(null)).toBe('-');
    expect(rotuloTipoAfastamento(undefined)).toBe('-');
    expect(rotuloTipoAfastamento('')).toBe('-');
  });

  it('rotulo compacto cai para o valor cru em registro legado', () => {
    expect(rotuloCompactoTipoAfastamento('afastamento_legado')).toBe('afastamento_legado');
    expect(rotuloCompactoTipoAfastamento(null)).toBe('-');
  });

  it('as opcoes do formulario usam a mesma grafia do rotulo', () => {
    expect(TIPOS_AFASTAMENTO_OPCOES).toHaveLength(TIPOS_AFASTAMENTO.length);
    for (let i = 0; i < TIPOS_AFASTAMENTO.length; i += 1) {
      expect(TIPOS_AFASTAMENTO_OPCOES[i]).toEqual({
        value: TIPOS_AFASTAMENTO[i].valor,
        label: TIPOS_AFASTAMENTO[i].rotulo,
      });
    }
  });
});
