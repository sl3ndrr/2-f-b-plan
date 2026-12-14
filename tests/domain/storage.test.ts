import assert from 'node:assert/strict';
import { test } from 'vitest';
import { loadData } from '../../scripts/data-loader';
import { createStore } from '../../src/state/store';

const data = loadData();
const doneKey = 'zfb2_done_v2';
const modeKey = 'zfb2_mode';
const scheduleKey = 'zfb2_schedule_v1';

function setup() {
  const values = new Map<string, string>();
  const blocked = new Set<string>();
  const storage = () =>
    ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem(key: string, value: string) {
        if (blocked.has(key)) throw new Error('Speicher nicht verfügbar');
        values.set(key, value);
      },
    }) as Storage;

  return { store: createStore(data, storage), storage, values, blocked };
}

test('Moduswechsel erhält ungespeicherte Haken bis zum nächsten erfolgreichen Schreiben', () => {
  const { store, storage, values, blocked } = setup();
  blocked.add(doneKey);
  store.toggle('p2701');
  assert.equal(store.get().doneSaved, false);
  assert.ok(store.get().done.has('p2701'));

  blocked.delete(doneKey);
  store.setMode('all');
  assert.equal(values.get(modeKey), 'all');
  assert.equal(store.get().doneSaved, false);
  assert.equal(createStore(data, storage).get().done.size, 0);

  store.toggle('i1605');
  assert.equal(store.get().doneSaved, true);
  assert.deepEqual(createStore(data, storage).get().done, new Set(['p2701', 'i1605']));
});

test('Fehler beim Schreiben des Modus beeinflusst den gespeicherten Stand nicht', () => {
  const { store, storage, blocked } = setup();
  blocked.add(modeKey);
  store.setMode('all');
  store.toggle('p2701');
  assert.equal(store.get().doneSaved, true);
  const reloaded = createStore(data, storage).get();
  assert.ok(reloaded.done.has('p2701'));
  assert.equal(reloaded.mode, 'plan');
});

test('Import speichert Haken und Termine unabhängig voneinander', () => {
  const { store, storage, blocked } = setup();
  blocked.add(scheduleKey);
  const schedule = {
    semester: { start: '2026-10-01', end: '2027-03-31' },
    appointments: [],
  };
  store.restore(new Set(['p2701']), schedule);
  assert.equal(store.get().doneSaved, true);
  assert.equal(store.get().scheduleSaved, false);
  assert.equal(store.get().schedule, schedule);
  assert.ok(createStore(data, storage).get().done.has('p2701'));

  store.restore(new Set(['i1605']));
  assert.equal(store.get().schedule, schedule);
  assert.equal(store.get().scheduleSaved, false);
  assert.ok(createStore(data, storage).get().done.has('i1605'));

  blocked.delete(scheduleKey);
  blocked.add(doneKey);
  store.restore(new Set(['p2701']), { ...schedule });
  assert.equal(store.get().doneSaved, false);
  assert.equal(store.get().scheduleSaved, true);
  assert.deepEqual(createStore(data, storage).get().schedule, schedule);
  assert.ok(createStore(data, storage).get().done.has('i1605'));
});
