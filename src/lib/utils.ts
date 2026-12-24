// V15-490
import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Sem isto o cn() trata text-control (tamanho da escala) como cor e o apaga,
// fazendo o botão padrão sair com os 16px do navegador em vez de 13px.
const twMerge = extendTailwindMerge<'texto-numerico'>({
  extend: {
    theme: {
      text: [
        'display-xl',
        'display',
        'h1',
        'h2',
        'h3',
        'heading',
        'body',
        'body-sm',
        'control',
        'caption',
        'label',
        'overline',
        'badge',
        'data',
      ],
      shadow: ['card', 'elevated', 'glass', 'glow', (v: string) => v.startsWith('glow-')],
    },
    classGroups: {
      // text-numeric só define o estilo dos números; sem grupo próprio ele apagaria a cor vizinha.
      'texto-numerico': ['text-numeric'],
      // As larguras nomeadas de janela (max-w-modal-sm/md/lg/xl, ver src/index.css)
      // entram no mesmo grupo de max-w-sm/lg/...: sem isso o cn() não reconhece
      // modal-md como largura (vira cor de texto) e não deixa a tela sobrescrever.
      'max-w': [{ 'max-w': ['modal-sm', 'modal-md', 'modal-lg', 'modal-xl'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
export function generateId() {
  return Math.random().toString(36).substring(2, 9);
}
export function truncate(str: string, length: number) {
  return str.length > length ? str.substring(0, length) + '...' : str;
}
export function capitalize(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}
export function debounce<A extends unknown[], R>(fn: (...args: A) => R, delay: number) {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: A) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}
export function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
