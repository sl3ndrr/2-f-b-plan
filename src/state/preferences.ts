import { read, write } from './storage';

export type Theme = 'light' | 'dark';
const themeKey = 'zfb2_theme';

export function loadTheme(storage: () => Storage): Theme | null {
  const value = read(storage, themeKey);
  return value === 'light' || value === 'dark' ? value : null;
}

export function saveTheme(storage: () => Storage, value: Theme) {
  write(storage, themeKey, value);
}

export type AgendaLayout = 'list' | 'tiles';
const layoutKey = 'zfb2_agenda_layout';

export function loadLayout(storage: () => Storage): AgendaLayout {
  return read(storage, layoutKey) === 'tiles' ? 'tiles' : 'list';
}

export function saveLayout(storage: () => Storage, value: AgendaLayout) {
  write(storage, layoutKey, value);
}
