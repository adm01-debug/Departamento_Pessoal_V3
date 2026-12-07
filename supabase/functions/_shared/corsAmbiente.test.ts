// QA-057 (CI-18): o modo "dev local" só pode ligar com sinal POSITIVO de
// ambiente. Antes, bastava DEFINIR `EXTRA_ALLOWED_LOCAL_PORTS` no projeto de
// produção para `IS_LOCAL_DEV` virar `true` e `http://localhost:<porta>` passar
// a ser origem aceita — porta de entrada para roubo de sessão.
//
// As regras são testadas como funções puras (mesmo padrão de
// `src/lib/e2eBypassMfa.ts`): recarregar o módulo com env diferente exigiria
// import dinâmico e `--allow-read`, que o `deno test` do CI não concede.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { decidirAmbienteLocal, decidirOrigensExtras } from './contract.ts';

const PROD_URL = 'https://projeto.supabase.co';

Deno.test('QA-057: EXTRA_ALLOWED_LOCAL_PORTS nao liga o modo local', () => {
  assertEquals(decidirAmbienteLocal(PROD_URL), false);
  assertEquals(decidirAmbienteLocal(PROD_URL, undefined, undefined), false);
});

Deno.test('QA-057: URL do Supabase em localhost e sinal positivo', () => {
  assertEquals(decidirAmbienteLocal('http://localhost:54321'), true);
  assertEquals(decidirAmbienteLocal('http://127.0.0.1:54321'), true);
});

Deno.test('QA-057: DP_ENV=local e SUPABASE_ENV=local sao sinais positivos', () => {
  assertEquals(decidirAmbienteLocal(PROD_URL, 'local'), true);
  assertEquals(decidirAmbienteLocal(PROD_URL, undefined, 'local'), true);
  assertEquals(decidirAmbienteLocal(PROD_URL, 'production', 'production'), false);
});

Deno.test('QA-057: EXTRA_ALLOWED_ORIGINS nao amplia a allowlist em producao', () => {
  assertEquals(decidirOrigensExtras(false, 'https://atacante.exemplo.com'), []);
  assertEquals(decidirOrigensExtras(false, undefined), []);
});

Deno.test('QA-057: EXTRA_ALLOWED_ORIGINS vale em ambiente local', () => {
  assertEquals(
    decidirOrigensExtras(true, 'https://staging.exemplo.com, https://outro.exemplo.com'),
    ['https://staging.exemplo.com', 'https://outro.exemplo.com'],
  );
});
