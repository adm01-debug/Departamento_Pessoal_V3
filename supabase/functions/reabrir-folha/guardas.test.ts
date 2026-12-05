// Etapa 121 (RN-15, RN-16): prova as travas que impedem reabrir folha.
// Se alguém remover uma guarda, este arquivo fica vermelho no job de deno test.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { avaliarReabertura, type ContextoReabertura } from './guardaReabertura.ts';

const AGORA = Date.parse('2026-12-03T12:00:00Z');

function ctx(over: Partial<ContextoReabertura> = {}): ContextoReabertura {
  return {
    itensPagos: [],
    esocialStatus: null,
    overrideEsocial: false,
    isAdmin: false,
    dataFechamento: null,
    agoraMs: AGORA,
    janelaAuditoriaDias: 90,
    ...over,
  };
}

Deno.test('reabertura: folha limpa passa', () => {
  assertEquals(avaliarReabertura(ctx()), { permitido: true });
});

Deno.test('reabertura: item pago trava com 409 PAYROLL_ITEM_PAID', () => {
  const r = avaliarReabertura(ctx({ itensPagos: ['colab-1', 'colab-2'] }));
  assertEquals(r.permitido, false);
  if (r.permitido) return;
  assertEquals(r.status, 409);
  assertEquals(r.code, 'PAYROLL_ITEM_PAID');
  // O colaborador precisa aparecer: é o que permite o RH achar o pagamento.
  assertEquals(r.fields[0].field, 'colab-1');
});

Deno.test('reabertura: item pago vence eSocial e janela — nem admin nem override liberam', () => {
  const r = avaliarReabertura(ctx({
    itensPagos: ['colab-1'],
    esocialStatus: 'enviado',
    overrideEsocial: true,
    isAdmin: true,
    dataFechamento: '2020-01-01T00:00:00Z',
  }));
  assertEquals(r.permitido, false);
  if (r.permitido) return;
  // Se a ordem mudasse, o admin passaria pelo eSocial e cairia na janela.
  assertEquals(r.code, 'PAYROLL_ITEM_PAID');
});

Deno.test('reabertura: eSocial enviado sem override trava em 403', () => {
  const r = avaliarReabertura(ctx({ esocialStatus: 'enviado' }));
  assertEquals(r.permitido, false);
  if (r.permitido) return;
  assertEquals(r.status, 403);
  assertEquals(r.code, 'ESOCIAL_LOCK');
});

Deno.test('reabertura: override do eSocial sem admin é recusado', () => {
  const r = avaliarReabertura(ctx({ esocialStatus: 'enviado', overrideEsocial: true, isAdmin: false }));
  assertEquals(r.permitido, false);
  if (r.permitido) return;
  assertEquals(r.code, 'ESOCIAL_OVERRIDE_DENIED');
});

Deno.test('reabertura: override do eSocial com admin passa', () => {
  assertEquals(
    avaliarReabertura(ctx({ esocialStatus: 'enviado', overrideEsocial: true, isAdmin: true })),
    { permitido: true },
  );
});

Deno.test('reabertura: janela contábil bloqueia não-admin depois de 90 dias', () => {
  const r = avaliarReabertura(ctx({ dataFechamento: '2026-06-01T00:00:00Z' }));
  assertEquals(r.permitido, false);
  if (r.permitido) return;
  assertEquals(r.status, 403);
  assertEquals(r.code, 'AUDIT_WINDOW_LOCK');
  // A mensagem precisa dizer quantos dias, senão o RH não sabe a que recorrer.
  assertEquals(r.mensagem.includes('90'), true);
});

Deno.test('reabertura: janela contábil não bloqueia dento dos 90 dias', () => {
  assertEquals(avaliarReabertura(ctx({ dataFechamento: '2026-11-20T00:00:00Z' })), { permitido: true });
});

Deno.test('reabertura: admin reabre fora da janela', () => {
  assertEquals(
    avaliarReabertura(ctx({ dataFechamento: '2026-01-01T00:00:00Z', isAdmin: true })),
    { permitido: true },
  );
});

Deno.test('reabertura: data de fechamento corrompida não vira passe livre', () => {
  const r = avaliarReabertura(ctx({ dataFechamento: 'nao-e-data' }));
  assertEquals(r.permitido, false);
  if (r.permitido) return;
  assertEquals(r.code, 'AUDIT_WINDOW_LOCK');
});
