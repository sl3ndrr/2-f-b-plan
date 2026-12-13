import { defaultSemester, recoverSchedule, type Schedule } from '../domain/schedule';
import { read } from './storage';

const scheduleKey = 'zfb2_schedule_v1';

export function loadSchedule(
  storage: () => Storage,
  knownIds: ReadonlySet<string>,
  now: Date,
): Schedule {
  const fallback = { semester: defaultSemester(now), appointments: [] };
  try {
    const value = read(storage, scheduleKey);
    return value === null ? fallback : recoverSchedule(JSON.parse(value), knownIds, fallback);
  } catch {
    return fallback;
  }
}

export function saveSchedule(storage: () => Storage, schedule: Schedule): boolean {
  try {
    storage().setItem(scheduleKey, JSON.stringify(schedule));
    return true;
  } catch {
    return false;
  }
}
