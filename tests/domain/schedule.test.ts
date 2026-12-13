import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import {
  compareAppointments,
  countdown,
  dayNumber,
  decodeSchedule,
  defaultSemester,
  localDate,
  nextOccurrence,
  validSemester,
  type Appointment,
} from '../../src/domain/schedule';
import { exportBackup, importBackup } from '../../src/state/backup';
import { loadSchedule, saveSchedule } from '../../src/state/schedule';

const knownIds = new Set(['p1301']);
const semester = { start: '2026-04-01', end: '2026-09-30' };
const appointment: Appointment = {
  id: 'a1',
  moduleId: 'p1301',
  kind: 'Schriftliche Prüfung',
  title: '',
  date: '2026-04-01',
  time: '',
  done: false,
};

test('Semestergrenzen und Datumswechsel verwenden lokale Kalendertage', () => {
  const marchEnd = new Date(2026, 2, 31, 23, 59, 59);
  const aprilStart = new Date(2026, 3, 1);
  assert.equal(localDate(marchEnd), '2026-03-31');
  assert.deepEqual(defaultSemester(marchEnd), { start: '2025-10-01', end: '2026-03-31' });
  assert.deepEqual(defaultSemester(aprilStart), semester);
  assert.deepEqual(defaultSemester(new Date(2026, 9, 1)), {
    start: '2026-10-01',
    end: '2027-03-31',
  });
  assert.deepEqual(countdown(appointment, marchEnd), { label: 'Morgen', past: false, days: 1 });
  assert.deepEqual(countdown(appointment, new Date(2026, 3, 1, 23, 59, 59)), {
    label: 'Heute',
    past: false,
    days: 0,
  });
  assert.deepEqual(countdown(appointment, new Date(2026, 3, 2)), {
    label: 'Gestern',
    past: true,
    days: -1,
  });
});

test('Countdown unterscheidet verstrichene Zeit und Kalendertage bei der Sommerzeit', () => {
  vi.stubEnv('TZ', 'Europe/Berlin');
  try {
    const now = new Date(2026, 2, 29, 1, 30);
    const timed = { ...appointment, date: '2026-03-29', time: '03:45' };
    assert.deepEqual(countdown(timed, now), { label: 'In 1 Std. 15 Min.', past: false, days: 0 });
    assert.deepEqual(countdown(timed, new Date(2026, 2, 29, 4)), {
      label: 'Vor 15 Min.',
      past: true,
      days: 0,
    });
    assert.equal(dayNumber('2026-03-30') - dayNumber('2026-03-29'), 1);
    assert.equal(countdown({ ...timed, date: '2026-03-30' }, now).days, 1);
  } finally {
    vi.unstubAllEnvs();
  }
});

test('Countdown rundet verbleibende Minuten auf und fasst längere Dauern zusammen', () => {
  assert.deepEqual(countdown({ ...appointment, time: '12:00' }, new Date(2026, 3, 1, 11, 59, 49)), {
    label: 'In 1 Min.',
    past: false,
    days: 0,
  });
  assert.deepEqual(
    countdown({ ...appointment, date: '2026-04-06', time: '15:20' }, new Date(2026, 3, 1, 12)),
    { label: 'In 5 Tagen 3 Std.', past: false, days: 5 },
  );
});

test('Sortierung setzt Termine ohne Uhrzeit ans Ende ihres Tages', () => {
  const early = { ...appointment, time: '00:00' };
  const late = { ...appointment, time: '23:59' };
  const next = { ...early, date: '2026-04-02' };
  assert.deepEqual([next, appointment, late, early].sort(compareAppointments), [
    early,
    late,
    appointment,
    next,
  ]);
});

test('Nächster Termin wechselt nach dem früheren Zeitpunkt und behält zuletzt den jüngeren', () => {
  const timed = { ...appointment, time: '10:00', altDate: '2026-04-02', altTime: '15:30' };
  const alternate = { ...timed, date: timed.altDate, time: timed.altTime };
  assert.equal(nextOccurrence(timed, new Date(2026, 3, 1, 10)), timed);
  assert.deepEqual(nextOccurrence(timed, new Date(2026, 3, 1, 10, 0, 1)), alternate);
  assert.deepEqual(nextOccurrence(timed, new Date(2026, 3, 3)), alternate);

  const reversed = {
    ...timed,
    date: timed.altDate,
    time: timed.altTime,
    altDate: timed.date,
    altTime: timed.time,
  };
  assert.deepEqual(nextOccurrence(reversed, new Date(2026, 3, 1)), {
    ...reversed,
    date: timed.date,
    time: timed.time,
  });
  assert.equal(nextOccurrence(reversed, new Date(2026, 3, 1, 10, 0, 1)), reversed);
  assert.equal(nextOccurrence(reversed, new Date(2026, 3, 3)), reversed);
  assert.equal(nextOccurrence(appointment, new Date(2026, 3, 3)), appointment);
});

test('Alternativdatum ohne Uhrzeit bleibt bis zum Tageswechsel aktuell', () => {
  const timed = { ...appointment, date: '2026-04-02', time: '00:00', altDate: '2026-04-01' };
  const alternate = { ...timed, date: '2026-04-01', time: '' };
  assert.deepEqual(nextOccurrence(timed, new Date(2026, 3, 1, 23, 59, 59, 999)), alternate);
  assert.equal(nextOccurrence(timed, new Date(2026, 3, 2)), timed);

  const sameDay = { ...timed, date: '2026-04-01', time: '09:00' };
  assert.equal(nextOccurrence(sameDay, new Date(2026, 3, 1, 8)), sameDay);
  assert.deepEqual(nextOccurrence(sameDay, new Date(2026, 3, 1, 10)), { ...sameDay, time: '' });
});

test('Offenes Hauptdatum bleibt auch mit bekannten Uhrzeiten oder Alternativdatum offen', () => {
  const open = { ...appointment, date: '', time: '10:00', altDate: '2026-04-04', altTime: '15:00' };
  for (const now of [new Date(2026, 3, 1), new Date(2026, 3, 5)]) {
    assert.equal(nextOccurrence(open, now), open);
    assert.deepEqual(countdown(open, now), { label: 'Datum offen', past: false, days: 0 });
  }
});

test('Dekodierung prüft Datum, Endgrenze, Termindaten und Modulbezug', () => {
  const free = { ...appointment, id: 'a2', moduleId: null, kind: 'Termin', title: 'Beratung' };
  const schedule = { semester, appointments: [appointment, free] };
  assert.deepEqual(decodeSchedule(schedule, knownIds), schedule);
  assert.equal(validSemester({ start: '2024-02-29', end: '2024-03-01' }), true);
  for (const badSemester of [
    { start: '2025-02-29', end: '2025-03-01' },
    { start: '2026-09-30', end: '2026-09-30' },
    { start: '2026-10-01', end: '2026-09-30' },
  ]) {
    assert.equal(validSemester(badSemester), false);
    assert.equal(decodeSchedule({ ...schedule, semester: badSemester }, knownIds), null);
  }
  for (const badAppointment of [
    { id: '' },
    { moduleId: 'obsolete', title: 'Beratung' },
    { moduleId: null, title: ' ' },
    { date: '2026-04-31' },
    { time: '24:00' },
    { time: '12:00\n' },
    { altDate: '2026-04-31' },
    { altDate: '2026-04-03', altTime: '24:00' },
    { altDate: '', altTime: '13:00' },
    { altTime: '13:00' },
    { altDate: null },
    { altTime: null },
    { checkable: null },
    { checkable: 'false' },
    { kind: 'Fremder Typ' },
    { done: 1 },
  ]) {
    assert.equal(
      decodeSchedule({ semester, appointments: [{ ...appointment, ...badAppointment }] }, knownIds),
      null,
    );
  }
  assert.equal(
    decodeSchedule({ semester, appointments: [appointment, appointment] }, knownIds),
    null,
  );
});

test('Terminsicherungen erhalten offene Daten, separate Uhrzeiten und die Abhakbarkeit', () => {
  const appointments = [
    appointment,
    { ...appointment, id: 'a2', altDate: '2026-04-04', altTime: '15:00' },
    { ...appointment, id: 'a3', altDate: '2026-04-04' },
    { ...appointment, id: 'a4', altDate: '2026-04-04', altTime: '' },
    { ...appointment, id: 'a5', altDate: '', altTime: '' },
    { ...appointment, id: 'a6', date: '', time: '13:00', checkable: false },
    {
      ...appointment,
      id: 'a7',
      date: '',
      altDate: '2026-05-01',
      altTime: '12:00',
      checkable: true,
    },
  ];
  const schedule = { semester, appointments };
  assert.deepEqual(importBackup(exportBackup(knownIds, schedule), knownIds), {
    done: knownIds,
    unknown: 0,
    schedule,
  });
});

test('Lokaler Speicher ist isoliert und rettet gültige Termine', () => {
  const entries = new Map([['zfb2_done_v2', '["p1301"]']]);
  const storage = () =>
    ({
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
    }) as Storage;
  const now = new Date(2026, 3, 1);
  const schedule = { semester, appointments: [appointment] };
  assert.equal(saveSchedule(storage, schedule), true);
  assert.deepEqual(loadSchedule(storage, knownIds, now), schedule);
  assert.equal(entries.get('zfb2_done_v2'), '["p1301"]');

  const withAlternate = {
    semester,
    appointments: [
      { ...appointment, date: '', altDate: '2026-04-09', altTime: '16:20', checkable: false },
    ],
  };
  assert.equal(saveSchedule(storage, withAlternate), true);
  assert.deepEqual(loadSchedule(storage, knownIds, now), withAlternate);

  const lostModule = { ...appointment, id: 'a2', moduleId: 'obsolete', title: 'Beratung' };
  entries.set(
    'zfb2_schedule_v1',
    JSON.stringify({
      semester: { start: 'ungueltig', end: 'ungueltig' },
      appointments: [appointment, lostModule, { ...lostModule, id: 'a3', title: '' }, null],
    }),
  );
  assert.deepEqual(loadSchedule(storage, knownIds, now), {
    semester,
    appointments: [appointment, { ...lostModule, moduleId: null }],
  });
  entries.set('zfb2_schedule_v1', '{');
  assert.deepEqual(loadSchedule(storage, knownIds, now), { semester, appointments: [] });

  const unavailableStorage = () => {
    throw new Error('Storage unavailable');
  };
  assert.equal(saveSchedule(unavailableStorage, schedule), false);
  assert.deepEqual(loadSchedule(unavailableStorage, knownIds, now), { semester, appointments: [] });
});
