import { describe, expect, it } from 'vitest';
import { decidirBypass, decidirInvalido } from '../e2eBypassMfa';

// A regra vive em funções puras porque `import.meta.env.DEV` é fixado pelo
// Vite no build e vale `true` no vitest — o ramo de produção não seria
// alcançável mutando o ambiente.
describe('bypass de MFA (QA-058)', () => {
  it('ativa somente em desenvolvimento com a variável "true"', () => {
    expect(decidirBypass(true, 'true')).toBe(true);
    expect(decidirBypass(false, 'true')).toBe(false);
    expect(decidirBypass(true, 'false')).toBe(false);
    expect(decidirBypass(true, undefined)).toBe(false);
    expect(decidirBypass(false, undefined)).toBe(false);
  });

  it('sinaliza configuração inválida só quando o build não é de desenvolvimento', () => {
    expect(decidirInvalido(false, 'true')).toBe(true);
    expect(decidirInvalido(true, 'true')).toBe(false);
    expect(decidirInvalido(false, undefined)).toBe(false);
    expect(decidirInvalido(false, '')).toBe(false);
  });
});
