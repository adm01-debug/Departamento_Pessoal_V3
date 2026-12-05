import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// O plugin `scripts/postcss-escala-rem.mjs` fica fora da cadeia do PostCSS
// (ver o cabeçalho de `verificar-escala-global.mjs`): esta suite cobre o
// verificador da régua que a `main` realmente usa.
test('escala global: sem teto de largura e sem zoom', () => {
  const saida = execFileSync(process.execPath, ['scripts/verificar-escala-global.mjs'], { encoding: 'utf8' });
  assert.match(saida, /RESULTADO: OK/);
});
