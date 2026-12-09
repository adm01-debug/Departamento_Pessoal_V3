import { describe, it, expect } from 'vitest';
import { safeErrorMessage } from '../safeError';

describe('safeErrorMessage', () => {
  it('returns fallback for null/undefined error', () => {
    expect(safeErrorMessage(null)).toBe('Ocorreu um erro. Tente novamente.');
    expect(safeErrorMessage(undefined)).toBe('Ocorreu um erro. Tente novamente.');
  });

  it('returns custom fallback when specified', () => {
    expect(safeErrorMessage(null, 'Custom error')).toBe('Custom error');
  });

  it('returns user-friendly message for duplicate key error', () => {
    const err = new Error('duplicate key value violates unique constraint "colaboradores_pkey"');
    expect(safeErrorMessage(err)).toBe('Este registro já existe no sistema.');
  });

  it('returns user-friendly message for permission denied error', () => {
    const err = new Error('permission denied for table colaboradores');
    expect(safeErrorMessage(err)).toBe('Você não tem permissão para esta operação.');
  });

  it('returns user-friendly message for RLS violation', () => {
    const err = new Error('new row violates row-level security policy for table "ferias"');
    expect(safeErrorMessage(err)).toBe('Acesso negado pela política de segurança.');
  });

  it('returns fallback for internal PostgreSQL error patterns', () => {
    const err = new Error('relation "internal_table" does not exist');
    expect(safeErrorMessage(err, 'DB error')).toBe('DB error');
  });

  it('returns fallback for messages mentioning supabase', () => {
    const err = new Error('supabase connection timeout');
    expect(safeErrorMessage(err, 'fallback')).toBe('fallback');
  });

  it('truncates messages longer than 200 chars', () => {
    const longMsg = 'a'.repeat(250);
    const result = safeErrorMessage(new Error(longMsg));
    expect(result.length).toBeLessThanOrEqual(201);
    expect(result.endsWith('…')).toBe(true);
  });

  it('returns the message as-is for short safe messages', () => {
    const err = new Error('Colaborador não encontrado');
    expect(safeErrorMessage(err)).toBe('Colaborador não encontrado');
  });

  // Etapa 258: as familias que apareciam como erro bruto nas telas de RH.
  it('traduz violacao de CHECK no que o usuario deve fazer', () => {
    const err = new Error('new row violates check constraint "premiacoes_campanha_key"');
    expect(safeErrorMessage(err, 'Erro ao lançar campanha.')).toBe(
      'Algum valor informado está fora do permitido. Revise os campos destacados.'
    );
  });

  it('explica dependencia com registro que nao existe mais', () => {
    const err = new Error('insert or update violates foreign key constraint "fk_centro_custo"');
    expect(safeErrorMessage(err, 'fallback')).toBe(
      'Este registro depende de outro que não existe mais. Recarregue a página e tente de novo.'
    );
  });

  it('avisa sobre demora em vez de mostrar statement timeout', () => {
    expect(safeErrorMessage(new Error('canceling statement due to statement timeout'))).toBe(
      'A operação demorou demais. Tente de novo com um período menor.'
    );
  });

  it('avisa sobre edicao concorrente em vez de deadlock detected', () => {
    expect(safeErrorMessage(new Error('deadlock detected'))).toBe(
      'Outra pessoa alterou este registro enquanto você editava. Recarregue a página e repita a alteração.'
    );
  });

  it('nao deixa texto tecnico de coluna vazar pelo caminho novo', () => {
    const err = new Error('column "sla_horas" of relation "workflows" does not exist');
    expect(safeErrorMessage(err, 'Fluxo inválido')).toBe('Fluxo inválido');
  });

  it('handles non-Error objects via String()', () => {
    expect(safeErrorMessage('simple string error', 'fallback')).toBe('simple string error');
  });

  it('returns user-friendly message for CHECK constraint violation', () => {
    const err = new Error(
      'new row for relation "premiacoes_campanhas" violates check constraint "premiacoes_valor_positivo"'
    );
    expect(safeErrorMessage(err, 'fallback')).toBe(
      'Algum valor informado está fora do permitido. Revise os campos destacados.'
    );
  });

  it('returns user-friendly message for not-null violation', () => {
    const err = new Error('null value in column "colaborador_id" violates not-null constraint');
    expect(safeErrorMessage(err, 'fallback')).toBe('Falta preencher um campo obrigatório. Revise o formulário.');
  });

  it('returns user-friendly message for foreign key violation', () => {
    const err = new Error('insert or update on table "ferias" violates foreign key constraint "ferias_colaborador_fk"');
    expect(safeErrorMessage(err, 'fallback')).toBe(
      'Este registro depende de outro que não existe mais. Recarregue a página e tente de novo.'
    );
  });

  it('returns user-friendly message for statement timeout', () => {
    expect(safeErrorMessage(new Error('canceling statement due to statement timeout'), 'fallback')).toBe(
      'A operação demorou demais. Tente de novo com um período menor.'
    );
  });

  it('returns user-friendly message for concurrency conflicts', () => {
    // Texto canônico de edição concorrente (o mesmo que a tela usa hoje).
    const esperado =
      'Outra pessoa alterou este registro enquanto você editava. Recarregue a página e repita a alteração.';
    expect(safeErrorMessage(new Error('could not serialize access due to concurrent update'), 'fallback')).toBe(
      esperado
    );
    expect(safeErrorMessage(new Error('deadlock detected'), 'fallback')).toBe(esperado);
  });

  it('keeps the fallback for generic connection timeouts mentioning supabase', () => {
    expect(safeErrorMessage(new Error('supabase connection timeout'), 'fallback')).toBe('fallback');
  });
});

describe('safeErrorMessage — corpo de erro de edge function (ui-ux-desi-0004)', () => {
  it('lê a mensagem real embutida em context.body de FunctionsHttpError', () => {
    const err = new Error('Edge Function returned a non-2xx status code');
    Object.assign(err, {
      context: {
        status: 422,
        body: JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'Competência inválida' } }),
      },
    });
    expect(safeErrorMessage(err)).toBe('Competência inválida');
  });

  it('lê o corpo quando context.body já vem parseado', () => {
    const err = new Error('Edge Function returned a non-2xx status code');
    Object.assign(err, { context: { status: 400, body: { error: { message: 'Empresa sem colaboradores ativos' } } } });
    expect(safeErrorMessage(err)).toBe('Empresa sem colaboradores ativos');
  });

  it('não vaza corpo interno do banco', () => {
    const err = new Error('Edge Function returned a non-2xx status code');
    Object.assign(err, {
      context: { status: 500, body: JSON.stringify({ error: { message: 'violates foreign key constraint "fk_x"' } }) },
    });
    expect(safeErrorMessage(err, 'Falha ao calcular')).toBe('Falha ao calcular');
  });
});
