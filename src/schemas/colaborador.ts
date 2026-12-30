import { VINCULOS } from '@/constants/vinculos';
import { z } from 'zod';
import { uuidPg } from './common';
import { validarCPF, validarPIS } from '@/lib/documentos';
import { SALARIO_MINIMO_POR_ANO } from '@/calculators/tabelas';
import { faixaIdade, idadeNaAdmissao } from '@/lib/regrasTrabalhistas';
import { ESTADOS_CIVIS_VALORES } from '@/constants/estadosCivis';

/**
 * Etapa 140 do QA: contrato parcial (CLT art. 58-A) e aprendiz (CLT art. 428)
 * podem ficar abaixo do minimo por hora/mes. Para os demais, o piso e o
 * salario minimo nacional.
 */
const TIPOS_COM_PISO_PROPRIO = new Set(['aprendiz', 'intermitente', 'estagiario', 'representante']);

/**
 * Mínimo do ano corrente ou, se a admissão for em ano futuro, o do ano dela.
 * Exercício ainda sem valor homologado usa o último conhecido: a ficha não pode
 * ficar impossível de salvar à espera do decreto.
 */
function pisoNacional(dataAdmissao: string): number {
  const ano = Math.max(new Date().getFullYear(), Number(dataAdmissao.slice(0, 4)) || 0);
  const anos = Object.keys(SALARIO_MINIMO_POR_ANO).map(Number);
  return SALARIO_MINIMO_POR_ANO[Math.max(...anos.filter((a) => a <= ano))];
}

function pisoAceito(salario: number, tipoContrato: string, dataAdmissao: string, jornadaReduzida?: boolean): boolean {
  if (tiposDePisoProprio(tipoContrato)) return true;
  if (jornadaReduzida) return true;
  return salario >= pisoNacional(dataAdmissao);
}

function tiposDePisoProprio(tipoContrato: string): boolean {
  return TIPOS_COM_PISO_PROPRIO.has(tipoContrato);
}

// For local development, we keep the schema here but it matches the shared version
export const colaboradorSchema = z
  .object({
    nome_completo: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'),
    // Etapa 139 do QA: valida os dois dígitos verificadores (antes só contava 11 caracteres).
    cpf: z
      .string()
      .min(11, 'CPF inválido')
      .refine((v) => validarCPF(v), 'CPF inválido'),
    data_nascimento: z.string().min(1, 'Data de nascimento obrigatória'),
    sexo: z.enum(['masculino', 'feminino']),
    estado_civil: z.enum(ESTADOS_CIVIS_VALORES),
    nome_mae: z.string().min(3, 'Nome da mãe obrigatório'),
    nome_pai: z.string().optional(),
    rg: z.string().optional(),
    // PIS é opcional, mas quando preenchido precisa ser válido.
    pis_pasep: z
      .string()
      .optional()
      .refine((v) => !v || validarPIS(v), 'PIS/PASEP inválido'),
    email: z.string().email('Email inválido').optional().or(z.literal('')),
    telefone: z.string().optional(),
    celular: z.string().optional(),
    cep: z.string().optional(),
    logradouro: z.string().optional(),
    numero: z.string().optional(),
    complemento: z.string().optional(),
    bairro: z.string().optional(),
    cidade: z.string().optional(),
    uf: z.string().max(2).optional(),
    cargo: z.string().min(1, 'Cargo obrigatório'),
    departamento: z.string().min(1, 'Departamento obrigatório'),
    data_admissao: z.string().min(1, 'Data de admissão obrigatória'),
    salario_base: z.number().min(0, 'Salário deve ser positivo'),
    tipo_contrato: z.enum(VINCULOS),
    /** Contrato com jornada reduzida (CLT art. 58-A) aceita piso proporcional. */
    jornada_reduzida: z.boolean().optional(),
    /** Etapa 136 do QA: grau de insalubridade (NR-15) e periculosidade (CLT art. 193). */
    insalubridade_grau: z.enum(['10', '20', '40']).nullable().optional(),
    periculosidade: z.boolean().optional(),
    empresa_id: uuidPg().optional(),
  })
  // Etapa 140 do QA: bloqueia salario abaixo do piso ja na ficha. Antes o
  // cadastro aceitava R$ 0,01 e o alerta so aparecia na folha, meses depois.
  .superRefine((d, ctx) => {
    if (pisoAceito(d.salario_base, d.tipo_contrato, d.data_admissao, d.jornada_reduzida)) return;
    ctx.addIssue({
      code: 'custom',
      path: ['salario_base'],
      message: `Salário abaixo do mínimo nacional (R$ ${pisoNacional(d.data_admissao).toFixed(2)}); use jornada reduzida ou tipo de contrato com piso próprio`,
    });
  })
  .refine(
    (d) => {
      const faixa = faixaIdade(idadeNaAdmissao(d.data_nascimento, d.data_admissao));
      return faixa !== 'proibida';
    },
    { path: ['data_nascimento'], message: 'Trabalhador com menos de 14 anos na admissão' }
  )
  .refine(
    (d) => {
      const faixa = faixaIdade(idadeNaAdmissao(d.data_nascimento, d.data_admissao));
      return faixa !== 'aprendiz' || d.tipo_contrato === 'aprendiz';
    },
    { path: ['data_nascimento'], message: 'Entre 14 e 16 anos a admissão só é permitida como aprendiz' }
  );

export type ColaboradorSchema = z.infer<typeof colaboradorSchema>;
