import { toast } from 'sonner';
import { loggerService } from './loggerService';
import type { Json } from '@/integrations/supabase/database.types';

export const pontoMonitorService = {
  /**
   * Monitoramento técnico do ponto (falha de geofence, sincronização offline).
   *
   * Até 17/12/2026 isto gravava em `ponto_auditoria` — e **nunca** gravou. A
   * tabela está com RLS ligada e tem uma policy só, de SELECT ("Users can view
   * their own point audit"); sem policy de INSERT, todo insert vindo do
   * navegador volta `42501` e cai no `catch`. O único registro que sobrava era
   * um erro dizendo que o log falhou, sem os detalhes do evento. A tabela segue
   * com 0 linhas.
   *
   * A auditoria de alteração de registro de ponto NÃO depende disto: quem grava
   * é o gatilho `tr_auditoria_registros_ponto` (SECURITY DEFINER) em
   * `registros_ponto`, no servidor.
   *
   * Agora o evento vai para `logs_sistema` pelo `loggerService`, que persiste
   * nível `warn` pela RPC SECURITY DEFINER `log_frontend_error` — caminho que já
   * funciona (a tabela tem policy de INSERT para `authenticated` e de SELECT
   * para administrador) e que a aba de logs do sistema já lê.
   */
  logEvent: async (eventName: string, details: Json): Promise<void> => {
    try {
      await loggerService.warn(eventName, { origem: 'ponto_monitor', detalhes: details });
    } catch {
      // Monitoramento é infraestrutura: nunca derruba o fluxo que o chamou.
    }
  },

  trackGeofenceFailure: (colaboradorId: string, lat: number, lng: number, expectedRadius: number) => {
    return pontoMonitorService.logEvent('GEOFENCE_FAILURE', {
      colaboradorId,
      coords: { lat, lng },
      radius: expectedRadius,
      timestamp: new Date().toISOString(),
    });
  },

  trackOfflineSync: (syncedCount: number, errorCount: number) => {
    if (errorCount > 0) {
      toast.error(`Falha em ${errorCount} registros na sincronização offline.`);
    }
    return pontoMonitorService.logEvent('OFFLINE_SYNC_COMPLETE', {
      syncedCount,
      errorCount,
      timestamp: new Date().toISOString(),
    });
  },
};
