import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { resolveConfig, type HmrContext } from 'vite';
import { test, vi } from 'vitest';

test('Vite lädt die Seite nach Änderungen im Datenverzeichnis neu', async () => {
  const { plugins } = await resolveConfig({}, 'serve');
  const update = plugins.find(({ name }) => name === 'validated-study-data')?.handleHotUpdate;
  assert.ok(typeof update === 'function');

  const module = { id: '\0virtual:study-data' };
  const getModuleById = vi.fn().mockReturnValue(module);
  const invalidateModule = vi.fn();
  const send = vi.fn();
  const server = { moduleGraph: { getModuleById, invalidateModule }, ws: { send } };

  const context = (path: string) =>
    ({ file: resolve(path).replaceAll('\\', '/'), server }) as unknown as HmrContext;

  assert.equal(update(context('data-backup/meta.json')), undefined);
  assert.deepEqual(send.mock.calls, []);
  assert.deepEqual(update(context('data/meta.json')), []);
  assert.deepEqual(getModuleById.mock.calls, [[module.id]]);
  assert.deepEqual(invalidateModule.mock.calls, [[module]]);
  assert.deepEqual(send.mock.calls, [[{ type: 'full-reload' }]]);
});
