import { describe, it, expect } from 'vitest';
import { mensagemDeEntrega } from '../mensagemEntrega';

// Item edge-funct-0578: a UI mostrava "O provedor confirmou a entrega" mesmo
// quando a edge devolvia not_needed / no_recipients / not_configured.
describe('MorningBriefing — mensagem de entrega dos alertas', () => {
  it('só afirma entrega confirmada quando o provedor aceitou', () => {
    expect(mensagemDeEntrega('accepted', 5)).toBe('O provedor confirmou a entrega dos alertas.');
  });

  it.each(['not_needed', 'no_recipients', 'not_configured'] as const)(
    'não afirma entrega confirmada em %s',
    (entrega) => {
      const msg = mensagemDeEntrega(entrega, 3);
      expect(msg).not.toContain('confirmou a entrega');
      expect(msg).toMatch(/nenhum e-mail|nada foi enviado|sem envio/i);
    }
  );

  it('sem alertas pendentes a mensagem fala em nada enviado', () => {
    expect(mensagemDeEntrega('not_needed', 0)).toContain('Nenhum alerta pendente');
  });

  it('recusa do provedor é dita como recusa', () => {
    expect(mensagemDeEntrega('rejected', 2)).toContain('recusou');
  });
});
