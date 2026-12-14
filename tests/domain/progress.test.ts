import { test } from 'vitest';
import assert from 'node:assert/strict';
import { legacySnapshot } from '../legacy-snapshot.mjs';
import { progress } from '../../src/domain/progress';
import { electiveNeed, toggleModule } from '../../src/domain/rules';
import { loadSelection } from '../../src/state/storage';
import { loadData } from '../../scripts/data-loader';

const data = loadData();

test('Planwahl ersetzt auch die im Plan unsichtbare Alternative, Lesen verändert nichts', () => {
  for (const [planned, other] of [
    ['i1605', 'i1206'],
    ['p2571', 'p2604'],
  ]) {
    const done = new Set([other, 'p2701']);
    const selection = { mode: 'plan' as const, done };
    assert.ok(progress(data, selection).outside > 0);
    assert.deepEqual(toggleModule(data, selection, planned), new Set(['p2701', planned]));
    assert.deepEqual(done, new Set([other, 'p2701']));
    const old = new Set([...done, planned]);
    assert.ok(progress(data, { mode: 'plan', done: old }).choices.some((c) => c.conflict));
    assert.equal(old.size, 3);
  }
});

test('180 C allein lösen bei fehlender Pflicht, Wahl oder Doppelwahl keinen Abschluss aus', () => {
  for (const mode of ['plan', 'all'] as const)
    assert.ok(progress(data, { mode, done: new Set(data.plan) }).complete);
  for (const missing of ['i1605', 'i1604']) {
    const done = new Set([...data.plan.filter((id) => id !== missing), 'B.Inf.1201']);
    const result = progress(data, { mode: 'all', done });
    assert.equal(result.total.capped, 180);
    assert.equal(result.complete, false);
  }
  const done = new Set([...data.plan, 'i1206']);
  for (const mode of ['plan', 'all'] as const)
    assert.equal(progress(data, { mode, done }).complete, false);
});

for (const full of [false, true]) {
  test(`Neue Berechnung entspricht dem Original (${full ? 'vollständig' : 'leer'})`, () => {
    const result = progress(data, { mode: 'plan', done: new Set(full ? data.plan : []) });
    assert.deepEqual(
      {
        total: result.total.capped,
        categories: Object.fromEntries(
          Object.entries(result.categories).map(([key, value]) => [key, value.earned]),
        ),
      },
      JSON.parse(legacySnapshot(full)),
    );
  });
}

test('Geteilte Module zählen nur ihren jeweiligen Anteil', () => {
  const result = progress(data, { mode: 'plan', done: new Set(['p2701', 'i1601a']) });
  assert.equal(result.categories.phy.earned, 3);
  assert.equal(result.categories.did.earned, 3);
  assert.equal(result.categories.inf.earned, 3);
  assert.equal(result.total.earned, 9);
});

test('Überschuss bleibt sichtbar, erhöht aber nicht den Gesamtwert', () => {
  const result = progress(data, { mode: 'all', done: new Set([...data.plan, 'p2604']) });
  assert.equal(result.categories.phy.earned, 74);
  assert.equal(result.categories.phy.capped, 66);
  assert.equal(result.categories.phy.overflow, 8);
  assert.equal(result.total.capped, 180);
});

test('Datenbankwechsel ist exklusiv und ändert den Wahlbedarf', () => {
  const plan = { mode: 'plan' as const, done: new Set<string>() };
  assert.equal(electiveNeed(data, plan), 16);
  const all = { mode: 'all' as const, done: new Set(['i1605', 'p1301']) };
  assert.equal(electiveNeed(data, all), 16);
  const done = toggleModule(data, all, 'i1206');
  assert.deepEqual(done, new Set(['i1206', 'p1301']));
  assert.equal(electiveNeed(data, { ...all, done }), 14);
});

test('Migration behält bekannte IDs und verwirft fremde IDs', () => {
  const storage = () =>
    ({
      getItem: (key: string) => (key === 'zfb2_done_v2' ? '["p1301","i1605","xyz"]' : 'all'),
    }) as Storage;
  const selection = loadSelection(storage, new Set(data.modules.map(({ id }) => id)));
  assert.deepEqual(selection, { mode: 'plan', done: new Set(['p1301', 'i1605']), unknown: 1 });
});

test('Gruppenzähler im Plan summieren nur die Credit-Anteile der aktiven Kategorie', () => {
  const { groups } = progress(data, { mode: 'plan', done: new Set(['p2701']) });
  const group = groups.did.sp;
  assert.equal(group.credits.earned, 3);
  assert.equal(group.credits.required, 6);
  assert.equal(group.completedModules, 1);
  assert.equal(group.targetModules, 2);
});

test('Gruppenzähler im Alle-Modus nutzen Exklusivwahl und Credit-Bedarf', () => {
  const { groups } = progress(data, { mode: 'all', done: new Set(['i1206', 'B.Inf.1131']) });
  assert.deepEqual(
    [
      groups.inf.db.credits.earned,
      groups.inf.db.credits.required,
      groups.inf.db.completedModules,
      groups.inf.db.targetModules,
    ],
    [5, 5, 1, 1],
  );
  assert.equal(groups.phy.wp.credits.required, 8);
  assert.equal(groups.opt.o.credits.required, 10);
  assert.equal(groups.inf.w.credits.earned, 6);
  assert.equal(groups.inf.w.credits.required, 14);
  assert.equal(groups.inf.w.completedModules, 1);
  assert.equal(groups.inf.w.availability, true);
});
