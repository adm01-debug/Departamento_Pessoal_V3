import { describe, it, expect } from 'vitest';
import { formParaAtualizacao, inicializarForm, motivoBloqueioEdicao, podeEditarMedida } from '../medidaEdicao';

const rascunho = { status_workflow: 'rascunho', colaborador_ciente: false, assinado_em: null };

describe('podeEditarMedida (QA 172)', () => {
  it('rascunho sem ciência nem assinatura é corrigível', () => {
    expect(podeEditarMedida(rascunho)).toBe(true);
  });

  it('status nulo é tratado como rascunho', () => {
    expect(podeEditarMedida({ ...rascunho, status_workflow: null })).toBe(true);
  });

  it.each(['aguardando_gestor', 'aguardando_rh', 'aguardando_juridico', 'aplicada', 'rejeitada', 'arquivada'])(
    'bloqueia edição em %s',
    (status) => {
      expect(podeEditarMedida({ ...rascunho, status_workflow: status })).toBe(false);
    }
  );

  it('bloqueia mesmo em rascunho quando o colaborador já deu ciência', () => {
    expect(podeEditarMedida({ ...rascunho, colaborador_ciente: true })).toBe(false);
    expect(motivoBloqueioEdicao({ ...rascunho, colaborador_ciente: true })).toContain('ciência');
  });

  it('bloqueia mesmo em rascunho quando o documento já foi assinado', () => {
    expect(podeEditarMedida({ ...rascunho, assinado_em: '2026-01-02T10:00:00Z' })).toBe(false);
    expect(motivoBloqueioEdicao({ ...rascunho, assinado_em: '2026-01-02T10:00:00Z' })).toContain('assinado');
  });
});

describe('inicializarForm / formParaAtualizacao (QA 172)', () => {
  const medida = {
    colaborador_id: 'c1',
    tipo: 'suspensao',
    data_ocorrencia: '2026-02-01',
    data_conhecimento_fato: null,
    gravidade: 'grave',
    descricao: 'Falta injustificada',
    dias_suspensao: 2,
    artigo_clt: 'art_482_e',
    status_workflow: 'rascunho',
    colaborador_ciente: false,
    assinado_em: null,
    testemunha_1_nome: 'Ana',
    testemunha_1_cpf: null,
    testemunha_2_nome: null,
    testemunha_2_cpf: null,
    documento_url: null,
    recusa_assinatura: false,
    motivo_recusa: null,
  };

  it('preenche o formulário preservando os campos já digitados', () => {
    const f = inicializarForm(medida);
    expect(f.descricao).toBe('Falta injustificada');
    expect(f.dias_suspensao).toBe('2');
    expect(f.testemunha_1_cpf).toBe('');
    expect(f.data_conhecimento_fato).toBe('');
  });

  it('devolve o payload de update com nulos no lugar de vazios', () => {
    const p = formParaAtualizacao(inicializarForm(medida));
    expect(p.dias_suspensao).toBe(2);
    expect(p.documento_url).toBeNull();
    expect(p.motivo_recusa).toBeNull();
    expect(p.recusa_assinatura).toBe(false);
  });

  it('sem dias de suspensão não envia zero', () => {
    const p = formParaAtualizacao({ ...inicializarForm(medida), dias_suspensao: '' });
    expect(p.dias_suspensao).toBeNull();
  });
});
