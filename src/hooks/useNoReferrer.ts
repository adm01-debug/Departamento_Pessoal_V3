import { useEffect } from 'react';

/**
 * Páginas que carregam segredo no caminho da URL (token de assinatura, de
 * ciência de medida) não podem vazá-lo para fora:
 *
 *  - `referrerpolicy=no-referrer`: o token deixa de ir no cabeçalho `Referer`
 *    de qualquer recurso de terceiro (fonte, imagem, analytics, CDN).
 *  - `noindex, nofollow`: a URL com token não entra em índice de busca.
 *
 * O controle fica no `<head>` para valer antes de qualquer recurso externo.
 */
export const NO_REFERRER_META = 'dp-no-referrer';

export function useNoReferrer(): void {
  useEffect(() => {
    const criados: HTMLMetaElement[] = [];
    const adicionar = (nome: string, conteudo: string, httpEquiv = false) => {
      if (document.head.querySelector(`meta[name="${nome}"]`)) return;
      const meta = document.createElement('meta');
      if (httpEquiv) meta.httpEquiv = nome;
      else meta.name = nome;
      meta.content = conteudo;
      meta.dataset.dp = NO_REFERRER_META;
      document.head.appendChild(meta);
      criados.push(meta);
    };
    adicionar('referrer', 'no-referrer');
    adicionar('robots', 'noindex, nofollow');
    return () => {
      for (const m of criados) m.remove();
    };
  }, []);
}
