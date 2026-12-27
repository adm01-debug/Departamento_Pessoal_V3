/**
 * Paleta única dos gráficos.
 *
 * Os tokens `--chart-*` são definidos em `src/index.css` e já medem 3:1 ou mais
 * sobre o cartão nos dois temas. Nenhum componente deve escrever hex ou hsl
 * fixo: use esta lista para que o mesmo item tenha a mesma cor em toda tela e
 * acompanhe a troca de tema.
 */
export const CORES_GRAFICO = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--info))',
  'hsl(var(--chart-5))',
  // Sétima fatia: sem ela, Benefícios repetia a cor da primeira.
  'hsl(var(--muted-foreground))',
] as const;
