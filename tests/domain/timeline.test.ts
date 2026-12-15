import assert from 'node:assert/strict';
import { test } from 'vitest';
import { dayNumber, type Appointment } from '../../src/domain/schedule';
import { timelineView } from '../../src/domain/timeline';

const semester = { start: '2026-10-01', end: '2027-03-31' };
const appointment: Appointment = {
  id: 'a1',
  moduleId: 'p1301',
  kind: 'Schriftliche Prüfung',
  title: '',
  date: '2026-10-22',
  time: '',
  altDate: '2027-04-04',
  altTime: '10:00',
  done: false,
};

test('Gekürzte Achse zeigt nur heutige und spätere Termine auf derselben Skala', () => {
  const today = '2027-03-29';
  const appointments = [appointment, { ...appointment, id: 'a2', date: today, altDate: '' }];
  const full = timelineView(semester, appointments, today, false);
  const cropped = timelineView(semester, appointments, today, true);
  assert.equal(full.axisStart, dayNumber(semester.start));
  assert.equal(full.scheduled.length, 3);
  assert.equal(cropped.semesterStart, full.semesterStart);
  assert.equal(cropped.semesterEnd, full.semesterEnd);
  assert.equal(cropped.axisEnd, dayNumber('2027-04-04'));
  assert.equal(cropped.axisEnd, full.axisEnd);
  assert.ok(cropped.axisStart > full.axisStart);
  const leadIn = (cropped.todayDay - cropped.axisStart) / (cropped.axisEnd - cropped.axisStart);
  assert.ok(leadIn > 0.08 && leadIn < 0.09);
  assert.deepEqual(
    cropped.scheduled.map(({ date, time, alternative }) => [date, time, alternative]),
    [
      [today, '', false],
      ['2027-04-04', '10:00', true],
    ],
  );
});

test('Vor Semesterbeginn und kurz danach bleibt die Achse ab Semesterbeginn sichtbar', () => {
  for (const today of ['2026-09-30', '2026-10-01', '2026-10-02']) {
    const view = timelineView(semester, [appointment], today, true);
    assert.equal(view.axisStart, dayNumber(semester.start));
    assert.equal(view.showAxis, true);
    assert.equal(view.scheduled.length, 2);
  }
});

test('Der letzte Achsentag bleibt sichtbar, ab dem Folgetag bleibt nur der Status', () => {
  const last = timelineView(semester, [appointment], '2027-04-04', true);
  assert.equal(last.showAxis, true);
  assert.equal(last.axisEnd, last.todayDay);
  assert.equal(last.axisStart, last.axisEnd - 1);
  assert.ok(last.axisStart > last.semesterEnd);
  assert.equal(last.scheduled.length, 1);
  const ended = timelineView(semester, [appointment], '2027-04-05', true);
  assert.equal(ended.showAxis, false);
  assert.equal(ended.axisEnd, last.axisEnd);
  assert.deepEqual(ended.scheduled, []);
});
