import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSignedUrl } from '../useSignedUrl';

const createSignedUrl = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    storage: { from: () => ({ createSignedUrl: (...a: unknown[]) => createSignedUrl(...a) }) },
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('useSignedUrl', () => {
  beforeEach(() => createSignedUrl.mockReset());

  it('assina o objeto do cofre pedido', async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://x/avatar.png?token=1' }, error: null });
    const { result } = renderHook(() => useSignedUrl('avatars', 'u1/avatar.png'), { wrapper });
    await waitFor(() => expect(result.current.data).toBe('https://x/avatar.png?token=1'));
    expect(createSignedUrl).toHaveBeenCalledWith('u1/avatar.png', 3600);
  });

  it('não consulta sem bucket ou sem caminho', () => {
    renderHook(() => useSignedUrl(null, 'u1/avatar.png'), { wrapper });
    renderHook(() => useSignedUrl('avatars', undefined), { wrapper });
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
});
