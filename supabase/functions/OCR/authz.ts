/**
 * Autorização do OCR de documentos.
 *
 * O endpoint recebe `bucket` + `filePath` do cliente e assina a URL com
 * `service_role`, que atravessa a RLS do Storage. Sem resolver o DONO do
 * caminho antes de assinar, qualquer autenticado de qualquer empresa lia —
 * e recebia o texto extraído de — documento de identidade alheio, bastando
 * conhecer o caminho. O nome do bucket nunca foi o controle de acesso; o
 * caminho é.
 *
 * Regra (fail-closed em todos os ramos):
 *   `documentos`          → a empresa sai do 1º segmento (`empresa_id/...`),
 *                           o mesmo que as policies do bucket já exigem, e é
 *                           preciso ser RH/admin dela. Também precisa existir
 *                           linha em `documentos` com o mesmo dono (empresa ou
 *                           colaborador), para que o caminho não seja inventado.
 *   `documentos-admissao` → a empresa sai da admissão (`admissoes.empresa_id`),
 *                           aceitando o caminho legado (`admissao_<id>/...`) e o
 *                           vigente (`<empresa_id>/admissao/<id>/...`). RH/admin
 *                           da empresa. Não existe coluna ligando a admissão
 *                           a um usuário do Auth (conferido em produção:
 *                           `admissoes` só tem `created_by`, que é quem a
 *                           criou, e está vazio), então o candidato não tem
 *                           atalho: leitura sempre passa por RH/admin.
 *
 * Por que RH e não "pertence à empresa": documento de identidade de colega é
 * dado pessoal; pertencer ao quadro é pré-requisito de acesso, nunca permissão.
 */

import { requireRh, type AdminClient } from '../_shared/authz.ts';

export type AdminLike = AdminClient & {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => PromiseLike<{ data: unknown; error: unknown | null }>;
      };
    };
  };
};

export type OwnerResolution =
  | { ok: true; empresaId: string; donoUserId: string | null }
  | { ok: false; status: 403 | 400; motivo: string };

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function primeiroSegmento(path: string): string {
  const normalizado = path.replace(/^\/+/, '');
  const partes = normalizado.split('/');
  return partes.length > 1 ? partes[0] : '';
}

/** Extrai o `admissao_id` do caminho, nos dois formatos em uso. */
export function admissaoIdDoPath(path: string): string | null {
  const normalizado = path.replace(/^\/+/, '');
  const legado = /^admissao_([0-9a-fA-F-]{36})\//.exec(normalizado);
  if (legado && UUID_RE.test(legado[1])) return legado[1];
  const partes = normalizado.split('/');
  if (partes.length >= 4 && UUID_RE.test(partes[0]) && partes[1] === 'admissao' && UUID_RE.test(partes[2])) {
    return partes[2];
  }
  return null;
}

/**
 * Resolve o dono do caminho no banco. Não assina nada e não confia em nada que
 * venha do corpo da requisição além de `bucket` e `filePath`.
 */
export async function resolverDonoDoArquivo(
  admin: AdminLike,
  bucket: string,
  filePath: string,
): Promise<OwnerResolution> {
  if (typeof filePath !== 'string' || filePath.length === 0 || filePath.includes('..')) {
    return { ok: false, status: 400, motivo: 'Caminho de arquivo inválido' };
  }

  if (bucket === 'documentos') {
    const primeiro = primeiroSegmento(filePath);
    if (!UUID_RE.test(primeiro)) {
      return { ok: false, status: 403, motivo: 'Caminho sem empresa identificada' };
    }

    // O caminho tem de ser de um documento REAL daquela empresa. Sem esta
    // consulta, um RH poderia apontar para um caminho arbitrário do bucket.
    const { data: doc, error: docErr } = await admin
      .from('documentos')
      .select('empresa_id, colaborador_id')
      .eq('storage_path', filePath)
      .maybeSingle();
    if (docErr || !doc) {
      return { ok: false, status: 403, motivo: 'Documento não registrado' };
    }
    const linha = doc as { empresa_id: string | null; colaborador_id: string | null };
    if (linha.empresa_id !== primeiro) {
      return { ok: false, status: 403, motivo: 'Documento de outra empresa' };
    }

    return { ok: true, empresaId: primeiro, donoUserId: null };
  }

  if (bucket === 'documentos-admissao') {
    const admissaoId = admissaoIdDoPath(filePath);
    if (!admissaoId) {
      return { ok: false, status: 403, motivo: 'Caminho de admissão não reconhecido' };
    }

    const { data: adm, error: admErr } = await admin
      .from('admissoes')
      .select('empresa_id')
      .eq('id', admissaoId)
      .maybeSingle();
    if (admErr || !adm) {
      return { ok: false, status: 403, motivo: 'Admissão não encontrada' };
    }
    const linha = adm as { empresa_id: string | null };
    if (!linha.empresa_id) {
      return { ok: false, status: 403, motivo: 'Admissão sem empresa' };
    }

    const primeiro = primeiroSegmento(filePath);
    if (UUID_RE.test(primeiro) && primeiro !== linha.empresa_id) {
      return { ok: false, status: 403, motivo: 'Caminho de outra empresa' };
    }

    return { ok: true, empresaId: linha.empresa_id, donoUserId: null };
  }

  return { ok: false, status: 403, motivo: 'Bucket não permitido' };
}

/**
 * Autoriza a leitura do documento. Devolve `denied` quando a resposta já deve
 * ser devolvida ao cliente (erro ou 403).
 */
export async function autorizarLeituraDeDocumento(
  admin: AdminLike,
  userId: string,
  bucket: string,
  filePath: string,
  req?: Request,
): Promise<{ denied: Response | null }> {
  const dono = await resolverDonoDoArquivo(admin, bucket, filePath);
  if (!dono.ok) {
    return {
      denied: new Response(
        JSON.stringify({ success: false, error: dono.motivo, code: 'FORBIDDEN' }),
        { status: dono.status, headers: { 'Content-Type': 'application/json' } },
      ),
    };
  }

  // O próprio candidato pode ler o documento que enviou na admissão.
  if (dono.donoUserId && dono.donoUserId === userId) {
    return { denied: null };
  }

  const authz = await requireRh(admin, userId, dono.empresaId, req);
  return { denied: authz.denied };
}