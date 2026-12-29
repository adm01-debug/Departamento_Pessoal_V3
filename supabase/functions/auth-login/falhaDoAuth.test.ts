import { assertEquals } from 'https://deno.land/std@0.168.0/testing/asserts.ts';
import { ehRecusaDeCredencial } from './falhaDoAuth.ts';

Deno.test('recusa da credencial conta como tentativa', () => {
  for (const code of ['invalid_credentials', 'user_not_found', 'email_not_confirmed', 'user_banned']) {
    assertEquals(ehRecusaDeCredencial({ code, status: 400 }), true, code);
  }
  assertEquals(ehRecusaDeCredencial({ status: 400 }), true, 'formato antigo, sem codigo');
});

Deno.test('falha do servico nao conta como tentativa', () => {
  for (const erro of [
    { status: 500 }, { status: 502 }, { status: 503 }, { status: 504 }, { status: 0 }, { status: 401 }, { status: 429 }, {},
    { code: 'unexpected_failure', status: 500 },
    { code: 'over_request_rate_limit', status: 429 },
    { code: 'request_timeout', status: 504 },
    { code: 'email_provider_disabled', status: 422 },
    { code: 'captcha_failed', status: 400 },
    { code: 'validation_failed', status: 400 },
    null, undefined, 'erro',
  ]) {
    assertEquals(ehRecusaDeCredencial(erro), false, JSON.stringify(erro));
  }
});
