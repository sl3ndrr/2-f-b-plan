// Owns the backup buttons and the file input for JSON progress transfers.
import { decodeSchedule } from '../domain/schedule';
import { exportBackup, importBackup } from '../state/backup';
import type { Store } from '../state/store';
import { confirmAction } from './confirm';
import { element, get } from './dom';

export function ignoredIdsLabel(count: number) {
  return count === 1 ? '1 unbekannte ID verworfen' : `${count} unbekannte IDs verworfen`;
}

export function connectBackup(store: Store, toast: (message: string) => void) {
  const fileInput = get<HTMLInputElement>('#backupFile');
  const warning = get('#progressWarning');
  warning.hidden = store.get().doneSaved;
  store.subscribe((state, previous) => {
    warning.hidden = state.doneSaved;
    if (previous.doneSaved && !state.doneSaved)
      toast('Haken nur für diese Sitzung · Unter „Daten“ sichern');
  });

  function saveBackup() {
    const { done, schedule } = store.get();
    const file = new Blob([exportBackup(done, schedule)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = element('a');
    link.href = url;
    link.download = '2-f-b-plan-fortschritt.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Sicherungsdatei für Fortschritt und Termine erstellt');
  }
  get('#bSave').addEventListener('click', saveBackup);
  get('#saveProgress').addEventListener('click', saveBackup);

  get('#bLoad').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const backup = importBackup(await file.text(), store.knownIds);
      const schedule = 'schedule' in backup ? backup.schedule : undefined;
      const current = store.get();
      const ignored = backup.unknown ? ignoredIdsLabel(backup.unknown) : '';
      const sameDone =
        current.done.size === backup.done.size &&
        [...backup.done].every((id) => current.done.has(id));
      const sameSchedule =
        !schedule ||
        JSON.stringify(schedule) ===
          JSON.stringify(decodeSchedule(current.schedule, store.knownIds));
      if (sameDone && sameSchedule) {
        toast(ignored ? `Keine Änderung · ${ignored}` : 'Keine Änderung');
        return;
      }

      const count = (size: number) => `${size} ${size === 1 ? 'Termin' : 'Termine'}`;
      const replacement = `${current.done.size} Haken durch ${backup.done.size} Haken ersetzen?`;
      const title = schedule ? 'Haken, Semester und Termine ersetzen?' : replacement;
      const message = schedule
        ? `Die Datei enthält ${backup.done.size} Haken und ${count(schedule.appointments.length)}. Aktuell sind es ${current.done.size} Haken und ${count(current.schedule.appointments.length)}.`
        : 'Semester und Termine bleiben.';
      if (
        !(await confirmAction(
          title,
          ignored ? `${message} ${ignored}.` : message,
          schedule ? 'Fortschritt und Termine ersetzen' : 'Modulhaken ersetzen',
        ))
      )
        return;
      store.restore(backup.done, schedule);
      const { doneSaved, scheduleSaved } = store.get();
      const unsaved = [];
      if (!doneSaved) unsaved.push('Haken');
      if (schedule && !scheduleSaved) unsaved.push('Termine');
      const label = schedule ? 'Fortschritt und Termine geladen' : 'Fortschritt geladen';
      toast(
        [label, unsaved.length ? `${unsaved.join(' und ')} nur für diese Sitzung` : '', ignored]
          .filter(Boolean)
          .join(' · '),
      );
    } catch (error) {
      const message =
        error instanceof SyntaxError
          ? 'Ungültiges JSON.'
          : 'Datei enthält keinen gültigen Fortschritt.';
      toast(`Laden nicht möglich. ${message}`);
    }
  });
}
