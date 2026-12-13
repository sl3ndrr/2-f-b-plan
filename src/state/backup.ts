import { decodeDone } from './storage';
import { decodeSchedule, type Schedule } from '../domain/schedule';

const version = 1;

export function exportBackup(done: ReadonlySet<string>, schedule?: Schedule) {
  return JSON.stringify({ version, done: [...done], schedule }, null, 2) + '\n';
}

export function importBackup(text: string, knownIds: ReadonlySet<string>) {
  const raw: unknown = JSON.parse(text);
  if (
    !raw ||
    typeof raw !== 'object' ||
    !('version' in raw) ||
    raw.version !== version ||
    !('done' in raw) ||
    !Array.isArray(raw.done) ||
    raw.done.some((id) => typeof id !== 'string')
  ) {
    throw new Error('Ungültiges Sicherungsformat.');
  }
  const result = decodeDone(raw.done, knownIds);
  if (!result || (result.unknown && !result.done.size)) {
    throw new Error('Die Datei enthält keine bekannten Modul-IDs.');
  }
  if (!('schedule' in raw)) return result;
  const schedule = decodeSchedule(raw.schedule, knownIds);
  if (!schedule) throw new Error('Ungültige Termindaten.');
  return { ...result, schedule };
}
