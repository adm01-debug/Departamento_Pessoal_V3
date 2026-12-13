/**
 * Hook para paginação com cursor (keyset pagination)
 * Substitui paginação offset-based (page * limit) por cursor-based
 * P1-020: resolve degradação de performance em tabelas >100K registros
 *
 * Uso:
 * const { data, loadMore, hasMore, isLoadingMore } = useFeriasCursor();
 *
 * Para carregar mais: await loadMore() // pega próximo page
 * Para reset: setCursor(null)
 */

import { useState, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { feriasService } from '@/services';
import { useEmpresas } from './useEmpresas';
import { extractNextCursor, type FeriasRow } from '@/types/pagination';

interface UseCursorPaginationOptions {
  limit?: number;
  search?: string;
  status?: string;
}

interface UseCursorPaginationResult {
  data: FeriasRow[];
  isLoading: boolean;
  error: Error | null;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => Promise<void>;
  reset: () => void;
  cursors: string[];
}

export function useFeriasCursor(options: UseCursorPaginationOptions = {}): UseCursorPaginationResult {
  const { empresaAtual } = useEmpresas();
  const empresaId = empresaAtual?.id;

  const limit = options.limit ?? 20;
  const [cursor, setCursor] = useState<string | null>(null);
  const [allData, setAllData] = useState<FeriasRow[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [cursors, setCursors] = useState<string[]>([]);

  const query = useQuery({
    queryKey: ['ferias-cursor', empresaId, cursor, options],
    queryFn: async () => {
      const result = await feriasService.listSolicitacoes(empresaId!, {
        limit,
        cursor: cursor ?? undefined,
        search: options.search,
        status: options.status,
      });
      return result;
    },
    enabled: !!empresaId,
    staleTime: 30_000, // 30 segundos
  });

  // Atualiza allData quando novos dados chegam. `?? []` cria um array novo a
  // cada render sem isto: `useMemo` mantém a referência estável enquanto
  // `query.data` não muda, o que `loadMore` (useCallback abaixo) depende.
  const newData = useMemo(() => (query.data?.data ?? []) as unknown as FeriasRow[], [query.data]);

  // Combina dados existentes com novos (para scroll infinito). `allData` guarda
  // as p?ginas ANTERIORES: `loadMore` grava nele antes de trocar o cursor, ent?o a
  // p?gina atual n?o entra duas vezes.
  const combinedData = cursor === null ? newData : [...allData, ...newData];

  // Calcula próximo cursor
  const nextCursor = extractNextCursor(newData, 'id');
  // A p?gina incompleta ? a ?ltima, mesmo que ainda d? para codificar um cursor
  // com a ?ltima linha: o servi?o sinaliza o fim pelo tamanho, n?o pelo cursor.
  const hasMore = newData.length === limit && nextCursor !== null;

  const loadMore = useCallback(async () => {
    // `hasMore` (p?gina cheia + cursor) ? o que autoriza pedir mais: uma ?ltima
    // p?gina curta ainda rende cursor, mas o servi?o j? indicou o fim.
    if (!nextCursor || !hasMore || isLoadingMore) return;

    setIsLoadingMore(true);
    try {
      // Anexa a p?gina atual ANTES de avan?ar o cursor: `allData` guarda as
      // anteriores e a query da nova p?gina fica s? com as linhas dela.
      setAllData((prev) => [...prev, ...newData]);
      setCursors((prev) => [...prev, nextCursor]);
      setCursor(nextCursor);
    } finally {
      setIsLoadingMore(false);
    }
  }, [nextCursor, hasMore, isLoadingMore, newData]);

  const reset = useCallback(() => {
    setCursor(null);
    setAllData([]);
    setCursors([]);
  }, []);

  return {
    data: combinedData,
    isLoading: query.isLoading,
    error: query.error as Error | null,
    hasMore,
    isLoadingMore,
    loadMore,
    reset,
    cursors,
  };
}
