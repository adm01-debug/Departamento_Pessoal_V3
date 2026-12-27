import { supabase } from '@/integrations/supabase/client';
import { pontoMonitorService } from './pontoMonitorService';
import { format } from 'date-fns';
import { formatDateLocalISO } from '@/utils/dateLocal';
import { sha256Hex } from '@/utils/hashSeguro';
import type { Tables, Json } from '@/integrations/supabase/database.types';

/**
 * QA-043: a resposta NAO tem `valid`/`confidence` — o modelo de conversa nao
 * compara rostos, entao nada aqui pode ser lido como autorizacao de presenca.
 * A foto fica gravada e a batida aguarda conferencia humana do RH.
 */
export type ValidacaoBiometria = {
  status: string;
  verificadoAutomaticamente: false;
  requerConferenciaHumana: boolean;
  message?: string;
};

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

export const pontoService = {
  async getSettings(empresaId: string): Promise<Tables<'configuracoes_ponto'> | null> {
    const { data, error } = await supabase
      .from('configuracoes_ponto')
      .select('*')
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async registrar(
    tipo: 'entrada' | 'saida_almoco' | 'retorno_almoco' | 'saida',
    colaboradorId: string,
    options?: {
      latitude?: number;
      longitude?: number;
      precisao?: number;
      dispositivoId?: string;
      metadata?: Json;
      foto_biometria_url?: string | null;
    }
  ): Promise<Tables<'batidas_ponto'>> {
    if (!colaboradorId) throw new Error('Colaborador é obrigatório para registrar ponto.');

    try {
      const now = new Date();
      const data = format(now, 'yyyy-MM-dd');
      const hora = format(now, 'HH:mm');

      const tipoMap: Record<string, string> = {
        entrada: 'entrada',
        saida_almoco: 'saida',
        retorno_almoco: 'entrada',
        saida: 'saida',
      };
      const tipoNormalizado = tipoMap[tipo] || 'entrada';

      const { data: colab, error: colabError } = await supabase
        // O gestor registra pela equipe e só lê o diretório; o cadastro completo é do RH.
        .from('colaboradores_publicos')
        .select('id, empresa_id')
        .eq('id', colaboradorId)
        .maybeSingle();

      if (colabError) throw colabError;
      if (!colab) throw new Error('Colaborador não encontrado.');
      if (!colab.empresa_id) throw new Error('Colaborador sem empresa associada.');

      // O geofence e conferido no servidor (registrar_batida_ponto). Aqui so
      // sinalizamos a falha provavel para o monitor; o veredito gravado vem da RPC.
      const settingsRes = await this.getSettings(colab.empresa_id);
      const settings = settingsRes ?? null;

      if (settings?.exige_geolocalizacao && options?.latitude && options?.longitude) {
        const { data: cadastro } = await supabase
          .from('colaboradores')
          .select('locais_trabalho(latitude, longitude)')
          .eq('id', colaboradorId)
          .maybeSingle();
        const workplace = cadastro?.locais_trabalho as
          Pick<Tables<'locais_trabalho'>, 'latitude' | 'longitude'> | null | undefined;
        if (workplace?.latitude && workplace.longitude) {
          const distance = getDistance(workplace.latitude, workplace.longitude, options.latitude, options.longitude);

          if (distance > (settings.raio_maximo_metros || 200)) {
            await pontoMonitorService.trackGeofenceFailure(
              colaboradorId,
              options.latitude,
              options.longitude,
              settings.raio_maximo_metros || 200
            );
          }
        }
      }

      const hashPayload = `${colaboradorId}|${data}|${hora}|${options?.dispositivoId || 'web'}`;
      const hashIntegridade = await sha256Hex(hashPayload);

      // Atomic insertion via SECURITY DEFINER RPC:
      //   - Advisory lock on (colaborador_id, data) prevents concurrent ordem collision (C44)
      //   - DB UNIQUE(colaborador_id, data, hora, tipo) catches duplicate batidas (C43)
      //     without a racy SELECT pre-check
      const { data: batida, error: rpcError } = await supabase.rpc('registrar_batida_ponto', {
        p_colaborador_id: colab.id,
        p_empresa_id: colab.empresa_id,
        p_data: data,
        p_hora: hora,
        p_tipo: tipoNormalizado,
        p_origem: 'web',
        p_latitude: options?.latitude ?? null,
        p_longitude: options?.longitude ?? null,
        p_precisao_metros: options?.precisao ?? null,
        p_dispositivo_id: options?.dispositivoId || 'web-browser',
        // Ignorado no servidor desde 20261215180000: quem decide e a RPC.
        p_dentro_raio: undefined,
        p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        p_hash_integridade: hashIntegridade,
        p_foto_biometria_url: options?.foto_biometria_url ?? undefined,
        p_metadata: options?.metadata ?? undefined,
      });

      if (rpcError) {
        const pgCode = (rpcError as { code?: string }).code;
        if (pgCode === '23505') {
          throw new Error('Já existe um registro idêntico para este horário. Aguarde um minuto.');
        }
        throw rpcError;
      }
      if (!batida) throw new Error('Nenhum registro de batida de ponto foi retornado.');
      return batida as Tables<'batidas_ponto'>;
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Falha ao registrar ponto', { cause: e });
    }
  },

  async buscarRegistroHoje(colaboradorId: string): Promise<Tables<'batidas_ponto'>[]> {
    const today = format(new Date(), 'yyyy-MM-dd');
    const { data, error } = await supabase
      .from('batidas_ponto')
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .eq('data', today)
      .order('hora', { ascending: true });
    if (error) throw error;
    // A batida corrigida continua guardada e não conta no dia.
    return (data || []).filter((b) => !b.desconsiderada_em);
  },

  async buscarRegistrosSemana(colaboradorId: string): Promise<Tables<'registros_ponto'>[]> {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const { data, error } = await supabase
      .from('registros_ponto')
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .gte('data', formatDateLocalISO(weekAgo))
      .order('data', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async validarBiometria(batidaId: string, colaboradorId: string, fotoBase64: string): Promise<ValidacaoBiometria> {
    const { data, error } = await supabase.functions.invoke<ValidacaoBiometria>('validar-biometria', {
      body: { batidaId, colaboradorId, fotoBase64 },
    });
    if (error) throw error;
    if (!data) throw new Error('Nenhuma resposta recebida ao validar biometria.');
    return data;
  },
};
