import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEmpresas } from './useEmpresas';
import { faltasService } from '@/services/faltasService';
import { medidasDisciplinaresService } from '@/services/medidasDisciplinaresService';
import { episService, episEntregasService } from '@/services/episService';
import { jornadaHorariosService } from '@/services/jornadaHorariosService';
import { bancoHorasConfigService } from '@/services/bancoHorasConfigService';
import { bancoHorasService } from '@/services/bancoHorasService';
import { pontoService } from '@/services/pontoService';
import { mockOr, getMockSaldoBancoHoras, getMockRegistrosPontoSemana } from '@/mocks/colaboradoresMock';
import { toast } from 'sonner';
import { safeErrorMessage } from '@/utils/safeError';

type DataRecord = Record<string, unknown>;

// === FALTAS ===
export function useFaltasColaborador(colaboradorId: string) {
  const { empresaAtual } = useEmpresas();
  return useQuery({
    // Família ['faltas'], que os writers de falta invalidam. A chave irmã
    // 'faltas-colaborador' NÃO casa por prefixo: o React Query compara
    // segmento a segmento e o primeiro já difere.
    queryKey: ['faltas', 'colaborador', colaboradorId, empresaAtual?.id],
    queryFn: () => faltasService.buscarPorColaborador(colaboradorId, empresaAtual!.id),
    enabled: !!colaboradorId && !!empresaAtual?.id,
  });
}

// === MEDIDAS DISCIPLINARES ===
export function useMedidasDisciplinaresColaborador(colaboradorId: string) {
  const { empresaAtual } = useEmpresas();
  return useQuery({
    // Dentro da família ['medidas-disciplinares'], que as 4 mutations do app
    // invalidam (useNovasTabelas.ts:129,143 e MedidaContestacaoDialog.tsx:60,72).
    // Chave irmã 'medidas-disciplinares-colaborador' NÃO casa por prefixo (o
    // primeiro segmento é outro) e ficava fora de todas elas — a Timeline
    // mostrava medida já excluída por 5 min.
    queryKey: ['medidas-disciplinares', 'colaborador', colaboradorId, empresaAtual?.id],
    queryFn: () => medidasDisciplinaresService.buscarPorColaborador(colaboradorId, empresaAtual!.id),
    enabled: !!colaboradorId && !!empresaAtual?.id,
  });
}

export function useAtualizarMedidaDisciplinar() {
  const qc = useQueryClient();
  const { empresaAtual } = useEmpresas();
  return useMutation({
    mutationFn: ({ id, ...d }: { id: string } & DataRecord) =>
      medidasDisciplinaresService.atualizar(id, d, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medidas-disciplinares'] });
      toast.success('Medida atualizada');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar operação.')),
  });
}

// === EPIs ===

// === EPIs ===
export function useAtualizarEpi() {
  const qc = useQueryClient();
  const { empresaAtual } = useEmpresas();
  return useMutation({
    mutationFn: ({ id, ...d }: { id: string } & DataRecord) => episService.atualizar(id, d, empresaAtual!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['epis'] });
      qc.invalidateQueries({ queryKey: ['epis-entregas'] });
      toast.success('EPI atualizado');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar operação.')),
  });
}

// === ENTREGAS DE EPI ===
export function useEpisEntregasColaborador(colaboradorId: string) {
  const { empresaAtual } = useEmpresas();
  return useQuery({
    // Família ['epis-entregas'] — ver o comentário em useFaltasColaborador.
    queryKey: ['epis-entregas', 'colaborador', colaboradorId, empresaAtual?.id],
    queryFn: () => episEntregasService.buscarPorColaborador(colaboradorId, empresaAtual!.id),
    enabled: !!colaboradorId && !!empresaAtual?.id,
  });
}

// === JORNADAS HORÁRIOS ===
export function useJornadaHorarios(jornadaId: string) {
  return useQuery({
    queryKey: ['jornada-horarios', jornadaId],
    queryFn: () => jornadaHorariosService.listar(jornadaId),
    enabled: !!jornadaId,
  });
}

export function useSalvarGradeHorarios() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ jornadaId, horarios }: { jornadaId: string; horarios: TablesInsert<'jornadas_horarios'>[] }) =>
      jornadaHorariosService.salvarGrade(jornadaId, horarios),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jornada-horarios'] });
      toast.success('Grade horária salva');
    },
    onError: (e: Error) => toast.error(safeErrorMessage(e, 'Erro ao processar operação.')),
  });
}

// === BANCO DE HORAS CONFIG ===

// === BANCO DE HORAS CONFIG ===
export function useBancoHorasConfig() {
  const { empresaAtual } = useEmpresas();
  return useQuery({
    queryKey: ['banco-horas-config', empresaAtual?.id],
    queryFn: () => bancoHorasConfigService.buscar(empresaAtual!.id),
    enabled: !!empresaAtual?.id,
  });
}

// === REGISTROS DE PONTO DA SEMANA (Dossiê → Jornada & Ponto) ===
// Família ['registros-ponto'], que os writers de ponto já invalidam — bater
// ponto atualiza este resumo sem esperar os 5 min de staleTime.
export function useSaldoBancoHoras(colaboradorId: string) {
  const { empresaAtual } = useEmpresas();
  return useQuery({
    queryKey: ['banco_horas', 'saldo', colaboradorId, empresaAtual?.id],
    queryFn: async () =>
      mockOr(getMockSaldoBancoHoras(colaboradorId)) ?? bancoHorasService.getSaldo(colaboradorId, empresaAtual!.id),
    enabled: !!colaboradorId && !!empresaAtual?.id,
  });
}

// === REGISTROS DE PONTO DA SEMANA (Dossiê → Jornada & Ponto) ===
// Família ['registros-ponto'], que os writers de ponto já invalidam — bater
// ponto atualiza este resumo sem esperar os 5 min de staleTime.

export function useRegistrosPontoSemana(colaboradorId: string) {
  return useQuery({
    queryKey: ['registros-ponto', 'semana', colaboradorId],
    queryFn: async () =>
      (mockOr(getMockRegistrosPontoSemana(colaboradorId)) as Tables<'registros_ponto'>[] | undefined) ??
      pontoService.buscarRegistrosSemana(colaboradorId),
    enabled: !!colaboradorId,
  });
}
