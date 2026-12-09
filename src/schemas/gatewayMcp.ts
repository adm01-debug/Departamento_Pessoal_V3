/**
 * PAINEL DO GATEWAY MCP — regras de negócio de `public.dp_mcp_config`, a
 * tabela de 39 linhas que configura o gateway e que nenhuma linha do front
 * alcançava.
 *
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║ A REGRA QUE MANDA AQUI: VALOR DE CHAVE SENSÍVEL NÃO CHEGA AO NAVEGADOR   ║
 * ║                                                                          ║
 * ║ Medido no canônico em 09/12/2026: TRÊS das 39 linhas carregam o bearer   ║
 * ║ em texto claro — `auth_api_key` (48 chars), `auth_path_token` (64) e     ║
 * ║ `auth_new_url` (119), que EMBUTE o `auth_path_token` no path (verificado ║
 * ║ por comparação de substring no próprio banco). É por isso que `url` está ║
 * ║ na lista de padrões: mascarar só as duas primeiras deixaria o token      ║
 * ║ legível na URL.                                                          ║
 * ║                                                                          ║
 * ║ Para essas chaves a tela mostra apenas: a chave, "definido"/"não         ║
 * ║ definido", o tamanho em caracteres e a data de atualização. Nunca o      ║
 * ║ valor — nem truncado, nem parcialmente mascarado, nem em atributo de     ║
 * ║ elemento, nem em log.                                                    ║
 * ║                                                                          ║
 * ║ A exclusão é SERVIDOR: a view `public.dp_mcp_config_safe` devolve        ║
 * ║ `config_val = NULL` nessas linhas, e o hook (`useMcpConfig`) nem pede a  ║
 * ║ coluna de valor na consulta dessas chaves. Filtro de cliente seria       ║
 * ║ tarde: o segredo já teria trafegado.                                    ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

/**
 * Padrões de nome de chave que marcam segredo. Casam por substring, em
 * minúsculas. Calibrados contra as 39 chaves reais: pegam `auth_api_key`
 * (key), `auth_path_token` (token), `auth_new_url` (url, que embute o token),
 * `pii_key_backup_status` e `pii_key_vault_name` (key).
 *
 * As duas últimas não guardam segredo ('PENDENTE' e o NOME do segredo no
 * Vault), e mesmo assim entram: a lista FALHA FECHADA de propósito. Esconder a
 * mais não custa nada; esconder a menos vaza credencial. `api_key` e `bearer`
 * não casam com nenhuma chave de hoje e ficam na lista para a chave que vier.
 */
export const PADROES_CHAVE_SENSIVEL = [
  'token',
  'key',
  'api_key',
  'secret',
  'password',
  'senha',
  'pwd',
  'bearer',
  'credential',
  'credencial',
  'url',
] as const;

/** Verdadeiro quando o valor desta chave não pode chegar ao navegador. */
export function chaveSensivel(chave: string): boolean {
  const normalizada = chave.trim().toLowerCase();
  return PADROES_CHAVE_SENSIVEL.some((padrao) => normalizada.includes(padrao));
}

/** Grupos da configuração, pelo prefixo que as 39 chaves já usam. */
export const GRUPOS_CONFIG_MCP = [
  { id: 'auth', rotulo: 'Autenticação do conector', prefixos: ['auth'] },
  { id: 'mcp', rotulo: 'Servidor MCP', prefixos: ['mcp'] },
  { id: 'rede', rotulo: 'Cloudflare Access e WAF', prefixos: ['cf'] },
  { id: 'entrega', rotulo: 'CI/CD e versão do schema', prefixos: ['cicd', 'schema', 'last'] },
  { id: 'dados', rotulo: 'Chaves de dados pessoais', prefixos: ['pii'] },
  { id: 'indices', rotulo: 'Estratégia de índices', prefixos: ['index'] },
  { id: 'continuidade', rotulo: 'SLA e continuidade', prefixos: ['sla'] },
  { id: 'tipos', rotulo: 'Padrões de tipo', prefixos: ['type'] },
  { id: 'plano', rotulo: 'Plano de correção', prefixos: ['gap1'] },
] as const;

export const GRUPO_OUTROS = { id: 'outros', rotulo: 'Outras configurações' } as const;

export type IdGrupoConfigMcp = (typeof GRUPOS_CONFIG_MCP)[number]['id'] | typeof GRUPO_OUTROS.id;

/** Grupo da chave pelo prefixo antes do primeiro `_`; sem prefixo conhecido, "outros". */
export function grupoDaChave(chave: string): IdGrupoConfigMcp {
  const prefixo = chave.trim().toLowerCase().split('_')[0] ?? '';
  const grupo = GRUPOS_CONFIG_MCP.find((g) => (g.prefixos as readonly string[]).includes(prefixo));
  return grupo ? grupo.id : GRUPO_OUTROS.id;
}

export function rotuloDoGrupo(id: IdGrupoConfigMcp): string {
  const grupo = GRUPOS_CONFIG_MCP.find((g) => g.id === id);
  return grupo ? grupo.rotulo : GRUPO_OUTROS.rotulo;
}

/** Item da configuração como a tela o consome — sem valor quando é sensível. */
export interface ItemConfigMcp {
  config_key: string;
  description: string | null;
  updated_at: string;
  /** `true` = valor nunca sai do banco; a tela mostra só os metadados. */
  sensivel: boolean;
  /** Calculado no banco: valor presente e não vazio. */
  valor_definido: boolean;
  /** Tamanho em caracteres, calculado no banco (`length(config_val)`). */
  tamanho_valor: number | null;
  /** Sempre `null` quando `sensivel` — a coluna não entra no select dessas chaves. */
  config_val: string | null;
}

export interface GrupoConfigMcp {
  id: IdGrupoConfigMcp;
  rotulo: string;
  itens: ItemConfigMcp[];
}

/** Agrupa na ordem de `GRUPOS_CONFIG_MCP`, com "outros" no fim; grupo vazio não aparece. */
export function agruparConfigMcp(itens: readonly ItemConfigMcp[]): GrupoConfigMcp[] {
  const ordem: IdGrupoConfigMcp[] = [...GRUPOS_CONFIG_MCP.map((g) => g.id), GRUPO_OUTROS.id];
  return ordem
    .map((id) => ({
      id,
      rotulo: rotuloDoGrupo(id),
      itens: itens
        .filter((item) => grupoDaChave(item.config_key) === id)
        .sort((a, b) => a.config_key.localeCompare(b.config_key)),
    }))
    .filter((grupo) => grupo.itens.length > 0);
}

export type EstadoConexaoGateway = 'ativo' | 'pronto_para_ativar' | 'pendente' | 'desconhecido';

export interface ConexaoGateway {
  estado: EstadoConexaoGateway;
  rotulo: string;
  /** O que a configuração declara, com a chave que sustenta a afirmação. */
  descricao: string;
  /** Etapas declaradas, para a tela não precisar adivinhar o que falta. */
  etapas: { rotulo: string; chave: string; valor: string }[];
}

const ETAPAS_CONEXAO: { rotulo: string; chave: string }[] = [
  { rotulo: 'Autenticação bearer', chave: 'auth_status' },
  { rotulo: 'Usuário do servidor MCP', chave: 'mcp_user_status' },
  { rotulo: 'Cloudflare Access', chave: 'cf_access_status' },
];

const ROTULO_ESTADO: Record<EstadoConexaoGateway, string> = {
  ativo: 'Conector ativo',
  pronto_para_ativar: 'Pronto para ativar',
  pendente: 'Ativação pendente',
  desconhecido: 'Estado não declarado',
};

/**
 * Estado DECLARADO na configuração — não é teste de conexão. A tela diz
 * exatamente isso: afirmar "conectado" sem ter feito a chamada seria inventar
 * um fato. `auth_status` é a chave que decide; as outras duas contextualizam.
 */
export function estadoConexaoGateway(itens: readonly ItemConfigMcp[]): ConexaoGateway {
  const valorDe = (chave: string): string => {
    const item = itens.find((i) => i.config_key === chave);
    return item?.config_val?.trim() ?? '';
  };

  const etapas = ETAPAS_CONEXAO.map((etapa) => ({
    ...etapa,
    valor: valorDe(etapa.chave) || 'não declarado',
  }));

  const status = valorDe('auth_status').toUpperCase();
  const estado: EstadoConexaoGateway =
    status === ''
      ? 'desconhecido'
      : status.startsWith('ATIV')
        ? 'ativo'
        : status.includes('PRONTO')
          ? 'pronto_para_ativar'
          : 'pendente';

  const descricao =
    estado === 'desconhecido'
      ? 'A configuração não traz a chave auth_status: não há como afirmar em que ponto está a ativação do conector.'
      : `Estado declarado em auth_status: ${valorDe('auth_status')}. Este painel lê a configuração; não faz chamada ao gateway.`;

  return { estado, rotulo: ROTULO_ESTADO[estado], descricao, etapas };
}
