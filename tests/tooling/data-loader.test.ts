import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test, vi } from 'vitest';
import { loadData } from '../../scripts/data-loader';

vi.mock('node:fs', () => ({ readFileSync: vi.fn() }));

test('Ungültiges JSON meldet den Datenpfad und erhält die Fehlerursache', () => {
  vi.mocked(readFileSync).mockReturnValueOnce('{');

  assert.throws(loadData, (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /data\/categories\.json: gültiges JSON erwartet/);
    assert.ok(error.cause instanceof SyntaxError);
    return true;
  });
});
