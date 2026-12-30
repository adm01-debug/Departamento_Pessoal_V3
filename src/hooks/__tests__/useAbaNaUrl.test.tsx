import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAbaNaUrl } from '../useAbaNaUrl';

const ABAS = ['dados', 'documentos', 'historico'] as const;

function montar(rota: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[rota]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => {
      const [aba, setAba] = useAbaNaUrl('dados', ABAS);
      const local = useLocation();
      return { aba, setAba, busca: local.search };
    },
    { wrapper }
  );
}

describe('useAbaNaUrl', () => {
  it('lê a aba válida do endereço', () => {
    const { result } = montar('/colaboradores/1?tab=documentos');
    expect(result.current.aba).toBe('documentos');
  });

  it('aba desconhecida cai no padrão', () => {
    const { result } = montar('/colaboradores/1?tab=inexistente');
    expect(result.current.aba).toBe('dados');
  });

  it('grava a aba no endereço e preserva os outros parâmetros', () => {
    const { result } = montar('/colaboradores/1?empresa=7');
    act(() => result.current.setAba('historico'));
    expect(result.current.aba).toBe('historico');
    expect(result.current.busca).toContain('tab=historico');
    expect(result.current.busca).toContain('empresa=7');
  });

  it('voltar ao padrão retira o parâmetro', () => {
    const { result } = montar('/colaboradores/1?tab=documentos&empresa=7');
    act(() => result.current.setAba('dados'));
    expect(result.current.aba).toBe('dados');
    expect(result.current.busca).not.toContain('tab=');
    expect(result.current.busca).toContain('empresa=7');
  });
});
