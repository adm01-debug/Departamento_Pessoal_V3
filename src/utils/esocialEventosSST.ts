import { criarEvento } from '@/services/esocialService';
import { supabase } from '@/integrations/supabase/client';
import { validarEvento } from '@/schemas/esocial';
import { loggerService } from '@/services/loggerService';

type PayloadEvento = Parameters<typeof criarEvento>[0]['dados'];

export async function gerarEventosSST(
  empresaId: string,
  dados: { acidente?: PayloadEvento; exame?: PayloadEvento; riscos?: PayloadEvento }
) {
  // Mapeamento de eventos de Saúde e Segurança do Trabalho
  const eventos = [];

  if (dados.acidente) {
    eventos.push(
      await criarEvento({
        empresa_id: empresaId,
        tipo_evento: 'S-2210',
        dados: dados.acidente,
      })
    );
  }

  if (dados.exame) {
    eventos.push(
      await criarEvento({
        empresa_id: empresaId,
        tipo_evento: 'S-2220',
        dados: dados.exame,
      })
    );
  }

  if (dados.riscos) {
    eventos.push(
      await criarEvento({
        empresa_id: empresaId,
        tipo_evento: 'S-2240',
        dados: dados.riscos,
      })
    );
  }

  return eventos;
}

// ---------------------------------------------------------------------------
// Geração a partir dos registros reais de SST de uma competência.
//
// `gerarEventosSST` acima só monta o evento quando o chamador já tem o payload
// pronto. Nenhuma tela tinha esse payload: os dados de SST vivem em
// `sst_incidentes` (CAT) e `asos` (monitoramento da saúde). Esta função lê esses
// registros do mês, traduz para o layout do eSocial, valida com o mesmo
// validador usado na transmissão e deduplica por (tipo_evento, competencia,
// cpfTrab) — o mesmo critério de `gerarEventosPeriodo`.
// ---------------------------------------------------------------------------

export interface GerarEventosSSTResultado {
  criados: number;
  pulados: number;
  invalidos: number;
  erros: number;
}

/** sst_incidentes.tipo -> tpAcid (1=típico, 2=doença, 3=trajeto). */
const TP_ACID_POR_TIPO: Record<string, string> = {
  acidente_leve: '1',
  acidente_grave: '1',
  doenca_ocupacional: '2',
  // `quase_acidente` não gera CAT: não houve lesão nem afastamento a comunicar.
};

/** asos.tipo -> tpExame (Tabela 27 do eSocial). */
const TP_EXAME_POR_TIPO: Record<string, string> = {
  admissional: '0',
  periodico: '1',
  retorno_trabalho: '2',
  mudanca_funcao: '3',
  demissional: '9',
};

/** asos.resultado -> resAso (1=apto, 2=inapto). Restrição é apto com ressalva. */
const RES_ASO_POR_RESULTADO: Record<string, string> = {
  apto: '1',
  apto_restricao: '1',
  inapto: '2',
};

/** Primeiro dia da competência e o primeiro dia do mês seguinte (AAAA-MM-DD). */
function intervaloCompetencia(competencia: string): { inicio: string; fim: string } {
  const [ano, mes] = competencia.split('-').map(Number);
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { inicio: `${ano}-${pad(mes)}-01`, fim: `${proximoAno}-${pad(proximoMes)}-01` };
}

/** CPF por id de colaborador, sem depender de embed do PostgREST. */
async function cpfsPorColaborador(ids: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  if (ids.length === 0) return mapa;
  const { data, error } = await supabase.from('colaboradores').select('id, cpf').in('id', ids);
  if (error) throw error;
  for (const c of data || []) {
    if (c.cpf) mapa.set(c.id, c.cpf);
  }
  return mapa;
}

async function jaExiste(
  empresaId: string,
  tipoEvento: string,
  competencia: string,
  cpfTrab: string
): Promise<boolean> {
  const { data } = await supabase
    .from('esocial_eventos')
    .select('id')
    .eq('empresa_id', empresaId)
    .eq('tipo_evento', tipoEvento)
    .eq('competencia', competencia)
    .contains('dados', { cpfTrab })
    .maybeSingle();
  return !!data;
}

export async function gerarEventosSSTDaCompetencia(
  empresaId: string,
  competencia: string
): Promise<GerarEventosSSTResultado> {
  try {
    const { inicio, fim } = intervaloCompetencia(competencia);
    const resultado: GerarEventosSSTResultado = { criados: 0, pulados: 0, invalidos: 0, erros: 0 };

    const { data: incidentes, error: incErro } = await supabase
      .from('sst_incidentes')
      .select('id, colaborador_id, data_hora, tipo, local, descricao')
      .eq('empresa_id', empresaId)
      .gte('data_hora', inicio)
      .lt('data_hora', fim);
    if (incErro) throw incErro;

    const { data: asos, error: asoErro } = await supabase
      .from('asos')
      .select('id, colaborador_id, data_exame, tipo, resultado, medico_nome, medico_crm')
      .eq('empresa_id', empresaId)
      .gte('data_exame', inicio)
      .lt('data_exame', fim);
    if (asoErro) throw asoErro;

    const ids = [
      ...new Set([
        ...(incidentes || []).map((i) => i.colaborador_id),
        ...(asos || []).map((a) => a.colaborador_id),
      ]),
    ].filter((id): id is string => !!id);
    const cpfs = await cpfsPorColaborador(ids);

    // S-2210 — CAT
    for (const inc of incidentes || []) {
      try {
        const tpAcid = TP_ACID_POR_TIPO[inc.tipo];
        if (!tpAcid) continue; // quase-acidente e tipos sem CAT
        const cpfTrab = inc.colaborador_id ? cpfs.get(inc.colaborador_id) : undefined;
        if (!cpfTrab) {
          resultado.invalidos++;
          continue;
        }

        // `data_hora` é timestamp sem fuso: fatiar a string evita o
        // deslocamento de dia que `new Date()` introduziria.
        const [dtAcid, horaBruta = ''] = String(inc.data_hora).split('T');
        const hrAcid = horaBruta.slice(0, 5).replace(':', '');

        const dados = {
          cpfTrab,
          dtAcid,
          tpAcid,
          hrAcid,
          tpCat: '1',
          localAcidente: inc.local,
          obsCAT: inc.descricao,
        };

        const validacao = validarEvento('S-2210', dados);
        if (!validacao.valid) {
          resultado.invalidos++;
          loggerService.warn('S-2210 não gerado: dados incompletos', {
            incidente_id: inc.id,
            campos: validacao.errors.map((e) => e.campo),
          });
          continue;
        }

        if (await jaExiste(empresaId, 'S-2210', competencia, cpfTrab)) {
          resultado.pulados++;
          continue;
        }

        await criarEvento({ empresa_id: empresaId, tipo_evento: 'S-2210', competencia, dados });
        resultado.criados++;
      } catch {
        resultado.erros++;
      }
    }

    // S-2220 — monitoramento da saúde (ASO)
    for (const aso of asos || []) {
      try {
        const tpExame = TP_EXAME_POR_TIPO[aso.tipo];
        if (!tpExame) {
          resultado.invalidos++;
          continue;
        }
        const cpfTrab = aso.colaborador_id ? cpfs.get(aso.colaborador_id) : undefined;
        if (!cpfTrab) {
          resultado.invalidos++;
          continue;
        }

        const crm = (aso.medico_crm || '').replace(/\D/g, '');
        const ufCRM = (aso.medico_crm || '').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2);

        const dados: Record<string, unknown> = {
          cpfTrab,
          dtExame: String(aso.data_exame).slice(0, 10),
          tpExame,
          ...(aso.resultado && RES_ASO_POR_RESULTADO[aso.resultado]
            ? { resAso: RES_ASO_POR_RESULTADO[aso.resultado] }
            : {}),
          // O CRM só entra quando tem UF: o validador exige as duas partes.
          ...(crm && ufCRM.length === 2
            ? { medico: { nmMed: aso.medico_nome ?? '', nrCRM: crm, ufCRM } }
            : {}),
        };

        const validacao = validarEvento('S-2220', dados);
        if (!validacao.valid) {
          resultado.invalidos++;
          loggerService.warn('S-2220 não gerado: dados incompletos', {
            aso_id: aso.id,
            campos: validacao.errors.map((e) => e.campo),
          });
          continue;
        }

        if (await jaExiste(empresaId, 'S-2220', competencia, cpfTrab)) {
          resultado.pulados++;
          continue;
        }

        await criarEvento({ empresa_id: empresaId, tipo_evento: 'S-2220', competencia, dados });
        resultado.criados++;
      } catch {
        resultado.erros++;
      }
    }

    return resultado;
  } catch (e) {
    throw new Error('Falha ao gerar eventos de SST da competência', { cause: e });
  }
}
