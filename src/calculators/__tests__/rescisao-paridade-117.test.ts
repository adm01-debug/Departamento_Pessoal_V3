// Etapa 117 do QA: a rescis?o da tela e a do servidor t?m de fechar no centavo.
// Importa o motor REAL da edge (supabase/functions/calcular-rescisao/motor.ts),
// n?o uma c?pia da f?rmula, para que as duas implementa??es n?o se afastem.
import { describe, expect, it } from 'vitest';
import { calcularRescisaoCore } from '../../utils/rescisaoCalc';
import { calcularRescisaoMotor } from '../../../supabase/functions/calcular-rescisao/motor';

const CAMPOS = [
  'saldoSalario',
  'avisoIndenizado',
  'descontoAvisoPrevio',
  'feriasProporcionais',
  'feriasVencidas',
  'tercoFerias',
  'decimoTerceiro',
  'indenizacaoArt479',
  'indenizacaoArt480',
  'multa477',
  'fgtsRescisao',
  'multaFGTS',
  'totalProventos',
  'inss',
  'irrf',
  'totalDescontos',
  'totalLiquido',
  'saldoDevedor',
] as const;

const SALARIOS = [1320, 1518, 1666.67, 2112.45, 2500.99, 3000, 3520.77, 4321.98, 5000.5, 6000.03];

// 20 cen?rios: 10 sal?rios ? 2 tipos, sempre com 13? e f?rias em jogo.
const CENARIOS = SALARIOS.flatMap((salario, i) => [
  {
    salario,
    dataAdmissao: '2019-03-11',
    dataDesligamento: '2026-01-23',
    tipo: i % 2 ? 'sem_justa_causa' : 'pedido_demissao',
  },
  { salario, dataAdmissao: '2021-07-01', dataDesligamento: '2026-02-28', tipo: i % 2 ? 'acordo_mutuo' : 'justa_causa' },
]);

describe('rescis?o ? front e edge fecham no centavo (etapa 117)', () => {
  for (const c of CENARIOS) {
    it(`R$ ${c.salario} ? ${c.tipo}`, () => {
      const params = {
        ...c,
        avisoTrabalhado: false,
        feriasVencidas: true,
        saldoFGTS: 8000,
        dependentes: 1,
        dataPagamento: '2026-03-10',
      };
      const front = calcularRescisaoCore(params);
      const edge = calcularRescisaoMotor({ ...params, salarioBase: c.salario });

      for (const campo of CAMPOS) {
        expect({ campo, valor: edge[campo] }).toEqual({ campo, valor: front[campo] });
      }
    });
  }
});
