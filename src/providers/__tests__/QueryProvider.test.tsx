import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { QueryProvider } from '../QueryProvider';
import { queryClient } from '@/lib/queryClient';

describe('QueryProvider', () => {
  it('expõe às telas o mesmo QueryClient que o logout limpa', () => {
    let usado: QueryClient | undefined;
    function Sonda() {
      usado = useQueryClient();
      return null;
    }

    render(
      <QueryProvider>
        <Sonda />
      </QueryProvider>
    );

    expect(usado).toBe(queryClient);
  });
});
