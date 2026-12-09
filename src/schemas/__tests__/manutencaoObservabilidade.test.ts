import { describe, it, expect } from 'vitest';
import {
  ERRO_EXECUTAR_EXIGE_ADMIN,
  FILTRO_TODOS,
  ROTINAS_MANUTENCAO,
  atoresDaTrilha,
  descreverResultado,
  efeitoRlsAutoEnable,
  estadoNinebox,
  filtrarTrilha,
  mascararLinhaAcessoBancario,
  ordemSeveridade,
  ordenarAdvisors,
  recomendacaoAdvisor,
  rotinaPorId,
  rotuloSeveridade,
  tiposDeEvento,
  type LinhaAcessoBancario,
  type LinhaAdvisor,
  type LinhaTrilhaUnificada,
} from '../manutencaoObservabilidade';

describe('catálogo de rotinas de manutenção', () => {
  it('cobre exatamente as duas rotinas sem porta de entrada', () => {
    expect(ROTINAS_MANUTENCAO.map((r) => r.id)).toEqual([
      'purgar_ferias_reconciliacao_logs_antigos',
      'cleanup_ciencia_rate_limits',
    ]);
  });

  it('marca como expurgo só a rotina que apaga linha', () => {
    expect(rotinaPorId('purgar_ferias_reconciliacao_logs_antigos')?.expurgo).toBe(true);
    expect(rotinaPorId('cleanup_ciencia_rate_limits')?.expurgo).toBe(false);
  });

  it('toda rotina traz o texto de confirmação dizendo o que vai acontecer', () => {
    for (const rotina of ROTINAS_MANUTENCAO) {
      expect(rotina.textoConfirmacao.length).toBeGreaterThan(80);
      expect(rotina.oQueFaz.length).toBeGreaterThan(20);
      expect(rotina.jobCron).not.toBe('');
    }
  });

  it('não reconhece rotina fora do catálogo', () => {
    expect(rotinaPorId('drop_everything')).toBeUndefined();
  });

  it('a mensagem de admin é a mesma usada pelo hook', () => {
    expect(ERRO_EXECUTAR_EXIGE_ADMIN).toMatch(/administrador/i);
  });
});

describe('descreverResultado — quantas linhas foram afetadas', () => {
  const purga = rotinaPorId('purgar_ferias_reconciliacao_logs_antigos')!;
  const limpeza = rotinaPorId('cleanup_ciencia_rate_limits')!;

  it('informa o número de linhas do expurgo', () => {
    expect(descreverResultado(purga, 12)).toContain('12 linhas');
  });

  it('usa singular com uma linha', () => {
    expect(descreverResultado(purga, 1)).toContain('1 linha (');
  });

  it('diz que nada se encaixava em vez de "0 linhas"', () => {
    expect(descreverResultado(purga, 0)).toMatch(/Nenhuma linha se encaixava/);
  });

  it('rotina void nunca inventa contagem', () => {
    const texto = descreverResultado(limpeza, null);
    expect(texto).toMatch(/não devolve contagem/);
    expect(texto).not.toMatch(/\b0\b/);
  });
});

describe('advisors de segurança', () => {
  const linhas: LinhaAdvisor[] = [
    { category: 'FUNCTION_NO_COMMENT', object_name: 'dp_run_retention', severity: 'LOW', fix_sql: 'COMMENT ...' },
    { category: 'RLS_DISABLED', object_name: 'dp_nova', severity: 'HIGH', fix_sql: 'ALTER TABLE ...' },
    { category: 'FUNCTION_NO_COMMENT', object_name: 'dp_create_next_partition', severity: 'LOW', fix_sql: null },
  ];

  it('ordena por risco, não por nome', () => {
    expect(ordenarAdvisors(linhas).map((l) => l.object_name)).toEqual([
      'dp_nova',
      'dp_create_next_partition',
      'dp_run_retention',
    ]);
  });

  it('severidade desconhecida vai para o fim e tem rótulo honesto', () => {
    expect(ordemSeveridade('HIGH')).toBeLessThan(ordemSeveridade('LOW'));
    expect(ordemSeveridade(null)).toBeGreaterThan(ordemSeveridade('LOW'));
    expect(rotuloSeveridade(null)).toBe('Indefinida');
  });

  it('cada categoria tem uma recomendação em português e nenhuma promete aplicar DDL', () => {
    expect(recomendacaoAdvisor('RLS_DISABLED')).toMatch(/migration/);
    expect(recomendacaoAdvisor('FUNCTION_NO_COMMENT')).toMatch(/COMMENT ON FUNCTION/);
    expect(recomendacaoAdvisor('CATEGORIA_NOVA')).toMatch(/migration/);
  });
});

describe('efeito observável do gatilho rls_auto_enable', () => {
  it('sem advisor de RLS o efeito é coerente com o gatilho ligado', () => {
    const efeito = efeitoRlsAutoEnable([
      { category: 'FUNCTION_NO_COMMENT', object_name: 'dp_x', severity: 'LOW', fix_sql: null },
    ]);
    expect(efeito).toMatchObject({ tabelasSemRls: 0, coerente: true });
    expect(efeito.texto).toMatch(/Nenhuma tabela dp_\* sem RLS/);
  });

  it('tabela dp_* sem RLS acusa o gatilho', () => {
    const efeito = efeitoRlsAutoEnable([
      { category: 'RLS_DISABLED', object_name: 'dp_a', severity: 'HIGH', fix_sql: null },
      { category: 'RLS_DISABLED', object_name: 'dp_b', severity: 'HIGH', fix_sql: null },
    ]);
    expect(efeito).toMatchObject({ tabelasSemRls: 2, coerente: false });
    expect(efeito.texto).toMatch(/não ligou RLS/);
  });
});

describe('máscara da trilha de acesso bancário', () => {
  const linha: LinhaAcessoBancario = {
    id: 'ab-1',
    action: 'VIEW_DECRYPTED',
    table_name: 'contas_bancarias',
    record_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    campos: ['agencia', 'conta'],
    ip_address: '203.0.113.42',
    user_id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    created_at: '2026-12-01T10:00:00Z',
  };

  it('mascara identificador de registro e IP, guardando só os últimos 4', () => {
    const mascarada = mascararLinhaAcessoBancario(linha);
    expect(mascarada.record_id_mascarado).toMatch(/0ae7$/);
    expect(mascarada.record_id_mascarado).not.toContain('7c9e6679');
    expect(mascarada.ip_mascarado).toMatch(/3\.42$/);
    expect(mascarada.ip_mascarado).not.toContain('203.0');
  });

  it('a máscara é incondicional: não existe parâmetro de papel para desligá-la', () => {
    // A assinatura recebe só a linha — não há como um papel pedir o valor cru.
    expect(mascararLinhaAcessoBancario.length).toBe(1);
  });

  it('autor fica identificável sem expor o id inteiro', () => {
    expect(mascararLinhaAcessoBancario(linha).autor_mascarado).toBe('aaaaaaaa…');
  });

  it('linha gravada por rotina do servidor não finge ter autor', () => {
    const semAutor = mascararLinhaAcessoBancario({ ...linha, user_id: null, record_id: null, ip_address: null });
    expect(semAutor.autor_mascarado).toBe('rotina do servidor');
    expect(semAutor.record_id_mascarado).toBe('—');
    expect(semAutor.ip_mascarado).toBe('—');
  });
});

describe('homologação do Nine Box', () => {
  const agora = new Date('2026-12-09T12:00:00Z');

  it('habilitada e no prazo é vigente', () => {
    const estado = estadoNinebox(
      { user_id: 'u1', habilitado: true, criado_em: '2026-12-01T00:00:00Z', expira_em: '2026-12-31T00:00:00Z' },
      agora
    );
    expect(estado).toMatchObject({ vigente: true, vencida: false });
  });

  it('habilitada com prazo no passado é vencida, não vigente', () => {
    const estado = estadoNinebox(
      { user_id: 'u2', habilitado: true, criado_em: '2026-01-01T00:00:00Z', expira_em: '2026-02-01T00:00:00Z' },
      agora
    );
    expect(estado).toMatchObject({ vigente: false, vencida: true });
  });

  it('desabilitada não é vigente nem vencida', () => {
    const estado = estadoNinebox(
      { user_id: 'u3', habilitado: false, criado_em: '2026-01-01T00:00:00Z', expira_em: '2026-02-01T00:00:00Z' },
      agora
    );
    expect(estado).toMatchObject({ vigente: false, vencida: false });
  });
});

describe('filtros da trilha unificada', () => {
  const linhas: LinhaTrilhaUnificada[] = [
    { source_table: 'auditoria', entidade: 'folha', entidade_id: '1', acao: 'UPDATE', user_id: 'u1', created_at: 'a' },
    { source_table: 'audit_log', entidade: 'ferias', entidade_id: '2', acao: 'DELETE', user_id: 'u2', created_at: 'b' },
    { source_table: 'audit_log', entidade: 'ferias', entidade_id: '3', acao: 'UPDATE', user_id: null, created_at: 'c' },
  ];

  it('lista atores e tipos de evento sem nulo e sem repetição', () => {
    expect(atoresDaTrilha(linhas)).toEqual(['u1', 'u2']);
    expect(tiposDeEvento(linhas)).toEqual(['DELETE', 'UPDATE']);
  });

  it('sem filtro devolve tudo', () => {
    expect(filtrarTrilha(linhas, { ator: FILTRO_TODOS, tipoEvento: FILTRO_TODOS })).toHaveLength(3);
  });

  it('filtra por ator e por tipo de evento ao mesmo tempo', () => {
    expect(filtrarTrilha(linhas, { ator: 'u1', tipoEvento: 'UPDATE' })).toHaveLength(1);
    expect(filtrarTrilha(linhas, { ator: 'u1', tipoEvento: 'DELETE' })).toHaveLength(0);
    expect(filtrarTrilha(linhas, { ator: FILTRO_TODOS, tipoEvento: 'UPDATE' })).toHaveLength(2);
  });
});
