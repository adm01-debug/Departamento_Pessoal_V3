// Larguras NOMEADAS de janela: fonte ?nica da geometria horizontal.
//
// Mora fora de `components/ui/dialog.tsx` porque as cascas (`alert-dialog`,
// `cascade-dialog`, `animated-cascade-dialog`, treinamentos) importam este
// mapa. Se ele vivesse no `dialog.tsx`, qualquer teste que faz `vi.mock` do
// modulo `dialog` derrubaria as cascas (o mock substitui TODOS os exports).
// Mant?m tamb?m o `dialog.tsx` exportando s? componentes (fast refresh).
/** Faixas de largura de janela. Ver os tokens `--container-modal-*` em `index.css`. */
export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

export const LARGURA_JANELA: Record<DialogSize, string> = {
  sm: 'max-w-[460px]',
  md: 'max-w-modal-md',
  lg: 'max-w-modal-lg',
  xl: 'max-w-modal-xl',
};
