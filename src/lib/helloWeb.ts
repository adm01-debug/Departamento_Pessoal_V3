/**
 * Links para o Hello V3, a central de chamadas do ecossistema.
 *
 * O telefone do candidato e do colaborador só aparecia como texto na tela: para
 * ligar, o analista copiava o número e discava do celular dele. A chamada saía
 * de um aparelho pessoal, sem gravação, sem fila e sem nada registrado no
 * sistema. Apontando para o Hello, a ligação sai pela central da empresa, com
 * gravação e histórico.
 *
 * Rota do Hello: `/calls?tel=<numero>&origem=<sistema>&ref=<id>&nome=<nome>`
 * (Hello_V3, src/hooks/useDeepLinkTelefone.ts): o Hello preenche o softphone e
 * espera o clique em Ligar — nunca disca sozinho.
 */

import { normalizarTelefoneZapp } from '@/lib/zappWeb';

/**
 * Endereço do Hello em produção (`https://hello-v3.vercel.app` responde 200).
 * `VITE_HELLO_URL` sobrepõe (homologação ou domínio próprio).
 */
const HELLO_URL_PADRAO = 'https://hello-v3.vercel.app';

export const helloBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_HELLO_URL ?? '').trim();
  return (configurado || HELLO_URL_PADRAO).replace(/\/+$/, '');
};

/**
 * URL que abre no Hello a central com o telefone preenchido, ou `null` quando o
 * cadastro não traz um telefone brasileiro completo (quem chama esconde o botão
 * nesse caso, em vez de abrir link quebrado).
 *
 * A chave do telefone é a mesma do Zapp (`55` + DDD + número, só dígitos), por
 * isso reaproveita `normalizarTelefoneZapp` em vez de duplicar a regra.
 *
 * `ref` identifica o registro de origem no DP (id da candidatura, do
 * colaborador) e `nome` rotula o contato no softphone.
 */
export const buildHelloChamadaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null; nome?: string | null } = {}
): string | null => {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ tel: numero, origem: 'dp' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  if (opcoes.nome) params.set('nome', opcoes.nome);
  return `${helloBaseUrl()}/calls?${params.toString()}`;
};
