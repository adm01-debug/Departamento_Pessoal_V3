// QA 144 (ER-05): importação parcial não pode ser anunciada como sucesso.
// A tela dizia "N colaboradores importados" e, quando alguma linha falhava,
// o operador não ficava sabendo quantas ficaram de fora.
export interface ResultadoImportacao {
  total: number;
  importados: number;
  falhas: number;
  status: 'completo' | 'parcial' | 'vazio';
  mensagem: string;
}

export function resumirImportacao(total: number, importados: number): ResultadoImportacao {
  const falhas = Math.max(0, total - importados);
  const status: ResultadoImportacao['status'] =
    total === 0 ? 'vazio' : falhas === 0 ? 'completo' : 'parcial';
  const mensagem =
    status === 'vazio'
      ? 'Nada para importar.'
      : status === 'completo'
        ? `${importados} de ${total} colaboradores importados.`
        : `${importados} de ${total} colaboradores importados — ${falhas} não entraram. Confira a lista de erros antes de reenviar.`;
  return { total, importados, falhas, status, mensagem };
}
