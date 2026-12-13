export type Semester = { start: string; end: string };

export type Appointment = {
  id: string;
  moduleId: string | null;
  kind: string;
  title: string;
  date: string;
  time: string;
  altDate?: string;
  altTime?: string;
  checkable?: boolean;
  done: boolean;
};

export type Schedule = { semester: Semester; appointments: Appointment[] };

export const appointmentKinds: readonly string[] = [
  'Schriftliche Prüfung',
  'Mündliche Prüfung',
  'Abgabe',
  'Präsentation',
  'Termin',
  'Sonstiges',
];

const millisecondsPerDay = 86_400_000;

function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function localDate(now: Date): string {
  return isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function validDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith('0000-')) return false;
  const parsed = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso;
}

function validTime(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    (value === '' || (value.length === 5 && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)))
  );
}

export function dayNumber(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`) / millisecondsPerDay;
}

export function validSemester(semester: Semester): boolean {
  return validDate(semester.start) && validDate(semester.end) && semester.start < semester.end;
}

export function defaultSemester(now: Date): Semester {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (month >= 4 && month <= 9) {
    return { start: isoDate(year, 4, 1), end: isoDate(year, 9, 30) };
  }
  const winterStartYear = month < 4 ? year - 1 : year;
  return { start: isoDate(winterStartYear, 10, 1), end: isoDate(winterStartYear + 1, 3, 31) };
}

function dayLabel(days: number): string {
  if (days === 0) return 'Heute';
  if (days === 1) return 'Morgen';
  if (days === -1) return 'Gestern';
  if (days > 0) return `In ${days} Tagen`;
  return `Vor ${-days} Tagen`;
}

function timeLabel(milliseconds: number): string {
  if (milliseconds === 0) return 'Jetzt';
  const prefix = milliseconds < 0 ? 'Vor' : 'In';
  const minutes =
    milliseconds < 0 ? Math.floor(-milliseconds / 60_000) : Math.ceil(milliseconds / 60_000);
  if (minutes === 0) return `${prefix} weniger als 1 Min.`;
  const hours = Math.floor(minutes / 60);
  if (Math.abs(milliseconds) >= millisecondsPerDay) {
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    const dayUnit = days === 1 ? 'Tag' : 'Tagen';
    return `${prefix} ${days} ${dayUnit}${remainingHours ? ` ${remainingHours} Std.` : ''}`;
  }
  const remainingMinutes = minutes % 60;
  const duration = hours ? `${hours} Std. ${remainingMinutes} Min.` : `${remainingMinutes} Min.`;
  return `${prefix} ${duration}`;
}

function occurrenceTime(date: string, time: string): number {
  if (time) return Date.parse(`${date}T${time}:00`);
  return Date.parse(`${date}T24:00:00`) - 1;
}

export function nextOccurrence(appointment: Appointment, now: Date): Appointment {
  if (!appointment.date || !appointment.altDate) return appointment;

  const altTime = appointment.altTime ?? '';
  const primary = occurrenceTime(appointment.date, appointment.time);
  const alternate = occurrenceTime(appointment.altDate, altTime);
  const current = now.getTime();
  const primaryPast = primary < current;
  const alternatePast = alternate < current;
  const useAlternate = primaryPast
    ? !alternatePast || alternate > primary
    : !alternatePast && alternate < primary;

  return useAlternate ? { ...appointment, date: appointment.altDate, time: altTime } : appointment;
}

export function countdown(appointment: Appointment, now: Date) {
  if (!appointment.date) return { label: 'Datum offen', past: false, days: 0 };
  const days = dayNumber(appointment.date) - dayNumber(localDate(now));
  if (!appointment.time) return { label: dayLabel(days), past: days < 0, days };
  const milliseconds = occurrenceTime(appointment.date, appointment.time) - now.getTime();
  return { label: timeLabel(milliseconds), past: milliseconds < 0, days };
}

export function compareAppointments(a: Appointment, b: Appointment): number {
  const byDate = a.date.localeCompare(b.date);
  return byDate || (a.time || '24:00').localeCompare(b.time || '24:00');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decodeAppointment(raw: unknown, knownIds: ReadonlySet<string>): Appointment | null {
  if (!isRecord(raw)) return null;
  const { id, moduleId, kind, title, date, time, altDate, altTime, checkable, done } = raw;
  if (
    typeof id !== 'string' ||
    !id.trim() ||
    (moduleId !== null && (typeof moduleId !== 'string' || !knownIds.has(moduleId))) ||
    typeof kind !== 'string' ||
    !appointmentKinds.includes(kind) ||
    typeof title !== 'string' ||
    (moduleId === null && !title.trim()) ||
    typeof date !== 'string' ||
    (date !== '' && !validDate(date)) ||
    !validTime(time) ||
    (altDate !== undefined &&
      (typeof altDate !== 'string' || (altDate !== '' && !validDate(altDate)))) ||
    (altTime !== undefined && (!validTime(altTime) || (altTime !== '' && !altDate))) ||
    (checkable !== undefined && typeof checkable !== 'boolean') ||
    typeof done !== 'boolean'
  ) {
    return null;
  }
  const appointment: Appointment = { id, moduleId, kind, title, date, time, done };
  if (altDate !== undefined) appointment.altDate = altDate;
  if (altTime !== undefined) appointment.altTime = altTime;
  if (checkable !== undefined) appointment.checkable = checkable;
  return appointment;
}

function decodeSemester(raw: unknown): Semester | null {
  if (!isRecord(raw)) return null;
  const { start, end } = raw;
  if (typeof start !== 'string' || typeof end !== 'string') return null;
  const semester = { start, end };
  return validSemester(semester) ? semester : null;
}

function decodeAppointments(
  entries: readonly unknown[],
  knownIds: ReadonlySet<string>,
  recover: boolean,
): Appointment[] | null {
  const appointments: Appointment[] = [];
  const ids = new Set<string>();
  for (const entry of entries) {
    let appointment = decodeAppointment(entry, knownIds);
    if (
      !appointment &&
      recover &&
      isRecord(entry) &&
      typeof entry.moduleId === 'string' &&
      !knownIds.has(entry.moduleId)
    ) {
      appointment = decodeAppointment({ ...entry, moduleId: null }, knownIds);
    }
    if (!appointment || ids.has(appointment.id)) {
      if (!recover) return null;
      continue;
    }
    ids.add(appointment.id);
    appointments.push(appointment);
  }
  return appointments;
}

export function decodeSchedule(raw: unknown, knownIds: ReadonlySet<string>): Schedule | null {
  if (!isRecord(raw) || !Array.isArray(raw.appointments)) return null;
  const semester = decodeSemester(raw.semester);
  const appointments = decodeAppointments(raw.appointments, knownIds, false);
  if (!semester || !appointments) return null;
  return { semester, appointments };
}

export function recoverSchedule(
  raw: unknown,
  knownIds: ReadonlySet<string>,
  fallback: Schedule,
): Schedule {
  if (!isRecord(raw)) return fallback;
  return {
    semester: decodeSemester(raw.semester) ?? fallback.semester,
    appointments: Array.isArray(raw.appointments)
      ? (decodeAppointments(raw.appointments, knownIds, true) ?? fallback.appointments)
      : fallback.appointments,
  };
}
