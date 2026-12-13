import assert from 'node:assert/strict';
import { test } from 'vitest';
import { exportBackup, importBackup } from '../../src/state/backup';

const known = new Set(['p1301', 'i1605']);

test('Terminsicherungen werden vor der Übernahme vollständig validiert', () => {
  const appointment = {
    id: 'exam',
    moduleId: 'p1301',
    kind: 'Mündliche Prüfung',
    title: '',
    date: '2027-01-03',
    time: '13:00',
    done: false,
  };
  const schedule = {
    semester: { start: '2026-10-01', end: '2027-03-31' },
    appointments: [appointment],
  };
  assert.deepEqual(importBackup(exportBackup(known, schedule), known), {
    done: known,
    unknown: 0,
    schedule,
  });
  assert.throws(() =>
    importBackup(
      exportBackup(known, { ...schedule, appointments: [{ ...appointment, date: '2027-02-29' }] }),
      known,
    ),
  );
});

test('JSON-Sicherung kann mit denselben Haken wieder geladen werden', () => {
  assert.deepEqual(importBackup(exportBackup(known), known), { done: known, unknown: 0 });
});

test('Import filtert unbekannte IDs und erkennt ungültige Sicherungen', () => {
  assert.deepEqual(importBackup('{"version":1,"done":["p1301","xyz"]}', known), {
    done: new Set(['p1301']),
    unknown: 1,
  });
  for (const invalid of [
    '{"version":2,"done":[]}',
    '{"version":1,"done":[42]}',
    '{"version":1,"done":["xyz"]}',
    'invalid',
  ]) {
    assert.throws(() => importBackup(invalid, known));
  }
});
