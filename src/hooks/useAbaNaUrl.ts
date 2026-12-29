import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * E130: a aba aberta mora em `?tab=` para o link e o recarregamento abrirem no mesmo lugar.
 * Valor ausente ou desconhecido cai no padrão; voltar ao padrão retira o parâmetro.
 */
export function useAbaNaUrl(padrao: string, abasValidas: readonly string[]): [string, (aba: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const daUrl = searchParams.get('tab');
  const aba = daUrl && abasValidas.includes(daUrl) ? daUrl : padrao;

  const setAba = useCallback(
    (proxima: string) => {
      setSearchParams(
        (atuais) => {
          const novos = new URLSearchParams(atuais);
          if (proxima === padrao) novos.delete('tab');
          else novos.set('tab', proxima);
          return novos;
        },
        { replace: true }
      );
    },
    [padrao, setSearchParams]
  );

  return [aba, setAba];
}
