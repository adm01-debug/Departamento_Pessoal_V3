// V15-234: src/vite-env.d.ts
/// <reference types="vite/client" />
/// <reference types="vitest/globals" />

/**
 * TODA variável `import.meta.env.*` usada em `src` é declarada aqui.
 *
 * `vite/client` deixa o índice livre (`[key: string]: any`), então uma variável
 * ausente compila e o erro só aparece em runtime (nome digitado errado lê
 * `undefined` e o modo cai no padrão sem aviso). A regra é: usou → declarou.
 * Ver docs/auditoria/LEVANTAMENTO_EXAUSTIVO_2026-11-29 (variável usada e não
 * declarada).
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  /** Chave pública canônica do projeto (única suportada). */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID?: string;
  /** 'true' somente se o provider Google estiver habilitado no Supabase Auth. */
  readonly VITE_AUTH_GOOGLE_ENABLED?: string;
  /**
   * Chave PÚBLICA VAPID (base64url) do Web Push. A privada é segredo de
   * servidor (`VAPID_PRIVATE_KEY` nas Edge Functions), nunca aqui.
   */
  readonly VITE_VAPID_PUBLIC_KEY?: string;

  /** Base das Edge Functions quando o projeto não usa a URL padrão. */
  readonly VITE_SUPABASE_FUNCTIONS_BASE?: string;

  /** Observabilidade — DSN e release públicos do Sentry (podem faltar). */
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_SENTRY_RELEASE?: string;

  /** Imagens do módulo de treinamentos (bucket/CDN pública). */
  readonly VITE_TRAINING_IMAGES?: string;

  /**
   * 'true' = a homologação roda fora da origem canônica (libera o fluxo de
   * teste). Qualquer outro valor mantém a checagem normal.
   */
  readonly VITE_HOMOLOG_ORIGEM?: string;
  /** 'true' = pula o desafio de MFA no Playwright. Nunca em produção. */
  readonly VITE_E2E_BYPASS_MFA?: string;
  /** 'true' = pagamento passa pela Edge Function em vez do provider direto. */
  readonly VITE_PAGAMENTO_VIA_EDGE?: string;

  /**
   * VITRINE / MOCKS — todos com guarda de ambiente no código (só valem em DEV
   * fora de teste). Em produção o dado é real independentemente do valor.
   */
  readonly VITE_COLABORADORES_MOCK?: string;
  readonly VITE_DESEMPENHO_MOCK?: string;
  readonly VITE_GESTAO_MOCK?: string;
  readonly VITE_LAYOUT_MOCK?: string;
  readonly VITE_MOCK_TRILHA?: string;
  readonly VITE_NINEBOX_MODO_REAL?: string;
  readonly VITE_PDI_MOCK?: string;
  readonly VITE_PESQUISAS_MOCK?: string;
  readonly VITE_PONTO_MOCK?: string;
  readonly VITE_PREMIACOES_MOCK?: string;
  readonly VITE_TREINAMENTOS_MOCK?: string;
  readonly VITE_TREINAMENTOS_PREVIEW_PROGRESSO?: string;

  /* NÃO declare aqui a chave de Metabase: há teste que trava qualquer menção
     a segredo em src/ (metabaseSemSegredoNoBundle.test.ts). Ela vive só no
     .env.example, vazia, para provar que não entra no bundle. */
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
