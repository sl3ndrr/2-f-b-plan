import assert from 'node:assert/strict';
import { test } from 'vitest';
import { loadData } from '../../scripts/data-loader';
import { studyForecast } from '../../src/domain/forecast';
import { progress } from '../../src/domain/progress';
import type { Appointment } from '../../src/domain/schedule';

const data = loadData();

function exam(moduleId: Appointment['moduleId'], changes: Partial<Appointment> = {}): Appointment {
  return {
    id: String(moduleId),
    moduleId,
    title: '',
    kind: 'Schriftliche Prüfung',
    date: '2024-03-01',
    time: '',
    done: false,
    ...changes,
  };
}

test('Prognose zählt verknüpfte Termine unabhängig von Terminart und Datum je Modul einmal', () => {
  const done = new Set(['p1301']);
  const appointments = [
    exam('p1301'),
    exam('p2701', { done: true, altDate: '2024-04-02' }),
    exam('p2701', { id: 'repeat', kind: 'Mündliche Prüfung' }),
    exam('i1601a', { kind: 'Mündliche Prüfung', date: '', altDate: '2024-04-03' }),
    exam('i1604', { date: '', kind: 'Termin', checkable: false }),
    exam('i1605', { kind: 'Abgabe' }),
    exam('p2571', { kind: 'Präsentation' }),
    exam(null, { title: 'Freier Termin' }),
  ];
  const before = structuredClone(appointments);
  const { status, additional } = studyForecast(data, { mode: 'plan', done }, appointments);
  assert.equal(additional, 5);
  assert.deepEqual(
    status,
    progress(data, {
      mode: 'plan',
      done: new Set(['p1301', 'p2701', 'i1601a', 'i1604', 'i1605', 'p2571']),
    }),
  );
  assert.equal(status.categories.did.earned, 3);
  assert.deepEqual(done, new Set(['p1301']));
  assert.deepEqual(appointments, before);
});

test('Prognose bevorzugt echte Haken vor Planwahl und Planwahl vor Alternativen', () => {
  const appointments = [exam('i1206'), exam('i1605'), exam('p2604'), exam('p2571')];
  const done = new Set(['i1206']);
  for (const mode of ['plan', 'all'] as const) {
    const expected = new Set(['i1206', 'p2571']);
    const forecast = studyForecast(data, { mode, done }, appointments);
    assert.equal(forecast.additional, 1);
    assert.deepEqual(forecast.status, progress(data, { mode, done: expected }));
    assert.deepEqual(studyForecast(data, { mode, done }, appointments.toReversed()), forecast);
  }
});

test('Prognose schließt Planalternativen aus und deckelt Kategorien unabhängig', () => {
  const done = new Set(data.plan.filter((id) => id !== 'p2571'));
  const appointments = [exam('p2604'), exam('B.Inf.1201')];
  const plan = studyForecast(data, { mode: 'plan', done }, appointments);
  assert.equal(plan.additional, 0);
  assert.deepEqual(plan.status, progress(data, { mode: 'plan', done }));
  const all = studyForecast(data, { mode: 'all', done }, appointments);
  assert.equal(all.additional, 2);
  assert.equal(all.status.categories.inf.overflow, 5);
  assert.equal(all.status.total.capped, 180);
  const withoutPhysics = studyForecast(data, { mode: 'all', done }, [exam('B.Inf.1201')]);
  assert.equal(withoutPhysics.status.total.capped, plan.status.total.capped);
});

test('Prognose ohne zusätzliche Module erhält auch tatsächlich gespeicherte Mehrfachwahlen', () => {
  const selection = { mode: 'all' as const, done: new Set(['i1206', 'i1605']) };
  assert.deepEqual(studyForecast(data, selection, [exam('i1605')]), {
    status: progress(data, selection),
    additional: 0,
  });
});
