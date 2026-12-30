/**
 * Quem clicou em "Sair" não teve a sessão expirada. Buscas que ainda estavam no
 * ar voltam com 401 depois da saída; sem esta marca, `client.ts` recarregava a
 * tela de entrada com "Sua sessão expirou". Volta a `false` no próximo login e
 * quando a saída falha.
 */
let pedida = false;

export function marcarSaidaPedida(valor: boolean): void {
  pedida = valor;
}

export function saidaPedida(): boolean {
  return pedida;
}
