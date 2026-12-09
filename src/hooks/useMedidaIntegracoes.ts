/**
 * INTEGRAÇÃO DE UMA MEDIDA DISCIPLINAR — leitura do estado e as duas ações.
 *
 * Fecha o fluxo medida → folha/ponto → eSocial no front:
 *   • `useMedidaIntegracoes`    — linhas de `medidas_disciplinares_integracao`
 *     (afastamento, desconto em folha, desligamento e os erros do trigger);
 *   • `useMedidaEventoESocial`  — evento S-2206/S-2299 da medida;
 *   • `useIntegrarFolhaPonto`   — `aplicar_medida_folha_ponto` (reprocessa o que
 *     o trigger gravou como erro); o retorno é opaco, como já era no serviço;
 *   • `useEnfileirarEventoESocial` — `enfileirar_esocial_medida_disciplinar`,
 *     a porta de entrada que não existia.
 *
 * As duas RPCs são chamadas pelos triggers quando a medida passa a `aplicada`,
 * então estes hooks RELEEM o estado depois de agir: a tela reflete o que o banco
 * fez, nunca presume. As guardas de negócio ficam em `@/schemas/medidasIntegracao`.
 */
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { medidasDisciplinaresService } from '@/services/medidasDisciplinaresService';
import { derivarIntegracoes, mensagemEnfileiramento } from '@/schemas/medidasIntegracao';
import type { IntegracoesDaMedida } from '@/schemas/medidasIntegracao';
import type { MedidaESocialEventoRow, MedidaIntegracaoRow } from '@/types/medidasDisciplinares';
import { safeErrorMessage } from '@/utils/safeError';

/** Chave do log de integração de uma medida. */
export const chaveIntegracao = (medidaId: string | null | undefined) => ['medida-integracao', medidaId];
/** Chave do evento eSocial de uma medida. */
export const chaveEventoESocial = (medidaId: string | null | undefined, empresaId: string | null | undefined) => [
  'medida-esocial-evento',
  medidaId,
  empresaId,
];

export interface MedidaIntegracoesEstado {
  linhas: MedidaIntegracaoRow[];
  integracoes: IntegracoesDaMedida;
  isLoading: boolean;
  isError: boolean;
  /** Mensagem do erro de leitura, já tratada para o usuário. */
  erro: string | null;
}

/** Estado da integração folha/ponto da medida. */
export function useMedidaIntegracoes(medidaId: string | null | undefined): MedidaIntegracoesEstado {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: chaveIntegracao(medidaId),
    queryFn: () => medidasDisciplinaresService.listarIntegracao(medidaId!),
    enabled: !!medidaId,
  });
  const linhas = useMemo(() => data ?? [], [data]);
  const integracoes = useMemo(() => derivarIntegracoes(linhas), [linhas]);
  return {
    linhas,
    integracoes,
    isLoading,
    isError,
    erro: error ? safeErrorMessage(error, 'Falha ao ler as integrações da medida.') : null,
  };
}

export interface MedidaEventoESocialEstado {
  /** Evento mais recente da medida; `null` quando ainda não foi enfileirado. */
  evento: MedidaESocialEventoRow | null;
  eventos: MedidaESocialEventoRow[];
  isLoading: boolean;
  isError: boolean;
  erro: string | null;
}

/** Estado do evento eSocial da medida. */
export function useMedidaEventoESocial(
  medidaId: string | null | undefined,
  empresaId: string | null | undefined
): MedidaEventoESocialEstado {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: chaveEventoESocial(medidaId, empresaId),
    queryFn: () => medidasDisciplinaresService.listarEventosESocial(medidaId!, empresaId!),
    enabled: !!medidaId && !!empresaId,
  });
  const eventos = data ?? [];
  return {
    evento: eventos[0] ?? null,
    eventos,
    isLoading,
    isError,
    erro: error ? safeErrorMessage(error, 'Falha ao ler o evento eSocial da medida.') : null,
  };
}

/**
 * Enfileira (ou reenfileira) o evento eSocial da medida.
 * Idempotente: quando o evento já existe o banco devolve `reused: true` e a
 * mensagem diz ao usuário que nada foi duplicado.
 */
export function useEnfileirarEventoESocial(medidaId: string | null | undefined, empresaId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => medidasDisciplinaresService.enfileirarEventoESocial(medidaId!),
    onSuccess: (resultado) => {
      const mensagem = mensagemEnfileiramento(resultado);
      if (!resultado.ok) {
        toast.error(mensagem);
        return;
      }
      if (resultado.reused) toast.info(mensagem);
      else toast.success(mensagem);
      void qc.invalidateQueries({ queryKey: chaveEventoESocial(medidaId, empresaId) });
      void qc.invalidateQueries({ queryKey: ['esocial-eventos'] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao enfileirar o evento eSocial.')),
  });
}

/**
 * Reprocessa a integração de folha/ponto da medida. O trigger grava
 * `status = 'erro'` em vez de abortar o UPDATE, então esta é a ação que
 * transforma aquele erro em afastamento/desligamento e desconto enfileirado.
 */
export function useIntegrarFolhaPonto(medidaId: string | null | undefined, empresaId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => medidasDisciplinaresService.aplicarIntegracao(medidaId!),
    onSuccess: () => {
      toast.success('Integração de folha e ponto reprocessada.');
      void qc.invalidateQueries({ queryKey: chaveIntegracao(medidaId) });
      void qc.invalidateQueries({ queryKey: chaveEventoESocial(medidaId, empresaId) });
      void qc.invalidateQueries({ queryKey: ['afastamentos'] });
      void qc.invalidateQueries({ queryKey: ['desligamentos'] });
    },
    onError: (e) => toast.error(safeErrorMessage(e, 'Falha ao reprocessar a integração de folha e ponto.')),
  });
}
