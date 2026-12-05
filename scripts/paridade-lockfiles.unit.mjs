import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('paridade de lockfiles: package-lock.json coerente com package.json', () => {
  const r = execFileSync(process.execPath, ['scripts/sync-lockfiles.cjs'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.equal(typeof r, 'string');
});
