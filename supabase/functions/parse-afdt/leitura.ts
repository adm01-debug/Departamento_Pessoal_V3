import { offsetHorarioBrasilia } from './offsetHorario.ts';

/**
 * Lê o arquivo que o relógio de ponto emite (AFD), nos dois formatos em uso:
 *  - Portaria 671/2021 (leiaute 004): data e hora com fuso, empregado pelo CPF;
 *  - Portaria 1510/2009: data DDMMAAAA, hora HHMM, empregado pelo PIS.
 * O formato é reconhecido linha a linha pela data.
 */

export interface LinhaDoRelogio {
  nsr: number | null;
  tipo_registro: string;
  linha_numero: number;
  data_hora_marcacao: string | null;
  cpf: string | null;
  pis: string | null;
  conteudo_original: string;
  erro: string | null;
}

function parseData(ddmmaaaa: string): string | null {
  if (!/^\d{8}$/.test(ddmmaaaa)) return null;
  const d = ddmmaaaa.slice(0, 2);
  const m = ddmmaaaa.slice(2, 4);
  const y = ddmmaaaa.slice(4, 8);
  return `${y}-${m}-${d}`;
}

function parseHora(hhmm: string): string | null {
  if (!/^\d{4}$/.test(hhmm)) return null;
  return `${hhmm.slice(0, 2)}:${hhmm.slice(2, 4)}:00`;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const DATA_HORA = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})([+-]\d{2})(\d{2})$/;

/** Instante de `AAAA-MM-ddThh:mm:00-0300`, ou null se a data não existe. */
function instante(texto: string): string | null {
  const m = DATA_HORA.exec(texto);
  const iso = m && `${m[1]}${m[2]}:${m[3]}`;
  return iso && !Number.isNaN(Date.parse(iso)) ? iso : null;
}

/** CPF em campo de 12 posições: 11 dígitos, com zero à esquerda ou espaço sobrando. */
function cpfDoCampo(campo: string): string | null {
  const digitos = campo.replace(/\D/g, '');
  if (digitos.length === 11) return digitos;
  return digitos.length === 12 && digitos.startsWith('0') ? digitos.slice(1) : null;
}

export function lerArquivoDoRelogio(texto: string): {
  rows: LinhaDoRelogio[];
  cnpj: string | null;
  dtIni: string | null;
  dtFim: string | null;
} {
  const rows: LinhaDoRelogio[] = [];
  let cnpj: string | null = null;
  let dtIni: string | null = null;
  let dtFim: string | null = null;

  texto.split(/\r?\n/).forEach((bruta, idx) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('999999999')) return; // rodapé
    const nsr = /^\d{9}/.test(linha) ? parseInt(linha.slice(0, 9), 10) : null;
    if (nsr === null && rows.length > 0 && !/^\d/.test(linha)) return; // assinatura digital, depois do rodapé
    const tipo = linha.slice(9, 10);
    const base = { nsr, tipo_registro: tipo, linha_numero: idx + 1, conteudo_original: linha };

    if (nsr === 0 && tipo === '1') {
      cnpj = linha.slice(11, 25).replace(/\D/g, '') || null;
      if (DATA.test(linha.slice(206, 216))) {
        dtIni = linha.slice(206, 216);
        dtFim = DATA.test(linha.slice(216, 226)) ? linha.slice(216, 226) : null;
      } else {
        dtIni = parseData(linha.slice(204, 212));
        dtFim = parseData(linha.slice(212, 220));
      }
      return;
    }

    // 3 = marcação (REP-C e REP-A); 7 = marcação do REP-P, que só existe no formato atual.
    const atual = linha.slice(10, 34).includes('T');
    if (tipo === '7' || (tipo === '3' && atual)) {
      const quando = instante(linha.slice(10, 34));
      const cpf = cpfDoCampo(linha.slice(34, 46));
      rows.push({ ...base, data_hora_marcacao: quando, cpf, pis: null, erro: quando && cpf ? null : 'Data/hora/CPF inválidos' });
      return;
    }
    if (tipo === '3') {
      const d = parseData(linha.slice(10, 18));
      const h = parseHora(linha.slice(18, 22));
      const pis = linha.slice(22, 34).replace(/\D/g, '').replace(/^0(?=\d{11}$)/, '') || null;
      // Offset vem da hora legal vigente na data (horário de verão 2008-2019 era -02:00).
      const quando = d && h ? `${d}T${h}${offsetHorarioBrasilia(`${d}T${h}`)}` : null;
      rows.push({ ...base, data_hora_marcacao: quando, cpf: null, pis, erro: quando && pis ? null : 'Data/hora/PIS inválidos' });
      return;
    }

    // 2, 4, 5 e 6 (empresa, ajuste do relógio, empregado, evento): guardados como vieram, para auditoria.
    const conhecida = nsr !== null && '2456'.includes(tipo);
    rows.push({ ...base, data_hora_marcacao: null, cpf: null, pis: null, erro: conhecida ? null : 'Linha fora do leiaute' });
  });

  return { rows, cnpj, dtIni, dtFim };
}
