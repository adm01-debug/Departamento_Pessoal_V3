import { supabase } from '@/integrations/supabase/client';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CalculoResultado } from '@/utils/folhaCalc';
import type { Tables } from '@/integrations/supabase/database.types';
import { validateTablePayload } from '@/schemas/validate';
import { avisoProvisorio } from '@/calculators/tabelas';
import { tabelasProvisoriasDe } from '@/utils/folha/folhaProvisoria';

export interface FolhaItemDetalhes {
  horasExtras?: number;
  dsr?: number;
  decimoTerceiro?: number;
  faixaInss?: string;
  faixaIrrf?: string;
  detalheEventos?: Array<{ codigo: string; descricao: string; tipo: 'provento' | 'desconto'; valor: number }>;
}

type FolhaItemComRelacoes = Tables<'folha_itens'> & {
  colaborador: Tables<'colaboradores'> | null;
  folha: Tables<'folhas_pagamento'> | null;
};

// sha256Hex removido: nenhum selo é mais calculado no navegador. Os hashes de
// integridade (holerite, ponto, folha) são emitidos e verificados pelo banco.

interface CorpoDeErroFuncao {
  error?: { code?: string; message?: string };
}

/**
 * Lê o corpo JSON de uma falha de `functions.invoke`. O Supabase só preenche
 * `data` em respostas 2xx, então para 4xx/5xx o corpo precisa vir do
 * `context` (a `Response` crua). Nunca lança: corpo ilegível devolve `null` e
 * o chamador cai na mensagem genérica.
 */
async function lerCorpoDoErro(error: unknown): Promise<CorpoDeErroFuncao | null> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (!ctx || typeof (ctx as Response).json !== 'function') return null;
  try {
    const corpo = await (ctx as Response).clone().json();
    return corpo && typeof corpo === 'object' ? (corpo as CorpoDeErroFuncao) : null;
  } catch {
    return null;
  }
}

export interface HoleriteData extends CalculoResultado {
  colaboradorNome: string;
  cpf: string;
  cargo: string;
  dataAdmissao: string;
  competencia: string;
  empresaNome: string;
  cnpj: string;
  assinado: boolean;
  hashAssinatura?: string;
  dataAssinatura?: string;
}

export const folhaPagamentoService = {
  /**
   * Gera os dados para um holerite (contracheque)
   */
  gerarDadosHolerite: async (folhaId: string, colaboradorId: string): Promise<HoleriteData> => {
    try {
      const { data: item, error: itemError } = await supabase
        .from('folha_itens')
        .select('*, colaborador:colaboradores(*), folha:folhas_pagamento(*)')
        .eq('folha_id', folhaId)
        .eq('colaborador_id', colaboradorId)
        .single();

      if (itemError || !item) {
        throw new Error('Dados da folha não encontrados');
      }

      const { folha: folhaHeader, colaborador: colab } = item as FolhaItemComRelacoes;
      if (!folhaHeader || !colab) {
        throw new Error('Dados da folha não encontrados');
      }

      const { data: emp } = folhaHeader.empresa_id
        ? await supabase.from('empresas').select('*').eq('id', folhaHeader.empresa_id).single()
        : { data: null };

      const detalhes = item.detalhes as FolhaItemDetalhes | null;

      const { data: holerite } = await supabase
        .from('holerites')
        .select('*')
        .eq('folha_id', folhaId)
        .eq('colaborador_id', colaboradorId)
        .maybeSingle();

      return {
        proventos: item.total_proventos || 0,
        descontos: item.total_descontos || 0,
        liquido: item.total_liquido || 0,
        inss: item.inss_mes || 0,
        irrf: item.irrf_mes || 0,
        fgts: item.fgts_mes || 0,
        horasExtras: detalhes?.horasExtras || 0,
        dsr: detalhes?.dsr || 0,
        decimoTerceiro: detalhes?.decimoTerceiro || 0,
        faixaInss: detalhes?.faixaInss || '',
        faixaIrrf: detalhes?.faixaIrrf || '',
        detalheEventos: detalhes?.detalheEventos || [],
        colaboradorNome: colab.nome_completo,
        // Só cadastro completo entra na folha; o vazio cobre o tipo, que aceita incompleto.
        cpf: colab.cpf ?? '',
        cargo: colab.cargo || 'Não informado',
        dataAdmissao: colab.data_admissao ?? '',
        competencia: folhaHeader.competencia,
        empresaNome: emp?.razao_social || 'N/A',
        cnpj: emp?.cnpj || 'N/A',
        assinado: holerite?.assinado || false,
        hashAssinatura: holerite?.hash_assinatura ?? undefined,
        dataAssinatura: holerite?.data_assinatura ?? undefined,
      };
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Falha ao gerar holerite', { cause: e });
    }
  },

  /**
   * Assina digitalmente um holerite.
   *
   * O selo (hash_assinatura) NÃO é calculado aqui. Ele é responsabilidade
   * exclusiva do gatilho enforce_holerite_signed_hash, que deriva o hash do
   * conteúdo efetivamente gravado e recusa qualquer valor vindo do cliente.
   * A versão anterior enviava um hash do navegador baseado em timestamp — ele
   * não provava nada (não dependia do conteúdo do holerite) e passaria a ser
   * rejeitado pelo banco. Aqui apenas lemos de volta o selo emitido.
   */
  assinarHolerite: async (folhaId: string, colaboradorId: string): Promise<string> => {
    try {
      // O holerite carrega o CPF real do colaborador: le pelo RPC de RH.
      const { data: empresaColab } = await supabase
        .from('v_colaboradores_pii_projetada')
        .select('empresa_id')
        .eq('id', colaboradorId)
        .single();
      const { data: rh } = await supabase.rpc('rpc_colaboradores_rh', {
        _empresa_id: empresaColab?.empresa_id || '',
      });
      const colab = rh?.find((c) => c.id === colaboradorId) ?? null;

      // BUG corrigido (E51-026, parcial): faltavam `colaborador_departamento`
      // e `salario_base` (NOT NULL em `holerites`) e o `onConflict` da
      // constraint `UNIQUE(folha_id, colaborador_id)` — sem ele, o upsert só
      // colide pela PK `id` (nunca enviada aqui), então toda chamada tentava
      // um INSERT novo e violava o NOT NULL antes mesmo de checar duplicidade.
      // Nada no código-fonte (calcular-folha, fechar-folha) cria a linha de
      // `holerites` antes disso — este era, na prática, o único caminho de
      // escrita nessa tabela. O upsert aqui só preenche os campos mínimos
      // (dados cadastrais do colaborador); os totais financeiros
      // (proventos/descontos/líquido) continuam sem ser populados por
      // nenhum fluxo, o que faz a checagem de integridade em
      // `fechar-folha`/`folhaIntegrity.ts` (que soma `holerites` e compara
      // com `folha_itens`) ficar sempre zerada — gap arquitetural real, fora
      // do escopo de uma limpeza de tipos.
      const { data, error } = await supabase
        .from('holerites')
        .upsert(
          validateTablePayload(
            'holerites',
            {
              folha_id: folhaId,
              colaborador_id: colaboradorId,
              colaborador_nome: colab?.nome_completo || 'N/A',
              colaborador_cpf: colab?.cpf || 'N/A',
              colaborador_cargo: colab?.cargo || 'N/A',
              colaborador_departamento: colab?.departamento || 'N/A',
              salario_base: colab?.salario_base ?? 0,
              data_assinatura: new Date().toISOString(),
              assinado: true,
            },
            'folhaPagamentoService:holerites'
          ),
          { onConflict: 'folha_id,colaborador_id' }
        )
        .select('hash_assinatura')
        .single();

      if (error) throw error;

      const hash = (data as { hash_assinatura: string | null } | null)?.hash_assinatura;
      if (!hash) {
        throw new Error('O banco não retornou o selo de assinatura do holerite');
      }
      return hash;
    } catch (e) {
      throw new Error('Falha ao assinar holerite digitalmente', { cause: e });
    }
  },

  /**
   * Finaliza e fecha a folha de competência.
   *
   * Locking otimista: lê `version` + `empresa_id` da folha, delega o fechamento
   * autoritativo à edge function `fechar-folha` (que executa
   * `UPDATE ... WHERE version=X AND status='aberta'`). Se outro processo
   * alterou a folha entre a leitura e o UPDATE, a edge function retorna
   * `VERSION_CONFLICT` e o erro é propagado — a UI deve recarregar e reexibir
   * ao usuário. Nenhum retry silencioso: fechamento duplicado é intolerável.
   */
  fecharFolha: async (
    folhaId: string,
    opts?: { observacoes?: string }
  ): Promise<{ success: boolean; version: number; audit_hash: string; warnings: string[] }> => {
    try {
      const { validadorFolha } = await import('@/utils/folha/validadorFolha');
      const alertas = await validadorFolha.validarFolha(folhaId);
      const alertasCriticos = alertas.filter((a) => a.gravidade === 'alta');
      if (alertasCriticos.length > 0) {
        throw new Error(`Não é possível fechar a folha: existem ${alertasCriticos.length} alertas críticos.`);
      }

      // 1) Snapshot de version + empresa_id (necessário para optimistic lock)
      const { data: folha, error: folhaErr } = await supabase
        .from('folhas_pagamento')
        .select('version, empresa_id, status')
        .eq('id', folhaId)
        .maybeSingle();

      if (folhaErr) throw folhaErr;
      if (!folha) throw new Error('Folha não encontrada');
      if (folha.status !== 'aberta' && folha.status !== 'calculada') {
        throw new Error(`Folha não está aberta nem calculada (status: ${folha.status})`);
      }

      // 2) Delega para edge function autoritativa (locking + integridade + auditoria)
      const { data, error } = await supabase.functions.invoke('fechar-folha', {
        body: {
          empresaId: folha.empresa_id,
          folhaId,
          version: folha.version ?? 1,
          ...(opts?.observacoes ? { observacoes: opts.observacoes } : {}),
        },
      });

      if (error) {
        // O Supabase descarta o corpo do 422 (o `data` vem nulo) e deixa só o
        // texto do HTTP. O `code` estável (`INTEGRITY_MISMATCH_CROSS` etc.)
        // viaja no JSON, então é preciso ler o corpo via `context` para a tela
        // conseguir orientar o usuário (CEN-10/CEN-11, etapa 304).
        const corpo = await lerCorpoDoErro(error);
        const msg =
          corpo?.error?.message ??
          (error as { message?: string })?.message ??
          (data as { error?: { message?: string } })?.error?.message ??
          'Falha ao fechar folha';
        throw Object.assign(new Error(msg), { code: corpo?.error?.code });
      }

      const payload = data as { ok?: boolean; version?: number; audit_hash?: string; warnings?: string[] };
      if (!payload?.ok) throw new Error('Resposta inválida do servidor');

      return {
        success: true,
        version: payload.version ?? (folha.version ?? 1) + 1,
        audit_hash: payload.audit_hash ?? '',
        warnings: payload.warnings ?? [],
      };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro crítico ao fechar folha';
      // O `code` (INTEGRITY_MISMATCH_*, PAYROLL_ITEM_PAID…) é o que permite à
      // tela orientar o RH em vez de mostrar o texto genérico do HTTP.
      const code = (e as { code?: string } | null)?.code;
      throw Object.assign(new Error(msg, { cause: e }), code ? { code } : {});
    }
  },

  /**
   * Reabre uma folha fechada com locking otimista + auditoria bloqueante.
   *
   * Requer `motivo` (10..500 chars). Se a folha já foi transmitida ao eSocial,
   * exige `override_esocial=true` + role admin. Se fechada há mais de 90 dias,
   * também exige role admin (janela de auditoria contábil).
   */
  reabrirFolha: async (
    folhaId: string,
    motivo: string,
    opts?: { override_esocial?: boolean }
  ): Promise<{ success: boolean; version: number; audit_hash: string }> => {
    try {
      const { data: folha, error: folhaErr } = await supabase
        .from('folhas_pagamento')
        .select('version, empresa_id, status')
        .eq('id', folhaId)
        .maybeSingle();

      if (folhaErr) throw folhaErr;
      if (!folha) throw new Error('Folha não encontrada');
      if (folha.status !== 'fechada') {
        throw new Error(`Folha não está fechada (status: ${folha.status})`);
      }

      const { data, error } = await supabase.functions.invoke('reabrir-folha', {
        body: {
          empresaId: folha.empresa_id,
          folhaId,
          version: folha.version ?? 1,
          motivo,
          override_esocial: opts?.override_esocial ?? false,
        },
      });

      if (error) {
        const msg =
          (error as { message?: string })?.message ??
          (data as { error?: { message?: string } })?.error?.message ??
          'Falha ao reabrir folha';
        throw new Error(msg);
      }

      const payload = data as { ok?: boolean; version?: number; audit_hash?: string };
      if (!payload?.ok) throw new Error('Resposta inválida do servidor');

      return {
        success: true,
        version: payload.version ?? (folha.version ?? 1) + 1,
        audit_hash: payload.audit_hash ?? '',
      };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erro crítico ao reabrir folha';
      throw new Error(msg, { cause: e });
    }
  },

  /**
   * Gera o PDF real dos holerites da folha (uma página por colaborador) e
   * devolve uma blob URL para abrir numa aba nova. O arquivo não sobe ao
   * storage — é gerado no cliente a partir dos folha_itens calculados.
   */
  emitirPDF: async (folhaId: string): Promise<string> => {
    const { data: itens, error } = await supabase
      .from('folha_itens')
      .select('*, colaborador:colaboradores(nome_completo, cpf, cargo), folha:folhas_pagamento(*)')
      .eq('folha_id', folhaId)
      .order('colaborador_id');
    if (error) throw error;
    if (!itens?.length) throw new Error('Nenhum holerite calculado nesta folha.');

    const folha = (itens[0] as FolhaItemComRelacoes).folha;
    const { data: emp } = folha?.empresa_id
      ? await supabase.from('empresas').select('razao_social, cnpj').eq('id', folha.empresa_id).single()
      : { data: null };
    const fmt = (v: number | string | null) =>
      Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const doc = new jsPDF();
    (itens as FolhaItemComRelacoes[]).forEach((item, idx) => {
      if (idx > 0) doc.addPage();
      const detalhes = item.detalhes as FolhaItemDetalhes | null;
      const colab = item.colaborador;

      doc.setFontSize(13);
      doc.text(emp?.razao_social ?? 'Empresa', 14, 16);
      doc.setFontSize(9);
      doc.text(`CNPJ: ${emp?.cnpj ?? 'N/A'}`, 14, 21);
      doc.text(`Competência: ${folha?.competencia ?? ''}`, 14, 26);
      doc.text(`Colaborador: ${colab?.nome_completo ?? ''}`, 14, 33);
      doc.text(`CPF: ${colab?.cpf ?? 'N/A'}  |  Cargo: ${colab?.cargo ?? 'Não informado'}`, 14, 38);
      const provisorias = tabelasProvisoriasDe(item.detalhes);
      if (provisorias.length > 0) {
        doc.text(doc.splitTextToSize(avisoProvisorio(provisorias), 180), 14, 44);
      }

      const linhas = (detalhes?.detalheEventos ?? []).map((e) => [
        e.codigo,
        e.descricao,
        e.tipo === 'provento' ? fmt(e.valor) : '',
        e.tipo === 'desconto' ? fmt(e.valor) : '',
      ]);
      autoTable(doc, {
        startY: provisorias.length > 0 ? 52 : 43,
        head: [['Código', 'Evento', 'Provento', 'Desconto']],
        body: linhas.length ? linhas : [['—', 'Demonstrativo', fmt(item.total_proventos), fmt(item.total_descontos)]],
        styles: { fontSize: 8 },
        headStyles: { fontSize: 8 },
      });

      const y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 45;
      doc.setFontSize(10);
      doc.text(`Total Proventos: ${fmt(item.total_proventos)}`, 14, y + 8);
      doc.text(`Total Descontos: ${fmt(item.total_descontos)}`, 14, y + 14);
      doc.text(`Líquido a Receber: ${fmt(item.total_liquido)}`, 14, y + 20);
      doc.text(
        `INSS: ${fmt(item.inss_mes)}  |  IRRF: ${fmt(item.irrf_mes)}  |  FGTS: ${fmt(item.fgts_mes)}`,
        14,
        y + 28
      );
    });

    return URL.createObjectURL(doc.output('blob'));
  },
};
