/**
 * Porta de saída do segundo fator para a suíte de E2E (QA-058 / CI-19).
 *
 * Antes bastava a variável existir no build: `VITE_E2E_BYPASS_MFA=true`
 * marcada por engano no painel da Vercel desligava o MFA de TODOS os usuários,
 * inclusive nas rotas de admin, sem nenhum aviso.
 *
 * Agora a variável só vale em build de desenvolvimento (`vite`/`npm run dev`),
 * que é exatamente o que o Playwright sobe (`playwright.config.ts` usa
 * `npm run dev`). Em `vite build` — produção e preview — `import.meta.env.DEV`
 * é `false` e a variável é ignorada, mesmo que esteja definida.
 */
export function bypassMfaAtivo(): boolean {
  return decidirBypass(import.meta.env.DEV === true, import.meta.env.VITE_E2E_BYPASS_MFA);
}

/** Regra pura, separada das constantes de build para poder ser testada. */
export function decidirBypass(dev: boolean, valor: string | undefined): boolean {
  return dev === true && valor === 'true';
}

/**
 * `true` quando a variável está definida num build que NÃO é de desenvolvimento
 * — configuração perigosa que precisa aparecer no console e no build.
 */
export function bypassMfaInvalidoEmProducao(): boolean {
  return decidirInvalido(import.meta.env.DEV === true, import.meta.env.VITE_E2E_BYPASS_MFA);
}

export function decidirInvalido(dev: boolean, valor: string | undefined): boolean {
  return dev !== true && valor !== undefined && valor !== '';
}

/**
 * Publica no console (`error`, que vai para o Sentry) quando a variável está
 * definida num build de produção. Não muda o comportamento — o bypass já está
 * desligado —, só torna o erro de configuração visível a quem olha.
 */
export function avisarBypassMfaInvalido(): void {
  if (!bypassMfaInvalidoEmProducao()) return;
  console.error(
    '[Segurança] VITE_E2E_BYPASS_MFA está definida em um build de produção. ' +
      'O bypass de MFA está DESATIVADO (só vale em desenvolvimento). Remova a variável do ambiente de produção.'
  );
}

avisarBypassMfaInvalido();
