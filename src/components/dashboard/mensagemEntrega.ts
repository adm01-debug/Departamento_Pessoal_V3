/** Item edge-funct-0578: a mensagem precisa refletir a entrega real. */
export function mensagemDeEntrega(
  entrega: 'accepted' | 'not_configured' | 'no_recipients' | 'rejected' | 'not_needed',
  processados: number
): string {
  switch (entrega) {
    case 'accepted':
      return 'O provedor confirmou a entrega dos alertas.';
    case 'not_needed':
      return processados === 0
        ? 'Nenhum alerta pendente — nada foi enviado.'
        : `Alertas processados (${processados}), sem envio de e-mail necessário.`;
    case 'no_recipients':
      return 'Alertas gerados, mas nenhum destinatário cadastrado — nenhum e-mail foi enviado.';
    case 'not_configured':
      return 'Alertas gerados, mas o envio de e-mail não está configurado — nenhum e-mail foi enviado.';
    case 'rejected':
      return 'O provedor de e-mail recusou os alertas.';
  }
}
