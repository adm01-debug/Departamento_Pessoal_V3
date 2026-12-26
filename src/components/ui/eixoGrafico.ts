/**
 * EIXO_GRAFICO ? estilo comum dos eixos (X e Y) de todo gr?fico do sistema:
 * 12 px na cor de texto secund?rio. Antes cada tela escolhia um tamanho entre
 * 9 e 11 px, e o mesmo dado aparecia em tamanhos diferentes conforme a p?gina.
 *
 * Fica em arquivo pr?prio (e n?o em tooltipGrafico.tsx) para o react-refresh
 * n?o avisar que um m?dulo exporta componente e constante de estilo juntos.
 *
 * Uso: <XAxis dataKey="mes" tick={EIXO_GRAFICO} />
 */
export const EIXO_GRAFICO = { fontSize: 12, fill: 'hsl(var(--muted-foreground))' };

/**
 * LEGENDA_GRAFICO ? estilo comum das legendas de s?rie. Quem usa precisa
 * declarar `formatter={(valor) => <span className="text-muted-foreground">{valor}</span>}`
 * para o texto sair na mesma cor de eixo (o padr?o da biblioteca ? preto).
 */
export const LEGENDA_GRAFICO = { fontSize: 12 };
