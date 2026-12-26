// Guarda contra a segunda implementação divergente de validador de documento.
//
// O repositório já teve QUATRO implementações de validação de CPF até a etapa
// 139 juntá-las em src/lib/documentos.ts. O CNPJ agora existe nos dois lados
// — src/lib/documentos.ts (front) e supabase/functions/_shared/documentos.ts
// (edge) — porque as Edge Functions não importam valor de src/, só tipo.
//
// Este teste importa OS DOIS e compara, no mesmo molde de
// src/calculators/__tests__/paridade-fiscal.test.ts: se alguém corrigir um
// lado e esquecer o outro, reprova antes do merge.
import { describe, expect, it } from 'vitest';
import { somenteDigitos as frontDigitos, validarCNPJ as frontCNPJ } from '@/lib/documentos';
import {
  somenteDigitos as edgeDigitos,
  validarCNPJ as edgeCNPJ,
} from '../../../supabase/functions/_shared/documentos.ts';

// Válidos reais, inválidos por dígito, por tamanho, por repetição e por forma.
const CASOS = [
  '00000000000191', // Banco do Brasil
  '34028316000103', // Correios
  '11222333000181',
  '11.222.333/0001-81',
  '04252011000110',
  '11222333000182', // 2º dígito errado
  '11222333000171', // 1º dígito errado
  '1122233300018', // curto
  '112223330001811', // longo
  '11111111111111',
  '00000000000000',
  '12ABC34501DE35', // alfanumérico (NT RFB 2025.001)
  '',
  '   ',
  'não é cnpj',
];

describe('paridade validarCNPJ front × edge', () => {
  for (const caso of CASOS) {
    it(`"${caso || '(vazio)'}" decide igual nos dois lados`, () => {
      expect(edgeCNPJ(caso)).toBe(frontCNPJ(caso));
    });
  }

  it('null e undefined decidem igual nos dois lados', () => {
    expect(edgeCNPJ(null)).toBe(frontCNPJ(null));
    expect(edgeCNPJ(undefined)).toBe(frontCNPJ(undefined));
  });

  it('somenteDigitos normaliza igual nos dois lados', () => {
    for (const caso of CASOS) {
      expect(edgeDigitos(caso)).toBe(frontDigitos(caso));
    }
    expect(edgeDigitos(12345)).toBe(frontDigitos(12345));
  });
});
