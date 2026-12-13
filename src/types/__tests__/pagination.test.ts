import { describe, it, expect } from 'vitest';
import { extractNextCursor } from '@/types/pagination';
import { parseCursor } from '@/lib/cursor';

describe('extractNextCursor', () => {
  it('gera cursor que o parseCursor do servi?o entende de volta', () => {
    const cursor = extractNextCursor([{ id: 'f-1' }, { id: 'f-2' }], 'id');
    expect(cursor).not.toBeNull();
    expect(parseCursor(cursor!)).toEqual({ column: 'id', value: 'f-2', direction: 'after' });
  });

  it('devolve null para p?gina vazia ou coluna ausente', () => {
    expect(extractNextCursor([], 'id')).toBeNull();
    expect(extractNextCursor(null, 'id')).toBeNull();
    expect(extractNextCursor([{ nome: 'x' }], 'id' as never)).toBeNull();
  });
});
