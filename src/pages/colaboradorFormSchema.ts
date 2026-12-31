import { z } from 'zod';
import { validarCPF } from '@/lib/documentos';
import { ESTADOS_CIVIS_VALORES } from '@/constants/estadosCivis';

/**
 * Schema do formulario de colaborador, em arquivo proprio (como
 * `colaboradorPayload.ts`) e nao dentro da pagina: exportar constante de um
 * arquivo de componente quebra a regra react-refresh/only-export-components, e
 * essa validacao precisa ser exercida por teste — o `FormSelect` e Radix e
 * renderiza as opcoes em portal so ao abrir, entao o schema e o unico ponto
 * onde a garantia de `status` contra o enum do banco pode ser provada.
 */
export const colaboradorFormSchema = z
  .object({
    // Geral
    nome_completo: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres'),
    nome_social: z.string().optional(),
    // Item colaborado-0312: contava só 11 caracteres, então um CPF com dígito
    // verificador errado passava no formulário. Mesmo validador de `colaboradorSchema`.
    cpf: z
      .string()
      .length(11, 'CPF inválido')
      .refine((v) => validarCPF(v), 'CPF inválido'),
    email: z.string().email('Email inválido').optional().or(z.literal('')),
    telefone: z.string().optional(),
    celular: z.string().optional(),
    data_nascimento: z.string().min(1, 'Data de nascimento obrigatória'),
    sexo: z.enum(['masculino', 'feminino']).default('masculino'),
    estado_civil: z.enum(ESTADOS_CIVIS_VALORES).default('solteiro'),
    nome_mae: z.string().min(1, 'Nome da mãe obrigatório'),
    nome_pai: z.string().optional(),

    // Endereço
    cep: z.string().optional(),
    logradouro: z.string().optional(),
    numero: z.string().optional(),
    complemento: z.string().optional(),
    bairro: z.string().optional(),
    cidade: z.string().optional(),
    uf: z.string().optional(),

    // Profissional
    data_admissao: z.string().min(1, 'Data obrigatória'),
    salario_base: z.number().min(0, 'Salário não pode ser negativo'),
    cargo: z.string().min(1, 'Cargo obrigatório'),
    departamento: z.string().min(1, 'Departamento obrigatório'),
    // FK para `cargos`, preenchida junto de `cargo` pelo formulário.
    cargo_id: z.string().uuid().nullable().optional(),
    tipo_contrato: z
      .enum(['clt', 'pj', 'estagiario', 'temporario', 'intermitente', 'aprendiz', 'representante'])
      .default('clt'),
    // Quem usa o sistema entra por conta própria: precisa de e-mail corporativo
    // válido. Sem uso do sistema, o e-mail é opcional.
    usa_sistema: z.boolean().nullable().optional(),
    email_corporativo: z.string().nullish(),
    // Enum fechado, igual ao `status_colaborador` do banco. Era `z.string()`, e
    // por isso a tela conseguia submeter um status que o Postgres recusa — o
    // usuário levava erro cru em vez de validação.
    status: z.enum(['ativo', 'ferias', 'afastado', 'desligado', 'pendente']).default('ativo'),
    // Etapa 136 do QA: adicional de risco. `null` = sem adicional; o CHECK de
    // `colaboradores_insalubridade_grau_check` aceita so 10, 20 ou 40 (NR-15).
    insalubridade_grau: z.enum(['10', '20', '40']).nullable().optional(),
    periculosidade: z.boolean().default(false),
    matricula: z.string().optional(),

    // Bancário
    banco_codigo: z.string().optional(),
    agencia: z.string().optional(),
    conta: z.string().optional(),
    tipo_conta: z.string().optional(),
    pix_chave: z.string().optional(),

    // Documentos
    rg: z.string().optional(),
    rg_orgao_emissor: z.string().optional(),
    pis_pasep: z.string().optional(),
    ctps_numero: z.string().optional(),
    ctps_serie: z.string().optional(),
  })
  // Representante comercial é remunerado só por comissão: salário fixo zero é
  // o normal para ele e só para ele.
  .refine((d) => d.salario_base > 0 || d.tipo_contrato === 'representante', {
    path: ['salario_base'],
    message: 'Salário deve ser positivo — só representante comercial fica sem salário fixo',
  })
  .refine((d) => !d.email_corporativo || /.+@.+\..+/.test(d.email_corporativo), {
    path: ['email_corporativo'],
    message: 'E-mail corporativo inválido',
  })
  .refine((d) => !d.usa_sistema || !!d.email_corporativo, {
    path: ['email_corporativo'],
    message: 'Quem usa o sistema precisa de e-mail corporativo',
  });

export type ColaboradorFormData = z.infer<typeof colaboradorFormSchema>;
export type ColaboradorFormInput = z.input<typeof colaboradorFormSchema>;
