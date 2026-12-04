import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NO_REFERRER_META, useNoReferrer } from '../useNoReferrer';

const remover = () => {
  document.head.querySelectorAll(`meta[data-dp="${NO_REFERRER_META}"]`).forEach((m) => m.remove());
};

describe('useNoReferrer (QA-056 FA-16)', () => {
  afterEach(remover);

  it('troca o referrer para no-referrer e bloqueia indexação', () => {
    const { unmount } = renderHook(() => useNoReferrer());
    const referrer = document.head.querySelector<HTMLMetaElement>('meta[name="referrer"]');
    const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    expect(referrer?.content).toBe('no-referrer');
    expect(robots?.content).toBe('noindex, nofollow');
    unmount();
  });

  it('remove as metas ao sair da página com token', () => {
    const { unmount } = renderHook(() => useNoReferrer());
    unmount();
    const referrer = document.head.querySelector<HTMLMetaElement>('meta[name="referrer"]');
    expect(referrer?.content).not.toBe('no-referrer');
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
