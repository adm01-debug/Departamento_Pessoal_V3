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
      'Este registro depende de outro que não existe mais. Recarregue a página.'
    );
  });

  it('returns user-friendly message for statement timeout', () => {
    expect(safeErrorMessage(new Error('canceling statement due to statement timeout'), 'fallback')).toBe(
      'A operação demorou demais. Tente de novo com um período menor.'
    );
  });

  it('returns user-friendly message for concurrency conflicts', () => {
    const esperado = 'Outra pessoa alterou este registro ao mesmo tempo. Recarregue a página e tente de novo.';
    expect(safeErrorMessage(new Error('could not serialize access due to concurrent update'), 'fallback')).toBe(
      esperado
    );
    expect(safeErrorMessage(new Error('deadlock detected'), 'fallback')).toBe(esperado);
  });

  it('keeps the fallback for generic connection timeouts mentioning supabase', () => {
    expect(safeErrorMessage(new Error('supabase connection timeout'), 'fallback')).toBe('fallback');
  });
});
