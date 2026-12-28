import type { ListOptions, ListResponse } from './baseService';
import { sanitizeOrTerm, orIlike, LIMITE_TERMO_BUSCA } from '@/utils/postgrestSearch';
import { BaseService } from './baseService';
import type { Colaborador } from '@/types/entities';
import { colaboradorSchema } from '@/schemas/colaborador';
import { validateInput, validateTablePayload } from '@/schemas/validate';
import { supabase } from '@/integrations/supabase/client';
import { registrarAcessoPII } from './piiAccessLogService';
import { vinculoService } from './vinculoService';

// Teto da external-db-bridge (MAX_LIMIT em supabase/functions/external-db-bridge/index.ts).
const MAX_LINHAS_OPCOES_FILTRO = 1000;

// A bridge rejeita expressao `or` com mais de 500 caracteres
// (external-db-bridge/validation.ts, isSafeOrExpression).
const LIMITE_OR_BRIDGE = 500;

// Colunas da busca por texto, em duas reguas. A busca repete o termo em cada
// coluna, entao o termo inteiro em 5 colunas estoura o limite da bridge por volta
// de 81 caracteres. Em vez de cortar o termo (o que viraria busca por prefixo
// silenciosa, devolvendo quem difere no final), termo longo cai para nome e
// e-mail — os unicos campos onde texto desse tamanho de fato ocorre — e continua
// sendo procurado por inteiro.
const COLUNAS_BUSCA = ['nome_completo', 'email', 'matricula', 'cargo', 'departamento'] as const;
const COLUNAS_BUSCA_TERMO_LONGO = ['nome_completo', 'email'] as const;

class ColaboradorService extends BaseService<Colaborador> {
  constructor() {
    super('colaboradores', {
      searchColumn: 'nome_completo',
      defaultOrderBy: 'nome_completo',
      useVersioning: true,
    });
  }

  async listar(options: ListOptions = {}): Promise<ListResponse<Colaborador>> {
    const { search, page = 1, pageSize = 25, filters = {} } = options;

    const { status, departamento, cargo, empresaId } = filters;

    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    // Explicit column selection to prevent failures on missing optional columns in external DB
    const columns =
      'id, nome_completo, cpf, email, status, data_admissao, empresa_id, matricula, foto_url, telefone, cargo, departamento';
    let query = this.getQuery().select(columns, { count: 'exact' });

    query = query.eq('empresa_id', empresaId);
    if (status && status !== 'all') query = query.eq('status', status);
    if (departamento && departamento !== 'all') query = query.eq('departamento', departamento);
    if (cargo && cargo !== 'all') query = query.eq('cargo', cargo);

    if (search) {
      // `cpf` é gravado apenas com dígitos (ver CPFInput/ColaboradorFormPage),
      // então a busca por CPF precisa remover TODA formatação (inclusive "-"),
      // enquanto os demais campos usam a sanitização genérica (que protege o
      // ilike/or contra os caracteres especiais % _ . , ( ) ).
      // sanitizeOrTerm trunca em LIMITE_TERMO_BUSCA — truncar calado faria a
      // lista trazer resultado do comeco do termo como se casasse com tudo que
      // foi digitado (mentira sobre o que foi procurado). Avisa antes de cortar.
      if (search.trim().length > LIMITE_TERMO_BUSCA) {
        throw new Error(`Termo de busca muito longo. Use no máximo ${LIMITE_TERMO_BUSCA} caracteres.`);
      }
      const s = sanitizeOrTerm(search);
      // Clausula de CPF so quando o termo e mesmo um numero formatado: buscar a
      // matricula 'A12' viraria `cpf.ilike.%12%` e traria todo colaborador cujo
      // CPF contenha 12, sem nenhum campo casando com o que foi digitado. E CPF
      // tem 11 digitos: um numero maior nao e CPF de ninguem, e cortar nos 11
      // primeiros acharia o CPF de OUTRA pessoa.
      const digitos = /^[\d.\-/\s]+$/.test(search.trim()) ? search.replace(/\D/g, '') : '';
      const cpfDigits = digitos.length > 0 && digitos.length <= 11 ? digitos : '';

      const montarOr = (colunas: readonly string[]) =>
        [
          ...(s ? colunas.map((coluna) => `${coluna}.ilike.%${s}%`) : []),
          ...(cpfDigits ? [`cpf.ilike.%${cpfDigits}%`] : []),
        ].join(',');

      let orExpr = montarOr(COLUNAS_BUSCA);
      if (orExpr.length > LIMITE_OR_BRIDGE) orExpr = montarOr(COLUNAS_BUSCA_TERMO_LONGO);
      if (orExpr.length > LIMITE_OR_BRIDGE) {
        // Acima de ~231 caracteres nem duas colunas cabem. Devolver a lista sem
        // o `or` mostraria TODOS os colaboradores como se casassem com o termo,
        // e cortar o termo mentiria sobre o que foi procurado: avisar e o certo.
        throw new Error('Termo de busca muito longo. Use no máximo 230 caracteres.');
      }
      if (orExpr) query = query.or(orExpr);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, count, error } = await query.order('nome_completo', { ascending: true }).range(from, to);

    if (error) throw error;

    // E-036 (LGPD art.37): trilha de leitura de PII — a listagem expõe CPF,
    // e-mail e telefone de N colaboradores por página (alvo clássico de
    // scraping; a view v_pii_access_suspeitos agrega por hora/usuário).
    const rows = Array.isArray(data) ? data : [];
    void registrarAcessoPII('colaboradores', 'select', {
      empresaId: typeof empresaId === 'string' ? empresaId : null,
      registroCount: rows.length,
    });

    return { data: (data as Colaborador[]) || [], total: count || 0 };
  }

  /**
   * Opções dos dropdowns de filtro (Departamento/Cargo) — derivadas dos valores
   * realmente presentes em `colaboradores.departamento`/`.cargo`, e não das
   * tabelas mestre `departamentos`/`cargos`: essas colunas são texto livre
   * (migration 002_colaboradores.sql) e não FK, então as tabelas mestre podem
   * divergir do texto gravado e oferecer opção que não casa com colaborador
   * nenhum (filtro que devolve lista vazia).
   *
   * O `.limit()` e OBRIGATORIO: um select sem limite nao manda `limit` no
   * payload da bridge (client.ts createQueryBuilder) e a external-db-bridge
   * aplica o default de 100 linhas (index.ts `queryLimit`), sem ORDER BY —
   * as opcoes sairiam de um subconjunto arbitrario dos colaboradores.
   *
   * LIMITE CONHECIDO: 1000 e o teto da bridge (MAX_LIMIT), nao ha como pedir
   * mais em uma chamada. Numa empresa com mais de 1000 colaboradores, um valor
   * que apareca somente fora desse primeiro lote nao entra no dropdown (a busca
   * por texto continua achando o colaborador). A correcao definitiva e uma RPC
   * de valores distintos no banco — funcao nova em producao, decisao do dono.
   */
  async listarOpcoesFiltro(empresaId: string): Promise<{ departamentos: string[]; cargos: string[] }> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    const { data, error } = await this.getQuery()
      .select('departamento, cargo')
      .eq('empresa_id', empresaId)
      .limit(MAX_LINHAS_OPCOES_FILTRO);
    if (error) throw error;

    const rows = (Array.isArray(data) ? data : []) as { departamento?: string | null; cargo?: string | null }[];

    const uniqueSorted = (values: (string | null | undefined)[]) =>
      Array.from(new Set(values.filter((v): v is string => !!v))).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    return {
      departamentos: uniqueSorted(rows.map((r) => r.departamento)),
      cargos: uniqueSorted(rows.map((r) => r.cargo)),
    };
  }

  async getSummary(empresaId: string, filters: { departamento?: string; cargo?: string } = {}) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    // Optimized: Run counts in parallel using Supabase count feature
    const { departamento, cargo } = filters;
    // 'ausente' é como férias e afastado chegam a quem não é do RH.
    const statuses = ['ativo', 'desligado', 'afastado', 'ferias', 'ausente'] as const;

    const countPromises = statuses.map(async (status) => {
      let query = supabase
        .from('v_colaboradores_pii_projetada')
        .select('id', { count: 'exact', head: true })
        .eq('status', status);

      query = query.eq('empresa_id', empresaId);
      if (departamento && departamento !== 'all') query = query.eq('departamento', departamento);
      if (cargo && cargo !== 'all') query = query.eq('cargo', cargo);

      const { count, error } = await query;
      if (error) return { status, count: 0 };
      return { status, count: count || 0 };
    });

    const results = await Promise.all(countPromises);

    const summary: Record<string, number> = {
      total: results.reduce((acc, r) => acc + r.count, 0),
    };

    results.forEach((r) => {
      summary[r.status] = r.count;
      // UI compatibility mapping
      if (r.status === 'desligado') summary.inativo = r.count;
    });

    return summary;
  }

  /**
   * E50-41: CPF/matrícula viraram identidade por empresa (E50-40 criou os
   * índices únicos compostos `colaboradores_empresa_{cpf,matricula}_key`),
   * mas as constraints globais antigas (`colaboradores_cpf_key`,
   * `colaboradores_matricula_key`) ainda existem -- E50-42 só as remove
   * depois de um ciclo de observação. Até lá, cadastrar a mesma pessoa em
   * duas empresas segue bloqueado de fato pela constraint antiga; a
   * mensagem tem que refletir isso, não fingir que já funciona.
   */
  private mapDuplicidadeError(e: unknown): unknown {
    const pgCode = (e as { code?: string })?.code;
    const msg = (e as { message?: string })?.message || '';
    if (pgCode === '23505') {
      if (msg.includes('colaboradores_empresa_cpf_key')) {
        return new Error('Já existe um colaborador com este CPF nesta empresa.');
      }
      if (msg.includes('colaboradores_empresa_matricula_key')) {
        return new Error('Já existe um colaborador com esta matrícula nesta empresa.');
      }
      if (msg.includes('colaboradores_cpf_key')) {
        return new Error(
          'Este CPF já está cadastrado em outra empresa do grupo. Vínculo em mais de uma empresa ainda não é suportado — contate o suporte.'
        );
      }
      if (msg.includes('colaboradores_matricula_key')) {
        return new Error('Esta matrícula já está em uso em outra empresa do grupo.');
      }
    }
    // Erro não relacionado a duplicidade -- rethrow como veio, sem mascarar
    // a mensagem original (PostgrestError não é instanceof Error).
    return e;
  }

  async criar(payload: Record<string, unknown>): Promise<Colaborador> {
    validateInput(colaboradorSchema, payload, 'colaboradorService.criar');
    let criado: Colaborador;
    try {
      criado = await super.criar(payload);
    } catch (e) {
      throw this.mapDuplicidadeError(e);
    }

    return criado;
  }

  async atualizar(id: string, payload: Record<string, unknown>, empresaId: string): Promise<Colaborador> {
    validateInput(colaboradorSchema, payload, 'colaboradorService.atualizar');
    try {
      return await super.atualizar(id, payload, empresaId);
    } catch (e) {
      throw this.mapDuplicidadeError(e);
    }
  }

  /**
   * Recontratação: reaproveita o MESMO colaborador.id (CPF é UNIQUE por empresa
   * -- `colaboradores_empresa_cpf_key` -- então não há como criar um segundo
   * registro para a mesma pessoa). Atualiza o colaborador com os dados
   * profissionais aprovados no fluxo e registra uma NOVA linha em `vinculos`
   * (nunca sobrescreve/apaga vínculos anteriores).
   */
  async recontratar(
    id: string,
    dados: { data_admissao: string; cargo?: string; cargo_id?: string; departamento?: string; salario_base?: number },
    empresaId: string
  ): Promise<Colaborador> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!dados.data_admissao) throw new Error('Nova data de admissão é obrigatória para recontratação');

    // Estado ANTES do update: `atualizar` zera `data_desligamento`, então a
    // data do último desligamento só pode ser lida aqui.
    const anterior = (await this.buscarPorId(id, empresaId)) as
      (Colaborador & { data_desligamento?: string | null }) | null;
    const vinculos = await vinculoService.listarPorColaborador(id);

    // Só cadastro DESLIGADO pode ser recontratado. O diálogo já esconde a ação
    // para quem está ativo, mas dois usuários de RH com o dossiê aberto podem
    // confirmar a mesma recontratação: o segundo ainda vê o cache "desligado" e
    // sobrescreveria a admissão, abrindo um segundo vínculo. O update abaixo
    // repete a condição no WHERE para fechar também a janela entre esta leitura
    // e a gravação.
    if (anterior && anterior.status !== 'desligado') {
      throw new Error('Este colaborador não está desligado — recontratação disponível apenas para cadastro desligado.');
    }

    // Guarda de sobreposição NO SERVICE: validar só no formulário não protege o
    // dado gravado. O marco não é a última admissão (o que deixava passar data
    // anterior ao desligamento) e sim a MAIOR data já registrada — início ou fim
    // de qualquer passagem, inclusive a de cadastro legado, que vive em
    // `colaboradores` e não em `vinculos`.
    const marcos = [
      ...vinculos.flatMap((v) => [v.data_inicio, v.data_fim]),
      anterior?.data_admissao,
      anterior?.data_desligamento,
    ].filter((d): d is string => typeof d === 'string' && d.length > 0);
    const ultimoMarco = marcos.length > 0 ? marcos.reduce((a, b) => (a > b ? a : b)) : null;
    if (ultimoMarco && dados.data_admissao <= ultimoMarco) {
      throw new Error(
        `A nova admissão (${dados.data_admissao}) precisa ser posterior a ${ultimoMarco}, fim da passagem anterior — senão as duas passagens se sobrepõem.`
      );
    }

    // Cadastro legado (nenhuma linha em `vinculos`): registra a passagem antiga
    // como vínculo encerrado ANTES da readmissão, senão ela desaparece da linha
    // do tempo — ver `vinculoService.criarVinculoHistorico`, que por isto NÃO é
    // best-effort. Grava ANTES do update, que zera `data_desligamento`: se o
    // insert falhar, o erro sobe e a recontratação para com o cadastro intacto,
    // em vez de apagar a data de fim dos dois lugares. Sem `data_desligamento` não há data
    // de fim que não seja inventada: a passagem fica só em
    // `colaboradores.data_admissao` (histórico incompleto, mas sem vínculo
    // aberto falso).
    if (vinculos.length === 0 && anterior?.data_admissao && anterior.data_desligamento) {
      await vinculoService.criarVinculoHistorico(id, anterior.data_admissao, anterior.data_desligamento);
    }

    // Update com `status = 'desligado'` no WHERE: se outra recontratação venceu
    // a corrida, nenhuma linha casa e nada é gravado (em vez de sobrescrever a
    // admissão alheia). Substitui a trava por `version` do `BaseService`, que
    // relê a versão no próprio update e por isso não barra escrita concorrente.
    const payload = { ...dados, status: 'ativo', data_desligamento: null } as Record<string, unknown>;
    validateInput(colaboradorSchema, payload, 'colaboradorService.recontratar');
    const { data: atualizado, error } = await this.getQuery()
      .update(validateTablePayload('colaboradores', payload, 'colaboradorService.recontratar'))
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .eq('status', 'desligado')
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!atualizado) {
      throw new Error(
        'Recontratação não aplicada: o cadastro deixou de estar desligado (outra recontratação aconteceu em paralelo). Recarregue a página.'
      );
    }

    await vinculoService.criarVinculoInicial(id, dados.data_admissao, 'Readmissão');

    return atualizado as Colaborador;
  }

  // Alias for backward compatibility
  /**
   * Lista enxuta de colaboradores da empresa, **sem corte silencioso**.
   *
   * `BaseService.listar` limita `pageSize` a 100 (`baseService.ts:79`), então a
   * versão anterior (`pageSize: 1000`) devolvia no máximo 100 linhas e nenhum
   * aviso: o colaborador 101 desaparecia dos seletores que usam este método.
   * Pagina até o fim usando o `total` da primeira página.
   *
   * `busca` repassa o filtro ao banco para as telas que só precisam achar uma
   * pessoa deixarem de baixar a empresa inteira.
   */
  async list(empresaId: string, _semMock = false, busca?: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');

    const primeira = await this.listar({ filters: { empresaId }, pageSize: 100, search: busca });
    const acumulado = primeira.data;
    const totalPaginas = Math.ceil(primeira.total / 100);

    for (let page = 2; page <= totalPaginas; page++) {
      const { data } = await this.listar({ filters: { empresaId }, pageSize: 100, page, search: busca });
      if (data.length === 0) break;
      acumulado.push(...data);
    }

    return acumulado;
  }

  /**
   * Subordinados diretos de um gestor (Dossiê → Trabalho & Hierarquia).
   *
   * Consulta própria porque `list()` seleciona um conjunto fixo e enxuto de
   * colunas (ver `columns` em `listar`) que NÃO inclui `supervisor_id` nem
   * `cargo`: filtrar a lista inteira no cliente por `supervisor_id` devolvia
   * sempre zero. Aqui o filtro é no banco, trazendo só as linhas do gestor.
   */
  /**
   * Histórico que impede a exclusão do cadastro (etapa 171).
   *
   * Colaborador que trabalhou **não** se apaga: a saída dele é o desligamento e
   * o histórico é obrigação legal de guarda. O que a tela libera é a exclusão do
   * cadastro que nunca teve registro nenhum — duplicado ou cadastro de teste.
   *
   * Uma consulta por tabela para a página inteira (`.in('colaborador_id', ids)`),
   * não uma por linha. Devolve os motivos por colaborador; lista vazia = pode apagar.
   */
  async contarHistorico(colaboradorIds: string[]): Promise<Record<string, string[]>> {
    const motivos: Record<string, string[]> = {};
    if (!colaboradorIds.length) return motivos;

    const fontes = [
      { tabela: 'folha_itens', motivo: 'folha de pagamento' },
      { tabela: 'holerites', motivo: 'holerite' },
      { tabela: 'batidas_ponto', motivo: 'marcação de ponto' },
      { tabela: 'documentos_colaborador', motivo: 'documento' },
      { tabela: 'beneficios_colaborador', motivo: 'adesão de benefício' },
      { tabela: 'desligamentos', motivo: 'desligamento' },
    ] as const;

    const resultados = await Promise.all(
      fontes.map((f) =>
        // A RLS por empresa continua valendo; o filtro explícito é o isolamento
        // de tenant do resto do service.
        supabase.from(f.tabela).select('colaborador_id').in('colaborador_id', colaboradorIds)
      )
    );

    resultados.forEach((res, i) => {
      // Falha fechada: sem resposta não se libera exclusão de dado em produção.
      if (res.error) throw res.error;
      for (const linha of res.data ?? []) {
        const id = (linha as { colaborador_id?: string | null }).colaborador_id;
        if (!id) continue;
        (motivos[id] ??= []).push(fontes[i].motivo);
      }
    });

    return motivos;
  }

  async listarSubordinados(supervisorId: string, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    const { data, error } = await this.getQuery()
      .select('id, nome_completo, cargo, foto_url')
      .eq('empresa_id', empresaId)
      .eq('supervisor_id', supervisorId)
      .order('nome_completo');
    if (error) throw error;
    return (data ?? []) as { id: string; nome_completo: string; cargo: string | null; foto_url: string | null }[];
  }

  async getById(id: string, empresaId: string) {
    return this.buscarPorId(id, empresaId);
  }
  async create(d: Record<string, unknown>) {
    return this.criar(d);
  }
  async update(id: string, d: Record<string, unknown>, empresaId: string) {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    return this.atualizar(id, d, empresaId);
  }
}

export const colaboradorService = new ColaboradorService();
