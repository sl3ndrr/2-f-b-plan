import type { Mode } from '../domain/types';

const doneKey = 'zfb2_done_v2';
const modeKey = 'zfb2_mode';

export function decodeDone(raw: unknown, knownIds: ReadonlySet<string>) {
  if (!Array.isArray(raw)) return null;
  const ids: unknown[] = raw;
  const known = ids.filter((id): id is string => typeof id === 'string' && knownIds.has(id));
  return { done: new Set(known), unknown: ids.length - known.length };
}

export function read(storage: () => Storage, key: string) {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

export function write(storage: () => Storage, key: string, value: string) {
  try {
    storage().setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadSelection(storage: () => Storage, knownIds: ReadonlySet<string>) {
  // Every new page starts in the plan, while manual changes survive in-page navigation.
  const mode: Mode = 'plan';
  try {
    return {
      mode,
      ...(decodeDone(JSON.parse(read(storage, doneKey) ?? '[]'), knownIds) ?? {
        done: new Set<string>(),
        unknown: 0,
      }),
    };
  } catch {
    return { mode, done: new Set<string>(), unknown: 0 };
  }
}

export function saveDone(storage: () => Storage, done: ReadonlySet<string>) {
  return write(storage, doneKey, JSON.stringify([...done]));
}

export function saveMode(storage: () => Storage, mode: Mode) {
  return write(storage, modeKey, mode);
}
